export default async function run(page) {
  const out = {};
  await page.setViewportSize({ width: 390, height: 200 });
  await page.goto("http://127.0.0.1:8123/index.html", {
    waitUntil: "networkidle",
  });
  await page.waitForTimeout(400);
  out.index = await page.evaluate(() => {
    const sig = document.querySelector("#sidebar .sidebar-signature");
    const sidebar = document.getElementById("sidebar");
    const sr = sig.getBoundingClientRect();
    const br = sidebar.getBoundingClientRect();
    return {
      height: sr.height,
      width: sr.width,
      leftOffsetFromSidebar: Math.round(sr.left - br.left),
      top: Math.round(sr.top),
      signLeft: Math.round(sr.left),
    };
  });
  await page.screenshot({
    path: "qa-sig-index.png",
    clip: { x: 0, y: 0, width: 390, height: 80 },
  });

  await page.goto("http://127.0.0.1:8123/archive.html", {
    waitUntil: "domcontentloaded",
  });
  await page.waitForTimeout(300);
  out.archive = await page.evaluate(() => {
    const sig = document.querySelector("#sidebar .sidebar-signature");
    const sidebar = document.getElementById("sidebar");
    const sr = sig.getBoundingClientRect();
    const br = sidebar.getBoundingClientRect();
    return {
      height: sr.height,
      width: sr.width,
      leftOffsetFromSidebar: Math.round(sr.left - br.left),
      signLeft: Math.round(sr.left),
    };
  });
  await page.screenshot({
    path: "qa-sig-archive.png",
    clip: { x: 0, y: 0, width: 390, height: 80 },
  });
  return out;
}
