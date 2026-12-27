export default async function run(page) {
  const out = {};

  // 1) Homepage desktop: hero content parallax matches slide parallax
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("http://127.0.0.1:8123/index.html", {
    waitUntil: "networkidle",
  });
  await page.waitForTimeout(400);
  const top = await page.evaluate(() => {
    const c = document.querySelector(".hero-content");
    const s = document.querySelector(".hero .slide");
    return {
      contentTransform: getComputedStyle(c).transform,
      contentVar: c.style.getPropertyValue("--hero-content-parallax"),
      slideVar: s.style.getPropertyValue("--hero-parallax"),
      contentRect: (() => {
        const r = c.getBoundingClientRect();
        return { top: r.top, left: r.left, w: r.width, h: r.height };
      })(),
    };
  });
  await page.screenshot({ path: "qa-welcome-top.png" });

  await page.evaluate(() => window.scrollTo(0, 350));
  await page.waitForTimeout(500);
  const scrolled = await page.evaluate(() => {
    const c = document.querySelector(".hero-content");
    const s = document.querySelector(".hero .slide");
    return {
      contentTransform: getComputedStyle(c).transform,
      contentVar: c.style.getPropertyValue("--hero-content-parallax"),
      slideVar: s.style.getPropertyValue("--hero-parallax"),
      slideTransform: getComputedStyle(s).transform,
    };
  });
  await page.screenshot({ path: "qa-welcome-scrolled.png" });
  out.hero = { top, scrolled };

  // 2) Mobile menu: old font (12px, normal weight, no uppercase), 3 thin lines
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("http://127.0.0.1:8123/index.html", {
    waitUntil: "networkidle",
  });
  await page.waitForTimeout(400);
  out.mobile = await page.evaluate(() => {
    const s = document.querySelector(".mobile-navigation summary");
    const cs = getComputedStyle(s);
    const a = getComputedStyle(s, "::after");
    return {
      fontSize: cs.fontSize,
      fontWeight: cs.fontWeight,
      letterSpacing: cs.letterSpacing,
      textTransform: cs.textTransform,
      border: cs.borderTopWidth + " " + cs.borderTopStyle,
      afterWidth: a.width,
      afterHeight: a.height,
      afterBgSize: a.backgroundSize,
      afterBoxShadow: a.boxShadow,
    };
  });
  await page.screenshot({
    path: "qa-mobile.png",
    clip: { x: 0, y: 0, width: 390, height: 80 },
  });

  return out;
}
