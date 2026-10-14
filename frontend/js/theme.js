const KEY = "adrenaline-theme";

export function currentTheme() {
    try { return localStorage.getItem(KEY) === "dark" ? "dark" : "light"; } catch { return "light"; }
}

export function applyTheme(theme = currentTheme()) {
    const selected = theme === "dark" ? "dark" : "light";
    document.documentElement.dataset.theme = selected;
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", selected === "dark" ? "#111820" : "#fb5607");
    return selected;
}

export function toggleTheme() {
    const next = currentTheme() === "dark" ? "light" : "dark";
    try { localStorage.setItem(KEY, next); } catch { /* tema continua aplicado nesta aba */ }
    applyTheme(next);
    return next;
}

applyTheme();
