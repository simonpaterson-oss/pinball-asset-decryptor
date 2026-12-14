"""The start menu's countdown (Simon, 2026-12-14; pad_mode_runtime.c "START MENU COUNTDOWN").

Simon: "Set the menu countdown 10-60 seconds, no OFF".

CHOOSE YOUR MODE OF PLAY (both flipper buttons in attract) waits ten seconds before it closes, counting down in its
corners and starting again at each flipper press. The Play options page sets how long, for the card (the project
sidecar's ``start_menu``: ``{"count": s}``), and the Service menu tab can add MENU COUNTDOWN (10 to 60 seconds, by 5)
so the operator can change it at the machine; the row starts at the project's value.

The countdown is the game's own code: it needs the game's port to name it (Godzilla LE 1.16 so far,
:func:`countdown_known`). Nothing else on the start menu changes.
"""
import os

#: the project sidecar's key: ``{"count": s}``
STAGED_KEY = "start_menu"
#: the runtime's file beside it on the card
CFG_NAME = "startmenu.cfg"
#: the service menu row (menu_settings.MENU_COUNTDOWN)
COUNT_KEY = "menu_countdown"
ROW_KEYS = (COUNT_KEY,)

#: the countdown: the game's own, and the range the owner and the operator pick from
GAME_COUNT = 10
COUNT_MIN, COUNT_MAX, COUNT_STEP = 10, 60, 5
COUNT_VALUES = (COUNT_MAX - COUNT_MIN) // COUNT_STEP + 1

#: the help line on the machine (63 characters at most)
COUNT_HELP = "Seconds the start menu waits before it closes"

#: the port lines the countdown needs (pad_mode_runtime.c smc_arm)
PORT_SITES = ("start_menu_open", "start_menu_count", "start_menu_count_press")


def _clean(raw):
    raw = raw if isinstance(raw, dict) else {}
    try:
        c = int(raw.get("count"))
    except (TypeError, ValueError):
        return {"count": None}
    return {"count": c if COUNT_MIN <= c <= COUNT_MAX else None}


def load(project):
    """The project's start menu settings: ``{"count": s or None}`` (None: the game's own countdown)."""
    if not project:
        return _clean(None)
    from ...core import staged_changes
    try:
        return _clean(staged_changes.load(project).get(STAGED_KEY))
    except Exception:                                   # noqa: BLE001 - an unreadable sidecar: the game's own
        return _clean(None)


def save(project, count):
    """Set the countdown (*count* seconds, or None for the game's own); returns the settings now. A value out of range
    is refused (ValueError)."""
    from ...core import staged_changes
    if count is not None and not (COUNT_MIN <= int(count) <= COUNT_MAX):
        raise ValueError("The countdown is %d to %d seconds." % (COUNT_MIN, COUNT_MAX))
    data = staged_changes.load(project)
    if count is None:
        data.pop(STAGED_KEY, None)
    else:
        data[STAGED_KEY] = {"count": int(count)}
    staged_changes.save(project, data)
    return load(project)


def wants(project):
    """Whether the project changes the countdown (the card then carries :data:`CFG_NAME`)."""
    return load(project)["count"] is not None


def count_row_default(project):
    """MENU COUNTDOWN's first value, counted from 1 (10 s is 1): the project's countdown, else the game's 10."""
    c = load(project)["count"] or GAME_COUNT
    return (c - COUNT_MIN) // COUNT_STEP + 1


def cfg_text(settings, count_row=0, only=False):
    """``startmenu.cfg``: *settings* as :func:`load` reads them, the row's value word (0: no row), and ``only`` when
    the card has no modes (the runtime then arms this and nothing else)."""
    lines = []
    if settings.get("count") is not None:
        lines.append("count %d" % settings["count"])
    if count_row:
        lines.append("count_row 0x%08x" % (int(count_row) & 0xffffffff))
    if only:
        lines.append("only")
    return "".join(l + "\n" for l in lines)


def countdown_known(project):
    """Whether the project's game has a port that names the start menu's countdown (Godzilla LE 1.16 so far): the
    setting and its row change nothing on the others."""
    from . import coop_play as CP
    from . import mode_project as MP
    try:
        prof = CP.project_title(project)
        path = MP.port_path(prof) if prof else ""
        if not path or not os.path.isfile(path):
            return False
        with open(path, encoding="utf-8") as f:
            names = {ln.split()[1] for ln in f if ln.startswith("site ") and len(ln.split()) > 1}
    except Exception:                                   # noqa: BLE001 - no card or no port: not known
        return False
    return all(s in names for s in PORT_SITES)
