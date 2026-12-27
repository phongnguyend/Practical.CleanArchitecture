(() => {
    const root = document.documentElement;
    const theme = document.querySelector("[data-theme-button]");
    function applyTheme(dark) {
        root.classList.toggle("night", dark);
        theme.setAttribute("aria-pressed", String(dark));
    }
    let dark = matchMedia("(prefers-color-scheme: dark)").matches;
    try {
        const saved = localStorage.getItem("identity-theme");
        if (saved) {
            dark = saved === "dark";
        }
    } catch {
        // Browser storage can be unavailable in private mode.
    }
    applyTheme(dark);
    theme.addEventListener("click", () => {
        dark = !dark;
        applyTheme(dark);
        try {
            localStorage.setItem("identity-theme", dark ? "dark" : "light");
        } catch {
            // Keep the preference for this page.
        }
    });
    const toggle = document.querySelector(".nav-toggle");
    if (toggle) {
        const nav = document.getElementById("portal-nav");
        function setMenu(open) {
            nav.classList.toggle("expanded", open);
            toggle.setAttribute("aria-expanded", String(open));
        }
        toggle.addEventListener("click", () => setMenu(!nav.classList.contains("expanded")));
        document.addEventListener("keydown", event => {
            if (event.key === "Escape" && nav.classList.contains("expanded")) {
                setMenu(false);
                toggle.focus();
            }
        });
    }
    const path = location.pathname.toLowerCase().replace(/\/$/, "");
    for (const link of document.querySelectorAll(".portal-nav a")) {
        const href = link.pathname.toLowerCase().replace(/\/$/, "");
        if (path === href || (href && path.startsWith(href + "/"))) {
            link.setAttribute("aria-current", "page");
        }
    }
    for (const button of document.querySelectorAll("[data-reveal]")) {
        const field = document.getElementById(button.dataset.reveal);
        button.addEventListener("click", () => {
            const show = field.type === "password";
            field.type = show ? "text" : "password";
            button.textContent = show ? "Hide" : "Show";
            button.setAttribute("aria-label", show ? "Hide password" : "Show password");
        });
    }
    for (const search of document.querySelectorAll("[data-filter]")) {
        const list = search.closest(".directory, .assigned-claims");
        const rows = list.querySelectorAll("tbody tr, .claim-list li");
        const empty = list.querySelector("[data-empty]");
        const count = list.querySelector("[data-count]");
        const clear = list.querySelector(".clear-filter");
        clear.addEventListener("click", () => {
            search.value = "";
            filter();
            search.focus();
        });
        const records = Array.from(rows, row => ({
            row,
            text: Array.from(row.querySelectorAll("[data-label]"), cell => cell.textContent).join(" ").toLowerCase(),
        }));
        function filter() {
            const query = search.value.trim().toLowerCase();
            let visible = 0;
            clear.hidden = !search.value;
            for (const { row, text } of records) {
                row.hidden = !text.includes(query);
                if (!row.hidden) {
                    visible++;
                }
            }
            empty.hidden = visible !== 0;
            empty.textContent = rows.length ? "No matches. Try another search." : "No records yet.";
            count.textContent = visible + (visible === 1 ? " record" : " records");
        }
        search.addEventListener("input", filter);
        filter();
    }
})();
