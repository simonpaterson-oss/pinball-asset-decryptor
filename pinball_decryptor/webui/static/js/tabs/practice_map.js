// Practice menu map (Simon, 2026-12-13): "leverage the service menu work we did where we have the flow chart and all of
// it's functionality and instead of the service menu screen a mockup of the game screen - note that we would need to
// cater for different machines with this - spike 2". The PRACTICE folders of plugins/stern/practice_menu.py drawn as a
// map (folders, placeholders, and the two folders PAD fills: Flipper Techniques' lengths and the game's modes), edited
// by dragging, renaming and adding, with Undo / Redo; beside it the start menu as the machine shows it, stepped with
// the flipper, Action and Start buttons as the runtime steps it (pad_mode_runtime.c challenge_frame_edge). The screen's
// words come from the server (practice_menu.screen): PAD's picture of a Spike 2 start menu until PAD reads a machine's.
// Simon (2026-12-13): the menu's style - Step through (one entry at a time on the game's own screen) or List (an open
// folder drawn as a scrolling list with a BACK row; both flipper buttons held 1 second go back a level) - and the List's
// settings; Start always starts a game ("Start always starts a normal game").
import { html, useState, useEffect, useRef, Button, Card, Icon, Seg, Modal, call, cx } from "../core/ui.js";
import { PAGE_COLOURS, FolderIcon, MapName, jumpTo, nameWidth, useFit } from "./svcmenu.js";
import { goTo } from "../core/goto.js";

// Simon (2026-12-17: "add a small shortcut to each layout item applicable to get to the service menu tab and flash the
// border on the item"): the service menu setting an operator switches a box with - [key, its name] - and the button
// Simon (2026-12-18: "no reason why they shouldn't have the same shortcuts as their parent"; "What if more stuff is
// added later?"): which rows those are comes from the server (menu_settings.START_MENU, screen "svc_rows" by tag), so a
// new row needs no change here. A folder links to every row its contents do, a box PAD fills to its folder's.
const PRACTICE_KINDS = { hold: 1, flipper: 1, modes: 1, mode: 1, time: 1 };
function tagsOf(n, m, depth = 0) {
  if (!n) return [];
  if (n === "root") return ["menu"];
  if (PRACTICE_KINDS[n.kind]) return ["practice"];
  if (n.kind === "coop") {
    const g = String(n.game || "");
    return [g === "own" ? "standard" : g === "comp" ? "competition" : g.startsWith("chal") ? "challenge" : "coop"];
  }
  if (depth > 8) return [];
  return [...new Set(kidsOf(n, m).flatMap((k) => tagsOf(k, m, depth + 1)))];
}
const linksOf = (n, m) => {
  const rows = ((m && m.screen) || {}).svc_rows || {}, seen = {}, out = [];
  for (const t of tagsOf(n, m)) for (const [k, name] of rows[t] || []) if (!seen[k]) { seen[k] = 1; out.push([k, name]); }
  return out;
};
function SvcLink({ links }) {
  if (!links || !links.length) return null;
  const names = links.map((l) => l[1]);
  return html`<button type="button" class="mm-goto" title=${`Service menu settings that change this:\n${names.join("\n")}\nClick to show them on the Service menu tab.`}
    onClick=${(e) => { e.stopPropagation(); goTo({ tab: "svcmenu", sel: links.map((l) => ".sm-key-" + l[0]).join(", "), ms: 5000 }); }}
    onMouseDown=${(e) => e.stopPropagation()}><${Icon} name="external" /></button>`;
}

const COLOURS = ["#e0a030", "#4aa3df", "#5cc08a", "#d46aa4", "#a688e6", "#e2775c", "#3fb8b0", "#c9c04a"];
const COL = 44, ROW = 38, NODE_W = 270, NODE_H = 30, ROOT_W = 220;   // a level is indented COL under its folder
const FILLED = { flipper: true, modes: true };
const OPENS = { folder: true, flipper: true, modes: true };   // Action opens these
const KIND_TIP = {
  folder: "A folder. Action opens it on the machine.",
  hold: "An entry. Pick what it plays on its box. Until then, Start on it begins a normal game.",
  flipper: "PAD fills this folder with the flipper practice lengths. You can move or rename it.",
  modes: "PAD fills this folder with the game's own modes. You can move or rename it.",
  coop: "An entry that plays a game. Start on it plays the game and style picked on its box.",
};

const nameOf = (t, max) => String(t || "").replace(/[/|]/g, " ").split(/\s+/).filter(Boolean).join(" ").toUpperCase().slice(0, max);
const copy = (t) => JSON.parse(JSON.stringify(t || []));

// the entries PAD puts in a filled folder (what the machine lists in it)
// Simon (2026-12-14): each with the owner's name for it (a game mode's) and its help line, kept on the folder by the
// entry's own name (practice_menu.clean)
const kidsMade = new WeakMap();
function filledKids(node, m) {
  if (!FILLED[node.kind]) return null;
  const was = kidsMade.get(node);
  if (was && was.modes === m.modes && was.minutes === m.minutes && was.flipper === m.flipper) return was.kids;
  const kids = madeKids(node, m);
  kidsMade.set(node, { modes: m.modes, minutes: m.minutes, flipper: m.flipper, kids });
  return kids;
}
// Simon (2026-12-14: "the user yes needs to be able to edit these timers"): a length as the machine names it
const minutesWords = (n) => `${n} MINUTE${n === 1 ? "" : "S"}`;
function madeKids(node, m) {
  const dress = (orig, kind) => ({ name: (node.names || {})[orig] || orig, orig, kind, help: (node.helps || {})[orig] || "", of: node,
    phrases: (node.entry_phrases || {})[orig] || [], phrase_secs: (node.entry_phrase_secs || {})[orig] || [],
    times: kind === "mode" ? ((node.times || {})[orig] || []) : [] });
  const off = new Set(node.off || []);                 // Simon (2026-12-14): the ones moved to Not used are off the card
  const ft = (node.times || []).length ? node.times.map(minutesWords) : (m.minutes || []);   // the owner's lengths, else PAD's
  if (node.kind === "flipper") return m.flipper ? ft.filter((n) => !off.has(n)).map((n) => dress(n, "time")) : [];
  if (node.kind === "modes") return (m.modes || []).filter((n) => !off.has(n)).map((n) => dress(n, "mode"));
  return null;
}
// Simon (2026-12-15): the start menu's fixed entries (the game's own and co-op's), each with what it opens on the
// machine (practice_menu.own_branches): read-only nodes, drawn greyed on the map and stepped into on the screen. One set
// of objects per screen reading, so the map and the screen point at the same ones
const ownMade = new WeakMap();
function ownEntries(scr) {
  const was = ownMade.get(scr);
  if (was) return was;
  const br = scr.own_branches || {};
  const ro = (n) => { const items = (n.items || []).map(ro); return { ...n, items, kind: items.length ? "rofolder" : "roentry", ro: true, style: "step" }; };
  const out = (scr.own || []).map((name) => ({ name, kind: "own", items: (br[name] || []).map(ro), style: "step" }));
  ownMade.set(scr, out);
  return out;
}
// Simon (2026-12-15): the game's own entries (STANDARD, COMPETITION, CHALLENGE - not co-op's) as boxes with help and
// phrases, by name: { name: { ownKey, name (as the screen shows it), help, phrases, phrase_secs } }
// (the same objects until the server sends new ones, so an open editor keeps what is being typed)
// Simon (2026-12-15, stage C: "We don't have any sign of the alternative text which already exists"): co-op's own entries
// (coopKey) and its steps - each style, TEAMS' team games (stepKey, practice_menu.STEP_KEYS) - too, each with co-op's own
// words (`defaults`, shown until the owner changes them) and the owner's (options' step_text; an entry's help is its
// coop_hints). `edit` is what the phrase editor starts from
const COOP_KIND = { coop: 1, teams: 9, "2v2": 4, "2v1": 3, "3v1": 5 };
let itemsWas = null;
function itemsOf(m, shown) {
  if (itemsWas && itemsWas.o === m.options && itemsWas.s === m.screen && itemsWas.g === m.game_text) return itemsWas.out;
  const o = m.options || {}, scr = m.screen || {};
  const t = o.own_text || {}, st = o.step_text || {}, hints = o.coop_hints || {};
  const own = {}, step = {};
  const withEdit = (x) => {
    x.owned = !!(x.phrases || x.ownerName);
    x.edit = x.owned || !x.defaults ? x : { ...x, phrases: x.defaults.slice(1), phrase_secs: [] };
    return x;
  };
  // Simon (2026-12-15: "These aren't done"): every box shows the help line the machine shows for it today - the game's
  // own hint, or co-op's where its style step is on that entry (`defHelp`, by `defBy`) - until the owner writes one
  const GAME_HINT_LINE = shown("USE FLIPPERS TO CHANGE / START TO SELECT");
  const chooserOn = new Set(ownEntries(scr).filter((o) => o.items.some((k) => k.key && k.key.startsWith("style/"))).map((o) => o.name));
  const helpDef = (x, def, by) => { x.defHelp = def; x.defBy = by; x.helpEdit = x.help ? x : { ...x, help: def }; return x; };
  for (const name of scr.own_game || []) {
    own[name] = helpDef({ ownKey: name, name: shown(name), kind: "own", ...(t[name] || {}) },
      chooserOn.has(name) ? "USE FLIPPERS TO CHANGE / ACTION TO CHOOSE" : GAME_HINT_LINE, chooserOn.has(name) ? "co-op" : "game");
  }
  for (const e of scr.coop_entries || []) {
    if (e.hidden) continue;
    const s = st["coop/" + COOP_KIND[e.key]] || {};
    own[e.name] = helpDef(withEdit({ coopKey: e.key, name: e.name, kind: "own", help: hints[e.key] || "", phrases: s.phrases,
      phrase_secs: s.phrase_secs, defaults: [e.name, "ACTION TO CHOOSE"] }), "USE FLIPPERS TO CHANGE / ACTION TO CHOOSE", "co-op");
  }
  (function walk(list) {
    for (const n of list) {
      if (n.key) {
        const s = st[n.key] || {};
        const chal = n.key.startsWith("chal/");
        step[n.key] = helpDef(withEdit({ stepKey: n.key, name: s.name || (n.words ? n.words[0] : n.name), ownerName: s.name, kind: "step", help: s.help || "",
          phrases: s.phrases, phrase_secs: s.phrase_secs, defaults: n.words, caption: n.caption }),
          chal ? GAME_HINT_LINE : "USE FLIPPERS TO CHANGE / ACTION TO SELECT", chal ? "game" : "co-op");
      }
      walk(n.items || []);
    }
  })(ownEntries(scr).flatMap((x) => x.items));
  const out = { own, step };
  itemsWas = { o: m.options, s: m.screen, g: m.game_text, out };
  return out;
}
// a box's name line as the machine cycles it: [words, seconds] each (co-op's own words 1.5 s each until changed)
function cycleOf(x) {
  if (!x) return null;
  if (x.phrases || x.ownerName) return [x.name, ...(x.phrases || [])].map((p, j) => [p, (x.phrase_secs || [])[j] || 2]);
  if (x.defaults) return x.defaults.map((p, j) => [j ? p : x.name, 1.5]);
  return null;
}
// an entry of the start menu's own (or a branch of one) that opens something on the machine
const roOpens = (n) => !!n && (n.kind === "own" || n.ro) && (n.items || []).length > 0;

// the machine lists only what has something to start or show in it
function listed(node, m) {
  if (node.kind === "hold" || node.kind === "coop" || node.ro) return true;
  const kids = filledKids(node, m);
  if (kids) return kids.length > 0;
  return (node.items || []).some((n) => listed(n, m));
}
// an entry with several lengths opens, on the machine, as a folder of them (pad_mode_runtime.c tim_lengths)
const timedFolder = (n) => !!n && (n.kind === "hold" || n.kind === "mode") && (n.times || []).length > 1;
const opensAt = (n) => !!n && (OPENS[n.kind] || timedFolder(n) || roOpens(n));
function kidsOf(node, m) {
  if (timedFolder(node)) return node.times.map((t) => ({ name: minutesWords(t), kind: "time", len: true }));
  const k = filledKids(node, m);
  return k || (node.items || []);
}

function find(tree, target, parent = null) {
  for (let i = 0; i < tree.length; i++) {
    if (tree[i] === target) return { list: tree, i, parent };
    if (tree[i].items) { const f = find(tree[i].items, target, tree[i]); if (f) return f; }
  }
  return null;
}
const within = (node, target) => node === target || (node.items || []).some((n) => within(n, target));
function atPath(tree, path) {
  let list = tree, node = null;
  for (const i of path) { node = list[i]; if (!node) return null; list = node.items || []; }
  return node;
}
function pathOf(tree, target, base = []) {
  for (let i = 0; i < tree.length; i++) {
    if (tree[i] === target) return [...base, i];
    if (tree[i].items) { const p = pathOf(tree[i].items, target, [...base, i]); if (p) return p; }
  }
  return null;
}
const fullName = (tree, path) => path.map((_, j) => atPath(tree, path.slice(0, j + 1)).name).join("/");

// ------------------------------------------------------------------ the start menu as the machine shows it
// nav: { folders: [the open folders, outermost first], i: the picked row, free: BACK at the top of PRACTICE handed the
// flippers to the start menu's own entries }. Simon (2026-12-14): every level goes round at either end, holding both
// flipper buttons goes back a level (at the top: to the start menu's own entries), Step through with BACK and the List
// also end every level with BACK
// the words the preview sends PAD to draw the game's own screen with (start_screen.py), and the edit in place
// Simon (2026-12-14): "The preview doesn't really look like it does on the table" and "We can't edit names etc.. like we
// can in the service menu" - the screen is the game's own start menu drawn by PAD (its fonts, its city behind, the
// countdown in its corners), and the entry's name and help line are changed by clicking them on it
function useShot(words) {
  const [url, setUrl] = useState(null);
  const key = JSON.stringify(words);
  useEffect(() => {
    let live = true;
    call("attractmenu.screen_picture", words).then((u) => { if (live && u !== undefined) setUrl(u || null); }, () => {});
    return () => { live = false; };
  }, [key]);
  return url;
}

function EditBox({ text, max, rows = 1, onSave, onClose, cls }) {
  const [v, setV] = useState(text || "");
  const done = () => { onClose(); if ((v || "") !== (text || "")) onSave(v); };
  const props = {
    class: cx("sm-input pm-edit-in", cls), value: v, maxLength: max, rows,
    ref: (el) => { if (el && !el.dataset.f) { el.dataset.f = "1"; setTimeout(() => { el.focus(); el.select(); }, 0); } },
    onInput: (e) => setV(e.target.value), onBlur: done,
    onKeyDown: (e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); e.target.blur(); } if (e.key === "Escape") { setV(text || ""); onClose(); } e.stopPropagation(); },
    onClick: (e) => e.stopPropagation(),
  };
  return html`<span class="pm-edit-wrap">${rows > 1 ? html`<textarea ...${props}></textarea>` : html`<input type="text" ...${props} />`}
    <span class="sm-count">${(v || "").length}/${max}</span></span>`;
}

function StartScreen({ m, tree, nav, setNav, onShow, edits }) {
  const scr = m.screen || {};
  const opts = m.options || { style: "step", top: "steps" };
  // Simon (2026-12-17: "create this lot from scratch and replace the Stern system"): PAD draws the whole start menu -
  // its top level is a level like any folder (its own style, else the menu's), and BACK there closes the menu
  const tk = !!scr.takeover;
  const asList = opts.style === "list";
  const backs = (tk ? opts.top_style || opts.style : opts.style) !== "step";
  const own = ownEntries(scr);
  const [said, setSaid] = useState("");
  const [editing, setEditing] = useState(null);      // "name" | "help"
  // List with one PRACTICE entry: the folders sit in a folder of their own
  const root = useRef(null);
  if (!root.current || root.current.items !== tree) root.current = { name: m.root || "PRACTICE MENU", kind: "folder", items: tree, root: true };
  const topTree = !tk && asList && opts.top === "one" ? [root.current] : tree;
  const backRow = { name: scr.back || "BACK", kind: "back" };
  // Simon (2026-12-14): a folder's own style, else the menu's (pad_mode_runtime.c fstyle_here)
  const styleAt = (folders) => (folders.length ? folders[folders.length - 1].style : tk ? opts.top_style : "") || opts.style;
  const levelOf = (folders) => {
    if (!folders.length) return [...own, ...topTree.filter((n) => listed(n, m)), ...(backs ? [backRow] : [])];
    const f = folders[folders.length - 1];
    const kids = kidsOf(f, m).filter((n) => !n.kind || n.kind === "time" || n.kind === "mode" || listed(n, m));
    return styleAt(folders) !== "step" ? [...kids, backRow] : kids;   // Step through with BACK and the List: BACK last
  };
  const inList = (nav.folders.length > 0 || tk) && styleAt(nav.folders) === "list";
  const list = levelOf(nav.folders);
  const i = Math.min(nav.i, Math.max(0, list.length - 1));
  const cur = list[i];
  const folder = nav.folders.length ? nav.folders[nav.folders.length - 1] : null;
  const curKey = `${nav.folders.map((f) => f.name).join("/")}|${i}|${cur ? cur.kind + ":" + cur.name : ""}`;   // the step, by name
  useEffect(() => { setEditing(null); }, [curKey]);
  const up = () => {                                    // one level up, the folder just left picked
    const outer = nav.folders.slice(0, -1);
    return setNav({ folders: outer, i: Math.max(0, levelOf(outer).indexOf(nav.folders[nav.folders.length - 1])) });
  };
  const back = () => {                                  // BACK: up a level; at the top, the start menu's own entries
    if (nav.folders.length) return up();
    if (cur && cur.kind === "own") return null;
    if (tk) { setSaid("The start menu closes and the game goes back to attract."); return null; }
    setSaid("The flipper buttons move between the start menu's entries again.");
    return setNav({ folders: [], i, free: true });
  };
  const step = (d) => {
    setSaid("");
    if (nav.folders.length) return setNav({ folders: nav.folders, i: (i + d + list.length) % list.length });   // round
    const ours = list.length - own.length;              // PRACTICE's steps, after the game's own entries
    if (cur && cur.kind !== "own" && !nav.free) {        // on PRACTICE: its steps go round
      return setNav({ folders: [], i: own.length + ((i - own.length + d + ours) % ours) });
    }
    if (cur && cur.kind !== "own") return setNav({ folders: [], i: d > 0 ? 0 : own.length - 1 });   // handed back
    const j = i + d;                                    // the game's own entries, PRACTICE last, round
    if (j >= 0 && j < own.length) return setNav({ folders: [], i: j });
    const real = ours - (backs ? 1 : 0);                // arriving: the first of PRACTICE, or its last from after it
    return setNav({ folders: [], i: d > 0 ? own.length : own.length + Math.max(0, real - 1) });
  };
  const opens = !!cur && opensAt(cur);
  const action = () => {
    setSaid("");
    if (cur && cur.kind === "back") return back();
    if (opens) setNav({ folders: [...nav.folders, cur], i: 0 });
    return null;
  };
  const bothHeld = () => { setSaid(""); back(); };
  const start = () => {
    if (!cur) return;
    setSaid(cur.ro ? `Starts ${cur.caption.toLowerCase()}: ${cur.name.toLowerCase()}. This part of the menu can't be changed here.`
      : cur.kind === "own" ? `Starts a ${cur.name.toLowerCase()} game.`
      : cur.kind === "time" ? `Starts flipper practice for ${cur.name.toLowerCase()}.`
      : cur.kind === "mode" ? `Starts a practice game of ${cur.name}.`
      : cur.kind === "coop" ? `Starts ${((scr.coop_games || []).find(([k]) => k === cur.game) || [0, "a co-op game"])[1]}, ${
        cur.coop_style && cur.coop_style !== "ask" ? `at ${cur.coop_style}` : "the style asked at ball 1"}.`
      : "Starts a normal game. Start always starts a game.");
  };
  useEffect(() => { if (onShow && cur && cur.kind !== "back" && !cur.root) onShow(cur, folder); }, [curKey]);
  const key = (e) => {
    if (e.target.closest && e.target.closest("input, textarea")) return;
    const k = { ArrowLeft: () => step(-1), ArrowRight: () => step(1), ArrowUp: action, Enter: start, ArrowDown: bothHeld }[e.key];
    if (k) { e.preventDefault(); k(); }
  };
  // Simon (2026-12-14: "this is all editable in the service menu preview"): every line of the screen. The game's own
  // lines are the Text tab's rows (attractmenu.set_game_text); PAD's words are the menu's options (`words`)
  const GAME_HINT = "USE FLIPPERS TO CHANGE / START TO SELECT";
  const canName = edits && edits.canName(cur), canHelp = edits && edits.canHelp(cur);
  const lim = m.limits || {};
  const gt = (line) => (m.game_text || {})[line];
  const said_ = (line) => (gt(line) ? gt(line).now : line);
  const hints = scr.hints || {};
  const subOf = (n) => (scr.own_sub || {})[n] || "";
  const title = said_(scr.title || "");
  // a co-op entry as the machine draws it (emulator, 2026-12-14): co-op's word big, the entry's name under it
  const coopE = cur && cur.kind === "own" ? (scr.coop_entries || []).find((e) => !e.hidden && e.name === cur.name) : null;
  // Simon (2026-12-15): one of the map's co-op games is lettered as co-op's own (pad_mode_runtime.c frame_coop_caption)
  const coopWord = cur && cur.kind === "coop" && !GAME_OWN(cur.game) ? (cur.game === "coop" ? "CO-OP" : cur.game === "standard" ? "" : "TEAMS") : "";
  // Simon (2026-12-15: "COOP was implemented before Practice"): a folder at the top of the menu may have a big word of
  // its own over its name (pad_mode_runtime.c fcaption), else the menu's word
  const topFolder = !!cur && !cur.of && !cur.root && (OPENS[cur.kind] || (tk && cur.kind !== "back")) && !nav.folders.length;
  // Simon (2026-12-17: one rule): a menu PAD draws whole - the large line is the item's name, the small line its help
  const top = !cur ? "" : tk ? (cur.kind === "back" ? scr.back || "BACK" : cur.name)
    : cur.ro ? cur.caption || "" : coopE ? (coopE.group === "coop" ? "CO-OP" : "TEAMS")
    : topFolder && cur.caption ? cur.caption : coopWord || (cur.kind === "own" ? said_(cur.name) : scr.group);
  const second0 = !cur ? "" : tk ? (cur.kind === "back" || !cur.help ? "" : hintCut(cur.help, scr.hint_room || 42)) : cur.ro ? ((((m.options || {}).step_text || {})[cur.key] || {}).name || cur.name) : coopE ? cur.name : cur.kind === "own" ? (subOf(cur.name) ? said_(subOf(cur.name)) : "") : cur.name;
  const hintKind = !cur ? "" : opens && cur.kind !== "own" ? "open" : cur.kind === "hold" && !(cur.times || []).length ? "hold" : cur.kind === "back" ? "back" : "game";
  // Simon (2026-12-15): the open folder's own helper text, else its parents', else the menu's (wordAt)
  const wf = nav.folders.filter((f) => f && !f.root && OPENS[f.kind]);
  const wordHere = (k) => wordAt(k, wf, m);
  const playOwn = hintKind === "game" && wordHere("hint_play")[1] !== "game";
  // Simon (2026-12-15): an entry's or folder's own help line on a Step screen's hint line; co-op's own entries' hints
  const room = scr.hint_room || 42;
  // Simon (2026-12-15): the game's own entries' help and phrases (the options' own_text; pad_mode_runtime.c own_text_frame)
  const ownT = cur && cur.kind === "own" && !coopE ? (((m.options || {}).own_text || {})[cur.name] || {}) : null;
  const ownHelp = inList || !cur || tk ? "" : ownT ? (ownT.help ? hintCut(ownT.help, room) : "")
    : !coopE && cur.kind !== "own" && cur.kind !== "back" && !cur.root && cur.help ? hintCut(cur.help, room) : "";
  const coopHints = (m.options || {}).coop_hints || {};
  const stepHelp = cur && cur.ro && cur.key ? ((((m.options || {}).step_text || {})[cur.key] || {}).help || "") : "";
  const hint = !cur ? "" : cur.ro ? (stepHelp || (opens ? hints.open || "" : said_(GAME_HINT))) : coopE ? (coopHints[coopE.key] || "USE FLIPPERS TO CHANGE / ACTION TO CHOOSE") : ownHelp ? ownHelp : hintKind === "game" ? (playOwn ? wordHere("hint_play")[0] : said_(GAME_HINT))
    : wordHere("hint_" + hintKind)[0] || hints[hintKind] || "";
  // Simon (2026-12-15: "The preview window will also need to reflect the cycling"; "The gap of "nothing" between
  // phrases ... say 0.5 secs. The only timer we need is one for each phrase"): the name line shows the name and each
  // phrase for its own time, blank for the gap between, from the name each time the step changes (pad_mode_runtime.c
  // phrase_now)
  // (an own entry's phrases take turns with its big line, as on the machine)
  // (co-op's own entries and steps: the owner's words, else co-op's own - practice_menu.coop_step_words)
  const its = itemsOf(m, said_);
  const coopIt = !inList && cur && (coopE ? its.own[cur.name] : cur.ro && cur.key ? its.step[cur.key] : null);
  const coopCyc = coopIt ? cycleOf(coopIt) : null;
  const phr = coopCyc ? coopCyc.map(([p]) => p) : ownT ? (!inList && (ownT.phrases || []).length ? [said_(cur.name), ...ownT.phrases] : [])
    : cur && !inList && cur.kind !== "own" && cur.kind !== "back" && !cur.root && !cur.ro ? [cur.name, ...(cur.phrases || [])] : [];
  const secs = coopCyc ? coopCyc.map(([, t]) => t)
    : phr.map((_p, k) => ((ownT ? ownT.phrase_secs : cur && cur.phrase_secs) || [])[k] || scr.swap_default || 2);
  const gapMs = scr.phrase_gap_ms || 500;
  const [pi, setPi] = useState(0);                     // even = phrase pi/2 on, odd = the gap after it
  useEffect(() => {
    setPi(0);
    if (phr.length < 2) return undefined;
    let k = 0, t;
    const next = () => { t = setTimeout(() => { k += 1; setPi(k); next(); }, k % 2 ? gapMs : secs[(k / 2) % phr.length] * 1000); };
    next();
    return () => clearTimeout(t);
  }, [curKey, phr.join("|"), secs.join(","), gapMs]);
  const count = String(m.countdown || 10);
  const cycled = phr.length > 1 ? (pi % 2 ? " " : phr[(pi / 2) % phr.length]) : null;
  const second = cycled !== null && !ownT && !tk ? cycled : second0;
  const topShown = cycled !== null && (ownT || tk) ? cycled : top;
  const shot = useShot(inList ? { dim: true, count, title } : { entry: topShown, sub: second, hint, count, title });
  useEffect(() => {                                     // the other phrases' pictures made ahead, so the swap is quick
    if (phr.length < 2 || inList) return;
    for (const p of phr) call("attractmenu.screen_picture", ownT || tk ? { entry: p, sub: second0, hint, count, title }
      : { entry: top, sub: p, hint, count, title }).then(() => {}, () => {});
  }, [phr.join("|"), top, hint, count, title, inList]);
  const words = (m.options || {}).words || {};
  const wordMost = Object.fromEntries((scr.word_list || []).map(([k, _w, n]) => [k, n]));
  const setWord = (k, v) => edits.setOpts({ words: { ...(edits.optsNow().words || {}), [k]: v } });
  const setGame = (line, v) => call("attractmenu.set_game_text", line, v);
  const gameZone = (line, shown) => (gt(line)
    ? { text: shown, max: gt(line).most, save: (v) => setGame(line, v),
        tip: "The game's own words. A change here shows everywhere the game uses them, and on the Text tab." }
    : { locked: "PAD can't find these words in this project's text." });
  const wordZone = (k, shown, what) => ({ text: shown, max: wordMost[k] || 40, save: (v) => setWord(k, v),
    tip: `${what}. Leave it empty for PAD's own words.` });
  // a hint line: the open folder's own words (its sub-folders take them too), at the top the menu's
  const fHere = wf.length ? wf[wf.length - 1] : null;
  const folderZone = (k, shown, what) => ({ text: wordHere(k)[1] === "game" ? "" : shown, max: wordMost[k] || 42,
    save: (v) => edits.words(fHere, k, v),
    tip: `${what}${fHere ? ", in this folder and the folders inside it" : ""}. Leave it empty to use ${fHere ? "the words of the folder it is in" : "PAD's own words"}.` });
  const nameZone = () => (canName ? { text: cur.name, max: cur.kind === "mode" ? 39 : lim.name || 32, save: (v) => edits.rename(cur, folder, v), tip: "Its name." }
    : { locked: cur && cur.kind === "time" ? "PAD names the practice lengths itself." : "" });
  // a read-only branch (practice_menu.own_branches): every line locked, its tooltip says where it is set
  // Simon (2026-12-15: "We still have a lot of greyed out stuff"): a step's or a challenge's name and help are changed
  // here too; its big word is the game's or co-op's own
  const roIt = cur && cur.ro && cur.key ? its.step[cur.key] : null;
  const zones = !shot || inList ? [] : cur && cur.ro ? [
    { id: "title", top: 17, h: 13, ...gameZone(scr.title || "", title) },
    { id: "big", top: 36, h: 13, locked: `${cur.caption || "Its"} big word is the game's own here: it can't be changed.` },
    { id: "sub", top: 49.5, h: 11.5, ...(roIt ? { text: roIt.name, max: lim.name || 32, tip: "Its name.", save: (v) => edits.rename(roIt, null, v) }
      : { locked: cur.tip || "" }) },
    { id: "hint", top: 65, h: 13, ...(roIt ? { text: roIt.help || "", max: room, tip: "Its help line, in small letters.", save: (v) => edits.help(roIt, null, v) }
      : { locked: cur.tip || "" }) },
  ] : [
    { id: "title", top: 17, h: 13, ...gameZone(scr.title || "", title) },
    { id: "big", top: 36, h: 13, ...(!cur ? {} : tk ? (cur.kind === "back" ? wordZone("back", top, "The BACK step's name") : nameZone())
      : coopE ? { locked: "Co-op's own word for its entries." } : cur.kind === "own" ? gameZone(cur.name, top)
      : topFolder ? { text: cur.caption || "", max: 16, save: (v) => edits.caption(cur, v),
        tip: tk ? "Its own big word on the start menu. Leave it empty to use the menu's word." : "This folder's own big word on the start menu. Leave it empty to use the top folder's word." }
      : wordZone("group", top, "The word over PAD's entries on the start menu")) },
    { id: "sub", top: 49.5, h: 11.5, ...(!cur ? {} : tk ? (canHelp ? { text: cur.help || "", max: lim.help || 90, save: (v) => edits.help(cur, folder, v),
        tip: `Its help line, in small letters under its name. This screen shows the first ${room} characters.` } : { locked: "" })
      : coopE ? { text: coopE.name, max: 24, tip: "Its name.",
        save: (v) => edits.setOpts({ coop_names: { ...(edits.optsNow().coop_names || {}), [coopE.key]: v } }) }
      : cur.kind === "own" ? (subOf(cur.name) ? gameZone(subOf(cur.name), second) : { locked: "" })
      : cur.kind === "back" ? wordZone("back", second, "The BACK step's name") : nameZone()) },
    { id: "hint", top: 65, h: 13, ...(!cur ? {} : coopE ? { text: coopHints[coopE.key] || "", max: room,
        tip: "Its help line, shown until a style is being picked. Leave it empty for co-op's own words.",
        save: (v) => edits.setOpts({ coop_hints: { ...(edits.optsNow().coop_hints || {}), [coopE.key]: v } }) }
      : ownHelp && canHelp ? { text: cur.help, max: lim.help || 90, save: (v) => edits.help(cur, folder, v),
        tip: `Its help line. This screen shows the first ${room} characters. Leave it empty for the usual hint.` } : hintKind === "game" && !playOwn ? gameZone(GAME_HINT, hint)
      : folderZone(hintKind === "game" ? "hint_play" : "hint_" + hintKind, hint, hintKind === "game" ? "The hint on an entry that plays"
        : hintKind === "open" ? "The hint on a folder" : hintKind === "hold" ? "The hint on an entry not set up yet" : "The hint on the BACK step")) },
    { id: "cl", top: 78, h: 9, left: 2, w: 12, locked: "The countdown: the game counts it down. Set its length in the Countdown box above." },
    { id: "cr", top: 78, h: 9, left: 86, w: 12, locked: "The countdown: the game counts it down. Set its length in the Countdown box above." },
    { id: "foot", top: 89, h: 11, locked: "The game's prices and credits, from the machine's own settings." },
  ];
  const [zoneEdit, setZoneEdit] = useState(null);
  useEffect(() => { setZoneEdit(null); }, [curKey, inList]);
  const zoneEls = zones.filter((z) => z.text !== undefined || z.locked !== undefined).map((z) => {
    const style = { top: z.top + "%", height: z.h + "%", left: (z.left != null ? z.left : 6) + "%", width: (z.w != null ? z.w : 88) + "%" };
    if (z.locked !== undefined) return html`<div key=${z.id} class="pm-zone sm-locked" style=${style} title=${z.locked || ""}></div>`;
    if (zoneEdit === z.id) return html`<div key=${z.id} class="pm-zone pm-zone-on" style=${style}>
      <${EditBox} text=${z.text} max=${z.max} onClose=${() => setZoneEdit(null)} onSave=${z.save} /></div>`;
    return html`<div key=${z.id} class="pm-zone sm-editable" style=${style} title=${`${z.tip}\nClick to change it (up to ${z.max} characters).`}
      onClick=${() => setZoneEdit(z.id)}><span class="sm-pencil">✎</span></div>`;
  });
  const nameEdit = () => html`<${EditBox} text=${cur.name} max=${cur.kind === "mode" ? 39 : lim.name || 32}
    onClose=${() => setEditing(null)} onSave=${(v) => edits.rename(cur, folder, v)} />`;
  const helpEdit = () => html`<${EditBox} text=${cur.help || ""} max=${lim.help || 90} rows=${2} cls="pm-help-edit-in"
    onClose=${() => setEditing(null)} onSave=${(v) => edits.help(cur, folder, v)} />`;
  const tipName = canName ? "Click to rename it" : cur && cur.kind === "time" ? "PAD names the practice lengths itself" : "";
  // the List as runtime draws it (pad_mode_runtime.c flist_show), over the game's dimmed screen
  let listView = null;
  if (inList) {
    const rows = Math.min(list.length, scr.rows || 10);
    let first = i - Math.floor(rows / 2);
    if (first > list.length - rows) first = list.length - rows;
    if (first < 0) first = 0;
    const heads = nav.folders.filter((f) => !f.root).map((f) => f.name);   // (at the top: the menu's word alone)
    const help = scr.help || {};
    const kindOf = (n) => (n.kind === "back" ? "back" : opensAt(n) ? "folder" : n.kind === "hold" && !(n.times || []).length ? "hold" : "entry");
    const entries = list.length - 1;
    // Simon (2026-12-18: "Leave the place holder in place in the preview for the back button since it appears there in
    // game anyway"): the box is there for the whole list, BACK's row too, so the panel keeps its height
    const anyHelp = true;          // (the machine draws the box on every list too, empty where a row has none)
    const scrolls = list.length > rows;
    const icon = (kd) => (kd === "folder" ? html`<${Icon} name="folder" />` : kd === "entry" ? html`<${Icon} name="play" />`
      : kd === "back" ? html`<${Icon} name="undo" />` : html`<span class="pm-l-ring"></span>`);
    const countOf = (n) => (opensAt(n) ? kidsOf(n, m).filter((x) => !x.kind || x.kind === "time" || x.kind === "mode" || listed(x, m)).length : 0);
    const cols = scr.colors || {};
    const vars = Object.keys(cols).map((k) => `--c-${k}:${cols[k]}`).join(";");
    listView = html`<div class=${cx("pm-list", shot && "pm-list-real")} style=${vars}><div class="pm-panel" style=${`width:${scr.width || 75}cqw;--t:${(scr.text || 100) / 100}`}>
      <div class="pm-l-head">${tk ? html`<span class="pm-l-path" title="The open folders. The first screen reads START MENU.">${heads.length ? heads.join(" / ") : "START MENU"}</span>`
        : zoneEdit === "lhead" ? html`<span class="pm-l-path">${html`<${EditBox} text=${scr.group || "PRACTICE"} max=${wordMost.group || 16}
          onClose=${() => setZoneEdit(null)} onSave=${(v) => setWord("group", v)} />`}</span>`
        : html`<span class="pm-l-path sm-editable" title=${"The list's heading starts with the top folder's word. Click to change that word."}
            onClick=${() => setZoneEdit("lhead")}>${[scr.group || "PRACTICE", ...heads].join(" / ")}<span class="sm-pencil">✎</span></span>`}
        <span class="pm-l-count">${i < entries ? `${i + 1} OF ${entries}` : ""}</span></div>
      <div class="pm-l-arrow">${scrolls && first > 0 ? html`<${Icon} name="up" />` : null}</div>
      <div class="pm-l-body">
        <div class="pm-l-rows">${list.slice(first, first + rows).map((n, k) => {
          const kd = kindOf(n);
          const c = kd === "folder" ? countOf(n) : 0;
          const on = first + k === i;
          return html`<div key=${k} class=${cx("pm-l-row", "pm-l-" + kd, on && "on")}
              onClick=${() => { setSaid(""); setNav({ folders: nav.folders, i: first + k }); }}>
            <span class="pm-l-ic">${icon(kd)}</span>
            ${on && n.kind === "back" ? (editing === "name" ? html`<${EditBox} text=${n.name} max=${wordMost.back || 16}
                onClose=${() => setEditing(null)} onSave=${(v) => setWord("back", v)} />`
              : html`<span class="pm-l-name sm-editable" title="The name of the row that goes back. Click to change it."
                  onClick=${(e) => { e.stopPropagation(); setEditing("name"); }}>${n.name}<span class="sm-pencil">✎</span></span>`)
            : on && editing === "name" ? nameEdit()
              : html`<span class=${cx("pm-l-name", on && canName && "sm-editable")} title=${on ? tipName : ""}
                  onClick=${(e) => { if (on && canName) { e.stopPropagation(); setEditing("name"); } }}>${n.name}${on && canName ? html`<span class="sm-pencil">✎</span>` : null}</span>`}
            ${c ? html`<span class="pm-l-n">${c}</span>` : null}</div>`;
        })}</div>
        ${scrolls ? html`<div class="pm-l-bar"><div style=${`height:${(100 * rows) / list.length}%;margin-top:${(100 * first) / list.length}%`}></div></div>` : null}
      </div>
      <div class="pm-l-arrow">${scrolls && first + rows < list.length ? html`<${Icon} name="down" />` : null}</div>
      ${anyHelp ? (editing === "help" ? html`<div class="pm-l-text">${helpEdit()}</div>`
        : html`<div class=${cx("pm-l-text", canHelp && "sm-editable")} title=${canHelp ? "Click to write its help line" : ""}
            onClick=${() => canHelp && setEditing("help")}>${(cur && cur.help) || (canHelp ? html`<span class="pm-l-none">Click to add a help line</span>` : "")}${canHelp ? html`<span class="sm-pencil">✎</span>` : null}</div>`) : null}
      ${zoneEdit === "lhelp" ? html`<div class="pm-l-help">${html`<${EditBox} text=${wordHere("help_" + kindOf(cur))[0] || help[kindOf(cur)] || ""} max=${wordMost["help_" + kindOf(cur)] || 60}
          onClose=${() => setZoneEdit(null)} onSave=${(v) => edits.words(fHere, "help_" + kindOf(cur), v)} />`}</div>`
        : html`<div class="pm-l-help sm-editable" title=${`The help for this kind of row${fHere ? ", in this folder and the folders inside it" : ""}. Click to change it. Leave it empty to use ${fHere ? "the words of the folder it is in" : "PAD's own words"}.`}
            onClick=${() => setZoneEdit("lhelp")}>${wordHere("help_" + kindOf(cur))[0] || help[kindOf(cur)] || ""}<span class="sm-pencil">✎</span></div>`}
    </div></div>`;
  }
  return html`<div class="pm-screen-wrap">
    <div class=${cx("pm-screen", shot && "pm-real")} tabindex="0" onKeyDown=${key} title="Click here to use the keyboard. Left and Right: the flipper buttons. Up: Action. Enter: Start. Down: hold the flippers.">
      ${shot ? html`<img class="pm-s-shot" src=${shot} alt="" draggable=${false} />` : null}
      ${zoneEls}
      <div class="pm-s-title">${shot ? "" : scr.title}</div>
      <div class="pm-s-group">${inList || shot ? "" : top}</div>
      ${shot ? null : !inList && editing === "name" ? html`<div class="pm-s-entry pm-s-editing">${nameEdit()}</div>`
        : html`<div class=${cx("pm-s-entry", !inList && canName && "sm-editable")} title=${!inList ? tipName : ""}
            onClick=${() => { if (!inList && canName) setEditing("name"); }}>${inList ? "" : second}${!inList && canName ? html`<span class="sm-pencil">✎</span>` : null}</div>`}
      <div class="pm-s-hint">${inList || shot ? "" : hint}</div>
      ${listView}
    </div>
    <div class="pm-pad">
      <${Button} size="sm" icon="left" onClick=${() => step(-1)} title=${inList ? "Left flipper: the row above." : "Left flipper: the one before."}>Left flipper<//>
      <${Button} size="sm" onClick=${action} disabled=${!opens && !(cur && cur.kind === "back")}
        title=${cur && cur.kind === "back" ? "Action: goes back a level." : opens ? "Action: opens it." : "Action opens folders only."}>Action<//>
      <${Button} size="sm" onClick=${start} title="Start: plays what is shown. On a folder, a back row or an entry not set up yet, it starts a normal game.">Start<//>
      <${Button} size="sm" iconRight="right" onClick=${() => step(1)} title=${inList ? "Right flipper: the row below." : "Right flipper: the next one."}>Right flipper<//>
    </div>
    ${opts.hold !== "none" ? html`<div class="pm-pad"><${Button} size="sm" onClick=${bothHeld} disabled=${!cur || cur.kind === "own"}
      title=${!cur || cur.kind === "own" ? "Works inside the top folder only." : nav.folders.length
        ? `Held for ${(opts.hold_ms || 1000) / 1000} s: back up a level.`
        : tk ? `Held for ${(opts.hold_ms || 1000) / 1000} s: the start menu closes.`
        : `Held for ${(opts.hold_ms || 1000) / 1000} s: the flipper buttons move along the start menu again.`}>${
        { both: "Hold both flippers", left: "Hold left flipper", right: "Hold right flipper" }[opts.hold || "both"]}<//></div>` : null}
    <div class="pm-said small">${said || " "}</div>
    <p class="hint">${shot ? "The game's own start menu, drawn by PAD from this project. Click any line to change it: the game's own lines change on the Text tab too."
      : "PAD's drawing of a Spike 2 start menu. The machine shows its own background behind these words."}</p>
  </div>`;
}

// the menu's style, the List's setting, and (Simon, 2026-12-14) the controls and the List's colours
export function StyleBar({ m }) {
  const opts = m.options || { style: "step", top: "steps", hold: "both", hold_ms: 1000, action: "play", colors: {} };
  const set = (k, v) => call("attractmenu.set_practice_options", { [k]: v });
  // the List's settings matter once any box on the map is a List
  const anyList = opts.top_style === "list" || (function has(list) { return (list || []).some((n) => n.style === "list" || has(n.items)); })(m.tree);
  const off = !anyList;
  const why = "Only for a folder shown as a List. Pick List on a folder's box on the map first.";
  const holdWords = { both: "Both flippers", left: "Left flipper", right: "Right flipper", none: "No hold" };
  const holdTips = {
    both: "Hold both flipper buttons to go back a level.",
    left: "Hold the left flipper button to go back a level. Its first step is undone.",
    right: "Hold the right flipper button to go back a level. Its first step is undone.",
    none: m.hold_none_why || "No hold: only the BACK step or row goes back.",
  };
  const cols = opts.colors || {};
  const setColour = (k, v) => set("colors", { ...cols, [k]: v });
  const defs = Object.fromEntries((m.colors || []).map(([k, d]) => [k, d]));
  const ownOf = (all) => Object.fromEntries(Object.entries(all).filter(([k, v]) => v !== defs[k]));   // as options keep them
  const same = (a, b) => Object.keys(defs).every((k) => (a[k] || defs[k]) === (b[k] || defs[k]));
  const schemeNow = ((m.schemes || []).find((x) => same(cols, x[2])) || [""])[0];
  return html`<div class="pm-style">
    ${/* Simon (2026-12-17: "Menu style is close to meaningless so remove those options"): each folder's style, and the
       start menu's own, is picked on its box on the map */""}

    <div class="pm-style-row pm-style-off" title="The game always uses the Start button, so it can't be changed."><span class="pm-style-k">Start button</span>
      <span class="small">Plays the entry. On a folder, BACK or an entry not set up yet, it starts a normal game.</span></div>
    <div class="pm-style-row"><span class="pm-style-k">Action on an entry</span>
      <${Seg} value=${opts.action} onChange=${(v) => set("action", v)} options=${[
        { value: "play", label: "Plays it", title: "Action plays the entry, as Start does." },
        { value: "none", label: "Does nothing", title: "Only Start plays an entry. Action opens folders and goes back on BACK." },
      ]} /></div>
    <div class="pm-style-row"><span class="pm-style-k">Go back by holding</span>
      <${Seg} value=${opts.hold} onChange=${(v) => set("hold", v)}
        options=${(m.holds || ["both", "left", "right", "none"]).map((h) => ({ value: h, label: holdWords[h],
          disabled: h === "none" && !!m.hold_none_why, title: holdTips[h] }))} />
      <select class="pm-sel" value=${String(opts.hold_ms)} disabled=${opts.hold === "none"}
        title="How long the flipper button or buttons are held to go back."
        onChange=${(e) => set("hold_ms", Number(e.currentTarget.value))}>
        ${(m.hold_ms || [500, 1000, 1500, 2000, 2500, 3000]).map((ms) => html`<option value=${String(ms)}>${ms / 1000} s</option>`)}
      </select></div>
    <div class=${cx("pm-style-row", off && "pm-style-off")} title=${off ? why : ""}><span class="pm-style-k">List size</span>
      <select class="pm-sel" value=${String(opts.width || 75)} disabled=${off} title=${off ? why : "How wide the list is, in percent of the screen's width."}
        onChange=${(e) => set("width", Number(e.currentTarget.value))}>
        ${(m.widths || [75]).map((w) => html`<option value=${String(w)}>${w}% wide</option>`)}
      </select>
      <select class="pm-sel" value=${String(opts.rows || 10)} disabled=${off}
        title=${off ? why : `How many rows show at once. A longer list scrolls. ${(m.rows_range || [3, 11])[1]} rows fill the screen's height.`}
        onChange=${(e) => set("rows", Number(e.currentTarget.value))}>
        ${Array.from({ length: ((m.rows_range || [3, 11])[1] - (m.rows_range || [3, 11])[0]) + 1 }, (_, k) => (m.rows_range || [3, 11])[0] + k)
          .map((r) => html`<option value=${String(r)}>${r} rows</option>`)}
      </select>
      <select class="pm-sel" value=${String(opts.text || 100)} disabled=${off}
        title=${off ? why : "How large the list's text is. Its rows grow with it, so a larger size fits fewer rows."}
        onChange=${(e) => set("text", Number(e.currentTarget.value))}>
        ${(m.texts || [100]).map((t) => html`<option value=${String(t)}>Text ${t}%</option>`)}
      </select></div>
    ${/* Simon (2026-12-18: "a pallete of colours for the whole menu"): a scheme sets every colour below */""}
    <div class=${cx("pm-style-row", off && "pm-style-off")} title=${off ? why : ""}><span class="pm-style-k">Color scheme</span>
      <select class="pm-sel" disabled=${off} value=${schemeNow}
        title=${off ? why : "Sets all the list's colors at once. You can still change any of them below."}
        onChange=${(e) => { const sc = (m.schemes || []).find((x) => x[0] === e.currentTarget.value); if (sc) set("colors", ownOf(sc[2])); }}>
        ${(m.schemes || []).map(([k, label]) => html`<option value=${k}>${label}</option>`)}
        ${schemeNow === "" ? html`<option value="">Your own colors</option>` : null}
      </select></div>
    <div class=${cx("pm-style-row", off && "pm-style-off")} title=${off ? why : ""}><span class="pm-style-k">List colors</span>
      <div class="pm-cols">${(m.colors || []).map(([k, d, words]) => html`<label key=${k} class="pm-col" title=${words}>
        <input type="color" disabled=${off} value=${cols[k] || d} onChange=${(e) => setColour(k, e.currentTarget.value)} />
        <span class="small">${words}</span></label>`)}
        <${Button} size="sm" disabled=${off || !Object.keys(cols).length} onClick=${() => set("colors", {})}
          title="Use PAD's own colors again.">Reset<//></div></div>
  </div>`;
}

// ------------------------------------------------------------------ the map
// Simon (2026-12-14): "we MUST be as consistent as possible across as many areas as possible" - the map is the Service
// menu tab's (svcmenu.js MenuMap): one "Arrange the menu" card with the same tools, the start menu on the left, its
// folders in columns each wired to its parent in the folder's colour, the entries on the right, and the Folders and
// Entries panels beside it; the machine screen below. The order down the map is the order on the machine.
const MAP = { rootW: 190, fX: 300, fW: 230, sW: 210, tW: 240, tileH: 30, row: 38, groupGap: 30, pageH: 36 };
const COL_GAP = 75;
const ROOT_COLOUR = "#f0f0f0";
const LOZ_H = 22;                                     // a help / alternative text lozenge under a map box
const RO_COLOUR = "#f0f0f0";                          // what the start menu's fixed entries open (as their entries' own lines)
const POOL_COLOUR = "#e05555";
const OFF_COLOUR = "#7a7f88";
const FOLDER_CHROME = 200, TILE_CHROME = 170;     // a folder box: icon, count, ×, and its style chip
const HOVER_IN_MS = 350, HOVER_OUT_MS = 250;
let hoverTimer = null;
const PAD_FOLDERS = [
  { kind: "modes", name: "GAME MODES", tip: "A folder PAD fills with the game's own modes." },
  { kind: "flipper", name: "FLIPPER TECHNIQUES", tip: "A folder PAD fills with the flipper practice lengths." },
];

// Simon (2026-12-14: "Every folder must be individually settable to have a list or a step system ... sometimes it is
// just better if you only have a couple of options to be able to navigate without going to a list"): a folder's own
// style, picked on its box; PRACTICE's chip is the menu's style, which every folder without one of its own follows
// Simon (2026-12-14): an entry's lengths - a clock chip on its box; click to type them, minutes with commas between
// Simon (2026-12-15: "expose "coop play" fully for editing"): a co-op entry's game and style, picked on its box
// Simon (2026-12-16: "Should this again be just a series of settings to add and then organise in a folder"): one kind
// of entry; what it plays is picked on its box - nothing yet, a co-op or team game, the game's own Standard or one of
// its challenges - and the style shows once it plays a game
// the game's own games (Standard, Competition, its challenges): an entry plays them with or without co-op on the card
const GAME_OWN = (k) => k === "own" || k === "comp" || /^chal\d+$/.test(k);
function PlaysPick({ n, scr, coopOn, onPlays, onStyle }) {
  const stop = (e) => e.stopPropagation();
  const games = scr.coop_games || [];
  const tip = coopOn ? "What Start plays on this entry.\nNothing yet: a normal game.\nA game takes its timer off."
    : "What Start plays on this entry. Co-op and team games need co-op on for this card: switch it on in Play options > Co-op & Teams.";
  return html`<span class="pm-coop-pick" onClick=${stop} onMouseDown=${stop}>
    <select class="mm-val" value=${n.kind === "coop" ? n.game || "coop" : ""} title=${tip}
      onChange=${(e) => onPlays(e.currentTarget.value)}>
      <option value="">Nothing yet</option>
      ${games.map(([k, label]) => html`<option key=${k} value=${k} disabled=${!coopOn && !GAME_OWN(k) && n.game !== k}>${label}</option>`)}
    </select>
    ${n.kind === "coop" && n.game !== "comp" ? html`<select class="mm-val" value=${n.coop_style || "ask"}
      title=${"The style it plays at.\nAsk at ball 1: co-op asks the player.\nIf the operator has switched that style off, the game uses one that is allowed."}
      onChange=${(e) => onStyle(e.currentTarget.value)}>
      ${(scr.coop_styles || []).map(([k, label]) => html`<option key=${k} value=${k}>${label}</option>`)}
    </select>` : null}</span>`;
}

// Simon (2026-12-15: "on the right dock a timer setting and allow that to be dragged onto a valid item as a choice and
// then let the user edit it"): a chip shows only on what has a timer; a Timer dropped from the dock opens it to edit
function TimeChip({ times, onSave, tip, open, onOpened, canClear, dragOff }) {
  const [on, setOn] = useState(!!open);
  useEffect(() => { if (open) { setOn(true); if (onOpened) onOpened(); } }, [open]);
  const shown = (times || []).join(", ");
  if (on) {
    return html`<span class="pm-time-edit" onClick=${(e) => e.stopPropagation()} onMouseDown=${(e) => e.stopPropagation()}>
      ⏱ <input type="text" class="pm-time-in" defaultValue=${shown} placeholder="10, 5, 1"
        ref=${(el) => { if (el && !el.dataset.f) { el.dataset.f = "1"; setTimeout(() => { el.focus(); el.select(); }, 0); } }}
        onKeyDown=${(e) => { if (e.key === "Enter") e.currentTarget.blur(); if (e.key === "Escape") { e.currentTarget.value = shown; e.currentTarget.blur(); } }}
        onBlur=${(e) => {
          setOn(false);
          const list = [...new Set(String(e.currentTarget.value).split(/[^0-9]+/).filter(Boolean).map(Number).filter((n) => n >= 1 && n <= 120))].slice(0, 12);
          if (list.join(",") !== (times || []).join(",")) onSave(list);
        }} /> min</span>`;
  }
  // Simon (2026-12-15: "We can't drag timers OFF a folder"): the chip itself is dragged off its box to take the timer off
  return html`<button type="button" class=${cx("pm-time-chip", shown && "on")} draggable=${!!dragOff}
      onDragStart=${(e) => { if (!dragOff) return; e.stopPropagation(); e.dataTransfer.setData("text/plain", "x"); dragOff.start(); }}
      onDragEnd=${(e) => { if (dragOff) { e.stopPropagation(); dragOff.end(); } }}
      title=${(tip || "") + (shown ? `\nLengths: ${shown} minutes. Click to change them. Drag it off the box to take the timer off.`
        : "\nNo timer. Click to give it lengths in minutes, for example 10, 5, 1.")}
      onClick=${(e) => { e.stopPropagation(); setOn(true); }} onMouseDown=${(e) => e.stopPropagation()}>⏱${shown ? " " + shown : ""}${canClear && shown
        ? html`<span class="pm-time-x" role="button" title="Take the timer off" onClick=${(e) => { e.stopPropagation(); onSave([]); }}>×</span>` : null}</button>`;
}

const STYLE_SHORT = { step: "Step", back: "Step+BACK", list: "List" };
// a Step box that ends with a BACK step (the dock's BACK item put it there): its tag, × takes the BACK step off
function BackTag({ on, onOff }) {
  if (!on) return null;
  return html`<span class="pm-chip pm-chip-back" title="This level ends with a BACK step: Action on it goes back a level.">↩ BACK<button
    type="button" class="mm-x" title="Take the BACK step off" onClick=${(e) => { e.stopPropagation(); onOff(); }}>×</button></span>`;
}
function StyleChip({ value, top, m, onPick, game }) {
  const menu = (m.options || {}).style || "step";
  const noStep = (m.options || {}).hold === "none";     // no hold and no BACK step: no way back
  // Simon (2026-12-17: "we don't need a step plus back because the user can just drag back on as an option"): Step or
  // List here; a BACK step is the dock's BACK item, shown as its own tag (BackTag)
  return html`<select class="mm-val pm-style-chip" value=${value === "back" ? "step" : value} onClick=${(e) => e.stopPropagation()} onMouseDown=${(e) => e.stopPropagation()}
      title=${top ? "How the first screen of the start menu shows its entries.\nStep: one at a time on the game's own screen.\nList: a list over the start menu, ending with a BACK row.\nDrag the BACK item onto it to end Step with a BACK step."
        : "How this folder opens on the machine.\nStep: one entry at a time on the game's own screen.\nList: a list over the start menu, ending with a BACK row.\nDrag the BACK item onto it to end Step with a BACK step."}
      onChange=${(e) => onPick(e.currentTarget.value)}>
    ${game ? html`<option value="game" title="As the game shows it: no folder of PAD's.">As the game has it</option>` : null}
    ${/* Simon (2026-12-17: "remove "menu" as a choice full stop"): each box has its own style */""}
    <option value="step" disabled=${noStep} title=${noStep ? "Step through needs a flipper hold to go back, and the hold is off." : ""}>Step</option>
    <option value="list">List</option>
  </select>`;
}

// the picked box's help line under the screen (the machine shows it under the List's rows; in the other styles it is
// kept for when the List is chosen), changed in place as on the Service menu tab's screen
// a help line as a Step screen's hint line shows it: cut at the last whole word that fits (pad_mode_runtime.c)
const hintCut = (t, room) => {
  if (t.length <= room || t[room] === " ") return t.slice(0, room).trimEnd();
  const c = t.slice(0, room), e = c.lastIndexOf(" ");
  return (e > 0 ? c.slice(0, e) : c).trimEnd();
};
// Simon (2026-12-15: "it is important that we can add helper text to any of the different styles we have where there
// currently is none"): Step screens show it too, on the hint line (pad_mode_runtime.c frame_help_now)
function HelpLine({ sel, max, room = 42, onSave, startOpen }) {
  const [on, setOn] = useState(!!startOpen);
  useEffect(() => setOn(!!startOpen), [sel]);
  return html`<div class="pm-helpline">
    <span class="small muted">Help line for <b>${sel.name}</b>. A List shows it in the box under the rows. A Step screen
      shows its first ${room} characters on the hint line, in place of the hint.</span>
    ${on ? html`<${EditBox} text=${sel.help || ""} max=${max} rows=${2} onClose=${() => setOn(false)} onSave=${onSave} />`
      : html`<div class="pm-helpline-text sm-editable" title="Click to change it" onClick=${() => setOn(true)}>
          ${sel.help || html`<span class="muted">No help line yet. Click to add one.</span>`}<span class="sm-pencil">✎</span></div>`}
    ${sel.help && sel.help.length > room ? html`<span class="small muted">On a Step screen: "${hintCut(sel.help, room)}"</span>` : null}
  </div>`;
}

// Simon (2026-12-15: "how would we implement a cycle on any menu - max three phrases"): the picked entry's or folder's
// name line and the phrases it swaps with on the machine (Step styles; a List row shows the name only)
// Simon (2026-12-15: "The only timer we need is one for each phrase which tells it how long to display for"): each
// phrase's own time, with - / +; the line goes blank for half a second between phrases
function PhraseBox({ sel, max, most, swaps, gap, onRename, onSave }) {
  const list = [sel.name, ...(sel.phrases || [])];
  const [vals, setVals] = useState(list);
  useEffect(() => setVals([sel.name, ...(sel.phrases || [])]), [sel, (sel.phrases || []).join("|")]);
  const lo = swaps[0], hi = swaps[swaps.length - 1];
  // (its own count of the seconds, so quick presses add up before the saved ones come back - review 2026-12-15)
  const secsSaved = [0, 1, 2].map((k) => (sel.phrase_secs || [])[k] || 2);
  const [secs, setSecsNow] = useState(secsSaved);
  const pending = useRef(null);                        // { want, at }: the count sent, not back yet
  useEffect(() => {
    const p = pending.current;
    if (p && p.want !== secsSaved.join(",") && Date.now() - p.at < 3000) return;   // an older save's reply
    pending.current = null;
    setSecsNow(secsSaved);
  }, [sel, secsSaved.join(",")]);
  const kept = () => [1, 2].slice(0, most).map((j) => nameOf(vals[j], max));
  const save = (k, v) => {
    const t = nameOf(v, max);
    if (k === 0) { if (t && t !== sel.name) onRename(t); return; }
    const all = kept(); all[k - 1] = t;
    const next = all.filter(Boolean);
    const nextSecs = [secs[0], ...all.map((p, j) => (p ? secs[j + 1] : null)).filter((x) => x != null)];
    if (next.join("|") !== (sel.phrases || []).join("|")) onSave(next, nextSecs);
  };
  const setSecs = (k, n) => {
    const now = [secs[0], ...(sel.phrases || []).map((_p, j) => secs[j + 1])];
    now[k] = Math.max(lo, Math.min(hi, n));
    const all = [...secs]; all[k] = now[k];
    setSecsNow(all);
    pending.current = { want: [0, 1, 2].map((j) => (j < now.length ? now[j] : 2)).join(","), at: Date.now() };
    onSave(sel.phrases || [], now);
  };
  const swapping = (sel.phrases || []).length > 0;
  return html`<div class="pm-phrases">
    <div class="small muted">Name line for <b>${sel.name}</b>: it shows each phrase in turn, for the time beside it,
      with ${gap / 1000} s of nothing between. Leave phrases 2 and 3 empty and the name stays still. A List row shows the name only.</div>
    ${[0, 1, 2].slice(0, most + 1).map((k) => html`<label key=${k} class="pm-phrase-row">
      <span class="small">Phrase ${k + 1}</span>
      <input type="text" class="sm-input" value=${vals[k] || ""} maxLength=${max} placeholder=${k ? "Optional" : ""}
        title=${k ? "Shown in turn with the name. Leave it empty to not use it." : "The name."}
        onInput=${(e) => { const v = [...vals]; v[k] = e.currentTarget.value; setVals(v); }}
        onBlur=${(e) => save(k, e.currentTarget.value)}
        onKeyDown=${(e) => { if (e.key === "Enter") e.currentTarget.blur(); e.stopPropagation(); }} />
      <span class="sm-count">${(vals[k] || "").length}/${max}</span>
      ${(() => {
        const on = swapping && (k === 0 || (sel.phrases || [])[k - 1]);
        const v = secs[k];
        return html`<span class="am-step" title=${on ? `How long this phrase stays on screen. ${lo} to ${hi} seconds.`
            : k === 0 ? "Add a 2nd phrase first. A name on its own stays on screen." : "Type this phrase first."}>
          <button type="button" disabled=${!on || v <= lo} onClick=${(e) => { e.preventDefault(); setSecs(k, v - 1); }} aria-label="Shorter">−</button>
          <span class="am-step-v">${on ? v + " s" : "–"}</span>
          <button type="button" disabled=${!on || v >= hi} onClick=${(e) => { e.preventDefault(); setSecs(k, v + 1); }} aria-label="Longer">+</button></span>`;
      })()}</label>`)}
  </div>`;
}

// Simon (2026-12-15: "We also need the helper text ... This also needs to be editable and per folder"): the open
// folder's hint lines (Step styles) or its List's bottom line, each its own or its parent's (the top: the menu's)
const WORD_ROWS = {
  step: [["hint_open", "A folder"], ["hint_play", "An entry that plays"], ["hint_hold", "An entry not set up yet"], ["hint_back", "The BACK step"]],
  list: [["help_folder", "A folder"], ["help_entry", "An entry that plays"], ["help_hold", "An entry not set up yet"], ["help_back", "The BACK row"]],
};
// the words key k has in the open folders (outermost first): [text, where from] - the innermost folder with its own,
// else the menu's own, else PAD's (none: the game's own line)
export function wordAt(k, folders, m) {
  for (let j = folders.length - 1; j >= 0; j--) {
    const f = folders[j];
    if (f && !f.root && (f.words || {})[k]) return [f.words[k], j === folders.length - 1 ? "own" : f.name];
  }
  const own = ((m.options || {}).words || {})[k];
  if (own) return [own, "menu"];
  const scr = m.screen || {};
  if (k.startsWith("help_")) return [(scr.help || {})[k.slice(5)] || "", "pad"];
  const pad = (scr.pad_words || {})[k] || "";
  return [pad, pad ? "pad" : "game"];
}
function FolderWords({ m, folders, style, group, onSave }) {
  const [ed, setEd] = useState(null);
  const real = folders.filter((f) => f && !f.root && OPENS[f.kind]);
  const here = real.length ? real[real.length - 1] : null;
  useEffect(() => setEd(null), [here]);
  const most = Object.fromEntries(((m.screen || {}).word_list || []).map(([k, _w, n]) => [k, n]));
  const gameHint = (m.game_text || {})["USE FLIPPERS TO CHANGE / START TO SELECT"];
  // at the top: every line (each folder takes them unless it has its own), else the lines of the folder's own style
  const rows = here ? WORD_ROWS[style === "list" ? "list" : "step"].filter(([k]) => k !== "hint_back" || style === "back")
    : [...WORD_ROWS.step.map(([k, w]) => [k, "Step: " + w[0].toLowerCase() + w.slice(1)]), ...WORD_ROWS.list.map(([k, w]) => [k, "List: " + w[0].toLowerCase() + w.slice(1)])];
  const fromWords = (from) => ({ own: here ? "This folder" : group, menu: group, pad: "PAD's own", game: "The game's own line" }[from] || from);
  return html`<div class="pm-fwords">
    <div class="pm-fwords-hd"><b>Helper text ${here ? html`for <span class="pm-fw-name">${here.name}</span>` : html`for ${group}`}</b>
      <span class="small muted">${here ? `Its sub-folders use these too, unless they have their own. Open another folder on the screen to set its own.`
        : `Every folder uses these unless it has its own. Open a folder on the screen to set its own.`}
        ${!here ? "" : style === "list" ? " In a List these are the bottom line." : " These are the bottom line of the start menu."}</span></div>
    <table class="pm-fw-table"><thead><tr><th>When the picked item is</th><th>Text the player sees</th><th>Comes from</th><th></th></tr></thead>
    <tbody>${rows.map(([k, what]) => {
      const [text, from] = wordAt(k, real, m);
      const shown = from === "game" ? (gameHint ? gameHint.now : "USE FLIPPERS TO CHANGE / START TO SELECT") : text;
      const mine = from === "own" || (!here && from === "menu");
      return html`<tr key=${k} class=${mine ? "own" : ""}>
        <td>${what}</td>
        <td class="pm-fw-text">${ed === k ? html`<${EditBox} text=${from === "game" ? "" : text} max=${most[k] || 60}
            onClose=${() => setEd(null)} onSave=${(v) => onSave(here, k, v)} />`
          : html`<span class=${from === "game" ? "muted" : ""}>${shown}</span>`}</td>
        <td><span class=${cx("pm-fw-from", mine && "own")}>${fromWords(from)}</span></td>
        <td class="pm-fw-btns"><${Button} size="sm" onClick=${() => setEd(k)}
            title=${from === "game" ? "Write your own words for this line. Leave it empty to use the game's own again." : "Change it. Leave it empty to use the words of the folder it is in."}>Edit<//>
          ${mine ? html`<${Button} size="sm" kind="ghost" onClick=${() => onSave(here, k, "")}
            title=${here ? "Use the words of the folder it is in again" : "Use PAD's own words again"}>Reset<//>` : null}</td></tr>`;
    })}</tbody></table>
  </div>`;
}

export function PracticeMap({ m }) {
  const lim = m.limits || { name: 32, path: 63, entries: 96 };
  const [tree, setTree] = useState(() => copy(m.tree));
  const [hist, setHist] = useState({ undo: [], redo: [] });
  const [sel, setSelNow] = useState(null);            // a node of tree, or an entry PAD fills a folder with
  const selKey = useRef("");                          // its place by name, kept for the next layout
  const [edit, setEdit] = useState(null);             // a node being renamed
  const [drag, setDrag] = useState(null);             // { kind: "node", node } | { kind: "new", what: "folder" | "hold" } | { kind: "pad", what } | { kind: "timer" }
  const [timerOpen, setTimerOpen] = useState(null);   // the key of the box a Timer was just dropped on (its chip opens)
  const [loz, setLoz] = useState(null);               // { key, what: "help" | "alt" } - the lozenge being edited
  const [over, setOver] = useState(null);             // { to, how, bad }
  const [hot, setHot] = useState(null);
  const [flash, setFlash] = useState(null);
  const [warning, setWarning] = useState(null);
  const [nav, setNav] = useState({ folders: [], i: 0 });
  const [roPick, setRoPick] = useState(null);         // a greyed branch the screen shows
  // Simon (2026-12-14: "removing to make it dormant - invisible to the user. As with the service menu"): the Not used
  // list - folders and entries kept off the card, to put back
  const [unused, setUnused] = useState(() => copy(m.unused || []));
  const sent = useRef(null);
  const both = JSON.stringify([m.tree || [], m.unused || []]);
  useEffect(() => {                                   // the server's layout, unless it is the one just sent
    if (both !== sent.current) { setTree(copy(m.tree)); setUnused(copy(m.unused || [])); setSel(null); setNav({ folders: [], i: 0 }); }
    sent.current = null;
  }, [both]);

  // Simon (2026-12-15, review): Undo / Redo take back every change the map makes - the layout, and the words, help,
  // hidden entries and co-op's styles it sets (the options and co-op's grid) - and the page keeps its own latest copy
  // of the options, so two quick changes never overwrite each other
  const optsLive = useRef(null), optsSeen = useRef(null);
  if (optsSeen.current !== m.options) { optsSeen.current = m.options; optsLive.current = m.options || {}; }
  const optsNow = () => optsLive.current || m.options || {};
  const OPT_KEYS = ["style", "top", "hold", "hold_ms", "action", "colors", "width", "rows", "text", "words", "coop_names",
    "coop_own", "coop_hints", "own_order", "own_hide", "own_text", "step_text", "chal_hide", "style_order", "shape_order",
    "ours_pos"];
  const clone = (v) => (v === undefined ? undefined : JSON.parse(JSON.stringify(v)));
  const optsSnap = () => Object.fromEntries(OPT_KEYS.filter((k) => optsNow()[k] !== undefined).map((k) => [k, clone(optsNow()[k])]));
  const stylesSnap = () => clone((m.screen || {}).styles_off || []);
  const snap = () => ({ t: copy(tree), u: copy(unused), o: optsSnap(), so: stylesSnap() });
  const remember = () => setHist((h) => ({ undo: [...h.undo, snap()].slice(-50), redo: [] }));
  const setOpts = (changes) => { remember(); optsLive.current = { ...optsNow(), ...changes }; return call("attractmenu.set_practice_options", changes); };
  const setStyleShown = (g, st, on) => { remember(); return call("attractmenu.set_style_shown", g, st, on); };
  const setCoopShown = (key, on) => { remember(); return call("attractmenu.set_coop_shown", key, on); };
  // Simon (2026-12-17: "I tried to drag the COOP tree to the Start menu and the whole tree vanished"): it had gone to
  // the end of the top folder, drawn far down the map - so the map now scrolls to whatever was just moved or added
  const showMoved = () => setTimeout(() => {
    const el = document.querySelector(".pm-board .mm-node.flash, .pm-board .mm-tile.flash");
    if (el) el.scrollIntoView({ behavior: "smooth", block: "center", inline: "nearest" });
  }, 80);
  const commit = (next, moved, nu) => {
    const u = nu || unused;
    remember();
    setTree(next);
    setUnused(u);
    sent.current = JSON.stringify([next, u]);
    call("attractmenu.set_practice_tree", next, u);
    if (moved) { setFlash(moved); setTimeout(() => setFlash(null), 2500); showMoved(); }
  };
  // Simon (2026-12-16): the layout and the options changed together (one Undo takes both back)
  const commitOpts = (next, moved, changes) => {
    remember();
    setTree(next);
    sent.current = JSON.stringify([next, unused]);
    call("attractmenu.set_practice_tree", next, unused);
    optsLive.current = { ...optsNow(), ...changes };
    call("attractmenu.set_practice_options", changes);
    if (moved) { setFlash(moved); setTimeout(() => setFlash(null), 2500); showMoved(); }
  };
  const back = (from, to) => {
    if (!hist[from].length) return;
    const was = hist[from][hist[from].length - 1];
    setHist({ [from]: hist[from].slice(0, -1), [to]: [...hist[to], snap()] });
    setTree(was.t); setUnused(was.u); setSel(null); setNav({ folders: [], i: 0 });
    sent.current = JSON.stringify([was.t, was.u]);
    call("attractmenu.set_practice_tree", was.t, was.u);
    if (was.o) { optsLive.current = { ...optsNow(), ...was.o }; call("attractmenu.set_practice_options", was.o); }
    if (was.so) {                                      // co-op's styles as they were
      const now = new Set(((m.screen || {}).styles_off || []).map((x) => x.join(":"))), then = new Set(was.so.map((x) => x.join(":")));
      for (const k of now) if (!then.has(k)) call("attractmenu.set_style_shown", ...k.split(":"), true);
      for (const k of then) if (!now.has(k)) call("attractmenu.set_style_shown", ...k.split(":"), false);
    }
  };
  useEffect(() => {
    const k = (e) => {
      if (!(e.ctrlKey || e.metaKey) || (e.target.closest && e.target.closest("input, textarea, select"))) return;
      const key = e.key.toLowerCase();
      if (key === "z" && !e.shiftKey) { e.preventDefault(); back("undo", "redo"); }
      else if (key === "y" || (key === "z" && e.shiftKey)) { e.preventDefault(); back("redo", "undo"); }
    };
    document.addEventListener("keydown", k);
    return () => document.removeEventListener("keydown", k);
  });
  // Simon (2026-12-15: "have the window scroll (if possible) as dragged item gets near the top of bottom of the window"):
  // while anything is dragged, the page scrolls when the pointer is near the top or bottom of its scrolling area -
  // faster the closer it is
  useEffect(() => {
    if (!drag) return undefined;
    const board = document.querySelector(".pm-board");
    let scroller = document.scrollingElement;
    for (let el = board && board.parentElement; el; el = el.parentElement) {
      const oy = getComputedStyle(el).overflowY;
      if ((oy === "auto" || oy === "scroll") && el.scrollHeight > el.clientHeight) { scroller = el; break; }
    }
    let vy = 0, raf = 0;
    const EDGE = 80;
    const onOver = (e) => {
      const r = scroller === document.scrollingElement ? { top: 0, bottom: window.innerHeight } : scroller.getBoundingClientRect();
      vy = e.clientY < r.top + EDGE ? -Math.ceil((r.top + EDGE - e.clientY) / 4)
        : e.clientY > r.bottom - EDGE ? Math.ceil((e.clientY - (r.bottom - EDGE)) / 4) : 0;
    };
    const tick = () => { if (vy) scroller.scrollTop += vy; raf = requestAnimationFrame(tick); };
    document.addEventListener("dragover", onOver);
    raf = requestAnimationFrame(tick);
    return () => { document.removeEventListener("dragover", onOver); cancelAnimationFrame(raf); };
  }, [drag]);
  // a click away from a lozenge's editor closes it
  useEffect(() => {
    const away = (e) => { if (!(e.target.closest && e.target.closest(".pm-loz-pop, .pm-loz"))) setLoz(null); };
    document.addEventListener("mousedown", away);
    return () => document.removeEventListener("mousedown", away);
  }, []);
  // a click away from a name box lets go of it (as on the Service menu tab)
  useEffect(() => {
    const away = (e) => { if (!(e.target.closest && e.target.closest("input, select, .sm-name"))) setEdit(null); };
    document.addEventListener("mousedown", away);
    return () => document.removeEventListener("mousedown", away);
  }, []);
  const warn = (at, text) => {
    setWarning({ text, at, n: Date.now() });
    setTimeout(() => setWarning((w) => (w && w.at === at && w.text === text ? null : w)), 5000);
  };

  // ---- what is where
  const own = ((m.screen || {}).own || []);
  const folders = [];                                  // every folder node, in the menu's order (for the colours)
  (function walk(list) { for (const n of list) if (OPENS[n.kind]) { folders.push(n); if (n.kind === "folder") walk(n.items || []); } })(tree);
  const colourOf = (n) => PAGE_COLOURS[Math.max(0, folders.indexOf(n)) % PAGE_COLOURS.length];
  const placedPad = new Set(); (function walk(list) { for (const n of list) { if (FILLED[n.kind]) placedPad.add(n.kind); walk(n.items || []); } })(tree);
  (function walk(list) { for (const n of list) { if (FILLED[n.kind]) placedPad.add(n.kind); walk(n.items || []); } })(unused);
  const padFree = PAD_FOLDERS.filter((f) => !placedPad.has(f.kind) && (f.kind !== "flipper" || m.flipper));
  // what Not used shows: its folders and entries, then the single entries of a folder PAD fills moved there
  const offGen = [];
  (function walk(list) {
    for (const n of list) {
      if (FILLED[n.kind]) for (const o of n.off || []) offGen.push({ of: n, orig: o, name: (n.names || {})[o] || o, kind: n.kind === "modes" ? "mode" : "time" });
      walk(n.items || []);
    }
  })(tree);
  const entries = (function count(list) { return list.reduce((a, n) => a + (n.kind === "hold" || n.kind === "coop" ? 1 : filledKids(n, m) ? filledKids(n, m).length : count(n.items || [])), 0); })(tree);
  const depthOf = (n) => { const p = pathOf(tree, n); return p ? p.length : 1; };
  const heightOf = (n) => (n.kind === "folder" ? 1 + Math.max(0, ...(n.items || []).filter((q) => q.kind === "folder").map(heightOf)) : 1);
  const problems = m.problems || {};
  const fullOf = (n) => fullName(tree, pathOf(tree, n) || []);
  // a box's key: a node of the tree, or one of the entries PAD fills a folder with ({orig, of: its folder})
  const keyOf = (x) => (!x ? "" : x.ownKey ? "own:" + x.ownKey : x.coopKey ? "coop:" + x.coopKey : x.stepKey ? "step:" + x.stepKey : x.of ? fullOf(x.of) + "#" + x.orig : fullOf(x));

  // Simon (2026-12-15: "ALL of the original boxes that were grey are not draggable"): every box picks up. Co-op's styles
  // go to Not used and back (co-op's own grid, as Play options > Co-op & Teams); a challenge after the first goes to Not
  // used and back (left off the start menu); what the game or co-op orders itself says why it stays
  const FIXED_KINDS = { styleoff: 1, styleon: 1, chaloff: 1, chalon: 1, fixed: 1, shapemove: 1 };
  const SHAPE_KEY = { "2 VS 2": "2v2", "2 VS 1": "2v1", "3 VS 1": "3v1" };
  const STYLE_GROUP = { STANDARD: "standard", "CO-OP": "coop", CHALLENGE: "challenge" };
  const groupOf = (label) => STYLE_GROUP[label] || "teams";
  const GROUP_WORD = { standard: "STANDARD", coop: "CO-OP", teams: "TEAMS", challenge: "CHALLENGE" };
  const roGrab = (n) => {
    const k = n.key || "";
    if (k.startsWith("style/")) { const [, label, st] = k.split("/"); return { kind: "styleoff", group: groupOf(label), style: st.toLowerCase(), label, name: st }; }
    if (k.startsWith("chal/") && Number(k.slice(5)) > 0 && n.index) return { kind: "chaloff", index: String(n.index), name: n.name };
    if (k.startsWith("chal/")) return { kind: "fixed", why: `${n.name} is the CHALLENGE entry itself: drag CHALLENGE to move it or leave it off.` };
    if (k.startsWith("shape/")) return { kind: "shapemove", shape: SHAPE_KEY[k.slice(6)], name: n.name };
    return { kind: "fixed", why: "This box stays where it is." };
  };
  // Simon (2026-12-15: "I cannot re-order characters in teams above normal in teams by dragging"): a style dropped on
  // another style of its group (above or below it) sets the group's order; a team game on another team game, theirs
  const fixedWhy = (to, dd) => {
    const d = dd || drag;
    if (d.kind === "fixed") return d.why;
    if (d.kind === "shapemove") {
      if (to && to.roKey && to.roKey.startsWith("shape/")) return "";
      return to === "unused" ? "Co-op offers its three team games together: drag TEAM PLAY to Not used to leave them all off."
        : `Drag ${d.name} above or below another team game to change their order.`;
    }
    if (d.kind === "styleoff") {
      if (to && to.roKey) {
        const [kind, label] = to.roKey.split("/");
        return kind === "style" && groupOf(label) === d.group ? ""
          : `${d.name} goes above or below one of the styles beside it, or to Not used to switch it off.`;
      }
      if (to !== "unused") return `Drag ${d.name} above or below one of the styles beside it to change their order, or to Not used to switch it off.`;
      return (d.group === "standard" || d.group === "challenge") && d.style === "normal" ? "This style is always offered: it can't be switched off." : "";
    }
    if (d.kind === "chaloff") return to === "unused" ? "" : `The game lists its challenges in its own order. Drag ${d.name} to Not used to leave it off the start menu.`;
    return to === "unused" ? "Drag it onto the map to use it again." : "";   // styleon, chalon: anywhere on the map
  };
  const fixedPut = (to, how, dd, at) => {
    const d = dd || drag;
    const why = fixedWhy(to, d);
    if (why) { warn(at || (to === "root" || to === "unused" ? to : to.roKey || keyOf(to)), why); return; }
    if (to && to.roKey) {                              // a new order: the dragged one above or below the one let go on
      const ins = (list, x, at) => { const l = list.filter((y) => y !== x); const i = l.indexOf(at); l.splice(i < 0 ? l.length : how === "after" ? i + 1 : i, 0, x); return l; };
      if (d.kind === "shapemove") {
        const target = SHAPE_KEY[to.roKey.slice(6)];
        if (target !== d.shape) setOpts({ shape_order: ins(optsNow().shape_order && optsNow().shape_order.length ? optsNow().shape_order : ["2v2", "2v1", "3v1"], d.shape, target) });
      } else {
        const target = to.roKey.split("/")[2].toLowerCase(), all = { ...(optsNow().style_order || {}) };
        if (target !== d.style) setOpts({ style_order: { ...all, [d.group]: ins(all[d.group] || ["normal", "characters", "enhanced"], d.style, target) } });
      }
      return;
    }
    if (d.kind === "styleoff" && d.group === "teams") { setAsk({ kind: "teamstyle", d }); return; }
    if (d.kind === "styleoff" || d.kind === "styleon") setStyleShown(d.group, d.style, d.kind === "styleon");
    else if (d.kind === "chaloff") setOpts({ chal_hide: [...(optsNow().chal_hide || []), d.index] });
    else if (d.kind === "chalon") setOpts({ chal_hide: (optsNow().chal_hide || []).filter((x) => x !== d.index) });
  };
  // ---- why a drop is refused ("" when it may go); to: "root" | node, how: "inside" | "before" | "after"
  const whyNot = (to, how) => {
    if (!drag) return "";
    if (drag.kind === "timeroff") return "";
    if (FIXED_KINDS[drag.kind]) return fixedWhy(to);
    if (DOCK(drag.kind)) return dragWhy(to);
    // Simon (2026-12-15: "Now do stage 2, the machine menus"): the game's own entries move among themselves, go to Not
    // used and come back; one always stays
    if (drag.kind === "gown") return to === "unused" ? ((scr.own_game || []).length <= 1 ? "One of the game's own entries must stay on the menu." : "")
      : "The game's own entries stay at the start of the menu. Drop it on another of them to move it.";
    if (drag.kind === "gownoff") return to === "root" || (typeof to === "string" && to.startsWith("own:")) ? ""
      : "Drop it on the start menu or on one of the game's own entries to show it again.";
    if (to === "unused") return drag.kind === "new" || drag.kind === "pad" ? "Only what is on the map can go to Not used."
      : drag.kind === "unused" || drag.kind === "genoff" ? "" : "";
    if (drag.kind === "gen") return "PAD keeps the game's modes in their folder. Drag one to Not used to leave it off the card.";
    // Simon (2026-12-14): co-op's entries keep their place (co-op's own); Not used hides them, the map shows them again
    if (drag.kind === "coop") return "A co-op entry keeps its place on the start menu. Drag it to Not used to hide it.";
    if (drag.kind === "coopoff") return "";
    if (drag.kind === "genoff") return find(tree, drag.of) ? "" : `Put ${drag.of.name} back on the map first.`;
    const src = drag.kind === "node" || drag.kind === "unused" ? drag.node : null;
    const isEntry = drag.kind === "new" ? drag.what === "hold" || drag.what === "coop" : src ? src.kind === "hold" || src.kind === "coop" : false;
    if (to === "root") return isEntry && !tk ? "An entry has to go in a folder. Drop it on a folder." : "";
    if (src && drag.kind === "node" && (src === to || within(src, to))) return "A folder can't go inside itself.";
    if (how === "inside") {
      if (FILLED[to.kind]) return `PAD fills ${to.name} itself, so nothing else goes in it.`;
      if (to.kind === "hold" || to.kind === "coop") return "An entry can't hold anything. Drop it on a folder.";
    } else if (isEntry && depthOf(to) === 1 && !tk) {
      return "An entry has to go in a folder. Drop it on a folder.";
    }
    return "";
  };
  // Simon (2026-12-15): the dock's Timer goes on an entry not set up yet or one of the game's modes
  const TIMER_START = [10, 5, 1];
  const timerWhy = (to) => {
    if (to && to.stepKey && to.stepKey.startsWith("chal/")) return "A timer can't go on the game's challenges.";
    if (to && (to.stepKey || to.coopKey)) return "A timer can't go on co-op's own entries and steps.";
    if (to === "root") return "A timer goes on an entry. Drop it on an entry or a game mode.";
    if (to === "unused") return "A timer goes on an entry on the map.";
    if (to.of) {
      if (to.kind !== "mode") return "These lengths are set on their folder: click the ⏱ on it.";
      return (to.times || []).length ? `${to.name} already has a timer. Click its ⏱ to change it.` : "";
    }
    if (to.kind === "flipper") return "This folder has its lengths already. Click its ⏱ to change them.";
    if (to.kind === "coop") return "A co-op game can't have a timer.";
    if (OPENS[to.kind]) return timedKids(to).length ? "" : `Nothing in ${to.name} can take a timer: its entries have one already, or it holds only folders.`;
    if (to.kind !== "hold") return "A timer goes on an entry or a game mode.";
    return (to.times || []).length ? `${to.name} already has a timer. Click its ⏱ to change it.` : "";
  };
  // Simon (2026-12-15: "We should perhaps ask questions if the user wants to auto change a state"): a timer let go on a
  // folder asks whether every entry in it that has none should get one (a folder itself has no timer)
  const timedKids = (f) => (f.kind === "modes" ? (filledKids(f, m) || []).filter((g) => !(g.times || []).length)
    : (f.items || []).filter((n) => n.kind === "hold" && !(n.times || []).length));
  const [ask, setAsk] = useState(null);             // { kind: "timer" | "offflip", node }
  // a timer dragged off its box: taken off (Flipper Techniques' lengths are its entries - asked first)
  const offTimer = (who) => ({ start: () => setDrag({ kind: "timeroff", ...who }), end: () => { setDrag(null); setOver(null); } });
  const takeTimerOff = (d) => {
    if (d.gen) return edit2(d.gen.of, (_t, x) => { x.times = { ...(x.times || {}) }; delete x.times[d.gen.orig]; if (!Object.keys(x.times).length) delete x.times; return null; });
    if (d.node.kind === "flipper") return setAsk({ kind: "offflip", node: d.node });
    return edit2(d.node, (_t, x) => { delete x.times; return x; });
  };
  const putTimer = (to) => {
    const why = timerWhy(to);
    if (!why && to && OPENS[to.kind] && !to.of) { setAsk({ kind: "timer", node: to }); return; }
    if (why) { warn(to === "root" || to === "unused" ? to : to.of ? keyOf(to) : fullOf(to), why); return; }
    if (to.of) edit2(to.of, (_t, x) => { x.times = { ...(x.times || {}), [to.orig]: TIMER_START }; return null; });
    else edit2(to, (_t, x) => { x.times = TIMER_START; return x; });
    setTimerOpen(keyOf(to));
  };
  // Simon (2026-12-15: "a draggable "Add Help Text" docked item, when dragged to a folder it becomes a small attached
  // lozenge below the folder which can be clicked in and the text edited ... a similar look and feel with alternate text
  // (but differentiate somehow because both might exist)"): the dock's two text items, dropped on a box
  const LOZ = { addhelp: "help", addalt: "alt" };
  const hasLoz = (x, what) => (what === "help" ? !!(x.help || x.defHelp) : (x.phrases || []).length > 0 || !!x.defaults || !!x.ownerName);
  const lozWhy = (to, what) => {
    const word = what === "help" ? "help text" : "alternative text";
    if (to === "root" || to === "unused" || typeof to === "string") return `Drop it on a folder or an entry to give it ${word}.`;
    if (!(what === "help" ? edits.canHelp(to) : edits.canPhrase(to))) return `${to.name} can't have ${word}.`;
    return "";                                       // one it has already: its editor opens (putLoz)
  };
  const putLoz = (to, what) => {
    const why = lozWhy(to, what);
    if (why) { warn(typeof to === "string" ? to : keyOf(to), why); return; }
    setLoz({ key: keyOf(to), what });                 // an empty lozenge, open to type in (left empty, it goes)
  };
  // a box that takes the dock's text items: its ring while one is dragged
  // Simon (2026-12-15: "We CANNOT have any different behaviour - they could all be removed, renamed, put back... they
  // should be treated the same as everything else"): the game's and co-op's boxes get the same x, rename, outline and
  // hover as the folders and entries, through the same moves a drag makes (Not used), saying why where the machine
  // can't do it
  const xOwn = (name, ce) => {
    if (ce) return setCoopShown(ce.key, false);
    if ((scr.own_game || []).length <= 1) return warn("own:" + name, "One of the game's own entries must stay on the menu.");
    return toUnusedD({ kind: "gown", name });
  };
  const xRo = (node) => {
    const d = roGrab(node);
    if (d.kind === "styleoff" || d.kind === "chaloff") return fixedPut("unused", null, d, "ro:" + node.key);
    return warn("ro:" + node.key, d.kind === "shapemove" ? "Co-op offers its three team games together. Take its entry off to leave them all off." : d.why);
  };
  const roName = (n) => {                              // its name, renamed in place as any box's
    const it = stepItem[n.key];
    const shown = (it && it.ownerName) || n.name;
    if (!it) return html`<span class="mm-name">${shown}</span>`;
    return html`<${MapName} tip="Click to rename it." value=${shown} placeholder=${shown} max=${lim.name || 32} editing=${edit === "ro:" + n.key}
      onEdit=${(on) => setEdit(on ? "ro:" + n.key : null)} onSave=${(v) => edits.rename(it, null, v)} />`;
  };
  const [ownPick, setOwnPick] = useState(null);       // the game's or co-op's entry the screen shows
  const denied = (at) => warning && warning.at === at && Date.now() - warning.n < 1400 ? "deny" : "";
  // a step's or challenge's box as a target: the dock's items (timerTarget), or a style / team game let go on it
  const roTarget = (n, it) => ({
    onDragOver: (e) => {
      if (!drag) return;
      if (DOCK(drag.kind)) { if (it) timerTarget(it).onDragOver(e); return; }
      if (drag.kind !== "styleoff" && drag.kind !== "shapemove") return;
      e.preventDefault(); e.stopPropagation();
      const r = e.currentTarget.getBoundingClientRect(), how = e.clientY - r.top < r.height / 2 ? "before" : "after";
      const to = { roKey: n.key, name: n.name }, bad = !!fixedWhy(to);
      if (!over || !over.to || over.to.roKey !== n.key || over.how !== how || over.bad !== bad) setOver({ to, how, bad });
    },
    onDrop: (e) => {
      if (!drag) return;
      if (DOCK(drag.kind)) { if (it) timerTarget(it).onDrop(e); return; }
      if (drag.kind !== "styleoff" && drag.kind !== "shapemove") return;
      e.preventDefault(); e.stopPropagation();
      const r = e.currentTarget.getBoundingClientRect();
      fixedPut({ roKey: n.key, name: n.name }, e.clientY - r.top < r.height / 2 ? "before" : "after");
      setDrag(null); setOver(null);
    },
  });
  const roRing = (n) => (!drag || (drag.kind !== "styleoff" && drag.kind !== "shapemove") || !over || !over.to || over.to.roKey !== n.key ? ""
    : over.bad ? "deny-over" : over.how === "before" ? "over-before" : "over-after");
  const lozRing = (it) => (!drag || !LOZ[drag.kind] ? "" : over && over.to && keyOf(over.to) === keyOf(it) ? (over.bad ? "deny-over" : "over") : dragWhy(it) ? "full" : "can");
  const CHAL_TIP = "\nClick its tags to change its words. Drag it to Not used to leave it off.";
  const STEP_TIP = "\nClick its tags to change its words. Drag it above or below another one beside it to change their order.";
  // Simon (2026-12-15: "add the BACK button as a dock item"): dropped on a folder (or on PRACTICE itself) that level ends
  // with a BACK step - the folder's style Step through with BACK (pad_mode_runtime.c frame_backs)
  const backWhy = (to) => {
    const menu = (m.options || {}).style || "step";
    const has = (st, name) => (st === "list" ? `${name} is a List, which always ends with a BACK row.` : `${name} already ends with a BACK step.`);
    if (to === "root") {
      const st = tk ? (m.options || {}).top_style || menu : menu;
      return st === "step" ? "" : has(st, tk ? "The start menu" : "The top folder");
    }
    if (!to || typeof to === "string" || !OPENS[to.kind] || to.of || to.ro || to.ownKey || to.coopKey || to.stepKey)
      return "A back step goes on a folder. Drop it on a folder.";
    const st = to.style || menu;
    return st === "step" ? "" : has(st, to.name);
  };
  const putBack = (to) => {
    const why = backWhy(to);
    if (why) { warn(to === "root" ? "root" : typeof to === "string" ? to : keyOf(to), why); return; }
    if (to === "root") setOpts(tk ? { top_style: "back" } : { style: "back" });
    else edit2(to, (_t, x) => { x.style = "back"; return x; });
  };
  const DOCK = (k) => k === "timer" || k === "addback" || !!LOZ[k];   // the dock's items dropped on a box
  const dragWhy = (to) => (drag.kind === "timer" ? timerWhy(to) : drag.kind === "addback" ? backWhy(to) : LOZ[drag.kind] ? lozWhy(to, LOZ[drag.kind]) : "");
  const dragPut = (to) => (drag.kind === "timer" ? putTimer(to) : drag.kind === "addback" ? putBack(to) : putLoz(to, LOZ[drag.kind]));
  // a game mode's box takes only the Timer and the text items (it can't be moved)
  // (review, 2026-12-18): a box dropped on a box PAD fills is refused there, red with the reason, as on any other box -
  // it used to land inside the folder instead
  const filledWhy = (g) => (g.of ? `PAD fills ${g.of.name} itself, so nothing else goes in it.` : "");
  const timerTarget = (g) => ({
    onDragOver: (e) => {
      if (!drag) return;
      e.preventDefault(); e.stopPropagation();
      const bad = DOCK(drag.kind) ? !!dragWhy(g) : !!filledWhy(g);
      if (!over || over.to !== g || over.bad !== bad) setOver({ to: g, how: "inside", bad });
    },
    onDrop: (e) => {
      if (!drag) return;
      e.preventDefault(); e.stopPropagation();
      if (DOCK(drag.kind)) dragPut(g); else if (filledWhy(g)) warn(keyOf(g), filledWhy(g));
      setDrag(null); setOver(null);
    },
  });
  // Simon (2026-12-15): the game's own entries in a new order: `name` put before or after `at` (null: at the end),
  // shown again if it was hidden
  const ownPut = (name, at, how) => {
    const list = (scr.own_game || []).filter((x) => x !== name);
    const i = at ? list.indexOf(at) + (how === "after" ? 1 : 0) : list.length;
    list.splice(i < 0 ? list.length : i, 0, name);
    const hide = (optsNow().own_hide || []).filter((x) => x !== name);
    // Simon (2026-12-16): our folders keep their place beside the entry a folder of ours stands in for
    const shownNow = new Set([...(scr.own_game || []), name]);
    let k = 0;
    const order = (scr.own_all || []).map((x) => (shownNow.has(x) ? list[k++] : x));   // a hidden one keeps its place
    setOpts({ own_order: list, own_hide: hide, ...(name === "CHALLENGE" ? { chal_hide: [] } : {}),   // its challenges come back with it
      ...(madeFrom.size ? { ours_pos: oursPosFor([...madeFrom], hide, order) } : {}) });
  };
  // Simon (2026-12-16: "Yes, do them"): STANDARD or CHALLENGE given a style becomes a folder of ours, made the way the
  // machine offers it now (practice_menu.own_folders) - the game's entry hidden, our folders put where it stood among
  // the game's own (ours_pos); "As the game has it" puts the game's entry back
  // where our folders go: before the first of the game's entries a folder of ours stands in for, counted among the
  // game's entries that stay shown (none stands in: after them all, as always)
  const oursPosFor = (made, hide, order) => {
    const all = order || scr.own_all || scr.own_game || [];
    const first = all.findIndex((x) => made.includes(x));
    if (first < 0) return null;
    return all.slice(0, first).filter((x) => !hide.includes(x)).length;
  };
  const ownToFolder = (name, style) => {
    const made = (scr.own_folders || {})[name];
    if (!made) return;
    const f = copy(made);
    if (style) f.style = style;
    f.name = fresh(f.name, tree);
    const all = scr.own_all || scr.own_game || [];      // in the game's order among the folders made the same way
    const lead = tree.findIndex((x) => !x.from || all.indexOf(x.from) > all.indexOf(name));
    const next = copy(tree);
    next.splice(lead < 0 ? next.length : lead, 0, f);
    const hide = [...(optsNow().own_hide || []).filter((x) => x !== name), name];
    commitOpts(next, f, { own_hide: hide, ours_pos: oursPosFor([...madeFrom, name], hide) });
  };
  // ... the game's entries hidden because a folder of ours stands in for them are not "Not used"
  const madeFrom = new Set();
  (function walk(list) { for (const x of list) { if (x.from) madeFrom.add(x.from); walk(x.items || []); } })(tree);
  const offOwnOf = () => ((m.screen || {}).own_hidden || []).filter((x) => !madeFrom.has(x));
  const folderToOwn = (n) => {
    const strip = (list) => list.filter((x) => x !== n).map((x) => (x.items ? { ...x, items: strip(x.items) } : x));
    const next = copy(strip(tree)), left = [];
    (function walk(list) { for (const x of list) { if (x.from) left.push(x.from); walk(x.items || []); } })(next);
    const hide = (optsNow().own_hide || []).filter((x) => x !== n.from);
    commitOpts(next, null, { own_hide: hide, ours_pos: oursPosFor(left, hide) });
  };
  // Simon (2026-12-15: "expose ALL aspects of all menu items including challenge, standard"): each of the game's own
  // entries as a box the text lozenges go on - its help and phrases kept in the options' own_text
  const itemsNow = itemsOf(m, (w) => ((m.game_text || {})[w] ? m.game_text[w].now : w));
  const ownItem = itemsNow.own, stepItem = itemsNow.step;
  const setStepText = (key, change, nameIfNone) => {
    const all = { ...(optsNow().step_text || {}) };
    const v = { ...(all[key] || {}), ...change };
    if (nameIfNone && !v.name) v.name = nameIfNone;   // a co-op step's line keeps its first words
    for (const k of Object.keys(v)) if (!v[k] || (Array.isArray(v[k]) && !v[k].length)) delete v[k];
    if (!v.phrases) delete v.phrase_secs;
    if (Object.keys(v).length) all[key] = v; else delete all[key];
    setOpts({ step_text: all });
  };
  const coopText = (c) => "coop/" + COOP_KIND[c.coopKey];
  const setOwnText = (key, change) => {
    const all = { ...(optsNow().own_text || {}) };
    const v = { ...(all[key] || {}), ...change };
    for (const k of Object.keys(v)) if (!v[k] || (Array.isArray(v[k]) && !v[k].length)) delete v[k];
    if (!v.phrases) delete v.phrase_secs;
    if (Object.keys(v).length) all[key] = v; else delete all[key];
    setOpts({ own_text: all });
  };
  const ownTarget = (name) => ({
    onDragOver: (e) => {
      if (drag && LOZ[drag.kind] && ownItem[name]) {    // a text lozenge onto it
        e.preventDefault(); e.stopPropagation();
        const it = ownItem[name], bad = !!dragWhy(it);
        if (!over || !over.to || over.to.ownKey !== it.ownKey || over.bad !== bad) setOver({ to: it, how: "inside", bad });
        return;
      }
      if (!drag || (drag.kind !== "gown" && drag.kind !== "gownoff")) return;
      e.preventDefault(); e.stopPropagation();
      const r = e.currentTarget.getBoundingClientRect(), how = e.clientY - r.top < r.height / 2 ? "before" : "after";
      const to = "own:" + name;
      if (!over || over.to !== to || over.how !== how) setOver({ to, how, bad: drag.name === name });
    },
    onDrop: (e) => {
      if (drag && LOZ[drag.kind] && ownItem[name]) { e.preventDefault(); e.stopPropagation(); dragPut(ownItem[name]); setDrag(null); setOver(null); return; }
      if (!drag || (drag.kind !== "gown" && drag.kind !== "gownoff")) return;
      e.preventDefault(); e.stopPropagation();
      const r = e.currentTarget.getBoundingClientRect();
      if (drag.name !== name) ownPut(drag.name, name, e.clientY - r.top < r.height / 2 ? "before" : "after");
      setDrag(null); setOver(null);
    },
  });
  // a change made on a copy of the tree: fn(copy, node-in-copy) -> the node to flash
  const edit2 = (node, fn) => { const next = copy(tree); const n = node ? atPath(next, pathOf(tree, node)) : null; const out = fn(next, n); commit(next, out); return out; };
  const fresh = (word, list) => { const names = new Set(list.map((n) => n.name)); for (let k = 1; ; k++) { const n = k === 1 ? word : `${word} ${k}`; if (!names.has(n)) return n; } };
  const drop = (to, how) => {
    if (drag.kind === "timeroff") { if (to !== drag.node) takeTimerOff(drag); return; }
    if (FIXED_KINDS[drag.kind]) { fixedPut(to); return; }
    if (DOCK(drag.kind)) { dragPut(to); return; }
    const why = whyNot(to, how);
    if (why) { warn(to === "root" || to === "unused" ? to : fullOf(to), why); return; }
    if (to === "unused") return toUnused();
    if (drag.kind === "coopoff") { setCoopShown(drag.key, true); return; }   // shown again
    if (drag.kind === "gownoff") { ownPut(drag.name, null, "after"); return; }                     // shown again, last
    if (drag.kind === "genoff") {                     // back into its own folder, wherever it is let go
      edit2(drag.of, (_t, n) => { n.off = (n.off || []).filter((o) => o !== drag.orig); if (!n.off.length) delete n.off; return n; });
      return;
    }
    const next = copy(tree);
    let moved, nu;
    if (drag.kind === "unused") {
      nu = unused.filter((x) => x !== drag.node);
      moved = copy(drag.node);
    } else if (drag.kind === "node") {
      moved = atPath(next, pathOf(tree, drag.node));
      const f = find(next, moved); f.list.splice(f.i, 1);
    } else if (drag.kind === "pad") {
      const p = PAD_FOLDERS.find((x) => x.kind === drag.what);
      moved = { name: p.name, kind: p.kind, items: [] };
    } else moved = null;
    const target = to === "root" ? null : atPath(next, pathOf(tree, to));
    const listOf = target ? (how === "inside" ? target.items : find(next, target).list) : next;
    if (!moved) moved = { name: fresh(drag.what === "folder" ? "NEW FOLDER" : drag.what === "coop" ? "CO-OP GAME" : "NEW ENTRY", listOf), kind: drag.what, items: [] };
    if (moved.kind === "coop" && !moved.game) { moved.game = "coop"; moved.coop_style = "ask"; }
    // Simon (2026-12-17): no "Menu" style - a new folder starts as the folder it goes in (the top: the start menu's)
    if (OPENS[moved.kind] && !moved.style) {
      const inner = how === "inside" && target ? target : target ? find(next, target).parent : null;
      moved.style = (inner && inner.style) || (m.options || {}).top_style || (m.options || {}).style || "step";
    }
    if (!target) next.push(moved);
    else if (how === "inside") target.items.push(moved);
    else { const g = find(next, target); g.list.splice(how === "before" ? g.i : g.i + 1, 0, moved); }
    commit(next, moved, nu);
    pickIn(next, moved);
    if (drag.kind === "new") setEdit(moved);
  };
  // onto Not used: a box off the map (with all it holds), or one entry of a folder PAD fills
  const toUnused = (dd) => {
    const drag_ = dd || drag;
    return toUnusedD(drag_);
  };
  const toUnusedD = (drag) => {
    if (drag.kind === "gown") {                         // Simon (2026-12-15): the game's own entry hidden
      // Simon (2026-12-15, review): CHALLENGE left off leaves every challenge off (each is a start menu entry of its own)
      setOpts({ own_hide: [...(optsNow().own_hide || []), drag.name],
        ...(drag.name === "CHALLENGE" ? { chal_hide: Object.keys(scr.chal_names || {}).slice(1) } : {}) });
      return;
    }
    if (drag.kind === "coop") { setCoopShown(drag.key, false); return; }   // co-op's grid: hidden
    if (drag.kind === "gen") {
      const g = drag.g;
      edit2(g.of, (_t, n) => { n.off = [...new Set([...(n.off || []), g.orig])]; return null; });
      return;
    }
    if (drag.kind !== "node") return;
    const next = copy(tree);
    const n = atPath(next, pathOf(tree, drag.node));
    const f = find(next, n); f.list.splice(f.i, 1);
    commit(next, null, [...unused, n]);
  };
  const forget = (x) => commit(copy(tree), null, unused.filter((u) => u !== x));    // gone for good
  // Simon (2026-12-14): × takes a box off the map into Not used (dormant, to put back), as the Service menu map does
  const remove = (node) => {
    const next = copy(tree);
    const n = atPath(next, pathOf(tree, node));
    const f = find(next, n); f.list.splice(f.i, 1);
    commit(next, null, [...unused, n]);
  };
  const rename = (node, text) => {
    const name = nameOf(text, lim.name);
    if (!name || name === node.name) return;
    edit2(node, (t, n) => { n.name = name; pickIn(t, n); return null; });
  };
  const setHelp = (node, text) => {
    const help = String(text || "").replace(/\|/g, " ").replace(/\s+/g, " ").trim().slice(0, lim.help || 90);
    if (help === (node.help || "")) return;
    edit2(node, (t, n) => { if (help) n.help = help; else delete n.help; pickIn(t, n); return null; });
  };

  // ---- where everything sits: the start menu's own entries, then PRACTICE in the machine's order, each folder centred
  // on what it holds; a column for each level of folders, the entries on the right
  const widest = (xs, min, chrome) => Math.max(min, ...xs.map((x) => nameWidth(x) + chrome));
  // Simon (2026-12-14: "Practice is another variable named folder field. You need to expose all the menu even if it
  // can't be edited"): PRACTICE is a box of its own (column 1, its name the owner's word for it), the folders hang from
  // it (a folder at depth d sits in column d + 1), and the game's own entries hang from the start menu
  const scr = m.screen || {};
  const words = (m.options || {}).words || {};
  const group = scr.group || "PRACTICE";
  // Simon (2026-12-17: "create this lot from scratch and replace the Stern system"): PAD draws the whole start menu -
  // the map's tree hangs straight from the Start menu box, which carries the top level's style and its big word
  const tk = !!scr.takeover;
  // Simon (2026-12-15): what the start menu's fixed entries open, greyed and read only (practice_menu.own_branches)
  const ownObjs = ownEntries(scr);
  const roFolders = [];                                 // [depth, node]: a branch that opens more, at its depth
  (function walk(list, d) { for (const n of list) if (n.items.length) { roFolders.push([d, n]); walk(n.items, d + 1); } })(ownObjs.flatMap((o) => o.items), 1);
  const deepest = Math.max(1, ...folders.map(depthOf), ...roFolders.map(([d]) => d));
  const gtx = (w) => ((m.game_text || {})[w] ? m.game_text[w].now : w);
  const colW = [0, tk ? MAP.rootW + 110 : Math.max(widest([group], MAP.sW, 200),
    widest(own.map((n) => `${gtx(n)}    ${(scr.own_sub || {})[n] ? gtx(scr.own_sub[n]) : ""}`), MAP.sW, 60))], colX = [0, tk ? 0 : MAP.fX];
  for (let d = 1; d <= deepest; d++) {
    // (Flipper Techniques' box also holds its timer chip)
    colW[d + 1] = Math.max(widest(folders.filter((f) => depthOf(f) === d).map((f) => f.name), MAP.sW, FOLDER_CHROME),
      widest(folders.filter((f) => depthOf(f) === d && f.kind === "flipper").map((f) => f.name), MAP.sW, FOLDER_CHROME + 90),
      widest(roFolders.filter(([dd]) => dd === d).map(([, n]) => n.name), MAP.sW, FOLDER_CHROME));
    colX[d + 1] = colX[d] + colW[d] + COL_GAP;
  }
  const colOf = (n) => depthOf(n) + 1;
  const tileX = colX[deepest + 1] + colW[deepest + 1] + COL_GAP;
  const tiles = [], nodes = [], lines = [];
  let y = 0;
  // Simon (2026-12-14: "Why are we not showing the built in ones?"): the game's own entries are boxes beside the
  // start menu, in the same column as PRACTICE, locked
  // the lozenges under a box (its alternative text, then its help text), each LOZ_H tall
  const lozOf = (x) => ["alt", "help"].filter((w) => hasLoz(x, w) || (loz && loz.what === w && loz.key === keyOf(x)));
  // ... each with what it opens beside it, greyed: its branches in the folder columns, their entries in the last
  const roNodes = [], roTiles = [];
  const putRo = (list, parent, d, path, root) => list.forEach((n, k) => {
    const p = [...path, k], key = root.name + "/" + p.join("/");
    if (n.items.length) {
      const top = y;
      putRo(n.items, n, d + 1, p, root);
      const at = top + (y - top - (MAP.row - MAP.tileH)) / 2 - MAP.pageH / 2;
      const under = stepItem[n.key] ? lozOf(stepItem[n.key]).length * LOZ_H : 0;   // its text lozenges
      if (under && y < at + MAP.pageH + under + 6) y = at + MAP.pageH + under + 6;
      roNodes.push({ node: n, d, parent, path: p, root, key, y: at });
    } else { roTiles.push({ node: n, parent, path: p, root, key, y }); y += MAP.row + (stepItem[n.key] ? lozOf(stepItem[n.key]).length * LOZ_H : 0); }
  });
  // Simon (2026-12-15: "the UI is just coloured in a really strange way. You start with grey at the top"): each of the
  // start menu's own entries has a colour of its own, as each PRACTICE folder has, and so has all that hangs from it
  const ownColourOf = (name) => PAGE_COLOURS[(folders.length + Math.max(0, own.indexOf(name))) % PAGE_COLOURS.length];
  const ownNode = (o) => {
    const under = ownItem[o.name] ? lozOf(ownItem[o.name]).length * LOZ_H : 0;   // its text lozenges
    if (!o.items.length) { const q = { own: o.name, obj: o, y }; y += MAP.pageH + 10 + under; return q; }
    const top = y;
    putRo(o.items, o, 1, [], o);
    const q = { own: o.name, obj: o, y: Math.max(top, top + (y - top - (MAP.row - MAP.tileH)) / 2 - MAP.pageH / 2) };
    if (under && y < q.y + MAP.pageH + under + 6) y = q.y + MAP.pageH + under + 6;
    y += 10;
    return q;
  };
  // Simon (2026-12-16): our folders sit where the owner put them among the game's own entries (ours_pos: how many of
  // them come first), as the machine lists them
  const oursPos = scr.ours_pos === null || scr.ours_pos === undefined ? ownObjs.length : Math.min(scr.ours_pos, ownObjs.length);
  const ownNodes = ownObjs.slice(0, oursPos).map(ownNode);
  if (ownNodes.length) y += MAP.groupGap;
  const pracTop = y;
  const putList = (list, parent, colour) => {
    for (const n of list) {
      if (OPENS[n.kind]) {
        const top = y, c = colourOf(n);
        const kids = filledKids(n, m);
        if (kids) {
          kids.forEach((g, k) => { tiles.push({ id: fullOf(n) + "#" + k, gen: g, y, parent: n, c }); y += MAP.row + lozOf(g).length * LOZ_H; });
        } else putList(n.items || [], n, c);
        if (y === top) y += MAP.row;
        const at = top + (y - top - (MAP.row - MAP.tileH)) / 2 - MAP.pageH / 2;
        const under = lozOf(n).length * LOZ_H;           // room for the folder's own lozenges before the next box
        if (under && y < at + MAP.pageH + under + 6) y = at + MAP.pageH + under + 6;
        nodes.push({ node: n, y: at, parent, c, top, bottom: y });
        if (!parent) y += MAP.groupGap / 2;
      } else { tiles.push({ id: fullOf(n), node: n, y, parent, c: colour }); y += MAP.row + lozOf(n).length * LOZ_H; }
    }
  };
  putList(tree, null, null);
  if (y === pracTop) y += MAP.row;
  // near the top of its part of the map (as Machine Settings on the Service menu map), whatever its folders hold
  const pracY = Math.min(pracTop + (y - pracTop - (MAP.row - MAP.tileH)) / 2 - MAP.pageH / 2, pracTop + 140);
  if (oursPos < ownObjs.length) {                        // the game's own entries after our folders
    y = Math.max(y, pracY + MAP.pageH + 10) + MAP.groupGap;
    ownNodes.push(...ownObjs.slice(oursPos).map(ownNode));
  }
  const H = Math.max(y, 90);
  // each entry's box as wide as the longest name in the column needs (as on the Service menu map)
  const tW = widest([...tiles.map((t) => (t.gen ? t.gen.name : t.node.name)), ...roTiles.map((t) => t.node.name)], MAP.tW, TILE_CHROME);
  const W = tileX + tW + 4;
  const [fitRef, fit] = useFit(W);
  const rootTops = [pracY, ...ownNodes.map((q) => q.y)];
  const rootY = tk ? Math.max(0, pracY) : Math.max(0, (Math.min(...rootTops) + Math.max(...rootTops) + MAP.pageH) / 2 - 40);   // between its entries
  const nodeAt = new Map(nodes.map((q) => [q.node, q]));
  const outOf = (parent) => (parent === "start" ? [MAP.rootW, rootY + 40]
    : parent ? [colX[colOf(parent)] + colW[colOf(parent)], nodeAt.get(parent).y + MAP.pageH / 2]
    : [colX[1] + colW[1], pracY + MAP.pageH / 2]);                       // the top level hangs from PRACTICE
  if (!tk) lines.push({ key: "wprac", from: [MAP.rootW, rootY + 40], x: colX[1], y: pracY + MAP.pageH / 2, c: ROOT_COLOUR, node: null, parent: "start" });
  for (const q of ownNodes) lines.push({ key: "wown" + q.own, from: [MAP.rootW, rootY + 40], x: colX[1], y: q.y + MAP.pageH / 2, c: ownColourOf(q.own), node: null, parent: "start" });
  for (const q of nodes) lines.push({ key: "w" + fullOf(q.node), from: outOf(q.parent), x: colX[colOf(q.node)], y: q.y + MAP.pageH / 2, c: q.c, node: q.node, parent: q.parent });
  // the greyed branches' lines, from the entry (or branch) they hang from
  const ownAt = new Map(ownNodes.map((q) => [q.obj, q])), roAt = new Map(roNodes.map((q) => [q.node, q]));
  const roFrom = (par) => (par.kind === "own" ? [colX[1] + colW[1], ownAt.get(par).y + MAP.pageH / 2]
    : [colX[roAt.get(par).d + 1] + colW[roAt.get(par).d + 1], roAt.get(par).y + MAP.pageH / 2]);
  for (const q of roNodes) lines.push({ key: "rn" + q.key, from: roFrom(q.parent), x: colX[q.d + 1], y: q.y + MAP.pageH / 2, c: ownColourOf(q.root.name), node: null, parent: "ro", ro: true, roNode: q.node, roParent: q.parent, rootName: q.root.name });
  for (const t of roTiles) lines.push({ key: "rt" + t.key, from: roFrom(t.parent), x: tileX, y: t.y + MAP.tileH / 2, c: ownColourOf(t.root.name), node: null, parent: "ro", ro: true, roNode: t.node, roParent: t.parent, rootName: t.root.name });
  for (const t of tiles) lines.push({ key: "t" + t.id, from: outOf(t.parent), x: tileX, y: t.y + MAP.tileH / 2, c: t.parent && t.parent !== "start" ? t.c : ROOT_COLOUR, node: t.node, parent: t.parent });
  // the hovered box's line and the lines up to the start menu, and for a folder the lines to all it holds
  const hotLines = new Set();
  if (hot && !drag) {
    const up = (n) => { for (let p = n; p; p = (find(tree, p) || {}).parent) hotLines.add("w" + fullOf(p)); };
    if (hot === "root") lines.forEach((l) => hotLines.add(l.key));
    else if (hot.own) {                                  // an entry of the game's or co-op's: its line and all below it
      hotLines.add("wown" + hot.own);
      lines.forEach((l) => { if (l.ro && l.rootName === hot.own) hotLines.add(l.key); });
    } else if (hot.ro) {                                 // a step: the lines up to the start menu, and all below it
      const parentOf = new Map(lines.filter((l) => l.ro).map((l) => [l.roNode, l]));
      const mine = parentOf.get(hot.ro);
      if (mine) {
        hotLines.add("wown" + mine.rootName);
        for (let l = mine; l; l = parentOf.get(l.roParent)) hotLines.add(l.key);
        const under = (n) => { for (let l = parentOf.get(n); l; l = parentOf.get(l.roParent)) if (l.roParent === hot.ro) return true; return false; };
        lines.forEach((l) => { if (l.ro && under(l.roNode)) hotLines.add(l.key); });
      }
    }
    else if (hot.gen) {                                  // Simon (2026-12-18: "the whole tree is highlighted.. it shouldn't
      hotLines.add("t" + hot.gen.id);                   // be"): a box PAD fills lights its own line and up, as an entry's
      if (hot.gen.parent && hot.gen.parent !== "start") up(hot.gen.parent);
      hotLines.add("wprac");
    }
    else if (hot === "prac") lines.forEach((l) => { if ((l.parent !== "start" && !l.ro) || l.key === "wprac") hotLines.add(l.key); });
    else {
      const h = hot.node;
      const line = lines.find((l) => l.node === h);
      if (line) hotLines.add(line.key);
      const par = (find(tree, h) || {}).parent;
      if (par) up(par);
      hotLines.add("wprac");                             // all the way back to the start menu, as the game's entries
      if (OPENS[h.kind]) lines.forEach((l) => { if (l.parent && l.parent !== "start" && (l.parent === h || within(h, l.parent))) hotLines.add(l.key); });
    }
  }
  const hoverOn = (what) => ({
    onMouseEnter: () => { clearTimeout(hoverTimer); hoverTimer = setTimeout(() => setHot(what), HOVER_IN_MS); },
    onMouseLeave: () => { clearTimeout(hoverTimer); hoverTimer = setTimeout(() => setHot(null), HOVER_OUT_MS); },
  });
  const wire = (l, more) => {
    const [x1, y1] = l.from; const mx = (x1 + l.x) / 2;
    return html`<path key=${(more ? "h" : "") + l.key} class=${cx("mm-wire", flash && l.node === flash && "lit", l.ro && "pm-ro-wire", more)} stroke=${l.c} style=${{ color: l.c }}
      d=${`M${x1},${y1} C${mx},${y1} ${mx},${l.y} ${l.x},${l.y}`} />`;
  };

  // ---- the machine screen follows the picked box
  // a picked box: a node of the tree, or one of the entries PAD fills a folder with ({orig, of: its folder})
  function setSel(x) { selKey.current = x ? keyOf(x) : ""; setSelNow(x); }
  function pickIn(t, n) { selKey.current = fullName(t, pathOf(t, n) || []); setSelNow(n); }   // a box of a new layout
  const isSel = (x) => !!selKey.current && selKey.current === keyOf(x);
  const onShow = (cur) => { setRoPick(cur && cur.ro ? cur : null); setOwnPick(cur && cur.kind === "own" ? cur.name : null); if (cur && !cur.ro && (cur.of ? find(tree, cur.of) : find(tree, cur))) setSel(cur); };
  // a greyed branch clicked: the screen steps into its entry (a branch that opens more: opened)
  const roShow = (q) => {
    const fs = [q.root];
    let list = q.root.items;
    for (const k of q.path.slice(0, -1)) { fs.push(list[k]); list = list[k].items; }
    const last = q.path[q.path.length - 1];
    setSel(null);
    setNav(list[last].items.length ? { folders: [...fs, list[last]], i: 0 } : { folders: fs, i: last });
    setRoPick(list[last]);
    jumpTo(".pm-hero");
  };
  useEffect(() => {                                   // after a change: the same box in the new layout
    const was = selKey.current;
    if (!was) return;
    let again = null;
    (function walk(list) { for (const n of list) { if (fullOf(n) === was) again = n; const k = filledKids(n, m); if (k) for (const g of k) if (keyOf(g) === was) again = g; walk(n.items || []); } })(tree);
    if (again) show(again, true, true); else { setSel(null); setNav({ folders: [], i: 0 }); }
  }, [tree]);
  // Simon (2026-12-14: "I don't see the lists in the preview?"): a folder clicked on the map opens on the screen, so its
  // list (or its first step) shows; an entry shows picked in its folder
  const show = (x, quiet, keep) => {
    setSel(x);
    const node = x.of || x;
    const p = pathOf(tree, node);
    if (!p) return;
    const fs = p.slice(0, -1).map((_, j) => atPath(tree, p.slice(0, j + 1)));
    if (x.of) setNav({ folders: [...fs, x.of], i: Math.max(0, kidsOf(x.of, m).indexOf(x)) });
    else if (OPENS[x.kind] && !keep) setNav({ folders: [...fs, x], i: 0 });
    else {
      const parentList = fs.length ? kidsOf(fs[fs.length - 1], m).filter((n) => listed(n, m)) : [...own.map((n) => ({ name: n, kind: "own" })), ...tree.filter((n) => listed(n, m))];
      const i = parentList.indexOf(node);
      if (i >= 0) setNav({ folders: fs, i });
    }
    if (!quiet) jumpTo(".pm-hero");
  };
  // Simon (2026-12-14): "We can't edit names etc.. like we can in the service menu" - a name or help line changed on the
  // map or on the screen; a game mode's name and an entry's help kept on its folder by the entry's own name
  const renameGen = (g, text) => {
    const name = String(text || "").replace(/[/|]/g, " ").split(/\s+/).filter(Boolean).join(" ").toUpperCase().slice(0, 39);
    edit2(g.of, (_t, n) => { n.names = { ...(n.names || {}) }; if (!name || name === g.orig) delete n.names[g.orig]; else n.names[g.orig] = name; return null; });
  };
  const helpGen = (g, text) => {
    const help = String(text || "").replace(/\|/g, " ").replace(/\s+/g, " ").trim().slice(0, lim.help || 90);
    edit2(g.of, (_t, n) => { n.helps = { ...(n.helps || {}) }; if (help) n.helps[g.orig] = help; else delete n.helps[g.orig]; return null; });
  };
  const edits = {
    setOpts, optsNow,
    canName: (c) => !!c && !c.len && (c.kind === "mode" || (!c.of && !c.root && ["folder", "hold", "flipper", "modes", "coop"].includes(c.kind))),
    canHelp: (c) => !!c && !c.root && !c.len && (c.ownKey || c.coopKey || c.stepKey || c.of ? true : ["folder", "hold", "flipper", "modes", "coop"].includes(c.kind)),
    rename: (c, _f, v) => (c.ownKey ? call("attractmenu.set_game_text", c.ownKey, v)
      : c.coopKey ? setOpts({ coop_names: { ...(optsNow().coop_names || {}), [c.coopKey]: v } })
      : c.stepKey ? setStepText(c.stepKey, { name: nameOf(v, lim.name || 32) || c.name,   // co-op's other words stay
          ...(!((optsNow().step_text || {})[c.stepKey] || {}).phrases && c.defaults ? { phrases: c.defaults.slice(1), phrase_secs: c.defaults.map(() => 2) } : {}) })
      : c.of ? renameGen(c, v) : rename(c, v)),
    help: (c, _f, v) => (c.coopKey ? setOpts({ coop_hints: { ...(optsNow().coop_hints || {}), [c.coopKey]: String(v || "").toUpperCase().replace(/\|/g, " ").trim().slice(0, 42) } })
      : c.stepKey ? setStepText(c.stepKey, { help: String(v || "").replace(/\|/g, " ").replace(/\s+/g, " ").trim().slice(0, 42) })
      : c.ownKey ? setOwnText(c.ownKey, { help: String(v || "").replace(/\|/g, " ").replace(/\s+/g, " ").trim().slice(0, lim.help || 90) })
      : c.of ? helpGen(c, v) : setHelp(c, v)),
    // Simon (2026-12-15): the phrases a name line swaps with, and a folder's own helper text
    canPhrase: (c) => !!c && !c.root && !c.len && (c.ownKey || c.coopKey || c.stepKey || c.of ? true : ["folder", "hold", "flipper", "modes", "coop"].includes(c.kind)),
    phrases: (c, list, secs) => (c.coopKey ? setStepText(coopText(c), { phrases: list, phrase_secs: secs })
      : c.stepKey ? setStepText(c.stepKey, { phrases: list, phrase_secs: secs }, c.defaults ? c.name : "")
      : c.ownKey ? setOwnText(c.ownKey, { phrases: list, phrase_secs: secs }) : c.of
      ? edit2(c.of, (_t, n) => {
        n.entry_phrases = { ...(n.entry_phrases || {}) }; n.entry_phrase_secs = { ...(n.entry_phrase_secs || {}) };
        if (list.length) { n.entry_phrases[c.orig] = list; n.entry_phrase_secs[c.orig] = secs; }
        else { delete n.entry_phrases[c.orig]; delete n.entry_phrase_secs[c.orig]; }
        if (!Object.keys(n.entry_phrases).length) { delete n.entry_phrases; delete n.entry_phrase_secs; }
        return null;
      })
      : edit2(c, (t, n) => { if (list.length) { n.phrases = list; n.phrase_secs = secs; } else { delete n.phrases; delete n.phrase_secs; } pickIn(t, n); return null; })),
    caption: (c, v) => edit2(c, (_t, n) => { const w = nameOf(v, 16); if (w) n.caption = w; else delete n.caption; return null; }),
    words: (folder, k, v) => {
      const most = Object.fromEntries(((m.screen || {}).word_list || []).map(([kk, _w, n]) => [kk, n]));
      const t = String(v || "").replace(/\|/g, " ").toUpperCase().trim().slice(0, most[k] || 60);
      if (!folder || folder.root || !find(tree, folder)) return setOpts({ words: { ...words, [k]: t } });
      return edit2(folder, (_t, n) => { n.words = { ...(n.words || {}) }; if (t) n.words[k] = t; else delete n.words[k]; if (!Object.keys(n.words).length) delete n.words; return null; });
    },
  };

  // ---- drag and drop
  const howAt = (e, node) => {
    const r = e.currentTarget.getBoundingClientRect();
    const at = (e.clientY - r.top) / r.height;
    if (OPENS[node.kind] && at >= 0.3 && at <= 0.7) return "inside";
    return at < 0.5 ? "before" : "after";
  };
  const target = (to) => ({
    onDragOver: (e) => {
      if (!drag) return;
      e.preventDefault(); e.stopPropagation();
      const how = to === "root" ? "inside" : howAt(e, to);
      const bad = !!whyNot(to, how);
      if (!over || over.to !== to || over.how !== how || over.bad !== bad) setOver({ to, how, bad });
    },
    // Simon (2026-12-14: "there is a small amount of flicker"): crossing the box's own name or icon is no leaving
    // the map itself clears it when the pointer leaves the map (between two boxes the map sets the next one at once)
    onDragLeave: (e) => { if (!e.relatedTarget || !(e.relatedTarget.closest && e.relatedTarget.closest(".pm-board .mm"))) setOver(null); },
    onDrop: (e) => { e.preventDefault(); e.stopPropagation(); if (drag) drop(to, to === "root" ? "inside" : howAt(e, to)); setDrag(null); setOver(null); },
  });
  const ring = (to) => {
    const at = to === "root" ? "root" : fullOf(to);
    if (warning && warning.at === at && Date.now() - warning.n < 1400) return "deny";
    if (!drag) return "";
    if (drag.kind === "timeroff") return "";
    if (FIXED_KINDS[drag.kind]) return over && over.to === to ? (over.bad ? "deny-over" : "over") : fixedWhy(to) ? "" : "can";
    if (DOCK(drag.kind) && over && over.to === to) return over.bad ? "deny-over" : "over";
    if (LOZ[drag.kind] || drag.kind === "addback") return dragWhy(to) ? "full" : "can";
    if (over && over.to === to) return over.bad ? "deny-over" : over.how === "before" ? "over-before" : over.how === "after" ? "over-after" : "over";
    return !whyNot(to, "inside") || (to !== "root" && !whyNot(to, "before")) ? "can" : "full";
  };
  // Simon (2026-12-14: "if I drag "add a folder" to a folder in the tree it places it as a root folder"): let go on the
  // map's empty space, it goes into the branch under the pointer - the deepest folder to the left of the pointer whose
  // part of the map (it and all it holds) the pointer is beside - else at the end of PRACTICE
  // ... and a box's top and bottom zones reach NEAR px past its border, so the gap between two boxes is one box's or
  // the other's, never a dead strip where the target jumps away and back
  const NEAR = 10;
  const nearBox = (x, y) => {
    let best = null;
    const look = (node, bx, by, bw, bh) => {
      if (x < bx || x > bx + bw || y < by - NEAR || y > by + bh + NEAR) return;
      const d = y < by ? by - y : y > by + bh ? y - by - bh : 0;
      if (!best || d < best.d) best = { to: node, how: y < by + bh / 2 ? "before" : "after", d, inBox: d === 0 };
    };
    for (const q of nodes) look(q.node, colX[colOf(q.node)], q.y, colW[colOf(q.node)], MAP.pageH);
    for (const t of tiles) if (t.node) look(t.node, tileX, t.y, tW, MAP.tileH);
    return best && !best.inBox ? best : null;
  };
  const spaceAt = (x, y) => {
    const mine = drag && drag.kind === "node" ? drag.node : null;
    let best = null;
    for (const q of nodes) {
      const d = depthOf(q.node);
      if (x < colX[d + 1] || y < q.top - MAP.row / 2 || y >= q.bottom + MAP.row / 2) continue;
      if (FILLED[q.node.kind] || (mine && (mine === q.node || within(mine, q.node)))) continue;
      if (!best || d > depthOf(best)) best = q.node;
    }
    return best || "root";
  };
  // Simon (2026-12-14: "Can we "enhance" the effect a little so it is a little more obvious to the user?"): while
  // something is dragged, a label beside the box it would land by says where it goes - inside it, above it or below
  // it, or at the end of PRACTICE - or, in red, why it can't go there
  const dropTag = () => {
    if (!drag || !over) return null;
    const to = over.to;
    let x, y, name;
    if (to === "root") { x = colX[1]; y = pracY - 30; }
    else {
      const q = nodeAt.get(to);
      const t = q ? null : tiles.find((tt) => tt.node === to || tt.gen === to);
      if (!q && !t) return null;
      x = q ? colX[colOf(to)] : tileX;
      y = (q ? q.y : t.y) + (over.how === "after" && !DOCK(drag.kind) ? (q ? MAP.pageH : MAP.tileH) + 8 : -30);
      name = to.name;
    }
    const why = over.bad ? whyNot(to, over.how) : "";
    if (drag.kind === "timeroff") {
      return html`<div class="pm-drop-tag inside" style=${{ left: Math.max(0, x) + "px", top: Math.max(0, y) + "px" }}>⏱ Let go to take the timer off</div>`;
    }
    if (drag.kind === "addback" && !why) {
      return html`<div class="pm-drop-tag inside" style=${{ left: Math.max(0, x) + "px", top: Math.max(0, y) + "px" }}>↩ ${to === "root" ? "The start menu" : name || group} ends with a BACK step</div>`;
    }
    if (LOZ[drag.kind] && !why) {
      const had = to && typeof to === "object" && hasLoz(to, LOZ[drag.kind]);
      return html`<div class="pm-drop-tag inside end" style=${{ left: Math.max(0, x + tW) + "px", top: Math.max(0, y) + "px" }}>${drag.kind === "addhelp"
        ? (had ? "? Change " + name + "'s help text" : "? Give " + name + " help text")
        : (had ? "⟳ Change " + name + "'s alternative text" : "⟳ Give " + name + " alternative text")}</div>`;
    }
    if (drag.kind === "timer" && !why && to && OPENS[to.kind]) {
      return html`<div class="pm-drop-tag inside" style=${{ left: Math.max(0, x) + "px", top: Math.max(0, y) + "px" }}>⏱ Give the entries in ${name} a timer…</div>`;
    }
    if (drag.kind === "timer" && !why) {
      return html`<div class="pm-drop-tag inside end" style=${{ left: Math.max(0, x + tW) + "px", top: Math.max(0, y) + "px" }}>⏱ Give ${name} a timer</div>`;
    }
    const text = why || (to === "root" ? (tk ? "At the end of the start menu" : "At the end of the top folder")
      : over.how === "inside" ? `Inside ${name}`
      : `${over.how === "before" ? "Above" : "Below"} ${name}${depthOf(to) === 1 ? (tk ? ", on the start menu itself" : ", in the top folder") : ""}`);
    const end = to !== "root" && !nodeAt.get(to);         // an entry's label ends at the box's right edge
    return html`<div class=${cx("pm-drop-tag", why && "bad", over.how, end && "end")} style=${{ left: Math.max(0, end ? x + tW : x) + "px", top: Math.max(0, y) + "px" }}>
      ${why ? "✕ " : over.how === "inside" ? "↳ " : over.how === "before" ? "↑ " : over.how === "after" ? "↓ " : "→ "}${text}</div>`;
  };
  const grab = (what) => ({
    onDragStart: (e) => { e.dataTransfer.setData("text/plain", "x"); setDrag(what); },
    onDragEnd: () => { setDrag(null); setOver(null); },
  });
  const nameEl = (n, pre) => html`<${MapName} tip="Click to rename it." value=${n.name} placeholder=${n.name} max=${lim.name} editing=${edit === n}
    onEdit=${(on) => setEdit(on ? n : null)} onSave=${(v) => rename(n, v)} />${pre}`;

  const hold = (m.options || {}).hold || "both";
  const coopOn = scr.coop_on !== undefined ? !!scr.coop_on : (scr.coop_entries || []).length > 0;
  // Simon (2026-12-16): what an entry plays, picked on its box (an entry that plays a game has no timer)
  const setPlays = (n, v) => edit2(n, (_t, x) => {
    if (v) { x.kind = "coop"; x.game = v; x.coop_style = v === "comp" ? "normal" : x.coop_style || (GAME_OWN(v) ? "normal" : "ask"); delete x.times; }
    else { x.kind = "hold"; delete x.game; delete x.coop_style; }
    return null;
  });
  // the lozenges under a box: alternative text (orange ⟳, each phrase with its seconds) and help text (blue ?);
  // click one to edit it, × takes it off
  const lozEls = (x, left, top, w) => lozOf(x).map((what, k) => {
    const key = keyOf(x), open = loz && loz.key === key && loz.what === what;
    const cyc = what === "alt" ? (cycleOf(x) || [[x.name, 2]]) : null;
    const helpDef = what === "help" && !x.help && x.defHelp;   // the game's or co-op's own help line, not changed yet
    const coopOwn = (what === "alt" && x.defaults && !x.owned) || !!helpDef;   // their own words, not changed yet
    const text = what === "alt" ? (coopOwn ? "co-op's own: " : "") + cyc.map(([p, t]) => `${p} ${t}s`).join("  ·  ")
      : helpDef ? `${x.defBy === "game" ? "game's" : "co-op's"} own: ${x.defHelp}` : x.help || "";
    return html`<div key=${"z" + what + key} class=${cx("pm-loz", "pm-loz-" + what, open && "on", coopOwn && "pm-loz-def")}
        style=${{ left: left + "px", top: top + k * LOZ_H + "px", width: w + "px" }}
        title=${(helpDef ? "The help line the machine shows today. Click to write your own.\n" + text
          : coopOwn ? "Co-op's own words, as the machine shows them today. Click to change them.\n" + text
          : what === "alt" ? "Alternative text: the name line takes turns with these phrases, each for its own time, half a second blank between.\n" + text
          : "Help text, in small letters on the machine:\n" + text) + "\nClick to change it."}
        onClick=${(e) => { e.stopPropagation(); setLoz(open ? null : { key, what }); }}>
      <span class="pm-loz-i">${what === "alt" ? "⟳" : "?"}</span>
      <span class="pm-loz-t">${text || (what === "alt" ? "No phrases yet" : "No help text yet")}</span>
      ${coopOwn ? null : html`<button type="button" class="mm-x" title=${what === "alt" ? (x.defaults ? "Use co-op's own words again" : "Take the alternative text off") : "Take the help text off"}
        onClick=${(e) => { e.stopPropagation(); setLoz(null); if (what !== "alt") edits.help(x, null, ""); else if (x.stepKey && x.defaults) setStepText(x.stepKey, { name: "", phrases: [], phrase_secs: [] }); else if (x.stepKey) setStepText(x.stepKey, { phrases: [], phrase_secs: [] }); else edits.phrases(x, [], []); }}>×</button>`}
    </div>`;
  });
  // the open lozenge's editor, under it on the map
  const lozPop = () => {
    if (!loz) return null;
    let x = null, left = 0, top = 0;
    for (const q of nodes) if (keyOf(q.node) === loz.key) { x = q.node; left = colX[colOf(q.node)] + 14; top = q.y + MAP.pageH + 2; }
    for (const t of tiles) if (keyOf(t.gen || t.node) === loz.key) { x = t.gen || t.node; left = tileX + 14; top = t.y + MAP.tileH + 2; }
    for (const q of ownNodes) if (ownItem[q.own] && keyOf(ownItem[q.own]) === loz.key) { x = ownItem[q.own]; left = colX[1] + 14; top = q.y + MAP.pageH + 2; }
    for (const q of roNodes) if (stepItem[q.node.key] && keyOf(stepItem[q.node.key]) === loz.key) { x = stepItem[q.node.key]; left = colX[q.d + 1] + 14; top = q.y + MAP.pageH + 2; }
    for (const t of roTiles) if (stepItem[t.node.key] && keyOf(stepItem[t.node.key]) === loz.key) { x = stepItem[t.node.key]; left = tileX + 14; top = t.y + MAP.tileH + 2; }
    if (!x) return null;
    top += (lozOf(x).indexOf(loz.what) + 1) * LOZ_H + 2;
    const sc = m.screen || {};
    return html`<div class="pm-loz-pop" style=${{ left: Math.max(0, Math.min(left * fit, W * fit - 460)) + "px", top: top * fit + "px" }}
        onClick=${(e) => e.stopPropagation()} onMouseDown=${(e) => e.stopPropagation()}>
      ${loz.what === "alt"
        ? html`<${PhraseBox} sel=${x.edit || x} max=${x.kind === "mode" ? 39 : lim.name || 32} most=${sc.phrases_max || 2}
            swaps=${sc.swaps || [2, 3, 4, 5, 6, 7, 8, 9, 10]} gap=${sc.phrase_gap_ms || 500}
            onRename=${(v) => edits.rename(x, null, v)} onSave=${(list, secs) => edits.phrases(x, list, secs)} />`
        : html`<${HelpLine} sel=${x.helpEdit || x} max=${x.stepKey || x.coopKey ? sc.hint_room || 42 : lim.help || 90} room=${sc.hint_room || 42}
            startOpen=${!x.help} onSave=${(v) => edits.help(x, null, v)} />`}
      <div class="row"><${Button} size="sm" onClick=${() => setLoz(null)}>Done<//></div>
    </div>`;
  };
  const askEl = !ask ? null : ask.kind === "teamstyle" ? html`<${Modal} title=${`Switch ${ask.d.name} off for every team game?`} onClose=${() => setAsk(null)}
      footer=${html`<${Button} kind="ghost" onClick=${() => setAsk(null)}>Cancel<//>
        <${Button} kind="primary" onClick=${() => { const d = ask.d; setAsk(null); setStyleShown(d.group, d.style, false); }}>Switch it off<//>`}>
      <p>Co-op's styles are set for its team games together: <b>${ask.d.name}</b> goes from 2 VS 2, 2 VS 1 and 3 VS 1 at once.</p>
      <p class="small muted">Drag it back from Not used to switch it on again.</p>
    <//>` : ask.kind === "timer" ? html`<${Modal} title=${`Give the entries in ${ask.node.name} a timer?`} onClose=${() => setAsk(null)}
      footer=${html`<${Button} kind="ghost" onClick=${() => setAsk(null)}>Cancel<//>
        <${Button} kind="primary" onClick=${() => {
          const f = ask.node; setAsk(null);
          if (f.kind === "modes") edit2(f, (_t, x) => { x.times = { ...(x.times || {}) }; for (const g of timedKids(f)) x.times[g.orig] = TIMER_START; return x; });
          else edit2(f, (_t, x) => { for (const n of x.items || []) if (n.kind === "hold" && !(n.times || []).length) n.times = TIMER_START; return x; });
        }}>Give them a timer<//>`}>
      <p>A folder has no timer of its own: the timer goes on what it plays.</p>
      <p>These entries in <b>${ask.node.name}</b> get one, starting at 10, 5 and 1 minutes:</p>
      <ul class="mm-hit">${timedKids(ask.node).map((n) => html`<li key=${n.orig || n.name}><b>${n.name}</b></li>`)}</ul>
      <p class="small muted">Change each one's lengths on its ⏱ afterwards.</p>
    <//>` : html`<${Modal} title=${`Take these lengths off?`} onClose=${() => setAsk(null)}
      footer=${html`<${Button} kind="ghost" onClick=${() => setAsk(null)}>Cancel<//>
        <${Button} kind="primary" onClick=${() => { const n = ask.node; setAsk(null); remove(n); }}>Move it to Not used<//>`}>
      <p>This folder's lengths are what the player picks. Without them it has nothing to play.</p>
      <p>Move the whole folder to Not used instead? It is left off the card until you put it back.</p>
    <//>`;
  return html`<div>
    ${askEl}
    <${Card} cls="sm-board-card pm-board" title="Arrange the menu" sub="Drag a box to move it. Click a box to see it on the machine."
      extra=${html`<div class="row sm-jump">
        <${Button} size="sm" onClick=${() => back("undo", "redo")} disabled=${!hist.undo.length}
          title=${hist.undo.length ? "Undo the last change (Ctrl+Z)" : "Nothing to undo yet"}>↶ Undo<//>
        <${Button} size="sm" onClick=${() => back("redo", "undo")} disabled=${!hist.redo.length}
          title=${hist.redo.length ? "Redo the change you undid (Ctrl+Y)" : "Nothing to redo"}>↷ Redo<//>
        <${Button} size="sm" onClick=${() => call("attractmenu.save_layout")}
          title="Save this menu to a file, to use again or on another project.">Save layout…<//>
        <${Button} size="sm" onClick=${() => { remember(); call("attractmenu.load_layout"); }}
          title="Load a menu saved before.">Load layout…<//>
        <${Button} cls="sm-jump-btn" onClick=${() => jumpTo(".pm-hero")}
          title="Show the menu as the player will see it.">See it on the machine ↓<//>
        <${Button} size="sm" kind="ghost" icon="refresh" onClick=${() => { remember(); call("attractmenu.set_practice_layout", false); }}
          title="PAD's plain menu: only the folders PAD fills itself.">Automatic layout<//>
        <${Button} size="sm" kind="ghost" icon="list" cls=${m.example ? "sm-example-on" : ""}
          onClick=${() => { remember(); call("attractmenu.set_practice_layout", true); }}
          title=${(m.example ? "The menu is laid out as the example now. It is only an example: arrange it for your own card before a Write.\n\n" : "")
            + "Put an example menu on the map: a few training folders and the game's modes."}>Example layout<//>
        <${Button} size="sm" kind="ghost" icon="x" onClick=${() => { remember(); call("attractmenu.clear_layout"); }}
          title=${"Take every folder and entry off the map. Undo puts them back."}>Clear<//>
      </div>`}>
      <p class="small muted">${tk ? "The whole start menu, top to bottom as the machine lists it. STANDARD, COMPETITION and the challenges are entries like any other: pick what an entry plays on its box." : "The start menu's own entries first, then PRACTICE, top to bottom as the machine lists them."} Drop on the
        top or bottom edge of a box to put it above or below, or on the middle of a folder to put it inside. Click a name to
        rename it.</p>
      <div class="mm-warn-row" aria-live="polite">${warning ? html`<div key=${warning.n} class="mm-warn" role="alert">⚠ ${warning.text}</div>` : null}</div>
      <div class="mm-wrap">
        <div class="mm-scroll" ref=${fitRef}><div class="mm-fit" style=${{ width: W * fit + "px", height: H * fit + "px", position: "relative" }}><div class="mm" style=${{ width: W + "px", height: H + "px", transform: fit < 1 ? `scale(${fit})` : "", transformOrigin: "0 0" }}
            onDragLeave=${(e) => { if (!e.relatedTarget || !e.currentTarget.contains(e.relatedTarget)) setOver(null); }}
            onDragOver=${(e) => {
              if (!drag) return;
              e.preventDefault();
              const r = e.currentTarget.getBoundingClientRect();
              const near = nearBox((e.clientX - r.left) / fit, (e.clientY - r.top) / fit);
              const to = near ? near.to : spaceAt((e.clientX - r.left) / fit, (e.clientY - r.top) / fit);
              const how = near ? near.how : "inside";
              const bad = !!whyNot(to, how);
              if (!over || over.to !== to || over.how !== how || over.bad !== bad) setOver({ to, how, bad });
            }}
            onDrop=${(e) => {
              e.preventDefault();
              if (drag) {
                const r = e.currentTarget.getBoundingClientRect();
                const near = nearBox((e.clientX - r.left) / fit, (e.clientY - r.top) / fit);
                if (near) drop(near.to, near.how); else drop(spaceAt((e.clientX - r.left) / fit, (e.clientY - r.top) / fit), "inside");
              }
              setDrag(null); setOver(null);
            }}>
          <svg class="mm-wires" width=${W} height=${H} aria-hidden="true">
            ${lines.map((l) => wire(l, hotLines.size && !hotLines.has(l.key) ? "dim" : ""))}
          </svg>
          <svg class="mm-wires mm-hot" width=${W} height=${H} aria-hidden="true">
            ${lines.filter((l) => hotLines.has(l.key)).map((l) => wire(l, "hot"))}
          </svg>
          ${dropTag()}
          ${tk ? html`<div class=${cx("mm-node mm-root mm-r-machine pm-tk-root", ring("root"))} style=${{ left: "0px", top: rootY + "px", width: colW[1] + "px" }}
              title=${"The start menu. Players open it by holding both flipper buttons in attract. PAD draws all of it: what hangs from this box, top to bottom, is what the player steps through. Anything dropped here goes at the end."}
              onClick=${() => { setNav({ folders: [], i: 0 }); setSel(null); jumpTo(".pm-hero"); }} ...${target("root")} ...${hoverOn("root")}>
            ${/* Simon (2026-12-17: "Put the burger icon on it, make the border bolder and lets line things up properly") */""}
            ${/* Simon (2026-12-17: "make it the same vertical height as the other please"): one line, as a folder's box */""}
            <span class="pm-tk-head"><${Icon} name="list" /><b>Start menu</b>
              <${BackTag} on=${((m.options || {}).top_style || (m.options || {}).style) === "back"} onOff=${() => setOpts({ top_style: "step" })} />
              <${StyleChip} value=${(m.options || {}).top_style || (m.options || {}).style || "step"} top=${true} m=${m}
                onPick=${(v) => setOpts({ top_style: v })} />
              <span class="small mm-count" title="Entries and folders on the first screen">${tree.filter((n) => listed(n, m)).length}</span>
              <${SvcLink} links=${linksOf("root", m)} /></span>
          </div>` : html`<div class=${cx("mm-node mm-root mm-r-machine", ring("root"))} style=${{ left: "0px", top: rootY + "px", width: MAP.rootW + "px" }}
              title="The start menu. Players open it by holding both flipper buttons in attract. A folder dropped here goes at the end of the top folder."
              onClick=${() => { setNav({ folders: [], i: 0 }); setSel(null); jumpTo(".pm-hero"); }} ...${target("root")} ...${hoverOn("root")}>
            <b>Start menu</b>
            <span class="small">${own.length} entries + ${group}</span>
            <span class="small muted mm-path">Both flippers in attract</span>
          </div>`}
          ${tk ? null : html`<div class=${cx("mm-node mm-page pm-prac", ring("root"))} style=${{ left: colX[1] + "px", top: pracY + "px", width: colW[1] + "px", "--pc": "#e8862a" }}
              title="The top folder: everything you add goes in here. Click its name to change it. A folder dropped on it goes at the end."
              onClick=${() => { setNav({ folders: [], i: own.length }); setSel(null); jumpTo(".pm-hero"); }} ...${target("root")} ...${hoverOn("prac")}>
            <${FolderIcon} />
            <${MapName} tip="Click to rename it." value=${group} placeholder=${group} max=${16} editing=${edit === "prac"}
              onEdit=${(on) => setEdit(on ? "prac" : null)}
              onSave=${(v) => setOpts({ words: { ...words, group: v } })} />
            <${StyleChip} value=${(m.options || {}).style || "step"} top=${true} m=${m}
              onPick=${(v) => setOpts({ style: v })} />
            <span class="small mm-count">${tree.filter((n) => listed(n, m)).length}</span>
          </div>`}
          ${ownNodes.map((q) => {
            const sub = (scr.own_sub || {})[q.own];
            const ce = (scr.coop_entries || []).find((e) => !e.hidden && e.name === q.own);
            if (ce) {
              return html`<div key=${"own" + q.own} class=${cx("mm-node mm-page pm-own pm-coop", ownItem[q.own] && lozRing(ownItem[q.own]), ownPick === q.own && "pm-picked", denied("own:" + q.own))} draggable=${edit !== "coop:" + ce.key}
                  ...${ownItem[q.own] ? timerTarget(ownItem[q.own]) : {}} ...${hoverOn({ own: q.own })}
                  style=${{ left: colX[1] + "px", top: q.y + "px", width: colW[1] + "px", "--pc": ownColourOf(q.own) }}
                  title=${"One of co-op's entries. Click its name to rename it. Drag it to Not used to hide it. Set co-op up on Play options > Co-op & Teams."
                    + (q.obj.items.length ? "\nThe boxes beside it, in its colour, are its steps on the machine." : "")}
                  onClick=${() => { setNav({ folders: [], i: own.indexOf(q.own) }); setSel(null); setRoPick(null); jumpTo(".pm-hero"); }}
                  ...${grab({ kind: "coop", key: ce.key })}>
                <${Icon} name="coop" />
                <${MapName} tip="Click to rename it." value=${ce.name} placeholder=${ce.pad} max=${24} editing=${edit === "coop:" + ce.key}
                  onEdit=${(on) => setEdit(on ? "coop:" + ce.key : null)}
                  onSave=${(v) => setOpts({ coop_names: { ...(optsNow().coop_names || {}), [ce.key]: v } })} />
                ${q.obj.items.length ? html`<span class="small mm-count">${q.obj.items.length}</span>` : null}
                <button type="button" class="mm-x" onClick=${(e) => { e.stopPropagation(); xOwn(q.own, ce); }}
                  title="Move it to Not used. It stays off the start menu until you put it back.">×</button>
              </div>`;
            }
            const game = (scr.own_game || []).includes(q.own);   // Simon (2026-12-15): the game's own, movable
            const it = ownItem[q.own];
            const oRing = game && drag && LOZ[drag.kind] && it ? (over && over.to && over.to.ownKey === it.ownKey ? (over.bad ? "deny-over" : "over") : dragWhy(it) ? "full" : "can")
              : !game || !drag || (drag.kind !== "gown" && drag.kind !== "gownoff") ? ""
              : over && over.to === "own:" + q.own ? (over.bad ? "deny-over" : over.how === "before" ? "over-before" : "over-after") : "can";
            return html`<div key=${"own" + q.own} class=${cx("mm-node mm-page pm-own", oRing, drag && drag.kind === "gown" && drag.name === q.own && "dragging", ownPick === q.own && "pm-picked", denied("own:" + q.own))}
                style=${{ left: colX[1] + "px", top: q.y + "px", width: colW[1] + "px", "--pc": ownColourOf(q.own) }}
                draggable=${game && edit !== "gown:" + q.own}
                title=${(scr.coop || []).includes(q.own)
                  ? "One of co-op's entries. Set co-op up on Play options > Co-op & Teams."
                  : "One of the game's own entries. Drag it above or below another of them to move it, or to Not used to hide it."
                    + (q.obj.items.length ? "\nThe boxes beside it, in its colour, are what it opens on the machine." : "")}
                onClick=${() => { setNav({ folders: [], i: own.indexOf(q.own) }); setSel(null); setRoPick(null); jumpTo(".pm-hero"); }}
                ...${game ? grab({ kind: "gown", name: q.own }) : {}} ...${game ? ownTarget(q.own) : {}} ...${hoverOn({ own: q.own })}>
              ${game ? html`<span class="mm-grip" aria-hidden="true">⠿</span>` : html`<${Icon} name="coop" />`}
              ${game && (m.game_text || {})[q.own] ? html`<${MapName} tip="Click to rename it." value=${gtx(q.own)} placeholder=${gtx(q.own)} max=${(m.game_text[q.own] || {}).most || 16}
                  editing=${edit === "gown:" + q.own} onEdit=${(on) => setEdit(on ? "gown:" + q.own : null)}
                  onSave=${(v) => call("attractmenu.set_game_text", q.own, v)} />` : html`<span class="mm-name">${gtx(q.own)}</span>`}
              ${sub ? html`<span class="small muted pm-own-sub">${gtx(sub)}</span>` : null}
              ${game && (scr.own_folders || {})[q.own] ? html`<${StyleChip} value="game" m=${m} game=${true}
                onPick=${(v) => { if (v !== "game") ownToFolder(q.own, v); }} />` : null}
              ${q.obj.items.length ? html`<span class="small mm-count">${q.obj.items.length}</span>` : null}
              ${game ? html`<button type="button" class="mm-x" onClick=${(e) => { e.stopPropagation(); xOwn(q.own); }}
                title="Move it to Not used. It stays off the start menu until you put it back.">×</button>` : null}
            </div>`;
          })}
          ${roNodes.map((q) => html`<div key=${"ro" + q.key} class=${cx("mm-node mm-page mm-sub pm-ro", stepItem[q.node.key] && "pm-ed", roPick === q.node && "pm-picked", stepItem[q.node.key] && lozRing(stepItem[q.node.key]), roRing(q.node), denied("ro:" + q.node.key))}
              style=${{ left: colX[q.d + 1] + "px", top: q.y + "px", width: colW[q.d + 1] + "px", "--pc": ownColourOf(q.root.name) }}
              title=${q.node.tip + (stepItem[q.node.key] ? (q.node.key.startsWith("chal/") ? CHAL_TIP : STEP_TIP) : "")} onClick=${() => roShow(q)} ...${roTarget(q.node, stepItem[q.node.key])}
              draggable=${edit !== "ro:" + q.node.key} ...${grab(roGrab(q.node))} ...${hoverOn({ ro: q.node })}>
            <${FolderIcon} />${roName(q.node)}
            <span class="pm-chip pm-chip-step" title=${"Co-op shows this one at a time on its own screen. It has no style box: styles are for the folders you make."}>Co-op step</span>
            <span class="small mm-count">${q.node.items.length}</span>
            <button type="button" class="mm-x" onClick=${(e) => { e.stopPropagation(); xRo(q.node); }} title="Move it to Not used, if co-op allows it.">×</button>
          </div>`)}
          ${roTiles.map((t) => html`<div key=${"rt" + t.key} class=${cx("mm-tile pm-ro", stepItem[t.node.key] && "pm-ed", roPick === t.node && "pm-picked", stepItem[t.node.key] && lozRing(stepItem[t.node.key]), roRing(t.node), denied("ro:" + t.node.key))}
              style=${{ left: tileX + "px", top: t.y + "px", width: tW + "px", "--pc": ownColourOf(t.root.name) }}
              title=${t.node.tip + (stepItem[t.node.key] ? (t.node.key.startsWith("chal/") ? CHAL_TIP : STEP_TIP) : "")} onClick=${() => roShow(t)} ...${roTarget(t.node, stepItem[t.node.key])}
              draggable=${edit !== "ro:" + t.node.key} ...${grab(roGrab(t.node))} ...${hoverOn({ ro: t.node })}>
            <${Icon} name="play" />${roName(t.node)}
            <button type="button" class="mm-x" onClick=${(e) => { e.stopPropagation(); xRo(t.node); }} title="Move it to Not used, if the game or co-op allows it.">×</button>
          </div>`)}
          ${nodes.map((q) => {
            const n = q.node, d = depthOf(n), col = colOf(n), bad = problems[fullOf(n)];
            const count = kidsOf(n, m).filter((x) => !x.kind || x.kind === "time" || x.kind === "mode" || listed(x, m)).length;
            return html`<div key=${"p" + fullOf(n)} draggable=${edit !== n}
                class=${cx("mm-node mm-page", d > 1 && "mm-sub", ring(n), flash === n && "flash", isSel(n) && "pm-picked", bad && "pm-bad", !listed(n, m) && "pm-unlisted")}
                style=${{ left: colX[col] + "px", top: q.y + "px", width: colW[col] + "px", "--pc": q.c }}
                title=${bad || (!listed(n, m) ? "It is empty, so the machine does not show it." : KIND_TIP[n.kind])}
                onClick=${() => show(n)} ...${grab({ kind: "node", node: n })} ...${target(n)} ...${hoverOn({ node: n })}>
              <${FolderIcon} />
              ${nameEl(n)}
              ${n.kind === "flipper" ? html`<${TimeChip} times=${n.times && n.times.length ? n.times : [10, 5, 1]} dragOff=${offTimer({ node: n })}
                tip="The practice lengths in minutes. The player picks one on the machine."
                onSave=${(list) => edit2(n, (_t, x) => { if (list.length) x.times = list; else delete x.times; return null; })} />` : null}
              ${n.caption && d === 1 && !tk ? html`<span class="pm-chip pm-chip-cap" title="Its own big word on the start menu. Click the folder, then the word on the machine screen, to change it.">${n.caption}</span>` : null}
              ${Object.keys(n.words || {}).length ? html`<span class="pm-chip pm-chip-help" title=${"This folder has its own button help. The folders inside it use it too, unless they have their own. Open the folder on the machine screen to change it."}>own help</span>` : null}
              ${(n.phrases || []).length ? html`<span class="pm-chip pm-chip-cyc" title=${[n.name, ...n.phrases].join("\n")}>⟳ ${n.phrases.length + 1}</span>` : null}
              <${BackTag} on=${n.style === "back"} onOff=${() => edit2(n, (_t, x) => { x.style = "step"; return null; })} />
              <${SvcLink} links=${linksOf(n, m)} />
              <${StyleChip} value=${n.style || (m.options || {}).style || "step"} m=${m} game=${!!n.from}
                onPick=${(v) => (v === "game" ? folderToOwn(n) : edit2(n, (_t, x) => { if (v) x.style = v; else delete x.style; return null; }))} />
              <span class="small mm-count" title="What it holds">${count}</span>
              <button type="button" class="mm-x" onClick=${(e) => { e.stopPropagation(); remove(n); }}
                title="Move it, and all it holds, to Not used. It stays off the card until you put it back.">×</button>
            </div>`;
          })}
          ${tiles.map((t) => {
            const style = { left: tileX + "px", top: t.y + "px", width: tW + "px", "--pc": t.parent ? t.c : ROOT_COLOUR };
            if (t.gen) {
              const g = t.gen;
              const tRing = warning && warning.at === keyOf(g) && Date.now() - warning.n < 1400 ? "deny"
                : drag && !DOCK(drag.kind) && over && over.to === g && over.bad ? "deny-over"
                : drag && (drag.kind === "timer" || LOZ[drag.kind]) ? (over && over.to === g ? (over.bad ? "deny-over" : "over") : dragWhy(g) ? "full" : "can") : "";
              return html`<div key=${t.id} class=${cx("mm-tile fixed", isSel(g) && "pm-picked", drag && drag.g === g && "dragging", tRing)} style=${style}
                  draggable=${edit !== keyOf(g)}
                  title=${(g.kind === "mode" ? "One of the game's own modes. Click its name to rename it." : "A flipper practice length. PAD names it.")
                    + " Drag it to Not used to leave it off the card."}
                  onClick=${() => show(g)} ...${grab({ kind: "gen", g })} ...${timerTarget(g)} ...${hoverOn({ gen: t })}>
                <${Icon} name="play" />
                ${g.kind === "mode" ? html`<${MapName} tip="Click to rename it." value=${g.name} placeholder=${g.name} max=${39} editing=${edit === keyOf(g)}
                    onEdit=${(on) => setEdit(on ? keyOf(g) : null)} onSave=${(v) => renameGen(g, v)} />`
                  : html`<span class="mm-name">${g.name}</span>`}
                ${(g.phrases || []).length ? html`<span class="pm-chip pm-chip-cyc" title=${[g.name, ...g.phrases].join("\n")}>⟳ ${g.phrases.length + 1}</span>` : null}
                <${SvcLink} links=${linksOf(t.parent, m)} />
                <button type="button" class="mm-x" onClick=${(e) => { e.stopPropagation(); toUnusedD({ kind: "gen", g }); }}
                  title="Move it to Not used. It stays off the card until you put it back.">×</button>
                ${g.kind === "mode" && (g.times || []).length ? html`<${TimeChip} times=${g.times} canClear dragOff=${offTimer({ gen: g })} open=${timerOpen === keyOf(g)} onOpened=${() => setTimerOpen(null)}
                  tip="This mode has a timer: a ball save for the time the player picks."
                  onSave=${(list) => edit2(g.of, (_t, x) => { x.times = { ...(x.times || {}) }; if (list.length) x.times[g.orig] = list; else delete x.times[g.orig]; if (!Object.keys(x.times).length) delete x.times; return null; })} />` : null}
              </div>`;
            }
            const n = t.node, bad = problems[fullOf(n)];
            return html`<div key=${t.id} draggable=${edit !== n}
                class=${cx("mm-tile", flash === n && "flash", drag && drag.node === n && "dragging", ring(n), isSel(n) && "pm-picked", bad && "pm-bad")}
                style=${style} title=${bad || (n.kind === "coop" ? KIND_TIP.coop : (n.times || []).length ? "A timed practice: the player picks a length and gets a ball save for it." : KIND_TIP.hold)}
                onClick=${() => show(n)} ...${grab({ kind: "node", node: n })} ...${target(n)} ...${hoverOn({ node: n })}>
              <span class="mm-grip" aria-hidden="true">⠿</span>
              ${nameEl(n)}
              ${(n.phrases || []).length ? html`<span class="pm-chip pm-chip-cyc" title=${"Its name line swaps between:\n" + [n.name, ...n.phrases].join("\n")}>⟳ ${n.phrases.length + 1}</span>` : null}
              ${n.kind === "coop" || n.kind === "hold" ? html`<${PlaysPick} n=${n} scr=${scr} coopOn=${coopOn} onPlays=${(v) => setPlays(n, v)}
                onStyle=${(v) => edit2(n, (_t, x) => { x.coop_style = v; return null; })} />` : null}
              ${(n.times || []).length ? html`<${TimeChip} times=${n.times} canClear dragOff=${offTimer({ node: n })} open=${timerOpen === keyOf(n)} onOpened=${() => setTimerOpen(null)}
                tip="A timed practice: a game with a ball save for the time the player picks."
                onSave=${(list) => edit2(n, (_t, x) => { if (list.length) x.times = list; else delete x.times; return null; })} />` : null}
              <${SvcLink} links=${linksOf(n, m)} />
              <button type="button" class="mm-x" onClick=${(e) => { e.stopPropagation(); remove(n); }} title="Move it to Not used. It stays off the card until you put it back.">×</button>
            </div>`;
          })}
          ${nodes.map((q) => lozEls(q.node, colX[colOf(q.node)] + 14, q.y + MAP.pageH + 2, colW[colOf(q.node)] - 14))}
          ${ownNodes.filter((q) => ownItem[q.own]).map((q) => lozEls(ownItem[q.own], colX[1] + 14, q.y + MAP.pageH + 2, colW[1] - 14))}
          ${roNodes.filter((q) => stepItem[q.node.key]).map((q) => lozEls(stepItem[q.node.key], colX[q.d + 1] + 14, q.y + MAP.pageH + 2, colW[q.d + 1] - 14))}
          ${roTiles.filter((t) => stepItem[t.node.key]).map((t) => lozEls(stepItem[t.node.key], tileX + 14, t.y + MAP.tileH + 2, tW - 14))}
          ${tiles.map((t) => lozEls(t.gen || t.node, tileX + 14, t.y + MAP.tileH + 2, tW - 14))}
        </div>${lozPop()}</div></div>
        <div class="mm-side pm-dock">
          ${/* Simon (2026-12-15: "Lets reduce the panels (within reason) remove any text that can be"): one Add box, each
             item a small chip in two columns, what it does in its tooltip; Not used below it, the dock kept in view */""}
          <div class="mm-pool pm-add">
            <div class="mm-pool-hd"><b>Add</b> <span class="small muted" title=${`Entries used, of the most the machine can show.`}>${entries}/${lim.entries}</span></div>
            <div class="pm-add-grid">
              <div class=${cx("mm-node mm-new pm-new-folder pm-chipnew", drag && drag.kind === "new" && drag.what === "folder" && "dragging")} draggable=${true}
                  title="A new folder. Drop it on a folder's middle to put it inside, on its top or bottom edge to put it above or below."
                  ...${grab({ kind: "new", what: "folder" })}><${FolderIcon} /> Folder</div>
              <div class=${cx("mm-node mm-new pm-new-entry pm-chipnew", drag && drag.kind === "new" && drag.what === "hold" && "dragging")} draggable=${true}
                  title=${tk ? "A new entry. Drop it anywhere on the map, then pick what it plays on its box: the game's own Standard, Competition or a challenge, or a co-op or team game."
                    : "A new entry. Drop it on a folder, then pick what it plays on its box: a co-op or team game, the game's own Standard or a challenge."}
                  ...${grab({ kind: "new", what: "hold" })}>+ Entry</div>
              <div class=${cx("mm-node mm-new pm-new-timer pm-chipnew", drag && drag.kind === "timer" && "dragging")} draggable=${true}
                  title="A timer. Drop it on an entry or a game mode: the player picks a length and gets a ball save for it. On a folder it asks to time everything in it."
                  ...${grab({ kind: "timer" })}>⏱ Timer</div>
              <div class=${cx("mm-node mm-new pm-new-back pm-chipnew", drag && drag.kind === "addback" && "dragging")} draggable=${true}
                  title="A BACK step. Drop it on a folder shown as Step, or on the Start menu box: it gets a last step that goes back a level. The × on its BACK tag takes it off again."
                  ...${grab({ kind: "addback" })}>↩ BACK</div>
              <div class=${cx("mm-node mm-new pm-new-alt pm-chipnew", drag && drag.kind === "addalt" && "dragging")} draggable=${true}
                  title="Alternative text. Drop it on a box: its name takes turns with up to 2 more phrases, each shown for 2 to 10 seconds."
                  ...${grab({ kind: "addalt" })}>⟳ Alt text</div>
              <div class=${cx("mm-node mm-new pm-new-help pm-chipnew", drag && drag.kind === "addhelp" && "dragging")} draggable=${true}
                  title="Help text. Drop it on a box: its help shows in small letters under it on the machine."
                  ...${grab({ kind: "addhelp" })}>? Help</div>
              ${padFree.map((f) => html`<div key=${f.kind} class="mm-node mm-new pm-chipnew pm-padfree" draggable=${true}
                  title=${`${f.tip} It is not on the map, so PAD puts it at the end of the start menu. Drag it where you want it.`}
                  ...${grab({ kind: "pad", what: f.kind })}><${FolderIcon} /> ${f.name}</div>`)}
            </div>
          </div>
          <div class=${cx("mm-pool mm-off", ring("unused"))} ...${target("unused")}
              title="Drop anything here to leave it off the card. Drag it back onto the map to use it again.">
            <div class="mm-pool-hd"><b>Not used</b> <span class="small muted">${unused.length + offGen.length + offOwnOf().length + (scr.coop_entries || []).filter((e) => e.hidden).length + (scr.styles_off || []).length + ((scr.own_hidden || []).includes("CHALLENGE") ? 0 : (scr.chal_hide || []).length)}</span></div>
            ${unused.map((u, k) => html`<div key=${"u" + k} class="mm-tile in-off" draggable=${true} style=${{ "--pc": OFF_COLOUR }}
                title=${u.kind === "folder" ? "A folder, with what is in it. Drag it onto the map to use it again."
                  : FILLED[u.kind] ? "A folder PAD fills. Drag it onto the map to use it again."
                  : "An entry. Drag it onto the map to use it again."}
                ...${grab({ kind: "unused", node: u })}>
              ${OPENS[u.kind] ? html`<${FolderIcon} />` : html`<span class="mm-grip" aria-hidden="true">⠿</span>`}
              <span class="mm-name">${u.name}</span>
              ${u.kind === "folder" && (u.items || []).length ? html`<span class="small muted">${u.items.length}</span>` : null}
              ${FILLED[u.kind] ? null : html`<button type="button" class="mm-x" onClick=${(e) => { e.stopPropagation(); forget(u); }}
                title="Delete it, and all it holds. Undo puts it back.">×</button>`}
            </div>`)}
            ${(scr.styles_off || []).map(([g, st]) => html`<div key=${"so" + g + st} class="mm-tile in-off" draggable=${true} style=${{ "--pc": OFF_COLOUR }}
                title=${"A co-op style that is switched off. Drag it onto the map to switch it on."}
                ...${grab({ kind: "styleon", group: g, style: st })}>
              <span class="mm-grip" aria-hidden="true">⠿</span><span class="mm-name">${GROUP_WORD[g]} ${st.toUpperCase()}</span></div>`)}
            ${((scr.own_hidden || []).includes("CHALLENGE") ? [] : scr.chal_hide || []).map((ix) => html`<div key=${"ch" + ix} class="mm-tile in-off" draggable=${true} style=${{ "--pc": OFF_COLOUR }}
                title=${"A challenge left off the start menu. Drag it onto the map to show it again."}
                ...${grab({ kind: "chalon", index: ix })}>
              <span class="mm-grip" aria-hidden="true">⠿</span><span class="mm-name">${(scr.chal_names || {})[ix] || "CHALLENGE " + ix}</span></div>`)}
            ${offOwnOf().map((name) => html`<div key=${"go" + name} class="mm-tile in-off" draggable=${true} style=${{ "--pc": OFF_COLOUR }}
                title=${"One of the game's own entries, hidden. Drag it onto the map to show it again."}
                ...${grab({ kind: "gownoff", name })}>
              <span class="mm-grip" aria-hidden="true">⠿</span><span class="mm-name">${gtx(name)}</span></div>`)}
            ${(scr.coop_entries || []).filter((e) => e.hidden).map((e) => html`<div key=${"c" + e.key} class="mm-tile in-off" draggable=${true} style=${{ "--pc": OFF_COLOUR }}
                title=${"One of co-op's entries, hidden. Drag it onto the map to show it again."}
                ...${grab({ kind: "coopoff", key: e.key })}>
              <${Icon} name="coop" /><span class="mm-name">${e.name}</span></div>`)}
            ${offGen.map((g) => html`<div key=${"g" + g.of.name + g.orig} class="mm-tile in-off" draggable=${true} style=${{ "--pc": OFF_COLOUR }}
                title=${"Left out of the folder PAD fills. Drag it onto the map to put it back."}
                ...${grab({ kind: "genoff", of: g.of, orig: g.orig })}>
              <${Icon} name="play" /><span class="mm-name">${g.name}</span>
            </div>`)}
          </div>
        </div>
      </div>
    <//>
    <${Card} cls="sm-hero pm-hero" title="On the machine"
        extra=${html`<${Button} cls="sm-jump-btn" onClick=${() => jumpTo(".pm-board")} title="Back up to the map.">↑ Back to the map<//>`}>
      <div class="pm-hero-row">
        <${StartScreen} m=${m} tree=${tree} nav=${nav} setNav=${setNav} onShow=${onShow} edits=${edits} />
        ${sel && edits.canPhrase(sel) ? html`<${PhraseBox} sel=${sel} max=${sel.kind === "mode" ? 39 : lim.name || 32} most=${(m.screen || {}).phrases_max || 2}
          swaps=${(m.screen || {}).swaps || [2, 3, 4, 5, 6, 7, 8, 9, 10]} gap=${(m.screen || {}).phrase_gap_ms || 500}
          onRename=${(v) => edits.rename(sel, null, v)} onSave=${(list, secs) => edits.phrases(sel, list, secs)} />` : null}
        ${sel && edits.canHelp(sel) ? html`<${HelpLine} sel=${sel} max=${lim.help || 90} room=${(m.screen || {}).hint_room || 42} onSave=${(v) => edits.help(sel, null, v)} />` : null}
        <${FolderWords} m=${m} folders=${nav.folders} group=${tk ? "the start menu" : group}
          style=${(nav.folders.length && nav.folders[nav.folders.length - 1].style) || (m.options || {}).style || "step"}
          onSave=${(f, k, v) => edits.words(f, k, v)} />
      </div>
    <//>
  </div>`;
}
