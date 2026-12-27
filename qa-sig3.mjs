export default async function run(page) {
  await page.setViewportSize({ width: 390, height: 200 });
  await page.goto("http://127.0.0.1:8123/index.html", {
    waitUntil: "networkidle",
  });
  await page.waitForTimeout(400);
  return await page.evaluate(() => {
    const sig = document.querySelector("#sidebar .sidebar-signature");
    const sidebar = document.getElementById("sidebar");
    const logo = document.querySelector("#sidebar .logo");
    const sr = sig.getBoundingClientRect();
    const lr = logo.getBoundingClientRect();
    const br = sidebar.getBoundingClientRect();
    return {
      sigLeft: Math.round(sr.left),
      sigRight: Math.round(sr.right),
      sigW: Math.round(sr.width),
      sigH: Math.round(sr.height),
      logoLeft: Math.round(lr.left),
      logoW: Math.round(lr.width),
      sidebarLeft: Math.round(br.left),
      computedLeft: getComputedStyle(sig).left,
      logoOverflow: getComputedStyle(logo).overflow,
      htmlOverflow: getComputedStyle(document.documentElement).overflowX,
      bodyOverflow: getComputedStyle(document.body).overflowX,
    };
  });
}
