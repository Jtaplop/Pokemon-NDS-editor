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
from core.moves import MOVE_CATEGORIES, MOVE_FLAG_BITS, MOVE_STAT_NAMES, MOVE_TARGETS
from core.trainers import BATTLE_TYPES

BASE_DIR = Path(__file__).resolve().parent
CONFIG_PATH = BASE_DIR / "config.json"
WEB_DIR = BASE_DIR / "web"

MAX_BODY_BYTES = 32 * 1024 * 1024  # 32 MiB safety cap for JSON/base64 uploads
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


class EditorSession:
    """Thread-safe shared session holding ROM, NARC cache, stores, and dirty state."""

    def __init__(self, rom_path: str, exports_dir: str) -> None:
        self._lock = threading.RLock()
        self.rom_path = str(Path(rom_path).resolve())
        self.exports_dir = str(Path(exports_dir).resolve())
        os.makedirs(self.exports_dir, exist_ok=True)

        self.rom: NDSRom
        self.narc_cache: dict[str, NARCArchive] = {}
        self.dirty_narcs: set[str] = set()
        self.change_log: list[dict[str, Any]] = []
        self.pokemon_store: PokemonStore
        self.moves_store: MovesStore
        self.trainers_store: TrainersStore
        self.dialogues_store: DialoguesStore
        self.sprites_store: SpritesStore

        self.reload(self.rom_path)

    def reload(self, rom_path: str | None = None) -> dict[str, Any]:
        """Clear all unsaved edits and reload the source ROM from disk."""
        with self._lock:
            target_path = str(Path(rom_path).resolve()) if rom_path else self.rom_path
            self.rom = NDSRom(target_path)
            self.rom_path = self.rom.rom_path
            self.narc_cache = {}
            self.dirty_narcs = set()
            self.change_log = []
            self.pokemon_store = PokemonStore(self.rom, self.narc_cache)
            self.moves_store = MovesStore(self.rom, self.narc_cache)
            self.trainers_store = TrainersStore(self.rom, self.narc_cache)
            self.dialogues_store = DialoguesStore(self.rom, self.narc_cache)
            self.sprites_store = SpritesStore(self.rom, self.narc_cache)
            return self.get_status()

    def reset(self) -> dict[str, Any]:
        """Discard unsaved in-memory edits and reload the current ROM."""
        return self.reload(None)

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
                "rom_size": self.rom.rom_size,
                "game_title": self.rom.game_title,
                "game_code": self.rom.game_code,
                "exports_dir": self.exports_dir,
                "dirty_count": len(self.dirty_narcs),
                "dirty_narcs": sorted(self.dirty_narcs),
                "changes": list(self.change_log),
                "exports": self._list_exports(),
            }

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
        raw = (filename or "").strip()
        if not raw:
            raw = "Pokemon_Blanca_Custom.nds"

        # Strip directory components / traversal attempts
        base = raw.replace("\\", "/").split("/")[-1].strip()
        base = _SAFE_FILENAME_RE.sub("_", base).strip(". ")
        if not base or base in (".", ".."):
            raise ValueError("Invalid export filename")
        if not base.lower().endswith(".nds"):
            base = f"{base}.nds"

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
            return self.sprites_store.render_sprite_png(
                species_id,
                view=view,
                shiny=shiny,
                scale=scale,
                female=female,
            )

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
                    {"Cache-Control": "no-store, no-cache, must-revalidate"},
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
    port = args.port if args.port is not None else int(cfg.get("port", 8765))
    host = args.host

    print(f"Cargando ROM: {rom_path}")
    session = EditorSession(rom_path=rom_path, exports_dir=exports_dir)
    print(
        f"ROM cargada: {session.rom.game_title} ({session.rom.game_code}) - "
        f"{session.rom.rom_size:,} bytes"
    )
    print(f"Carpeta de exportaciones: {session.exports_dir}")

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
