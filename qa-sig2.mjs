export default async function run(page) {
  await page.setViewportSize({ width: 390, height: 200 });
  await page.goto("http://127.0.0.1:8123/index.html", {
    waitUntil: "networkidle",
  });
  await page.waitForTimeout(400);
  const info = await page.evaluate(() => {
    const sig = document.querySelector("#sidebar .sidebar-signature");
    const sidebar = document.getElementById("sidebar");
    const sr = sig.getBoundingClientRect();
    const br = sidebar.getBoundingClientRect();
    return {
      height: sr.height,
      width: sr.width,
      left: Math.round(sr.left),
      offset: Math.round(sr.left - br.left),
      sidebarPadLeft: getComputedStyle(sidebar).paddingLeft,
    };
  });
  await page.screenshot({
    path: "qa-sig2.png",
    clip: { x: 0, y: 0, width: 390, height: 80 },
  });
  return info;
}
