"""Play options: what changes how the game plays or reports and keeps Insider Connected (PAD-1204).

David: the Modes tab's banner says a card with modes sends nothing to Insider Connected, so people reading it took
every tick on that tab to cost them Insider Connected, and the ticks had grown too crammed beside the mode list.
Handicap per player (PAD-1033), Prolonged Competition (PAD-1041), inactivity pausing the timers (PAD-1022) and
phone Wi-Fi QR codes (PAD-1894) change no score, so a card carrying only those stays on Insider Connected: they have a tab of
their own that says so. The score feed (PAD-1204) was here until it moved to the Network tab
(webui/tabs/network.py) with remote access: both only matter on the owner's home network.

The options' state and actions stay the Modes service's (``modes.set_handicap``, ``modes.set_prolonged_comp``,
``modes.set_idle_pause``, ``modes.set_wifi_qr``, the handicap levels dialog): this tab asks it to publish them for
the project and its page draws them from the ``modes`` namespace."""

import os

from .base import TabService, rpc

#: Flipper Techniques rides Practice Mode's row (service_menu.MSEL_KEY)
FT_PRACTICE_KEY = "mode_select"

#: the page's lead and the line that says Insider Connected stays (mode_project.KEEPS_IC_NOTE)
#: (no word of the mode maker: the tab shows on a Spike 2 card whatever the Modes tab's switch says)
INTRO = "Options for how the game itself plays and what it reports. Tick what you want, then Write the card."

#: Simon (2026-12-01): "Use the layout style you mocked up ... Online coop ... would be a sub category of "Play
#: Option"" - the tab's own pages, hung under it in the left column (Mockups/play-options-subtabs.html): key, label,
#: icon. Co-op & Teams holds Nathan Hestley's grid and ALTERNATIVE MODES; the two co-op pages show only with the
#: preview switch that shows co-op play (the Modes tab's)
SUBS = (("handicap", "Handicap", "handicap"), ("coop", "Co-op & Teams", "coop"), ("online", "Online co-op", "online"),
        ("flipper", "Flipper Techniques", "play"),   # Simon (2026-12-12): under PRACTICE on the start menu
        )   # Simon (2026-12-14): the Practice menu and Start menu pages are the Attract menu tab now (attractmenu.py)
#: ... and the banner, which says Insider Connected keeps working, says what the co-op pages cost (a game played as one
#: of them stays off it; PAD-1443) whenever they are shown
COOP_IC_NOTE = ("Co-op & Teams and Online co-op are the exception: a game played as co-op, a team game or an "
                "Enhanced one stays off Insider Connected.")


class PlayOptionsTab(TabService):
    ns = "playopts"
    key = "Play Options"
    label = "Play options"
    group = "Make"
    icon = "gear"

    def __init__(self, window):
        super().__init__(window)
        from ...plugins.stern import mode_project as MP
        self.set(intro=INTRO, keeps_ic=MP.KEEPS_IC_NOTE, keeps_ic_head=MP.KEEPS_IC_HEAD, project="", sub="", subs=[],
                 online={}, startmenu={},
                 none_why="Open or extract a Stern Spike 2 card project first (Extract tab): the options are the "
                          "project's.")

    def _modes(self):
        return self.window.service("modes")

    def publish(self):
        """The three options for the project now, from the Modes service (its state, its actions)."""
        modes = self._modes()
        project = modes.project() if modes is not None else ""
        if modes is not None:
            for name in ("_publish_handicap", "_publish_comp", "_publish_idle", "_publish_wifi_qr", "_publish_access",
                         "_publish_coop"):
                try:
                    getattr(modes, name)(project)
                except Exception:                           # noqa: BLE001 - that option just stays as it was
                    pass
        subs = self._subs(project)
        try:
            sub = self.get("sub") or ""
        except Exception:                                   # noqa: BLE001 - no store yet: the tab itself
            sub = ""
        if sub and sub not in [x["key"] for x in subs]:
            sub = ""
        self.set(project=project, subs=subs, sub=sub, online=self._online(project), flipper=self._flipper(project),
                 practice=self._practice(project), startmenu=self._start_menu(project),
                 coop_ic=COOP_IC_NOTE if any(x["key"] != "handicap" for x in subs) else "")

    def _coop_shown(self):
        try:
            return bool(self.window.modes_preview_on())
        except Exception:                                   # noqa: BLE001 - no co-op pages then
            return False

    def _subs(self, project):
        """The pages under the tab in the left column, each with whether its option is on (the dot)."""
        if not project:
            return []
        modes = self._modes()
        st = (lambda k: modes.get(k)) if modes is not None and hasattr(modes, "get") else (lambda k: None)
        out = []
        for key, label, icon in SUBS:
            if key == "handicap":
                if not st("hand_shown") and not st("diff_shown"):     # PAD-2061: the game difficulty is here too
                    continue
                on = bool(st("hand_on")) or bool(st("diff_on"))
            elif key == "flipper":
                if not st("hand_shown") and not st("diff_shown"):     # a Stern card's project, as Handicap
                    continue
                on = bool(self._flipper(project).get("on"))
            elif key == "practice":
                if not st("hand_shown") and not st("diff_shown"):     # a Stern card's project, as Handicap
                    continue
                on = bool(self._practice(project).get("folders"))
            elif key == "startmenu":                    # Simon (2026-12-14): every Spike 2 project
                if not self._spike2(project):
                    continue
                from ...plugins.stern import start_menu as SMn
                on = SMn.wants(project)
            elif not self._coop_shown() or not st("coop_shown"):
                continue
            elif key == "coop":
                on = bool(st("coop_on"))
            else:
                on = bool(self._online(project).get("on"))
            out.append({"key": key, "label": label, "icon": icon, "on": on})
        return out

    def _online(self, project):
        """The Online co-op page: whether the project posts to an online co-op server (set up on the Network tab) and
        whether the service menu's ONLINE CO-OP row goes on the card."""
        if not project:
            return {}
        try:
            from ...plugins.stern import online_coop as OC
            from ...plugins.stern import service_menu as SM
            st = OC.load(project)
            why = OC.problems(st) if st["on"] else []
            return {"on": bool(st["on"]), "url": st.get("url", ""), "campaign": st.get("campaign", ""),
                    "team": st.get("team", ""), "problem": why[0] if why else "",
                    "row": "online_coop" in SM.on_keys(project), "ready": bool(OC.wanted(project)),
                    "help": OC.MENU_HELP}
        except Exception:                                   # noqa: BLE001 - shown as not set up
            return {}

    # ---- Simon (2026-12-14): the Start menu page
    def _spike2(self, project):
        try:
            from ...plugins.stern import coop_play as CP
            return bool(CP.project_title(project))
        except Exception:                                   # noqa: BLE001 - no card: no page
            return False

    def _start_menu(self, project):
        """The Start menu page: the project's countdown and whether the service menu's MENU COUNTDOWN row is ticked."""
        if not project:
            return {}
        try:
            from ...plugins.stern import service_menu as SM
            from ...plugins.stern import start_menu as SMn
            got = SMn.load(project)
            return {"count": got["count"], "count_min": SMn.COUNT_MIN, "count_max": SMn.COUNT_MAX,
                    "count_step": SMn.COUNT_STEP, "game_count": SMn.GAME_COUNT,
                    "count_row": SMn.COUNT_KEY in SM.on_keys(project), "count_help": SMn.COUNT_HELP,
                    "count_known": SMn.countdown_known(project),
                    # Simon (2026-12-17): the custom start menus on or off for the card, and their service menu row
                    "menus": got["menus"], "menus_row": SMn.MENUS_KEY in SM.on_keys(project),
                    "menus_help": SMn.MENUS_HELP}
        except Exception:                                   # noqa: BLE001 - shown as the game's own
            return {}

    @rpc
    def set_start_menu(self, count):
        """The start menu's countdown: seconds, or None for the game's own."""
        modes = self._modes()
        project = modes.project() if modes is not None else ""
        if not project:
            return False
        from ...plugins.stern import start_menu as SMn
        try:
            SMn.save(project, None if count in (None, "") else int(count))
        except (ValueError, TypeError):
            return False
        self.publish()
        svc = self.window.service("svcmenu")
        if svc is not None and hasattr(svc, "publish"):
            try:
                svc.publish()                               # the row starts at this value
            except Exception:                               # noqa: BLE001 - it reads it when it is shown
                pass
        return True

    @rpc
    def set_start_menu_row(self, on, key=None):
        """MENU COUNTDOWN (or *key*, Simon 2026-12-17: CUSTOM START MENUS) on the card or not: the Service menu tab's
        own row switch."""
        from ...plugins.stern import start_menu as SMn
        key = key if key in SMn.ROW_KEYS else SMn.COUNT_KEY
        svc = self.window.service("svcmenu")
        ok = bool(svc is not None and svc.set_row(key, bool(on)))
        self.publish()
        return ok

    @rpc
    def set_start_menus(self, on):
        """Simon (2026-12-17: "This entire system should have an off facility. On by default"): the custom start menus
        on (PAD draws the start menu) or off (the game's own start menu as Stern made it) for the card."""
        modes = self._modes()
        project = modes.project() if modes is not None else ""
        if not project:
            return False
        from ...plugins.stern import start_menu as SMn
        SMn.save_menus(project, bool(on))
        self.publish()
        svc = self.window.service("svcmenu")
        if svc is not None and hasattr(svc, "publish"):
            try:
                svc.publish()
            except Exception:                               # noqa: BLE001 - it reads it when it is shown
                pass
        return True

    def _flipper(self, project):
        """The Flipper Techniques page (Simon, 2026-12-12): its switch, the technique's name, the clip (or the stand-in
        drawing) for the preview, and whether Practice Mode, which it rides, goes on the card."""
        if not project:
            return {}
        try:
            from ...plugins.stern import flipper_techniques as FT
            from ...plugins.stern import service_menu as SM
            st = FT.load(project)
            clip = FT.clip_path(project, st)
            problem = FT.clip_ok(clip) if clip else ""
            shown = clip if clip and not problem else self._stand_in(st["name"])
            return {"on": st["on"], "name": st["name"], "clip": os.path.basename(clip) if clip else "",
                    "problem": problem, "preview": shown, "stand_in": not clip or bool(problem),
                    "practice": FT_PRACTICE_KEY in SM.on_keys(project),
                    "minutes": [FT.entry_words(m) for m in FT.MINUTES], "name_max": 32}
        except Exception:                                   # noqa: BLE001 - shown as off
            return {}

    def _practice(self, project, challenges=None):
        """The Practice menu page (Simon, 2026-12-13): the layout (the project's, else the plain menu) for the map, the
        machine's limits, the game's modes and start menu for the mock-up, and whether Practice Mode and Flipper
        Techniques go on the card."""
        if not project:
            return {}
        try:
            from ...plugins.stern import practice_menu as PMn
            from ...plugins.stern import flipper_techniques as FT
            from ...plugins.stern import service_menu as SM
            tree = PMn.load(project)
            shown = PMn.shown_tree(project, challenges)   # Simon (2026-12-18): with the modes' own challenges
            opts = PMn.options(project)
            return {"folders": tree is not None, "tree": shown, "example": tree is not None and [n for n in tree if not PMn.has_coop_games([n])] == PMn.clean(PMn.EXAMPLE),
                    "unused": PMn.load_unused(project),
                    "options": opts, "root": PMn.ROOT_NAME,
                    "problems": PMn.problems(shown, opts), "screen": PMn.screen(project, opts),
                    "holds": list(PMn.HOLDS), "hold_ms": list(PMn.HOLD_MS), "widths": list(PMn.WIDTHS),
                    "rows_range": [PMn.ROWS_MIN, PMn.rows_fit(opts["text"])], "texts": list(PMn.TEXTS),
                    "colors": [list(c) for c in PMn.COLORS],
                    "schemes": PMn.all_schemes(),       # PAD's, then the user's own (Simon, 2026-12-18)
                    "hold_none_why": PMn.why_not(opts, "hold", "none", shown),
                    "attract_hold": PMn.attract_hold(project, opts.get("hold_ms")),   # Simon (2026-12-20)
                    "step_why": PMn.why_not(opts, "style", "step"),
                    "modes": PMn.game_modes(project),
                    "minutes": [FT.entry_words(m) for m in FT.MINUTES], "flipper": bool(FT.load(project)["on"]),
                    "practice": FT_PRACTICE_KEY in SM.on_keys(project),
                    "limits": {"name": PMn.NAME_MAX, "path": PMn.PATH_MAX, "entries": PMn.ENTRIES_MAX,
                               "help": PMn.HELP_MAX}}
        except Exception:                                   # noqa: BLE001 - shown as the plain menu
            return {}

    @rpc
    def set_practice_layout(self, folders):
        """Simon's example layout on the card (True), or the plain menu (GAME MODES and FLIPPER TECHNIQUES)."""
        from ...plugins.stern import practice_menu as PMn
        project = self._project()
        if not project:
            return False
        PMn.save(project, PMn.EXAMPLE if folders else None)
        self.publish()
        return True

    @rpc
    def set_practice_options(self, changes):
        """Simon (2026-12-13): the menu style (Step through / Step through with BACK / List), the List's top level, and
        (2026-12-14) the controls and the List's colours. A change that would leave no way back is refused."""
        from ...plugins.stern import practice_menu as PMn
        project = self._project()
        if not project or not isinstance(changes, dict):
            return False
        changes = {k: changes[k] for k in ("style", "top_style", "top", "hold", "hold_ms", "action", "colors", "width", "rows",
                                                "text", "words", "coop_names", "coop_own", "coop_hints", "own_order", "own_hide", "own_text", "step_text", "chal_hide", "style_order", "shape_order", "ours_pos", "pos",
                                                "dim", "see", "timer", "remind", "holdbar", "track", "bar_attract", "bar_menu")
                   if k in changes}
        if any(PMn.why_not(PMn.options(project), k, v, PMn.load(project)) for k, v in changes.items() if k in ("style", "top_style", "hold")):
            self.publish()
            return False
        PMn.save_options(project, **changes)
        self.publish()
        return True

    @rpc
    def set_practice_tree(self, tree, unused=None):
        """The layout as the map left it (folders, placeholders and the two folders PAD fills), and (Simon, 2026-12-14)
        its Not used list when given."""
        from ...plugins.stern import practice_menu as PMn
        project = self._project()
        if not project or not isinstance(tree, list):
            return False
        PMn.save(project, tree, unused if isinstance(unused, list) else None, from_map=True)
        self.publish()
        return True

    def _stand_in(self, name):
        """PAD's stand-in drawing as a GIF for the preview (the app's own folder), its path."""
        from ...plugins.stern import flipper_techniques as FT
        folder = os.path.join(os.environ.get("LOCALAPPDATA") or os.path.expanduser("~"), "pinball_decryptor")
        os.makedirs(folder, exist_ok=True)
        path = os.path.join(folder, "flipper_stand_in.gif")
        key = path + ".name"
        try:
            with open(key, encoding="utf-8") as f:
                same = f.read() == name and os.path.isfile(path)
        except OSError:
            same = False
        if not same:
            FT.stand_in_gif(path, name)
            with open(key, "w", encoding="utf-8") as f:
                f.write(name)
        return path

    def _project(self):
        modes = self._modes()
        return modes.project() if modes is not None else ""

    @rpc
    def set_flipper(self, on):
        """Flipper Techniques on the card or not. On also ticks Practice Mode on the Service menu tab, which it needs."""
        from ...plugins.stern import flipper_techniques as FT
        project = self._project()
        if not project:
            return False
        FT.save(project, on=bool(on))
        if on:
            svc = self.window.service("svcmenu")
            if svc is not None and not self._flipper(project).get("practice"):
                try:
                    svc.set_row(FT_PRACTICE_KEY, True)
                except Exception:                           # noqa: BLE001 - the page says Practice Mode is off
                    pass
        self.publish()
        return True

    @rpc
    def set_flipper_name(self, name):
        """The technique's name, shown over the clip."""
        from ...plugins.stern import flipper_techniques as FT
        project = self._project()
        if project:
            FT.save(project, name=name)
        self.publish()
        return True

    @rpc
    def choose_flipper_clip(self):
        """Pick the clip (an animated GIF): it is copied into the project."""
        from .. import compat
        from ...plugins.stern import flipper_techniques as FT
        project = self._project()
        if not project:
            return False
        got = compat.filedialog.askopenfilename(title="Choose the technique's clip", filetypes=list(FT.CLIP_TYPES))
        if not got:
            return False
        try:
            FT.bring_clip(project, got)
        except Exception as e:                              # noqa: BLE001 - said on the page's log
            self.log("Flipper Techniques: %s" % e, "error")
            return False
        self.publish()
        return True

    @rpc
    def clear_flipper_clip(self):
        """Back to PAD's stand-in drawing."""
        from ...plugins.stern import flipper_techniques as FT
        project = self._project()
        if project:
            FT.save(project, clip="")
        self.publish()
        return True

    @rpc
    def open_sub(self, key):
        """Open one of the tab's own pages ("" the tab itself), from the left column or another tab's link."""
        try:
            self.window.select_tab(self.ns)
        except Exception:                                   # noqa: BLE001 - already open, or no window (tests)
            pass
        self.set(sub=key if key in [k for k, _l, _i in SUBS] else "")
        self.publish()
        return True

    @rpc
    def set_online_row(self, on):
        """ONLINE CO-OP on the card or not: the Service menu tab's own row switch."""
        svc = self.window.service("svcmenu")
        ok = bool(svc is not None and svc.set_row("online_coop", bool(on)))
        self.publish()
        return ok

    def on_show(self):
        self.publish()

    # PAD-1546: behind another tab nothing is read, on_show reads it (at start
    # this was 0.3 s of reading the project's port files before the tabs came up)
    def on_project(self, folder):
        if self.shown():
            self.publish()
        else:                                               # the left column's pages, for any tab (cheap: no reads)
            modes = self._modes()
            self.set(subs=self._subs(modes.project() if modes is not None else ""))

    def on_manufacturer(self, mfr):
        if self.shown():
            self.publish()


TAB = PlayOptionsTab
