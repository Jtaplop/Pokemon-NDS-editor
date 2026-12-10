"""HTTP REST API server & static file host for Pokemon Edicion Blanca ROM Editor."""

from __future__ import annotations

import argparse
import base64
import binascii
from datetime import datetime, timezone
from http import HTTPStatus
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import json
import os
from pathlib import Path
import re
import sys
import threading
import traceback
from typing import Any
from urllib.parse import parse_qs, unquote, urlparse
import webbrowser

from core import (
    DialoguesStore,
    MovesStore,
    NARCArchive,
    NDSRom,
    PokemonStore,
    SpritesStore,
    TrainersStore,
    crc16_modbus,
)
from core.maps import MapsStore
from core.moves import MOVE_CATEGORIES, MOVE_FLAG_BITS, MOVE_STAT_NAMES, MOVE_TARGETS
from core.trainer_sprites import TrainerSpritesStore
from core.trainers import BATTLE_TYPES

BASE_DIR = Path(__file__).resolve().parent
CONFIG_PATH = BASE_DIR / "config.json"
WEB_DIR = BASE_DIR / "web"

MAX_BODY_BYTES = 32 * 1024 * 1024  # 32 MiB safety cap for JSON/base64 uploads
MAX_ROM_UPLOAD_BYTES = 512 * 1024 * 1024  # 512 MiB cap for raw .nds uploads
MIN_ROM_BYTES = 0x4000
UPLOAD_CHUNK_SIZE = 1024 * 1024  # 1 MiB streaming buffer
_SAFE_FILENAME_RE = re.compile(r'[<>:"/\\|?*\x00-\x1f]')

_STATIC_MIME_TYPES: dict[str, str] = {
    ".html": "text/html; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".js": "application/javascript; charset=utf-8",
    ".json": "application/json; charset=utf-8",
    ".png": "image/png",
    ".svg": "image/svg+xml",
    ".ico": "image/x-icon",
}


class ApiError(Exception):
    """HTTP-mapped error returned cleanly as JSON."""

    def __init__(self, status: int, message: str) -> None:
        super().__init__(message)
        self.status = status
        self.message = message


def load_config(config_path: Path = CONFIG_PATH) -> dict[str, Any]:
    """Load editor configuration from config.json."""
    if not config_path.is_file():
        raise FileNotFoundError(f"Configuration file not found: {config_path}")
    with config_path.open("r", encoding="utf-8") as f:
        data = json.load(f)
    if not isinstance(data, dict):
        raise ValueError("config.json must contain a JSON object")
    return data


def _utc_now_iso() -> str:
    return datetime.now(timezone.utc).isoformat(timespec="seconds")


def _parse_bool_param(raw: str | None, default: bool = False) -> bool:
    if raw is None or raw == "":
        return default
    val = raw.strip().lower()
    if val in ("1", "true", "yes", "on"):
        return True
    if val in ("0", "false", "no", "off"):
        return False
    raise ValueError(f"Invalid boolean parameter: {raw!r}")


def _parse_int_param(raw: str | None, name: str, default: int | None = None) -> int:
    if raw is None or raw == "":
        if default is not None:
            return default
        raise ValueError(f"Missing required integer parameter {name!r}")
    try:
        return int(raw)
    except ValueError as exc:
        raise ValueError(f"Parameter {name!r} must be an integer, got {raw!r}") from exc


def _decode_png_base64(raw_b64: str) -> bytes:
    if not isinstance(raw_b64, str) or not raw_b64.strip():
        raise ValueError("Missing or empty 'png_base64' field")
    text = raw_b64.strip()
    if text.lower().startswith("data:"):
        if "," not in text:
            raise ValueError("Malformed data URL in 'png_base64'")
        text = text.split(",", 1)[1]
    try:
        payload = base64.b64decode(text, validate=True)
    except (binascii.Error, ValueError) as exc:
        raise ValueError(f"Invalid base64 PNG payload: {exc}") from exc
    if not payload:
        raise ValueError("Decoded PNG payload is empty")
    return payload


def _sanitize_nds_filename(filename: str | None, default_name: str) -> str:
    raw = (filename or "").strip()
    if not raw:
        raw = default_name

    # Strip directory components / traversal attempts
    base = raw.replace("\\", "/").split("/")[-1].strip()
    base = _SAFE_FILENAME_RE.sub("_", base).strip(". ")
    if not base or base in (".", ".."):
        raise ValueError("Invalid .nds filename")
    if not base.lower().endswith(".nds"):
        base = f"{base}.nds"
    return base


def _call_store_method(
    store: Any, method_names: tuple[str, ...], *args: Any, **kwargs: Any
) -> Any:
    for name in method_names:
        fn = getattr(store, name, None)
        if callable(fn):
            return fn(*args, **kwargs)
    raise AttributeError(
        f"{type(store).__name__} implements none of expected methods: {method_names}"
    )


class EditorSession:
    """Thread-safe shared session holding ROM, NARC cache, stores, and dirty state."""

    def __init__(
        self,
        rom_path: str,
        exports_dir: str,
        imports_dir: str | None = None,
    ) -> None:
        self._lock = threading.RLock()
        self.rom_path = str(Path(rom_path).resolve())
        self.base_rom_dir = str(Path(self.rom_path).parent)
        self.exports_dir = str(Path(exports_dir).resolve())
        self.imports_dir = (
            str(Path(imports_dir).resolve())
            if imports_dir
            else str((BASE_DIR / "imports").resolve())
        )
        os.makedirs(self.exports_dir, exist_ok=True)
        os.makedirs(self.imports_dir, exist_ok=True)

        self.rom: NDSRom
        self.rom_size: int = 0
        self.narc_cache: dict[str, NARCArchive] = {}
        self.dirty_narcs: set[str] = set()
        self.change_log: list[dict[str, Any]] = []
        self._png_cache: dict[tuple, bytes] = {}
        self._png_cache_max = 512
        self._mesh_cache: dict[tuple[int, int | None], dict[str, Any]] = {}
        self._mesh_cache_max = 64
        self.pokemon_store: PokemonStore
        self.moves_store: MovesStore
        self.trainers_store: TrainersStore
        self.dialogues_store: DialoguesStore
        self.sprites_store: SpritesStore
        self.trainer_sprites_store: TrainerSpritesStore
        self.maps_store: MapsStore

        self.reload(self.rom_path)

    def reload(self, rom_path: str | None = None) -> dict[str, Any]:
        """Clear all unsaved edits and reload the source ROM from disk."""
        with self._lock:
            target_path = str(Path(rom_path).resolve()) if rom_path else self.rom_path
            new_rom = NDSRom(target_path)
            self.rom = new_rom
            self.rom_path = new_rom.rom_path
            self.rom_size = new_rom.rom_size
            self.narc_cache = {}
            self.dirty_narcs = set()
            self.change_log = []
            self._png_cache.clear()
            self._mesh_cache.clear()
            self.pokemon_store = PokemonStore(self.rom, self.narc_cache)
            self.moves_store = MovesStore(self.rom, self.narc_cache)
            self.trainers_store = TrainersStore(self.rom, self.narc_cache)
            self.dialogues_store = DialoguesStore(self.rom, self.narc_cache)
            self.sprites_store = SpritesStore(self.rom, self.narc_cache)
            self.trainer_sprites_store = TrainerSpritesStore(
                self.rom, narc_cache=self.narc_cache
            )
            self.maps_store = MapsStore(self.rom, narc_cache=self.narc_cache)
            return self.get_status()

    def reset(self) -> dict[str, Any]:
        """Discard unsaved in-memory edits and reload the current ROM."""
        return self.reload(None)

    def _cache_get_png(self, key: tuple) -> bytes | None:
        """Return cached PNG bytes and promote the entry to most-recently-used."""
        data = self._png_cache.pop(key, None)
        if data is not None:
            self._png_cache[key] = data
        return data

    def _cache_put_png(self, key: tuple, data: bytes) -> None:
        """Store rendered PNG bytes in the bounded LRU cache."""
        if key in self._png_cache:
            self._png_cache.pop(key)
        else:
            while len(self._png_cache) >= self._png_cache_max:
                self._png_cache.pop(next(iter(self._png_cache)))
        self._png_cache[key] = data

    def _invalidate_png_cache(self, prefix: str, target_id: int) -> None:
        """Drop all cached PNGs belonging to a given domain prefix and target ID."""
        stale = [
            key
            for key in self._png_cache
            if len(key) >= 2 and key[0] == prefix and key[1] == target_id
        ]
        for key in stale:
            self._png_cache.pop(key, None)

    def _cache_get_mesh(self, key: tuple[int, int | None]) -> dict[str, Any] | None:
        data = self._mesh_cache.pop(key, None)
        if data is not None:
            self._mesh_cache[key] = data
        return data

    def _cache_put_mesh(self, key: tuple[int, int | None], data: dict[str, Any]) -> None:
        if key in self._mesh_cache:
            self._mesh_cache.pop(key)
        else:
            while len(self._mesh_cache) >= self._mesh_cache_max:
                self._mesh_cache.pop(next(iter(self._mesh_cache)))
        self._mesh_cache[key] = data

    def _invalidate_mesh_cache(
        self, chunk_id: int | None = None, texture_id: int | None = None
    ) -> None:
        if chunk_id is not None:
            stale = [k for k in self._mesh_cache if k[0] == chunk_id]
            for k in stale:
                self._mesh_cache.pop(k, None)
        if texture_id is not None:
            stale = [
                k
                for k, v in self._mesh_cache.items()
                if k[1] == texture_id or v.get("texture_id") == texture_id
            ]
            for k in stale:
                self._mesh_cache.pop(k, None)

    def _record_change(self, domain: str, target: str) -> None:
        self.change_log.append(
            {
                "domain": domain,
                "target": target,
                "timestamp": _utc_now_iso(),
            }
        )

    def _list_exports(self) -> list[dict[str, Any]]:
        exp_dir = Path(self.exports_dir)
        if not exp_dir.is_dir():
            return []
        entries: list[tuple[float, dict[str, Any]]] = []
        for item in exp_dir.iterdir():
            if item.is_file() and item.suffix.lower() == ".nds":
                stat = item.stat()
                entries.append(
                    (
                        stat.st_mtime,
                        {
                            "filename": item.name,
                            "path": str(item.resolve()),
                            "size_bytes": stat.st_size,
                            "modified_at": datetime.fromtimestamp(
                                stat.st_mtime, tz=timezone.utc
                            ).isoformat(timespec="seconds"),
                        },
                    )
                )
        entries.sort(key=lambda pair: pair[0], reverse=True)
        return [info for _, info in entries]

    def get_status(self) -> dict[str, Any]:
        with self._lock:
            return {
                "ok": True,
                "rom_path": self.rom.rom_path,
                "rom_size": self.rom_size,
                "game_title": self.rom.game_title or "",
                "game_code": self.rom.game_code or "",
                "exports_dir": self.exports_dir,
                "imports_dir": self.imports_dir,
                "dirty_count": len(self.dirty_narcs),
                "dirty_narcs": sorted(self.dirty_narcs),
                "changes": list(self.change_log),
                "exports": self._list_exports(),
            }

    def list_available_roms(self) -> list[dict[str, Any]]:
        with self._lock:
            os.makedirs(self.imports_dir, exist_ok=True)
            active_norm = os.path.normcase(str(Path(self.rom_path).resolve()))
            exp_norm = os.path.normcase(str(Path(self.exports_dir).resolve()))
            imp_norm = os.path.normcase(str(Path(self.imports_dir).resolve()))

            scan_dirs: list[tuple[Path, str, int]] = []
            seen_dirs: set[str] = set()

            for candidate_dir, label, rank in (
                (Path(self.rom_path).resolve().parent, "Juego Base", 0),
                (Path(self.base_rom_dir).resolve(), "Juego Base", 0),
            ):
                d_norm = os.path.normcase(str(candidate_dir))
                if d_norm in (exp_norm, imp_norm) or d_norm in seen_dirs:
                    continue
                seen_dirs.add(d_norm)
                scan_dirs.append((candidate_dir, label, rank))

            for candidate_dir, label, rank in (
                (Path(self.exports_dir).resolve(), "Exportadas", 1),
                (Path(self.imports_dir).resolve(), "Importadas", 2),
            ):
                d_norm = os.path.normcase(str(candidate_dir))
                if d_norm in seen_dirs:
                    continue
                seen_dirs.add(d_norm)
                scan_dirs.append((candidate_dir, label, rank))

            seen_files: set[str] = set()
            collected: list[tuple[int, float, dict[str, Any]]] = []
            for directory, folder_label, rank in scan_dirs:
                if not directory.is_dir():
                    continue
                try:
                    items = list(directory.iterdir())
                except OSError:
                    continue
                for item in items:
                    if not item.is_file() or item.suffix.lower() != ".nds":
                        continue
                    resolved = item.resolve()
                    f_norm = os.path.normcase(str(resolved))
                    if f_norm in seen_files:
                        continue
                    seen_files.add(f_norm)
                    try:
                        stat = resolved.stat()
                        with resolved.open("rb") as f:
                            hdr = f.read(32)
                    except OSError:
                        continue

                    game_title = (
                        hdr[0x00:0x0C]
                        .split(b"\x00", 1)[0]
                        .decode("ascii", errors="replace")
                        .strip()
                    )
                    game_code = (
                        hdr[0x0C:0x10]
                        .split(b"\x00", 1)[0]
                        .decode("ascii", errors="replace")
                        .strip()
                    )
                    unit_code = int(hdr[0x12]) if len(hdr) >= 0x13 else 0
                    collected.append(
                        (
                            rank,
                            -stat.st_mtime,
                            {
                                "filename": resolved.name,
                                "path": str(resolved),
                                "folder": folder_label,
                                "size_bytes": stat.st_size,
                                "mtime": stat.st_mtime,
                                "modified_at": datetime.fromtimestamp(
                                    stat.st_mtime, tz=timezone.utc
                                ).isoformat(timespec="seconds"),
                                "game_title": game_title,
                                "game_code": game_code,
                                "unit_code": unit_code,
                                "is_active": f_norm == active_norm,
                            },
                        )
                    )

            collected.sort(key=lambda entry: (entry[0], entry[1], entry[2]["filename"].lower()))
            return [info for _, _, info in collected]

    def get_roms(self) -> dict[str, Any]:
        with self._lock:
            return {
                "ok": True,
                "active_rom": self.rom.rom_path,
                "roms": self.list_available_roms(),
            }

    def load_rom(self, path_str: str) -> dict[str, Any]:
        if not isinstance(path_str, str) or not path_str.strip():
            raise ValueError("Missing 'path' field")
        target = Path(path_str.strip()).resolve()
        if not target.is_file():
            raise FileNotFoundError(f"ROM file not found: {target}")
        if target.suffix.lower() != ".nds":
            raise ValueError("ROM file must have a .nds extension")
        if target.stat().st_size < MIN_ROM_BYTES:
            raise ValueError("ROM file is smaller than 0x4000 bytes")
        return self.reload(str(target))

    def save_uploaded_rom(
        self, filename: str, stream_reader: Any, content_length: int
    ) -> dict[str, Any]:
        if content_length <= 0:
            raise ValueError("Uploaded ROM payload is empty")
        if content_length > MAX_ROM_UPLOAD_BYTES:
            raise ValueError(
                f"Uploaded ROM exceeds maximum allowed size ({MAX_ROM_UPLOAD_BYTES} bytes)"
            )
        if content_length < MIN_ROM_BYTES:
            raise ValueError("Uploaded file is too small to be a valid NDS ROM (< 0x4000 bytes)")

        safe_name = _sanitize_nds_filename(filename, default_name="imported_rom.nds")
        imp_dir = Path(self.imports_dir).resolve()
        imp_dir.mkdir(parents=True, exist_ok=True)

        stem = Path(safe_name).stem
        suffix = Path(safe_name).suffix
        dest_path: Path | None = None
        handle = None

        for idx in range(0, 10000):
            candidate_name = safe_name if idx == 0 else f"{stem}_{idx}{suffix}"
            candidate = (imp_dir / candidate_name).resolve()
            if candidate.parent != imp_dir:
                raise ValueError("Import path escapes imports_dir")
            try:
                handle = candidate.open("xb")
                dest_path = candidate
                break
            except FileExistsError:
                continue

        if handle is None or dest_path is None:
            raise RuntimeError("Could not allocate unique filename in imports_dir")

        try:
            with handle:
                remaining = content_length
                while remaining > 0:
                    chunk = stream_reader.read(min(UPLOAD_CHUNK_SIZE, remaining))
                    if not chunk:
                        raise ValueError("Unexpected EOF while receiving uploaded ROM")
                    handle.write(chunk)
                    remaining -= len(chunk)

            if dest_path.stat().st_size < MIN_ROM_BYTES:
                raise ValueError("Uploaded file is smaller than 0x4000 bytes")

            return self.load_rom(str(dest_path))
        except Exception:
            dest_path.unlink(missing_ok=True)
            raise

    def get_metadata(self) -> dict[str, Any]:
        with self._lock:
            meta = self.pokemon_store.get_metadata()
            meta["trainer_classes"] = self.trainers_store.list_trainer_classes()
            meta["battle_types"] = [
                {"id": k, "name": v} for k, v in BATTLE_TYPES.items()
            ]
            meta["move_categories"] = MOVE_CATEGORIES
            meta["move_targets"] = MOVE_TARGETS
            meta["move_stats"] = MOVE_STAT_NAMES
            meta["move_flags"] = MOVE_FLAG_BITS
            meta["ok"] = True
            return meta

    def _sanitize_export_path(self, filename: str | None) -> Path:
        base = _sanitize_nds_filename(filename, default_name="Pokemon_Blanca_Custom.nds")

        exp_dir = Path(self.exports_dir).resolve()
        exp_dir.mkdir(parents=True, exist_ok=True)
        out_path = (exp_dir / base).resolve()
        if out_path.parent != exp_dir:
            raise ValueError("Export path escapes exports_dir")

        if os.path.normcase(str(out_path)) == os.path.normcase(self.rom.rom_path):
            raise ValueError("Refusing to overwrite the original source ROM")
        return out_path

    def export_rom(self, filename: str | None = None) -> dict[str, Any]:
        with self._lock:
            out_path = self._sanitize_export_path(filename)
            modified_files: dict[str, bytes] = {}
            for narc_path in sorted(self.dirty_narcs):
                if narc_path in self.narc_cache:
                    modified_files[narc_path] = self.narc_cache[narc_path].to_bytes()

            result = self.rom.export(str(out_path), modified_files)
            size_bytes = out_path.stat().st_size

            with out_path.open("rb") as f:
                hdr = f.read(0x160)
            valid_crc = (
                len(hdr) >= 0x160
                and int.from_bytes(hdr[0x15E:0x160], "little") == crc16_modbus(hdr[:0x15E])
            )

            warnings: list[str] = []
            if result.get("warning"):
                warnings.append(str(result["warning"]))
            if not valid_crc:
                warnings.append("Exported header CRC verification failed")

            return {
                "ok": True,
                "output_path": result["out_path"],
                "filename": out_path.name,
                "size_bytes": size_bytes,
                "bytes_delta": size_bytes - self.rom.rom_size,
                "nitro_bytes_delta": result["new_nitro_end"] - result["orig_nitro_end"],
                "header_crc": f"0x{result['header_crc']:04X}",
                "header_crc_int": result["header_crc"],
                "valid_crc": valid_crc,
                "modified_count": result["modified_count"],
                "exported_narcs": sorted(modified_files.keys()),
                "dsi_collision": result["dsi_collision"],
                "warning": result.get("warning"),
                "warnings": warnings,
            }

    # --- Pokemon ---

    def list_pokemon(self) -> dict[str, Any]:
        with self._lock:
            return {"ok": True, "items": self.pokemon_store.list_pokemon()}

    def get_pokemon(self, species_id: int) -> dict[str, Any]:
        with self._lock:
            data = self.pokemon_store.get_pokemon(species_id)
            data["ok"] = True
            return data

    def update_pokemon(self, species_id: int, body: dict[str, Any]) -> dict[str, Any]:
        with self._lock:
            updated = self.pokemon_store.update_pokemon(species_id, body)
            self.dirty_narcs.add("a/0/1/6")
            if "learnset" in body and body["learnset"] is not None:
                self.dirty_narcs.add("a/0/1/8")
            if "evolutions" in body and body["evolutions"] is not None:
                self.dirty_narcs.add("a/0/1/9")
            if species_id <= 649 and any(
                body.get(k) is not None
                for k in ("name", "pokedex_category", "pokedex_description")
            ):
                self.dirty_narcs.add("a/0/0/2")

            self._record_change("pokemon", f"#{species_id} {updated.get('name', '')}".strip())
            updated["ok"] = True
            updated["dirty_count"] = len(self.dirty_narcs)
            updated["dirty_narcs"] = sorted(self.dirty_narcs)
            return updated

    # --- Moves ---

    def list_moves(self) -> dict[str, Any]:
        with self._lock:
            return {"ok": True, "items": self.moves_store.list_moves()}

    def get_move(self, move_id: int) -> dict[str, Any]:
        with self._lock:
            data = self.moves_store.get_move(move_id)
            data["ok"] = True
            return data

    def update_move(self, move_id: int, body: dict[str, Any]) -> dict[str, Any]:
        with self._lock:
            updated = self.moves_store.update_move(move_id, body)
            self.dirty_narcs.add("a/0/2/1")
            if any(body.get(k) is not None for k in ("name", "description")):
                self.dirty_narcs.add("a/0/0/2")

            self._record_change("moves", f"#{move_id} {updated.get('name', '')}".strip())
            updated["ok"] = True
            updated["dirty_count"] = len(self.dirty_narcs)
            updated["dirty_narcs"] = sorted(self.dirty_narcs)
            return updated

    # --- Trainers ---

    def list_trainers(self) -> dict[str, Any]:
        with self._lock:
            return {"ok": True, "items": self.trainers_store.list_trainers()}

    def get_trainer(self, trainer_id: int) -> dict[str, Any]:
        with self._lock:
            data = self.trainers_store.get_trainer(trainer_id)
            data["ok"] = True
            return data

    def update_trainer(self, trainer_id: int, body: dict[str, Any]) -> dict[str, Any]:
        with self._lock:
            sys_text_before: bytes | None = None
            if "a/0/0/2" in self.narc_cache and len(self.narc_cache["a/0/0/2"]) > 190:
                sys_text_before = self.narc_cache["a/0/0/2"][190]

            updated = self.trainers_store.update_trainer(trainer_id, body)
            self.dirty_narcs.add("a/0/9/2")
            self.dirty_narcs.add("a/0/9/3")
            if body.get("name") is not None:
                if (
                    sys_text_before is None
                    or self.narc_cache["a/0/0/2"][190] != sys_text_before
                ):
                    self.dirty_narcs.add("a/0/0/2")

            self._record_change(
                "trainers",
                f"#{trainer_id} {updated.get('class_name', '')} {updated.get('name', '')}".strip(),
            )
            updated["ok"] = True
            updated["dirty_count"] = len(self.dirty_narcs)
            updated["dirty_narcs"] = sorted(self.dirty_narcs)
            return updated

    # --- Dialogues ---

    def list_dialogue_banks(self, source: str = "all") -> dict[str, Any]:
        with self._lock:
            return {"ok": True, "banks": self.dialogues_store.list_banks(source=source)}

    def search_dialogues(
        self, query: str, source: str = "all", limit: int = 100
    ) -> dict[str, Any]:
        with self._lock:
            return {
                "ok": True,
                "results": self.dialogues_store.search_text(
                    query, source=source, limit=limit
                ),
            }

    def get_dialogue_bank(
        self, narc_path: str, bank_id: int, offset: int = 0, limit: int = 200
    ) -> dict[str, Any]:
        with self._lock:
            data = self.dialogues_store.get_bank(
                narc_path, bank_id, offset=offset, limit=limit
            )
            data["ok"] = True
            return data

    def update_dialogue_bank(self, body: dict[str, Any]) -> dict[str, Any]:
        with self._lock:
            narc_path = body.get("narc")
            if not narc_path or not isinstance(narc_path, str):
                raise ValueError("Missing 'narc' string field")
            if "bank_id" not in body or body["bank_id"] is None:
                raise ValueError("Missing 'bank_id' integer field")
            bank_id = int(body["bank_id"])
            updates = body.get("updates")
            if not isinstance(updates, list):
                raise ValueError("'updates' must be a list of {index, text} objects")

            res = self.dialogues_store.update_entries(narc_path, bank_id, updates)
            if res.get("updated_count", 0) > 0:
                self.dirty_narcs.add(res["narc"])
                self._record_change(
                    "dialogues",
                    f"{res['narc']}[{bank_id}] ({res['updated_count']} entradas)",
                )
            res["ok"] = True
            res["dirty_count"] = len(self.dirty_narcs)
            res["dirty_narcs"] = sorted(self.dirty_narcs)
            return res

    # --- Sprites ---

    def get_sprite_info(self, species_id: int) -> dict[str, Any]:
        with self._lock:
            data = self.sprites_store.get_sprite_info(species_id)
            data["ok"] = True
            return data

    def render_sprite_png(
        self,
        species_id: int,
        view: str = "front",
        shiny: bool = False,
        scale: int = 1,
        female: bool = False,
    ) -> bytes:
        with self._lock:
            key = ("poke", species_id, view, bool(shiny), int(scale), bool(female))
            cached = self._cache_get_png(key)
            if cached is not None:
                return cached
            png_bytes = self.sprites_store.render_sprite_png(
                species_id,
                view=view,
                shiny=shiny,
                scale=scale,
                female=female,
            )
            self._cache_put_png(key, png_bytes)
            return png_bytes

    def replace_sprite(self, species_id: int, body: dict[str, Any]) -> dict[str, Any]:
        with self._lock:
            view = str(body.get("view", "front"))
            update_palette = str(body.get("update_palette", "normal"))
            female = bool(body.get("female", False))
            png_bytes = _decode_png_base64(body.get("png_base64", ""))

            replace_result = self.sprites_store.replace_sprite_from_png(
                species_id,
                view=view,
                png_bytes=png_bytes,
                update_palette=update_palette,
                female=female,
            )
            self.dirty_narcs.add("a/0/0/4")
            self._invalidate_png_cache("poke", species_id)
            self._record_change(
                "sprites",
                f"Slot #{species_id} ({view}{' ♀' if female else ''})",
            )

            info = self.sprites_store.get_sprite_info(species_id)
            info["replace_result"] = replace_result
            info["ok"] = True
            info["dirty_count"] = len(self.dirty_narcs)
            info["dirty_narcs"] = sorted(self.dirty_narcs)
            return info

    def update_sprite_palette(
        self, species_id: int, body: dict[str, Any]
    ) -> dict[str, Any]:
        with self._lock:
            shiny = bool(body.get("shiny", False))
            colors = body.get("colors")
            if not isinstance(colors, list):
                raise ValueError("'colors' must be a list of 16 hex strings")

            palette_result = self.sprites_store.update_palette(
                species_id, shiny=shiny, hex_colors=[str(c) for c in colors]
            )
            self.dirty_narcs.add("a/0/0/4")
            self._invalidate_png_cache("poke", species_id)
            self._record_change(
                "sprites",
                f"Slot #{species_id} paleta {'shiny' if shiny else 'normal'}",
            )

            info = self.sprites_store.get_sprite_info(species_id)
            info["palette_result"] = palette_result
            info["ok"] = True
            info["dirty_count"] = len(self.dirty_narcs)
            info["dirty_narcs"] = sorted(self.dirty_narcs)
            return info

    # --- Trainer Sprites ---

    def list_trainer_sprites(self) -> dict[str, Any]:
        with self._lock:
            return {
                "ok": True,
                "items": self.trainer_sprites_store.list_trainer_sprites(),
            }

    def get_trainer_sprite_info(self, sprite_id: int) -> dict[str, Any]:
        with self._lock:
            data = self.trainer_sprites_store.get_trainer_sprite_info(sprite_id)
            data["ok"] = True
            return data

    def render_trainer_sprite_png(
        self, sprite_id: int, view: str = "front", scale: int = 1
    ) -> bytes:
        with self._lock:
            key = ("trainer", sprite_id, view, int(scale))
            cached = self._cache_get_png(key)
            if cached is not None:
                return cached
            png_bytes = _call_store_method(
                self.trainer_sprites_store,
                ("render_trainer_sprite_png", "render_sprite_png"),
                sprite_id,
                view=view,
                scale=scale,
            )
            self._cache_put_png(key, png_bytes)
            return png_bytes

    def replace_trainer_sprite(
        self, sprite_id: int, body: dict[str, Any]
    ) -> dict[str, Any]:
        with self._lock:
            view = str(body.get("view", "front") or "front")
            update_palette = bool(body.get("update_palette", True))
            png_bytes = _decode_png_base64(body.get("png_base64", ""))

            replace_result = _call_store_method(
                self.trainer_sprites_store,
                (
                    "replace_trainer_sprite_from_png",
                    "replace_trainer_sprite_png",
                    "replace_sprite_from_png",
                ),
                sprite_id,
                view=view,
                png_bytes=png_bytes,
                update_palette=update_palette,
            )
            self.dirty_narcs.add("a/0/7/2")
            self._invalidate_png_cache("trainer", sprite_id)
            self._record_change(
                "trainer_sprites", f"Trainer Sprite #{sprite_id} ({view})"
            )

            info = self.trainer_sprites_store.get_trainer_sprite_info(sprite_id)
            info["replace_result"] = replace_result
            info["ok"] = True
            info["dirty_count"] = len(self.dirty_narcs)
            info["dirty_narcs"] = sorted(self.dirty_narcs)
            return info

    def update_trainer_sprite_palette(
        self, sprite_id: int, body: dict[str, Any]
    ) -> dict[str, Any]:
        with self._lock:
            colors = body.get("colors")
            if not isinstance(colors, list):
                raise ValueError("'colors' must be a list of 16 hex strings")

            palette_result = _call_store_method(
                self.trainer_sprites_store,
                ("update_palette", "update_trainer_palette"),
                sprite_id,
                [str(c) for c in colors],
            )
            self.dirty_narcs.add("a/0/7/2")
            self._invalidate_png_cache("trainer", sprite_id)
            self._record_change(
                "trainer_sprites", f"Trainer Sprite #{sprite_id} paleta"
            )

            info = self.trainer_sprites_store.get_trainer_sprite_info(sprite_id)
            info["palette_result"] = palette_result
            info["ok"] = True
            info["dirty_count"] = len(self.dirty_narcs)
            info["dirty_narcs"] = sorted(self.dirty_narcs)
            return info

    # --- Maps, World Map & BTX0 Textures ---

    def get_world_map(self) -> dict[str, Any]:
        with self._lock:
            data = self.maps_store.get_world_map()
            data["ok"] = True
            return data

    def get_map_matrix(self, matrix_id: int) -> dict[str, Any]:
        with self._lock:
            data = self.maps_store.get_matrix(matrix_id)
            data["ok"] = True
            return data

    def get_map_chunk(self, chunk_id: int) -> dict[str, Any]:
        with self._lock:
            data = self.maps_store.get_map_chunk(chunk_id)
            data["ok"] = True
            return data

    def update_map_chunk(self, chunk_id: int, body: dict[str, Any]) -> dict[str, Any]:
        with self._lock:
            updates = body.get("updates")
            if not isinstance(updates, list):
                raise ValueError("'updates' must be a list")
            updated = self.maps_store.update_map_chunk(chunk_id, updates)
            self.dirty_narcs.add("a/0/0/8")
            self._invalidate_mesh_cache(chunk_id=chunk_id)
            self._record_change("maps", f"Chunk #{chunk_id} ({len(updates)} cambios)")
            if not isinstance(updated, dict):
                updated = {"chunk_id": chunk_id, "result": updated}
            updated["ok"] = True
            updated["dirty_count"] = len(self.dirty_narcs)
            updated["dirty_narcs"] = sorted(self.dirty_narcs)
            return updated

    def get_map_chunk_mesh3d(
        self, chunk_id: int, texture_id: int | None = None
    ) -> dict[str, Any]:
        with self._lock:
            key = (chunk_id, texture_id)
            cached = self._cache_get_mesh(key)
            if cached is not None:
                return cached
            data = self.maps_store.get_chunk_mesh3d(chunk_id, texture_id=texture_id)
            data["ok"] = True
            self._cache_put_mesh(key, data)
            return data

    def list_map_textures(self, tex_id: int) -> dict[str, Any]:
        with self._lock:
            res = self.maps_store.list_textures(tex_id)
            if isinstance(res, dict):
                data = dict(res)
            else:
                data = {"tex_id": tex_id, "items": res}
            data["ok"] = True
            return data

    def render_map_texture_png(
        self,
        tex_id: int,
        tex_index: int,
        pal_index: int | None = None,
        scale: int = 1,
    ) -> bytes:
        with self._lock:
            key = ("map_tex", tex_id, tex_index, pal_index, int(scale))
            cached = self._cache_get_png(key)
            if cached is not None:
                return cached
            png_bytes = _call_store_method(
                self.maps_store,
                ("render_texture_png", "get_texture_png"),
                tex_id,
                tex_index,
                pal_index=pal_index,
                scale=scale,
            )
            self._cache_put_png(key, png_bytes)
            return png_bytes

    def replace_map_texture(
        self, tex_id: int, tex_index: int, body: dict[str, Any]
    ) -> dict[str, Any]:
        with self._lock:
            png_bytes = _decode_png_base64(body.get("png_base64", ""))
            raw_pal = body.get("pal_index", None)
            pal_index = None if raw_pal is None or raw_pal == "" else int(raw_pal)
            update_palette = bool(body.get("update_palette", True))

            replace_result = self.maps_store.replace_texture_png(
                tex_id,
                tex_index,
                png_bytes,
                pal_index=pal_index,
                update_palette=update_palette,
            )
            self.dirty_narcs.add("a/0/1/4")
            self._invalidate_png_cache("map_tex", tex_id)
            self._invalidate_mesh_cache(texture_id=tex_id)
            self._record_change("maps", f"Textura #{tex_id}[{tex_index}]")

            res = self.maps_store.list_textures(tex_id)
            if isinstance(res, dict):
                data = dict(res)
            else:
                data = {"tex_id": tex_id, "items": res}
            data["replace_result"] = replace_result
            data["ok"] = True
            data["dirty_count"] = len(self.dirty_narcs)
            data["dirty_narcs"] = sorted(self.dirty_narcs)
            return data


class EditorHTTPServer(ThreadingHTTPServer):
    allow_reuse_address = True
    daemon_threads = True

    def __init__(
        self,
        server_address: tuple[str, int],
        session: EditorSession,
        web_dir: Path = WEB_DIR,
    ) -> None:
        self.session = session
        self.web_dir = web_dir.resolve()
        super().__init__(server_address, EditorRequestHandler)


class EditorRequestHandler(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"

    @property
    def session(self) -> EditorSession:
        return self.server.session  # type: ignore[attr-defined]

    @property
    def web_dir(self) -> Path:
        return self.server.web_dir  # type: ignore[attr-defined]

    def log_message(self, format: str, *args: Any) -> None:
        # Keep console output clean & readable
        sys.stderr.write(f"[HTTP] {self.address_string()} - {format % args}\n")

    def _send_bytes(
        self,
        status: int,
        body: bytes,
        content_type: str,
        extra_headers: dict[str, str] | None = None,
    ) -> None:
        try:
            self.send_response(status)
            self.send_header("Content-Type", content_type)
            self.send_header("Content-Length", str(len(body)))
            if extra_headers:
                for key, value in extra_headers.items():
                    self.send_header(key, value)
            self.end_headers()
            self.wfile.write(body)
        except (BrokenPipeError, ConnectionAbortedError, ConnectionResetError):
            pass

    def _send_json(self, status: int, payload: dict[str, Any]) -> None:
        raw = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self._send_bytes(
            status,
            raw,
            "application/json; charset=utf-8",
            {"Cache-Control": "no-store"},
        )

    def _read_json_body(self) -> dict[str, Any]:
        raw_len = self.headers.get("Content-Length")
        if raw_len is None:
            return {}
        try:
            length = int(raw_len)
        except ValueError as exc:
            raise ApiError(HTTPStatus.BAD_REQUEST, "Invalid Content-Length header") from exc
        if length < 0 or length > MAX_BODY_BYTES:
            raise ApiError(
                HTTPStatus.BAD_REQUEST,
                f"Request body too large ({length} bytes, max {MAX_BODY_BYTES})",
            )
        if length == 0:
            return {}
        raw = self.rfile.read(length)
        if not raw.strip():
            return {}
        try:
            parsed = json.loads(raw.decode("utf-8"))
        except (UnicodeDecodeError, json.JSONDecodeError) as exc:
            raise ApiError(HTTPStatus.BAD_REQUEST, f"Invalid JSON body: {exc}") from exc
        if not isinstance(parsed, dict):
            raise ApiError(HTTPStatus.BAD_REQUEST, "JSON body must be an object")
        return parsed

    def _serve_static(self, req_path: str) -> None:
        rel = "index.html" if req_path in ("", "/") else req_path.lstrip("/")
        if not self.web_dir.is_dir():
            raise ApiError(HTTPStatus.NOT_FOUND, f"Static directory not found: {self.web_dir}")

        target = (self.web_dir / unquote(rel)).resolve()
        try:
            target.relative_to(self.web_dir)
        except ValueError as exc:
            raise ApiError(HTTPStatus.FORBIDDEN, "Invalid static file path") from exc

        if not target.is_file():
            raise ApiError(HTTPStatus.NOT_FOUND, f"Static file not found: /{rel}")

        content_type = _STATIC_MIME_TYPES.get(
            target.suffix.lower(), "application/octet-stream"
        )
        self._send_bytes(
            HTTPStatus.OK,
            target.read_bytes(),
            content_type,
            {"Cache-Control": "no-cache"},
        )

    def _parse_id_segment(self, raw_id: str, label: str = "id") -> int:
        try:
            return int(raw_id)
        except ValueError as exc:
            raise ApiError(
                HTTPStatus.BAD_REQUEST, f"Invalid {label}: {raw_id!r}"
            ) from exc

    def _handle_request(self, method: str) -> None:
        parsed = urlparse(self.path)
        path = parsed.path
        qs = parse_qs(parsed.query, keep_blank_values=True)

        if not path.startswith("/api/"):
            if method != "GET":
                raise ApiError(HTTPStatus.METHOD_NOT_ALLOWED, "Method not allowed")
            self._serve_static(path)
            return

        parts = [p for p in path.split("/") if p]  # ['api', ...]

        # 1. GET /api/status
        if method == "GET" and path == "/api/status":
            self._send_json(HTTPStatus.OK, self.session.get_status())
            return

        # 2. POST /api/reset
        if method == "POST" and path == "/api/reset":
            self._read_json_body()
            self._send_json(HTTPStatus.OK, self.session.reset())
            return

        # 3. POST /api/export
        if method == "POST" and path == "/api/export":
            body = self._read_json_body()
            filename = body.get("filename")
            self._send_json(HTTPStatus.OK, self.session.export_rom(filename))
            return

        # 4. GET /api/metadata
        if method == "GET" and path == "/api/metadata":
            self._send_json(HTTPStatus.OK, self.session.get_metadata())
            return

        # ROM Management / Import
        if len(parts) >= 2 and parts[1] == "roms":
            if len(parts) == 2 and method == "GET":
                self._send_json(HTTPStatus.OK, self.session.get_roms())
                return
            if len(parts) == 3 and parts[2] == "load" and method == "POST":
                body = self._read_json_body()
                self._send_json(
                    HTTPStatus.OK, self.session.load_rom(str(body.get("path", "")))
                )
                return
            if len(parts) == 3 and parts[2] == "upload" and method == "POST":
                raw_len = self.headers.get("Content-Length")
                if raw_len is None:
                    raise ApiError(
                        HTTPStatus.LENGTH_REQUIRED,
                        "Content-Length header is required for ROM upload",
                    )
                try:
                    content_length = int(raw_len)
                except ValueError as exc:
                    raise ApiError(
                        HTTPStatus.BAD_REQUEST, "Invalid Content-Length header"
                    ) from exc
                if content_length <= 0:
                    raise ApiError(
                        HTTPStatus.BAD_REQUEST, "Uploaded ROM payload is empty"
                    )
                if content_length > MAX_ROM_UPLOAD_BYTES:
                    raise ApiError(
                        HTTPStatus.REQUEST_ENTITY_TOO_LARGE,
                        f"Uploaded ROM too large ({content_length} bytes, max {MAX_ROM_UPLOAD_BYTES})",
                    )
                filename = (
                    qs.get("filename", [""])[0]
                    or self.headers.get("X-Filename", "")
                    or "imported_rom.nds"
                )
                status = self.session.save_uploaded_rom(
                    filename, self.rfile, content_length
                )
                payload = {"imported_path": status["rom_path"], **status}
                self._send_json(HTTPStatus.OK, payload)
                return

        # 5-7. /api/pokemon and /api/pokemon/<id>
        if len(parts) >= 2 and parts[1] == "pokemon":
            if len(parts) == 2 and method == "GET":
                self._send_json(HTTPStatus.OK, self.session.list_pokemon())
                return
            if len(parts) == 3:
                species_id = self._parse_id_segment(parts[2], "species_id")
                if method == "GET":
                    try:
                        self._send_json(HTTPStatus.OK, self.session.get_pokemon(species_id))
                    except ValueError as exc:
                        raise ApiError(HTTPStatus.NOT_FOUND, str(exc)) from exc
                    return
                if method == "PUT":
                    body = self._read_json_body()
                    self._send_json(
                        HTTPStatus.OK, self.session.update_pokemon(species_id, body)
                    )
                    return

        # 8-10. /api/moves and /api/moves/<id>
        if len(parts) >= 2 and parts[1] == "moves":
            if len(parts) == 2 and method == "GET":
                self._send_json(HTTPStatus.OK, self.session.list_moves())
                return
            if len(parts) == 3:
                move_id = self._parse_id_segment(parts[2], "move_id")
                if method == "GET":
                    try:
                        self._send_json(HTTPStatus.OK, self.session.get_move(move_id))
                    except ValueError as exc:
                        raise ApiError(HTTPStatus.NOT_FOUND, str(exc)) from exc
                    return
                if method == "PUT":
                    body = self._read_json_body()
                    self._send_json(
                        HTTPStatus.OK, self.session.update_move(move_id, body)
                    )
                    return

        # 11-13. /api/trainers and /api/trainers/<id>
        if len(parts) >= 2 and parts[1] == "trainers":
            if len(parts) == 2 and method == "GET":
                self._send_json(HTTPStatus.OK, self.session.list_trainers())
                return
            if len(parts) == 3:
                trainer_id = self._parse_id_segment(parts[2], "trainer_id")
                if method == "GET":
                    self._send_json(HTTPStatus.OK, self.session.get_trainer(trainer_id))
                    return
                if method == "PUT":
                    body = self._read_json_body()
                    self._send_json(
                        HTTPStatus.OK, self.session.update_trainer(trainer_id, body)
                    )
                    return

        # 14-17. /api/dialogues/...
        if len(parts) == 3 and parts[1] == "dialogues":
            sub = parts[2]
            if sub == "banks" and method == "GET":
                source = qs.get("source", ["all"])[0] or "all"
                self._send_json(
                    HTTPStatus.OK, self.session.list_dialogue_banks(source=source)
                )
                return
            if sub == "search" and method == "GET":
                query = qs.get("q", [""])[0]
                source = qs.get("source", ["all"])[0] or "all"
                limit = _parse_int_param(qs.get("limit", [None])[0], "limit", default=100)
                self._send_json(
                    HTTPStatus.OK,
                    self.session.search_dialogues(query, source=source, limit=limit),
                )
                return
            if sub == "bank" and method == "GET":
                narc_path = qs.get("narc", [""])[0].strip()
                if not narc_path:
                    raise ApiError(
                        HTTPStatus.BAD_REQUEST, "Missing required 'narc' query parameter"
                    )
                raw_bank_id = qs.get("id", [None])[0]
                if raw_bank_id is None:
                    raw_bank_id = qs.get("bank_id", [None])[0]
                bank_id = _parse_int_param(raw_bank_id, "id")
                offset = _parse_int_param(qs.get("offset", [None])[0], "offset", default=0)
                limit = _parse_int_param(qs.get("limit", [None])[0], "limit", default=200)
                self._send_json(
                    HTTPStatus.OK,
                    self.session.get_dialogue_bank(
                        narc_path, bank_id, offset=offset, limit=limit
                    ),
                )
                return
            if sub == "bank" and method == "PUT":
                body = self._read_json_body()
                self._send_json(
                    HTTPStatus.OK, self.session.update_dialogue_bank(body)
                )
                return

        # 18-21. /api/sprites/<id>...
        if len(parts) >= 3 and parts[1] == "sprites":
            species_id = self._parse_id_segment(parts[2], "species_id")
            if len(parts) == 3 and method == "GET":
                self._send_json(
                    HTTPStatus.OK, self.session.get_sprite_info(species_id)
                )
                return
            if len(parts) == 4 and parts[3] == "image.png" and method == "GET":
                view = qs.get("view", ["front"])[0] or "front"
                shiny = _parse_bool_param(qs.get("shiny", [None])[0], default=False)
                scale = _parse_int_param(qs.get("scale", [None])[0], "scale", default=1)
                female = _parse_bool_param(qs.get("female", [None])[0], default=False)
                png_bytes = self.session.render_sprite_png(
                    species_id, view=view, shiny=shiny, scale=scale, female=female
                )
                self._send_bytes(
                    HTTPStatus.OK,
                    png_bytes,
                    "image/png",
                    {"Cache-Control": "private, max-age=60"},
                )
                return
            if len(parts) == 4 and parts[3] == "replace" and method == "POST":
                body = self._read_json_body()
                self._send_json(
                    HTTPStatus.OK, self.session.replace_sprite(species_id, body)
                )
                return
            if len(parts) == 4 and parts[3] == "palette" and method == "PUT":
                body = self._read_json_body()
                self._send_json(
                    HTTPStatus.OK, self.session.update_sprite_palette(species_id, body)
                )
                return

        # Trainer Sprites (a/0/7/2)
        if len(parts) >= 2 and parts[1] == "trainer-sprites":
            if len(parts) == 2 and method == "GET":
                self._send_json(HTTPStatus.OK, self.session.list_trainer_sprites())
                return
            sprite_id = self._parse_id_segment(parts[2], "sprite_id")
            if len(parts) == 3 and method == "GET":
                self._send_json(
                    HTTPStatus.OK, self.session.get_trainer_sprite_info(sprite_id)
                )
                return
            if len(parts) == 4 and parts[3] == "image.png" and method == "GET":
                view = qs.get("view", ["front"])[0] or "front"
                scale = _parse_int_param(qs.get("scale", [None])[0], "scale", default=1)
                png_bytes = self.session.render_trainer_sprite_png(
                    sprite_id, view=view, scale=scale
                )
                self._send_bytes(
                    HTTPStatus.OK,
                    png_bytes,
                    "image/png",
                    {"Cache-Control": "private, max-age=60"},
                )
                return
            if len(parts) == 4 and parts[3] == "replace" and method == "POST":
                body = self._read_json_body()
                self._send_json(
                    HTTPStatus.OK, self.session.replace_trainer_sprite(sprite_id, body)
                )
                return
            if len(parts) == 4 and parts[3] == "palette" and method == "PUT":
                body = self._read_json_body()
                self._send_json(
                    HTTPStatus.OK,
                    self.session.update_trainer_sprite_palette(sprite_id, body),
                )
                return

        # Maps, World Map & BTX0 Textures
        if len(parts) >= 3 and parts[1] == "maps":
            sub = parts[2]
            if sub == "world" and len(parts) == 3 and method == "GET":
                self._send_json(HTTPStatus.OK, self.session.get_world_map())
                return
            if sub == "matrices" and len(parts) == 4 and method == "GET":
                matrix_id = self._parse_id_segment(parts[3], "matrix_id")
                self._send_json(HTTPStatus.OK, self.session.get_map_matrix(matrix_id))
                return
            if sub == "chunks" and len(parts) == 4:
                chunk_id = self._parse_id_segment(parts[3], "chunk_id")
                if method == "GET":
                    self._send_json(HTTPStatus.OK, self.session.get_map_chunk(chunk_id))
                    return
                if method == "PUT":
                    body = self._read_json_body()
                    self._send_json(
                        HTTPStatus.OK, self.session.update_map_chunk(chunk_id, body)
                    )
                    return
            if sub == "chunks" and len(parts) == 5 and parts[4] == "mesh3d" and method == "GET":
                chunk_id = self._parse_id_segment(parts[3], "chunk_id")
                raw_tex = qs.get("texture_id", [None])[0]
                texture_id = (
                    None
                    if raw_tex is None or raw_tex == ""
                    else _parse_int_param(raw_tex, "texture_id")
                )
                self._send_json(
                    HTTPStatus.OK,
                    self.session.get_map_chunk_mesh3d(chunk_id, texture_id=texture_id),
                )
                return
            if sub == "textures" and len(parts) >= 4:
                tex_id = self._parse_id_segment(parts[3], "tex_id")
                if len(parts) == 4 and method == "GET":
                    self._send_json(
                        HTTPStatus.OK, self.session.list_map_textures(tex_id)
                    )
                    return
                if len(parts) == 5 and parts[4].endswith(".png") and method == "GET":
                    tex_index = self._parse_id_segment(parts[4][:-4], "tex_index")
                    raw_pal = qs.get("pal_index", [None])[0]
                    pal_index = (
                        None
                        if raw_pal is None or raw_pal == ""
                        else _parse_int_param(raw_pal, "pal_index")
                    )
                    scale = _parse_int_param(
                        qs.get("scale", [None])[0], "scale", default=1
                    )
                    png_bytes = self.session.render_map_texture_png(
                        tex_id, tex_index, pal_index=pal_index, scale=scale
                    )
                    self._send_bytes(
                        HTTPStatus.OK,
                        png_bytes,
                        "image/png",
                        {"Cache-Control": "private, max-age=60"},
                    )
                    return
                if len(parts) == 6 and parts[5] == "replace" and method == "POST":
                    tex_index = self._parse_id_segment(parts[4], "tex_index")
                    body = self._read_json_body()
                    self._send_json(
                        HTTPStatus.OK,
                        self.session.replace_map_texture(tex_id, tex_index, body),
                    )
                    return

        raise ApiError(HTTPStatus.NOT_FOUND, f"Unknown API endpoint: {method} {path}")

    def _dispatch(self, method: str) -> None:
        try:
            self._handle_request(method)
        except ApiError as exc:
            self._send_json(exc.status, {"ok": False, "error": exc.message})
        except (IndexError, KeyError, FileNotFoundError) as exc:
            self._send_json(HTTPStatus.NOT_FOUND, {"ok": False, "error": str(exc)})
        except ValueError as exc:
            self._send_json(HTTPStatus.BAD_REQUEST, {"ok": False, "error": str(exc)})
        except Exception as exc:
            traceback.print_exc()
            self._send_json(
                HTTPStatus.INTERNAL_SERVER_ERROR, {"ok": False, "error": str(exc)}
            )

    def do_GET(self) -> None:  # noqa: N802
        self._dispatch("GET")

    def do_POST(self) -> None:  # noqa: N802
        self._dispatch("POST")

    def do_PUT(self) -> None:  # noqa: N802
        self._dispatch("PUT")


def build_arg_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        description="Pokemon Edicion Blanca ROM Editor Web Server"
    )
    parser.add_argument("--host", default="127.0.0.1", help="Bind address (default: 127.0.0.1)")
    parser.add_argument("--port", type=int, default=None, help="HTTP port (default from config.json or 8765)")
    parser.add_argument("--rom", default=None, help="Override path to source .nds ROM")
    parser.add_argument("--exports-dir", default=None, help="Override exports directory")
    parser.add_argument("--imports-dir", default=None, help="Override imports directory")
    parser.add_argument(
        "--open",
        action="store_true",
        help="Open the editor UI in the default web browser after startup",
    )
    parser.add_argument(
        "--no-browser",
        action="store_true",
        help="Do not open a web browser automatically",
    )
    return parser


def main(argv: list[str] | None = None) -> int:
    args = build_arg_parser().parse_args(argv)
    cfg = load_config(CONFIG_PATH)

    rom_path = args.rom or cfg["rom_path"]
    exports_dir = args.exports_dir or cfg.get("exports_dir") or str(BASE_DIR / "exports")
    imports_dir = args.imports_dir or cfg.get("imports_dir") or str(BASE_DIR / "imports")
    port = args.port if args.port is not None else int(cfg.get("port", 8765))
    host = args.host

    print(f"Cargando ROM: {rom_path}")
    session = EditorSession(
        rom_path=rom_path, exports_dir=exports_dir, imports_dir=imports_dir
    )
    print(
        f"ROM cargada: {session.rom.game_title} ({session.rom.game_code}) - "
        f"{session.rom.rom_size:,} bytes"
    )
    print(f"Carpeta de exportaciones: {session.exports_dir}")
    print(f"Carpeta de importaciones: {session.imports_dir}")

    server = EditorHTTPServer((host, port), session=session, web_dir=WEB_DIR)
    url = f"http://{host}:{port}/"
    print(f"Servidor escuchando en {url}")

    if args.open and not args.no_browser:
        threading.Timer(0.8, lambda: webbrowser.open(url)).start()

    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nDeteniendo servidor...")
    finally:
        server.server_close()
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
