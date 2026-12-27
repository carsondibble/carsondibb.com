export default async function run(page) {
  await page.setViewportSize({ width: 1000, height: 560 });
  await page.goto("http://127.0.0.1:8123/index.html", {
    waitUntil: "domcontentloaded",
  });
  await page.evaluate(() => {
    const el = document.getElementById("page-transition");
    el.style.transition = "none";
    el.style.opacity = "1";
    el.style.visibility = "visible";
    el.classList.add("active");
  });
  await page.waitForTimeout(250);
  await page.screenshot({ path: "qa-final-1.png" });
  await page.waitForTimeout(250);
  await page.screenshot({ path: "qa-final-2.png" });
  // Verify computed stroke colors of the two layers
  const info = await page.evaluate(() => {
    const w = document.querySelector(".page-transition-signature__white");
    const b = document.querySelector(".page-transition-signature__black");
    return {
      whiteStroke: w ? getComputedStyle(w).stroke : null,
      blackStroke: b ? getComputedStyle(b).stroke : null,
      uses: document.querySelectorAll(".page-transition-signature use").length,
    };
  });
  return info;
}
