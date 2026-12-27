export default async function run(page) {
  const out = {};
  for (const url of [
    "http://127.0.0.1:8123/index.html",
    "http://127.0.0.1:8123/archive.html",
    "http://127.0.0.1:8123/archive/fall-photoshoot/",
    "http://127.0.0.1:8123/contact.html",
    "http://127.0.0.1:8123/gallery.html",
  ]) {
    await page.setViewportSize({ width: 390, height: 200 });
    await page.goto(url, { waitUntil: "domcontentloaded" });
    await page.waitForTimeout(300);
    out[url.split("/").pop() || "x"] = await page.evaluate(() => {
      const sig = document.querySelector(
        "#sidebar .logo .sidebar-signature, #sidebar .sidebar-signature",
      );
      const r = sig.getBoundingClientRect();
      return {
        left: Math.round(r.left),
        right: Math.round(r.right),
        h: Math.round(r.height),
        leftCss: getComputedStyle(sig).left,
      };
    });
  }
  await page.screenshot({
    path: "qa-sig-archive.png",
    clip: { x: 0, y: 0, width: 390, height: 80 },
  });
  await page.goto("http://127.0.0.1:8123/index.html", {
    waitUntil: "networkidle",
  });
  await page.setViewportSize({ width: 390, height: 200 });
  await page.waitForTimeout(400);
  await page.screenshot({
    path: "qa-sig-index.png",
    clip: { x: 0, y: 0, width: 390, height: 80 },
  });
  return out;
}
