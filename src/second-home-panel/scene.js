// ── The top bar's picture ──
// The main home, the road with the loaded car, and the second home in its landscape, over the ground strip.
import { hmHouse, hmHouseDefs, hmTree } from "./art-house.js";

const hmFir = (x, y, s, snow) =>
  `<g transform="translate(${x} ${y}) scale(${s})"><rect x="-3" y="-10" width="6" height="10" fill="#5b4030"/><path d="M0 -84L18 -52H10L25 -30H14L30 -8H-30L-14 -30H-25L-10 -52H-18Z" fill="#2f6b52"/><path d="M0 -84L18 -52H10L25 -30H14L30 -8H4Q8 -50 0 -84Z" fill="#245642"/>${snow ? '<path d="M0 -84L12 -62Q5 -66 0 -60Q-5 -66 -12 -62ZM-17 -41L-25 -30Q-14 -36 -8 -30Q0 -36 7 -30Q15 -36 25 -30L17 -41Q8 -46 0 -41Q-9 -46 -17 -41ZM-21 -20L-30 -8Q-18 -14 -10 -8Q0 -14 9 -8Q19 -14 30 -8L21 -20Q10 -25 0 -20Q-10 -25 -21 -20Z" fill="#fff"/>' : ""}</g>`;
const hmPine = (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})"><path d="M-3 0Q2 -30 -3 -60H3Q7 -30 3 0Z" fill="#8a5a3e"/><ellipse cx="0" cy="-64" rx="34" ry="12" fill="#3f7d5a"/><ellipse cx="-12" cy="-72" rx="20" ry="9" fill="#52976f"/><ellipse cx="14" cy="-73" rx="18" ry="8" fill="#4a8c66"/></g>`;
const hmPeaks = (w, y) =>
  `<path d="M0 ${y}L${w * 0.1} ${y - 62}L${w * 0.19} ${y - 24}L${w * 0.33} ${y - 84}L${w * 0.46} ${y - 34}L${w * 0.6} ${y - 78}L${w * 0.72} ${y - 30}L${w * 0.86} ${y - 82}L${w} ${y - 40}V${y + 30}H0Z" fill="#9fb4cf"/><path d="M${w * 0.33} ${y - 84}L${w * 0.28} ${y - 60}L${w * 0.31} ${y - 65}L${w * 0.33} ${y - 54}L${w * 0.355} ${y - 66}L${w * 0.38} ${y - 60}ZM${w * 0.86} ${y - 82}L${w * 0.81} ${y - 59}L${w * 0.835} ${y - 64}L${w * 0.86} ${y - 52}L${w * 0.885} ${y - 65}L${w * 0.915} ${y - 60}ZM${w * 0.6} ${y - 78}L${w * 0.55} ${y - 58}L${w * 0.58} ${y - 62}L${w * 0.6} ${y - 51}L${w * 0.625} ${y - 62}L${w * 0.65} ${y - 56}Z" fill="#fff"/>`;
const hmPane = (x, y, w, h, lit) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${lit ? "#ffe08a" : "#aeb8c5"}" stroke="#fff" stroke-width="1.6"/><path d="M${x + w / 2} ${y}v${h}" stroke="#fff" stroke-width="1.2"/>`;

// Each house seen from outside, 112 wide, standing on y = 0
const HM_FRONT = {
  juju35: (lit) =>
    `<rect x="78" y="-70" width="11" height="24" fill="#b5533c"/><path d="M76 -72H91V-68H76Z" fill="#8a3b29"/><path d="M12 0V-34L56 -60L100 -34V0Z" fill="#3f6790"/><path d="M2 -30L56 -66L110 -30L105 -25L56 -56L7 -25Z" fill="#f0531f"/><path d="M66 -57L92 -40L88 -35L62 -52Z" fill="#1f4f9a" stroke="#9cc3ea" stroke-width="1"/><circle cx="56" cy="-42" r="5" fill="${lit ? "#ffe08a" : "#aeb8c5"}" stroke="#fff" stroke-width="1.4"/>${hmPane(20, -27, 18, 14, lit)}<rect x="48" y="-24" width="15" height="24" fill="#2f8f5b"/>${hmPane(74, -27, 18, 14, lit)}`,
  chalet: (lit) =>
    `<path d="M12 0V-34L56 -62L100 -34V0Z" fill="#a8703f"/>${[-28, -20, -12, -4].map((y) => `<path d="M12 ${y}H100" stroke="#875428"/>`).join("")}<rect x="78" y="-68" width="11" height="22" fill="#9b928a"/><path d="M75 -72H92V-67H75Z" fill="#fff"/><path d="M2 -32L56 -68L110 -32L105 -27L56 -58L7 -27Z" fill="#fff"/>${hmPane(24, -28, 20, 15, lit)}<rect x="66" y="-27" width="16" height="27" fill="#6b4226"/><circle cx="56" cy="-44" r="6" fill="${lit ? "#ffe08a" : "#f6e3b8"}" stroke="#6b4226" stroke-width="1.5"/>`,
  coastal: (lit) =>
    `<rect x="10" y="-34" width="92" height="34" fill="#f2efe6"/><path d="M4 -34L16 -60H96L108 -34Z" fill="#4c5a6c"/><rect x="16" y="-70" width="10" height="14" fill="#b9ab95"/><rect x="86" y="-70" width="10" height="14" fill="#b9ab95"/>${[34, 66].map((x) => `<path d="M${x} -38V-49L${x + 7} -56L${x + 14} -49V-38Z" fill="#f7f4ec"/><rect x="${x + 3}" y="-48" width="8" height="9" fill="${lit ? "#ffe08a" : "#9cc3dd"}"/>`).join("")}${hmPane(18, -26, 15, 15, lit)}${hmPane(80, -26, 15, 15, lit)}<rect x="49" y="-25" width="14" height="25" fill="#3b7ea8"/>`,
  country: (lit) =>
    `<rect x="10" y="-36" width="92" height="36" fill="#dcc9a0"/><path d="M14 -28h12M30 -20h12M70 -30h12M86 -8h12M20 -8h10" stroke="#bfa878" stroke-width="2.5"/><path d="M2 -34L56 -62L110 -34L106 -29L56 -54L6 -29Z" fill="#c9643f"/><rect x="76" y="-68" width="11" height="18" fill="#cbb184"/>${[18, 78].map((x) => `${hmPane(x, -27, 14, 14, lit)}<path d="M${x - 4} -28v16M${x + 18} -28v16" stroke="#7a8f4f" stroke-width="4"/>`).join("")}<path d="M48 0V-20Q56 -29 64 -20V0Z" fill="#7a8f4f"/><path d="M6 0q4 -8 8 0M100 0q4 -9 9 0" fill="#9a7cc0"/>`,
  modern: (lit) =>
    `<rect x="26" y="-58" width="78" height="28" fill="#f4f4f2"/><rect x="8" y="-30" width="96" height="30" fill="#e3e5e8"/><path d="M22 -62H108V-57H22ZM4 -33H28V-29H4Z" fill="#c3c9d0"/><rect x="60" y="-53" width="38" height="19" fill="${lit ? "#ffe08a" : "#9cc3dd"}"/><rect x="14" y="-24" width="46" height="24" fill="${lit ? "#ffe9a6" : "#aecfe4"}"/><path d="M29 -24V0M45 -24V0M79 -53V-34" stroke="#59616c" stroke-width="1.5"/><rect x="70" y="-26" width="15" height="26" fill="#a9724a"/><path d="M40 -64L48 -72H64L56 -64ZM66 -64L74 -72H90L82 -64Z" fill="#2c5a9c"/>`,
  apartment: (lit) =>
    `<rect x="18" y="-66" width="76" height="66" fill="#e8d9b8"/><path d="M14 -66L22 -78H90L98 -66Z" fill="#66758a"/>${[0, 1, 2].map((r) => [0, 1, 2, 3].map((k) => `<rect x="${25 + k * 17}" y="${-60 + r * 17}" width="9" height="12" fill="${lit && (r + k) % 2 ? "#ffe08a" : "#7f97ad"}" stroke="#fff" stroke-width="1.2"/>`).join("")).join("")}<path d="M18 -13H94" stroke="#cdb98d" stroke-width="2"/><rect x="24" y="-11" width="42" height="11" fill="#2b4a40"/><path d="M22 -13H68L70 -8H20Z" fill="#d4534a"/><rect x="74" y="-12" width="11" height="12" fill="#6b4226"/>`,
  cabin: (lit) =>
    `<rect x="12" y="-32" width="80" height="26" fill="#8fbdb2"/><path d="M12 -26H92M12 -19H92M12 -12H92" stroke="#74a498"/><path d="M6 -32L52 -44L98 -32V-28H6Z" fill="#f3f5f6"/>${hmPane(20, -26, 20, 12, lit)}<rect x="52" y="-27" width="12" height="21" fill="#f3f5f6"/>${hmPane(72, -26, 14, 12, lit)}<rect x="10" y="-6" width="84" height="3" fill="#8792a1"/><circle cx="50" cy="-3" r="4" fill="#2b313c"/><path d="M22 -3V0M80 -3V0" stroke="#8792a1" stroke-width="5"/>`,
};
const HM_GROUND = { juju35: ["#a9cf8a", "#7fb35f"], chalet: ["#eef4fa", "#fff"], coastal: ["#e6d5a8", "#dcc68f"], country: ["#a9cf8a", "#7fb35f"], modern: ["#a9cf8a", "#7fb35f"], apartment: ["#c9cfd6", "#8b949f"], cabin: ["#e6d5a8", "#dcc68f"] };
const hmBehind = (style, w) => {
  if (style === "chalet") return `${hmPeaks(w, 84)}${hmFir(168, 84, 0.72, true)}${hmFir(342, 84, 0.8, true)}${hmFir(376, 84, 0.55, true)}`;
  if (style === "coastal" || style === "cabin") return `<rect y="52" width="${w}" height="24" fill="#4a93c0"/><path d="M60 64V44L76 62Z" fill="#fff"/><path d="M54 65H78L74 70H58Z" fill="#c8483c"/>${hmPine(164, 84, 0.8)}${hmPine(354, 84, 0.95)}`;
  if (style === "apartment") return `${[[20, 30], [54, 46], [92, 36], [132, 52], [334, 44], [368, 56], [404, 36], [438, 50]].map(([x, h], n) => `<rect x="${x}" y="${82 - h}" width="32" height="${h}" fill="${n % 2 ? "#a9b6c8" : "#bcc7d6"}"/>`).join("")}`;
  return `<path d="M0 62Q100 34 210 56T${w} 46V90H0Z" fill="#bcd8a6"/>`;
};
const hmCar = (x, y) =>
  `<g transform="translate(${x} ${y})"><path d="M0 -8V-17Q1 -20 5 -20H9L17 -32H42L53 -20H62Q67 -19 67 -14V-8Z" fill="#2f6fb5"/><path d="M14 -20L20 -29.5H29V-20ZM32 -29.5H40.5L49 -20H32Z" fill="#d9ecfa"/><circle cx="15" cy="-7" r="7" fill="#1c1f24"/><circle cx="15" cy="-7" r="3" fill="#b8c1cc"/><circle cx="52" cy="-7" r="7" fill="#1c1f24"/><circle cx="52" cy="-7" r="3" fill="#b8c1cc"/><path d="M16 -33.5H44" stroke="#2b313c" stroke-width="1.5"/><rect x="19" y="-41" width="15" height="7" rx="1.5" fill="#9a5f32"/><path d="M12 -35.5L50 -37.5" stroke="#e8a23a" stroke-width="1.8" stroke-linecap="round"/></g>`;
/** Where the car is: at the main home while the house is empty, on the road before a stay, at the second home during it. */
export const hmBannerSvg = (style, mode, night) => {
  const u = "hmb";
  const [far, near] = HM_GROUND[style] || HM_GROUND.juju35;
  const car = { empty: 116, arriving: 210, occupied: 306 }[mode];
  const lit = mode === "occupied";
  return `<svg class="hm-scene" viewBox="0 0 784 90" preserveAspectRatio="xMaxYMax meet" aria-hidden="true"><defs>${hmHouseDefs(`${u}h`)}<linearGradient id="${u}m"><stop stop-color="#fff" stop-opacity="0"/><stop offset=".3" stop-color="#fff"/></linearGradient><mask id="${u}k"><rect width="464" height="90" fill="url(#${u}m)"/></mask></defs><g${night ? ' style="filter:brightness(.6) saturate(.85)"' : ""}><g transform="translate(320 0)" mask="url(#${u}k)">${hmBehind(style, 464)}<path d="M0 76Q140 68 464 72V90H0Z" fill="${far}"/><rect y="82" width="464" height="8" fill="${near}"/></g>
${hmHouse(`${u}h`, 8, 82, 0.09)}${hmTree(`${u}h`, 82, 82, 0.075)}<path d="M112 78H500" stroke="#7f8ea2" stroke-width="2.5" stroke-dasharray="7 6" stroke-linecap="round"/><g transform="translate(530 82)">${(HM_FRONT[style] || HM_FRONT.juju35)(lit)}</g>${["juju35", "modern", "country"].includes(style) ? hmTree(`${u}h`, 664, 82, 0.1) : ""}${hmCar(mode === "occupied" ? car + 140 : car, 82)}</g></svg>`;
};

/** One of the two homes in its landscape, for the card that compares them. */
export const hmHomeSvg = (which, style, lit, night) => {
  const u = `hmp${which}`;
  const main = which === "main";
  const [far, near] = main ? ["#c5dbb4", "#7fb35f"] : HM_GROUND[style] || HM_GROUND.juju35;
  const sky = night ? ["#14213d", "#2c4168"] : ["#c2d9ef", "#eef5fb"];
  const front = (HM_FRONT[style] || HM_FRONT.juju35)(lit);
  return `<svg viewBox="0 0 300 96" preserveAspectRatio="xMidYMax slice" aria-hidden="true"><defs><linearGradient id="${u}s" x2="0" y2="1"><stop stop-color="${sky[0]}"/><stop offset="1" stop-color="${sky[1]}"/></linearGradient>${main ? hmHouseDefs(`${u}h`) : ""}</defs><rect width="300" height="96" fill="url(#${u}s)"/><g${night ? ' style="filter:brightness(.6) saturate(.85)"' : ""}>${main ? "" : `<g transform="translate(-52 4)">${hmBehind(style, 400)}</g>`}<path d="M0 80Q90 68 180 76T300 74V96H0Z" fill="${far}"/><rect y="88" width="300" height="8" fill="${near}"/>${main ? `${hmHouse(`${u}h`, 100, 88, 0.105)}${hmTree(`${u}h`, 72, 88, 0.09)}${hmTree(`${u}h`, 216, 88, 0.1)}` : `<g transform="translate(94 88)">${front}</g>`}</g></svg>`;
};
