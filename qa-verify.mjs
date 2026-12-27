export default async function run(page) {
  const out = {};

  // Homepage: hero slides + welcome text must have no parallax after scrolling
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("http://127.0.0.1:8123/index.html", {
    waitUntil: "networkidle",
  });
  await page.waitForTimeout(400);
  const before = await page.evaluate(() => {
    const s = document.querySelector(".hero .slide");
    const c = document.querySelector(".hero-content");
    return {
      slideVar: s.style.getPropertyValue("--hero-parallax"),
      slideTransform: getComputedStyle(s).transform,
      contentTransform: getComputedStyle(c).transform,
    };
  });
  await page.evaluate(() => window.scrollTo(0, 400));
  await page.waitForTimeout(500);
  const after = await page.evaluate(() => {
    const s = document.querySelector(".hero .slide");
    const c = document.querySelector(".hero-content");
    return {
      slideVar: s.style.getPropertyValue("--hero-parallax"),
      slideTransform: getComputedStyle(s).transform,
      contentTransform: getComputedStyle(c).transform,
    };
  });
  out.hero = { before, after };
  await page.screenshot({ path: "qa-home.png" });

  // Mobile menu: three equal lines — crop and inspect rendered pixels via screenshot at 3x
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("http://127.0.0.1:8123/index.html", {
    waitUntil: "networkidle",
  });
  await page.waitForTimeout(400);
  const menu = await page.evaluate(() => {
    const s = document.querySelector(".mobile-navigation summary");
    const cs = getComputedStyle(s);
    const a = getComputedStyle(s, "::after");
    const r = s.getBoundingClientRect();
    return {
      text: s.textContent.trim(),
      fontSize: cs.fontSize,
      fontWeight: cs.fontWeight,
      textTransform: cs.textTransform,
      rect: {
        x: Math.round(r.x),
        y: Math.round(r.y),
        w: Math.round(r.width),
        h: Math.round(r.height),
      },
      after: {
        width: a.width,
        height: a.height,
        borderTop: a.borderTopWidth,
        borderBottom: a.borderBottomWidth,
        bgSize: a.backgroundSize,
      },
    };
  });
  out.menu = menu;
  await page.screenshot({
    path: "qa-menu-region.png",
    clip: {
      x: menu.rect.x - 6,
      y: menu.rect.y - 6,
      width: menu.rect.w + 12,
      height: menu.rect.h + 12,
    },
  });

  return out;
}
