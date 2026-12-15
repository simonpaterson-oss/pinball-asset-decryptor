// The Attract menu tab (Simon, 2026-12-14: "It is an Attract Menu and like the service menu lets give it it's own tab
// above service menu. All settings for it should be in there including countdown"): the menu both flipper buttons open
// in attract - its countdown, then its PRACTICE folders (the map, the style, the controls, the List's size, colours
// and help lines; practice_map.js). The settings are saved through webui/tabs/attractmenu.py.
import { html, PageHead, Card, Button, Check, Note, Empty, Select, call } from "../core/ui.js";
import { useNs } from "../core/store.js";
import { PracticeMap, StyleBar } from "./practice_map.js";

// the map is the Service menu tab's (svcmenu.css), the screen and the List's drawing were the Play options tab's
// (playopts.css): both loaded here, as those tabs load them only when they are opened
for (const f of ["svcmenu", "playopts"]) {
  if (!document.querySelector(`link[href="/static/css/tabs/${f}.css"]`)) {
    const l = document.createElement("link");
    l.rel = "stylesheet"; l.href = `/static/css/tabs/${f}.css`;
    document.head.appendChild(l);
  }
}

function Countdown({ m }) {
  const counts = [{ value: "", label: `The game's own (${m.game_count || 10} seconds)` }];
  for (let c = m.count_min || 10; c <= (m.count_max || 60); c += m.count_step || 5) counts.push({ value: String(c), label: `${c} seconds` });
  const noCount = "PAD does not know where this game keeps its start menu countdown yet, so this would change nothing.";
  return html`<${Card} cls="po-opt goto-start-menu" title="Timing">
    <p class="po-does">How long the menu waits before it closes. The numbers in its corners count down, and start
      again at each flipper press.</p>
    <div class="row" style="gap:16px;flex-wrap:wrap;align-items:center">
      <${Select} value=${m.count == null ? "" : String(m.count)} options=${counts} disabled=${!m.count_known}
        title=${m.count_known ? "" : noCount} onChange=${(v) => call("attractmenu.set_start_menu", v === "" ? null : Number(v))} />
      <${Check} checked=${!!m.count_row} wrap label="Menu Countdown in the service menu" disabled=${!m.count_known && !m.count_row}
        title=${m.count_known ? `Lets the operator change it at the machine. The row starts at the value set here. ${m.count_help || ""}` : noCount}
        onChange=${(v) => call("attractmenu.set_start_menu_row", v)} />
    </div>
    ${!m.count_known ? html`<span class="small muted">${noCount}</span>` : null}
  <//>`;
}

export default function AttractMenuTab() {
  const a = useNs("attractmenu");
  const m = a.practice || {};
  return html`<div class="page po-page">
    <${PageHead} title="Attract menu" sub="The menu both flipper buttons open in attract: how long it waits, and the folders under PRACTICE." />
    ${!a.project ? html`<${Empty} icon="list" title="No project">${a.none_why}<//>` : html`<div class="am-body">
      <${Countdown} m=${a.startmenu || {}} />
      ${m.tree ? html`<${Card} cls="po-opt" title="How the player moves through PRACTICE"><${StyleBar} m=${m} /><//>` : null}
      ${!m.practice ? html`<${Note} kind="warn">Practice Mode is not ticked on the Service menu tab, so the practice entries are left off the card. Co-op games on the map still go on.
        <${Button} size="sm" icon="right" onClick=${() => call("ui.select_tab", "svcmenu")} title="Practice Mode is ticked on the Service menu tab">Service menu tab<//><//>` : null}
      ${m.tree ? html`<${PracticeMap} m=${{ ...m, countdown: (a.startmenu || {}).count || (a.startmenu || {}).game_count || 10, game_text: a.game_text || {} }} />` : null}
    </div>`}
  </div>`;
}
