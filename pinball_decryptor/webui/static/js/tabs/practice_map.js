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
import { html, useState, useEffect, useRef, Button, Icon, Seg, call, cx } from "../core/ui.js";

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
function StyleBar({ m }) {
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
export function PracticeMap({ m }) {
  const lim = m.limits || { name: 32, path: 63, entries: 96 };
  const [tree, setTree] = useState(() => copy(m.tree));
  const [hist, setHist] = useState({ undo: [], redo: [] });
  const [sel, setSel] = useState(null);               // a node of tree
  const [edit, setEdit] = useState(null);             // a node being renamed
  const [drag, setDrag] = useState(null);
  const [over, setOver] = useState(null);             // { node, how }
  const [nav, setNav] = useState({ folders: [], i: 0 });
  const sent = useRef(null);
  useEffect(() => {                                   // the server's layout, unless it is the one just sent
    const s = JSON.stringify(m.tree || []);
    if (s !== sent.current) { setTree(copy(m.tree)); setSel(null); setNav({ folders: [], i: 0 }); setHist({ undo: [], redo: [] }); }
    sent.current = null;
  }, [JSON.stringify(m.tree || [])]);

  const commit = (next) => {
    setHist({ undo: [...hist.undo, copy(tree)].slice(-50), redo: [] });
    setTree(next);
    sent.current = JSON.stringify(next);
    call("attractmenu.set_practice_tree", next);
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
      if (e.target && (e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA")) return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") { e.preventDefault(); back("undo", "redo"); }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "y") { e.preventDefault(); back("redo", "undo"); }
    };
    document.addEventListener("keydown", k);
    return () => document.removeEventListener("keydown", k);
  });

  // a change made on a copy: fn(copy, node-in-copy-of(sel))
  const change = (fn) => {
    const next = copy(tree);
    const p = sel ? pathOf(tree, sel) : null;
    const s = p ? atPath(next, p) : null;
    const made = fn(next, s);
    commit(next);
    if (made) { setSel(made); setEdit(made); }
  };
  const fresh = (word, list) => {
    const names = new Set(list.map((n) => n.name));
    for (let k = 1; ; k++) { const n = k === 1 ? word : `${word} ${k}`; if (!names.has(n)) return n; }
  };
  const add = (kind) => change((t, s) => {
    let list = t, at = t.length;
    if (s && s.kind === "folder") { list = s.items; at = list.length; }
    else if (s) { const f = find(t, s); list = f.list; at = f.i + 1; }
    const node = { name: fresh(kind === "folder" ? "NEW FOLDER" : "NEW ENTRY", list), kind, items: [] };
    list.splice(at, 0, node);
    return node;
  });
  const remove = (node) => change((t) => {
    const p = pathOf(tree, node);
    const n = atPath(t, p);
    const f = find(t, n);
    f.list.splice(f.i, 1);
    return null;
  });
  // Simon (2026-12-14: "User MAY want help text on each item"): the picked box's help line
  const setHelp = (node, text) => {
    const help = String(text || "").replace(/\|/g, " ").replace(/\s+/g, " ").trim().slice(0, lim.help || 90);
    if (help === (node.help || "")) return;
    const next = copy(tree);
    const n = atPath(next, pathOf(tree, node));
    if (help) n.help = help; else delete n.help;
    commit(next);
    setSel(n);
  };
  const rename = (node, text) => {
    const name = nameOf(text, lim.name);
    setEdit(null);
    if (!name || name === node.name) return;
    const next = copy(tree);
    const n = atPath(next, pathOf(tree, node));
    n.name = name;
    commit(next);
    setSel(n);
  };
  const move = (src, dst, how) => {
    if (!src || src === dst || (dst && within(src, dst))) return;
    const next = copy(tree);
    const s = atPath(next, pathOf(tree, src));
    const d = dst ? atPath(next, pathOf(tree, dst)) : null;
    const f = find(next, s);
    f.list.splice(f.i, 1);
    if (!d) next.push(s);
    else if (how === "inside") d.items.push(s);
    else { const g = find(next, d); g.list.splice(how === "before" ? g.i : g.i + 1, 0, s); }
    commit(next);
    setSel(s);
  };

  // where each box goes: the start menu's own entries, then the PRACTICE folders, depth first
  const boxes = [];
  const wires = [];
  let row = 1;
  const own = ((m.screen || {}).own || []);
  boxes.push({ id: "root", x: 0, y: 0, root: true });
  own.forEach((n) => { boxes.push({ id: "own:" + n, x: COL, y: row * ROW, own: n }); wires.push({ from: "root", to: "own:" + n, c: "#8a8f98" }); row++; });
  const place = (list, depth, parent, colour) => {
    list.forEach((node, k) => {
      const c = colour || COLOURS[k % COLOURS.length];
      const id = "n" + boxes.length;
      boxes.push({ id, x: COL + depth * COL, y: row * ROW, node, c, depth });
      wires.push({ from: parent, to: id, c });
      row++;
      const kids = filledKids(node, m);
      if (kids) {
        const shown = kids.length > 4 ? [...kids.slice(0, 3), { name: `+ ${kids.length - 3} more`, kind: "more" }] : kids;
        shown.forEach((g) => { const gid = "g" + boxes.length; boxes.push({ id: gid, x: COL + (depth + 1) * COL, y: row * ROW, gen: g, c }); wires.push({ from: id, to: gid, c }); row++; });
      } else place(node.items || [], depth + 1, id, c);
    });
  };
  place(tree, 0, "root", null);
  const byId = Object.fromEntries(boxes.map((b) => [b.id, b]));
  const height = Math.max(row * ROW, 80) + 10;
  const width = Math.max(...boxes.map((b) => b.x + NODE_W)) + 10;
  const problems = m.problems || {};
  const entries = (function count(list) { return list.reduce((a, n) => a + (n.kind === "hold" ? 1 : filledKids(n, m) ? filledKids(n, m).length : count(n.items || [])), 0); })(tree);

  const onShow = (cur) => { if (cur && find(tree, cur)) setSel(cur); };
  // after a change the screen follows the picked box in the new layout (the old one's folders are gone)
  useEffect(() => { if (sel && pathOf(tree, sel)) show(sel); else setNav({ folders: [], i: 0 }); }, [tree]);
  const show = (node) => {                            // a box clicked: the screen shows it
    setSel(node);
    const p = pathOf(tree, node);
    if (!p) return;
    const folders = p.slice(0, -1).map((_, j) => atPath(tree, p.slice(0, j + 1)));
    const parentList = folders.length ? kidsOf(folders[folders.length - 1], m).filter((n) => listed(n, m)) : [...own.map((n) => ({ name: n, kind: "own" })), ...tree.filter((n) => listed(n, m))];
    const i = parentList.indexOf(node);
    if (i >= 0) setNav({ folders, i });
  };

  const zone = (e, node) => {
    const r = e.currentTarget.getBoundingClientRect();
    const y = (e.clientY - r.top) / r.height;
    if (node.kind === "folder" && y > 0.3 && y < 0.7) return "inside";
    return y < 0.5 ? "before" : "after";
  };
  const why = (node) => (drag && within(drag, node) ? "A folder can't go inside itself." : "");

  return html`<div class="pm-wrap">
    <div class="pm-map-card">
      <${StyleBar} m=${m} />
      <div class="pm-tools">
        <${Button} size="sm" icon="plus" onClick=${() => add("folder")} title="A new folder: inside the picked folder, or after the picked entry.">Add folder<//>
        <${Button} size="sm" icon="plus" onClick=${() => add("hold")} title="A new entry that is shown but not set up yet.">Add entry<//>
        <span class="pm-gap"></span>
        <${Button} size="sm" icon="undo" disabled=${!hist.undo.length} onClick=${() => back("undo", "redo")} title="Undo the last change (Ctrl+Z).">Undo<//>
        <${Button} size="sm" icon="redo" disabled=${!hist.redo.length} onClick=${() => back("redo", "undo")} title="Redo what was undone (Ctrl+Y).">Redo<//>
        <${Button} size="sm" onClick=${() => call("attractmenu.set_practice_layout", true)} cls=${cx(m.example && "pm-on")}
          title="Basic, Flipper and Function Training, then GAME MODES. Replaces this layout.">Example layout<//>
        <${Button} size="sm" onClick=${() => call("attractmenu.set_practice_layout", false)} disabled=${!m.folders}
          title="GAME MODES and FLIPPER TECHNIQUES only, as before any layout.">Plain menu<//>
      </div>
      <div class="pm-count small">${entries} of ${lim.entries} entries the machine can show. Drag a box to move it. Drop on the middle of a folder to put it inside. Double-click a name to rename it.</div>
      <div class=${cx("pm-help-edit", !sel && "pm-style-off")} title=${sel ? "" : "Click a folder or an entry first."}>
        <span class="pm-style-k">Help text</span>
        <input key=${sel ? fullName(tree, pathOf(tree, sel) || []) : "none"} class="pm-help-in" disabled=${!sel}
          maxlength=${lim.help || 90} defaultValue=${sel ? sel.help || "" : ""}
          placeholder=${sel ? `What ${sel.name} is, shown under the List's rows on the machine` : "Click a folder or an entry first"}
          onKeyDown=${(e) => { if (e.key === "Enter") e.currentTarget.blur(); }}
          onBlur=${(e) => sel && setHelp(sel, e.currentTarget.value)}
          title="Shown in a box under the rows when this folder or entry is picked, in the List style. Up to two lines." />
        <span class="small muted">${sel ? `${(sel.help || "").length} / ${lim.help || 90}` : ""}</span>
      </div>
      <div class="pm-scroll">
        <div class="pm-map" style=${`width:${width}px;height:${height}px`}>
          <svg class="pm-wires" width=${width} height=${height}>
            ${wires.map((w, k) => {
              const a = byId[w.from], b = byId[w.to];
              const ax = a.x + 14, ay = a.y + NODE_H, by = b.y + NODE_H / 2;
              const d = `M ${ax} ${ay} V ${by} H ${b.x}`;
              return html`<path key=${k} d=${d} class="pm-wire" style=${`stroke:${w.c}`} />`;
            })}
          </svg>
          ${boxes.map((b) => {
            if (b.root) return html`<div key="root" class=${cx("pm-root", over && !over.node && "over")} style=${`left:0;top:0;width:${ROOT_W}px;height:${NODE_H}px`}
              onDragOver=${(e) => { if (drag) { e.preventDefault(); setOver({ node: null }); } }}
              onDragLeave=${() => setOver(null)}
              onDrop=${(e) => { e.preventDefault(); move(drag, null); setDrag(null); setOver(null); }}
              title="The game's start menu: both flipper buttons held in attract. Drop a box here to put it last on the menu.">
              <${Icon} name="list" /><b>Start menu</b></div>`;
            if (b.own) return html`<div key=${b.id} class="pm-node pm-own" style=${`left:${b.x}px;top:${b.y}px;width:${NODE_W}px`} title="The game's own entry. PAD leaves it as it is.">
              <span class="pm-name">${b.own}</span><${Icon} name="lock" /></div>`;
            if (b.gen) return html`<div key=${b.id} class="pm-node pm-gen" style=${`left:${b.x}px;top:${b.y}px;width:${NODE_W}px;--pc:${b.c}`}
              title=${b.gen.kind === "more" ? "More of the game's modes." : "PAD puts this here."}><span class="pm-name">${b.gen.name}</span></div>`;
            const n = b.node;
            const full = fullName(tree, pathOf(tree, n) || []);
            const bad = problems[full];
            const hidden = !listed(n, m);
            const o = over && over.node === n ? over.how : "";
            return html`<div key=${b.id} draggable=${edit !== n}
              class=${cx("pm-node", "k-" + n.kind, sel === n && "sel", bad && "bad", hidden && "pm-unlisted", drag === n && "dragging", o && "over-" + o)}
              style=${`left:${b.x}px;top:${b.y}px;width:${NODE_W}px;--pc:${b.c}`}
              title=${bad || (hidden ? "Not shown on the machine: there is nothing in it." : KIND_TIP[n.kind])}
              onClick=${() => show(n)}
              onDblClick=${() => setEdit(n)}
              onDragStart=${(e) => { e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", n.name); setDrag(n); }}
              onDragEnd=${() => { setDrag(null); setOver(null); }}
              onDragOver=${(e) => { if (!drag || drag === n || why(n)) return; e.preventDefault(); setOver({ node: n, how: zone(e, n) }); }}
              onDrop=${(e) => { e.preventDefault(); if (over && over.node === n) move(drag, n, over.how); setDrag(null); setOver(null); }}>
              <${Icon} name=${n.kind === "hold" ? "minus" : "folder"} />
              ${edit === n ? html`<input class="pm-edit" maxlength=${lim.name} value=${n.name} ref=${(el) => el && !el.dataset.f && (el.dataset.f = "1", el.focus(), el.select())}
                  onKeyDown=${(e) => { if (e.key === "Enter") e.currentTarget.blur(); if (e.key === "Escape") { e.currentTarget.value = n.name; e.currentTarget.blur(); } }}
                  onBlur=${(e) => rename(n, e.currentTarget.value)} onClick=${(e) => e.stopPropagation()} />`
                : html`<span class="pm-name">${b.depth === 0 ? html`<span class="pm-pre">PRACTICE </span>` : null}${n.name}</span>`}
              <button type="button" class="pm-x" disabled=${!!FILLED[n.kind]} onClick=${(e) => { e.stopPropagation(); remove(n); }}
                title=${FILLED[n.kind] ? "PAD fills this folder, so it can't be removed. You can move or rename it." : n.kind === "folder" ? "Remove this folder and everything in it." : "Remove this entry."}>×</button>
            </div>`;
          })}
        </div>
      </div>
    </div>
    <${StartScreen} m=${m} tree=${tree} nav=${nav} setNav=${setNav} onShow=${onShow} />
  </div>`;
}
