"""The PRACTICE folders on the start menu (Simon, 2026-12-13).

Simon: "Practice Mode should be a seperate "root" item as it is with the selection method as it is. I want (mainly
placeholders for now): Basic Training > Target Practice, Scoops and Loops / Flipper Training > FLIPPER SKILLS 1,
FLIPPER SKILLS 2, FLIPPER .....N / Function Training > BATTLE SELECT, Multiball 1, Multiball 2, Multiball ...N".
His answers: FLIPPER SKILLS 1 is the folder of Flipper Techniques' lengths, BATTLE SELECT and the MULTIBALL entries
are placeholders, and GAME MODES stays. Simon (2026-12-13): "Start always starts a normal game": Start on a folder or a
placeholder begins the game's plain game.

The menu has three styles (:data:`STYLES`; Simon, 2026-12-14: "we will offer three systems: The current flicking text
list and the only option is hold both flippers to go back / The current flicking text list with hold both flippers to
go back and a "back" selection / The new list mode which will always have both methods automatically"): ``step``, one
entry at a time on the game's own start menu screen; ``back``, the same with a BACK step at the end of every level;
and ``list``, an open folder drawn by PAD as a scrolling list with a BACK row. In every style the steps go round at
either end ("Sub menu items should always cycle ... no option for changing that") and holding both flipper buttons
for a second goes back a level - at the top, back to the start menu's own entries. The List's own setting: ``top``
(the folders as steps beside STANDARD, or ``one`` PRACTICE step that opens a list of them).

The project keeps its layout in the sidecar under :data:`STAGED_KEY` as ``{"tree": [node, ...], "style", "top"}``
(no entry: the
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
#: Simon (2026-12-14: "User MAY want help text on each item. This needs to be displayed in a nice way - perhaps under
#: the menu list in it's own box"): a folder's or entry's help line, shown under the List's rows (two lines on the
#: machine, pad_mode_runtime.c flist_show)
HELP_MAX = 90
#: the start menu's own entries the runtime can hold (N_OWN_CHALLENGE)
ENTRIES_MAX = 96
KINDS = ("folder", "hold", "flipper", "modes", "coop")
#: Simon (2026-12-15: "expose "coop play" fully for editing - please check that we can duplicate its current functions
#: and then edit them as needed"): a co-op entry plays one of co-op's games at a style - the runtime's kind numbers
#: (pad_mode_runtime.c team_kind_name) and styles (0: the chooser asks at ball 1)
COOP_GAMES = (("coop", 1, "Co-op"), ("standard", 2, "Enhanced Standard"), ("2v2", 4, "Teams 2 vs 2"),
              ("2v1", 3, "Teams 2 vs 1"), ("3v1", 5, "Teams 3 vs 1"))
COOP_STYLES = (("ask", 0, "Ask at ball 1"), ("normal", 1, "Normal"), ("characters", 2, "Characters"),
               ("enhanced", 3, "Enhanced"))
#: co-op's own entries on the start menu: shown, or hidden (the practice menu's co-op entries stand in for them)
COOP_OWN = ("shown", "off")
#: Simon (2026-12-15: "COOP was implemented before Practice"): a top-level folder's own big word over its name on the
#: start menu (none: the menu's group word, PRACTICE) - pad_mode_runtime.c fcaption
CAPTION_MAX = 16
#: Simon (2026-12-15: "it is important that we can add helper text to any of the different styles we have where there
#: currently is none"): the hint line's room - a Step screen shows an entry's or folder's help line there, cut to it
#: (pad_mode_runtime.c FRAME_HELP_HINT), and co-op's own entries' hints (``coophint``) are as long at most
HINT_ROOM = 42
#: Simon (2026-12-15: "Now do stage 2, the machine menus"): the game's own start menu entries, as the card names them
#: (pad_mode_runtime.c own_menu_index reads each one's game-mode index from the game's port)
OWN_ENTRIES = ("STANDARD", "COMPETITION", "CHALLENGE")


def own_shown(opts=None):
    """The game's own entries the start menu shows, in the owner's order (``own_order``, the rest where they were),
    without the hidden ones (``own_hide``)."""
    o = clean_options(opts)
    order = [e for e in o["own_order"] if e not in o["own_hide"]]
    return order + [e for e in OWN_ENTRIES if e not in order and e not in o["own_hide"]]


def has_coop_games(tree):
    """Whether *tree* (the map) holds a co-op game anywhere (one of co-op's own games, not the game's own STANDARD or a
    challenge of its own - :data:`OWN_GAMES`)."""
    keys = [g for g, _n, _l in COOP_GAMES]
    return any(n.get("kind") == "coop" and n.get("game", "coop") in keys for _p, n in _walk(clean(tree or [])))


#: Simon (2026-12-16: "Yes, do them" - STANDARD and CHALLENGE as ordinary folders): an entry that plays one of the game's
#: own games - its STANDARD (``own``) or its challenge n (``chal<n>``, the port's comp_menu_challenge_<n>) - at a style;
#: on the card ``coopgame`` kind 7 / 8 + n (pad_mode_runtime.c FRAME_GAME_KIND)
OWN_GAMES = ("own",) + tuple("chal%d" % n for n in range(8))
#: how many of the game's own entries may come before our folders on the start menu (``ours_pos``)
OURS_POS_MAX = 8


def game_kind_no(game):
    """The card's kind number of an entry's game (pad_mode_runtime.c coopgame): co-op's 1-5, the game's STANDARD 7, its
    challenge n 8 + n."""
    if game == "own":
        return 7
    if game in OWN_GAMES:
        return 8 + int(game[4:])
    return dict((g, n) for g, n, _l in COOP_GAMES)[game]
FILLED_KINDS = ("flipper", "modes")                 # the folders PAD fills
#: Simon (2026-12-13): the menu's style and the List's setting, each with its default first. Simon (2026-12-14): Step
#: through with BACK (``back``) beside them; no setting for the ends any more (they always go round)
STYLES = ("step", "back", "list")
TOPS = ("steps", "one")
#: Simon (2026-12-14: "let the modder choose the controls. Expose start and action buttons, return methods, how long to
#: hold the flippers for to go back, both flipper held, one held - make sure they can't conflict"): which hold goes
#: back (both flippers, one of them, or none), how long, and whether Action on an entry plays it (Start always plays:
#: the game hears Start in a way PAD can't keep from it - emulator, 2026-12-14). A menu always keeps a way back: Step
#: through has no BACK step, so it can't drop the hold (:func:`clean_options` puts both flippers back)
HOLDS = ("both", "left", "right", "none")
#: Simon (2026-12-14: "expose this in PAD - max being full width (100%) x and y. Minimum - something appropriate. Also
#: let user choose list length with mins and max"): the List's width in percent of the screen and its rows (11 rows and
#: the help box fill the screen's height - pad_mode_runtime.c FLIST_ROWS_MAX)
WIDTHS = tuple(range(50, 101, 5))
WIDTH_DEFAULT = 75
ROWS_MIN, ROWS_MAX = 3, 16
#: Simon (2026-12-14: "Do you think we should let fonts scale? (within min/max amounts)" - "Yes, add text size"): the
#: List's text size in percent; its rows grow with it, so fewer fit the screen (:func:`rows_fit`)
TEXTS = (80, 90, 100, 110, 120, 130)


def rows_fit(text=100):
    """The most rows the List can show at text size *text* with its help box, as pad_mode_runtime.c flist_rows_fit
    works it out: the screen's 768 less the heading, the arrows' room, the help box and the footer, in rows."""
    t = text / 100.0
    room = 768 - 60 * t - 54 * t - (76 * t + 8 * t) - 50 * t
    return max(ROWS_MIN, min(ROWS_MAX, int(room / (44 * t))))
HOLD_MS = (500, 1000, 1500, 2000, 2500, 3000)
ACTION_ENTRY = ("play", "none")
#: Simon (2026-12-14: "enable the modder to be able to choose colours for this in PAD"): the List's colours, the
#: runtime's names (pad_mode_runtime.c flist_color_names) and defaults, with the page's words
COLORS = (("panel", "#10141e", "Panel"), ("strip", "#1c2233", "Heading and footer"),
          ("accent", "#ffc828", "Heading, folders and arrows"), ("text", "#d8dce8", "Row text"),
          ("pick", "#1c46c8", "Picked row"), ("back", "#ff9a3c", "BACK row"), ("backpick", "#b4321e", "BACK row picked"),
          ("hold", "#6c7284", "Not set up yet"), ("helpbox", "#182030", "Help box"))
COLOR_KEYS = tuple(k for k, _d, _w in COLORS)
#: the List's rows and the folder ``top`` ``one`` puts every folder in (its name is never shown on the list)
LIST_ROWS = 10

#: Simon (2026-12-14: "this is all editable in the service menu preview"): the start menu's words PAD writes, each
#: ``(key, PAD's words, most characters)``, the owner's kept in the options' ``words`` and written as ``word
#: <key>|<text>`` lines (pad_mode_runtime.c pw_words). A help line of the owner's is the whole line (PAD's adds the
#: hold's words to its own).
WORDS = (("group", "PRACTICE", 16), ("back", "BACK", 16),
         ("hint_open", "USE FLIPPERS TO CHANGE / ACTION TO OPEN", 40),
         ("hint_back", "USE FLIPPERS TO CHANGE / ACTION TO GO BACK", 42),
         ("hint_hold", "USE FLIPPERS TO CHANGE / NOT SET UP YET", 40),
         ("help_entry", "FLIPPERS: UP / DOWN   START: PLAY", 60),
         ("help_folder", "FLIPPERS: UP / DOWN   ACTION: OPEN   START: PLAY", 60),
         ("help_hold", "FLIPPERS: UP / DOWN   NOT SET UP YET", 60),
         ("help_back", "FLIPPERS: UP / DOWN   ACTION: BACK", 60),
         # Simon (2026-12-15: helper text per folder): the hint on an entry that plays - none = the game's own line
         ("hint_play", "", 42))
WORD_KEYS = tuple(k for k, _w, _n in WORDS)
#: Simon (2026-12-15: "We also need the helper text ... This also needs to be editable and per folder"): the words a
#: folder may have of its own (``fword <folder path>|<key>|<text>``); a folder with none uses its parent's, the top the
#: menu's own (``word``)
FOLDER_WORD_KEYS = ("hint_open", "hint_play", "hint_hold", "hint_back", "help_entry", "help_folder", "help_hold",
                    "help_back")
#: Simon (2026-12-15: "how would we implement a cycle on any menu - max three phrases", "set a cycle time 1-5
#: seconds"): an entry's or folder's name line swaps between its name and up to two more phrases, each shown SWAP seconds
PHRASES_MAX = 2                                     # more phrases after the name
SWAPS = tuple(range(2, 11))                   # Simon (2026-12-15): "a min of 2 secs, max 10 ... PER PHRASE"
SWAP_DEFAULT = 2
#: Simon (2026-12-15: "The gap of "nothing" between phrases when they change should be the same - say 0.5 secs. The
#: only timer we need is one for each phrase which tells it how long to display for"): each phrase its own seconds
#: (:data:`SWAPS`), the name line blank for PHRASE_GAP_MS between them (pad_mode_runtime.c phrase_now)
PHRASE_GAP_MS = 500


def word_of(text, most):
    """The owner's words for the screen: capitals, printable, one space between words kept as typed (the help lines
    space their parts), no |, at most *most* characters."""
    text = "".join(c if 32 <= ord(c) < 127 and c != "|" else " " for c in str(text or "")).upper()
    return text.strip()[:most]
ROOT_NAME = "PRACTICE MENU"


def _n(name, kind, items=None, help_text=""):
    node = {"name": name, "kind": kind, "items": list(items or [])}
    if help_text:
        node["help"] = help_text
    return node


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


def help_of(text):
    """A help line as the machine shows it: printable letters only, one space between words, at most :data:`HELP_MAX`
    characters (no | - it ends the card file's line)."""
    text = "".join(c if 32 <= ord(c) < 127 and c != "|" else " " for c in str(text or ""))
    return " ".join(text.split())[:HELP_MAX]


def phrases_of(raw):
    """Up to :data:`PHRASES_MAX` more phrases for a name line, each as :func:`name_of` makes a name; empty ones
    dropped."""
    out = [name_of(p) for p in (raw if isinstance(raw, (list, tuple)) else ())]
    return [p for p in out if p][:PHRASES_MAX]


def secs_of(raw, n):
    """*n* display times in seconds (the name's first), each one of :data:`SWAPS`, else :data:`SWAP_DEFAULT`."""
    raw = list(raw) if isinstance(raw, (list, tuple)) else []
    return [raw[k] if k < len(raw) and raw[k] in SWAPS else SWAP_DEFAULT for k in range(n)]


def _phrase_line(path, phrases, secs):
    """``phrase <path>|<ms>|<phrase 2>|<ms>[|<phrase 3>|<ms>]`` - the name's time, then each phrase and its own."""
    secs = secs_of(secs, 1 + len(phrases))
    return "phrase %s|%d|%s" % (path, secs[0] * 1000, "|".join("%s|%d" % (p, t * 1000) for p, t in zip(phrases, secs[1:])))


def folder_words(raw):
    """A folder's own words (:data:`FOLDER_WORD_KEYS`), each :func:`word_of` at its word's length."""
    most = {k: n for k, _w, n in WORDS}
    raw = raw if isinstance(raw, dict) else {}
    return {k: word_of(raw.get(k), most[k]) for k in FOLDER_WORD_KEYS if word_of(raw.get(k), most[k])}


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
        made = _n(name, kind, clean(node.get("items")) if kind == "folder" else (), help_of(node.get("help")))
        if phrases_of(node.get("phrases")):             # Simon (2026-12-15): phrases its name line swaps with
            made["phrases"] = phrases_of(node.get("phrases"))
            made["phrase_secs"] = secs_of(node.get("phrase_secs"), 1 + len(made["phrases"]))
        if kind in ("folder", "flipper", "modes") and name_of(node.get("caption"))[:CAPTION_MAX]:
            made["caption"] = name_of(node.get("caption"))[:CAPTION_MAX].strip()   # Simon (2026-12-15): its big word
        if kind == "coop":                              # Simon (2026-12-15): the co-op game it plays, at what style
            made["game"] = (node.get("game") if node.get("game") in [g for g, _n, _l in COOP_GAMES] + list(OWN_GAMES)
                            else "coop")
            made["coop_style"] = (node.get("coop_style") if node.get("coop_style") in [st for st, _n, _l in COOP_STYLES]
                                  else "ask")
        if kind == "folder" and node.get("from") in OWN_ENTRIES:   # Simon (2026-12-16): made from the game's own entry
            made["from"] = node["from"]
        if kind in ("folder", "flipper", "modes") and folder_words(node.get("words")):   # ... and its own helper text
            made["words"] = folder_words(node.get("words"))
        # Simon (2026-12-14: "Every folder must be individually settable to have a list or a step system"): a folder's
        # own menu style (none: the menu's style)
        if kind in ("folder", "flipper", "modes") and node.get("style") in STYLES:
            made["style"] = node["style"]
        # Simon (2026-12-14: "the user yes needs to be able to edit these timers"): an entry's lengths in minutes - a
        # placeholder's (a timed free practice), Flipper Techniques' own (in place of PAD's 10, 5, 1), and per game mode
        if kind in ("hold", "flipper") and times_of(node.get("times")):
            made["times"] = times_of(node.get("times"))
        if kind == "modes" and isinstance(node.get("times"), dict):
            mt = {entry_key(k): times_of(v) for k, v in node["times"].items() if entry_key(k) and times_of(v)}
            if mt:
                made["times"] = mt
        # Simon (2026-12-14: "We need to have a way of displaying ALL of those items because the user needs to be able
        # to edit"): a folder PAD fills keeps the owner's names for the game's modes (the machine's line carries the
        # name; Flipper Techniques' lengths are named by the runtime) and a help line for any of its entries, both by
        # the entry's own name
        if kind in FILLED_KINDS:
            names = {entry_key(k): name_of(v) for k, v in (node.get("names") or {}).items()
                     if kind == "modes" and entry_key(k) and name_of(v) and name_of(v) != entry_key(k)}
            helps = {entry_key(k): help_of(v) for k, v in (node.get("helps") or {}).items() if entry_key(k) and help_of(v)}
            phr = {entry_key(k): phrases_of(v) for k, v in (node.get("entry_phrases") or {}).items()
                   if entry_key(k) and phrases_of(v)}
            if names:
                made["names"] = names
            if helps:
                made["helps"] = helps
            if phr:
                made["entry_phrases"] = phr
                ps = node.get("entry_phrase_secs") if isinstance(node.get("entry_phrase_secs"), dict) else {}
                ps = {entry_key(k): v for k, v in ps.items() if entry_key(k)}
                made["entry_phrase_secs"] = {k: secs_of(ps.get(k), 1 + len(v)) for k, v in phr.items()}
            # Simon (2026-12-14: "removing to make it dormant - invisible to the user"): entries of the folder moved to
            # Not used - left off the card, kept to put back
            off = sorted({entry_key(k) for k in (node.get("off") or ()) if entry_key(k)})
            if off:
                made["off"] = off
        out.append(made)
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
        # Simon (2026-12-15): co-op's games are the map's own folders (coop_due), first in the layout
        return clean((coop_today(project, raw) if coop_due(project, raw) else []) + list(raw["tree"]))
    return None


def shown_tree(project):
    """The layout the map shows: the project's (:func:`load`), else the plain menu - with co-op's games as folders
    first while co-op's own entries still stand (:func:`coop_due`)."""
    tree = load(project)
    if tree is not None:
        return tree
    raw = _raw(project)
    return clean((coop_today(project, raw) if coop_due(project, raw) else []) + list(PLAIN))


def _raw(project):
    from ...core import staged_changes
    try:
        raw = staged_changes.load(project).get(STAGED_KEY)
    except Exception:                                   # noqa: BLE001 - an unreadable sidecar: none
        return {}
    return raw if isinstance(raw, dict) else {}


def clean_options(raw):
    """``{"style", "top", "hold", "hold_ms", "action", "colors"}`` from *raw*, each a known value (else its default). A
    Step through menu with no hold would have no way back: its hold goes back to both flippers."""
    import re
    raw = raw if isinstance(raw, dict) else {}
    out = {"style": raw.get("style") if raw.get("style") in STYLES else STYLES[0],
           "top": raw.get("top") if raw.get("top") in TOPS else TOPS[0],
           "hold": raw.get("hold") if raw.get("hold") in HOLDS else HOLDS[0],
           "hold_ms": raw.get("hold_ms") if raw.get("hold_ms") in HOLD_MS else 1000,
           "action": raw.get("action") if raw.get("action") in ACTION_ENTRY else ACTION_ENTRY[0],
           "width": raw.get("width") if raw.get("width") in WIDTHS else WIDTH_DEFAULT,
           "rows": raw.get("rows") if isinstance(raw.get("rows"), int) and ROWS_MIN <= raw["rows"] <= ROWS_MAX
           else LIST_ROWS,
           "text": raw.get("text") if raw.get("text") in TEXTS else 100,
           "coop_own": raw.get("coop_own") if raw.get("coop_own") in COOP_OWN else COOP_OWN[0],
           # Simon (2026-12-16): how many of the game's own entries come before our folders (None: after them all)
           "ours_pos": raw.get("ours_pos") if isinstance(raw.get("ours_pos"), int) and not isinstance(raw.get("ours_pos"), bool)
           and 0 <= raw["ours_pos"] <= OURS_POS_MAX else None,
           # Simon (2026-12-15): the game's own entries' order and the hidden ones (one always shows)
           "own_order": list(dict.fromkeys(e for e in (raw.get("own_order") or ()) if e in OWN_ENTRIES)),
           "own_hide": list(dict.fromkeys(e for e in (raw.get("own_hide") or ()) if e in OWN_ENTRIES)),
           # Simon (2026-12-15: "ALL of the original boxes that were grey are not draggable"): the game's challenges a
           # start menu lists after CHALLENGE (Godzilla: King of the Monsters Time Attack), left off by their game-mode
           # index - pad_mode_runtime.c own_menu_hidden takes an index as it takes a name
           "chal_hide": list(dict.fromkeys(str(e) for e in (raw.get("chal_hide") or ()) if str(e).isdigit() and 0 < int(e) < 100)),
           # Simon (2026-12-15: "I cannot re-order characters in teams above normal in teams by dragging"): co-op's
           # styles in the owner's order for each grid group, and TEAMS' team games (a full order each, else none)
           "style_order": {g: list(v) for g, v in (raw.get("style_order") or {}).items()
                           if g in ORDER_GROUPS and isinstance(v, (list, tuple)) and sorted(v) == sorted(ORDER_STYLES)}
           if isinstance(raw.get("style_order"), dict) else {},
           "shape_order": list(raw.get("shape_order")) if isinstance(raw.get("shape_order"), (list, tuple))
           and sorted(raw.get("shape_order")) == sorted(ORDER_SHAPES) else [],
           "colors": {}, "words": {}, "coop_names": {}, "coop_hints": {}, "own_text": {}, "step_text": {}}
    # Simon (2026-12-15: "All timers wherever possible should be editable"): co-op's own start menu words - its entries'
    # name lines, TEAMS' team games and each style's step - the owner's name, phrases (each its own seconds) and help
    stt = raw.get("step_text") if isinstance(raw.get("step_text"), dict) else {}
    for key in STEP_KEYS:
        v = stt.get(key) if isinstance(stt.get(key), dict) else {}
        made = {}
        if name_of(v.get("name")) and not key.startswith("coop/"):
            made["name"] = name_of(v.get("name"))
        if word_of(v.get("help"), HINT_ROOM) and not key.startswith("coop/"):   # an entry's help is its coop_hints
            made["help"] = help_of(v.get("help"))[:HINT_ROOM].strip()
        if phrases_of(v.get("phrases")):
            made["phrases"] = phrases_of(v.get("phrases"))
            made["phrase_secs"] = secs_of(v.get("phrase_secs"), 1 + len(made["phrases"]))
        if made:
            out["step_text"][key] = made
    # Simon (2026-12-15: "expose ALL aspects of all menu items including challenge, standard and so on"): the game's own
    # entries' help text and the phrases their big line takes turns with, each phrase its own seconds
    ot = raw.get("own_text") if isinstance(raw.get("own_text"), dict) else {}
    for e in OWN_ENTRIES:
        v = ot.get(e) if isinstance(ot.get(e), dict) else {}
        made = {}
        if help_of(v.get("help")):
            made["help"] = help_of(v.get("help"))
        if phrases_of(v.get("phrases")):
            made["phrases"] = phrases_of(v.get("phrases"))
            made["phrase_secs"] = secs_of(v.get("phrase_secs"), 1 + len(made["phrases"]))
        if made:
            out["own_text"][e] = made
    if len(out["own_hide"]) >= len(OWN_ENTRIES):        # never all of them
        out["own_hide"] = out["own_hide"][:len(OWN_ENTRIES) - 1]
    ch = raw.get("coop_hints") if isinstance(raw.get("coop_hints"), dict) else {}
    for k, _pad, _g in COOP_KINDS:                      # Simon (2026-12-15): the owner's hint for each of co-op's own
        w = word_of(ch.get(k), HINT_ROOM)
        if w:
            out["coop_hints"][k] = w
    cn = raw.get("coop_names") if isinstance(raw.get("coop_names"), dict) else {}
    for k, pad, _g in COOP_KINDS:                       # Simon (2026-12-14): the owner's names for co-op's entries
        w = word_of(cn.get(k), COOP_NAME_MAX)
        if w and w != pad:
            out["coop_names"][k] = w
    words = raw.get("words") if isinstance(raw.get("words"), dict) else {}
    for k, pad, most in WORDS:
        w = word_of(words.get(k), most)
        if w and w != pad:
            out["words"][k] = w
    out["rows"] = min(out["rows"], rows_fit(out["text"]))  # larger text: fewer rows fit
    cols = raw.get("colors") if isinstance(raw.get("colors"), dict) else {}
    for k, default, _w in COLORS:
        v = str(cols.get(k, "")).lower()
        if re.fullmatch(r"#[0-9a-f]{6}", v) and v != default:
            out["colors"][k] = v
    if out["style"] == "step" and out["hold"] == "none":
        out["hold"] = "both"                            # no BACK step and no hold: no way back
    return out


def why_not(opts, key, value, tree=None):
    """The page's reason a choice would leave the menu with no way back, or "" when it is fine. *tree*: the layout,
    whose folders' own styles count too (a folder set to Step through needs the hold)."""
    o = dict(clean_options(opts))
    o[key] = value
    if o["style"] == "step" and o["hold"] == "none":
        return ("Step through has no BACK step, so it needs a flipper hold to go back. Pick Step through with BACK or "
                "List to turn the hold off.")
    if o["hold"] == "none" and tree and any(n.get("style") == "step" for _p, n in _walk(clean(tree))):
        return ("A folder is set to Step through, which has no BACK step, so it needs a flipper hold to go back. "
                "Change that folder's style first.")
    return ""


def folder_styles(tree, opts=None):
    """``[(card path, style)]`` for the folders with a style of their own, as the card names them
    (:func:`card_tree`)."""
    return [(_path(p, n), n["style"]) for p, n in _walk(card_tree(clean(tree), opts)) if n.get("style")]


def options(project):
    """The project's menu style and List settings (:func:`clean_options`; Step through when none are kept)."""
    if not project:
        return clean_options(None)
    from ...core import staged_changes
    try:
        raw = staged_changes.load(project).get(STAGED_KEY)
    except Exception:                                   # noqa: BLE001 - an unreadable sidecar: the defaults
        return clean_options(None)
    o = clean_options(raw)
    if coop_due(project, raw):                          # Simon (2026-12-15): co-op's games are the map's folders
        o["coop_own"] = "off"
    return o


def load_unused(project):
    """Simon (2026-12-14: "we don't have any way to remove or add an item - removing to make it dormant - invisible to
    the user. As with the service menu"): the folders and entries the owner moved to Not used - off the card, kept with
    their contents and help lines to put back (:func:`clean`); [] when none."""
    if not project:
        return []
    from ...core import staged_changes
    try:
        raw = staged_changes.load(project).get(STAGED_KEY)
    except Exception:                                   # noqa: BLE001
        return []
    return clean(raw.get("unused")) if isinstance(raw, dict) and isinstance(raw.get("unused"), list) else []


def save(project, tree, unused=None, from_map=False):
    """Keep *tree* as the project's layout (None: back to the plain menu, the style and settings with it) and, when
    given, *unused* as its Not used list; the layout kept. Simon (2026-12-15): while co-op's own entries still stand
    (:func:`coop_due`) they go in as the layout's folders and co-op's own entries off - *from_map*: *tree* is the map's,
    which already showed them (what the owner did with them is kept)."""
    from ...core import staged_changes
    data = staged_changes.load(project)
    if tree is None:
        data.pop(STAGED_KEY, None)
    else:
        old = data.get(STAGED_KEY) if isinstance(data.get(STAGED_KEY), dict) else {}
        due = coop_due(project, old)
        tree = clean(((coop_today(project, old) if due and not from_map and not has_coop_games(tree) else [])
                      + list(tree or [])))
        data[STAGED_KEY] = dict(clean_options(old), tree=tree)
        if due:
            data[STAGED_KEY]["coop_own"] = "off"
        keep = clean(unused) if unused is not None else clean(old.get("unused")) if isinstance(old.get("unused"), list) else []
        if keep:
            data[STAGED_KEY]["unused"] = keep
    staged_changes.save(project, data)
    return tree


def save_options(project, **changes):
    """Change the project's menu style / List setting (``style``, ``top``); returns them all. Kept beside
    the layout (the plain menu's when there is none yet)."""
    from ...core import staged_changes
    data = staged_changes.load(project)
    old = data.get(STAGED_KEY) if isinstance(data.get(STAGED_KEY), dict) else {}
    opts = clean_options(dict(clean_options(old), **{k: v for k, v in changes.items() if k in ("style", "top", "hold", "hold_ms", "action", "colors",
                                                                                 "width", "rows", "text", "words", "coop_names", "coop_own", "coop_hints", "own_order", "own_hide", "own_text", "step_text", "chal_hide",
                                                                                 "style_order", "shape_order", "ours_pos")}))
    due = coop_due(project, old) and "coop_own" not in changes
    tree = clean(old["tree"]) if isinstance(old.get("tree"), list) else clean(PLAIN)
    if due:                                             # Simon (2026-12-15): co-op's games become the map's folders
        tree = clean(coop_today(project, old) + tree)
        opts["coop_own"] = "off"
    data[STAGED_KEY] = dict(opts, tree=tree)
    if isinstance(old.get("unused"), list) and old["unused"]:
        data[STAGED_KEY]["unused"] = clean(old["unused"])
    staged_changes.save(project, data)
    return opts


def _walk(tree, path=""):
    """``(path, node)`` for every node, depth first, in the menu's order."""
    for node in tree:
        yield path, node
        if node["kind"] == "folder":
            yield from _walk(node["items"], (path + "/" if path else "") + node["name"])


def _path(path, node):
    return (path + "/" if path else "") + node["name"]


def card_tree(tree, opts=None):
    """*tree* as the card lists it: in List style with ``top`` ``one``, inside one folder (:data:`ROOT_NAME`)."""
    opts = clean_options(opts)
    if opts["style"] == "list" and opts["top"] == "one":
        return [_n(ROOT_NAME, "folder", tree)]
    return tree


def arrange(text, tree, start=None, log=None, opts=None, unused=None, own_words=None):
    """``modeselect.cfg`` *text* (:func:`.mode_select.cfg_text` and Flipper Techniques' lines) laid out as *tree*:
    its other lines first, then ``start``, the menu style's lines (*opts*, :func:`clean_options`: ``style back``,
    ``style list``, ``list_top one``) and the tree's entries in order, with the ``ftq_time`` lines under the
    ``flipper`` folder and the ``mode`` lines under the ``modes`` folder. What the tree has no place for keeps the
    runtime's own folders (FLIPPER TECHNIQUES, GAME MODES) at the end. *log*: ``(text, level)``. *own_words*: the
    game's own entries' big lines as the card has them (:func:`own_words_now`; none: the game's words)."""
    say = log or (lambda *_a: None)
    opts = clean_options(opts)
    tree = card_tree(tree, opts)
    lines = text.splitlines()
    tree_words = ("ftq_time ", "mode ", "mode\t", "start ", "hold ", "modes_folder ", "ftq_folder ", "style ",
                  "list_ends ", "list_top ", "help ", "back_hold ", "back_ms ", "action_entry ", "color ",
                  "list_width ", "list_rows ", "list_text ", "phrase ", "fword ", "swap_ms ", "coopgame ",
                  "coop_own ", "fcaption ", "coophint ", "own_order ", "own_hide ", "ownword ", "sname ", "sorder ", "shorder ",
                  "ours_pos ")
    head = [ln for ln in lines if not ln.startswith(tree_words)]
    modes = [ln for ln in lines if ln.startswith(("mode ", "mode\t"))]
    times = [ln for ln in lines if ln.startswith("ftq_time ")]
    out = list(head)
    if start:
        out.append("start %d" % int(start))
    if opts["ours_pos"] is not None:                 # Simon (2026-12-16): our folders' place among the game's own
        out.append("ours_pos %d" % opts["ours_pos"])
    if opts["coop_own"] == "off":                    # Simon (2026-12-15): co-op's own entries off the start menu
        out.append("coop_own hidden")
    if own_shown(opts) != [e for e in OWN_ENTRIES if e not in opts["own_hide"]]:   # ... the game's own, reordered
        out.append("own_order %s" % ",".join(own_shown(opts)))
    if opts["own_hide"] or opts["chal_hide"]:           # ... and hidden (a challenge by its game-mode index)
        out.append("own_hide %s" % ",".join(opts["own_hide"] + opts["chal_hide"]))
    for e, v in opts["own_text"].items():               # ... and their help and phrases (ownword: the line they go on)
        out.append("ownword %s|%s" % (e, (own_words or {}).get(e) or e))
        if v.get("phrases"):
            out.append(_phrase_line("@" + e, v["phrases"], v.get("phrase_secs")))
        if v.get("help"):
            out.append("help @%s|%s" % (e, v["help"]))
    for g, v in opts["style_order"].items():            # ... co-op's styles in the owner's order (pad_mode_runtime.c sorder)
        if v != list(ORDER_STYLES):
            out.append("sorder %d|%s" % (ORDER_GROUPS.index(g), ",".join(str(ORDER_STYLES.index(st)) for st in v)))
    if opts["shape_order"] and opts["shape_order"] != list(ORDER_SHAPES):   # ... and TEAMS' team games (shorder)
        out.append("shorder %s" % ",".join(str(ORDER_SHAPES.index(x)) for x in opts["shape_order"]))
    for key, v in opts["step_text"].items():            # ... and co-op's own words where the owner changed them
        if v.get("name"):
            out.append("sname @%s|%s" % (key, v["name"]))
        if v.get("phrases"):
            out.append(_phrase_line("@" + key, v["phrases"], v.get("phrase_secs")))
        if v.get("help"):
            out.append("help @%s|%s" % (key, v["help"]))
    for node in tree:                                   # ... and each top-level folder's own big word
        if node.get("caption") and node["kind"] in ("folder", "flipper", "modes"):
            out.append("fcaption %s|%s" % (node["name"], node["caption"]))
    if opts["hold"] != "both":                          # Simon (2026-12-14): the modder's controls
        out.append("back_hold %s" % opts["hold"])
    if opts["hold_ms"] != 1000:
        out.append("back_ms %d" % opts["hold_ms"])
    if opts["action"] == "none":
        out.append("action_entry none")
    if opts["width"] != WIDTH_DEFAULT:
        out.append("list_width %d" % opts["width"])
    if opts["rows"] != LIST_ROWS:
        out.append("list_rows %d" % opts["rows"])
    if opts["text"] != 100:
        out.append("list_text %d" % opts["text"])
    for k, w in sorted(opts["coop_hints"].items()):     # Simon (2026-12-15): ... and its hints (coophint)
        out.append("coophint %s|%s" % (k, w))
    for k, _pad, _g in COOP_KINDS:                      # the owner's names for co-op's entries (coopname)
        if k in opts["coop_names"]:
            out.append("coopname %s|%s" % (k, opts["coop_names"][k]))
    for k in WORD_KEYS:                                 # Simon (2026-12-14): the owner's words for the menu
        if k in opts["words"]:
            out.append("word %s|%s" % (k, opts["words"][k]))
    for k in COLOR_KEYS:                                # ... and colours
        if k in opts["colors"]:
            out.append("color %s %s" % (k, opts["colors"][k][1:]))
    for full, st in [(_path(p, n), n["style"]) for p, n in _walk(tree) if n.get("style")]:   # each folder's own style
        if len(full) <= PATH_MAX:
            out.append("fstyle %s|%s" % (full, st))
    for path, node in _walk(tree):                      # Simon (2026-12-15): each folder's own helper text
        for k, w in (node.get("words") or {}).items():
            if len(_path(path, node)) <= PATH_MAX:
                out.append("fword %s|%s|%s" % (_path(path, node), k, w))
    for path, node in _walk(tree):                      # ... and the phrases a name line swaps with
        if node.get("phrases") and len(_path(path, node)) <= PATH_MAX and not (node["kind"] in ("hold", "coop") and not path):
            out.append(_phrase_line(_path(path, node), node["phrases"], node.get("phrase_secs")))
    if opts["style"] == "back":
        out.append("style back")
    if opts["style"] == "list":
        out.append("style list")
        if opts["top"] == "one":
            out.append("list_top one")
    # Simon (2026-12-14): what is in Not used is left off the card - a folder PAD fills put there takes its entries
    # with it (it is not added at the end of PRACTICE as an unplaced one is); one of its entries moved there is left out
    gone = {n["kind"] for _p, n in _walk(clean(unused or [])) if n["kind"] in FILLED_KINDS}
    gone -= {n["kind"] for _p, n in _walk(tree) if n["kind"] in FILLED_KINDS}
    off = {k: set() for k in FILLED_KINDS}
    for _p, n in _walk(tree):
        if n["kind"] in FILLED_KINDS:
            off[n["kind"]].update(n.get("off") or ())
    modes = [ln for ln in modes if _mode_name(ln) not in off["modes"]]
    times = [ln for ln in times if _time_words(ln) not in off["flipper"]]
    if "modes" in gone:
        modes = []
    if "flipper" in gone:
        times = []
    used_modes = used_times = False
    entries = 0
    for path, node in _walk(tree):                     # Simon (2026-12-14): each help line, by its node's path
        if node.get("help") and len(_path(path, node)) <= PATH_MAX:
            out.append("help %s|%s" % (_path(path, node), node["help"]))
    for path, node in _walk(tree):
        full = _path(path, node)
        if len(full) > PATH_MAX:
            say("Practice menu: %s is too deep a folder for the machine (%d characters at most), so it is left off."
                % (full.replace("/", " > "), PATH_MAX), "warning")
            continue
        kind = node["kind"]
        if kind == "coop":                              # Simon (2026-12-15): a co-op entry
            if not path:
                say("Practice menu: %s is not in a folder, so it is left off." % node["name"], "warning")
                continue
            out.append("coopgame %s|%s|%d|%d" % (path, node["name"], game_kind_no(node["game"]),
                                                  dict((st, n) for st, n, _l in COOP_STYLES)[node["coop_style"]]))
            entries += 1
        elif kind == "hold":
            if not path:
                say("Practice menu: %s is not in a folder, so it is left off." % node["name"], "warning")
                continue
            if node.get("times"):                       # Simon (2026-12-14): a timed free practice
                out.append("ttime %s|%s|%s" % (path, node["name"], ",".join(str(m) for m in node["times"])))
                entries += len(node["times"])
            else:
                out.append("hold %s|%s" % (path, node["name"]))
                entries += 1
        elif kind == "flipper" and times and not used_times:
            if node.get("times"):                       # the owner's lengths in place of PAD's
                times = ["ftq_time %d" % m for m in node["times"]]
            out.append("ftq_folder %s" % full)
            out += times
            for ln in times:
                shown = _time_words(ln)
                if shown and node.get("helps", {}).get(shown) and len(full) + 1 + len(shown) <= PATH_MAX:
                    out.append("help %s/%s|%s" % (full, shown, node["helps"][shown]))
                if shown and node.get("entry_phrases", {}).get(shown) and len(full) + 1 + len(shown) <= PATH_MAX:
                    out.append(_phrase_line("%s/%s" % (full, shown), node["entry_phrases"][shown],
                                            (node.get("entry_phrase_secs") or {}).get(shown)))
            entries += len(times)
            used_times = True
        elif kind == "modes" and modes and not used_modes:
            out.append("modes_folder %s" % full)
            names = node.get("names") or {}
            for ln in modes:
                orig = _mode_name(ln)
                shown = names.get(orig, orig)
                out.append(_mode_renamed(ln, shown) if shown != orig else ln)
                if node.get("helps", {}).get(orig) and len(full) + 1 + len(shown) <= PATH_MAX:
                    out.append("help %s/%s|%s" % (full, shown, node["helps"][orig]))
                if node.get("entry_phrases", {}).get(orig) and len(full) + 1 + len(shown) <= PATH_MAX:
                    out.append(_phrase_line("%s/%s" % (full, shown), node["entry_phrases"][orig],
                                            (node.get("entry_phrase_secs") or {}).get(orig)))
            for ln in modes:                            # Simon (2026-12-14): a game mode's lengths, after its line
                orig = _mode_name(ln)
                if (node.get("times") or {}).get(orig):
                    out.append("mtime %s|%s" % (names.get(orig, orig), ",".join(str(m) for m in node["times"][orig])))
                    entries += len(node["times"][orig]) - 1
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


TIMES_MAX = 12                                      # lengths a timed entry offers at most
TIME_MAX = 120                                      # minutes (the runtime's limit)


def times_of(raw):
    """An entry's lengths in minutes as the card takes them: whole minutes 1 to :data:`TIME_MAX`, each once, in the
    owner's order, at most :data:`TIMES_MAX`; [] when none."""
    out = []
    for v in raw if isinstance(raw, (list, tuple)) else ():
        try:
            m = int(v)
        except (TypeError, ValueError):
            continue
        if 1 <= m <= TIME_MAX and m not in out:
            out.append(m)
    return out[:TIMES_MAX]


def entry_key(text):
    """An entry of a folder PAD fills, as the page and the card name it before the owner's name for it: capitals, one
    space between words, at most 39 characters (:func:`game_modes`)."""
    return " ".join(str(text or "").split()).upper()[:39]


def _mode_name(line):
    """A ``mode`` line's name as the page lists it (``mode<TAB>route n<TAB>name``, :func:`entry_key`)."""
    return entry_key(line.split("\t")[-1]) if "\t" in line else ""


def _mode_renamed(line, name):
    """*line* with the owner's *name* for its mode."""
    return line.rsplit("\t", 1)[0] + "\t" + name


def _time_words(line):
    """An ``ftq_time`` line's entry as the machine names it: 10 MINUTES, 1 MINUTE."""
    try:
        from . import flipper_techniques as FT
        return FT.entry_words(int(line.split()[1]))
    except (IndexError, ValueError):
        return ""


def summary(tree, opts=None):
    """The layout in words for the log: each top folder and how many entries are in it, then the menu style."""
    opts = clean_options(opts)
    parts = []
    for node in tree:
        if node["kind"] == "folder":
            n = sum(1 for _p, x in _walk(node["items"]) if x["kind"] != "folder")
            parts.append("%s (%d)" % (node["name"], n))
        else:
            parts.append(node["name"])
    if opts["style"] == "step":
        return ", ".join(parts) + " (stepped through one at a time; both flipper buttons held go back)"
    if opts["style"] == "back":
        return ", ".join(parts) + " (stepped through one at a time, with a BACK step; both flipper buttons held go back)"
    return ", ".join(parts) + " (as a list%s)" % (", in one PRACTICE folder" if opts["top"] == "one" else "")


#: what PAD draws for the game's start menu on the Practice menu page (Simon, 2026-12-13: "a mockup of the game screen -
#: note that we would need to cater for different machines ... This would require some logic in PAD to pull the menu
#: system in from that machine ... just allow for it"). Spike 2's start menu as Godzilla 1.16 shows it; ``source`` says
#: where the picture came from, so a later reading of the machine's own menu can stand in for PAD's.
#: the start menu's co-op entries (pad_mode_runtime.c team_menu_kinds): ``(key, the runtime's name, co-op grid group)``.
#: With the style chooser (co-op's characters) the menu has CO-OP PLAY and one TEAM PLAY (its step asks which team
#: game); without it CO-OP PLAY and the three team games
COOP_KINDS = (("coop", "CO-OP PLAY", "coop"), ("teams", "TEAM PLAY", "teams"), ("2v2", "TEAM PLAY 2 VS 2", "teams"),
              ("2v1", "TEAM PLAY 2 VS 1", "teams"), ("3v1", "TEAM PLAY 3 VS 1", "teams"))
COOP_ENTRIES = tuple(n for _k, n, _g in COOP_KINDS)
COOP_NAME_MAX = 24


def coop_entries(project, opts=None):
    """Simon (2026-12-14: "don't hard code any changes to them, maintain current functionality but wherever possible
    expose the ability to do whatever the user wants"): the co-op entries this card's start menu gets, each ``{key,
    pad, name, group, hidden}`` - hidden when co-op's own grid offers that group no style (Not used on the map); []
    without co-op"""
    try:
        from . import coop_play as CP
        if not project or not CP.load(project):
            return []
        chooser = bool(CP.load_characters(project))
        mask = CP.load_grid(project)
    except Exception:                                   # noqa: BLE001 - co-op unreadable: none shown
        return []
    names = clean_options(opts)["coop_names"]
    keys = ("coop", "teams") if chooser else ("coop", "2v2", "2v1", "3v1")
    out = []
    for key, pad, group in COOP_KINDS:
        if key in keys:
            on = any(mask & CP.grid_bit(group, st) for st in CP.STYLES_DEFAULT)
            out.append({"key": key, "pad": pad, "name": names.get(key, pad), "group": group, "hidden": not on})
    return out

def _coop_entry(name, game, style, phrases=()):
    node = _n(name, "coop")
    node["game"], node["coop_style"] = game, style
    if phrases:
        node["phrases"] = list(phrases)
        node["phrase_secs"] = [2] * (1 + len(phrases))
    return node


#: co-op's own words on its start menu steps (pad_mode_runtime.c sty_menu_words / TEAM_SHAPE_DOES)
COOP_STYLE_WORDS = {"normal": "THE GAME AS IT IS", "characters": "NO SPECIAL ABILITIES", "enhanced": "POWERS UP YOUR TEAM"}
COOP_SHAPE_WORDS = {"2v2": "4 PLAYERS, 2 PER TEAM", "2v1": "3 PLAYERS, 2 AGAINST 1", "3v1": "4 PLAYERS, 3 AGAINST 1"}
#: Simon (2026-12-15): the keys of co-op's own start menu steps the owner may word (pad_mode_runtime.c sty_owner_key):
#: each style of each game (the runtime's sty_label), TEAMS' team games, and co-op's own entries by the runtime's kind
STY_LABELS = ("CO-OP", "STANDARD", "CHALLENGE", "2 VS 2", "2 VS 1", "3 VS 1")
#: the grid's groups as the runtime numbers them (sty_group), co-op's styles and TEAMS' team games in co-op's own order
ORDER_GROUPS = ("standard", "coop", "teams", "challenge")
ORDER_STYLES = ("normal", "characters", "enhanced")
ORDER_SHAPES = ("2v2", "2v1", "3v1")
STEP_STYLES = ("NORMAL", "CHARACTERS", "ENHANCED")
COOP_ENTRY_KIND = {"coop": 1, "teams": 9, "2v2": 4, "2v1": 3, "3v1": 5}
STEP_KEYS = tuple("style/%s/%s" % (g, st) for g in STY_LABELS for st in STEP_STYLES) \
    + tuple("shape/%s" % w for w in ("2 VS 2", "2 VS 1", "3 VS 1")) + tuple("coop/%d" % k for k in sorted(set(COOP_ENTRY_KIND.values()))) \
    + tuple("chal/%d" % n for n in range(8))     # Simon (2026-12-15: "Do the challenges"): the game's own challenges
#: co-op's own words for a step, as its code letters them today, 1.5 s each (sty_menu_words / sty_menu_shape_words /
#: sty_menu_rest_words): the map shows them until the owner changes them
COOP_STEP_SECS = 1.5


def coop_step_words(key, team="YOUR TEAM"):
    """Co-op's own words for step *key* (:data:`STEP_KEYS`), the line's first words first."""
    kind, _s, rest = key.partition("/")
    if kind == "style":
        game, _s, st = rest.rpartition("/")
        does = {"NORMAL": "THE GAME AS IT IS", "CHARACTERS": "NO SPECIAL ABILITIES", "ENHANCED": "POWERS UP " + team}[st]
        return ["%s %s" % (game, st), does, "ACTION SELECTS"]
    if kind == "shape":
        g = {"2 VS 2": "2v2", "2 VS 1": "2v1", "3 VS 1": "3v1"}[rest]
        return ["TEAMS " + rest, COOP_SHAPE_WORDS[g], "ACTION SELECTS"]
    return ["", "ACTION TO CHOOSE"]                      # co-op's entry: its own name, then this


def coop_today(project, opts=None):
    """Simon (2026-12-15: "please check that we can duplicate its current functions and then edit them as needed"):
    co-op's start menu entries as this card has them, made of practice menu folders and co-op entries - each game and
    style the grid gives on its own entry, with co-op's own words as its phrases ([] without co-op). Simon (2026-12-15:
    "DO NOT treat coop entries any differently at all"): *opts* - the names, help, phrases and order the owner gave
    co-op's own screens carry onto the folders and entries."""
    try:
        from . import coop_play as CP
        if not project or not CP.load(project):
            return []
        chooser = bool(CP.load_characters(project))
        mask = CP.load_grid(project)
    except Exception:                                   # noqa: BLE001 - co-op unreadable: nothing to copy
        return []
    o = clean_options(opts)
    order = o["style_order"]
    styles = lambda group: [st for st in (order.get(group) or CP.STYLES_DEFAULT) if mask & CP.grid_bit(group, st)]   # noqa: E731
    word = {"2v2": "2 VS 2", "2v1": "2 VS 1", "3v1": "3 VS 1"}
    shapes = [(g, word[g]) for g in (o["shape_order"] or ORDER_SHAPES)]
    named = lambda key, pad: o["coop_names"].get(key, pad)   # noqa: E731

    def worded(node, key, help_key=None):
        """*node* with the owner's words for co-op's step *key* (its name, help and phrases), else co-op's own."""
        t = o["step_text"].get(key) or {}
        if t.get("name"):
            node["name"] = t["name"]
        if t.get("phrases"):
            node["phrases"], node["phrase_secs"] = list(t["phrases"]), list(t["phrase_secs"])
        hl = t.get("help") or (o["coop_hints"].get(help_key) if help_key else "")
        if hl:
            node["help"] = hl
        return node

    out = []
    if not chooser:                                     # no characters: one entry a game, no style step
        if styles("coop"):
            out.append(_n(named("coop", "CO-OP PLAY"), "folder",
                          [worded(_coop_entry(named("coop", "CO-OP PLAY"), "coop", "ask"), "coop/1", "coop")]))
        if styles("teams"):
            out.append(_n(named("teams", "TEAM PLAY"), "folder",
                          [worded(_coop_entry(named(g, "TEAM PLAY " + w), g, "ask", [COOP_SHAPE_WORDS[g]]),
                                  "coop/%d" % COOP_ENTRY_KIND[g], g) for g, w in shapes]))
        return _captioned(out)
    if styles("coop"):
        out.append(worded(_n(named("coop", "CO-OP PLAY"), "folder",
                             [worded(_coop_entry("CO-OP " + st.upper(), "coop", st, [COOP_STYLE_WORDS[st]]),
                                     "style/CO-OP/" + st.upper()) for st in styles("coop")]), "coop/1", "coop"))
    if styles("teams"):
        teams = []
        for g, w in shapes:
            folder = _n("TEAMS " + w, "folder", [worded(_coop_entry(w + " " + st.upper(), g, st, [COOP_STYLE_WORDS[st]]),
                                                        "style/%s/%s" % (w, st.upper())) for st in styles("teams")])
            folder["phrases"], folder["phrase_secs"] = [COOP_SHAPE_WORDS[g]], [2, 2]
            teams.append(worded(folder, "shape/" + w))
        out.append(worded(_n(named("teams", "TEAM PLAY"), "folder", teams), "coop/%d" % COOP_ENTRY_KIND["teams"],
                          "teams"))
    return _captioned(out)


def own_folders(project, opts=None):
    """Simon (2026-12-16: "Yes, do them"): the game's own STANDARD and CHALLENGE as folders of the map's own, made the way
    the machine offers them now - ``{entry: folder}``, each marked ``from`` the entry. STANDARD: one entry per style co-op's
    own step offers on it (NORMAL plays the game's own game), else one STANDARD entry. CHALLENGE: an entry per challenge
    the start menu lists (a folder of its styles where co-op's step offers more than one). The owner's words for the
    game's entries and co-op's steps go with them. Nothing for an entry the game does not have."""
    o = clean_options(opts)
    names, chooser, mask, order = {}, False, 0, o["style_order"]
    try:
        from . import coop_play as CP
        if project and CP.load(project):
            chooser = bool(CP.load_characters(project))
            mask = CP.load_grid(project)
            names = dict(zip(CP.STYLES_DEFAULT, [x[0] for x in CP.STYLES]))
    except Exception:                                   # noqa: BLE001 - co-op unreadable: no style steps
        chooser = False
    words = own_words_now(project) if project else {}

    def styles(group):
        if not chooser:
            return []
        from . import coop_play as CP
        got = [st for st in (order.get(group) or CP.STYLES_DEFAULT) if mask & CP.grid_bit(group, st)]
        return got if len(got) > 1 else []

    def worded(node, key):
        t = o["step_text"].get(key) or {}
        if t.get("name"):
            node["name"] = t["name"]
        if t.get("phrases"):
            node["phrases"], node["phrase_secs"] = list(t["phrases"]), list(t["phrase_secs"])
        if t.get("help"):
            node["help"] = t["help"]
        return node

    def own_entry(name, game, style):
        node = _n(name, "coop")
        node["game"], node["coop_style"] = game, style
        return node

    def dressed(folder, entry):
        folder["from"], folder["caption"] = entry, entry
        t = o["own_text"].get(entry) or {}
        if t.get("help"):
            folder["help"] = t["help"]
        if t.get("phrases"):
            folder["phrases"], folder["phrase_secs"] = list(t["phrases"]), list(t["phrase_secs"])
        return folder

    out = {}
    std = words.get("STANDARD", "STANDARD")
    sts = styles("standard")
    out["STANDARD"] = dressed(_n(std, "folder", [worded(own_entry("%s %s" % (std, names.get(st, st).upper()), "own", st),
                                                        "style/STANDARD/%s" % names.get(st, st).upper()) for st in sts]
                                 or [own_entry(std, "own", "normal")]), "STANDARD")
    chals, hidden = game_challenges(project) if project else [], set(o["chal_hide"])
    idx = game_challenge_indexes(project) if project else []
    items = []
    for n, name in enumerate(chals):
        if n < len(idx) and str(idx[n]) in hidden:
            continue
        name = (o["step_text"].get("chal/%d" % n) or {}).get("name") or name
        cs = styles("challenge")
        if cs:
            items.append(_n(name, "folder", [own_entry("%s %s" % (name, names.get(st, st).upper()), "chal%d" % n, st)
                                             for st in cs]))
        else:
            items.append(worded(own_entry(name, "chal%d" % n, "normal"), "chal/%d" % n))
    if items:
        out["CHALLENGE"] = dressed(_n(words.get("CHALLENGE", "CHALLENGE"), "folder", items), "CHALLENGE")
    return out


def coop_due(project, raw):
    """Simon (2026-12-15: "DO NOT treat coop entries any differently at all ... ANYTHING that can be changed in the menu
    must be exposed and be adjustable with our new system"): whether co-op's own start menu entries still stand and
    become the map's own folders now - co-op is on the card, its own entries are not switched off (``coop_own``) and
    the layout *raw* (the sidecar's record) holds no co-op game yet. Once the layout is kept they are the map's, with
    co-op's own entries off; co-op itself (its games, styles and the operator's rows) runs as before."""
    raw = raw if isinstance(raw, dict) else {}
    if raw.get("coop_own") == "off":
        return False
    if isinstance(raw.get("tree"), list) and has_coop_games(raw["tree"]):
        return False
    return bool(coop_today(project, raw))


def game_challenge_indexes(project):
    """The game-mode index of each of the game's challenges on the start menu (the port's comp_menu_challenge_<n>, in
    the order of :func:`game_challenges`), [] when PAD has no port for the game."""
    try:
        from . import coop_play as CP
        from . import mode_project as MP
        prof = CP.project_title(project) if project else None
        if prof is None:
            return []
        port = MP.read_port(MP.port_path(prof))
        out = []
        for n in range(8):
            v = str(port["value"].get("comp_menu_challenge_%d" % n, "")).split("#")[0].strip()
            if not v.isdigit():
                break
            out.append(int(v))
        return out
    except Exception:                                   # noqa: BLE001 - no port: none
        return []


def game_challenges(project):
    """The names of the game's own challenges (CHALLENGE's list on the start menu), from the project's port, in the
    machine's capitals ([] when PAD has no port for the game)."""
    try:
        from . import coop_play as CP
        from . import mode_project as MP
        prof = CP.project_title(project) if project else None
        if prof is None:
            return []
        return [" ".join(str(n).split()).upper() for n in MP._challenges(MP.read_port(MP.port_path(prof)))]
    except Exception:                                   # noqa: BLE001 - no port: no list
        return []


#: the tooltips of the read-only branches (plain words, CLAUDE.md "Words the user reads")
BRANCH_TIPS = {
    "style": "One of co-op's styles: the player picks how to play. Which styles there are is set on Play options > "
             "Co-op & Teams.",
    "challenge": "One of the game's own challenges.",
    "shape": "One of co-op's team games.",
}


def own_branches(project, opts=None, entries=None):
    """Simon (2026-12-15, the greyed entries on the Attract menu map: "expose all the menu even if it can't be edited"):
    ``{entry name: [node]}`` - what each of the start menu's fixed entries opens on the machine, each node ``{name, tip,
    caption, items?}``, read only. STANDARD: co-op's styles when its style step covers Standard; CHALLENGE: the game's
    own challenges (with co-op's styles when its step covers challenges); CO-OP PLAY: its styles; TEAM PLAY: the three
    team games, each with its styles. An entry that opens nothing is left out."""
    styles, chooser, team = (lambda _g: []), False, "YOUR TEAM"
    try:
        from . import coop_play as CP
        if project and CP.load(project):
            chooser = bool(CP.load_characters(project))
            mask = CP.load_grid(project)
            try:
                team = " ".join(str(CP.team_words(project) or "YOUR TEAM").split()).upper() or "YOUR TEAM"
            except Exception:                           # noqa: BLE001 - co-op's own default
                team = "YOUR TEAM"
            names = dict(zip(CP.STYLES_DEFAULT, [s[0] for s in CP.STYLES]))
            order = clean_options(opts)["style_order"]
            styles = lambda g: [names[st] for st in (order.get(g) or CP.STYLES_DEFAULT) if mask & CP.grid_bit(g, st)]   # noqa: E731
    except Exception:                                   # noqa: BLE001 - co-op unreadable: no style steps
        pass
    leaf = lambda name, kind, cap: {"name": name, "tip": BRANCH_TIPS[kind], "caption": cap}   # noqa: E731
    # Simon (2026-12-15): each step's key (STEP_KEYS) and co-op's own words for it, for the map to change
    keyed = lambda node, key: dict(node, key=key, words=coop_step_words(key, team), secs=COOP_STEP_SECS)   # noqa: E731
    # a style step only where the player has more than one style to pick (co-op's characters on the card)
    step = lambda g, cap: ([keyed(leaf(s, "style", cap), "style/%s/%s" % ("CHALLENGE" if g == "challenge" else cap, s))   # noqa: E731
                            for s in styles(g)] if chooser and len(styles(g)) > 1 else [])
    out = {}
    if step("standard", "STANDARD"):
        out["STANDARD"] = step("standard", "STANDARD")
    ch = []
    idx = game_challenge_indexes(project)
    for i, name in enumerate(game_challenges(project)):
        node = dict(leaf(name, "challenge", "CHALLENGE"), key="chal/%d" % i)   # its own words (no co-op words)
        if i < len(idx):
            node["index"] = idx[i]
        if step("challenge", "CHALLENGE"):
            node["items"] = step("challenge", name)
        ch.append(node)
    if ch:
        out["CHALLENGE"] = ch
    for e in entries if entries is not None else coop_entries(project, opts):
        if e["hidden"] or not chooser:
            continue
        if e["key"] == "coop" and step("coop", "CO-OP"):
            out[e["name"]] = step("coop", "CO-OP")
        elif e["key"] == "teams" and styles("teams"):
            shapes = []
            shape_word = {"2v2": "2 VS 2", "2v1": "2 VS 1", "3v1": "3 VS 1"}
            for w in [shape_word[x] for x in (clean_options(opts)["shape_order"] or ORDER_SHAPES)]:
                node = keyed(leaf("TEAMS " + w, "shape", "TEAMS"), "shape/" + w)
                if step("teams", "TEAMS"):
                    node["items"] = step("teams", w)
                shapes.append(node)
            out[e["name"]] = shapes
    return out


def styles_off(project):
    """Simon (2026-12-15): co-op's styles switched off in its grid (Play options > Co-op & Teams), as ``[group, style]``,
    for the map's Not used list - only with co-op's characters on the card (no style step without them), never a style
    co-op always offers (CP.GRID_ALWAYS)."""
    try:
        from . import coop_play as CP
        if not project or not CP.load(project) or not CP.load_characters(project):
            return []
        mask = CP.load_grid(project)
        return [[g, st] for g in CP.GRID_GROUPS for st in CP.STYLES_DEFAULT
                if not mask & CP.grid_bit(g, st) and (g, st) not in CP.GRID_ALWAYS]
    except Exception:                                   # noqa: BLE001 - co-op unreadable: none
        return []


def _captioned(folders):
    """Co-op's folders lettered as co-op's own entries are: CO-OP or TEAMS big over the name."""
    for f in folders:
        f["caption"] = "CO-OP" if f["name"] == "CO-OP PLAY" else "TEAMS"
    return folders


SPIKE2_SCREEN = {
    "source": "pad",
    "title": "CHOOSE YOUR MODE OF PLAY",
    "own": ["STANDARD", "COMPETITION", "CHALLENGE"],
    # the line under each of the game's own entries (Godzilla 1.16, emulator)
    "own_sub": {"STANDARD": "NORMAL PLAY", "COMPETITION": "ALL RANDOMNESS REMOVED"},
    "group": "PRACTICE",
    "change": "USE FLIPPERS TO CHANGE",
    "open": "ACTION TO OPEN",
    "pick": "START TO SELECT",
    "hold": "NOT SET UP YET",
    "goback": "ACTION TO GO BACK",                      # Simon (2026-12-14): a BACK step
    # Simon (2026-12-13): the List (pad_mode_runtime.c flist_show / flist_help)
    "rows": LIST_ROWS,
    "back": "BACK",
    "help": {"entry": "FLIPPERS: UP / DOWN   START: PLAY   HOLD BOTH FLIPPERS: BACK",
             "folder": "FLIPPERS: UP / DOWN   ACTION: OPEN   START: PLAY   HOLD BOTH FLIPPERS: BACK",
             "hold": "FLIPPERS: UP / DOWN   NOT SET UP YET   HOLD BOTH FLIPPERS: BACK",
             "back": "FLIPPERS: UP / DOWN   ACTION: BACK   HOLD BOTH FLIPPERS: BACK"},
}


def own_words_now(project):
    """``{entry: its big line's words on the card}`` for the game's own entries the Text tab renamed ({} none)."""
    try:
        from ...core import text_manifest
        rows = text_manifest.load(project) or []
    except Exception:                                   # noqa: BLE001 - no text list: the game's words
        return {}
    out = {}
    for e in OWN_ENTRIES:
        rep = next((r.get("replacement") for r in rows if r.get("original") == e and r.get("replacement")), "")
        if rep:
            out[e] = " ".join(str(rep).split()).upper()
    return out


def list_help(opts=None):
    """The List's button help for each kind of row, as pad_mode_runtime.c flist_help writes it for *opts*' hold."""
    o = clean_options(opts)
    hold = {"both": "   HOLD BOTH FLIPPERS: BACK", "left": "   HOLD LEFT FLIPPER: BACK",
            "right": "   HOLD RIGHT FLIPPER: BACK", "none": ""}[o["hold"]]
    pad = {k: w for k, w, _n in WORDS}
    return {kind: o["words"].get("help_" + kind) or pad["help_" + kind] + hold
            for kind in ("entry", "folder", "hold", "back")}


def screen(project=None, opts=None):
    """The start menu the page draws for *project*'s game (:data:`SPIKE2_SCREEN` until PAD reads a machine's own), its
    List's help and colours as *opts* set them."""
    o = clean_options(opts)
    pad = {k: w for k, w, _n in WORDS}
    word = lambda k: o["words"].get(k) or pad[k]              # noqa: E731
    # Simon (2026-12-14: "shouldn't coop mode be showing in the chart?"): with co-op on the card, its entries are on
    # the start menu after the game's own (pad_mode_runtime.c's chooser; which team entries show is the co-op grid's)
    entries = coop_entries(project, o)
    coop = [e["name"] for e in entries if not e["hidden"]]
    # Simon (2026-12-15): co-op's games for the map's co-op entries, and co-op as it is today to copy onto the map
    more = dict(coop_today=coop_today(project) if entries else [], coop_own=o["coop_own"], hint_room=HINT_ROOM,
                coop_games=[[g, label] for g, _n, label in COOP_GAMES],
                coop_styles=[[st, label] for st, _n, label in COOP_STYLES])
    if o["coop_own"] == "off":                       # hidden from the start menu: not drawn on it
        coop = []
    more.update(own_game=own_shown(o), own_hidden=list(o["own_hide"]))   # Simon (2026-12-15): the game's own entries
    more["own_branches"] = own_branches(project, o, entries)       # what they open, drawn on the map
    # Simon (2026-12-16): STANDARD and CHALLENGE as folders of the map's own, ready for the map to put in, and the game's
    # own games beside co-op's for an entry to play
    more["own_folders"] = own_folders(project, o) if project else {}
    more["ours_pos"] = o["ours_pos"]
    more["own_all"] = list(dict.fromkeys(list(o["own_order"]) + list(OWN_ENTRIES)))   # the game's order, hidden ones too
    more["coop_games"] = more["coop_games"] + [["own", "Standard (the game's own)"]] + [
        ["chal%d" % n, name.title()] for n, name in enumerate(game_challenges(project) if project else [])]
    more["chal_hide"] = list(o["chal_hide"])
    more["chal_names"] = dict(zip([str(i) for i in game_challenge_indexes(project)], game_challenges(project)))
    more["styles_off"] = styles_off(project)
    return dict(SPIKE2_SCREEN, own=own_shown(o) + coop, coop=coop, coop_entries=entries, **more, help=list_help(o), rows=o["rows"], width=o["width"],
                group=word("group"), back=word("back"),
                hints={"open": word("hint_open"), "back": word("hint_back"), "hold": word("hint_hold"),
                       "play": word("hint_play")},
                pad_words={k: w for k, w, _n in WORDS}, folder_keys=list(FOLDER_WORD_KEYS),
                swaps=list(SWAPS), swap_default=SWAP_DEFAULT, phrase_gap_ms=PHRASE_GAP_MS, phrases_max=PHRASES_MAX,
                words=dict(o["words"]), word_list=[[k, w, n] for k, w, n in WORDS],
                text=o["text"],
                colors={k: o["colors"].get(k, d) for k, d, _w in COLORS})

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


def problems(tree, opts=None):
    """``{path: why}`` for the nodes the Write would leave off (too deep, a placeholder outside a folder)."""
    out = {}
    lead = len(ROOT_NAME) + 1 if card_tree([], opts) else 0       # List with one PRACTICE folder: its name counts
    for path, node in _walk(tree):
        full = _path(path, node)
        if lead and len(full) + lead > PATH_MAX:
            out[full] = ("Too deep for the machine: with all folders in one step the folder names come to more than %d "
                         "characters." % PATH_MAX)
            continue
        if len(full) > PATH_MAX:
            out[full] = "Too deep for the machine: the folder names come to more than %d characters." % PATH_MAX
        elif node["kind"] in ("hold", "coop") and not path:
            out[full] = "Not in a folder, so it is left off. Put it in a folder."
    return out
