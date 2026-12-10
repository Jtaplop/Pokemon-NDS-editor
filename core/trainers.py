"""Pokemon Gen 5 (Black/White) trainer data store (a/0/9/2, a/0/9/3, a/0/0/2)."""

from __future__ import annotations

import struct
from typing import Any

from .gen5_text import TextFile
from .narc import NARCArchive
from .nds_rom import NDSRom

TRAINER_DATA_NARC = "a/0/9/2"
TRAINER_POKE_NARC = "a/0/9/3"
SYSTEM_TEXT_NARC = "a/0/0/2"

SPECIES_BANK_ID = 70
ITEMS_BANK_ID = 54
MOVES_BANK_ID = 203
TRAINER_NAMES_BANK_ID = 190
TRAINER_CLASSES_BANK_ID = 191

TRAINER_DATA_SIZE = 20
_DATA_STRUCT = struct.Struct("<BBBBHHHHI B B H".replace(" ", ""))
_POKE_BASE_STRUCT = struct.Struct("<BBHHH")
_ITEM_STRUCT = struct.Struct("<H")
_MOVES_STRUCT = struct.Struct("<4H")

FORMAT_CUSTOM_MOVES = 0x01
FORMAT_HELD_ITEMS = 0x02

BATTLE_TYPES: dict[int, str] = {
    0: "Individual",
    1: "Doble",
    2: "Triple",
    3: "Rotatorio",
}


def _record_size(fmt: int) -> int:
    return 8 + (2 if (fmt & FORMAT_HELD_ITEMS) else 0) + (8 if (fmt & FORMAT_CUSTOM_MOVES) else 0)


def _unpack_trainer_data(raw: bytes) -> tuple[tuple[int, ...], bytes]:
    """Unpack 20-byte trainer header; preserves any trailing bytes beyond 20."""
    if len(raw) < TRAINER_DATA_SIZE:
        padded = raw + b"\x00" * (TRAINER_DATA_SIZE - len(raw))
        return _DATA_STRUCT.unpack(padded), b""
    return _DATA_STRUCT.unpack_from(raw, 0), raw[TRAINER_DATA_SIZE:]


def _unpack_party(raw: bytes, fmt: int, num_pokemon: int) -> tuple[list[dict[str, Any]], bytes]:
    """Unpack trainer party records from a/0/9/3 and preserve trailing/padding bytes."""
    rec_size = _record_size(fmt)
    has_items = bool(fmt & FORMAT_HELD_ITEMS)
    has_moves = bool(fmt & FORMAT_CUSTOM_MOVES)

    available = len(raw) // rec_size if rec_size > 0 else 0
    count = min(num_pokemon, available)
    party: list[dict[str, Any]] = []

    for idx in range(count):
        base_off = idx * rec_size
        iv, ability_gender, level, species_id, form = _POKE_BASE_STRUCT.unpack_from(raw, base_off)
        off = base_off + _POKE_BASE_STRUCT.size

        held_item = 0
        if has_items:
            held_item = _ITEM_STRUCT.unpack_from(raw, off)[0]
            off += _ITEM_STRUCT.size

        moves = [0, 0, 0, 0]
        if has_moves:
            moves = list(_MOVES_STRUCT.unpack_from(raw, off))

        party.append(
            {
                "species_id": species_id,
                "form": form,
                "level": level,
                "iv": iv,
                "ability_slot": (ability_gender >> 4) & 0x0F,
                "gender_flag": ability_gender & 0x0F,
                "held_item": held_item,
                "moves": moves,
            }
        )

    consumed = count * rec_size
    trailing = raw[consumed:]
    return party, trailing


def _pack_party(party: list[dict[str, Any]], fmt: int, trailing: bytes = b"") -> bytes:
    """Serialize trainer party list into a/0/9/3 binary record format."""
    has_items = bool(fmt & FORMAT_HELD_ITEMS)
    has_moves = bool(fmt & FORMAT_CUSTOM_MOVES)
    buf = bytearray()

    for mon in party:
        iv = int(mon.get("iv", 0)) & 0xFF
        ability_slot = int(mon.get("ability_slot", 0)) & 0x0F
        gender_flag = int(mon.get("gender_flag", 0)) & 0x0F
        ability_gender = (ability_slot << 4) | gender_flag
        level = int(mon.get("level", 1)) & 0xFFFF
        species_id = int(mon.get("species_id", 0)) & 0xFFFF
        form = int(mon.get("form", 0)) & 0xFFFF

        buf.extend(_POKE_BASE_STRUCT.pack(iv, ability_gender, level, species_id, form))
        if has_items:
            held_item = int(mon.get("held_item", 0)) & 0xFFFF
            buf.extend(_ITEM_STRUCT.pack(held_item))
        if has_moves:
            raw_moves = list(mon.get("moves", [0, 0, 0, 0]))
            padded_moves = [(int(raw_moves[i]) & 0xFFFF) if i < len(raw_moves) else 0 for i in range(4)]
            buf.extend(_MOVES_STRUCT.pack(*padded_moves))

    if trailing:
        buf.extend(trailing)
    return bytes(buf)


class TrainersStore:
    """Read/write interface for Pokemon Black/White trainers."""

    def __init__(
        self,
        rom: NDSRom,
        narc_cache: dict[str, NARCArchive] | None = None,
    ) -> None:
        self.rom = rom
        self.narc_cache: dict[str, NARCArchive] = narc_cache if narc_cache is not None else {}
        self._text_cache: dict[int, tuple[bytes, list[str]]] = {}

    def _get_narc(self, path: str) -> NARCArchive:
        if path not in self.narc_cache:
            self.narc_cache[path] = self.rom.get_narc(path)
        return self.narc_cache[path]

    def _get_text_list(self, bank_id: int) -> list[str]:
        sys_text = self._get_narc(SYSTEM_TEXT_NARC)
        raw = sys_text[bank_id]
        cached = self._text_cache.get(bank_id)
        if cached is not None and cached[0] is raw:
            return cached[1]
        strings = TextFile.from_bytes(raw).strings
        self._text_cache[bank_id] = (raw, strings)
        return strings

    def _validate_trainer_id(self, trainer_id: int, total: int) -> None:
        if not (0 <= trainer_id < total):
            raise IndexError(f"trainer_id {trainer_id} out of range (0..{total - 1})")

    def list_trainer_classes(self) -> list[dict[str, Any]]:
        """Return all trainer class IDs and names from a/0/0/2[191]."""
        classes = self._get_text_list(TRAINER_CLASSES_BANK_ID)
        return [{"id": idx, "name": name} for idx, name in enumerate(classes)]

    def list_trainers(self) -> list[dict[str, Any]]:
        """Return summary metadata for all trainers in a/0/9/2."""
        tr_data = self._get_narc(TRAINER_DATA_NARC)
        names = self._get_text_list(TRAINER_NAMES_BANK_ID)
        classes = self._get_text_list(TRAINER_CLASSES_BANK_ID)

        result: list[dict[str, Any]] = []
        for idx, raw in enumerate(tr_data.files):
            fields, _ = _unpack_trainer_data(raw)
            fmt, class_id, battle_type, num_pokemon = fields[:4]
            name = names[idx] if idx < len(names) else ""
            class_name = classes[class_id] if class_id < len(classes) else f"Clase {class_id}"
            result.append(
                {
                    "id": idx,
                    "name": name,
                    "class_id": class_id,
                    "class_name": class_name,
                    "battle_type": battle_type,
                    "battle_type_name": BATTLE_TYPES.get(battle_type, f"Desconocido ({battle_type})"),
                    "num_pokemon": num_pokemon,
                    "format": fmt,
                }
            )
        return result

    def get_trainer(self, trainer_id: int) -> dict[str, Any]:
        """Return full trainer configuration, party list, and resolved text labels."""
        tr_data = self._get_narc(TRAINER_DATA_NARC)
        tr_poke = self._get_narc(TRAINER_POKE_NARC)
        self._validate_trainer_id(trainer_id, len(tr_data))

        names = self._get_text_list(TRAINER_NAMES_BANK_ID)
        classes = self._get_text_list(TRAINER_CLASSES_BANK_ID)
        species_names = self._get_text_list(SPECIES_BANK_ID)

        fields, data_trailing = _unpack_trainer_data(tr_data[trainer_id])
        (
            fmt,
            class_id,
            battle_type,
            num_pokemon,
            item0,
            item1,
            item2,
            item3,
            ai_flags,
            healer,
            money,
            prize_item,
        ) = fields

        party, poke_trailing = _unpack_party(tr_poke[trainer_id], fmt, num_pokemon)
        for mon in party:
            sp_id = mon["species_id"]
            mon["species_name"] = species_names[sp_id] if sp_id < len(species_names) else f"#{sp_id}"

        name = names[trainer_id] if trainer_id < len(names) else ""
        class_name = classes[class_id] if class_id < len(classes) else f"Clase {class_id}"

        return {
            "id": trainer_id,
            "name": name,
            "class_id": class_id,
            "class_name": class_name,
            "battle_type": battle_type,
            "battle_type_name": BATTLE_TYPES.get(battle_type, f"Desconocido ({battle_type})"),
            "num_pokemon": num_pokemon,
            "format": fmt,
            "has_custom_moves": bool(fmt & FORMAT_CUSTOM_MOVES),
            "has_held_items": bool(fmt & FORMAT_HELD_ITEMS),
            "items": [item0, item1, item2, item3],
            "ai_flags": ai_flags,
            "healer": healer,
            "money": money,
            "prize_item": prize_item,
            "party": party,
            "trailing_hex": poke_trailing.hex(),
            "data_trailing_hex": data_trailing.hex(),
        }

    def update_trainer(self, trainer_id: int, payload: dict[str, Any]) -> dict[str, Any]:
        """Update trainer header, party records, and trainer name in narc_cache."""
        tr_data = self._get_narc(TRAINER_DATA_NARC)
        tr_poke = self._get_narc(TRAINER_POKE_NARC)
        self._validate_trainer_id(trainer_id, len(tr_data))

        current = self.get_trainer(trainer_id)

        # Update trainer name in a/0/0/2[190] if provided and within bank range
        if "name" in payload and payload["name"] is not None:
            new_name = str(payload["name"])
            sys_text = self._get_narc(SYSTEM_TEXT_NARC)
            tf = TextFile.from_bytes(sys_text[TRAINER_NAMES_BANK_ID])
            if trainer_id < len(tf) and tf[trainer_id] != new_name:
                tf.set_string(trainer_id, new_name)
                sys_text[TRAINER_NAMES_BANK_ID] = tf.to_bytes()

        party_provided = "party" in payload and payload["party"] is not None
        party = payload["party"] if party_provided else current["party"]
        if len(party) > 6:
            raise ValueError(f"Trainer party cannot exceed 6 Pokemon (got {len(party)})")

        num_pokemon = len(party)
        has_moves = any(any(int(m) != 0 for m in (mon.get("moves") or [])) for mon in party)
        has_items = any(int(mon.get("held_item", 0)) != 0 for mon in party)

        if party_provided:
            new_fmt = (FORMAT_CUSTOM_MOVES if has_moves else 0) | (FORMAT_HELD_ITEMS if has_items else 0)
        else:
            new_fmt = (
                int(current["format"])
                | (FORMAT_CUSTOM_MOVES if has_moves else 0)
                | (FORMAT_HELD_ITEMS if has_items else 0)
            )

        class_id = int(payload.get("class_id", current["class_id"])) & 0xFF
        battle_type = int(payload.get("battle_type", current["battle_type"])) & 0xFF

        raw_items = list(payload.get("items", current["items"]))
        items = [(int(raw_items[i]) & 0xFFFF) if i < len(raw_items) else 0 for i in range(4)]

        ai_flags = int(payload.get("ai_flags", current["ai_flags"])) & 0xFFFFFFFF
        healer = int(payload.get("healer", current["healer"])) & 0xFF
        money = int(payload.get("money", current["money"])) & 0xFF
        prize_item = int(payload.get("prize_item", current["prize_item"])) & 0xFFFF

        data_trailing_hex = payload.get("data_trailing_hex", current["data_trailing_hex"])
        data_trailing = bytes.fromhex(data_trailing_hex) if data_trailing_hex else b""

        poke_trailing_hex = payload.get("trailing_hex", current["trailing_hex"])
        poke_trailing = bytes.fromhex(poke_trailing_hex) if poke_trailing_hex else b""

        packed_data = (
            _DATA_STRUCT.pack(
                new_fmt,
                class_id,
                battle_type,
                num_pokemon,
                items[0],
                items[1],
                items[2],
                items[3],
                ai_flags,
                healer,
                money,
                prize_item,
            )
            + data_trailing
        )
        packed_poke = _pack_party(party, new_fmt, trailing=poke_trailing)

        tr_data[trainer_id] = packed_data
        tr_poke[trainer_id] = packed_poke

        return self.get_trainer(trainer_id)
