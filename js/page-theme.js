// Page Theme
// The feature pages (scripts/build-pages.js) don't load the app, so this applies its saved dark
// mode setting (js/settings.js) before the page draws. Storage can be unavailable; the page then stays light.

(() => {
    try {
        const settings = JSON.parse(localStorage.getItem("graphsandbox.settings")) ?? {};
        document.documentElement.setAttribute("data-bs-theme", settings.darkMode ? "dark" : "light");
    } catch {
        // Keep the light theme.
    }
})();
