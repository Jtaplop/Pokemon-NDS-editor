"""Core binary codecs and NDS ROM utilities for Pokemon Edicion Blanca (IRAS)."""

from .dialogues import DialoguesStore
from .gen5_text import TextEntry, TextFile
from .lz11 import compress_lz11, decompress
from .moves import MovesStore
from .narc import NARCArchive
from .nds_rom import NDSRom, crc16_modbus
from .png_codec import (
    decode_png,
    encode_indexed_png,
    encode_rgba_png,
    quantize_to_16_colors,
)
from .pokemon import PokemonStore
from .sprites import (
    SpritesStore,
    build_nclr,
    decode_ncgr,
    encode_ncgr,
    parse_nclr,
    rgba_to_rgb555,
    rgb555_to_rgba,
)
from .trainers import TrainersStore

__all__ = [
    "DialoguesStore",
    "MovesStore",
    "NARCArchive",
    "NDSRom",
    "PokemonStore",
    "SpritesStore",
    "TextEntry",
    "TextFile",
    "TrainersStore",
    "build_nclr",
    "compress_lz11",
    "crc16_modbus",
    "decode_ncgr",
    "decode_png",
    "decompress",
    "encode_indexed_png",
    "encode_ncgr",
    "encode_rgba_png",
    "parse_nclr",
    "quantize_to_16_colors",
    "rgba_to_rgb555",
    "rgb555_to_rgba",
]
