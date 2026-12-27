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
  // Capture live animation at 4 points in one cycle (1.8s)
  for (let i = 0; i < 4; i++) {
    await page.waitForTimeout(420);
    await page.screenshot({ path: `qa-trace-${i}.png` });
  }
  return "ok";
}
