const SR = self.StudyGateSR;

const el = (id) => document.getElementById(id);
const slider = el("cooldownSlider");

chrome.storage.local.get(
    ["cards", "stats", "cooldownMinutes", "lastPassTime", "blockedSites", "sgUser"],
    (data) => {
        const cards = data.cards || [];
        const stats = data.stats || {};

        // Hero: cards due right now — the actionable hook.
        const due = SR.dueCards(cards).length;
        el("dueNum").textContent = due;
        el("dueNum").classList.toggle("has-due", due > 0);

        // Mini stats.
        el("streak").textContent = stats.streak || 0;
        el("minutes").textContent = Math.round((stats.studySeconds || 0) / 60);
        el("mastered").textContent = stats.cardsMastered || 0;

        // Cooldown slider.
        const cd = data.cooldownMinutes || 15;
        slider.value = cd;
        el("minDisplay").textContent = cd;

        renderStatus(data, cards);
        renderSpark(stats.dailyLog || {});
        renderAccount(data.sgUser);
    }
);

// Compact account chip: identity when signed in, a prompt when not.
function renderAccount(user) {
    const line = el("acctLine");
    if (user && user.username) {
        line.className = "acct";
        const initial = (user.displayName || user.username).charAt(0).toUpperCase();
        const q = (user.stats?.questionsAnswered || 0).toLocaleString();
        line.innerHTML =
            `<span class="av">${escapeHtml(initial)}</span>
             <span class="who">
                <span class="nm">${escapeHtml(user.displayName || user.username)}</span>
                <span class="rk">@${escapeHtml(user.username)} · ${q} answered</span>
             </span>`;
        line.onclick = null;
    } else {
        line.className = "acct out";
        line.innerHTML = `<span class="msg">Sign in to join the leaderboard →</span>`;
        line.onclick = openOptions;
    }
}

// Escapes for both text and attribute contexts (quotes included).
function escapeHtml(text) {
    return String(text == null ? "" : text)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
}

function openOptions() {
    if (chrome.runtime.openOptionsPage) chrome.runtime.openOptionsPage();
    else window.open(chrome.runtime.getURL("options.html"));
}

function renderStatus(data, cards) {
    const status = el("status");
    const blockedCount = (data.blockedSites || []).length;

    if (blockedCount === 0) {
        status.textContent = "No sites blocked yet";
        status.className = "status none";
        return;
    }

    const cooldown = (data.cooldownMinutes || 15) * 60 * 1000;
    const since = Date.now() - (data.lastPassTime || 0);

    if (since < cooldown) {
        const left = Math.ceil((cooldown - since) / 60000);
        status.textContent = `Unlocked · ${left}m left`;
        status.className = "status unlocked";
    } else if (cards.length === 0) {
        status.textContent = "Add study notes to arm the gate";
        status.className = "status none";
    } else {
        status.textContent = "Sites locked — review to enter";
        status.className = "status locked";
    }
}

// Last 7 days of study minutes as a tiny bar sparkline.
function renderSpark(dailyLog) {
    const spark = el("spark");
    const days = [];
    for (let i = 6; i >= 0; i--) {
        const d = new Date();
        d.setDate(d.getDate() - i);
        const key = d.getFullYear() + "-" +
            String(d.getMonth() + 1).padStart(2, "0") + "-" +
            String(d.getDate()).padStart(2, "0");
        days.push((dailyLog[key]?.seconds || 0) / 60);
    }
    const max = Math.max(1, ...days);
    spark.innerHTML = "";
    days.forEach((mins) => {
        const bar = document.createElement("div");
        bar.className = "spark-bar";
        bar.style.height = Math.max(2, Math.round((mins / max) * 100)) + "%";
        bar.style.opacity = mins > 0 ? "0.9" : "0.25";
        bar.title = `${Math.round(mins)} min`;
        spark.appendChild(bar);
    });
}

slider.addEventListener("input", () => {
    const mins = parseInt(slider.value, 10);
    el("minDisplay").textContent = mins;
    chrome.storage.local.set({ cooldownMinutes: mins });
});

el("openOptions").addEventListener("click", openOptions);
