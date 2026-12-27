export default async function run(page) {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("http://127.0.0.1:8123/index.html", {
    waitUntil: "networkidle",
  });
  await page.waitForTimeout(800);
  await page.screenshot({ path: "qa-hero-top.png" });
  await page.evaluate(() => window.scrollTo(0, 500));
  await page.waitForTimeout(600);
  await page.screenshot({ path: "qa-hero-scrolled.png" });
  return "ok";
}
