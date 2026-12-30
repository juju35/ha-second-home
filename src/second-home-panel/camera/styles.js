// The stylesheet of a camera wall: the tiles (label, buttons, pan & tilt pad, fullscreen) and the privacy badges.
// --hc-glass is the smoked glass of everything laid over the images; the buttons show on hover with a mouse, always on
// touch.
export const HC_WALL_STYLE = `
:host { display: grid; grid-template-columns: minmax(0, 1fr); --hc-on: var(--success-color, #43a047); --hc-on-ink: color-mix(in srgb, var(--hc-on) 60%, var(--primary-text-color, #212121)); --hc-live: var(--error-color, #db4437); --hc-glass: rgba(14, 16, 20, 0.46); --hc-glass-line: rgba(255, 255, 255, 0.14); }
.chips { display: flex; flex-wrap: wrap; gap: 8px; }
.chip { display: inline-flex; align-items: center; gap: 5px; max-width: 100%; min-width: 0; box-sizing: border-box; font-size: 11px; font-weight: 500; line-height: 18px; padding: 1px 9px 1px 7px; border-radius: 12px; cursor: pointer; white-space: nowrap; user-select: none; background: var(--secondary-background-color, rgba(128,128,128,0.12)); color: var(--primary-text-color); }
.chip ha-icon { --mdc-icon-size: 13px; flex: none; }
.chip > span:last-child { min-width: 0; overflow: hidden; text-overflow: ellipsis; }
.chip.private { background: color-mix(in srgb, var(--hc-on) 16%, transparent); color: var(--hc-on-ink); }
.chip.private:hover { background: color-mix(in srgb, var(--hc-on) 24%, transparent); }
.chip.pending { cursor: progress; color: var(--secondary-text-color); }
.chip.bell.mute { color: var(--secondary-text-color); }
.chip.solo-icon { padding: 1px 7px; }
.pair { display: inline-flex; gap: 2px; min-width: 0; max-width: 100%; }
.pair > .chip:first-child { border-top-right-radius: 4px; border-bottom-right-radius: 4px; min-width: 0; }
.pair > .chip:last-child { border-top-left-radius: 4px; border-bottom-left-radius: 4px; flex: none; }
.chip.dis { opacity: 0.5; cursor: not-allowed; color: var(--secondary-text-color); }
.chip:focus-visible { outline: 2px solid var(--primary-color, #03a9f4); outline-offset: 1px; }
.dot { width: 6px; height: 6px; border-radius: 50%; flex-shrink: 0; background: var(--hc-live); }
.pending ha-icon { animation: hc-spin 0.9s linear infinite; }
@keyframes hc-spin { to { transform: rotate(360deg); } }
@keyframes hc-live { 50% { opacity: 0.35; } }
.head:not(:empty) { margin-bottom: 12px; }
.head > .badges .chip { font-size: 13px; line-height: 20px; padding: 7px 14px 7px 12px; border-radius: 17px; gap: 8px; }
.head > .badges .chip ha-icon { --mdc-icon-size: 16px; }
.head > .badges .chip.solo-icon { padding: 7px 12px; }
.head > .badges .chip .dot { width: 8px; height: 8px; }
.chip.motion:not(.private):not(.dis) { background: color-mix(in srgb, var(--warning-color, #ffa600) 16%, transparent); color: color-mix(in srgb, var(--warning-color, #ffa600) 45%, var(--primary-text-color, #212121)); box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--warning-color, #ffa600) 35%, transparent); }
.grid { gap: 8px; }
.tile { border-radius: 12px; }
:is(.tile.motion, .tile.sound) { outline: 2px solid var(--warning-color, #ffa600); outline-offset: -2px; }
.grid { display: grid; gap: 8px; }
.tile { position: relative; aspect-ratio: var(--hc-ratio, 1.7778); border-radius: 12px; overflow: hidden; background: #0d0f12; container-type: size; contain-intrinsic-width: 240px; }
.tile::after { content: ""; position: absolute; inset: 0; border-radius: inherit; box-shadow: inset 0 0 0 1px rgba(255,255,255,0.07); pointer-events: none; }
:is(.tile:fullscreen, .tile.pseudo)::after { display: none; }
.open { position: absolute; inset: 0; outline: none; border-radius: inherit; -webkit-tap-highlight-color: transparent; }
.open:focus-visible { box-shadow: inset 0 0 0 2px var(--primary-color, #03a9f4); }
.tile { touch-action: pan-x pan-y; }
.tile.zoomed, :is(.tile:fullscreen, .tile.pseudo) { touch-action: none; }
.open { user-select: none; -webkit-user-select: none; -webkit-touch-callout: none; }
.tile > hm-camera-stream { transform-origin: 0 0; }
.tile.zoom-ease > hm-camera-stream { transition: transform 0.2s ease-out; }
@media (prefers-reduced-motion: reduce) { .tile.zoom-ease > hm-camera-stream { transition: none; } }
.open { cursor: zoom-in; }
:is(.tile:fullscreen, .tile.pseudo) .open { cursor: zoom-out; }
.tile.zoomed .open { cursor: grab; }
.tile.zoomed .open:active { cursor: grabbing; }
.tile :is(hm-camera-stream, ha-camera-stream, ha-web-rtc-player, ha-hls-player, hm-camera-still) { display: block; width: 100%; height: 100%; --video-max-height: 100%; }
:is(.tile:fullscreen, .tile.pseudo) { display: flex; align-items: center; justify-content: center; border-radius: 0; background: #000; }
.tile.pseudo { position: fixed; inset: 0; z-index: 10000; aspect-ratio: auto; }
.tile.pseudo:popover-open { width: 100%; height: 100%; max-width: none; max-height: none; margin: 0; padding: 0; border: 0; overflow: hidden; color: inherit; }
.tile.pseudo::backdrop { background: #000; }
:is(.tile:fullscreen, .tile.pseudo) :is(hm-camera-stream, ha-camera-stream, ha-web-rtc-player, ha-hls-player, hm-camera-still) { height: auto; --video-max-height: 100vh; }
.tile.off hm-camera-stream { display: none; }
.na { position: absolute; inset: 0; display: none; flex-direction: column; align-items: center; justify-content: center; gap: 8px; font-size: 12px; color: rgba(255,255,255,0.62); background: radial-gradient(circle at 50% 42%, #2a2e35, #121418 72%); }
.na ha-icon { --mdc-icon-size: 20px; width: 40px; height: 40px; display: flex; align-items: center; justify-content: center; border-radius: 50%; background: rgba(255,255,255,0.07); }
.tile.off .na { display: flex; }
.tile:is(.off, .loading) .label .dot { display: none; }
.fdown { position: absolute; left: 8px; bottom: 40px; max-width: calc(100% - 60px); box-sizing: border-box; display: inline-flex; align-items: center; gap: 6px; padding: 3px 10px 3px 8px; border-radius: 999px; font-size: 12px; font-weight: 500; line-height: 18px; color: #fff; pointer-events: none; background: var(--hc-glass); -webkit-backdrop-filter: blur(10px); backdrop-filter: blur(10px); }
.fdown span { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .fdown ha-icon { --mdc-icon-size: 14px; flex: none; color: var(--warning-color, #ffa600); }
.fdown[hidden], .tile.off .fdown { display: none; }
:is(.tile:fullscreen, .tile.pseudo) .fdown { font-size: 15px; left: max(16px, env(safe-area-inset-left)); bottom: calc(max(16px, env(safe-area-inset-bottom)) + 40px); }
.spin { position: absolute; inset: 0; margin: auto; width: 24px; height: 24px; box-sizing: border-box; border-radius: 50%; display: none; border: 2px solid rgba(255,255,255,0.18); border-top-color: rgba(255,255,255,0.9); animation: hc-spin 0.8s linear infinite; pointer-events: none; }
.tile.loading:not(.off) .spin { display: block; }
.label { position: absolute; left: 8px; bottom: 8px; max-width: calc(100% - 16px); box-sizing: border-box; display: inline-flex; align-items: center; gap: 6px; padding: 3px 10px 3px 8px; border-radius: 999px; font-size: 12px; font-weight: 500; line-height: 18px; color: #fff; pointer-events: none; background: var(--hc-glass); -webkit-backdrop-filter: blur(10px) saturate(1.3); backdrop-filter: blur(10px) saturate(1.3); }
/* Their names, left out in the settings: what they see or hear stays */
:host([no-names]) .tile:not(:is(:fullscreen)):not(.pseudo) .label .text { display: none; }
.label .dot { animation: hc-live 2.4s ease-in-out infinite; }
.label .text { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.label .kind { flex: none; padding: 0 6px; border-radius: 999px; font-size: 10px; font-weight: 500; letter-spacing: 0.02em; background: rgba(255,255,255,0.18); }
.label .kind[hidden] { display: none; }
.fullq { position: absolute; left: calc(100% + 6px); top: 50%; transform: translateY(-50%); display: inline-flex; padding: 2px; gap: 2px; border-radius: 12px; pointer-events: auto; background: rgba(15,15,22,0.55); box-shadow: inset 0 0 0 1px rgba(255,255,255,0.25); -webkit-backdrop-filter: blur(4px); backdrop-filter: blur(4px); }
.fq { font-size: 11px; font-weight: 600; letter-spacing: 0.02em; line-height: 18px; padding: 0 8px; border-radius: 10px; cursor: pointer; color: rgba(255,255,255,0.8); user-select: none; -webkit-user-select: none; -webkit-tap-highlight-color: transparent; }
.fq.on { background: #fff; color: #1b1b22; box-shadow: 0 1px 2px rgba(0,0,0,0.18); cursor: default; }
.fq:focus-visible { outline: 2px solid var(--primary-color, #03a9f4); outline-offset: 1px; }
@media (max-width: 600px) { .tile.has-ptz .fullq { left: 0; top: auto; bottom: calc(100% + 8px); transform: none; } }
.btn.wallx { display: none; }
:host([wall]) { position: fixed; inset: 0; width: 100%; height: 100%; max-width: none; max-height: none; margin: 0; border: 0; box-sizing: border-box; overflow: hidden; z-index: 9999; background: #000; grid-template-rows: minmax(0, 1fr);
  padding: max(6px, env(safe-area-inset-top)) max(6px, env(safe-area-inset-right)) max(6px, env(safe-area-inset-bottom)) max(6px, env(safe-area-inset-left)); }
:host([wall]) .head { display: none; }
:host([wall]) .grid { height: 100%; gap: 6px; grid-auto-rows: minmax(0, 1fr); }
:host([wall]) .tile:not(:is(:fullscreen)):not(.pseudo) { aspect-ratio: auto; min-height: 0; }
:host([wall]) .btn.wallx { display: flex; position: fixed; z-index: 3; width: 40px; height: 40px; left: 50%; margin-left: -20px; top: max(14px, env(safe-area-inset-top)); }
.wallx ha-icon { --mdc-icon-size: 20px; }
.fullq, .lfold, .lpill, .tile > :is(.label, .pad, .lens, .frs, .presetsel, .replysel, .fullbar) { transition: opacity 0.3s; }
.tile.idle:not(.motion):not(.sound):not(.off) > .label, .tile.idle :is(.fullq, .lfold, .lpill), .tile.idle > :is(.tools, .pad, .lens, .frs, .presetsel, .replysel, .fullbar, .unzoom) { opacity: 0; }
.tile.off .slp { display: none; }
.tile.locked > :is(.lens2, .tools, .pad, .lens, .frs, .presetsel, .replysel, .fullbar, .unzoom), .tile.locked .fullq { pointer-events: none; }
:is(.tile:fullscreen, .tile.pseudo).idle .open { cursor: none; }
.tile.off .tools .btn.pip { display: none; }
:is(.tile:fullscreen, .tile.pseudo) .label .kind { font-size: 12px; }
:is(.tile:fullscreen, .tile.pseudo) .label { font-size: 15px; padding: 5px 14px 5px 12px; left: max(16px, env(safe-area-inset-left)); bottom: max(16px, env(safe-area-inset-bottom)); }
.tools { position: absolute; top: 8px; right: 8px; z-index: 1; display: flex; gap: 6px; transition: opacity 0.15s; }
:is(.tile:fullscreen, .tile.pseudo) .tools { top: max(16px, env(safe-area-inset-top)); right: max(16px, env(safe-area-inset-right)); }
.btn { width: 30px; height: 30px; box-sizing: border-box; border-radius: 50%; display: flex; align-items: center; justify-content: center; cursor: pointer; color: #fff; background: var(--hc-glass); border: 1px solid var(--hc-glass-line); -webkit-backdrop-filter: blur(10px) saturate(1.3); backdrop-filter: blur(10px) saturate(1.3); -webkit-tap-highlight-color: transparent; user-select: none; transition: background 0.15s, transform 0.1s; }
.btn:hover { background: rgba(14, 16, 20, 0.66); }
.btn:active { transform: scale(0.94); }
.btn:focus-visible { outline: 2px solid var(--primary-color, #03a9f4); outline-offset: 1px; }
.btn ha-icon { --mdc-icon-size: 17px; }
.tile .btn.unzoom:not(.move) { position: absolute; z-index: 1; top: 8px; left: 8px; width: auto; min-width: 46px; padding: 0 8px; border-radius: 999px; font-size: 13px; font-weight: 500; font-variant-numeric: tabular-nums; }
.tile .btn.unzoom[hidden] { display: none; }
:is(.tile:fullscreen, .tile.pseudo) .btn.unzoom:not(.move) { top: max(16px, env(safe-area-inset-top)); left: max(16px, env(safe-area-inset-left)); width: auto; font-size: 15px; }
.tile.ptz-open:has(.presetsel) .btn.unzoom:not(.move) { top: 44px; }
:is(.tile:fullscreen, .tile.pseudo).has-ptz:has(.presetsel) .btn.unzoom:not(.move) { top: calc(max(16px, env(safe-area-inset-top)) + 50px); }
/* The second lens of a dual lens camera, top left: a still picture, the button that folds it, and the pill left then
   (alone too on a tile without room for the picture: HC_LENS_ROOM) */
.lens2 { --l2: min(190px, 36cqw); position: absolute; top: 8px; left: 8px; z-index: 1; }
.lens2[hidden], .tile.zoomed.ptz-open .lens2 { display: none; }
.inset { position: relative; display: block; width: var(--l2); box-sizing: border-box; aspect-ratio: 16 / 9; overflow: hidden; border-radius: 9px; cursor: pointer; color: rgba(255,255,255,0.7); background: #1b1e23; border: 2px solid rgba(255,255,255,0.9); box-shadow: 0 2px 10px rgba(0,0,0,0.35); -webkit-tap-highlight-color: transparent; user-select: none; -webkit-user-select: none; }
.inset img { display: block; width: 100%; height: 100%; object-fit: cover; -webkit-touch-callout: none; pointer-events: none; }
.inset ha-icon { visibility: hidden; position: absolute; inset: 0; margin: auto; width: 20px; height: 20px; --mdc-icon-size: 20px; }
.lens2:is(.off, .ko) .inset img { visibility: hidden; } .lens2:is(.off, .ko) .inset ha-icon { visibility: visible; }
.lname { position: absolute; left: 4px; bottom: 4px; max-width: calc(100% - 8px); box-sizing: border-box; padding: 0 8px; border-radius: 999px; font-size: 11px; font-weight: 500; line-height: 17px; color: #fff; background: rgba(14, 16, 20, 0.6); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.lens2 .lfold { position: absolute; top: 4px; left: calc(var(--l2) - 34px); }
.lpill { display: none; align-items: center; gap: 6px; height: 30px; max-width: 45cqw; box-sizing: border-box; padding: 0 12px 0 9px; border-radius: 999px; font-size: 12px; font-weight: 500; color: #fff; cursor: pointer; background: var(--hc-glass); border: 1px solid var(--hc-glass-line); -webkit-backdrop-filter: blur(10px) saturate(1.3); backdrop-filter: blur(10px) saturate(1.3); touch-action: manipulation; -webkit-tap-highlight-color: transparent; -webkit-touch-callout: none; user-select: none; -webkit-user-select: none; }
.lpill ha-icon { --mdc-icon-size: 17px; flex: none; } .lpill span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
:is(.inset, .lpill):focus-visible { outline: 2px solid var(--primary-color, #03a9f4); outline-offset: 1px; }
.lens2.folded :is(.inset, .lfold) { display: none; } .lens2.folded .lpill { display: inline-flex; }
@container (max-width: 339px) { .lens2 :is(.inset, .lfold) { display: none; } .lens2 .lpill { display: inline-flex; } }
@media (pointer: coarse) { .lens2 .lfold { left: calc(var(--l2) - 40px); } .lpill { height: 36px; } }
.tile.ptz-open:has(.presetsel) .lens2 { top: 44px; }
.tile.zoomed .lens2 { margin-top: 44px; }
:is(.tile:fullscreen, .tile.pseudo) .lens2 { --l2: clamp(140px, 26cqw, 320px); top: max(16px, env(safe-area-inset-top)); left: max(16px, env(safe-area-inset-left)); }
:is(.tile:fullscreen, .tile.pseudo).has-ptz:has(.presetsel) .lens2 { top: calc(max(16px, env(safe-area-inset-top)) + 50px); }
:is(.tile:fullscreen, .tile.pseudo) .lens2 .lfold { left: calc(var(--l2) - 44px); }
:is(.tile:fullscreen, .tile.pseudo) .lpill { height: 40px; font-size: 14px; padding: 0 16px 0 12px; }
:is(.tile:fullscreen, .tile.pseudo) .lname { font-size: 13px; line-height: 20px; }
.tile.ptz-open .btn.ptz, .tile.reply-open .btn.reply, .tile.set-open .btn.cset, .btn.sound.on, .move:active { color: var(--primary-color, #03a9f4); box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--primary-color, #03a9f4) 40%, transparent); }
.tile.ptz-open .tools .btn:not(.ptz) { display: none; }
.tile { --pad: min(120px, 58cqh); }
.pad { display: none; position: absolute; width: var(--pad); height: var(--pad); border-radius: 50%; right: 8px; bottom: 8px; background: rgba(14, 16, 20, 0.26); border: 1px solid rgba(255, 255, 255, 0.2); }
.tile.ptz-open.has-ptz .pad, :is(.tile:fullscreen, .tile.pseudo).has-ptz .pad { display: block; }
.pad::after { content: ""; position: absolute; inset: 0; margin: auto; width: calc(var(--pad) * 0.07); height: calc(var(--pad) * 0.07); border-radius: 50%; background: rgba(255,255,255,0.22); pointer-events: none; }
.pad:has(.guard)::after { display: none; }
.move.guard { inset: 0; margin: auto; }
.bat, .slp, .wif { display: inline-flex; align-items: center; gap: 2px; flex: none; font-size: 11px; font-variant-numeric: tabular-nums; }
.bat, .wif { color: var(--warning-color, #ffa600); } .bat.chg { color: var(--success-color, #43a047); } .bat ha-icon, .slp ha-icon, .wif ha-icon { --mdc-icon-size: 13px; } .slp { color: rgba(255,255,255,0.75); }
.bat[hidden], .slp[hidden], .wif[hidden] { display: none; }
.move { --s: calc(var(--pad) * 0.32); position: absolute; width: var(--s); height: var(--s); touch-action: none; background: transparent; border-color: transparent; -webkit-backdrop-filter: none; backdrop-filter: none; }
.move:hover { background: rgba(255,255,255,0.12); }
.move:active { background: var(--hc-glass); }
.move ha-icon { --mdc-icon-size: calc(var(--s) * 0.62); filter: drop-shadow(0 1px 2px rgba(0,0,0,0.7)); }
.move.left { left: 2px; top: calc(50% - var(--s) / 2); }
.move.right { right: 2px; top: calc(50% - var(--s) / 2); }
.move.up { top: 2px; left: calc(50% - var(--s) / 2); }
.move.down { bottom: 2px; left: calc(50% - var(--s) / 2); }
.move.dis { opacity: 0.35; cursor: default; }
.tile.ptz-open .label { max-width: calc(100% - var(--pad) - 24px); }
:is(.tile:fullscreen, .tile.pseudo) { --pad: 164px; }
:is(.tile:fullscreen, .tile.pseudo) .pad { right: max(24px, env(safe-area-inset-right)); bottom: max(24px, env(safe-area-inset-bottom)); }
:is(.tile:fullscreen, .tile.pseudo) .btn:not(.move) { width: 40px; height: 40px; }
:is(.tile:fullscreen, .tile.pseudo) .btn:not(.move) ha-icon { --mdc-icon-size: 20px; }
@media (hover: hover) and (pointer: fine) { .tile:not(:hover):not(:focus-within):not(.ptz-open) .tools { opacity: 0; } }
@media (pointer: coarse) { .btn:not(.move) { width: 36px; height: 36px; } .btn:not(.move) ha-icon { --mdc-icon-size: 20px; } .tile { --pad: min(120px, max(84px, 58cqh)); } }
.mot { display: none; flex: none; color: var(--warning-color, #ffa600); animation: hc-motion 1.2s ease-in-out infinite; }
.label .mot ha-icon { --mdc-icon-size: 14px; }
.tile.motion .label .mot { display: inline-flex; }
.snd { display: none; flex: none; color: var(--warning-color, #ffa600); animation: hc-motion 1.2s ease-in-out infinite; }
.label .snd ha-icon { --mdc-icon-size: 14px; }
.tile.sound .label .snd { display: inline-flex; }
:is(.tile:fullscreen, .tile.pseudo) .label .snd ha-icon { --mdc-icon-size: 18px; }
.frs .btn.light:not(.off) ha-icon { color: #ffd54f; }
.frs .btn:is(.track, .patrol):not(.off) ha-icon { color: var(--primary-color, #03a9f4); }
.frs .btn.siren:not(.off) ha-icon { color: #ff5a52; animation: hc-motion 0.8s ease-in-out infinite; }
:is(.tile:fullscreen, .tile.pseudo) .label .mot ha-icon { --mdc-icon-size: 18px; }
@keyframes hc-motion { 50% { opacity: 0.45; transform: scale(0.82); } }
.btn.sent, .presetsel.sent, .fullbar select.sent { box-shadow: inset 0 0 0 1.5px var(--primary-color, #03a9f4), 0 0 0 2px color-mix(in srgb, var(--primary-color, #03a9f4) 40%, transparent); }
.frs .btn.busy ha-icon { animation: hc-motion 0.8s ease-in-out infinite; }
@media (prefers-reduced-motion: reduce) { .label .dot, .spin, .pending ha-icon, .mot, .snd, .frs .btn.siren ha-icon, .frs .btn.busy ha-icon, .fullbar .btn.chime ha-icon { animation: none; } }
.asleep { display: flex; align-items: center; justify-content: center; gap: 8px; min-height: 64px; padding: 12px; box-sizing: border-box; border-radius: 12px; border: 1px dashed var(--divider-color, rgba(128,128,128,0.3)); font-size: 12px; color: var(--secondary-text-color); text-align: center; }
.asleep ha-icon { --mdc-icon-size: 18px; color: var(--hc-on); }
.empty { display: flex; align-items: center; gap: 10px; color: var(--secondary-text-color); }
/* Its own look and chevron: WebKit may paint its native light control under the white text */
.presetsel, .replysel { display: none; position: absolute; top: 8px; left: 8px; z-index: 2; max-width: calc(100% - 60px); height: 30px; padding: 0 28px 0 12px; -webkit-appearance: none; appearance: none; text-overflow: ellipsis; border-radius: 15px; border: 1px solid var(--hc-glass-line); background: url("data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 10 6%22%3E%3Cpath d=%22M1 1l4 4 4-4%22 fill=%22none%22 stroke=%22%23fff%22 stroke-width=%221.6%22 stroke-linecap=%22round%22 stroke-linejoin=%22round%22/%3E%3C/svg%3E") no-repeat right 11px center / 10px 6px var(--hc-glass); color: #fff; font: inherit; font-size: 13px; -webkit-backdrop-filter: blur(10px); backdrop-filter: blur(10px); cursor: pointer; }
:is(.presetsel, .replysel, .fullbar select) option { color: #000; }
.tile.ptz-open .presetsel, :is(.tile:fullscreen, .tile.pseudo).has-ptz .presetsel { display: block; }
.tile.reply-open .replysel { display: block; }
/* The camera's settings: a small panel under its button */
.fullbar { display: none; flex-direction: column; gap: 4px; position: absolute; z-index: 2; top: calc(max(16px, env(safe-area-inset-top)) + 50px); right: max(16px, env(safe-area-inset-right)); box-sizing: border-box; width: min(340px, calc(100% - 32px)); max-height: calc(100% - 90px); overflow-y: auto; padding: 10px 10px 10px 16px; border-radius: 16px; border: 1px solid var(--hc-glass-line); background: rgba(14, 16, 20, 0.78); color: #fff; font-size: 14px; -webkit-backdrop-filter: blur(10px); backdrop-filter: blur(10px); }.fullbar :is(label, .row) { display: flex; align-items: center; justify-content: space-between; gap: 12px; min-height: 40px; }:is(.tile:fullscreen, .tile.pseudo).set-open .fullbar { display: flex; }.fullbar select { flex: 0 1 auto; min-width: 0; max-width: 170px; height: 34px; padding: 0 28px 0 12px; -webkit-appearance: none; appearance: none; text-overflow: ellipsis; border-radius: 16px; border: 1px solid var(--hc-glass-line); background: url("data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 10 6%22%3E%3Cpath d=%22M1 1l4 4 4-4%22 fill=%22none%22 stroke=%22%23fff%22 stroke-width=%221.6%22 stroke-linecap=%22round%22 stroke-linejoin=%22round%22/%3E%3C/svg%3E") no-repeat right 11px center / 10px 6px var(--hc-glass); color: #fff; font: inherit; font-size: 13px; -webkit-backdrop-filter: blur(10px); backdrop-filter: blur(10px); cursor: pointer; }.fullbar select:disabled { opacity: 0.45; cursor: default; }.fullbar .btn.chime { width: 36px; height: 36px; flex: none; } .fullbar .btn.chime.off { color: rgba(255,255,255,0.55); } .fullbar .btn.chime:not(.off) ha-icon { color: var(--primary-color, #03a9f4); } .fullbar .btn.chime.busy ha-icon { animation: hc-motion 0.8s ease-in-out infinite; }
.tile:is(.clip, .off, .asking) :is(.presetsel, .replysel, .fullbar) { display: none !important; }
.frs { position: absolute; right: 8px; bottom: 8px; z-index: 1; display: flex; gap: 6px; }
.frs .btn:not(.off) { color: #fff; }
.frs .btn:is(.frec, .mrec):not(.off) ha-icon { color: #ff5a52; }
.frs .btn.off { color: rgba(255,255,255,0.55); }
.frs .btn.dis { opacity: 0.45; cursor: default; }
/* Hold to talk: red once the camera hears, pulsing until then */
.btn.talk { touch-action: none; user-select: none; -webkit-user-select: none; -webkit-touch-callout: none; }
.btn.talk:is(.held, .on) { color: #ff5a52; box-shadow: inset 0 0 0 1px rgba(255, 90, 82, 0.8); }
.frs .btn.talk:is(.held, .on) { color: #ff5a52; }
.btn.talk.held:not(.on) ha-icon { animation: hc-motion 0.8s ease-in-out infinite; }
@media (prefers-reduced-motion: reduce) { .btn.talk ha-icon { animation: none !important; } }
:is(.tile:fullscreen, .tile.pseudo) .frs { align-items: center; }
:is(.tile:fullscreen, .tile.pseudo) .btn.talk:not(.move) { width: 56px; height: 56px; }
:is(.tile:fullscreen, .tile.pseudo) .btn.talk:not(.move) ha-icon { --mdc-icon-size: 26px; }
.tile { --frs-b: 30px; }
@media (pointer: coarse) { .tile { --frs-b: 36px; } }
:is(.tile:fullscreen, .tile.pseudo) { --frs-b: 40px; }
.tile.ptz-open .frs { bottom: calc(16px + var(--pad)); }
:is(.tile:fullscreen, .tile.pseudo) .frs { right: max(24px, env(safe-area-inset-right)); bottom: max(24px, env(safe-area-inset-bottom)); }
:is(.tile:fullscreen, .tile.pseudo).has-ptz .frs { bottom: calc(max(24px, env(safe-area-inset-bottom)) + var(--pad) + 12px); }
.tile.has-frs:not(.ptz-open) .label { max-width: calc(100% - 24px - var(--frs-n, 2) * (var(--frs-b) + 6px)); }
@container (max-width: 399px) or (max-height: 224px) { .tile:not(:is(:fullscreen)):not(.pseudo) { --frs-b: 28px; } .tile:not(:is(:fullscreen)):not(.pseudo) :is(.tools, .frs) { gap: 4px; } .tile:not(:is(:fullscreen)):not(.pseudo) .tools { top: 6px; right: 6px; } .tile:not(:is(:fullscreen)):not(.pseudo):not(.ptz-open) .btn.unzoom:not(.move) { top: 6px; left: 6px; font-size: 12px; } .tile:not(:is(:fullscreen)):not(.pseudo):not(.ptz-open) .frs { right: 6px; bottom: 6px; } .tile:not(:is(:fullscreen)):not(.pseudo) .btn:not(.move) { width: 28px; height: 28px; } .tile:not(:is(:fullscreen)):not(.pseudo) .btn:not(.move) ha-icon { --mdc-icon-size: 16px; } .tile:not(:is(:fullscreen)):not(.pseudo) .label { left: 6px; bottom: 6px; padding: 2px 8px 2px 6px; font-size: 11px; } .tile:not(:is(:fullscreen)):not(.pseudo) .label .kind { display: none; } .tile:not(:is(:fullscreen)):not(.pseudo) .frs :is(.mrec, .patrol).off { display: none; } .tile:not(:is(:fullscreen)):not(.pseudo).has-frs:not(.ptz-open) .label { max-width: calc(100% - 18px - (var(--frs-n, 2) - var(--frs-less, 0)) * 32px); } }
@container (max-width: 279px) or (max-height: 157px) { .tile:not(:is(:fullscreen)):not(.pseudo) .tools :is(.pip, .frigate) { display: none; } .tile:not(:is(:fullscreen)):not(.pseudo) .frs :is(.btn.off, .patrol, .reply, .btn.talk:not(.held)), .tile:not(:is(:fullscreen)):not(.pseudo) .label :is(.wif, .bat.chg), .tile.ptz-open:not(:is(:fullscreen)):not(.pseudo) .frs { display: none; } .tile:not(:is(:fullscreen)):not(.pseudo).has-frs:not(.ptz-open) .label { max-width: calc(100% - 18px - var(--frs-on, 1) * 32px); } .na { padding-bottom: 18px; } }
/* Optical zoom: a bar at the bottom of the image, in the place of the name (a motion or a sound stays, above it) while the pan & tilt pad is open; bottom centre
   in fullscreen, above the pad on a phone. */
.lens { display: none; position: absolute; z-index: 1; left: 8px; bottom: 8px; width: calc(100% - var(--pad) - 24px); max-width: 220px; height: 30px; box-sizing: border-box; align-items: center; border-radius: 999px; color: #fff; background: var(--hc-glass); border: 1px solid var(--hc-glass-line); -webkit-backdrop-filter: blur(10px) saturate(1.3); backdrop-filter: blur(10px) saturate(1.3); }
.lens:not(:has(input)) { width: auto; }
.tile.has-lens.ptz-open .lens, :is(.tile:fullscreen, .tile.pseudo).has-lens .lens { display: flex; }
.tile.has-lens.ptz-open:not(.motion):not(.sound) .label { display: none; }
.tile.has-lens.ptz-open .label { bottom: 44px; }
.tile.has-lens.ptz-open .label :is(.dot, .text, .kind) { display: none; }
.tile.has-lens.ptz-open:is(.motion, .sound) .fdown { bottom: 76px; }
.tile:is(.off, .clip) .lens { display: none !important; }
.tile.ptz-open:not(.has-ptz) .lens { width: min(220px, calc(100% - 16px)); }
.tile.ptz-open:not(.has-ptz) .lens:not(:has(input)) { width: auto; }
.tile.ptz-open:not(.has-ptz) .frs { bottom: 46px; }
.lz { flex: none; width: 32px; height: 100%; display: grid; place-items: center; border-radius: 999px; cursor: pointer; touch-action: none; user-select: none; -webkit-user-select: none; -webkit-tap-highlight-color: transparent; }
.lz ha-icon { --mdc-icon-size: 18px; }
.lz:hover { background: rgba(255,255,255,0.12); }
.lz:active { color: var(--primary-color, #03a9f4); }
.lz:focus-visible, .lens input:focus-visible { outline: 2px solid var(--primary-color, #03a9f4); outline-offset: -2px; border-radius: 999px; }
.lz.dis, .lens input:disabled { opacity: 0.35; cursor: default; }
.lens input { -webkit-appearance: none; appearance: none; flex: 1; min-width: 0; width: 0; height: 100%; margin: 0; padding: 0; background: none; cursor: pointer; touch-action: none; }
.lens input::-webkit-slider-runnable-track { height: 2px; border-radius: 2px; background: linear-gradient(to right, #fff var(--v, 0%), rgba(255,255,255,0.35) var(--v, 0%)); }
.lens input::-moz-range-track { height: 2px; border-radius: 2px; background: linear-gradient(to right, #fff var(--v, 0%), rgba(255,255,255,0.35) var(--v, 0%)); }
.lens input::-webkit-slider-thumb { -webkit-appearance: none; width: 12px; height: 12px; margin-top: -5px; border: 0; border-radius: 50%; background: #fff; }
.lens input::-moz-range-thumb { width: 12px; height: 12px; border: 0; border-radius: 50%; background: #fff; }
@media (pointer: coarse) { .lens { height: 36px; } .tile.has-lens.ptz-open :is(.label, .fdown) { bottom: 50px; } .tile.ptz-open:not(.has-ptz) .frs { bottom: 52px; } }
@container (max-height: 119px) { .tile.has-lens.ptz-open:has(.presetsel) .label { top: 8px; bottom: auto; height: 30px; padding: 0 8px; }
 .tile.has-lens.ptz-open:is(.motion, .sound) .presetsel { left: 44px; max-width: calc(100% - 96px); }
 .tile.has-lens.ptz-open.motion.sound .presetsel { left: 64px; max-width: calc(100% - 116px); } }
@container (max-width: 199px) { .tile.has-ptz:not(:is(:fullscreen)):not(.pseudo) .lens { width: auto; } .tile.has-ptz:not(:is(:fullscreen)):not(.pseudo) .lens input { display: none; } }
:is(.tile:fullscreen, .tile.pseudo) .lens { left: 50%; bottom: max(24px, env(safe-area-inset-bottom)); width: 240px; max-width: none; height: 40px; transform: translateX(-50%); }
:is(.tile:fullscreen, .tile.pseudo) .lz { width: 44px; }
:is(.tile:fullscreen, .tile.pseudo).has-lens .label { max-width: calc(50% - 236px); }
@media (max-width: 767px) {
 :is(.tile:fullscreen, .tile.pseudo) .lens { left: auto; right: max(24px, env(safe-area-inset-right)); bottom: calc(max(24px, env(safe-area-inset-bottom)) + 48px); width: 200px; transform: none; }
 :is(.tile:fullscreen, .tile.pseudo).has-ptz .lens { bottom: calc(max(24px, env(safe-area-inset-bottom)) + var(--pad) + 12px); }
 :is(.tile:fullscreen, .tile.pseudo).has-ptz.has-lens .frs { bottom: calc(max(24px, env(safe-area-inset-bottom)) + var(--pad) + 64px); }
 :is(.tile:fullscreen, .tile.pseudo).has-lens .label { max-width: calc(100% - 32px); }
}
.sirenask { position: absolute; top: 8px; left: 50%; transform: translateX(-50%); z-index: 3; max-width: calc(100% - 16px); box-sizing: border-box; display: flex; align-items: center; gap: 8px; padding: 6px 6px 6px 10px; border-radius: 18px; border: 1px solid var(--hc-glass-line); background: rgba(14, 16, 20, 0.78); color: #fff; font-size: 13px; -webkit-backdrop-filter: blur(10px); backdrop-filter: blur(10px); }
.tile.asking .tools { visibility: hidden; }
@container (max-width: 599px) { .sirenask.pre { flex-wrap: wrap; justify-content: flex-end; width: max-content; } .sirenask.pre .stext { flex: 1 1 calc(100% - 40px); white-space: normal; } }
.sirenask ha-icon { --mdc-icon-size: 18px; color: #ff5a52; flex: none; }
.sirenask .stext { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.sirenask .sbtn { flex: none; padding: 4px 10px; border-radius: 14px; cursor: pointer; border: 1px solid var(--hc-glass-line); }
.sirenask .siren_yes { color: #ff5a52; border-color: color-mix(in srgb, #ff5a52 55%, transparent); }
.sirenask .siren_pre { color: var(--warning-color, #ffa600); border-color: color-mix(in srgb, var(--warning-color, #ffa600) 55%, transparent); }
.sirenask .sbtn:focus-visible { outline: 2px solid var(--primary-color, #03a9f4); outline-offset: 1px; }
`;
