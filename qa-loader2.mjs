export default async function run(page) {
  await page.setViewportSize({ width: 1000, height: 520 });
  await page.goto("http://127.0.0.1:8123/index.html", {
    waitUntil: "domcontentloaded",
  });
  await page.evaluate(() => {
    const el = document.getElementById("page-transition");
    el.style.transition = "none";
    el.classList.add("active");
    // Slow the animation down so we can see stages clearly
    document
      .querySelectorAll(".page-transition-signature path")
      .forEach((p) => {
        p.style.animationDuration = "4s";
        p.style.animationDelay = "0s";
      });
  });
  for (let i = 0; i < 4; i++) {
    await page.waitForTimeout(700);
    await page.screenshot({ path: `qa-trace-${i}.png` });
  }
  return "done";
}
