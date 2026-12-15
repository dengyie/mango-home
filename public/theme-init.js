(function () {
  try {
    var key = "mango-home-theme";
    var raw = window.localStorage.getItem(key);
    var mode = raw === "auto" || raw === "light" || raw === "dark" ? raw : "auto";
    var prefersDark =
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-color-scheme: dark)").matches;
    var resolved = mode === "light" || mode === "dark" ? mode : prefersDark ? "dark" : "light";
    var root = document.documentElement;
    root.dataset.theme = mode;
    root.dataset.resolvedTheme = resolved;
    root.style.colorScheme = resolved;
    root.classList.toggle("dark", resolved === "dark");
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      meta.setAttribute("content", resolved === "dark" ? "#0a0a0c" : "#f4ebdc");
    }
  } catch (e) {
    // Ignore storage quota or restricted context errors
  }
})();
