export default async function run(page) {
  const out = {};
  for (const url of [
    "http://127.0.0.1:8123/archive.html",
    "http://127.0.0.1:8123/contact.html",
    "http://127.0.0.1:8123/about.html",
    "http://127.0.0.1:8123/archive/fall-photoshoot/",
  ]) {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(url, { waitUntil: "domcontentloaded" });
    await page.waitForTimeout(300);
    out[url] = await page.evaluate(() => {
      const s = document.querySelector(".mobile-navigation summary");
      const a = s ? getComputedStyle(s, "::after") : null;
      return s
        ? {
            border: getComputedStyle(s).borderTopWidth,
            text: s.textContent.trim(),
            hasLines: a?.content === '""' && a?.width === "20px",
          }
        : null;
    });
  }
  // gallery thumbnails on mobile: overlay removed, lightbox title intact
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("http://127.0.0.1:8123/gallery.html", {
    waitUntil: "domcontentloaded",
  });
  await page.waitForTimeout(400);
  out.galleryMobile = await page.evaluate(() => ({
    overlays: document.querySelectorAll(".gallery-item .overlay").length,
    firstItem: document.querySelector(".gallery-item")?.innerHTML.slice(0, 200),
  }));

  // desktop hero parallax after scroll on homepage
  await page.setViewportSize({ width: 1400, height: 900 });
  await page.goto("http://127.0.0.1:8123/index.html", {
    waitUntil: "domcontentloaded",
  });
  await page.waitForTimeout(400);
  const p0 = await page.evaluate(
    () => getComputedStyle(document.querySelector(".hero .slide")).transform,
  );
  await page.evaluate(() => window.scrollTo(0, 400));
  await page.waitForTimeout(500);
  const p1 = await page.evaluate(
    () => getComputedStyle(document.querySelector(".hero .slide")).transform,
  );
  out.heroParallax = { atTop: p0, scrolled: p1 };
  return out;
}
