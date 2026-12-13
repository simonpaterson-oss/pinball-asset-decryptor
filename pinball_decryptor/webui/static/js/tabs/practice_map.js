// Practice menu map (Simon, 2026-12-13): "leverage the service menu work we did where we have the flow chart and all of
// it's functionality and instead of the service menu screen a mockup of the game screen - note that we would need to
// cater for different machines with this - spike 2". The PRACTICE folders of plugins/stern/practice_menu.py drawn as a
// map (folders, placeholders, and the two folders PAD fills: Flipper Techniques' lengths and the game's modes), edited
// by dragging, renaming and adding, with Undo / Redo; beside it the start menu as the machine shows it, stepped with
// the flipper, Action and Start buttons as the runtime steps it (pad_mode_runtime.c challenge_frame_edge). The screen's
// words come from the server (practice_menu.screen): PAD's picture of a Spike 2 start menu until PAD reads a machine's.
import { html, useState, useEffect, useRef, Button, Icon, call, cx } from "../core/ui.js";

const COLOURS = ["#e0a030", "#4aa3df", "#5cc08a", "#d46aa4", "#a688e6", "#e2775c", "#3fb8b0", "#c9c04a"];
const COL = 44, ROW = 38, NODE_W = 270, NODE_H = 30, ROOT_W = 220;   // a level is indented COL under its folder
const FILLED = { flipper: true, modes: true };
const KIND_TIP = {
  folder: "A folder. On the machine, Action opens it.",
  hold: "Shown on the start menu. Start on it does nothing yet.",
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
function StartScreen({ m, tree, nav, setNav, onShow }) {
  const scr = m.screen || {};
  const own = (scr.own || []).map((n) => ({ name: n, kind: "own" }));
  const [said, setSaid] = useState("");
  const levelOf = (folders) => {
    if (!folders.length) return [...own, ...tree.filter((n) => listed(n, m))];
    const f = folders[folders.length - 1];
    return kidsOf(f, m).filter((n) => !n.kind || n.kind === "time" || n.kind === "mode" || listed(n, m));
  };
  const list = levelOf(nav.folders);
  const i = Math.min(nav.i, Math.max(0, list.length - 1));
  const cur = list[i];
  const step = (d) => {
    setSaid("");
    let j = i + d;
    if (j >= 0 && j < list.length) return setNav({ folders: nav.folders, i: j });
    if (!nav.folders.length) return setNav({ folders: [], i: (j + list.length) % list.length });
    const up = nav.folders.slice(0, -1);                  // past either end climbs one level (the runtime's way)
    return setNav({ folders: up, i: Math.max(0, levelOf(up).indexOf(nav.folders[nav.folders.length - 1])) });
  };
  const opens = cur && cur.kind !== "own" && cur.kind !== "hold" && cur.kind !== "time" && cur.kind !== "mode";
  const action = () => { setSaid(""); if (opens) setNav({ folders: [...nav.folders, cur], i: 0 }); };
  const start = () => {
    if (!cur) return;
    setSaid(cur.kind === "own" ? `Starts a ${cur.name.toLowerCase()} game.`
      : cur.kind === "hold" ? "Nothing happens: it is not set up yet."
      : cur.kind === "time" ? `Starts Flipper Techniques for ${cur.name.toLowerCase()}.`
      : cur.kind === "mode" ? `Starts a practice game of ${cur.name}.`
      : "Start does nothing on a folder. Action opens it.");
  };
  useEffect(() => { if (onShow) onShow(cur); }, [cur]);
  const key = (e) => {
    const k = { ArrowLeft: () => step(-1), ArrowRight: () => step(1), ArrowUp: action, Enter: start }[e.key];
    if (k) { e.preventDefault(); k(); }
  };
  const top = !cur ? "" : cur.kind === "own" ? cur.name : scr.group;
  const second = !cur || cur.kind === "own" ? "" : cur.name;
  const hint = !cur ? "" : `${scr.change} / ${opens ? scr.open : cur.kind === "hold" ? scr.hold : scr.pick}`;
  return html`<div class="pm-screen-wrap">
    <div class="pm-screen" tabindex="0" onKeyDown=${key} title="Click here, then use the arrow keys: Left and Right are the flippers, Up is Action, Enter is Start.">
      <div class="pm-s-title">${scr.title}</div>
      <div class="pm-s-group">${top}</div>
      <div class="pm-s-entry">${second}</div>
      <div class="pm-s-hint">${hint}</div>
    </div>
    <div class="pm-pad">
      <${Button} size="sm" icon="left" onClick=${() => step(-1)} title="The left flipper button: the entry before.">Left flipper<//>
      <${Button} size="sm" onClick=${action} disabled=${!opens} title=${opens ? "The Action button: opens this folder." : "The Action button opens folders only."}>Action<//>
      <${Button} size="sm" onClick=${start} title="The Start button: starts what is shown.">Start<//>
      <${Button} size="sm" iconRight="right" onClick=${() => step(1)} title="The right flipper button: the next entry.">Right flipper<//>
    </div>
    <div class="pm-said small">${said || "\u00a0"}</div>
    <p class="hint">${scr.source === "pad" ? "PAD's drawing of a Spike 2 start menu. The machine shows its own background behind these words." : "Read from the machine."}</p>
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
    call("playopts.set_practice_tree", next);
  };
  const back = (from, to) => {
    if (!hist[from].length) return;
    const was = hist[from][hist[from].length - 1];
    setHist({ [from]: hist[from].slice(0, -1), [to]: [...hist[to], copy(tree)] });
    setTree(was); setSel(null); setNav({ folders: [], i: 0 });
    sent.current = JSON.stringify(was);
    call("playopts.set_practice_tree", was);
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
      <div class="pm-tools">
        <${Button} size="sm" icon="plus" onClick=${() => add("folder")} title="A new folder: inside the picked folder, or after the picked entry.">Add folder<//>
        <${Button} size="sm" icon="plus" onClick=${() => add("hold")} title="A new entry that is shown but does nothing yet.">Add entry<//>
        <span class="pm-gap"></span>
        <${Button} size="sm" icon="undo" disabled=${!hist.undo.length} onClick=${() => back("undo", "redo")} title="Undo the last change (Ctrl+Z).">Undo<//>
        <${Button} size="sm" icon="redo" disabled=${!hist.redo.length} onClick=${() => back("redo", "undo")} title="Redo what was undone (Ctrl+Y).">Redo<//>
        <${Button} size="sm" onClick=${() => call("playopts.set_practice_layout", true)} cls=${cx(m.example && "pm-on")}
          title="Basic, Flipper and Function Training, then GAME MODES. Replaces this layout.">Example layout<//>
        <${Button} size="sm" onClick=${() => call("playopts.set_practice_layout", false)} disabled=${!m.folders}
          title="GAME MODES and FLIPPER TECHNIQUES only, as before any layout.">Plain menu<//>
      </div>
      <div class="pm-count small">${entries} of ${lim.entries} entries the machine can show. Drag a box to move it. Drop on the middle of a folder to put it inside. Double-click a name to rename it.</div>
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
