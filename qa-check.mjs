export default async function run(page) {
  const results = {};

  // 1) Homepage: page-transition signature loader
  await page.setViewportSize({ width: 1280, height: 800 });
  const loader = await page.evaluate(() => {
    const el = document.getElementById("page-transition");
    const svg = el?.querySelector(".page-transition-signature");
    const paths = svg ? Array.from(svg.querySelectorAll("path")) : [];
    const styles = paths.map((p) => getComputedStyle(p).stroke);
    return {
      hasLoader: !!el,
      hasSvg: !!svg,
      pathCount: paths.length,
      strokes: styles,
      svgWidth: svg ? svg.getBoundingClientRect().width : 0,
      otherSpinner: !!document.querySelector(".page-transition-spinner"),
    };
  });
  results.loader = loader;

  // Force the transition active to screenshot it
  await page.evaluate(() =>
    document.getElementById("page-transition").classList.add("active"),
  );
  await page.waitForTimeout(600);
  await page.screenshot({ path: "qa-loader.png" });
  await page.evaluate(() =>
    document.getElementById("page-transition").classList.remove("active"),
  );

  // 2) Hero slideshow parallax: scroll a bit and read the CSS var on the slide
  await page.evaluate(() => window.scrollTo(0, 300));
  await page.waitForTimeout(400);
  results.heroParallax = await page.evaluate(() => {
    const slide = document.querySelector(".hero .slide");
    return {
      parallaxVar: slide.style.getPropertyValue("--hero-parallax"),
      transform: getComputedStyle(slide).transform,
    };
  });
  await page.evaluate(() => window.scrollTo(0, 0));

  // 3) Gallery page: overlay removed from thumbnails, title still in lightbox
  await page.goto("http://127.0.0.1:8123/gallery.html", {
    waitUntil: "networkidle",
  });
  await page.waitForTimeout(500);
  results.gallery = await page.evaluate(() => ({
    overlayCount: document.querySelectorAll(".gallery-item .overlay").length,
    itemCount: document.querySelectorAll(".gallery-item").length,
    photoNumberCount: document.querySelectorAll(".gallery-item .photo-number")
      .length,
  }));

  // Click first gallery image to open lightbox and check title
  await page.locator(".gallery-item img").first().click();
  await page.waitForTimeout(800);
  results.lightbox = await page.evaluate(() => ({
    display: document.getElementById("lightbox")?.style.display,
    title: document.getElementById("photo-title")?.textContent,
    location: document.getElementById("photo-location")?.textContent,
  }));
  await page.screenshot({ path: "qa-gallery-lightbox.png" });
  await page.keyboard.press("Escape");

  // 4) Mobile menu: viewport 390 wide
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("http://127.0.0.1:8123/index.html", {
    waitUntil: "networkidle",
  });
  await page.waitForTimeout(400);
  results.mobile = await page.evaluate(() => {
    const summary = document.querySelector(".mobile-navigation summary");
    const s = summary ? getComputedStyle(summary) : null;
    const after = summary ? getComputedStyle(summary, "::after") : null;
    const rect = summary ? summary.getBoundingClientRect() : null;
    return {
      text: summary?.textContent?.trim(),
      border:
        s?.borderTopWidth + " " + s?.borderTopStyle + " " + s?.borderTopColor,
      color: s?.color,
      fontSize: s?.fontSize,
      textTransform: s?.textTransform,
      afterContent: after?.content,
      afterWidth: after?.width,
      afterHeight: after?.height,
      afterBoxShadow: after?.boxShadow,
      afterBg: after?.backgroundImage,
      rect: rect ? { w: rect.width, h: rect.height } : null,
    };
  });
  await page.screenshot({ path: "qa-mobile-menu.png" });
  await page.locator(".mobile-navigation summary").click();
  await page.waitForTimeout(400);
  await page.screenshot({ path: "qa-mobile-menu-open.png" });
  results.mobileOpen = await page.evaluate(() => {
    const nav = document.querySelector(".mobile-navigation");
    const links = document.querySelector(".mobile-navigation-links");
    const r = links?.getBoundingClientRect();
    return {
      open: nav?.open,
      linksDisplay: links ? getComputedStyle(links).display : null,
      linksRect: r ? { x: r.x, y: r.y, w: r.width, h: r.height } : null,
    };
  });

  return results;
}
