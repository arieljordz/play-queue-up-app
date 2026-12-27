// Loaded before the page is drawn, so it never flashes in the wrong colors.
// Follows the device until someone chooses a theme. The player's own tab is always dark.
{
  const device = matchMedia("(prefers-color-scheme: dark)");
  window.applyTheme = () => {
    let chosen = null;
    try {
      chosen = localStorage.getItem("theme");
    } catch {
      // Storage is turned off.
    }
    const dark =
      location.pathname === "/player" ||
      chosen === "dark" ||
      (chosen !== "light" && device.matches);
    document.documentElement.dataset.theme = dark ? "dark" : "light";
    document.documentElement.style.colorScheme = dark ? "dark" : "light";
  };
  device.addEventListener("change", window.applyTheme);
  window.applyTheme();
}
