// The still pictures of the small cameras in Chromium (skipped without Chromium).
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { after, test } from "node:test";

const { chromium } = await import("playwright").catch(() => ({}));
const browser = await chromium?.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}).catch(() => null);
after(() => browser?.close());

test("the pictures of the cameras: asked again on screen only, one at a time (juju35/ha-security-panel#33)", { skip: !browser && "no Chromium" }, async () => {
  const page = await browser.newPage({ viewport: { width: 900, height: 900 } });
  const js = readFileSync(new URL("../custom_components/second_home/frontend/second-home-panel.js", import.meta.url), "utf8");
  const held = [];
  await page.route("http://panel.test/**", (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path === "/panel.js") return route.fulfill({ contentType: "text/javascript", body: js });
    if (path === "/api/slow") return held.push(route);
    return path === "/" ? route.fulfill({ contentType: "text/html", body: "<!doctype html><body></body>" }) : route.fulfill({ status: 404, body: "" });
  });
  await page.goto("http://panel.test/");
  await page.addScriptTag({ url: "/panel.js", type: "module" });
  const asked = await page.evaluate(async () => {
    await customElements.whenDefined("second-home-panel");
    const el = document.createElement("second-home-panel");
    const img = (name, top) => `<img data-cam="/api/${name}" src="/api/${name}" style="position:absolute;top:${top}px;width:100px;height:100px">`;
    el.shadowRoot.innerHTML = img("seen", 0) + img("slow", 200) + img("below", 3000);
    document.body.append(el);
    await new Promise((r) => setTimeout(r, 300));
    el._look();
    const again = () => [...el.shadowRoot.querySelectorAll("img")].filter((i) => i.src.includes("_=")).map((i) => i.dataset.cam);
    const first = again();
    // Scrolled to: asked at once, but only when it missed a round
    const below = el.shadowRoot.querySelector('[data-cam="/api/below"]');
    scrollTo(0, 3000);
    await new Promise((r) => setTimeout(r, 400));
    const fresh = again();
    below.at -= 20000;
    scrollTo(0, 2150);
    await new Promise((r) => setTimeout(r, 400));
    return [first, fresh, again()];
  });
  for (const route of held) await route.abort();
  await page.close();
  assert.deepEqual(asked, [["/api/seen"], ["/api/seen"], ["/api/seen", "/api/below"]]);
});
