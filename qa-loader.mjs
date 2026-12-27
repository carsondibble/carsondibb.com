export default async function run(page) {
  await page.setViewportSize({ width: 1100, height: 640 });
  await page.goto("http://127.0.0.1:8123/index.html", {
    waitUntil: "domcontentloaded",
  });
  await page.evaluate(() => {
    const el = document.getElementById("page-transition");
    el.style.transition = "none";
    el.classList.add("active");
  });
  await page.waitForTimeout(150); // cut mid-trace
  await page.screenshot({ path: "qa-loader-1.png" });
  await page.waitForTimeout(250);
  await page.screenshot({ path: "qa-loader-2.png" });

  // Gallery bottom banner parallax check: scroll to bottom area and compare offset
  await page.setViewportSize({ width: 1400, height: 900 });
  await page.goto("http://127.0.0.1:8123/gallery.html", {
    waitUntil: "networkidle",
  });
  await page.evaluate(() =>
    window.scrollTo(0, document.body.scrollHeight - window.innerHeight - 450),
  );
  await page.waitForTimeout(500);
  const before = await page.evaluate(() => {
    const imgs = Array.from(
      document.querySelectorAll(".gallery-bottom-slideshow img"),
    );
    return {
      offsets: imgs.map((i) => i.style.getPropertyValue("--banner-parallax")),
      rect: (() => {
        const r = document
          .querySelector(".gallery-bottom-slideshow")
          .getBoundingClientRect();
        return { top: r.top, h: r.height };
      })(),
    };
  });
  await page.screenshot({ path: "qa-gallery-bottom-1.png" });
  await page.evaluate(() => window.scrollBy(0, 300));
  await page.waitForTimeout(500);
  const after = await page.evaluate(() => {
    const imgs = Array.from(
      document.querySelectorAll(".gallery-bottom-slideshow img"),
    );
    return {
      offsets: imgs.map((i) => i.style.getPropertyValue("--banner-parallax")),
      rect: (() => {
        const r = document
          .querySelector(".gallery-bottom-slideshow")
          .getBoundingClientRect();
        return { top: r.top, h: r.height };
      })(),
    };
  });
  await page.screenshot({ path: "qa-gallery-bottom-2.png" });

  // Thumbnails hover: no title overlay
  await page.evaluate(() => window.scrollTo(0, 600));
  await page.waitForTimeout(500);
  await page.locator(".gallery-item").first().hover();
  await page.waitForTimeout(500);
  await page.screenshot({ path: "qa-gallery-hover.png" });

  return { before, after };
}
