// The sidebar badge of Second Home, loaded on every page: how many things there are to see to, on the panel's sidebar item,
// like Home Assistant's own notifications count, red when one is an alert. The count is read from the integration's
// sensor; the last value is kept by the browser, so the sidebar shows it at once.
const SHB_COUNT_KEY = "second-home-panel-count";
const SHB_TONE_KEY = "second-home-panel-badge-tone";
const SHB_EVERY_MS = 15000;
// The badge's colour is red when there is an alert, amber otherwise.
const SHB_BADGE_COLORS = {
  bad: "var(--error-color, #db4437)",
  warn: "var(--warning-color, #ffa600)",
};
// Dark text reads on the amber badge, white on the others.
const SHB_BADGE_TEXT = { warn: "rgba(0,0,0,.87)" };

function shbBadgeSaved() {
  try {
    const n = parseInt(localStorage.getItem(SHB_COUNT_KEY), 10);
    const tone = localStorage.getItem(SHB_TONE_KEY);
    return { count: Number.isFinite(n) && n > 0 ? n : 0, tone: tone in SHB_BADGE_COLORS ? tone : "warn" };
  } catch (_err) {
    return { count: 0, tone: "warn" };
  }
}
window.__secondHomeBadge ??= shbBadgeSaved();

// The Second Home item in Home Assistant's sidebar, or null until the sidebar is drawn. The recent sidebar gives
// each item the id `sidebar-panel-<path>` and sets its href as a property (not an attribute), so the id is the
// reliable hook; `[href]` and `[data-panel]` catch the older sidebars (an <a> wrapping a paper-icon-item).
function shbItem() {
  const ha = document.querySelector("home-assistant")?.shadowRoot;
  const sidebar = ha?.querySelector("home-assistant-main")?.shadowRoot?.querySelector("ha-sidebar")?.shadowRoot;
  if (!sidebar) return null;
  return (
    sidebar.querySelector("#sidebar-panel-second-home") ||
    sidebar.querySelector('[href="/second-home"]') ||
    sidebar.querySelector('[data-panel="second-home"]')
  );
}

// One badge span, styled as Home Assistant's own sidebar badge (class `badge`, so the sidebar's CSS places it and
// shows or hides it by slot and expanded state) but in our tone instead of the accent colour.
function shbBadgeSpan(text, tone, slot, key) {
  const el = document.createElement("span");
  el.className = "badge second-home-panel-badge";
  el.slot = slot;
  el.dataset.key = key;
  el.textContent = text;
  // The start badge (shown collapsed, over the icon) is placed by Home Assistant's `ha-svg-icon + .badge` rule — but a
  // custom panel's sidebar icon is an <ha-icon>, not a bare <ha-svg-icon>, so that rule does not match and the badge
  // would sit in the start slot and push the panel label to the right. Position it ourselves (over the icon, like
  // Home Assistant's own: top var(--ha-space-1), left 26px) so it never affects the row's layout; the end badge stays
  // in flow at the trailing edge. The host's expanded/collapsed opacity rules still show the right one by slot.
  const place = slot === "start" ? "position:absolute; top:var(--ha-space-1, 4px); left:26px; z-index:1; pointer-events:none; " : "";
  el.style.cssText = `${place}display:inline-flex; justify-content:center; min-width:18px; height:18px; box-sizing:border-box; padding:0 5px; align-items:center; border-radius:9px; font-size:11px; font-weight:500; line-height:1; color:${SHB_BADGE_TEXT[tone] || "#fff"}; background:${SHB_BADGE_COLORS[tone]};`;
  return el;
}

// The badge on the sidebar item: the number of things to see to, in the colour of the worst, like the
// notifications count; none when there is nothing active. On the recent sidebar (ha-list-item-button /
// ha-md-list-item) it mirrors Home Assistant's own badge — a span in the start slot (shown when the sidebar is
// collapsed, over the icon) and one in the end slot (shown when expanded) — so the sidebar's CSS handles the
// placement and the collapsed/expanded switch. On the older sidebar (an <a>) a single span is placed at the right.
// Redrawn when Home Assistant rebuilds its items; unchanged, it writes nothing (so the observer below does not loop).
function shbBadgeRedraw() {
  const item = shbItem();
  if (!item) return false;
  const count = window.__secondHomeBadge.count;
  const tone = window.__secondHomeBadge.tone;
  const spans = item.querySelectorAll(":scope > .second-home-panel-badge");
  if (!count) {
    for (const b of spans) b.remove();
    return true;
  }
  const text = count > 99 ? "99+" : String(count);
  const key = `${tone}:${text}`;
  if (item.localName === "a") {
    let badge = spans[0];
    if (badge && badge.dataset.key === key) return true;
    if (!badge) {
      badge = document.createElement("span");
      badge.className = "second-home-panel-badge";
      item.style.position = "relative";
      item.appendChild(badge);
    }
    badge.dataset.key = key;
    badge.textContent = text;
    badge.style.cssText = `position:absolute; right:12px; top:50%; transform:translateY(-50%); min-width:18px; height:18px; box-sizing:border-box; padding:0 5px; display:inline-flex; align-items:center; justify-content:center; border-radius:9px; font-size:11px; font-weight:500; line-height:1; pointer-events:none; z-index:1; color:${SHB_BADGE_TEXT[tone] || "#fff"}; background:${SHB_BADGE_COLORS[tone]};`;
    return true;
  }
  if (spans.length === 2 && spans[0].dataset.key === key) return true;
  for (const old of spans) old.remove();
  // The start badge goes right after the icon, so the sidebar's `ha-svg-icon + .badge` rule places it over the icon.
  const icon = item.querySelector(':scope > ha-svg-icon[slot="start"]') || item.querySelector(':scope > ha-icon[slot="start"]');
  const start = shbBadgeSpan(text, tone, "start", key);
  if (icon) item.insertBefore(start, icon.nextSibling);
  else item.appendChild(start);
  item.appendChild(shbBadgeSpan(text, tone, "end", key));
  return true;
}

// Until the sidebar has drawn the item (it may come after this module): every 250 ms for 5 seconds
function shbBadgeRedrawSoon(tries = 20) {
  if (shbBadgeRedraw() || tries <= 1) return;
  setTimeout(() => shbBadgeRedrawSoon(tries - 1), 250);
}

// The sidebar rebuilds its items (opened, folded, panels changed): the badge is added again when it is dropped
function shbBadgeObserve(wait = 500) {
  const item = shbItem();
  const sidebar = item?.getRootNode();
  if (!sidebar) {
    // No item (a user the panel is not for): asked less and less often, down to every 15 seconds
    setTimeout(() => shbBadgeObserve(Math.min(wait * 2, 15000)), wait);
    return;
  }
  if (sidebar.__secondHomeBadgeObserved) return;
  sidebar.__secondHomeBadgeObserved = true;
  new MutationObserver(() => {
    if (window.__secondHomeBadgeRaf) return;
    window.__secondHomeBadgeRaf = requestAnimationFrame(() => {
      window.__secondHomeBadgeRaf = 0;
      shbBadgeRedraw();
    });
  }).observe(sidebar, { childList: true, subtree: true });
}

// The count and its colour: the badge drawn again when they change, kept for the next page
function shbSet(count, tone) {
  count = Math.max(0, parseInt(count, 10) || 0);
  if (!(tone in SHB_BADGE_COLORS)) tone = "warn";
  if (window.__secondHomeBadge.count === count && window.__secondHomeBadge.tone === tone) return;
  window.__secondHomeBadge = { count: count, tone: tone };
  try {
    localStorage.setItem(SHB_COUNT_KEY, String(count));
    localStorage.setItem(SHB_TONE_KEY, tone);
  } catch (_err) {
    // drawn anyway, not kept
  }
  shbBadgeRedraw();
}

// The integration's sensor: the one carrying a `tasks` list and an `alerts` count. Its state is the number of things to
// see to, red as soon as one of them is an alert.
function shbState(hass) {
  for (const [id, st] of Object.entries(hass?.states || {})) {
    if (!id.startsWith("sensor.") || !Array.isArray(st?.attributes?.tasks) || !("alerts" in st.attributes)) continue;
    if (!hass.entities?.[id] || hass.entities[id].platform === "second_home") return st;
  }
  return null;
}

// Read from the sensor, for the sidebar's badge; none when the setting is off (`badge` attribute)
function shbFollow() {
  const hass = document.querySelector("home-assistant")?.hass;
  if (!hass || document.hidden) return;
  const st = shbState(hass);
  shbSet(st?.attributes.badge === false ? 0 : st?.state, st?.attributes.alerts ? "bad" : "warn");
}

if (!window.__secondHomeBadge_init) {
  window.__secondHomeBadge_init = true;
  shbBadgeRedrawSoon();
  shbBadgeObserve();
  // The sensor read a few seconds after the page, once Home Assistant has drawn it, then every 15 seconds
  setTimeout(shbFollow, 3000);
  setInterval(shbFollow, SHB_EVERY_MS);
}
