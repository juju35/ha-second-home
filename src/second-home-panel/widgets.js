// ── The pieces every tab is made of ──
import { hmEsc, hmFmt, hmTe } from "./core.js";
import { HM_PATHS } from "./icons.js";

export const hmIcon = (name, size = 20) => `<svg class="i" width="${size}" height="${size}" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="${HM_PATHS[name]}"/></svg>`;
/** A round tinted icon. */
export const hmDot = (name, tone, size = 36) => `<span class="ico t-${tone}" style="width:${size}px;height:${size}px">${hmIcon(name, Math.round(size * 0.55))}</span>`;
/** An outlined button; `data` becomes its data-* attributes, the action read by the panel. */
export const hmBtn = (label, icon, data, { on = false, wide = true } = {}) =>
  `<button class="btn${on ? " on" : ""}${wide ? "" : " round"}"${on ? ' aria-pressed="true"' : ""}${Object.entries(data).map(([k, v]) => ` data-${k}="${hmEsc(typeof v === "object" ? JSON.stringify(v) : v)}"`).join("")}${wide ? "" : ` aria-label="${hmEsc(label)}" title="${hmEsc(label)}"`}>${icon ? hmIcon(icon, 16) : ""}${wide ? hmEsc(label) : ""}</button>`;
/** A call of a Home Assistant service, as the data of a button. */
export const hmCall = (service, entity, data) => ({ action: "call", service, entity, ...(data ? { data } : {}) });
export const hmCard = (title, note, body, cls = "") => `<div class="card ${cls}">${title ? `<h2 class="h"><b>${hmEsc(title)}</b>${note ? `<span>${note}</span>` : ""}</h2>` : ""}${body}</div>`;
/** A line of a card: icon, name, state, what ends it. */
export const hmRow = (icon, tone, name, sub, end = "") => `<div class="row">${icon ? hmDot(icon, tone, 32) : ""}<div class="g"><div class="n">${hmEsc(name)}</div>${sub ? `<div class="s t-${tone}">${sub}</div>` : ""}</div>${end}</div>`;
export const hmRows = (rows) => `<div class="rows">${rows.filter(Boolean).join("")}</div>`;
/** A figure: its label, its value and its unit. */
export const hmFig = (label, value, tone = "") => `<div class="fig"><span>${hmEsc(label)}</span><b${tone ? ` class="t-${tone}"` : ""}>${hmEsc(value)}</b></div>`;
export const hmFigs = (figs) => {
  const list = figs.filter(Boolean);
  return list.length ? `<div class="figs">${list.join("")}</div>` : "";
};
export const hmBar = (pct, tone) => `<span class="track"><i class="t-${tone}" style="width:${Math.max(0, Math.min(100, pct || 0)).toFixed(0)}%"></i></span>`;
export const hmStepper = (value, data, less, more) => `<span class="step">${hmBtn(less, "minus", { ...data, by: -1 }, { wide: false })}<b>${hmEsc(value)}</b>${hmBtn(more, "plus", { ...data, by: 1 }, { wide: false })}</span>`;
export const hmSwitch = (on, label, data) => `<button class="sw${on ? " on" : ""}" role="switch" aria-checked="${!!on}" aria-label="${hmEsc(label)}"${Object.entries(data).map(([k, v]) => ` data-${k}="${hmEsc(typeof v === "object" ? JSON.stringify(v) : v)}"`).join("")}><i></i></button>`;
export const hmEmpty = (key) => `<p class="empty">${hmTe(key)}</p>`;

// A smooth line through its points (Catmull-Rom), never past the points' own range
const hmLine = (p) => {
  let d = `M${p[0][0].toFixed(1)} ${p[0][1].toFixed(1)}`;
  for (let n = 0; n < p.length - 1; n++) {
    const [a, b, c, e] = [p[n - 1] || p[n], p[n], p[n + 1], p[n + 2] || p[n + 1]];
    const f = (v) => v.toFixed(1);
    d += ` C${f(b[0] + (c[0] - a[0]) / 6)} ${f(b[1] + (c[1] - a[1]) / 6)} ${f(c[0] - (e[0] - b[0]) / 6)} ${f(c[1] - (e[1] - b[1]) / 6)} ${f(c[0])} ${f(c[1])}`;
  }
  return d;
};
/** Curves over the same days: `series` [[t, value][], colour][]; `marks` [t, colour, icon][] under them. */
export const hmCurve = (hass, series, left, right, { marks = [], zero = false, level = null, w = 560, dots = [], ticks = [] } = {}) => {
  const all = series.flatMap(([pts]) => pts);
  if (all.length < 2) return "";
  const degrees = (v) => hmEsc(hmFmt(hass, Math.round(v * 2) / 2 || 0, level === null ? 0 : 1));
  const ys = [...all.map((p) => p[1]), ...(level === null ? [] : [level])];
  const xs = all.map((p) => p[0]);
  const pad = Math.max(0.5, (Math.max(...ys) - Math.min(...ys)) * 0.12);
  const [lo, hi] = [Math.min(...ys) - pad, Math.max(...ys) + pad];
  const [from, to] = [Math.min(...xs), Math.max(...xs)];
  const X = (t) => 44 + ((t - from) / (to - from || 1)) * (w - 56);
  const Y = (v) => 126 - ((v - lo) / (hi - lo)) * 112;
  const h = marks.length ? 176 : 150;
  const line = (v, cls) => `<path class="${cls}" d="M44 ${Y(v).toFixed(1)}H${w - 4}"/>`;
  return `<svg class="curve" viewBox="0 0 ${w} ${h}" role="img" aria-label="${hmEsc(`${left} – ${right}`)}">${[lo + pad, (lo + hi) / 2, hi - pad].map((v) => `${line(v, "gl")}<text x="38" y="${(Y(v) + 4).toFixed(1)}" text-anchor="end">${degrees(v)}°</text>`).join("")}${zero && lo < 0 && hi > 0 ? line(0, "gz") : ""}${level === null ? "" : line(level, "gw")}${series
    .filter(([pts]) => pts.length > 1)
    .map(([pts, c]) => `<path d="${hmLine(pts.map(([t, v]) => [X(t), Y(v)]))}" fill="none" stroke="${c}" stroke-width="2.5" stroke-linecap="round"/>`)
    .join("")}${dots.map(([t, v, c]) => `<circle cx="${X(t).toFixed(1)}" cy="${Y(v).toFixed(1)}" r="4.5" fill="var(--hm-card)" stroke="${c}" stroke-width="2.5"/>`).join("")}${marks
    .filter(([t]) => t >= from && t <= to)
    .map(([t, c, icon]) => `<path d="M${X(t).toFixed(1)} 12V132" stroke="${c}" stroke-dasharray="2 3"/><circle cx="${X(t).toFixed(1)}" cy="143" r="11" fill="var(--hm-card)" stroke="${c}" stroke-width="1.5"/><path transform="translate(${(X(t) - 7).toFixed(1)} 136) scale(.583)" d="${HM_PATHS[icon]}" fill="${c}"/>`)
    .join("")}${
    ticks.length
      ? ticks.map(([t, text]) => `<path class="gl" d="M${X(t).toFixed(1)} 14V130"/><text x="${X(t).toFixed(1)}" y="${h - 4}" text-anchor="middle">${hmEsc(text)}</text>`).join("")
      : `<text x="44" y="${h - 4}">${hmEsc(left)}</text><text x="${w - 4}" y="${h - 4}" text-anchor="end">${hmEsc(right)}</text>`
  }</svg>`;
};
