"""Simon (2026-12-15: "DO NOT treat coop entries any differently at all ... ANYTHING that can be changed in the menu
must be exposed and be adjustable with our new system ... in coop we should be able to change items into a list"):
co-op's start menu entries are the Attract menu map's own folders - every folder's facility (style, timers, help,
alternative text, Not used, rename, drag) - and co-op's own entries are switched off once the map keeps them. The
operator's co-op rows still rule which of them the machine offers."""
import os

import pytest

from pinball_decryptor.plugins.stern import coop_play as CP
from pinball_decryptor.plugins.stern import practice_menu as P

SRC = os.path.join(os.path.dirname(__file__), "..", "tools", "spike2_emu", "modes", "sdk", "pad_mode_runtime.c")


@pytest.fixture
def coop(monkeypatch, tmp_path):
    """A project with co-op on, its characters and every style of co-op and teams in the grid."""
    monkeypatch.setattr(CP, "load", lambda p: True)
    monkeypatch.setattr(CP, "load_characters", lambda p: ["x"])
    monkeypatch.setattr(CP, "load_grid", lambda p: sum(CP.grid_bit(g, st) for g in ("coop", "teams")
                                                       for st in CP.STYLES_DEFAULT))
    return str(tmp_path)


def _sidecar(project):
    from pinball_decryptor.core import staged_changes
    return staged_changes.load(project).get(P.STAGED_KEY)


def test_coop_shows_as_folders_with_no_layout_kept_yet(coop):
    tree = P.shown_tree(coop)
    assert [n["name"] for n in tree[:2]] == ["CO-OP PLAY", "TEAM PLAY"]
    assert all(n["kind"] == "folder" for n in tree[:2])                      # ordinary folders, nothing special
    assert P.options(coop)["coop_own"] == "off"                              # co-op's own entries not drawn twice
    assert P.load(coop) is None                                              # nothing kept: the card is as it was


def test_the_first_save_keeps_them_and_switches_co_ops_own_off(coop):
    P.save(coop, P.clean(P.PLAIN))                                           # e.g. a layout button
    raw = _sidecar(coop)
    assert raw["coop_own"] == "off" and P.has_coop_games(raw["tree"])
    assert [n["name"] for n in raw["tree"][:2]] == ["CO-OP PLAY", "TEAM PLAY"]
    P.save(coop, raw["tree"])                                                # never twice
    assert [n["name"] for n in _sidecar(coop)["tree"]].count("CO-OP PLAY") == 1


def test_the_map_s_own_tree_is_kept_as_it_is(coop):
    shown = P.shown_tree(coop)
    without = [n for n in shown if n["name"] != "TEAM PLAY"]                 # the owner took TEAM PLAY off
    P.save(coop, without, from_map=True)
    raw = _sidecar(coop)
    assert "TEAM PLAY" not in [n["name"] for n in raw["tree"]] and raw["coop_own"] == "off"
    assert [n["name"] for n in P.load(coop)].count("TEAM PLAY") == 0         # does not come back


def test_a_folder_of_co_op_takes_a_style_and_goes_on_the_card(coop):
    tree = P.shown_tree(coop)
    tree[0]["style"] = "list"                                                # Simon's picture: no drop-down before
    P.save(coop, tree, from_map=True)
    out = P.arrange("", P.load(coop), opts=P.options(coop)).splitlines()
    assert "coop_own hidden" in out
    assert any(ln.startswith("coopgame CO-OP PLAY|CO-OP NORMAL|1|1") for ln in out)
    assert any(ln.startswith("fstyle CO-OP PLAY|list") or "CO-OP PLAY" in ln and "list" in ln for ln in out
               if not ln.startswith("coopgame"))


def test_the_owner_s_words_and_order_carry_over(coop):
    opts = {"coop_names": {"coop": "PLAY TOGETHER"}, "coop_hints": {"coop": "TEAM UP"},
            "style_order": {"coop": ["enhanced", "normal", "characters"]}, "shape_order": ["3v1", "2v2", "2v1"],
            "step_text": {"style/CO-OP/ENHANCED": {"name": "SUPER CO-OP", "help": "ALL POWERS"}}}
    t = P.coop_today(coop, opts)
    assert t[0]["name"] == "PLAY TOGETHER" and t[0]["help"] == "TEAM UP"
    assert [n["name"] for n in t[0]["items"]] == ["SUPER CO-OP", "CO-OP NORMAL", "CO-OP CHARACTERS"]
    assert t[0]["items"][0]["help"] == "ALL POWERS"
    assert [f["name"] for f in t[1]["items"]] == ["TEAMS 3 VS 1", "TEAMS 2 VS 2", "TEAMS 2 VS 1"]


def test_a_layout_with_co_op_games_already_is_left_alone(coop):
    mine = P.clean([{"name": "MINE", "kind": "folder", "items": [{"name": "C", "kind": "coop", "game": "coop"}]}])
    P.save(coop, mine)
    assert [n["name"] for n in _sidecar(coop)["tree"]] == ["MINE"]


def test_no_co_op_no_change(monkeypatch, tmp_path):
    monkeypatch.setattr(CP, "load", lambda p: False)
    assert P.shown_tree(str(tmp_path)) == P.clean(P.PLAIN)
    assert P.options(str(tmp_path))["coop_own"] == "shown"


def test_the_map_has_no_co_op_step_switch_nor_a_co_op_set_button():
    pm = open(os.path.join(os.path.dirname(__file__), "..", "pinball_decryptor", "webui", "static", "js", "tabs",
                           "practice_map.js"), encoding="utf-8").read()
    assert "Co-op's own: shown" not in pm and "Co-op's own: hidden" not in pm
    assert "+ Co-op's games" not in pm and "+ Co-op</div>" not in pm   # Simon (2026-12-16): entries pick what they play


def test_the_operator_s_rows_still_rule_our_co_op_entries():
    src = open(SRC, encoding="utf-8").read()
    fn = src.split("static int frame_coop_offered(int stock)")[1][:1600]
    assert "team_menu_kinds(kinds)" in fn and "sty_grid_count(kind)" in fn and "sty_grid_style(kind, style)" in fn
    assert "frame_coop_offered(own_challenge[k].stock)" in src


def test_inside_a_top_folder_its_own_big_word_shows():
    """Emulator, 2026-12-15: TEAMS 2 VS 2 inside TEAM PLAY read the menu's group word where co-op's own read TEAMS."""
    src = open(SRC, encoding="utf-8").read()
    assert "static const char *fcaption_inside(const char *path)" in src
    assert "frame_path[0] ? fcaption_inside(frame_path)" in src


def test_an_entry_in_a_list_blanks_the_hint_and_never_copies_nothing():
    """Emulator, 2026-12-15: a co-op entry in a List folder crashed the game (the hint's words were none)."""
    src = open(SRC, encoding="utf-8").read()
    fn = src.split("static const char *challenge_frame_hint_text(int kind)\n{")[1].split("\n}\n")[0]
    assert 'kind == 4 ? " "' in fn
