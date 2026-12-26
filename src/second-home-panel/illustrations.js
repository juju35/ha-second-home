// ── What a room is drawn as ── its picture in the settings, and the window to pick another one.
import { hmEsc, hmT, hmTe } from "./core.js";
import { hmRoomSvg } from "./house.js";
import { hmIcon } from "./widgets.js";

// The families of the window and their pictures: ROOM_TYPES of const.py, a test keeps them the same
export const HM_ILLUSTRATIONS = {
  living: ["living", "lounge", "kitchen", "dining", "office", "games", "cinema", "gym"],
  bedrooms: ["bedroom", "baby", "kids", "teen", "guest"],
  water: ["bathroom", "toilet", "laundry"],
  passages: ["hall", "corridor", "garage", "workshop", "cellar", "attic"],
  outside: ["facade", "garden", "pool", "terrace", "balcony", "veranda"],
};
const HM_PICTURES = new Map();
/** A picture, drawn once by kind and by hour. */
export const hmRoomPicture = (type, night) => {
  const key = `${type}|${night}`;
  if (!HM_PICTURES.has(key)) {
    const svg = hmRoomSvg({ type, on: true, night, w: 260, h: 156, u: "hmp" }).replace("<svg ", '<svg xmlns="http://www.w3.org/2000/svg" ').replace('width="100%"', 'width="260" height="156"');
    HM_PICTURES.set(key, `data:image/svg+xml,${encodeURIComponent(svg)}`);
  }
  return `<img class="ilp" src="${HM_PICTURES.get(key)}" alt="">`;
};

const hmPlain = (s) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
/** The pictures of the window: automatic first, then the families, narrowed by the search. */
export const hmPickHtml = ({ name, told, pick, query, night }) => {
  const q = hmPlain(query.trim());
  const tile = (kind) => `<button type="button" class="ilk" data-pick="${kind}" aria-pressed="${kind === pick}">${hmRoomPicture(kind, night)}<b>${hmTe(`il_${kind}`)}</b></button>`;
  const families = Object.entries(HM_ILLUSTRATIONS)
    .map(([group, kinds]) => {
      const title = hmT(`il_group_${group}`);
      const shown = kinds.filter((kind) => hmPlain(`${title} ${hmT(`il_${kind}`)}`).includes(q));
      return shown.length ? `<h3>${hmEsc(title)}</h3><div class="ils">${shown.map(tile).join("")}</div>` : "";
    })
    .join("");
  const why = told ? hmTe("il_told", { kind: hmT(`il_${told}`) }) : hmTe("il_untold", { name });
  return `<button type="button" class="ilk auto" data-pick="" aria-pressed="${!pick}">${hmIcon("restore", 20)}<span><b>${hmTe("il_auto")}</b>${why}</span></button>${families || `<p class="muted">${hmTe("il_none")}</p>`}`;
};
/** The window, over the page: the browser keeps the keyboard in it, closes it on Escape. `save` gets the kind, "" for automatic,
 *  and whether it is in the basement. */
export const hmPicker = (root, room, save) => {
  const view = { ...room, query: "" };
  const box = document.createElement("dialog");
  box.className = "picker";
  box.setAttribute("aria-label", hmT("il_pick", { name: room.name }));
  box.innerHTML = `<div class="pkh"><h2>${hmTe("il_pick", { name: room.name })}</h2><button type="button" class="btn round" data-close="1" aria-label="${hmTe("cancel")}">${hmIcon("close", 18)}</button></div><input type="search" placeholder="${hmTe("il_search")}" aria-label="${hmTe("il_search")}"><label class="pku"><input type="checkbox"${room.under ? " checked" : ""}>${hmTe("il_basement")}</label><div class="pkl"></div><div class="acts"><button type="button" class="btn" data-close="1">${hmTe("cancel")}</button><button type="button" class="btn on" data-apply="1">${hmTe("il_apply")}</button></div>`;
  const list = box.querySelector(".pkl");
  const draw = () => {
    list.innerHTML = hmPickHtml(view);
  };
  box.addEventListener("input", (ev) => {
    if (ev.target.type === "checkbox") view.under = ev.target.checked;
    else {
      view.query = ev.target.value;
      draw();
    }
  });
  box.addEventListener("click", (ev) => {
    ev.stopPropagation();
    const el = ev.target.closest("[data-pick], [data-close], [data-apply]");
    if (ev.target === box || el?.dataset.close) box.close();
    else if (el?.dataset.apply) {
      box.close();
      if (view.pick !== room.pick || view.under !== room.under) save(view.pick, view.under);
    } else if (el) {
      view.pick = el.dataset.pick;
      for (const b of list.querySelectorAll("[data-pick]")) b.setAttribute("aria-pressed", String(b === el));
    }
  });
  box.addEventListener("close", () => box.remove());
  draw();
  root.append(box);
  box.showModal();
  list.querySelector("[aria-pressed=true]")?.scrollIntoView({ block: "nearest" });
};
/** Before the page is drawn whole again: what puts the window back as it was, when one is open. */
export const hmPickerKeep = (root) => {
  const box = root.querySelector("dialog.picker");
  const list = box?.querySelector?.(".pkl");
  if (!list) return () => {};
  const { scrollTop } = list;
  return () => {
    root.append(box);
    box.removeAttribute("open");
    box.showModal();
    list.scrollTop = scrollTop;
  };
};
