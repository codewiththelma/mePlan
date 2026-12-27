/* Runs before the page shows, so it never flashes the wrong colour */
(function () {
  var saved = null;
  try { saved = localStorage.getItem("meplan-theme"); } catch (e) { /* private mode */ }
  var t = saved || (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
  document.documentElement.dataset.theme = t;
  var m = document.querySelector('meta[name="theme-color"]');
  if (m && t === "dark") m.content = "#000000";
})();
