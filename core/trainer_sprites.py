"""Pokemon Black/White trainer battle sprite (a/0/7/2) NCGR + NCLR codecs and store."""

from __future__ import annotations

import struct
from typing import Any

from .gen5_text import TextFile
from .lz11 import compress_lz11, decompress
from .narc import NARCArchive
from .nds_rom import NDSRom
from .png_codec import decode_png, encode_rgba_png, quantize_to_16_colors
from .sprites import build_nclr, parse_nclr

TRAINER_SPRITES_NARC = "a/0/7/2"
SYSTEM_TEXT_NARC = "a/0/0/2"
TRAINER_CLASSES_BANK_ID = 191
SLOT_STRIDE = 8

_VIEW_OFFSETS: dict[str, int] = {
    "front": 0,
    "sheet": 1,
}

_DEFAULT_DIMENSIONS: dict[str, tuple[int, int]] = {
    "front": (80, 80),
    "sheet": (256, 128),
}

# Verified against a/0/7/2[+2] (NCER) on the real Pokemon Black/White ROM:
# 80x80 static trainer front sprites (+0) are packed as 6 NDS OAM-aligned 8x8 tile blocks:
# (pixel_origin_x, pixel_origin_y, tiles_wide, tiles_high, starting_tile_index)
_OAM_80X80_BLOCKS: tuple[tuple[int, int, int, int, int], ...] = (
    (0, 0, 8, 8, 0),    # 64x64 top-left         (tiles 0..63)
    (64, 0, 2, 4, 64),  # 16x32 top-right upper  (tiles 64..71)
    (64, 32, 2, 4, 72), # 16x32 top-right lower  (tiles 72..79)
    (0, 64, 4, 2, 80),  # 32x16 bottom-left left (tiles 80..87)
    (32, 64, 4, 2, 88), # 32x16 bottom-left right(tiles 88..95)
    (64, 64, 2, 2, 96), # 16x16 bottom-right     (tiles 96..99)
)


def _rgba_to_hex(rgba: tuple[int, int, int, int]) -> str:
    return f"#{rgba[0]:02X}{rgba[1]:02X}{rgba[2]:02X}"


def _parse_hex_color(color: str) -> tuple[int, int, int]:
    text = color.strip()
    if text.startswith("#"):
        text = text[1:]
    if len(text) != 6:
        raise ValueError(f"Invalid hex color {color!r}; expected #RRGGBB")
    try:
        r = int(text[0:2], 16)
        g = int(text[2:4], 16)
        b = int(text[4:6], 16)
    except ValueError as exc:
        raise ValueError(f"Invalid hex color {color!r}; expected #RRGGBB") from exc
    return (r, g, b)


def _maybe_decompress(data: bytes) -> tuple[bytes, bool]:
    if not data:
        return b"", False
    if data[:4] in (b"RGCN", b"RLCN"):
        return data, False
    if data[0] in (0x10, 0x11):
        return decompress(data), True
    return data, False


def _parse_ncgr_header(buf: bytes) -> tuple[int, int, int, int, int, int]:
    """Return (width, height, pixel_fmt, linear_flag, pixel_start, data_size) from RGCN bytes."""
    if len(buf) < 0x30 or buf[:4] != b"RGCN":
        raise ValueError("Invalid RGCN (NCGR) header")
    header_size, num_chunks = struct.unpack_from("<HH", buf, 12)
    pos = header_size
    for _ in range(num_chunks):
        if pos + 8 > len(buf):
            break
        magic = buf[pos : pos + 4]
        chunk_size = struct.unpack_from("<I", buf, pos + 4)[0]
        if magic == b"RAHC":
            if pos + 0x20 > len(buf):
                raise ValueError("Truncated RAHC chunk in NCGR")
            tiles_y, tiles_x = struct.unpack_from("<HH", buf, pos + 8)
            pixel_fmt, _mapping_mode, linear_flag, data_size, data_off = struct.unpack_from(
                "<IIIII", buf, pos + 12
            )
            pixel_start = pos + 8 + data_off
            if pixel_start + data_size > len(buf):
                raise ValueError("Truncated pixel data in RAHC chunk")
            return tiles_x * 8, tiles_y * 8, pixel_fmt, linear_flag, pixel_start, data_size
        pos += chunk_size
    raise ValueError("NCGR missing RAHC chunk")


def _tile_blocks(width: int, height: int) -> tuple[tuple[int, int, int, int, int], ...]:
    if width == 80 and height == 80:
        return _OAM_80X80_BLOCKS
    return ((0, 0, width // 8, height // 8, 0),)


def decode_trainer_ncgr(data: bytes) -> tuple[int, int, list[int]]:
    """Decode a trainer NCGR (RGCN) image into (width, height, linear pixel indices)."""
    raw, _ = _maybe_decompress(data)
    width, height, pixel_fmt, linear_flag, pixel_start, data_size = _parse_ncgr_header(raw)
    px_bytes = raw[pixel_start : pixel_start + data_size]

    if pixel_fmt == 3:
        raw_indices = [0] * (len(px_bytes) * 2)
        for i, b in enumerate(px_bytes):
            raw_indices[i * 2] = b & 0x0F
            raw_indices[i * 2 + 1] = (b >> 4) & 0x0F
    elif pixel_fmt == 4:
        raw_indices = list(px_bytes)
    else:
        raise ValueError(f"Unsupported NCGR pixel format: {pixel_fmt}")

    total_pixels = width * height
    if len(raw_indices) < total_pixels:
        raise ValueError(f"NCGR has {len(raw_indices)} pixels, expected at least {total_pixels}")

    if linear_flag & 1:
        return width, height, raw_indices[:total_pixels]

    grid = [0] * total_pixels
    for ox, oy, tw, th, t_start in _tile_blocks(width, height):
        for ty in range(th):
            for tx in range(tw):
                base = (t_start + ty * tw + tx) * 64
                for py in range(8):
                    dst_row = (oy + ty * 8 + py) * width + ox + tx * 8
                    src_row = base + py * 8
                    grid[dst_row : dst_row + 8] = raw_indices[src_row : src_row + 8]
    return width, height, grid


def encode_trainer_ncgr(template: bytes, indices: list[int], width: int, height: int) -> bytes:
    """Encode linear pixel indices into an NCGR buffer matching template's layout & header."""
    raw, _ = _maybe_decompress(template)
    tpl_w, tpl_h, pixel_fmt, linear_flag, pixel_start, data_size = _parse_ncgr_header(raw)
    if width != tpl_w or height != tpl_h:
        raise ValueError(
            f"Dimensions {width}x{height} do not match template NCGR {tpl_w}x{tpl_h}"
        )
    total_pixels = width * height
    if len(indices) != total_pixels:
        raise ValueError(f"Expected {total_pixels} pixel indices, got {len(indices)}")

    if linear_flag & 1:
        packed_indices = indices
    else:
        packed_indices = [0] * total_pixels
        for ox, oy, tw, th, t_start in _tile_blocks(width, height):
            for ty in range(th):
                for tx in range(tw):
                    base = (t_start + ty * tw + tx) * 64
                    for py in range(8):
                        src_row = (oy + ty * 8 + py) * width + ox + tx * 8
                        dst_row = base + py * 8
                        packed_indices[dst_row : dst_row + 8] = indices[src_row : src_row + 8]

    out = bytearray(raw)
    if pixel_fmt == 3:
        expected_bytes = total_pixels // 2
        if data_size < expected_bytes:
            raise ValueError(f"Template RAHC data_size {data_size} < {expected_bytes}")
        for i in range(expected_bytes):
            p0 = packed_indices[i * 2] & 0x0F
            p1 = packed_indices[i * 2 + 1] & 0x0F
            out[pixel_start + i] = p0 | (p1 << 4)
    elif pixel_fmt == 4:
        if data_size < total_pixels:
            raise ValueError(f"Template RAHC data_size {data_size} < {total_pixels}")
        out[pixel_start : pixel_start + total_pixels] = bytes(v & 0xFF for v in packed_indices)
    else:
        raise ValueError(f"Unsupported NCGR pixel format: {pixel_fmt}")

    return bytes(out)


def _resize_rgba_nearest(
    pixels: list[tuple[int, int, int, int]],
    src_w: int,
    src_h: int,
    dst_w: int,
    dst_h: int,
) -> list[tuple[int, int, int, int]]:
    if src_w == dst_w and src_h == dst_h:
        return pixels
    out: list[tuple[int, int, int, int]] = []
    for y in range(dst_h):
        sy = (y * src_h) // dst_h
        row_off = sy * src_w
        for x in range(dst_w):
            sx = (x * src_w) // dst_w
            out.append(pixels[row_off + sx])
    return out


class TrainerSpritesStore:
    """Read, render, and edit Pokemon Black/White trainer battle sprites in a/0/7/2."""

    def __init__(
        self,
        rom: NDSRom,
        narc_cache: dict[str, NARCArchive] | None = None,
    ) -> None:
        self.rom = rom
        self.narc_cache: dict[str, NARCArchive] = narc_cache if narc_cache is not None else {}
        self._classes_cache: tuple[bytes, list[str]] | None = None

    def _get_narc(self, path: str = TRAINER_SPRITES_NARC) -> NARCArchive:
        narc = self.narc_cache.get(path)
        if narc is None:
            narc = self.rom.get_narc(path)
            self.narc_cache[path] = narc
        return narc

    def _get_trainer_classes(self) -> list[str]:
        sys_text = self._get_narc(SYSTEM_TEXT_NARC)
        raw = sys_text[TRAINER_CLASSES_BANK_ID]
        if self._classes_cache is not None and self._classes_cache[0] is raw:
            return self._classes_cache[1]
        classes = TextFile.from_bytes(raw).strings
        self._classes_cache = (raw, classes)
        return classes

    def _slot_base(self, sprite_id: int) -> tuple[NARCArchive, int]:
        narc = self._get_narc(TRAINER_SPRITES_NARC)
        max_slots = len(narc) // SLOT_STRIDE
        if not (0 <= sprite_id < max_slots):
            raise IndexError(
                f"Trainer sprite slot {sprite_id} out of range (0..{max_slots - 1})"
            )
        base = sprite_id * SLOT_STRIDE
        if not narc[base + 7]:
            raise ValueError(f"Trainer sprite slot {sprite_id} missing NCLR palette (+7)")
        return narc, base

    def list_trainer_sprites(self) -> list[dict[str, Any]]:
        """Return all trainer sprite slots (0..94) with class label and view availability."""
        narc = self._get_narc(TRAINER_SPRITES_NARC)
        classes = self._get_trainer_classes()
        num_slots = len(narc) // SLOT_STRIDE

        result: list[dict[str, Any]] = []
        for sprite_id in range(num_slots):
            base = sprite_id * SLOT_STRIDE
            name = (
                classes[sprite_id]
                if sprite_id < len(classes) and classes[sprite_id]
                else f"Sprite #{sprite_id}"
            )
            result.append(
                {
                    "id": sprite_id,
                    "name": name,
                    "has_front": bool(narc[base + _VIEW_OFFSETS["front"]]),
                    "has_sheet": bool(narc[base + _VIEW_OFFSETS["sheet"]]),
                }
            )
        return result

    def get_trainer_sprite_info(self, sprite_id: int) -> dict[str, Any]:
        """Return metadata, dimensions, views, and 16-color hex palette for a trainer sprite."""
        narc, base = self._slot_base(sprite_id)

        views: list[str] = []
        dimensions: dict[str, list[int]] = {}
        for view_name, off in _VIEW_OFFSETS.items():
            raw = narc[base + off]
            if not raw:
                continue
            dec, _compressed = _maybe_decompress(raw)
            if dec[:4] != b"RGCN":
                continue
            w, h, _fmt, _lin, _pstart, _dsz = _parse_ncgr_header(dec)
            views.append(view_name)
            dimensions[view_name] = [w, h]

        for view_name, (dw, dh) in _DEFAULT_DIMENSIONS.items():
            dimensions.setdefault(view_name, [dw, dh])

        palette = [_rgba_to_hex(c) for c in parse_nclr(narc[base + 7])]
        return {
            "sprite_id": sprite_id,
            "slot_base": base,
            "views": views,
            "dimensions": dimensions,
            "palette": palette,
        }

    def render_trainer_sprite_png(
        self,
        sprite_id: int,
        view: str = "front",
        scale: int = 2,
    ) -> bytes:
        """Render a trainer sprite view ('front' or 'sheet') as RGBA PNG bytes."""
        if view not in _VIEW_OFFSETS:
            raise ValueError(f"Unsupported trainer sprite view {view!r}; expected 'front' or 'sheet'")
        if scale < 1 or scale > 8:
            raise ValueError(f"Scale must be between 1 and 8, got {scale}")

        narc, base = self._slot_base(sprite_id)
        raw = narc[base + _VIEW_OFFSETS[view]]
        if not raw:
            raise ValueError(f"Trainer sprite {sprite_id} has no {view!r} image")

        width, height, indices = decode_trainer_ncgr(raw)
        palette = parse_nclr(narc[base + 7])

        rgba_pixels = [palette[idx] for idx in indices]
        if scale > 1:
            rgba_pixels = _resize_rgba_nearest(
                rgba_pixels, width, height, width * scale, height * scale
            )
            width *= scale
            height *= scale

        return encode_rgba_png(width, height, rgba_pixels)

    def replace_trainer_sprite_from_png(
        self,
        sprite_id: int,
        view: str,
        png_bytes: bytes,
        update_palette: bool = True,
    ) -> dict[str, Any]:
        """Replace a trainer sprite NCGR (and optionally +7 NCLR) from PNG bytes."""
        if view not in _VIEW_OFFSETS:
            raise ValueError(f"Unsupported trainer sprite view {view!r}; expected 'front' or 'sheet'")

        narc, base = self._slot_base(sprite_id)
        off = _VIEW_OFFSETS[view]
        raw_entry = narc[base + off]
        if not raw_entry:
            raise ValueError(f"Trainer sprite {sprite_id} has no {view!r} slot to replace")

        template_dec, _was_compressed = _maybe_decompress(raw_entry)
        tpl_w, tpl_h, _fmt, _lin, _ps, _ds = _parse_ncgr_header(template_dec)
        target_w, target_h = _DEFAULT_DIMENSIONS[view]
        if (tpl_w, tpl_h) != (target_w, target_h):
            target_w, target_h = tpl_w, tpl_h

        src_w, src_h, rgba_pixels = decode_png(png_bytes)
        if src_w != target_w or src_h != target_h:
            rgba_pixels = _resize_rgba_nearest(rgba_pixels, src_w, src_h, target_w, target_h)

        existing_pal = None if update_palette else parse_nclr(narc[base + 7])
        indices, new_pal = quantize_to_16_colors(
            target_w, target_h, rgba_pixels, existing_palette=existing_pal
        )

        new_ncgr = encode_trainer_ncgr(template_dec, indices, target_w, target_h)
        narc[base + off] = compress_lz11(new_ncgr)

        if update_palette:
            narc[base + 7] = build_nclr(narc[base + 7], new_pal)

        return self.get_trainer_sprite_info(sprite_id)

    def update_trainer_palette(
        self,
        sprite_id: int,
        hex_colors: list[str],
    ) -> dict[str, Any]:
        """Directly update the 16 colors of +7 NCLR palette in narc_cache['a/0/7/2']."""
        if len(hex_colors) != 16:
            raise ValueError(f"Expected 16 hex colors, got {len(hex_colors)}")
        narc, base = self._slot_base(sprite_id)

        rgba_palette: list[tuple[int, int, int, int]] = []
        for idx, hex_val in enumerate(hex_colors):
            r, g, b = _parse_hex_color(hex_val)
            rgba_palette.append((r, g, b, 0 if idx == 0 else 255))

        narc[base + 7] = build_nclr(narc[base + 7], rgba_palette)
        return self.get_trainer_sprite_info(sprite_id)
