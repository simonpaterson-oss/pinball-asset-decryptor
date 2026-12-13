"""The PRACTICE folders on the start menu (Simon, 2026-12-13).

Simon: "Practice Mode should be a seperate "root" item as it is with the selection method as it is. I want (mainly
placeholders for now): Basic Training > Target Practice, Scoops and Loops / Flipper Training > FLIPPER SKILLS 1,
FLIPPER SKILLS 2, FLIPPER .....N / Function Training > BATTLE SELECT, Multiball 1, Multiball 2, Multiball ...N".
His answers: FLIPPER SKILLS 1 is the folder of Flipper Techniques' lengths, BATTLE SELECT and the MULTIBALL entries
are placeholders, a placeholder is shown and Start on it does nothing, and GAME MODES stays.

The project keeps its layout in the sidecar under :data:`STAGED_KEY` as ``{"tree": [node, ...]}`` (no entry: the
plain menu, GAME MODES and FLIPPER TECHNIQUES as before). A node is ``{"name", "kind", "items"}``:

- ``folder``: a folder of its ``items``;
- ``hold``: an entry that is shown and does nothing yet (a placeholder);
- ``flipper``: the folder Flipper Techniques' lengths go in (10 / 5 / 1 MINUTES), when it is on the card;
- ``modes``: the folder the game's own modes go in (Practice Mode's GAME MODES).

The Write turns it into ``modeselect.cfg`` lines (:func:`arrange`): ``start`` (the Start button), ``hold
PATH|NAME``, ``ftq_folder PATH`` before the ``ftq_time`` lines and ``modes_folder PATH`` before the ``mode`` lines,
in the tree's order (pad_mode_runtime.c ``msel_arm``: the menu lists entries in the order the file names them). A
folder path is its folders' names joined by ``/``; the start menu shows PRACTICE before the top folder's name.
"""

STAGED_KEY = "practice_menu"
#: the runtime's room: a folder path (FRAME_PATH_MAX 64) and an entry's name (own_challenge name[40])
PATH_MAX = 63
NAME_MAX = 32
#: the start menu's own entries the runtime can hold (N_OWN_CHALLENGE)
ENTRIES_MAX = 96
KINDS = ("folder", "hold", "flipper", "modes")


def _n(name, kind, items=None):
    return {"name": name, "kind": kind, "items": list(items or [])}


#: Simon's layout (2026-12-13)
EXAMPLE = [
    _n("BASIC TRAINING", "folder", [_n("TARGET PRACTICE", "hold"), _n("SCOOPS AND LOOPS", "hold")]),
    _n("FLIPPER TRAINING", "folder", [_n("FLIPPER SKILLS 1", "flipper"), _n("FLIPPER SKILLS 2", "hold"),
                                      _n("FLIPPER SKILLS 3", "hold")]),
    _n("FUNCTION TRAINING", "folder", [_n("BATTLE SELECT", "hold"), _n("MULTIBALL 1", "hold"),
                                       _n("MULTIBALL 2", "hold")]),
    _n("GAME MODES", "modes"),
]

#: the plain menu, as before any layout: the runtime's own folders (for the page's drawing)
PLAIN = [_n("GAME MODES", "modes"), _n("FLIPPER TECHNIQUES", "flipper")]


def name_of(text):
    """A folder's or entry's name as the screen shows it: capitals, one space between words, no / or |, at most
    :data:`NAME_MAX` characters."""
    text = str(text or "").replace("/", " ").replace("|", " ")
    return " ".join(text.split()).upper()[:NAME_MAX]


def clean(tree):
    """*tree* with every node checked: known kinds, names made screen-ready, nameless nodes dropped, items only on
    folders."""
    out = []
    for node in tree or ():
        if not isinstance(node, dict):
            continue
        kind = node.get("kind") if node.get("kind") in KINDS else "folder"
        name = name_of(node.get("name"))
        if not name:
            continue
        out.append(_n(name, kind, clean(node.get("items")) if kind == "folder" else ()))
    return out


def load(project):
    """The project's layout: the tree (:func:`clean`), or None for the plain menu."""
    if not project:
        return None
    from ...core import staged_changes
    try:
        raw = staged_changes.load(project).get(STAGED_KEY)
    except Exception:                                   # noqa: BLE001 - an unreadable sidecar: the plain menu
        return None
    if isinstance(raw, dict) and isinstance(raw.get("tree"), list):
        return clean(raw["tree"])
    return None


def save(project, tree):
    """Keep *tree* as the project's layout (None: back to the plain menu); the layout kept."""
    from ...core import staged_changes
    data = staged_changes.load(project)
    if tree is None:
        data.pop(STAGED_KEY, None)
    else:
        tree = clean(tree)
        data[STAGED_KEY] = {"tree": tree}
    staged_changes.save(project, data)
    return tree


def _walk(tree, path=""):
    """``(path, node)`` for every node, depth first, in the menu's order."""
    for node in tree:
        yield path, node
        if node["kind"] == "folder":
            yield from _walk(node["items"], (path + "/" if path else "") + node["name"])


def _path(path, node):
    return (path + "/" if path else "") + node["name"]


def arrange(text, tree, start=None, log=None):
    """``modeselect.cfg`` *text* (:func:`.mode_select.cfg_text` and Flipper Techniques' lines) laid out as *tree*:
    its other lines first, then ``start`` and the tree's entries in order, with the ``ftq_time`` lines under the
    ``flipper`` folder and the ``mode`` lines under the ``modes`` folder. What the tree has no place for keeps the
    runtime's own folders (FLIPPER TECHNIQUES, GAME MODES) at the end. *log*: ``(text, level)``."""
    say = log or (lambda *_a: None)
    lines = text.splitlines()
    tree_words = ("ftq_time ", "mode ", "mode\t", "start ", "hold ", "modes_folder ", "ftq_folder ")
    head = [ln for ln in lines if not ln.startswith(tree_words)]
    modes = [ln for ln in lines if ln.startswith(("mode ", "mode\t"))]
    times = [ln for ln in lines if ln.startswith("ftq_time ")]
    out = list(head)
    if start:
        out.append("start %d" % int(start))
    used_modes = used_times = False
    entries = 0
    for path, node in _walk(tree):
        full = _path(path, node)
        if len(full) > PATH_MAX:
            say("Practice menu: %s is too deep a folder for the machine (%d characters at most), so it is left off."
                % (full.replace("/", " > "), PATH_MAX), "warning")
            continue
        kind = node["kind"]
        if kind == "hold":
            if not path:
                say("Practice menu: %s is not in a folder, so it is left off." % node["name"], "warning")
                continue
            out.append("hold %s|%s" % (path, node["name"]))
            entries += 1
        elif kind == "flipper" and times and not used_times:
            out.append("ftq_folder %s" % full)
            out += times
            entries += len(times)
            used_times = True
        elif kind == "modes" and modes and not used_modes:
            out.append("modes_folder %s" % full)
            out += modes
            entries += len(modes)
            used_modes = True
    if times and not used_times:
        out += times
        entries += len(times)
    if modes and not used_modes:
        out += modes
        entries += len(modes)
    if entries > ENTRIES_MAX:
        say("Practice menu: %d entries, but the machine shows only the first %d." % (entries, ENTRIES_MAX), "warning")
    return "\n".join(out) + "\n"


def summary(tree):
    """The layout in words for the log: each top folder and how many entries are in it."""
    parts = []
    for node in tree:
        if node["kind"] == "folder":
            n = sum(1 for _p, x in _walk(node["items"]) if x["kind"] != "folder")
            parts.append("%s (%d)" % (node["name"], n))
        else:
            parts.append(node["name"])
    return ", ".join(parts)


#: what PAD draws for the game's start menu on the Practice menu page (Simon, 2026-12-13: "a mockup of the game screen -
#: note that we would need to cater for different machines ... This would require some logic in PAD to pull the menu
#: system in from that machine ... just allow for it"). Spike 2's start menu as Godzilla 1.16 shows it; ``source`` says
#: where the picture came from, so a later reading of the machine's own menu can stand in for PAD's.
SPIKE2_SCREEN = {
    "source": "pad",
    "title": "CHOOSE YOUR MODE OF PLAY",
    "own": ["STANDARD", "COMPETITION", "CHALLENGE"],
    "group": "PRACTICE",
    "change": "USE FLIPPERS TO CHANGE",
    "open": "ACTION TO OPEN",
    "pick": "START TO SELECT",
    "hold": "NOT SET UP YET",
}


def screen(project=None):
    """The start menu the page draws for *project*'s game (:data:`SPIKE2_SCREEN` until PAD reads a machine's own)."""
    return dict(SPIKE2_SCREEN, own=list(SPIKE2_SCREEN["own"]))


def game_modes(project):
    """The names of the game's own modes the card's GAME MODES folder lists, from the project's port ([] when PAD has
    no port for the game)."""
    try:
        from . import coop_play as CP
        from . import mode_project as MP
        from . import game_mode_start as GMS
        prof = CP.project_title(project) if project else None
        if prof is None:
            return []
        return [" ".join(str(m.get("label", "")).split()).upper()[:39] for m in GMS.modes_for_port(MP.port_path(prof))]
    except Exception:                                   # noqa: BLE001 - no port: the page says so
        return []


def problems(tree):
    """``{path: why}`` for the nodes the Write would leave off (too deep, a placeholder outside a folder)."""
    out = {}
    for path, node in _walk(tree):
        full = _path(path, node)
        if len(full) > PATH_MAX:
            out[full] = "Too deep for the machine: the folder names come to more than %d characters." % PATH_MAX
        elif node["kind"] == "hold" and not path:
            out[full] = "Not in a folder, so it is left off. Put it in a folder."
    return out
