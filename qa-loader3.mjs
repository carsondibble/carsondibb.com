export default async function run(page) {
  await page.setViewportSize({ width: 1000, height: 520 });
  await page.goto("http://127.0.0.1:8123/index.html", {
    waitUntil: "domcontentloaded",
  });
  const state = await page.evaluate(() => {
    const el = document.getElementById("page-transition");
    // Kill the pageshow race and force visible
    el.style.transition = "none";
    el.style.opacity = "1";
    el.style.visibility = "visible";
    el.classList.add("active");
    const svg = el.querySelector(".page-transition-signature");
    const paths = Array.from(svg.querySelectorAll("path"));
    // pause at specific strokes to inspect
    paths.forEach((p) => {
      p.style.animationPlayState = "paused";
    });
    return {
      opacity: getComputedStyle(el).opacity,
      z: getComputedStyle(el).zIndex,
      svgW: svg.getBoundingClientRect().width,
    };
  });
  // Advance each path to a visible mid-trace point manually via negative delay
  const stages = [0.3, 0.7, 1.2, 2.0];
  for (let i = 0; i < stages.length; i++) {
    await page.evaluate((t) => {
      const paths = Array.from(
        document.querySelectorAll(".page-transition-signature path"),
      );
      paths.forEach((p) => {
        p.style.animationDelay = `-${t}s`;
      });
    }, stages[i]);
    await page.waitForTimeout(200);
    await page.screenshot({ path: `qa-trace-${i}.png` });
  }
  return state;
}
