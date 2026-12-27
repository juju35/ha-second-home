// ── Styles ──
import { HM_ACCENT } from "./core.js";

export const HM_CSS = `
:host { display:block; min-height:100%; background:transparent; color:var(--primary-text-color); --hm-accent:${HM_ACCENT};
  --hm-card:var(--card-background-color, #fff); --hm-muted:var(--secondary-text-color, #5b6470); --hm-line:color-mix(in srgb, var(--primary-text-color) 12%, transparent);
  --hm-tile:color-mix(in srgb, var(--primary-text-color) 5%, var(--hm-card)); --hm-shadow:0 1px 3px rgba(31,35,40,.10), 0 12px 30px rgba(60,80,130,.14);
  --hm-good:#1f7a44; --hm-warn:#a05a00; --hm-bad:#c62f2f; --hm-info:#1f62c4; --hm-idle:var(--hm-muted); --hm-cold:#0b7285;
  font-family:var(--ha-font-family-body, Roboto, system-ui, sans-serif); }
:host(.dark) { --hm-accent:#8db8ff; --hm-good:#5fd39a; --hm-warn:#f0ad4e; --hm-bad:#ff8a8a; --hm-info:#7db2ff; --hm-cold:#5cc8dc;
  --hm-card:color-mix(in srgb, #fff 10%, var(--primary-background-color, #111)); --hm-shadow:inset 0 0 0 1px rgba(255,255,255,.08), 0 10px 26px rgba(0,0,0,.45); }
* { box-sizing:border-box; }
.t-good { color:var(--hm-good); } .t-warn { color:var(--hm-warn); } .t-bad { color:var(--hm-bad); } .t-info { color:var(--hm-info); } .t-idle { color:var(--hm-idle); } .t-cold { color:var(--hm-cold); }
/* Top bar: the illustrated header across the page, a ground strip at its foot */
.banner { --hm-sky:#c2d9ef; --hm-hill:#c9dfba; --hm-hill2:#aed292; --hm-ground:#7fb35f; position:relative; height:90px; overflow:hidden; background:linear-gradient(var(--hm-sky), #eff8fd); container:hm-bar / inline-size; }
.banner.night { --hm-sky:#14213d; --hm-hill:#223a35; --hm-hill2:#2b4a3b; --hm-ground:#35573f; background:linear-gradient(var(--hm-sky), #24385c); }
.hills { position:absolute; inset:0; width:100%; height:100%; }
.hm-scene { position:absolute; right:0; bottom:0; height:90px; width:784px; }
.htext { position:absolute; left:12px; top:0; bottom:8px; right:64px; display:flex; align-items:center; gap:12px; min-width:0; }
.htext ha-menu-button { flex:none; color:#1d2330; } .night .htext ha-menu-button { color:#fff; }
.hicon { flex:none; width:44px; height:44px; border-radius:50%; display:grid; place-items:center; color:var(--c); background:rgba(255,255,255,.94); box-shadow:0 2px 8px rgba(20,50,30,.2); }
.night .hicon { background:rgba(20,30,50,.86); }
.trow { display:flex; align-items:center; gap:9px; }
.tt { min-width:0; } .tt .n { font-size:20px; font-weight:700; color:#1d2330; white-space:nowrap; } .tt .sub { font-size:13px; color:#37424f; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; margin-top:2px; }
.night .tt .n { color:#fff; } .night .tt .sub { color:rgba(255,255,255,.82); }
.pill { display:inline-flex; align-items:center; gap:6px; font-size:12px; font-weight:600; border-radius:999px; padding:4px 10px; background:rgba(255,255,255,.94); color:var(--c); white-space:nowrap; }
.pill::before { content:""; width:7px; height:7px; border-radius:50%; background:currentColor; }
.night .pill { background:rgba(20,30,50,.86); }
.hbtns { position:absolute; right:12px; top:0; bottom:8px; display:flex; align-items:center; }
.hbtn { all:unset; box-sizing:border-box; cursor:pointer; width:40px; height:40px; border-radius:50%; display:grid; place-items:center; color:#1d2330; background:rgba(255,255,255,.88); border:1px solid rgba(29,35,48,.18); }
.night .hbtn { color:#fff; background:rgba(20,30,50,.8); border-color:rgba(255,255,255,.25); }
.spin .i { animation:hm-spin 1s linear infinite; } @keyframes hm-spin { to { transform:rotate(360deg); } }
@container hm-bar (max-width: 1080px) { .hm-scene { opacity:0; } }
.tabs { display:flex; gap:4px; padding:0 12px; overflow-x:auto; scrollbar-width:none; background:var(--hm-card); border-bottom:1px solid var(--hm-line); position:sticky; top:0; z-index:2; }
.tabs::-webkit-scrollbar { display:none; }
.tab { all:unset; flex:none; cursor:pointer; padding:12px 10px 10px; font-size:14px; font-weight:500; color:var(--hm-muted); border-bottom:2px solid transparent; white-space:nowrap; }
.tab.active { color:var(--primary-text-color); font-weight:700; border-bottom-color:var(--hm-accent); }
.tab .cnt { font-size:11.5px; font-weight:700; color:var(--hm-warn); margin-inline-start:5px; } .tab .cnt.t-info { color:var(--hm-info); }
button:focus-visible, input:focus-visible { outline:2px solid var(--hm-accent); outline-offset:2px; }
main { max-width:1200px; margin:0 auto; padding:18px 16px 32px; container:hm-main / inline-size; }
main > .b, .col > .b, .grid > .b { min-width:0; }
.stack, .col { display:flex; flex-direction:column; gap:16px; min-width:0; }
.b:empty { display:none; }
.grid { display:grid; gap:16px; align-items:start; } .g2 { grid-template-columns:repeat(2, minmax(0,1fr)); } .g3 { grid-template-columns:repeat(3, minmax(0,1fr)); }
@container hm-main (max-width: 940px) { .g3 { grid-template-columns:repeat(2, minmax(0,1fr)); } }
@container hm-main (max-width: 700px) { .g2, .g3 { grid-template-columns:minmax(0,1fr); } }
.card { background:var(--hm-card); border-radius:16px; padding:16px; box-shadow:var(--hm-shadow); min-width:0; }
.h { display:flex; justify-content:space-between; align-items:baseline; gap:10px; margin:0 0 10px; font-size:15px; } .h span { font-size:12px; font-weight:500; color:var(--hm-muted); text-align:end; }
.split { display:grid; gap:16px; align-items:start; grid-template-columns:minmax(0,1.42fr) minmax(0,1fr); } .split.even { grid-template-columns:repeat(2, minmax(0,1fr)); }
@container hm-main (max-width: 860px) { .split, .split.even { grid-template-columns:minmax(0,1fr); } }
.h .t-good { color:var(--hm-good); } .h .t-warn { color:var(--hm-warn); } .b > .figs .fig { background:var(--hm-card); box-shadow:var(--hm-shadow); }
/* The house and the labels of its rooms */
.house { position:relative; border-radius:16px; overflow:hidden; box-shadow:var(--hm-shadow); container:hm-house / inline-size; } .cut { display:block; width:100%; height:100%; }
.rtag { all:unset; box-sizing:border-box; cursor:pointer; position:absolute; margin:5px 0 0 5px; display:flex; align-items:center; gap:6px; padding:4px 8px; border-radius:8px; font-size:11.5px; line-height:1.2; color:#3b4352; background:rgba(255,255,255,.95); box-shadow:0 1px 4px rgba(30,20,10,.35); white-space:nowrap; } .rtag b { font-size:13.5px; } .rn { overflow:hidden; text-overflow:ellipsis; } .rc { display:inline-flex; gap:5px; }
.rtag { max-width:calc(100% - 10px); } :host(.dark) .rtag, :host(.dark) .hlab { color:#c9d0db; background:rgba(22,30,46,.94); }
.rmore { all:unset; box-sizing:border-box; cursor:pointer; position:absolute; display:flex; flex-direction:column; align-items:center; justify-content:center; font-size:11.5px; color:#3b4352; } .rmore b { font-size:18px; color:#174b96; } .dim .rmore { color:#dfe6f0; } .dim .rmore b { color:#a9cbff; }
.rtag:focus-visible, .rmore:focus-visible, .cam:focus-visible, .room:focus-visible, .look:focus-visible { outline:2px solid var(--hm-accent); outline-offset:2px; }
.hlab { position:absolute; top:14px; display:flex; align-items:center; gap:7px; padding:5px 10px 5px 8px; border-radius:10px; font-size:11.5px; line-height:1.3; color:#4b5362; background:rgba(255,255,255,.95); box-shadow:0 2px 7px rgba(20,30,50,.24); white-space:nowrap; } .hlab b { display:block; font-size:14px; } .hlab b.t-idle { color:inherit; } .hlab.l { left:14px; } .hlab.r { right:14px; }
@container hm-house (max-width: 560px) { .crowd .rtag:not(.named) .rn { display:none; } .rtag .rc { display:none; } .rtag { margin:3px 0 0 3px; padding:2px 6px; } .hlab { top:8px; padding:3px 7px; font-size:11px; } .hlab b { font-size:12.5px; } .hlab.l { left:8px; } .hlab.r { right:8px; } }
.ico { flex:none; border-radius:50%; display:inline-flex; align-items:center; justify-content:center; background:color-mix(in srgb, currentColor 15%, transparent); }
.i { flex:none; display:block; }
/* Lines, tiles, figures */
.rows { display:flex; flex-direction:column; } .row { display:flex; align-items:center; gap:10px; padding:9px 0; min-width:0; } .row + .row { border-top:1px solid var(--hm-line); }
.g { flex:1; min-width:0; } .row .n, .task .n { font-size:13.5px; font-weight:600; overflow-wrap:anywhere; } .row .s:not([class*="t-"]), .task .s { color:var(--hm-muted); } .row .s, .task .s { font-size:12.5px; margin-top:1px; } .row > b { font-size:13.5px; white-space:nowrap; }
.tasks { display:flex; flex-direction:column; gap:8px; } .task { display:flex; align-items:center; flex-wrap:wrap; gap:10px; padding:10px; border-radius:10px; background:var(--hm-tile); } .task .g { flex:1 1 170px; } .task .acts { margin:0; }
.acts { display:flex; flex-wrap:wrap; gap:8px; margin-top:12px; }
.figs { display:grid; grid-template-columns:repeat(auto-fit, minmax(110px, 1fr)); gap:8px; } .fig { background:var(--hm-tile); border-radius:10px; padding:10px 12px; min-width:0; } .fig span { font-size:12px; color:var(--hm-muted); } .fig b { display:block; font-size:18px; margin-top:2px; overflow-wrap:anywhere; }
.figs + .rows, .acts + .rows, .figs + .acts { margin-top:10px; }
.range b { font-size:16px; } .scale { position:relative; height:8px; border-radius:4px; background:color-mix(in srgb, var(--primary-text-color) 13%, transparent); margin:10px 0 7px; } .scale i { position:absolute; height:8px; border-radius:4px; background:color-mix(in srgb, var(--hm-good) 50%, transparent); } .scale u { position:absolute; top:-3px; width:14px; height:14px; margin-left:-7px; border-radius:50%; background:var(--hm-card); border:3px solid currentColor; }
.track { display:block; min-width:70px; height:8px; border-radius:4px; overflow:hidden; background:color-mix(in srgb, var(--primary-text-color) 13%, transparent); } .track i { display:block; height:8px; border-radius:4px; background:currentColor; } .row .track { margin-top:6px; max-width:320px; }
/* Buttons: outlined, never filled */
.btn { font:inherit; font-size:13px; font-weight:500; min-height:36px; padding:0 13px; border-radius:18px; cursor:pointer; display:inline-flex; align-items:center; gap:6px; white-space:nowrap; background:transparent; color:var(--primary-text-color); border:1px solid color-mix(in srgb, var(--primary-text-color) 18%, transparent); }
.btn:not([disabled]):hover { background:color-mix(in srgb, var(--hm-accent) 8%, transparent); border-color:color-mix(in srgb, var(--hm-accent) 45%, transparent); }
.btn.on { border-color:var(--hm-accent); color:var(--hm-accent); font-weight:600; } .btn.arm { border-color:var(--hm-bad); color:var(--hm-bad); font-weight:600; } .btn.round { width:40px; height:40px; padding:0; justify-content:center; border-radius:50%; } .btn[disabled] { opacity:.5; cursor:default; }
.step { display:inline-flex; align-items:center; gap:6px; } .step b { min-width:62px; text-align:center; font-size:13.5px; }
.sw { all:unset; box-sizing:border-box; flex:none; cursor:pointer; width:44px; height:40px; display:grid; place-items:center; } .sw i { position:relative; width:40px; height:22px; border-radius:11px; background:color-mix(in srgb, var(--primary-text-color) 32%, transparent); } .sw i::after { content:""; position:absolute; top:2px; left:2px; width:18px; height:18px; border-radius:50%; background:#fff; transition:left .15s; } .sw.on i { background:var(--hm-info); } .sw.on i::after { left:20px; } .sw:focus-visible { outline:2px solid var(--hm-accent); }
.curve { display:block; width:100%; height:auto; } .curve text { font-size:11.5px; fill:var(--hm-muted); } .gl { stroke:var(--hm-line); }
@container hm-main (max-width: 700px) { .curve text { font-size:18px; } }
.legend { display:inline-flex; font-size:12px; color:var(--hm-muted); flex-wrap:wrap; gap:4px 12px; justify-content:flex-end; } .legend i { display:inline-block; width:9px; height:9px; border-radius:50%; margin-inline-end:5px; }
.gz { stroke:var(--hm-cold); stroke-dasharray:4 4; } .gw { stroke:var(--hm-warn); stroke-dasharray:4 4; opacity:.7; }
.muted { color:var(--hm-muted); font-size:13px; font-weight:400; } p.muted { margin:0 0 8px; line-height:1.45; }
.sub { display:flex; justify-content:space-between; gap:10px; margin:16px 0 6px; font-size:13.5px; } .sub span { font-weight:500; font-size:12px; color:var(--hm-muted); text-align:end; }
.acts.first { margin:0 0 12px; }
.tiles { display:grid; grid-template-columns:repeat(auto-fit, minmax(170px, 1fr)); gap:8px; } .tile { display:flex; align-items:center; gap:10px; padding:10px; border-radius:10px; background:var(--hm-tile); min-width:0; } .tile .n { font-size:13px; font-weight:600; } .tile .s { font-size:12px; color:var(--hm-muted); }
/* Cameras: one wide; two side by side; one big and the others under it */
.cams { display:grid; gap:8px; margin-bottom:8px; grid-template-columns:repeat(6, minmax(0,1fr)); } .cam { all:unset; cursor:pointer; position:relative; overflow:hidden; border-radius:10px; aspect-ratio:16/9; background:#20262f; grid-column:span 2; } .cam:first-child { grid-column:1 / -1; } .cams.n2 .cam, .cams.n3 .cam:not(:first-child) { grid-column:span 3; }
/* The big one can be zoomed in on: the picture alone is scaled; one finger scrolls the page until then */
.cams { position:relative; } .cam[data-action="more"] { touch-action:pan-x pan-y; user-select:none; -webkit-user-select:none; -webkit-touch-callout:none; } .cam[zoomed] { touch-action:none; cursor:grab; } .cam[zoomed]:active { cursor:grabbing; } .cam > :is(img, .lv) { transform-origin:0 0; -webkit-user-drag:none; } .cam[zoom-ease] > :is(img, .lv) { transition:transform .2s ease-out; } @media (prefers-reduced-motion: reduce) { .cam[zoom-ease] > :is(img, .lv) { transition:none; } }
.unzoom { all:unset; position:absolute; box-sizing:border-box; min-width:46px; height:30px; padding:0 10px; border-radius:999px; text-align:center; cursor:pointer; font-size:13px; font-weight:600; font-variant-numeric:tabular-nums; color:#fff; background:rgba(20,26,36,.74); } .unzoom:focus-visible { outline:2px solid var(--hm-accent); outline-offset:2px; }
.cam img { display:block; width:100%; height:100%; object-fit:cover; } .cam b, .cmo { position:absolute; left:8px; bottom:8px; max-width:calc(100% - 16px); box-sizing:border-box; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; padding:3px 10px; border-radius:999px; font-size:12px; color:#fff; background:rgba(20,26,36,.74); } .cmo { bottom:auto; top:8px; font-style:normal; font-weight:600; background:#a3341f; } .cmore { position:absolute; inset:0; display:grid; place-items:center; font-size:22px; font-weight:700; color:#fff; background:rgba(15,20,30,.55); } .nocam { position:absolute; inset:0; display:flex; flex-direction:column; align-items:center; justify-content:center; gap:4px; font-size:12px; color:#c3cad5; }
/* Their names, set to fade out or left out; a motion stays */
.lv { display:block; width:100%; height:100%; } .lv > * { display:block; width:100%; height:100%; }
/* The Live button, in the area of the picture it is over */
.cams { grid-template-rows:auto; } .live { all:unset; box-sizing:border-box; position:absolute; right:8px; bottom:8px; grid-row:1 / 2; grid-column:1 / -1; display:inline-flex; align-items:center; gap:6px; min-height:30px; padding:0 12px; border-radius:999px; cursor:pointer; font-size:13px; font-weight:600; color:#fff; background:rgba(20,26,36,.74); } .cams.n2 .live.l0 { grid-column:1 / 4; } .cams.n2 .live.l1 { grid-column:4 / 7; } .live i { width:8px; height:8px; border-radius:50%; background:#ff5a4d; } .live.wait i { background:#aab3c0; } .live:focus-visible { outline:2px solid var(--hm-accent); outline-offset:2px; }
.fdown { position:absolute; left:8px; bottom:38px; max-width:calc(100% - 16px); box-sizing:border-box; display:inline-flex; align-items:center; gap:5px; padding:3px 10px 3px 8px; border-radius:999px; font-size:12px; font-style:normal; color:#fff; background:rgba(20,26,36,.74); } .fdown span { min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; } .fdown svg { flex:none; color:#ffb74d; } :host([no-names]) .fdown { bottom:8px; }
.cam:has(~ .live) b { max-width:calc(100% - 110px); }
/* Two pictures side by side on a phone: the icon alone, the name keeps its place */
@media (max-width:600px) { .cams.n2 .live { width:32px; padding:0; gap:0; justify-content:center; font-size:0; } .cams.n2 .cam:has(~ .live) b { max-width:calc(100% - 52px); } .cams.n2 .fdown { left:6px; max-width:calc(100% - 12px); padding:2px 7px 2px 5px; gap:4px; font-size:11px; } .cams.n2 .nocam { bottom:26px; } }
.cam b { transition:opacity .3s; } :host([names-out]) .cam b { opacity:0; } :host([no-names]) .cam b { display:none; }
.stay { display:flex; align-items:center; flex-wrap:wrap; gap:12px; } .stay .g { flex:1 1 150px; } .big { font-size:20px; font-weight:700; letter-spacing:-.01em; }
.ck { flex:none; width:26px; height:26px; border-radius:50%; display:grid; place-items:center; background:color-mix(in srgb, currentColor 15%, transparent); }
/* The steps before a stay: across the page, down it on a phone */
.steps { display:flex; padding-top:4px; } .stp { position:relative; flex:1; min-width:0; text-align:center; } .stp:not(:last-child)::before { content:""; position:absolute; top:23px; left:50%; width:100%; height:3px; background:var(--hm-line); } .stp.done::before { background:color-mix(in srgb, var(--hm-good) 55%, transparent); }
.stp i { position:relative; width:48px; height:48px; border-radius:50%; display:inline-grid; place-items:center; color:var(--hm-muted); background:var(--hm-card); border:2px solid color-mix(in srgb, var(--hm-muted) 40%, var(--hm-card)); } .stp.done i { color:var(--hm-good); border-color:var(--hm-good); } .stp.now i { color:var(--hm-info); border-color:var(--hm-info); }
.stp span { display:block; padding:0 4px; font-size:12px; color:var(--hm-muted); margin-top:3px; } .stp b { display:block; padding:0 4px; font-size:13.5px; margin-top:1px; }
@container hm-main (max-width: 860px) { .steps { flex-direction:column; gap:14px; } .stp { display:flex; align-items:center; gap:12px; text-align:start; } .stp i { flex:none; } .stp:not(:last-child)::before { left:23px; top:48px; width:3px; height:100%; } .stp span, .stp b { padding:0; } }
.both { display:grid; grid-template-columns:repeat(auto-fit, minmax(210px, 1fr)); gap:8px 24px; } .hpic { height:110px; border-radius:10px; overflow:hidden; margin-bottom:10px; } .hpic svg { display:block; width:100%; height:100%; } .hh { display:flex; justify-content:space-between; align-items:baseline; gap:8px; padding-bottom:4px; } .hh span { font-size:12px; font-weight:600; }
.roomg { display:grid; grid-template-columns:repeat(auto-fill, minmax(230px, 1fr)); gap:8px; } .room { all:unset; box-sizing:border-box; cursor:pointer; display:flex; align-items:center; gap:10px; padding:10px; border-radius:10px; background:var(--hm-tile); min-width:0; } .room[disabled] { cursor:default; } .room .n, .room .s { display:block; } .room .n { font-size:13.5px; font-weight:600; overflow-wrap:anywhere; } .room .s { font-size:12.5px; color:var(--hm-muted); margin-top:1px; } .room .s b { font-size:14px; }
.colds { display:flex; flex-direction:column; gap:10px; } .cold { display:grid; grid-template-columns:minmax(70px, 110px) minmax(0,1fr) 58px; align-items:center; gap:10px; font-size:13px; } .cold b { text-align:end; } .cold .track { position:relative; } .cold u { position:absolute; top:0; bottom:0; width:2px; background:var(--hm-bad); } .cold > span:first-child { overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.mh { display:flex; align-items:center; justify-content:space-between; margin-bottom:10px; } .month { display:grid; grid-template-columns:repeat(7, minmax(0,1fr)); gap:4px 0; margin-bottom:12px; font-size:13.5px; text-align:center; } .wd { font-size:12px; color:var(--hm-muted); } .d { position:relative; height:38px; display:grid; place-items:center; } .d.out { opacity:.45; } .d.st { background:color-mix(in srgb, var(--hm-info) 18%, transparent); font-weight:600; } .d.today { box-shadow:inset 0 0 0 2px var(--hm-accent); border-radius:10px; font-weight:700; } .d i { position:absolute; bottom:4px; width:6px; height:6px; border-radius:50%; background:var(--hm-warn); }
.recs { padding:0; } .rech { all:unset; box-sizing:border-box; width:100%; display:flex; align-items:center; justify-content:space-between; padding:14px 16px; font-size:15px; cursor:pointer; border-radius:16px; } .rech:focus-visible { outline:2px solid var(--hm-accent); outline-offset:-2px; } .chev { display:inline-flex; color:var(--hm-muted); } .chev.open { transform:rotate(90deg); } .recs :is(hm-recordings, hm-recordings-all) { padding:0 16px 16px; --secondary-background-color:color-mix(in srgb, var(--primary-text-color) 9%, transparent); }
.folders { display:grid; gap:10px; margin-top:12px; }
.form { display:grid; grid-template-columns:repeat(auto-fit, minmax(190px, 1fr)); gap:10px; } .form .acts, .form p { grid-column:1 / -1; margin:0; font-size:13px; } .form label, .field { display:flex; flex-direction:column; gap:4px; font-size:12.5px; color:var(--hm-muted); } .field { max-width:320px; }
input, select { font:inherit; font-size:14px; min-height:40px; min-width:0; padding:0 10px; box-sizing:border-box; color:var(--primary-text-color); background:var(--hm-card); border:1px solid color-mix(in srgb, var(--primary-text-color) 22%, transparent); border-radius:10px; } :host(.dark) { color-scheme:dark; } select { max-width:140px; font-size:13px; } select:focus-visible { outline:2px solid var(--hm-accent); outline-offset:2px; }
.looks { display:grid; grid-template-columns:repeat(auto-fit, minmax(150px, 1fr)); gap:12px; } .look { all:unset; box-sizing:border-box; cursor:pointer; padding:5px; border-radius:12px; border:2px solid transparent; text-align:center; font-size:13px; } .look .cut { aspect-ratio:1.3; height:auto; border-radius:8px; margin-bottom:6px; } .look.on { border-color:var(--hm-accent); }
.row.set { flex-wrap:wrap; } .row.set .g { flex:1 1 200px; } .set .acts { margin:0; }
/* The rooms of the settings and the window of their pictures */
.ilp { display:block; flex:none; width:104px; aspect-ratio:5/3; object-fit:cover; border-radius:8px; background:var(--hm-tile); } .how { display:inline-block; margin-inline-start:8px; padding:1px 8px; border-radius:10px; font-size:12px; line-height:16px; color:var(--hm-warn); background:color-mix(in srgb, var(--hm-warn) 14%, transparent); }
.ildo { flex:0 1 auto; margin-inline-start:auto; min-width:0; display:flex; align-items:center; justify-content:flex-end; gap:8px; } .ila { display:flex; } .ildo .btn.round { width:38px; height:38px; min-height:38px; background:var(--hm-card); } .ildo .btn[disabled] { opacity:.3; }
.rgrip { display:grid; place-items:center; flex:none; width:28px; height:44px; margin-inline:-6px -4px; color:var(--secondary-text-color); cursor:grab; touch-action:none; --mdc-icon-size:20px; }
.ilr.drag { position:relative; z-index:3; background:var(--hm-card); box-shadow:0 0 0 2px var(--primary-color), 0 10px 24px rgb(10 20 50/.3); } .ilr.drag .rgrip { cursor:grabbing; }
.ilg { display:grid; gap:6px; } .ilr .g { flex:1 1 130px; } .ilr .n { font-size:15px; line-height:20px; font-weight:600; overflow-wrap:anywhere; } .ilr .s { font-size:12.5px; color:var(--hm-muted); } .ilr.off .ilp { filter:grayscale(1); opacity:.55; } .ilr.off .n { color:var(--hm-muted); }
.lnk { all:unset; cursor:pointer; font-size:13px; line-height:18px; color:var(--hm-muted); text-decoration:underline; text-underline-offset:3px; } .lnk:focus-visible { outline:2px solid var(--hm-accent); outline-offset:3px; border-radius:4px; }
.ilr { display:flex; flex-wrap:wrap; align-items:center; gap:8px 12px; min-width:0; padding:8px 10px; border-radius:12px; background:var(--hm-tile); } .ilw { flex:1 1 auto; display:flex; box-sizing:border-box; overflow:hidden; border:1px solid color-mix(in srgb, var(--primary-text-color) 18%, transparent); border-radius:19px; }
.ilw button { font:inherit; font-size:13px; font-weight:500; line-height:16px; flex:1 1 auto; min-width:0; min-height:36px; padding:4px 12px; overflow-wrap:anywhere; cursor:pointer; border:0; background:none; color:var(--hm-muted); }
.ilw button[aria-pressed=true] { background:color-mix(in srgb, var(--hm-accent) 14%, transparent); color:var(--primary-text-color); } .ilw button:focus-visible { outline:2px solid var(--hm-accent); outline-offset:-3px; border-radius:18px; }
@container hm-main (max-width: 600px) { .ildo { flex:1 1 100%; flex-wrap:wrap; } .ilw { flex-basis:100%; } .ilw button { padding:4px 6px; } }
.picker { box-sizing:border-box; width:min(900px, calc(100vw - 24px)); max-height:min(760px, calc(100dvh - 32px)); padding:16px; border:0; border-radius:16px; color:var(--primary-text-color); background:var(--hm-card); box-shadow:var(--hm-shadow); } .picker[open] { display:flex; flex-direction:column; } .picker::backdrop { background:rgba(10,14,22,.5); }
.picker > * { flex:none; } .pkh { display:flex; align-items:flex-start; gap:10px; margin-bottom:10px; } .pkh h2 { flex:1; min-width:0; margin:6px 0 0; font-size:17px; overflow-wrap:anywhere; } .picker .pkl { flex:1 1 auto; min-height:0; overflow:auto; margin-top:12px; padding:3px; } .pkl h3 { margin:14px 0 8px; font-size:13px; color:var(--hm-muted); } .picker .acts { justify-content:flex-end; }
.ils { display:grid; grid-template-columns:repeat(auto-fill, minmax(130px, 1fr)); gap:10px; } .ilk { box-sizing:border-box; font:inherit; font-size:13px; text-align:start; cursor:pointer; padding:4px; color:inherit; background:transparent; border:2px solid var(--hm-line); border-radius:12px; } .ilk .ilp { width:100%; } .ilk b { display:block; padding:6px 4px 2px; font-weight:600; }
.ilk:hover { border-color:color-mix(in srgb, var(--hm-accent) 45%, transparent); } .ilk[aria-pressed=true] { border-color:var(--hm-accent); background:color-mix(in srgb, var(--hm-accent) 10%, transparent); } .ilk.auto { display:flex; align-items:center; gap:12px; width:100%; padding:8px 14px; font-size:12px; } .ilk.auto b { padding:0; font-size:14px; }
@media (max-width:600px) { .ils { grid-template-columns:repeat(2, minmax(0,1fr)); } }
.empty { font-size:13.5px; color:var(--hm-muted); margin:4px 0; }
.toast { position:sticky; bottom:16px; z-index:5; margin:16px auto 0; width:fit-content; max-width:100%; padding:10px 16px; border-radius:10px; font-size:13.5px; color:var(--hm-bad); background:var(--hm-card); box-shadow:var(--hm-shadow); }
@media (prefers-reduced-motion: reduce) { * { animation:none !important; transition:none !important; } }
`;
