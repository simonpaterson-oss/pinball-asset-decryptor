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
