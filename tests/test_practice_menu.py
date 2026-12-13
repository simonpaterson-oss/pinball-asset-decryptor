"""The PRACTICE folders on the start menu (Simon, 2026-12-13): the project's layout and the modeselect.cfg lines the
Write makes of it (plugins/stern/practice_menu.py, engine._mode_select_cfg)."""

import json
import os

from pinball_decryptor.plugins.stern import practice_menu as PMn

CFG = ("row\t0x007a0000\nleft 60\nright 59\naction 34\ngfx practice.padgfx\n"
       "mode\tbattle 1\tBATTLE VS EBIRAH\nmode\tbattle 2\tBATTLE VS GIGAN\n"
       "ftq_gfx flipper.padgfx\nftq_name POST PASS\nftq_time 10\nftq_time 5\nftq_time 1\n")


def test_simons_layout_is_the_lines_proven_in_the_emulator():
    got = PMn.arrange(CFG, PMn.clean(PMn.EXAMPLE), 36).splitlines()
    head = ["row\t0x007a0000", "left 60", "right 59", "action 34", "gfx practice.padgfx", "ftq_gfx flipper.padgfx",
            "ftq_name POST PASS"]
    tree = ["start 36",
            "hold BASIC TRAINING|TARGET PRACTICE", "hold BASIC TRAINING|SCOOPS AND LOOPS",
            "ftq_folder FLIPPER TRAINING/FLIPPER SKILLS 1", "ftq_time 10", "ftq_time 5", "ftq_time 1",
            "hold FLIPPER TRAINING|FLIPPER SKILLS 2", "hold FLIPPER TRAINING|FLIPPER SKILLS 3",
            "hold FUNCTION TRAINING|BATTLE SELECT", "hold FUNCTION TRAINING|MULTIBALL 1",
            "hold FUNCTION TRAINING|MULTIBALL 2",
            "modes_folder GAME MODES", "mode\tbattle 1\tBATTLE VS EBIRAH", "mode\tbattle 2\tBATTLE VS GIGAN"]
    assert got == head + tree


def test_flipper_techniques_off_leaves_its_folder_out():
    cfg = "\n".join(ln for ln in CFG.splitlines() if not ln.startswith("ftq_")) + "\n"
    got = PMn.arrange(cfg, PMn.clean(PMn.EXAMPLE), 36)
    assert "ftq_folder" not in got and "ftq_time" not in got
    assert "hold FLIPPER TRAINING|FLIPPER SKILLS 2" in got


def test_what_the_tree_has_no_place_for_keeps_the_runtimes_own_folders():
    tree = PMn.clean([{"name": "Basics", "kind": "folder", "items": [{"name": "Target", "kind": "hold"}]}])
    got = PMn.arrange(CFG, tree).splitlines()
    assert "hold BASICS|TARGET" in got
    assert not any(ln.startswith(("modes_folder", "ftq_folder", "start ")) for ln in got)
    assert got[-5:] == ["ftq_time 10", "ftq_time 5", "ftq_time 1", "mode\tbattle 1\tBATTLE VS EBIRAH",
                        "mode\tbattle 2\tBATTLE VS GIGAN"]


def test_names_fit_the_screen_and_the_runtime():
    assert PMn.name_of(" scoops  and/loops|x ") == "SCOOPS AND LOOPS X"
    assert len(PMn.name_of("x" * 80)) == PMn.NAME_MAX
    said = []
    deep = [{"name": "A" * 30, "kind": "folder", "items": [{"name": "B" * 30, "kind": "folder", "items": [
        {"name": "C" * 30, "kind": "folder", "items": [{"name": "D", "kind": "hold"}]}]}]}]
    got = PMn.arrange(CFG, PMn.clean(deep), log=lambda t, lvl: said.append(t))
    assert "hold " not in got
    assert said and "too deep" in said[0]
    loose = PMn.arrange(CFG, PMn.clean([{"name": "Lonely", "kind": "hold"}]), log=lambda t, lvl: said.append(t))
    assert "hold " not in loose and "not in a folder" in said[-1]


def test_the_runtime_keeps_room_for_the_paths_and_names():
    src = open(os.path.join(os.path.dirname(__file__), "..", "tools", "spike2_emu", "modes", "sdk",
                            "pad_mode_runtime.c"), encoding="utf-8", errors="replace").read()
    assert "#define FRAME_PATH_MAX 64" in src and PMn.PATH_MAX == 63
    assert "char name[40]; int launch; char folder[64];" in src and PMn.NAME_MAX < 40
    assert "#define N_OWN_CHALLENGE 96" in src and PMn.ENTRIES_MAX == 96
    for word in ('"start "', '"modes_folder "', '"hold "', '"ftq_folder "'):
        assert word in src


def test_the_layout_is_kept_in_the_project(tmp_path):
    project = str(tmp_path)
    assert PMn.load(project) is None
    PMn.save(project, PMn.EXAMPLE)
    assert PMn.load(project) == PMn.clean(PMn.EXAMPLE)
    raw = json.load(open(os.path.join(project, ".staged_changes.json"), encoding="utf-8"))
    assert raw[PMn.STAGED_KEY]["tree"][0]["name"] == "BASIC TRAINING"
    PMn.save(project, None)
    assert PMn.load(project) is None


def test_the_engine_lays_the_cfg_out_by_the_project():
    src = open(os.path.join(os.path.dirname(__file__), "..", "pinball_decryptor", "plugins", "stern", "engine.py"),
               encoding="utf-8").read()
    body = src[src.index("def _mode_select_cfg("):src.index("def _game_history_cfg(")]
    assert "cfg = _PMn.arrange(cfg, tree, start, menu.log)" in body
    assert body.index("cfg += ftq") < body.index("_PMn.arrange") < body.index("f.write(cfg)")


def test_the_page_is_told_what_the_write_would_leave_off():
    deep = PMn.clean([{"name": "A" * 30, "kind": "folder", "items": [{"name": "B" * 30, "kind": "folder", "items": [
        {"name": "C" * 10, "kind": "hold"}]}]}, {"name": "Lonely", "kind": "hold"}])
    why = PMn.problems(deep)
    assert any("Too deep" in w for w in why.values())
    assert why["LONELY"].startswith("Not in a folder")
    assert PMn.problems(PMn.clean(PMn.EXAMPLE)) == {}


def test_the_start_menu_drawing_is_spike2s_until_pad_reads_a_machines_own():
    scr = PMn.screen("")
    assert scr["source"] == "pad" and scr["group"] == "PRACTICE"
    assert scr["own"] == ["STANDARD", "COMPETITION", "CHALLENGE"]
    assert (scr["change"], scr["open"], scr["pick"], scr["hold"]) == (
        "USE FLIPPERS TO CHANGE", "ACTION TO OPEN", "START TO SELECT", "NOT SET UP YET")
    scr["own"].append("X")
    assert PMn.screen("")["own"] == ["STANDARD", "COMPETITION", "CHALLENGE"]   # a copy each time
    assert PMn.game_modes("") == []


def test_the_page_saves_the_maps_layout(tmp_path, monkeypatch):
    from pinball_decryptor.webui.tabs import playopts as PO
    tab = PO.PlayOptionsTab.__new__(PO.PlayOptionsTab)
    monkeypatch.setattr(tab, "_project", lambda: str(tmp_path), raising=False)
    monkeypatch.setattr(tab, "publish", lambda: None, raising=False)
    tree = [{"name": "drills", "kind": "folder", "items": [{"name": "ramp shots", "kind": "hold"}]},
            {"name": "GAME MODES", "kind": "modes"}]
    assert tab.set_practice_tree(tree)
    assert PMn.load(str(tmp_path))[0] == {"name": "DRILLS", "kind": "folder",
                                          "items": [{"name": "RAMP SHOTS", "kind": "hold", "items": []}]}
    tab.set_practice_layout(False)
    assert PMn.load(str(tmp_path)) is None


def test_the_map_steps_the_screen_as_the_runtime_does():
    js = open(os.path.join(os.path.dirname(__file__), "..", "pinball_decryptor", "webui", "static", "js", "tabs",
                           "practice_map.js"), encoding="utf-8").read()
    # past either end of a folder climbs one level, the top wraps (pad_mode_runtime.c challenge_frame_edge)
    assert "if (!nav.folders.length) return setNav({ folders: [], i: (j + list.length) % list.length });" in js
    assert "const up = nav.folders.slice(0, -1);" in js
    assert 'call("playopts.set_practice_tree", next);' in js
    assert '"hidden"' not in js                       # app.css hides .hidden: the map's own class is pm-unlisted
