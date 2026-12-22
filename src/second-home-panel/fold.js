import { hmEsc } from "./core.js";

// ── Folded top bar (as ha-ent-one / ha-smart-comfort and the dashboards' illustrated headers) ──
// Past 24 px of scroll the 90 px top bar and the text tabs fold into one 64 px sticky bar: the panel's icon, title and
// line, the tabs as round icon pills, the status pill and the round buttons; back under 8 px they unfold. The content
// does not move: the folded bar keeps the room of the top bar and tabs under it. On a narrow panel the pills get a row
// of their own and the status pill turns to a dot. A click on a pill or a button clicks the original.
const HM_FOLD_CSS = `
  .pf-sense { position:relative; height:0; }
  .pf-sense, .pf-fold, .pf-top, .pf-tabs { overflow-anchor:none; }
  .pf-sense > i { position:absolute; left:0; width:1px; height:1px; pointer-events:none; visibility:hidden; }
  .pf-sense > .pf-s1 { top:24px; } .pf-sense > .pf-s2 { top:8px; }
  .pf-fold { display:none; position:sticky; top:0; z-index:6; container-type:inline-size; color:var(--primary-text-color);
             background:var(--card-background-color, #fff); border-bottom:1px solid var(--divider-color, rgba(0,0,0,.12)); box-shadow:0 2px 8px rgba(0,0,0,.08); }
  :host([pf-folded]) .pf-fold { display:block; }
  .pf-fold.pf-measure { display:block; position:absolute; visibility:hidden; }
  :host([pf-folded]) .pf-top, :host([pf-folded]) .pf-tabs { display:none !important; }
  .pf-bar { display:flex; flex-wrap:wrap; align-items:center; column-gap:12px; min-height:64px; padding:0 16px; box-sizing:border-box; }
  .pf-menu { flex:none; display:flex; margin-inline:-8px -4px; }
  .pf-menu[hidden] { display:none; }
  .pf-ic { flex:none; width:40px; height:40px; border-radius:50%; display:grid; place-items:center; color:var(--pf-accent); background:color-mix(in srgb, currentColor 14%, transparent); }
  .pf-ic svg { width:22px; height:22px; }
  .pf-names { display:flex; flex-direction:column; flex:0 1 auto; min-width:0; max-width:260px; }
  .pf-t { font-size:17px; font-weight:700; line-height:1.2; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
  .pf-s { font-size:12.5px; line-height:1.3; color:var(--secondary-text-color); white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
  .pf-s:empty { display:none; }
  .pf-pills { display:flex; gap:6px; flex:1 1 0; min-width:0; overflow-x:auto; scrollbar-width:none; padding:8px 6px 6px 2px; }
  .pf-pills::-webkit-scrollbar { display:none; }
  .pf-pill { all:unset; position:relative; flex:none; width:48px; height:40px; box-sizing:border-box; border-radius:999px; cursor:pointer;
             display:grid; place-items:center; color:var(--primary-text-color); border:1px solid var(--divider-color, rgba(0,0,0,.12)); }
  .pf-pill:hover { background:color-mix(in srgb, currentColor 6%, transparent); }
  .pf-pill[aria-selected="true"] { color:var(--pf-accent); border:1.5px solid var(--pf-accent); }
  .pf-pill:focus-visible, .pf-acts > *:focus-visible { outline:2px solid var(--pf-accent); outline-offset:2px; }
  .pf-pill svg { width:20px; height:20px; flex:none; }
  .pf-end { display:flex; align-items:center; gap:8px; flex:0 1 auto; min-width:0; margin-inline-start:auto; }
  .pf-stat { display:inline-flex; align-items:center; gap:6px; padding:5px 11px; border-radius:999px; font-size:12px; font-weight:600;
             white-space:nowrap; color:var(--pf-c); background:color-mix(in srgb, var(--pf-c) 14%, transparent); }
  .pf-stat > i { width:8px; height:8px; border-radius:50%; background:currentColor; flex:none; }
  .pf-stat[hidden] { display:none; }
  .pf-acts { display:flex; gap:8px; }
  .pf-acts > * { all:unset; box-sizing:border-box; cursor:pointer; width:40px; height:40px; border-radius:50%; display:grid; place-items:center;
                 color:var(--primary-text-color); border:1px solid var(--divider-color, rgba(0,0,0,.12)); }
  .pf-acts > *:hover { background:color-mix(in srgb, currentColor 6%, transparent); }
  .pf-acts svg { width:20px; height:20px; }
  .pf-acts .spin svg { animation:hm-spin 1s linear infinite; }
  @container (max-width: 600px) {
    .pf-bar { min-height:0; padding:12px 12px 0 16px; column-gap:10px; row-gap:2px; }
    .pf-names { flex:1 1 0; max-width:none; }
    .pf-pills { order:9; flex:1 0 100%; margin:0 -12px 0 -16px; padding:6px 12px 10px; }
    .pf-stat { width:26px; height:26px; padding:0; justify-content:center; }
    .pf-stat > span { position:absolute; width:1px; height:1px; overflow:hidden; clip:rect(0 0 0 0); white-space:nowrap; }
  }
`;

/**
 * Folds the top bar on scroll. `o`: `top`, `tabs`, `tab` (selectors), `key` (a tab's id from its button), `icons`
 * (id → SVG path, filled), `name`, `sub`, `icon`, `status`, `acts` (selectors in the top bar), `statusColor` (() → CSS
 * colour of the status pill), `accent`, `menu` (() → { hass, narrow }), `folded` (drawn again while folded: start
 * folded). Returns { detach }, or null without a top bar (the tests' stand-in DOM).
 */
export function hmFold(host, o) {
  const root = host.shadowRoot;
  const q = (sel) => root?.querySelector?.(sel) || null;
  const top = q(o.top);
  const tabs = q(o.tabs);
  host.removeAttribute?.("pf-folded");
  if (!top || !tabs) return null;
  const style = document.createElement("style");
  style.textContent = HM_FOLD_CSS;
  root.appendChild(style);
  top.classList.add("pf-top");
  tabs.classList.add("pf-tabs");
  const sense = document.createElement("div");
  sense.className = "pf-sense";
  sense.setAttribute("aria-hidden", "true");
  sense.innerHTML = '<i class="pf-s1"></i><i class="pf-s2"></i>';
  const fold = document.createElement("div");
  fold.className = "pf-fold";
  fold.style.setProperty("--pf-accent", o.accent);
  fold.innerHTML = `<div class="pf-bar"><span class="pf-menu"></span><span class="pf-ic" aria-hidden="true"></span>
    <div class="pf-names"><span class="pf-t"></span><span class="pf-s"></span></div>
    <div class="pf-pills" role="tablist"></div>
    <div class="pf-end"><span class="pf-stat" role="status"></span><div class="pf-acts"></div></div></div>`;
  top.parentNode.insertBefore(sense, top);
  top.parentNode.insertBefore(fold, top);
  const el = (c) => fold.querySelector(c);
  // Home Assistant's menu button, in a shadow root of its own (the panel's look-ups of its own button never find it)
  const menuBtn = document.createElement("ha-menu-button");
  el(".pf-menu").attachShadow?.({ mode: "open" })?.append(menuBtn);
  let folded = false;
  const tabButtons = () => [...tabs.querySelectorAll(o.tab)];

  const sync = () => {
    el(".pf-ic").replaceChildren(...[q(o.icon)?.querySelector("svg")?.cloneNode(true)].filter(Boolean));
    el(".pf-t").textContent = (q(o.name)?.textContent || "").trim();
    el(".pf-s").textContent = (q(o.sub)?.textContent || "").trim();
    const text = (q(o.status)?.textContent || "").trim();
    const stat = el(".pf-stat");
    stat.hidden = !text;
    stat.style.setProperty("--pf-c", o.statusColor());
    stat.setAttribute("aria-label", text);
    stat.innerHTML = `<i></i><span>${hmEsc(text)}</span>`;
    el(".pf-pills").innerHTML = tabButtons()
      .map((b, i) => {
        const label = b.textContent.trim();
        const on = b.classList.contains("active");
        return `<button class="pf-pill" role="tab" data-i="${i}" aria-selected="${on}" tabindex="${on ? 0 : -1}" title="${hmEsc(label)}" aria-label="${hmEsc(label)}"><svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="${o.icons[o.key(b)] || ""}"/></svg></button>`;
      })
      .join("");
    const acts = el(".pf-acts");
    acts.textContent = "";
    for (const a of root.querySelectorAll(o.acts)) {
      const c = a.cloneNode(true);
      // The panel's click handler sees the original only
      for (const n of [c, ...c.querySelectorAll("*")]) for (const at of [...n.attributes]) if (at.name.startsWith("data-")) n.removeAttribute(at.name);
      c.addEventListener("click", (ev) => {
        ev.stopPropagation();
        a.click();
      });
      acts.appendChild(c);
    }
    const m = o.menu();
    menuBtn.hass = m.hass;
    menuBtn.narrow = m.narrow;
  };

  const setFolded = (v) => {
    if (v === folded) return;
    if (v) {
      const room = top.getBoundingClientRect().height + tabs.getBoundingClientRect().height;
      if (!room) return;
      folded = true;
      sync();
      // Measured out of the flow first, so that the content never moves
      fold.style.width = `${top.getBoundingClientRect().width}px`;
      fold.classList.add("pf-measure");
      const h = fold.offsetHeight;
      fold.classList.remove("pf-measure");
      fold.style.width = "";
      fold.style.marginBottom = `${Math.round(room - h)}px`;
      host.setAttribute("pf-folded", "");
    } else {
      folded = false;
      host.removeAttribute("pf-folded");
      fold.style.marginBottom = "";
    }
  };
  el(".pf-pills").addEventListener("click", (ev) => {
    ev.stopPropagation();
    const p = ev.target.closest?.(".pf-pill");
    if (p) tabButtons()[Number(p.dataset.i)]?.click();
  });
  el(".pf-pills").addEventListener("keydown", (ev) => {
    const step = ev.key === "ArrowRight" ? 1 : ev.key === "ArrowLeft" ? -1 : 0;
    const p = ev.target.closest?.(".pf-pill");
    if (!step || !p) return;
    ev.preventDefault();
    const all = [...el(".pf-pills").children];
    all[(Number(p.dataset.i) + step + all.length) % all.length]?.focus();
  });
  let io = null;
  if (typeof IntersectionObserver === "function") {
    const [s1, s2] = sense.children;
    io = new IntersectionObserver((entries) => {
      for (const e of entries) {
        if (e.target === s1 && !e.isIntersecting && e.boundingClientRect.top < (e.rootBounds?.top ?? 0)) setFolded(true);
        if (e.target === s2 && e.isIntersecting) setFolded(false);
      }
    });
    io.observe(s1);
    io.observe(s2);
  }
  if (o.folded) setFolded(true);
  return {
    detach() {
      io?.disconnect();
      host.removeAttribute("pf-folded");
    },
  };
}
