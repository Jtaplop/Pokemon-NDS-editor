import hashlib
import json
import os
import sys
from pathlib import Path

ROOT_DIR = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT_DIR))

from core import (
    DialoguesStore,
    MapsStore,
    MovesStore,
    NDSRom,
    PokemonStore,
    SpritesStore,
    TrainerSpritesStore,
    TrainersStore,
    crc16_modbus,
    decode_png,
    encode_rgba_png,
)

with open(ROOT_DIR / "config.json", "r", encoding="utf-8") as fh:
    CFG = json.load(fh)

ROM_PATH = Path(CFG["rom_path"])
EXPORTS_DIR = Path(CFG["exports_dir"])
TEST_EXPORT_PATH = EXPORTS_DIR / "_test_verify.nds"


def sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with open(path, "rb") as f:
        while True:
            chunk = f.read(4 * 1024 * 1024)
            if not chunk:
                break
            h.update(chunk)
    return h.hexdigest()


def run_tests() -> None:
    assert ROM_PATH.exists(), f"Source ROM missing: {ROM_PATH}"
    EXPORTS_DIR.mkdir(parents=True, exist_ok=True)
    if TEST_EXPORT_PATH.exists():
        TEST_EXPORT_PATH.unlink()

    orig_stat = ROM_PATH.stat()

    # 1. Open original ROM and instantiate all 5 stores with shared narc_cache
    rom = NDSRom(str(ROM_PATH))
    narc_cache = {}
    poke_store = PokemonStore(rom, narc_cache=narc_cache)
    move_store = MovesStore(rom, narc_cache=narc_cache)
    trainer_store = TrainersStore(rom, narc_cache=narc_cache)
    dialogue_store = DialoguesStore(rom, narc_cache=narc_cache)
    sprite_store = SpritesStore(rom, narc_cache=narc_cache)
    trainer_sprite_store = TrainerSpritesStore(rom, narc_cache=narc_cache)
    maps_store = MapsStore(rom, narc_cache=narc_cache)

    # Read baseline data
    bulba = poke_store.get_pokemon(1)
    assert bulba["name"] == "Bulbasaur", f"Unexpected species #1: {bulba['name']}"
    assert bulba["hp"] == 45 and bulba["spa"] == 65

    pound = move_store.get_move(1)
    assert pound["name"] == "Destructor", f"Unexpected move #1: {pound['name']}"
    assert pound["power"] == 40 and pound["accuracy"] == 100

    tr1 = trainer_store.get_trainer(1)
    assert tr1["num_pokemon"] >= 1 and len(tr1["party"]) == tr1["num_pokemon"]

    story_bank0 = dialogue_store.get_bank("a/0/0/3", 0, offset=0, limit=10)
    assert story_bank0["total"] > 0 and len(story_bank0["entries"]) > 0

    bulba_png = sprite_store.render_sprite_png(1, view="front", shiny=False, scale=1)
    w, h, pixels = decode_png(bulba_png)
    assert (w, h) == (96, 96) and len(pixels) == 96 * 96
    assert pixels[0][3] == 0, "Corner pixel (0,0) of Bulbasaur should be transparent"

    tr_spr0 = trainer_sprite_store.render_trainer_sprite_png(0, view="front", scale=1)
    tw, th, tpx = decode_png(tr_spr0)
    assert (tw, th) == (80, 80) and tpx[0][3] == 0

    world = maps_store.get_world_map()
    assert world["width"] == 29 and world["height"] == 27 and len(world["cells"]) == 783
    chunk0 = maps_store.get_map_chunk(0)
    assert chunk0["width"] == 32 and chunk0["height"] == 32 and len(chunk0["tiles"]) == 1024
    tex_list = maps_store.list_textures(2)
    assert len(tex_list["textures"]) > 0

    print("[1/4] Baseline reads passed (8 subsystems incl. Trainer Sprites, World Map 29x27, Chunk 32x32, BTX0)")

    # 2. Apply edits in memory across all 5 modules
    poke_store.update_pokemon(1, {
        "name": "BulbaPrime",
        "pokedex_category": "Pokémon Prueba",
        "hp": 99,
        "atk": 88,
        "type1": 11,
        "type2": 3,
        "learnset": [{"move_id": 1, "level": 1}, {"move_id": 53, "level": 5}],
        "evolutions": [{"method": 4, "param": 20, "target_species": 2}],
    })

    move_store.update_move(1, {
        "name": "MegagolpeTest",
        "description": "Ataque de prueba modificado.",
        "power": 120,
        "pp": 15,
        "category": 1,
    })

    new_party = list(tr1["party"])
    new_party[0] = {
        "species_id": 495,
        "form": 0,
        "level": 50,
        "iv": 255,
        "ability_slot": 1,
        "gender_flag": 0,
        "held_item": 1,
        "moves": [1, 33, 53, 85],
    }
    trainer_store.update_trainer(1, {
        "name": "EntrenadorTest",
        "party": new_party,
    })

    test_dialogue = "Hola desde PokéForge Gen 5.{CMD:BE01}\nPrueba de diálogo."
    dialogue_store.update_entries("a/0/0/3", 0, [{"index": 0, "text": test_dialogue}])

    # Build a synthetic 96x96 RGBA PNG with transparent border and colored center block
    test_pixels = [(0, 0, 0, 0)] * (96 * 96)
    for y in range(24, 72):
        for x in range(24, 72):
            test_pixels[y * 96 + x] = (248, 32, 32, 255) if (x + y) % 2 == 0 else (32, 128, 248, 255)
    raw_rgba = b"".join(bytes(px) for px in test_pixels)
    test_png = encode_rgba_png(96, 96, raw_rgba)
    sprite_store.replace_sprite_from_png(1, view="front", png_bytes=test_png, update_palette="normal")
    custom_shiny_pal = ["#000000", "#F8F800"] + ["#102030"] * 14
    sprite_store.update_palette(1, shiny=True, hex_colors=custom_shiny_pal)

    # Trainer Sprite edit (80x80 front)
    tr_pixels = [(0, 0, 0, 0)] * (80 * 80)
    for y in range(20, 60):
        for x in range(20, 60):
            tr_pixels[y * 80 + x] = (248, 200, 32, 255)
    tr_png = encode_rgba_png(80, 80, b"".join(bytes(px) for px in tr_pixels))
    trainer_sprite_store.replace_trainer_sprite_from_png(0, view="front", png_bytes=tr_png, update_palette=True)

    # Map Chunk tile edit (Chunk 0, tile (5, 5) -> tall grass walkable)
    maps_store.update_map_chunk(0, [{"x": 5, "y": 5, "elevation": 2, "behavior": 2, "collision": 0x0080}])

    # BTX0 Map Texture edit (texture_id=2, first editable texture)
    editable_tex = next(t for t in tex_list["textures"] if t["editable"] and t["fmt"] in (2, 3, 4))
    tw_m, th_m = editable_tex["width"], editable_tex["height"]
    tex_px = [(248, 64, 64, 255)] * (tw_m * th_m)
    tex_png = encode_rgba_png(tw_m, th_m, b"".join(bytes(px) for px in tex_px))
    maps_store.replace_texture_png(2, editable_tex["index"], tex_png, update_palette=True)

    print("[2/4] In-memory edits applied across all 8 subsystems")

    # 3. Export to _test_verify.nds
    modified_files = {path: narc.to_bytes() for path, narc in narc_cache.items()}
    export_stats = rom.export(str(TEST_EXPORT_PATH), modified_files)
    assert TEST_EXPORT_PATH.exists(), "Exported ROM was not created"
    assert not export_stats["dsi_collision"], f"Unexpected DSi collision: {export_stats}"

    print(f"[3/4] Exported ROM verified: {TEST_EXPORT_PATH.name}, CRC=0x{export_stats['header_crc']:04X}, modified NARCs={sorted(modified_files.keys())}")

    # 4. Re-open exported ROM from scratch and verify every edit + header/FAT integrity
    try:
        rom2 = NDSRom(str(TEST_EXPORT_PATH))
        with open(TEST_EXPORT_PATH, "rb") as f:
            hdr2 = f.read(0x200)
        import struct
        logo_crc_stored, hdr_crc_stored = struct.unpack_from("<HH", hdr2, 0x15C)
        assert logo_crc_stored == crc16_modbus(hdr2[0xC0:0x15C]), "Logo CRC mismatch in exported ROM"
        assert hdr_crc_stored == crc16_modbus(hdr2[:0x15E]), "Header CRC mismatch in exported ROM"
        assert len(rom2.list_files()) == len(rom.list_files()), "NitroFS file count changed!"

        cache2 = {}
        poke2 = PokemonStore(rom2, narc_cache=cache2).get_pokemon(1)
        assert poke2["name"] == "BulbaPrime", f"Pokemon name mismatch: {poke2['name']}"
        assert poke2["pokedex_category"] == "Pokémon Prueba"
        assert poke2["hp"] == 99 and poke2["atk"] == 88
        assert poke2["learnset"] == [{"move_id": 1, "move_name": "MegagolpeTest", "level": 1}, {"move_id": 53, "move_name": "Lanzallamas", "level": 5}]
        assert poke2["evolutions"][0] == {"slot": 0, "method": 4, "param": 20, "target_species": 2, "target_name": "Ivysaur"}

        mv2 = MovesStore(rom2, narc_cache=cache2).get_move(1)
        assert mv2["name"] == "MegagolpeTest"
        assert mv2["description"] == "Ataque de prueba modificado."
        assert mv2["power"] == 120 and mv2["pp"] == 15

        tr2 = TrainersStore(rom2, narc_cache=cache2).get_trainer(1)
        assert tr2["name"] == "EntrenadorTest"
        assert tr2["party"][0]["species_id"] == 495
        assert tr2["party"][0]["level"] == 50
        assert tr2["party"][0]["moves"] == [1, 33, 53, 85]
        assert tr2["party"][0]["held_item"] == 1

        dlg2 = DialoguesStore(rom2, narc_cache=cache2).get_bank("a/0/0/3", 0, offset=0, limit=5)
        assert dlg2["entries"][0]["text"] == test_dialogue

        spr_store2 = SpritesStore(rom2, narc_cache=cache2)
        png2 = spr_store2.render_sprite_png(1, view="front", shiny=False, scale=1)
        w2, h2, px2 = decode_png(png2)
        assert (w2, h2) == (96, 96)
        assert px2[0][3] == 0 and px2[48 * 96 + 48][3] == 255
        # Red or blue quantized RGB555 at center (5-bit scaled to full 8-bit)
        center_r, center_g, center_b, _ = px2[48 * 96 + 48]
        assert (center_r, center_g, center_b) in {(255, 33, 33), (33, 132, 255)}, f"Got {(center_r, center_g, center_b)}"

        spr_info2 = spr_store2.get_sprite_info(1)
        assert spr_info2["palette_shiny"][1] == "#FFFF00", f"Got {spr_info2['palette_shiny'][1]}"

        tr_spr2 = TrainerSpritesStore(rom2, narc_cache=cache2).render_trainer_sprite_png(0, view="front", scale=1)
        tw2, th2, tpx2 = decode_png(tr_spr2)
        assert (tw2, th2) == (80, 80) and tpx2[0][3] == 0 and tpx2[40 * 80 + 40][3] == 255

        maps2 = MapsStore(rom2, narc_cache=cache2)
        chunk0_2 = maps2.get_map_chunk(0)
        tile_5_5 = chunk0_2["tiles"][5 * 32 + 5]
        assert tile_5_5["elevation"] == 2 and tile_5_5["behavior"] == 2 and tile_5_5["collision"] == 0x0080

        tex_png2 = maps2.render_texture_png(2, editable_tex["index"], scale=1)
        w_t2, h_t2, px_t2 = decode_png(tex_png2)
        assert (w_t2, h_t2) == (tw_m, th_m) and px_t2[0][:2] == (255, 66)

        # Confirm source ROM remained untouched
        after_stat = ROM_PATH.stat()
        assert orig_stat.st_size == after_stat.st_size and orig_stat.st_mtime_ns == after_stat.st_mtime_ns
        print("[4/4] Re-opened exported ROM from scratch: ALL 8 SUBSYSTEM ROUNDTRIPS PASSED!")
    finally:
        if TEST_EXPORT_PATH.exists():
            TEST_EXPORT_PATH.unlink()
            print(f"Cleaned up temporary test ROM: {TEST_EXPORT_PATH}")


if __name__ == "__main__":
    run_tests()
