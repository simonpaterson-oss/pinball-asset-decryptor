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
import { html, useState, useEffect, useRef, Button, Card, Icon, Seg, call, cx } from "../core/ui.js";
import { PAGE_COLOURS, FolderIcon, MapName, jumpTo, nameWidth } from "./svcmenu.js";

const COLOURS = ["#e0a030", "#4aa3df", "#5cc08a", "#d46aa4", "#a688e6", "#e2775c", "#3fb8b0", "#c9c04a"];
const COL = 44, ROW = 38, NODE_W = 270, NODE_H = 30, ROOT_W = 220;   // a level is indented COL under its folder
const FILLED = { flipper: true, modes: true };
const OPENS = { folder: true, flipper: true, modes: true };   // Action opens these
const KIND_TIP = {
  folder: "A folder. On the machine, Action opens it.",
  hold: "Shown on the start menu, but not set up yet. Start on it begins a normal game.",
  flipper: "PAD puts Flipper Techniques' lengths in this folder. Move or rename it. It can't be removed.",
  modes: "PAD puts the game's own modes in this folder. Move or rename it. It can't be removed.",
};

const nameOf = (t, max) => String(t || "").replace(/[/|]/g, " ").split(/\s+/).filter(Boolean).join(" ").toUpperCase().slice(0, max);
const copy = (t) => JSON.parse(JSON.stringify(t || []));

// the entries PAD puts in a filled folder (what the machine lists in it)
function filledKids(node, m) {
  if (node.kind === "flipper") return m.flipper ? (m.minutes || []).map((n) => ({ name: n, kind: "time" })) : [];
  if (node.kind === "modes") return (m.modes || []).map((n) => ({ name: n, kind: "mode" }));
  return null;
}
// the machine lists only what has something to start or show in it
function listed(node, m) {
  if (node.kind === "hold") return true;
  const kids = filledKids(node, m);
  if (kids) return kids.length > 0;
  return (node.items || []).some((n) => listed(n, m));
}
function kidsOf(node, m) {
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
function StartScreen({ m, tree, nav, setNav, onShow }) {
  const scr = m.screen || {};
  const opts = m.options || { style: "step", top: "steps" };
  const asList = opts.style === "list";
  const backs = opts.style !== "step";
  const own = (scr.own || []).map((n) => ({ name: n, kind: "own" }));
  const [said, setSaid] = useState("");
  // List with one PRACTICE entry: the folders sit in a folder of their own
  const root = useRef(null);
  if (!root.current || root.current.items !== tree) root.current = { name: m.root || "PRACTICE MENU", kind: "folder", items: tree, root: true };
  const topTree = asList && opts.top === "one" ? [root.current] : tree;
  const backRow = { name: scr.back || "BACK", kind: "back" };
  const levelOf = (folders) => {
    if (!folders.length) return [...own, ...topTree.filter((n) => listed(n, m)), ...(backs ? [backRow] : [])];
    const f = folders[folders.length - 1];
    const kids = kidsOf(f, m).filter((n) => !n.kind || n.kind === "time" || n.kind === "mode" || listed(n, m));
    return backs ? [...kids, backRow] : kids;           // Step through with BACK and the List: every level ends with BACK
  };
  const inList = asList && nav.folders.length > 0;
  const list = levelOf(nav.folders);
  const i = Math.min(nav.i, Math.max(0, list.length - 1));
  const cur = list[i];
  const up = () => {                                    // one level up, the folder just left picked
    const outer = nav.folders.slice(0, -1);
    return setNav({ folders: outer, i: Math.max(0, levelOf(outer).indexOf(nav.folders[nav.folders.length - 1])) });
  };
  const back = () => {                                  // BACK: up a level; at the top, the start menu's own entries
    if (nav.folders.length) return up();
    if (cur && cur.kind === "own") return null;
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
  const opens = !!cur && OPENS[cur.kind];
  const action = () => {
    setSaid("");
    if (cur && cur.kind === "back") return back();
    if (opens) setNav({ folders: [...nav.folders, cur], i: 0 });
    return null;
  };
  const bothHeld = () => { setSaid(""); back(); };
  const start = () => {
    if (!cur) return;
    setSaid(cur.kind === "own" ? `Starts a ${cur.name.toLowerCase()} game.`
      : cur.kind === "time" ? `Starts Flipper Techniques for ${cur.name.toLowerCase()}.`
      : cur.kind === "mode" ? `Starts a practice game of ${cur.name}.`
      : "Starts a normal game. Start always starts a game.");
  };
  useEffect(() => { if (onShow && cur && cur.kind !== "back" && !cur.root) onShow(cur); }, [cur]);
  const key = (e) => {
    const k = { ArrowLeft: () => step(-1), ArrowRight: () => step(1), ArrowUp: action, Enter: start, ArrowDown: bothHeld }[e.key];
    if (k) { e.preventDefault(); k(); }
  };
  const top = !cur ? "" : cur.kind === "own" ? cur.name : scr.group;
  const second = !cur || cur.kind === "own" ? "" : cur.name;
  const hint = !cur ? "" : `${scr.change} / ${opens ? scr.open : cur.kind === "hold" ? scr.hold
    : cur.kind === "back" ? scr.goback || "ACTION TO GO BACK" : scr.pick}`;
  // the List as runtime draws it (pad_mode_runtime.c flist_show): PRACTICE / folders, 5 rows around the pick
  let listView = null;
  if (inList) {
    const rows = Math.min(list.length, scr.rows || 10);
    let first = i - Math.floor(rows / 2);
    if (first > list.length - rows) first = list.length - rows;
    if (first < 0) first = 0;
    const heads = nav.folders.filter((f) => !f.root).map((f) => f.name);
    const help = scr.help || {};
    const kindOf = (n) => (n.kind === "back" || n.kind === "hold" ? n.kind : OPENS[n.kind] ? "folder" : "entry");
    const entries = list.length - 1;
    const anyHelp = list.some((n) => n.help);
    // Simon (2026-12-14): as pad_mode_runtime.c flist_show draws it - a panel with its heading, an icon column, a
    // folder's count, arrows and a bar when it scrolls, the picked row's help in its own box, the buttons' help
    const scrolls = list.length > rows;
    const icon = (kd) => (kd === "folder" ? html`<${Icon} name="folder" />` : kd === "entry" ? html`<${Icon} name="play" />`
      : kd === "back" ? html`<${Icon} name="undo" />` : html`<span class="pm-l-ring"></span>`);
    const countOf = (n) => (OPENS[n.kind] ? kidsOf(n, m).filter((x) => !x.kind || x.kind === "time" || x.kind === "mode" || listed(x, m)).length : 0);
    const cols = scr.colors || {};
    const vars = Object.keys(cols).map((k) => `--c-${k}:${cols[k]}`).join(";");
    listView = html`<div class="pm-list" style=${vars}><div class="pm-panel" style=${`width:${scr.width || 75}cqw;--t:${(scr.text || 100) / 100}`}>
      <div class="pm-l-head"><span class="pm-l-path">${["PRACTICE", ...heads].join(" / ")}</span>
        <span class="pm-l-count">${i < entries ? `${i + 1} OF ${entries}` : ""}</span></div>
      <div class="pm-l-arrow">${scrolls && first > 0 ? html`<${Icon} name="up" />` : null}</div>
      <div class="pm-l-body">
        <div class="pm-l-rows">${list.slice(first, first + rows).map((n, k) => {
          const kd = kindOf(n);
          const c = kd === "folder" ? countOf(n) : 0;
          return html`<div key=${k} class=${cx("pm-l-row", "pm-l-" + kd, first + k === i && "on")}>
            <span class="pm-l-ic">${icon(kd)}</span><span class="pm-l-name">${n.name}</span>
            ${c ? html`<span class="pm-l-n">${c}</span>` : null}</div>`;
        })}</div>
        ${scrolls ? html`<div class="pm-l-bar"><div style=${`height:${(100 * rows) / list.length}%;margin-top:${(100 * first) / list.length}%`}></div></div>` : null}
      </div>
      <div class="pm-l-arrow">${scrolls && first + rows < list.length ? html`<${Icon} name="down" />` : null}</div>
      ${anyHelp ? html`<div class="pm-l-text">${(cur && cur.help) || ""}</div>` : null}
      <div class="pm-l-help">${help[kindOf(cur)] || ""}</div>
    </div></div>`;
  }
  return html`<div class="pm-screen-wrap">
    <div class="pm-screen" tabindex="0" onKeyDown=${key} title="Click here, then use the arrow keys: Left and Right are the flippers, Up is Action, Enter is Start, Down holds both flippers for 1 second.">
      <div class="pm-s-title">${scr.title}</div>
      <div class="pm-s-group">${inList ? "" : top}</div>
      <div class="pm-s-entry">${inList ? "" : second}</div>
      <div class="pm-s-hint">${inList ? "" : hint}</div>
      ${listView}
    </div>
    <div class="pm-pad">
      <${Button} size="sm" icon="left" onClick=${() => step(-1)} title=${inList ? "The left flipper button: the row above." : "The left flipper button: the entry before."}>Left flipper<//>
      <${Button} size="sm" onClick=${action} disabled=${!opens && !(cur && cur.kind === "back")}
        title=${cur && cur.kind === "back" ? "The Action button: back up a level." : opens ? "The Action button: opens this folder." : "The Action button opens folders only."}>Action<//>
      <${Button} size="sm" onClick=${start} title="The Start button: starts what is shown. On a folder, BACK or an entry that is not set up yet, it starts a normal game.">Start<//>
      <${Button} size="sm" iconRight="right" onClick=${() => step(1)} title=${inList ? "The right flipper button: the row below." : "The right flipper button: the next entry."}>Right flipper<//>
    </div>
    ${opts.hold !== "none" ? html`<div class="pm-pad"><${Button} size="sm" onClick=${bothHeld} disabled=${!cur || cur.kind === "own"}
      title=${!cur || cur.kind === "own" ? "Works on PRACTICE only." : nav.folders.length
        ? `Held for ${(opts.hold_ms || 1000) / 1000} s: back up a level.`
        : `Held for ${(opts.hold_ms || 1000) / 1000} s: the flipper buttons move between the start menu's entries again.`}>${
        { both: "Hold both flippers", left: "Hold left flipper", right: "Hold right flipper" }[opts.hold || "both"]}<//></div>` : null}
    <div class="pm-said small">${said || " "}</div>
    <p class="hint">${scr.source === "pad" ? "PAD's drawing of a Spike 2 start menu. The machine shows its own background behind these words." : "Read from the machine."}</p>
  </div>`;
}

// the menu's style, the List's setting, and (Simon, 2026-12-14) the controls and the List's colours
export function StyleBar({ m }) {
  const opts = m.options || { style: "step", top: "steps", hold: "both", hold_ms: 1000, action: "play", colors: {} };
  const set = (k, v) => call("attractmenu.set_practice_options", { [k]: v });
  const off = opts.style !== "list";
  const why = "Only for the List style.";
  const holdWords = { both: "Both flippers", left: "Left flipper", right: "Right flipper", none: "No hold" };
  const holdTips = {
    both: "Hold both flipper buttons to go back a level.",
    left: "Hold the left flipper button to go back a level. Its first step is undone.",
    right: "Hold the right flipper button to go back a level. Its first step is undone.",
    none: m.hold_none_why || "No hold: only the BACK step or row goes back.",
  };
  const cols = opts.colors || {};
  const setColour = (k, v) => set("colors", { ...cols, [k]: v });
  return html`<div class="pm-style">
    <div class="pm-style-row"><span class="pm-style-k">Menu style</span>
      <${Seg} value=${opts.style} onChange=${(v) => set("style", v)} options=${[
        { value: "step", label: "Step through", disabled: !!m.step_why, title: m.step_why || "One entry at a time on the game's own start menu screen. The flipper buttons step through a folder and go round at its ends. Action opens a folder. A flipper hold goes back a level." },
        { value: "back", label: "Step through with BACK", title: "The same, with a BACK step at the end of every folder. Action on BACK goes back a level." },
        { value: "list", label: "List", title: "An open folder shows as a list of up to 10 rows over the dimmed start menu. The last row is BACK." },
      ]} /></div>
    <div class=${cx("pm-style-row", off && "pm-style-off")} title=${off ? why : ""}><span class="pm-style-k">Folders on the start menu</span>
      <${Seg} value=${opts.top} disabled=${off} onChange=${(v) => set("top", v)} options=${[
        { value: "steps", label: "Each one a step", title: off ? why : "Each folder is a step beside STANDARD, COMPETITION and CHALLENGE. Action opens it as a list." },
        { value: "one", label: "One PRACTICE step", title: off ? why : "One PRACTICE step beside STANDARD. Action on it opens a list of the folders." },
      ]} /></div>
    <div class="pm-style-row pm-style-off" title="The game always hears the Start button, so PAD can't give it another job."><span class="pm-style-k">Start button</span>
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
    <div class=${cx("pm-style-row", off && "pm-style-off")} title=${off ? why : ""}><span class="pm-style-k">List colors</span>
      <div class="pm-cols">${(m.colors || []).map(([k, d, words]) => html`<label key=${k} class="pm-col" title=${words}>
        <input type="color" disabled=${off} value=${cols[k] || d} onChange=${(e) => setColour(k, e.currentTarget.value)} />
        <span class="small">${words}</span></label>`)}
        <${Button} size="sm" disabled=${off || !Object.keys(cols).length} onClick=${() => set("colors", {})}
          title="Back to PAD's colors.">Reset<//></div></div>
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
const POOL_COLOUR = "#e05555";
const FOLDER_CHROME = 112, TILE_CHROME = 110;
const HOVER_IN_MS = 350, HOVER_OUT_MS = 250;
let hoverTimer = null;
const PAD_FOLDERS = [
  { kind: "modes", name: "GAME MODES", tip: "PAD lists the game's own modes in this folder." },
  { kind: "flipper", name: "FLIPPER TECHNIQUES", tip: "PAD lists Flipper Techniques' lengths in this folder." },
];

export function PracticeMap({ m }) {
  const lim = m.limits || { name: 32, path: 63, entries: 96 };
  const [tree, setTree] = useState(() => copy(m.tree));
  const [hist, setHist] = useState({ undo: [], redo: [] });
  const [sel, setSel] = useState(null);               // a node of tree
  const [edit, setEdit] = useState(null);             // a node being renamed
  const [drag, setDrag] = useState(null);             // { kind: "node", node } | { kind: "new", what: "folder" | "hold" } | { kind: "pad", what }
  const [over, setOver] = useState(null);             // { to, how, bad }
  const [hot, setHot] = useState(null);
  const [flash, setFlash] = useState(null);
  const [warning, setWarning] = useState(null);
  const [nav, setNav] = useState({ folders: [], i: 0 });
  const sent = useRef(null);
  useEffect(() => {                                   // the server's layout, unless it is the one just sent
    const s = JSON.stringify(m.tree || []);
    if (s !== sent.current) { setTree(copy(m.tree)); setSel(null); setNav({ folders: [], i: 0 }); }
    sent.current = null;
  }, [JSON.stringify(m.tree || [])]);

  const remember = () => setHist((h) => ({ undo: [...h.undo, copy(tree)].slice(-50), redo: [] }));
  const commit = (next, moved) => {
    remember();
    setTree(next);
    sent.current = JSON.stringify(next);
    call("attractmenu.set_practice_tree", next);
    if (moved) { setFlash(moved); setTimeout(() => setFlash(null), 2500); }
  };
  const back = (from, to) => {
    if (!hist[from].length) return;
    const was = hist[from][hist[from].length - 1];
    setHist({ [from]: hist[from].slice(0, -1), [to]: [...hist[to], copy(tree)] });
    setTree(was); setSel(null); setNav({ folders: [], i: 0 });
    sent.current = JSON.stringify(was);
    call("attractmenu.set_practice_tree", was);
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
  const padFree = PAD_FOLDERS.filter((f) => !placedPad.has(f.kind) && (f.kind !== "flipper" || m.flipper));
  const entries = (function count(list) { return list.reduce((a, n) => a + (n.kind === "hold" ? 1 : filledKids(n, m) ? filledKids(n, m).length : count(n.items || [])), 0); })(tree);
  const depthOf = (n) => { const p = pathOf(tree, n); return p ? p.length : 1; };
  const heightOf = (n) => (n.kind === "folder" ? 1 + Math.max(0, ...(n.items || []).filter((q) => q.kind === "folder").map(heightOf)) : 1);
  const problems = m.problems || {};
  const fullOf = (n) => fullName(tree, pathOf(tree, n) || []);

  // ---- why a drop is refused ("" when it may go); to: "root" | node, how: "inside" | "before" | "after"
  const whyNot = (to, how) => {
    if (!drag) return "";
    const src = drag.kind === "node" ? drag.node : null;
    const isEntry = drag.kind === "new" ? drag.what === "hold" : src ? src.kind === "hold" : false;
    if (to === "root") return isEntry ? "An entry needs a folder: the machine leaves an entry outside one off. Drop it on a folder." : "";
    if (src && (src === to || within(src, to))) return "A folder can't go inside itself.";
    if (how === "inside") {
      if (FILLED[to.kind]) return `PAD fills ${to.name} itself, so nothing else goes in it.`;
      if (to.kind === "hold") return "An entry can't hold anything. Drop it on a folder.";
    } else if (isEntry && depthOf(to) === 1) {
      return "An entry needs a folder: the machine leaves an entry outside one off. Drop it on a folder.";
    }
    return "";
  };
  // a change made on a copy of the tree: fn(copy, node-in-copy) -> the node to flash
  const edit2 = (node, fn) => { const next = copy(tree); const n = node ? atPath(next, pathOf(tree, node)) : null; const out = fn(next, n); commit(next, out); return out; };
  const fresh = (word, list) => { const names = new Set(list.map((n) => n.name)); for (let k = 1; ; k++) { const n = k === 1 ? word : `${word} ${k}`; if (!names.has(n)) return n; } };
  const drop = (to, how) => {
    const why = whyNot(to, how);
    if (why) { warn(to === "root" ? "root" : fullOf(to), why); return; }
    const next = copy(tree);
    let moved;
    if (drag.kind === "node") {
      moved = atPath(next, pathOf(tree, drag.node));
      const f = find(next, moved); f.list.splice(f.i, 1);
    } else if (drag.kind === "pad") {
      const p = PAD_FOLDERS.find((x) => x.kind === drag.what);
      moved = { name: p.name, kind: p.kind, items: [] };
    } else moved = null;
    const target = to === "root" ? null : atPath(next, pathOf(tree, to));
    const listOf = target ? (how === "inside" ? target.items : find(next, target).list) : next;
    if (!moved) moved = { name: fresh(drag.what === "folder" ? "NEW FOLDER" : "NEW ENTRY", listOf), kind: drag.what, items: [] };
    if (!target) next.push(moved);
    else if (how === "inside") target.items.push(moved);
    else { const g = find(next, target); g.list.splice(how === "before" ? g.i : g.i + 1, 0, moved); }
    commit(next, moved);
    setSel(moved);
    if (drag.kind === "new") setEdit(moved);
  };
  const remove = (node) => edit2(node, (t, n) => { const f = find(t, n); f.list.splice(f.i, 1); return null; });
  const rename = (node, text) => {
    const name = nameOf(text, lim.name);
    if (!name || name === node.name) return;
    edit2(node, (_t, n) => { n.name = name; setSel(n); return null; });
  };
  const setHelp = (node, text) => {
    const help = String(text || "").replace(/\|/g, " ").replace(/\s+/g, " ").trim().slice(0, lim.help || 90);
    if (help === (node.help || "")) return;
    edit2(node, (_t, n) => { if (help) n.help = help; else delete n.help; setSel(n); return null; });
  };

  // ---- where everything sits: the start menu's own entries, then PRACTICE in the machine's order, each folder centred
  // on what it holds; a column for each level of folders, the entries on the right
  const widest = (xs, min, chrome) => Math.max(min, ...xs.map((x) => nameWidth(x) + chrome));
  const deepest = Math.max(1, ...folders.map(depthOf));
  const colW = [0], colX = [0];
  for (let d = 1; d <= deepest; d++) {
    colW[d] = widest(folders.filter((f) => depthOf(f) === d).map((f) => (d === 1 ? "PRACTICE " : "") + f.name), d === 1 ? MAP.fW : MAP.sW, FOLDER_CHROME);
    colX[d] = d === 1 ? MAP.fX : colX[d - 1] + colW[d - 1] + COL_GAP;
  }
  const tileX = colX[deepest] + colW[deepest] + COL_GAP;
  const tiles = [], nodes = [], lines = [];
  let y = 0;
  own.forEach((n) => { tiles.push({ id: "own:" + n, own: n, y, parent: null }); y += MAP.row; });
  if (own.length) y += MAP.groupGap;
  const putList = (list, parent, colour) => {
    for (const n of list) {
      if (OPENS[n.kind]) {
        const top = y, c = colourOf(n);
        const kids = filledKids(n, m);
        if (kids) {
          const shown = kids.length > 4 ? [...kids.slice(0, 3), { name: `+ ${kids.length - 3} more`, kind: "more" }] : kids;
          shown.forEach((g, k) => { tiles.push({ id: fullOf(n) + "#" + k, gen: g, y, parent: n, c }); y += MAP.row; });
        } else putList(n.items || [], n, c);
        if (y === top) y += MAP.row;
        nodes.push({ node: n, y: top + (y - top - (MAP.row - MAP.tileH)) / 2 - MAP.pageH / 2, parent, c });
        if (!parent) y += MAP.groupGap / 2;
      } else { tiles.push({ id: fullOf(n), node: n, y, parent, c: colour }); y += MAP.row; }
    }
  };
  putList(tree, null, null);
  const H = Math.max(y, 90);
  const W = tileX + MAP.tW + 4;
  const rootY = Math.max(0, Math.min(H / 2 - 40, 205));     // near the top, as Machine Settings is on the Service menu tab
  const nodeAt = new Map(nodes.map((q) => [q.node, q]));
  const outOf = (parent) => (parent ? [colX[depthOf(parent)] + colW[depthOf(parent)], nodeAt.get(parent).y + MAP.pageH / 2] : [MAP.rootW, rootY + 40]);
  for (const q of nodes) lines.push({ key: "w" + fullOf(q.node), from: outOf(q.parent), x: colX[depthOf(q.node)], y: q.y + MAP.pageH / 2, c: q.c, node: q.node, parent: q.parent });
  for (const t of tiles) lines.push({ key: "t" + t.id, from: outOf(t.parent), x: tileX, y: t.y + MAP.tileH / 2, c: t.parent ? t.c : ROOT_COLOUR, node: t.node, parent: t.parent });
  // the hovered box's line and the lines up to the start menu, and for a folder the lines to all it holds
  const hotLines = new Set();
  if (hot && !drag) {
    const up = (n) => { for (let p = n; p; p = (find(tree, p) || {}).parent) hotLines.add("w" + fullOf(p)); };
    if (hot === "root") lines.forEach((l) => hotLines.add(l.key));
    else {
      const h = hot.node;
      const line = lines.find((l) => l.node === h);
      if (line) hotLines.add(line.key);
      const par = (find(tree, h) || {}).parent;
      if (par) up(par);
      if (OPENS[h.kind]) lines.forEach((l) => { if (l.parent && (l.parent === h || within(h, l.parent))) hotLines.add(l.key); });
    }
  }
  const hoverOn = (what) => ({
    onMouseEnter: () => { clearTimeout(hoverTimer); hoverTimer = setTimeout(() => setHot(what), HOVER_IN_MS); },
    onMouseLeave: () => { clearTimeout(hoverTimer); hoverTimer = setTimeout(() => setHot(null), HOVER_OUT_MS); },
  });
  const wire = (l, more) => {
    const [x1, y1] = l.from; const mx = (x1 + l.x) / 2;
    return html`<path key=${(more ? "h" : "") + l.key} class=${cx("mm-wire", flash && l.node === flash && "lit", more)} stroke=${l.c} style=${{ color: l.c }}
      d=${`M${x1},${y1} C${mx},${y1} ${mx},${l.y} ${l.x},${l.y}`} />`;
  };

  // ---- the machine screen follows the picked box
  const onShow = (cur) => { if (cur && find(tree, cur)) setSel(cur); };
  useEffect(() => { if (sel && pathOf(tree, sel)) show(sel, true); else setNav({ folders: [], i: 0 }); }, [tree]);
  const show = (node, quiet) => {
    setSel(node);
    const p = pathOf(tree, node);
    if (!p) return;
    const fs = p.slice(0, -1).map((_, j) => atPath(tree, p.slice(0, j + 1)));
    const parentList = fs.length ? kidsOf(fs[fs.length - 1], m).filter((n) => listed(n, m)) : [...own.map((n) => ({ name: n, kind: "own" })), ...tree.filter((n) => listed(n, m))];
    const i = parentList.indexOf(node);
    if (i >= 0) setNav({ folders: fs, i });
    if (!quiet) jumpTo(".pm-hero");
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
    onDragLeave: () => setOver(null),
    onDrop: (e) => { e.preventDefault(); e.stopPropagation(); if (drag) drop(to, to === "root" ? "inside" : howAt(e, to)); setDrag(null); setOver(null); },
  });
  const ring = (to) => {
    const at = to === "root" ? "root" : fullOf(to);
    if (warning && warning.at === at && Date.now() - warning.n < 1400) return "deny";
    if (!drag) return "";
    if (over && over.to === to) return over.bad ? "deny-over" : over.how === "before" ? "over-before" : over.how === "after" ? "over-after" : "over";
    return !whyNot(to, "inside") || (to !== "root" && !whyNot(to, "before")) ? "can" : "full";
  };
  const grab = (what) => ({
    onDragStart: (e) => { e.dataTransfer.setData("text/plain", "x"); setDrag(what); },
    onDragEnd: () => { setDrag(null); setOver(null); },
  });
  const nameEl = (n, pre) => html`<${MapName} value=${n.name} placeholder=${n.name} max=${lim.name} editing=${edit === n}
    onEdit=${(on) => setEdit(on ? n : null)} onSave=${(v) => rename(n, v)} />${pre}`;

  const hold = (m.options || {}).hold || "both";
  return html`<div>
    <${Card} cls="sm-board-card pm-board" title="Arrange the menu" sub="drag an entry onto a folder; click a box to see it on the machine"
      extra=${html`<div class="row sm-jump">
        <${Button} size="sm" onClick=${() => back("undo", "redo")} disabled=${!hist.undo.length}
          title=${hist.undo.length ? "Undo the last change to the menu (Ctrl+Z)" : "Nothing to undo yet"}>↶ Undo<//>
        <${Button} size="sm" onClick=${() => back("redo", "undo")} disabled=${!hist.redo.length}
          title=${hist.redo.length ? "Redo the change you undid (Ctrl+Y)" : "Nothing to redo"}>↷ Redo<//>
        <${Button} size="sm" onClick=${() => call("attractmenu.save_layout")}
          title="Save this layout to a file: the folders and entries, their help lines, the menu style and the countdown">Save layout…<//>
        <${Button} size="sm" onClick=${() => { remember(); call("attractmenu.load_layout"); }}
          title="Load a layout saved before, from this project or another.">Load layout…<//>
        <${Button} cls="sm-jump-btn" onClick=${() => jumpTo(".pm-hero")}
          title="Scroll down to the machine screen below: the menu as the player will see it">See it on the machine ↓<//>
        <${Button} size="sm" kind="ghost" icon="refresh" onClick=${() => { remember(); call("attractmenu.set_practice_layout", false); }}
          title="PAD's own menu: GAME MODES and FLIPPER TECHNIQUES under PRACTICE, nothing else.">Automatic layout<//>
        <${Button} size="sm" kind="ghost" icon="list" cls=${m.example ? "sm-example-on" : ""}
          onClick=${() => { remember(); call("attractmenu.set_practice_layout", true); }}
          title=${(m.example ? "The menu is laid out as the example now. It is only an example: arrange it for your own card before a Write.\n\n" : "")
            + "Puts an example layout on the map: training folders with entries not set up yet, and GAME MODES."}>Example layout<//>
        <${Button} size="sm" kind="ghost" icon="x" onClick=${() => { remember(); call("attractmenu.clear_layout"); }}
          title=${"Removes every folder and entry from the map.\nPAD's own folders then show at the end of PRACTICE. Undo puts it back."}>Clear<//>
      </div>`}>
      <p class="small muted">The start menu's own entries first, then PRACTICE, top to bottom as the machine lists them. Drop on the
        top or bottom edge of a box to put it above or below, or on the middle of a folder to put it inside. Click a name to
        rename it.</p>
      <div class="mm-warn-row" aria-live="polite">${warning ? html`<div key=${warning.n} class="mm-warn" role="alert">⚠ ${warning.text}</div>` : null}</div>
      <div class="mm-wrap">
        <div class="mm-scroll"><div class="mm" style=${{ width: W + "px", height: H + "px" }}
            onDragOver=${(e) => { if (drag) e.preventDefault(); }}
            onDrop=${(e) => { e.preventDefault(); if (drag) drop("root", "inside"); setDrag(null); setOver(null); }}>
          <svg class="mm-wires" width=${W} height=${H} aria-hidden="true">
            ${lines.map((l) => wire(l, hotLines.size && !hotLines.has(l.key) ? "dim" : ""))}
          </svg>
          <svg class="mm-wires mm-hot" width=${W} height=${H} aria-hidden="true">
            ${lines.filter((l) => hotLines.has(l.key)).map((l) => wire(l, "hot"))}
          </svg>
          <div class=${cx("mm-node mm-root mm-r-machine", ring("root"))} style=${{ left: "0px", top: rootY + "px", width: MAP.rootW + "px" }}
              title="The start menu: both flipper buttons in attract. Folders dropped here go at the end of PRACTICE."
              onClick=${() => { setNav({ folders: [], i: 0 }); setSel(null); jumpTo(".pm-hero"); }} ...${target("root")} ...${hoverOn("root")}>
            <b>Start menu</b>
            <span class="small">${own.length} entries + PRACTICE</span>
            <span class="small muted mm-path">Both flippers in attract</span>
          </div>
          ${nodes.map((q) => {
            const n = q.node, d = depthOf(n), bad = problems[fullOf(n)];
            const count = kidsOf(n, m).filter((x) => !x.kind || x.kind === "time" || x.kind === "mode" || listed(x, m)).length;
            return html`<div key=${"p" + fullOf(n)} draggable=${edit !== n}
                class=${cx("mm-node mm-page", d > 1 && "mm-sub", ring(n), flash === n && "flash", sel === n && "pm-picked", bad && "pm-bad", !listed(n, m) && "pm-unlisted")}
                style=${{ left: colX[d] + "px", top: q.y + "px", width: colW[d] + "px", "--pc": q.c }}
                title=${bad || (!listed(n, m) ? "Not shown on the machine: there is nothing in it." : KIND_TIP[n.kind])}
                onClick=${() => show(n)} ...${grab({ kind: "node", node: n })} ...${target(n)} ...${hoverOn({ node: n })}>
              <${FolderIcon} />
              ${d === 1 ? html`<span class="small muted">PRACTICE</span>` : null}
              ${nameEl(n)}
              <span class="small mm-count">${count}</span>
              <button type="button" class="mm-x" onClick=${(e) => { e.stopPropagation(); remove(n); }}
                title=${FILLED[n.kind] ? "Take it off the map. PAD then shows it at the end of PRACTICE." : "Remove this folder and everything in it."}>×</button>
            </div>`;
          })}
          ${tiles.map((t) => {
            const style = { left: tileX + "px", top: t.y + "px", width: MAP.tW + "px", "--pc": t.parent ? t.c : ROOT_COLOUR };
            if (t.own) return html`<div key=${t.id} class="mm-tile fixed" style=${{ ...style, cursor: "default" }} title="The game's own entry. PAD leaves it as it is.">
              <${Icon} name="lock" /><span class="mm-name">${t.own}</span></div>`;
            if (t.gen) return html`<div key=${t.id} class="mm-tile fixed mm-blank" style=${{ ...style, cursor: "default", opacity: 0.7 }}
              title=${t.gen.kind === "more" ? "More of the game's modes." : "PAD puts this here."}><span class="mm-name">${t.gen.name}</span></div>`;
            const n = t.node, bad = problems[fullOf(n)];
            return html`<div key=${t.id} draggable=${edit !== n}
                class=${cx("mm-tile", flash === n && "flash", drag && drag.node === n && "dragging", ring(n), sel === n && "pm-picked", bad && "pm-bad")}
                style=${style} title=${bad || KIND_TIP.hold}
                onClick=${() => show(n)} ...${grab({ kind: "node", node: n })} ...${target(n)} ...${hoverOn({ node: n })}>
              <span class="mm-grip" aria-hidden="true">⠿</span>
              ${nameEl(n)}
              <button type="button" class="mm-x" onClick=${(e) => { e.stopPropagation(); remove(n); }} title="Remove this entry.">×</button>
            </div>`;
          })}
        </div></div>
        <div class="mm-side">
          <div class="mm-pool mm-usage">
            <div class="mm-pool-hd"><b>Folders</b> <span class="small muted">${folders.length} on the map</span></div>
            <div class=${cx("mm-node mm-new", drag && drag.kind === "new" && drag.what === "folder" && "dragging")} draggable=${true}
                title="Drag onto the start menu to add a folder at the end of PRACTICE. Dropped on a folder, the middle puts it inside and the top or bottom edge puts it above or below."
                ...${grab({ kind: "new", what: "folder" })}>
              <${FolderIcon} /> + Add Folder
            </div>
            <p class="small muted">Drag this onto the start menu or a folder to make a new folder.</p>
          </div>
          <div class="mm-pool">
            <div class="mm-pool-hd"><b>Entries</b> <span class="small muted"><b>${entries}</b> of ${lim.entries} the machine can show</span></div>
            <div class=${cx("mm-node mm-new pm-new-entry", drag && drag.kind === "new" && drag.what === "hold" && "dragging")} draggable=${true}
                title="Drag onto a folder to add an entry that is shown but not set up yet. Start on it begins a normal game."
                ...${grab({ kind: "new", what: "hold" })}>
              <span class="mm-grip" aria-hidden="true">⠿</span> + Add entry
            </div>
            <p class="small muted">An entry goes in a folder. It shows on the machine but is not set up yet.</p>
            ${padFree.map((f) => html`<div key=${f.kind} class="mm-tile in-pool" draggable=${true} style=${{ "--pc": POOL_COLOUR }}
                title=${`${f.tip} Not on the map: PAD shows it at the end of PRACTICE. Drag it onto the start menu or a folder to place it.`}
                ...${grab({ kind: "pad", what: f.kind })}>
              <${FolderIcon} /><span class="mm-name">${f.name}</span></div>`)}
            ${padFree.length ? html`<p class="small muted">PAD's own folders not on the map show at the end of PRACTICE.</p>` : null}
          </div>
        </div>
      </div>
    <//>
    <${Card} cls="sm-hero pm-hero" title="On the machine"
        extra=${html`<${Button} cls="sm-jump-btn" onClick=${() => jumpTo(".pm-board")} title="Scroll back up to the map, where you arrange the menu">↑ Back to the map<//>`}>
      <div class="pm-hero-row">
        <${StartScreen} m=${m} tree=${tree} nav=${nav} setNav=${setNav} onShow=${onShow} />
        <div class="pm-picked-box">
          <div class="mm-pool-hd"><b>${sel ? sel.name : "Nothing picked"}</b></div>
          ${sel ? html`<label class="small muted">Help line</label>
            <textarea key=${fullOf(sel)} class="pm-help-in" rows="3" maxlength=${lim.help || 90} defaultValue=${sel.help || ""}
              placeholder=${`What ${sel.name} is`} onBlur=${(e) => setHelp(sel, e.currentTarget.value)}
              title="Shown in a box under the rows when this is picked, in the List style. Up to two lines."></textarea>
            <span class="small muted">${(sel.help || "").length} / ${lim.help || 90}. Shown under the list in the List style.</span>`
            : html`<p class="small muted">Click a box on the map, or step to it on the screen, to give it a help line.</p>`}
          ${hold === "none" ? null : html`<p class="small muted">Hold ${{ both: "both flippers", left: "the left flipper", right: "the right flipper" }[hold]} to go back a level.</p>`}
        </div>
      </div>
    <//>
  </div>`;
}
