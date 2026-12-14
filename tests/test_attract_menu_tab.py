"""The Attract menu tab (Simon, 2026-12-14): the start menu's countdown and PRACTICE folders on a tab of their own,
above Service menu, its map the Service menu tab's ("we MUST be as consistent as possible across as many areas as
possible")."""
import os

from pinball_decryptor.webui import tabs
from pinball_decryptor.webui.tabs import attractmenu as AM

ROOT = os.path.join(os.path.dirname(__file__), "..", "pinball_decryptor", "webui", "static")


def _js(name):
    with open(os.path.join(ROOT, "js", "tabs", name), encoding="utf-8") as f:
        return f.read()


def test_the_tab_sits_just_above_service_menu():
    keys = [t[0] for t in tabs.TABS]
    assert keys.index("attractmenu") + 1 == keys.index("svcmenu")


def test_play_options_no_longer_has_the_two_pages():
    from pinball_decryptor.webui.tabs import playopts as PO
    assert [s[0] for s in PO.SUBS] == ["handicap", "coop", "online", "flipper"]


def test_the_map_is_the_service_menus():
    js = _js("practice_map.js")
    assert 'from "./svcmenu.js"' in js
    for word in ("sm-board-card", "Arrange the menu", "mm-wires", "mm-side", "+ Add Folder", "See it on the machine",
                 "Save layout…", "Load layout…", "Automatic layout", "Example layout", "sm-example-on", "mm-warn"):
        assert word in js, word
    for f in ("attractmenu.save_layout", "attractmenu.load_layout", "attractmenu.clear_layout",
              "attractmenu.set_practice_tree", "attractmenu.set_practice_layout"):
        assert f in js, f


def test_the_layout_file_kind():
    assert AM.AttractMenuTab.LAYOUT_FILE_KIND == "pad-attract-menu-layout"


def test_a_game_modes_name_and_help_go_on_the_card():
    """Simon (2026-12-14: "the user needs to be able to edit"): the owner's name for one of the game's modes and a help
    line for any entry of a folder PAD fills, written by the entry's own name"""
    from pinball_decryptor.plugins.stern import practice_menu as P
    tree = P.clean([{"name": "GAME MODES", "kind": "modes", "names": {"Battle vs Gigan": "gigan fight"},
                     "helps": {"BATTLE VS GIGAN": "Fight Gigan.", "BATTLE VS EBIRAH": "|"}},
                    {"name": "F", "kind": "folder", "items": [{"name": "FT", "kind": "flipper", "names": {"10 MINUTES": "X"},
                                                               "helps": {"10 MINUTES": "Ten."}}]}])
    assert tree[0]["names"] == {"BATTLE VS GIGAN": "GIGAN FIGHT"} and tree[0]["helps"] == {"BATTLE VS GIGAN": "Fight Gigan."}
    assert "names" not in tree[1]["items"][0]                   # the runtime names Flipper Techniques' lengths
    text = "gfx x\nmode\tA 1\tBattle vs Gigan\nmode\tA 2\tBattle vs Ebirah\nftq_time 10\n"
    out = P.arrange(text, tree).splitlines()
    assert "mode\tA 1\tGIGAN FIGHT" in out and "mode\tA 2\tBattle vs Ebirah" in out
    assert "help GAME MODES/GIGAN FIGHT|Fight Gigan." in out
    assert "help F/FT/10 MINUTES|Ten." in out


def test_the_screen_is_the_games_own_start_menu():
    """Simon (2026-12-14): "The preview doesn't really look like it does on the table" - the game's own scene drawn
    with the page's words (only where a Godzilla extraction is on this PC)"""
    import pytest
    from pinball_decryptor.plugins.stern import start_screen as SS
    project = os.path.join(os.environ.get("PAD494_CARDS", ""), "Godzilla PREMIUM ORIGINAL V1.16 EXTRACTION")
    if not os.path.isfile(os.path.join(project, "images", "scene_textures", "scene_tree.json")):
        pytest.skip("no Godzilla extraction here")
    url = SS.picture(project, "PRACTICE", "FLIPPER TRAINING", "USE FLIPPERS TO CHANGE / ACTION TO OPEN", "30")
    assert url and url.startswith("data:image/jpeg;base64,")
    assert SS.picture("", "X") is None
