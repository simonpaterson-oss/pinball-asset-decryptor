"""Simon (2026-12-20, "Fix the failure"): the menu's category table holds at most CategoryTable.max_records (127 on
Godzilla LE 1.16, 126 on Pro 1.17 - 20 settings of the app's in folders). Every one of the 24 settings laid out in folders
needed 129-130: the Write refused the whole plan and every setting of ours, Practice Mode too, was left off the card.
Now the ones that fit go and only the last ones placed are left off, each with the room refusal. Rewriting the table
end's #hi to pass the limit made Pro 1.17's service menu hang on opening (emulator), so the limit stays."""

import json
import os

import pytest

from pinball_decryptor.plugins.stern import menu_settings as MS

GAMES = [p for p in (os.environ.get("PAD_GODZILLA_116_GAME", ""), os.environ.get("PAD_GODZILLA_PRO_117_GAME", ""))
         if p and os.path.isfile(p)]

PAGES = [
    {"name": "Look & Sound", "keys": ["image_set", "music_mode", "audio_profile"], "under": "machine", "id": "a"},
    {"name": "Players", "keys": ["difficulty", "handicap", "prolonged_comp"], "under": "machine", "id": "b"},
    {"name": "Alternative Modes", "keys": ["online_coop"], "under": "machine", "id": "c"},
    {"name": "Extras A", "keys": ["coop_pick_time", "coop_awards"], "under": "machine", "id": "d", "in": "c"},
    {"name": "Options", "keys": ["alt_avail", "alt_pick", "alt_style"], "under": "machine", "id": "e", "in": "c"},
    {"name": "Accessibility", "keys": ["colour_blind", "spoken_scores"], "under": "machine", "id": "f"},
    {"name": "Boot Menu", "keys": ["boot_show", "boot_timer", "boot_flip"], "under": "machine", "id": "g"},
    {"name": "Extras", "keys": ["game_history"], "under": "machine", "id": "h"},
    {"name": "Start Menu", "keys": ["custom_menus", "menu_countdown"], "under": "machine", "id": "i"},
    {"name": "Here", "keys": ["video_modes"], "under": "adjust", "id": "j"},
]


def test_max_records_is_the_one_byte_of_lo():
    cat = MS.CategoryTable(va=0, records=((1, 1, 1),) * 107, literal_off=0, size_offs=(0, 0), end_off=0, end_hi=0x500)
    assert cat.max_records() == 127


@pytest.mark.skipif(not GAMES, reason="needs a Godzilla 1.16 / Pro 1.17 game program (PAD_GODZILLA_116_GAME, "
                                      "PAD_GODZILLA_PRO_117_GAME)")
@pytest.mark.parametrize("game", GAMES)
def test_too_many_in_folders_leaves_only_the_last_off(game, tmp_path):
    from pinball_decryptor.plugins.stern import service_menu as SM
    from pinball_decryptor.plugins.stern.adjustments import AdjustmentTable
    on = [k for p in PAGES for k in p["keys"]]
    (tmp_path / ".staged_changes.json").write_text(json.dumps({"service_menu": {"on": on, "pages": PAGES}}))
    jobs = SM.arrange(str(tmp_path), SM.placeholder_jobs(str(tmp_path), set(), lambda *a, **k: None))
    t = AdjustmentTable(open(game, "rb").read())
    settings, _w, cat, refused = MS.plan_many(t, [j.wanted() for j in jobs])
    assert cat.records_with(*settings) <= cat.max_records()
    MS.table_writes(t, cat, 0x900000, *settings)        # writes as the Write does
    assert refused and all(v.startswith(MS.ROOM_REFUSAL) for v in refused.values())
    placed = [s.key for s in settings if not MS.is_slot(s) and not MS.is_fixed(s)]
    assert len(placed) >= 20 and len(placed) + len(refused) == len(on)


def test_the_finished_write_names_the_ones_left_off():
    from pinball_decryptor.plugins.stern import engine, pipeline
    counts = engine._with_stock_modes((0, 0, 0, 0), menu=[("HANDICAP", False)], menu_off=["VIDEO MODES", "DEFAULT STYLE"])
    parts = pipeline._menu_parts(counts)
    assert parts == ["1 service menu setting(s) (HANDICAP)"]
    assert pipeline._menu_left_off_note(counts) == (
        "\nLeft off because the service menu is full: VIDEO MODES, DEFAULT STYLE. Move some settings to Not used on the "
        "Service menu tab to make room.")
    assert pipeline._menu_left_off_note(engine._with_stock_modes((0, 0, 0, 0), menu=[("HANDICAP", False)])) == ""
