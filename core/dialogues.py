"""Pokemon Gen 5 (Black/White) text bank & dialogue store (a/0/0/2 and a/0/0/3)."""

from __future__ import annotations

from typing import Any

from .gen5_text import TextFile
from .narc import NARCArchive
from .nds_rom import NDSRom

SYSTEM_TEXT_NARC = "a/0/0/2"
STORY_TEXT_NARC = "a/0/0/3"

SOURCE_NARCS: dict[str, str] = {
    "system": SYSTEM_TEXT_NARC,
    "story": STORY_TEXT_NARC,
}

NARC_TO_SOURCE: dict[str, str] = {v: k for k, v in SOURCE_NARCS.items()}

# Well-known banks in a/0/0/2 (Pokemon Edicion Blanca - Spain)
SYSTEM_BANK_LABELS: dict[int, str] = {
    0: "Sistema / Versiones y etiquetas base",
    1: "Avisos de borrado de partida",
    2: "Errores de guardado",
    3: "Menú Bolsa (acciones)",
    4: "Torneos Wi-Fi",
    5: "Metro Batalla / Vídeos / Emparejamiento",
    9: "Cajas PC (etiquetas)",
    10: "Cajas PC (mensajes)",
    14: "Mensajes de combate",
    15: "Aparición en combate",
    16: "Acciones de combate",
    24: "Naturalezas (minúsculas)",
    29: "Opciones del juego",
    32: "Hall de la Fama",
    34: "Menú principal (X)",
    36: "Guardado de partida",
    38: "Registro de aventuras / Medallas",
    44: "Introducción Prof.ª Encina",
    53: "Descripciones de objetos",
    54: "Objetos (nombres)",
    55: "Bolsillos de la Bolsa",
    68: "Zona Nexo / Entralink",
    70: "Especies Pokémon (nombres)",
    80: "Regalo Misterioso",
    81: "Pantalla de mote / nombres",
    89: "Lugares de encuentro (origen)",
    90: "Lugares de captura",
    170: "Cintas",
    172: "Mensajes de evolución",
    176: "Personajes principales (videomisor)",
    177: "Créditos",
    179: "Pantalla de título",
    180: "Estadísticas",
    182: "Habilidades (nombres)",
    183: "Habilidades (descripciones)",
    184: "Diálogos de Entrenadores (Combate / Metro)",
    185: "Lugares / Mapa de Teselia",
    188: "Naturalezas (descripciones)",
    189: "Diálogos de Entrenadores (Ruta / Encuentro)",
    190: "Nombres de Entrenadores",
    191: "Clases de Entrenadores",
    198: "Nombres de rivales y profesora",
    199: "Tipos",
    202: "Descripciones de movimientos",
    203: "Nombres de movimientos",
    204: "Aprendizaje de movimientos",
    205: "Diálogos del Trío Sombrío / N",
    235: "Entradas Pokédex (Blanca)",
    236: "Entradas Pokédex (Negra)",
    260: "Categorías Pokédex",
    276: "Etiquetas Pokédex",
    280: "Objetos (plural)",
    284: "Especies Pokémon (MAYÚSCULAS)",
    285: "Habilidades (MAYÚSCULAS)",
    286: "Movimientos (MAYÚSCULAS)",
    287: "Tipos (MAYÚSCULAS)",
}


def get_bank_label(narc_path: str, bank_id: int) -> str:
    """Return a human-friendly label for a text bank."""
    norm = narc_path.lstrip("/")
    if norm == SYSTEM_TEXT_NARC:
        return SYSTEM_BANK_LABELS.get(bank_id, f"Sistema [{bank_id}]")
    if norm == STORY_TEXT_NARC:
        return f"Historia / Mapa [{bank_id}]"
    return f"{norm} [{bank_id}]"


def _resolve_sources(source: str) -> list[tuple[str, str]]:
    if source == "all":
        return [("system", SYSTEM_TEXT_NARC), ("story", STORY_TEXT_NARC)]
    if source in SOURCE_NARCS:
        return [(source, SOURCE_NARCS[source])]
    raise ValueError(f"Unknown text source {source!r}; expected 'system', 'story', or 'all'")


def _preview_lines(strings: list[str], max_items: int = 3, max_chars: int = 120) -> list[str]:
    lines: list[str] = []
    for text in strings:
        cleaned = text.replace("\n", " ").strip()
        if not cleaned:
            continue
        if len(cleaned) > max_chars:
            cleaned = cleaned[: max_chars - 3] + "..."
        lines.append(cleaned)
        if len(lines) >= max_items:
            break
    return lines


class DialoguesStore:
    """Catalog, search, read, and edit text banks in a/0/0/2 and a/0/0/3."""

    def __init__(
        self,
        rom: NDSRom,
        narc_cache: dict[str, NARCArchive] | None = None,
    ) -> None:
        self.rom = rom
        self.narc_cache: dict[str, NARCArchive] = narc_cache if narc_cache is not None else {}
        self._strings_cache: dict[tuple[str, int], tuple[bytes, list[str]]] = {}

    def _get_narc(self, narc_path: str) -> NARCArchive:
        norm = narc_path.lstrip("/")
        if norm not in self.narc_cache:
            self.narc_cache[norm] = self.rom.get_narc(norm)
        return self.narc_cache[norm]

    def _get_bank_strings(self, narc_path: str, bank_id: int, raw: bytes) -> list[str]:
        key = (narc_path, bank_id)
        cached = self._strings_cache.get(key)
        if cached is not None and cached[0] is raw:
            return cached[1]
        strings = TextFile.from_bytes(raw).strings
        self._strings_cache[key] = (raw, strings)
        return strings

    def _validate_bank(self, narc_path: str, bank_id: int) -> NARCArchive:
        norm = narc_path.lstrip("/")
        narc = self._get_narc(norm)
        if not (0 <= bank_id < len(narc)):
            raise IndexError(f"bank_id {bank_id} out of range for {norm} (0..{len(narc) - 1})")
        return narc

    def list_banks(self, source: str = "all") -> list[dict[str, Any]]:
        """List available text banks with labels, entry counts, and preview lines."""
        banks: list[dict[str, Any]] = []
        for src_name, narc_path in _resolve_sources(source):
            narc = self._get_narc(narc_path)
            for bank_id, raw in enumerate(narc.files):
                strings = self._get_bank_strings(narc_path, bank_id, raw)
                banks.append(
                    {
                        "narc": narc_path,
                        "source": src_name,
                        "bank_id": bank_id,
                        "label": get_bank_label(narc_path, bank_id),
                        "count": len(strings),
                        "preview": _preview_lines(strings),
                    }
                )
        return banks

    def search_text(
        self,
        query: str,
        source: str = "all",
        limit: int = 100,
    ) -> list[dict[str, Any]]:
        """Case-insensitive substring search across text banks."""
        if not query or limit <= 0:
            return []

        needle = query.casefold()
        matches: list[dict[str, Any]] = []

        for _src_name, narc_path in _resolve_sources(source):
            narc = self._get_narc(narc_path)
            for bank_id, raw in enumerate(narc.files):
                strings = self._get_bank_strings(narc_path, bank_id, raw)
                label = get_bank_label(narc_path, bank_id)
                for entry_id, text in enumerate(strings):
                    if needle in text.casefold():
                        matches.append(
                            {
                                "narc": narc_path,
                                "bank_id": bank_id,
                                "label": label,
                                "entry_id": entry_id,
                                "text": text,
                            }
                        )
                        if len(matches) >= limit:
                            return matches
        return matches

    def get_bank(
        self,
        narc_path: str,
        bank_id: int,
        offset: int = 0,
        limit: int = 200,
    ) -> dict[str, Any]:
        """Return paginated text entries (index, text, flags) for a single text bank."""
        norm = narc_path.lstrip("/")
        narc = self._validate_bank(norm, bank_id)
        tf = TextFile.from_bytes(narc[bank_id])

        total = len(tf)
        start = max(0, offset)
        end = total if limit < 0 else min(total, start + limit)

        entries = [
            {
                "index": idx,
                "text": tf.entries[idx].text,
                "flags": tf.entries[idx].flags,
            }
            for idx in range(start, end)
        ]

        return {
            "narc": norm,
            "source": NARC_TO_SOURCE.get(norm, "custom"),
            "bank_id": bank_id,
            "label": get_bank_label(norm, bank_id),
            "total": total,
            "offset": start,
            "limit": limit,
            "entries": entries,
        }

    def update_entries(
        self,
        narc_path: str,
        bank_id: int,
        updates: list[dict[str, Any]],
    ) -> dict[str, Any]:
        """Apply {index, text} edits to a text bank and write back into narc_cache."""
        norm = narc_path.lstrip("/")
        narc = self._validate_bank(norm, bank_id)
        tf = TextFile.from_bytes(narc[bank_id])

        updated_indices: list[int] = []
        for item in updates:
            idx = int(item["index"])
            if not (0 <= idx < len(tf)):
                raise IndexError(
                    f"entry index {idx} out of range for {norm}[{bank_id}] (0..{len(tf) - 1})"
                )
            tf.set_string(idx, str(item["text"]))
            if "flags" in item and item["flags"] is not None:
                tf.entries[idx].flags = int(item["flags"]) & 0xFFFF
            updated_indices.append(idx)

        if updated_indices:
            narc[bank_id] = tf.to_bytes()

        return {
            "narc": norm,
            "bank_id": bank_id,
            "label": get_bank_label(norm, bank_id),
            "updated_count": len(updated_indices),
            "updated_indices": updated_indices,
            "total": len(tf),
        }
