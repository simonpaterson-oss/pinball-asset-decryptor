"""The Attract menu tab (Simon, 2026-12-14).

Simon: "this is not really a "Practice Menu" anymore is it. It is an Attract Menu and like the service menu lets give
it it's own tab above service menu. All settings for it should be in there including countdown".

The menu both flipper buttons open in attract (CHOOSE YOUR MODE OF PLAY): how long it waits (its countdown and the
service menu's MENU COUNTDOWN row, plugins/stern/start_menu.py), and its PRACTICE folders - their layout on a map,
the menu style, the controls, the List's size, colours and help lines (plugins/stern/practice_menu.py). The settings
were on two Play options pages; their reading and saving stay the Play options service's (the project and the Modes
service are its), this tab shows them and asks it to save."""

from .base import TabService, rpc


class AttractMenuTab(TabService):
    ns = "attractmenu"
    key = "Attract Menu"
    label = "Attract menu"
    group = "Make"
    icon = "list"

    def __init__(self, window):
        super().__init__(window)
        self.set(project="", practice={}, startmenu={},
                 none_why="Open or extract a Stern Spike 2 card project first (Extract tab): the menu is the project's.")

    def _po(self):
        return self.window.service("playopts")

    def _project(self):
        po = self._po()
        try:
            return po._project() if po is not None else ""
        except Exception:                                   # noqa: BLE001 - no project yet
            return ""

    def publish(self):
        po = self._po()
        project = self._project()
        if po is None or not project:
            self.set(project="", practice={}, startmenu={})
            return
        self.set(project=project, practice=po._practice(project), startmenu=po._start_menu(project))

    def _after(self, ok):
        self.publish()
        return ok

    # ---- the countdown (start_menu.py)
    @rpc
    def set_start_menu(self, count):
        """The start menu's countdown: seconds, or None for the game's own."""
        po = self._po()
        return self._after(bool(po is not None and po.set_start_menu(count)))

    @rpc
    def set_start_menu_row(self, on):
        """MENU COUNTDOWN on the card or not: the Service menu tab's own row switch."""
        po = self._po()
        return self._after(bool(po is not None and po.set_start_menu_row(on)))

    # ---- the PRACTICE folders (practice_menu.py)
    @rpc
    def set_practice_layout(self, folders):
        """Simon's example layout on the card (True), or the plain menu (GAME MODES and FLIPPER TECHNIQUES)."""
        po = self._po()
        return self._after(bool(po is not None and po.set_practice_layout(folders)))

    @rpc
    def set_practice_options(self, changes):
        """The menu style, the controls and the List's size and colours (a change that leaves no way back is refused)."""
        po = self._po()
        return self._after(bool(po is not None and po.set_practice_options(changes)))

    @rpc
    def set_practice_tree(self, tree):
        """The layout as the map left it."""
        po = self._po()
        return self._after(bool(po is not None and po.set_practice_tree(tree)))

    def on_show(self):
        self.publish()

    def on_project(self, folder):
        if self.shown():
            self.publish()

    def on_manufacturer(self, mfr):
        if self.shown():
            self.publish()


TAB = AttractMenuTab
