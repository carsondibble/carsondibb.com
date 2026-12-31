// GitHub Pages serves 404.html for unknown paths. A known showcase URL
// (carsondibb.com/BearLakePhotoshoot) arrives here because the built file is
// BearLakePhotoshoot/index.html; send it to that page.
(() => {
  if (
    !/(\.github\.io|^localhost$|^127\.0\.0\.1$)/i.test(window.location.hostname)
  )
    return;
  const path = window.location.pathname.replace(/\/+$/, "");
  const direct = /\/BearLakePhotoshoot$/i.test(path);
  return direct ? path : null;
})();
