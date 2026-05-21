// =====================================================
// Success Mind ── 成功者脳サポートシステム
// =====================================================

const STORAGE_KEY = "success-mind-data-v1";

const defaultState = {
  user: { name: "" },
  goals: [],
  habits: [],
  journal: [],
  affirmations: [],
  wisdomHistory: [],
  chatHistory: [],
  theme: "dark",
};

let state = loadState();

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return structuredClone(defaultState);
    return { ...structuredClone(defaultState), ...JSON.parse(raw) };
  } catch (e) {
    return structuredClone(defaultState);
  }
}

function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function uid() {
  return Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
}

function todayKey() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function formatDateJa(dateStr) {
  if (!dateStr) return "";
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return dateStr;
  return `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日`;
}

function toast(msg, type = "info") {
  const el = document.getElementById("toast");
  el.textContent = msg;
  el.classList.add("show");
  setTimeout(() => el.classList.remove("show"), 2400);
}

// =====================================================
// タブ切替
// =====================================================
document.querySelectorAll(".nav-item").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".nav-item").forEach((b) => b.classList.remove("active"));
    document.querySelectorAll(".tab").forEach((t) => t.classList.remove("active"));
    btn.classList.add("active");
    const tab = btn.dataset.tab;
    document.getElementById(`tab-${tab}`).classList.add("active");
  });
});

// =====================================================
// テーマ切替
// =====================================================
function applyTheme() {
  document.documentElement.setAttribute("data-theme", state.theme === "light" ? "light" : "dark");
}
document.getElementById("theme-toggle").addEventListener("click", () => {
  state.theme = state.theme === "light" ? "dark" : "light";
  saveState();
  applyTheme();
});

// =====================================================
// API ヘルパー
// =====================================================
async function api(path, body) {
  const res = await fetch(path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "リクエストに失敗しました");
  return data;
}

// =====================================================
// ダッシュボード
// =====================================================
function renderDashboard() {
  // 日付
  const d = new Date();
  const weekday = ["日", "月", "火", "水", "木", "金", "土"][d.getDay()];
  document.getElementById("today-date").textContent =
    `${d.getFullYear()}.${d.getMonth() + 1}.${d.getDate()} (${weekday})`;

  document.getElementById("user-name").textContent = state.user.name || "あなた";

  // アファメーション（最新3つ or 今日生成分）
  const ul = document.getElementById("dash-affirmations");
  const todays = state.affirmations.filter((a) => a.date === todayKey());
  const list = todays.length ? todays : state.affirmations.slice(-3);
  if (list.length === 0) {
    ul.innerHTML = `<li class="muted">「生成する」を押して今日の宣言を作りましょう。</li>`;
  } else {
    ul.innerHTML = list.map((a) => `<li>${escapeHtml(a.text)}</li>`).join("");
  }

  // 習慣
  const habitsUl = document.getElementById("dash-habits");
  if (state.habits.length === 0) {
    habitsUl.innerHTML = `<li class="muted">習慣を追加すると、今日のチェックリストが表示されます。</li>`;
  } else {
    habitsUl.innerHTML = state.habits
      .map((h) => {
        const done = h.dates?.includes(todayKey());
        return `<li><span>${done ? "✓ " : "・ "}${escapeHtml(h.name)}</span><span class="muted">${h.dates?.length || 0}日</span></li>`;
      })
      .join("");
  }

  // ゴール
  const goalsUl = document.getElementById("dash-goals");
  const activeGoals = state.goals.filter((g) => !g.done);
  if (activeGoals.length === 0) {
    goalsUl.innerHTML = `<li class="muted">まだ目標が設定されていません。</li>`;
  } else {
    goalsUl.innerHTML = activeGoals
      .slice(0, 4)
      .map(
        (g) =>
          `<li><span>${escapeHtml(g.title)}</span><span class="muted">${g.deadline ? formatDateJa(g.deadline) : ""}</span></li>`,
      )
      .join("");
  }

  // 統計
  document.getElementById("stat-streak").textContent = calcStreak();
  document.getElementById("stat-habits-done").textContent = state.habits.filter((h) =>
    h.dates?.includes(todayKey()),
  ).length;
  document.getElementById("stat-journal").textContent = state.journal.length;
}

function calcStreak() {
  if (state.habits.length === 0) return 0;
  let streak = 0;
  const d = new Date();
  while (true) {
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    const anyDone = state.habits.some((h) => h.dates?.includes(key));
    if (!anyDone) break;
    streak++;
    d.setDate(d.getDate() - 1);
    if (streak > 365) break;
  }
  return streak;
}

// =====================================================
// 目標
// =====================================================
document.getElementById("goal-add").addEventListener("click", () => {
  const title = document.getElementById("goal-title").value.trim();
  const deadline = document.getElementById("goal-deadline").value;
  const why = document.getElementById("goal-why").value.trim();
  if (!title) {
    toast("目標を入力してください");
    return;
  }
  state.goals.push({
    id: uid(),
    title,
    deadline,
    why,
    progress: 0,
    done: false,
    createdAt: Date.now(),
  });
  saveState();
  document.getElementById("goal-title").value = "";
  document.getElementById("goal-deadline").value = "";
  document.getElementById("goal-why").value = "";
  renderGoals();
  renderDashboard();
  toast("目標を追加しました");
});

function renderGoals() {
  const list = document.getElementById("goal-list");
  if (state.goals.length === 0) {
    list.innerHTML = `<div class="card muted">まだ目標がありません。最初の一歩を設定しましょう。</div>`;
    return;
  }
  list.innerHTML = state.goals
    .map(
      (g) => `
      <div class="list-item">
        <div class="body">
          <div class="title">${g.done ? "✓ " : ""}${escapeHtml(g.title)}</div>
          <div class="meta">${g.deadline ? "期限: " + formatDateJa(g.deadline) : "期限なし"}</div>
          ${g.why ? `<div class="why">"${escapeHtml(g.why)}"</div>` : ""}
          <div class="progress"><div class="progress-bar" style="width:${g.progress || 0}%"></div></div>
          <div class="meta">進捗: ${g.progress || 0}%</div>
        </div>
        <div style="display:flex; flex-direction:column; gap:6px;">
          <input type="range" min="0" max="100" value="${g.progress || 0}" data-goal-progress="${g.id}" />
          <button class="ghost-btn" data-goal-done="${g.id}">${g.done ? "完了取消" : "完了"}</button>
          <button class="danger-btn" data-goal-del="${g.id}">削除</button>
        </div>
      </div>`,
    )
    .join("");

  list.querySelectorAll("[data-goal-progress]").forEach((el) =>
    el.addEventListener("input", (e) => {
      const id = e.target.dataset.goalProgress;
      const g = state.goals.find((x) => x.id === id);
      if (g) {
        g.progress = parseInt(e.target.value, 10);
        if (g.progress === 100) g.done = true;
        saveState();
        renderGoals();
        renderDashboard();
      }
    }),
  );
  list.querySelectorAll("[data-goal-done]").forEach((el) =>
    el.addEventListener("click", (e) => {
      const id = e.target.dataset.goalDone;
      const g = state.goals.find((x) => x.id === id);
      if (g) {
        g.done = !g.done;
        if (g.done) g.progress = 100;
        saveState();
        renderGoals();
        renderDashboard();
      }
    }),
  );
  list.querySelectorAll("[data-goal-del]").forEach((el) =>
    el.addEventListener("click", (e) => {
      if (!confirm("この目標を削除しますか？")) return;
      const id = e.target.dataset.goalDel;
      state.goals = state.goals.filter((x) => x.id !== id);
      saveState();
      renderGoals();
      renderDashboard();
    }),
  );
}

// =====================================================
// 習慣
// =====================================================
document.getElementById("habit-add").addEventListener("click", () => {
  const name = document.getElementById("habit-name").value.trim();
  if (!name) {
    toast("習慣名を入力してください");
    return;
  }
  state.habits.push({ id: uid(), name, dates: [], createdAt: Date.now() });
  saveState();
  document.getElementById("habit-name").value = "";
  renderHabits();
  renderDashboard();
  toast("習慣を追加しました");
});

function renderHabits() {
  const list = document.getElementById("habit-list");
  if (state.habits.length === 0) {
    list.innerHTML = `<div class="card muted">習慣を追加して、今日からスタートしましょう。</div>`;
    return;
  }
  const today = todayKey();
  list.innerHTML = state.habits
    .map((h) => {
      const done = h.dates?.includes(today);
      const streak = habitStreak(h);
      return `
        <div class="list-item">
          <button class="habit-check ${done ? "done" : ""}" data-habit-toggle="${h.id}">${done ? "✓" : ""}</button>
          <div class="body">
            <div class="title">${escapeHtml(h.name)}</div>
            <div class="meta">合計 ${h.dates?.length || 0} 日 ・ 現在 <span class="streak-pill">${streak}日連続</span></div>
          </div>
          <button class="danger-btn" data-habit-del="${h.id}">削除</button>
        </div>`;
    })
    .join("");

  list.querySelectorAll("[data-habit-toggle]").forEach((el) =>
    el.addEventListener("click", (e) => {
      const id = e.currentTarget.dataset.habitToggle;
      const h = state.habits.find((x) => x.id === id);
      if (!h) return;
      h.dates = h.dates || [];
      const i = h.dates.indexOf(today);
      if (i >= 0) h.dates.splice(i, 1);
      else h.dates.push(today);
      saveState();
      renderHabits();
      renderDashboard();
    }),
  );
  list.querySelectorAll("[data-habit-del]").forEach((el) =>
    el.addEventListener("click", (e) => {
      if (!confirm("この習慣を削除しますか？記録もすべて消えます。")) return;
      const id = e.target.dataset.habitDel;
      state.habits = state.habits.filter((x) => x.id !== id);
      saveState();
      renderHabits();
      renderDashboard();
    }),
  );
}

function habitStreak(habit) {
  if (!habit.dates || habit.dates.length === 0) return 0;
  const set = new Set(habit.dates);
  let streak = 0;
  const d = new Date();
  while (true) {
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    if (!set.has(key)) break;
    streak++;
    d.setDate(d.getDate() - 1);
    if (streak > 1000) break;
  }
  return streak;
}

// =====================================================
// ジャーナル
// =====================================================
document.getElementById("journal-save").addEventListener("click", () => {
  const text = document.getElementById("journal-entry").value.trim();
  if (!text) {
    toast("内容を入力してください");
    return;
  }
  state.journal.unshift({ id: uid(), date: todayKey(), text, reflection: "" });
  saveState();
  document.getElementById("journal-entry").value = "";
  document.getElementById("journal-reflection").classList.add("hidden");
  renderJournal();
  renderDashboard();
  toast("保存しました");
});

document.getElementById("journal-reflect").addEventListener("click", async () => {
  const text = document.getElementById("journal-entry").value.trim();
  if (!text) {
    toast("内容を入力してください");
    return;
  }
  const btn = document.getElementById("journal-reflect");
  const reflectionEl = document.getElementById("journal-reflection");
  btn.disabled = true;
  btn.textContent = "Claude が読んでいます...";
  try {
    const { reflection } = await api("/api/journal-reflect", { entry: text });
    reflectionEl.textContent = reflection;
    reflectionEl.classList.remove("hidden");
    state.journal.unshift({ id: uid(), date: todayKey(), text, reflection });
    saveState();
    document.getElementById("journal-entry").value = "";
    renderJournal();
    renderDashboard();
    toast("振り返りを保存しました");
  } catch (err) {
    toast("エラー: " + err.message);
  } finally {
    btn.disabled = false;
    btn.textContent = "AIに振り返ってもらう";
  }
});

function renderJournal() {
  const list = document.getElementById("journal-list");
  if (state.journal.length === 0) {
    list.innerHTML = `<div class="muted">記録はまだありません。</div>`;
    return;
  }
  list.innerHTML = state.journal
    .map(
      (j) => `
      <div class="list-item" style="flex-direction: column; align-items: stretch;">
        <div style="display:flex; justify-content:space-between; align-items:center;">
          <strong>${formatDateJa(j.date)}</strong>
          <button class="danger-btn" data-journal-del="${j.id}">削除</button>
        </div>
        <div style="margin-top:8px; white-space:pre-wrap;">${escapeHtml(j.text)}</div>
        ${
          j.reflection
            ? `<div class="reflection" style="margin-top:12px;">${escapeHtml(j.reflection)}</div>`
            : ""
        }
      </div>`,
    )
    .join("");
  list.querySelectorAll("[data-journal-del]").forEach((el) =>
    el.addEventListener("click", (e) => {
      if (!confirm("この記録を削除しますか？")) return;
      const id = e.target.dataset.journalDel;
      state.journal = state.journal.filter((x) => x.id !== id);
      saveState();
      renderJournal();
      renderDashboard();
    }),
  );
}

// =====================================================
// アファメーション
// =====================================================
async function generateAffirmation(theme) {
  const goals = state.goals.filter((g) => !g.done).map((g) => g.title);
  const { affirmations } = await api("/api/affirmation", { theme, goals });
  const today = todayKey();
  affirmations.forEach((text) => {
    state.affirmations.push({ id: uid(), date: today, text, theme });
  });
  saveState();
  return affirmations;
}

document.getElementById("aff-generate").addEventListener("click", async () => {
  const theme = document.getElementById("aff-theme").value.trim();
  const btn = document.getElementById("aff-generate");
  btn.disabled = true;
  btn.textContent = "生成中...";
  try {
    await generateAffirmation(theme);
    renderAffirmations();
    renderDashboard();
    toast("生成しました");
  } catch (err) {
    toast("エラー: " + err.message);
  } finally {
    btn.disabled = false;
    btn.textContent = "Claude で生成する";
  }
});

document.getElementById("dash-gen-affirmation").addEventListener("click", async () => {
  const btn = document.getElementById("dash-gen-affirmation");
  btn.disabled = true;
  btn.textContent = "生成中...";
  try {
    await generateAffirmation("");
    renderAffirmations();
    renderDashboard();
  } catch (err) {
    toast("エラー: " + err.message);
  } finally {
    btn.disabled = false;
    btn.textContent = "生成する";
  }
});

function renderAffirmations() {
  const ul = document.getElementById("aff-list");
  if (state.affirmations.length === 0) {
    ul.innerHTML = `<li class="muted">まだアファメーションがありません。</li>`;
    return;
  }
  const recent = [...state.affirmations].reverse().slice(0, 30);
  ul.innerHTML = recent
    .map(
      (a) => `
      <li>
        <span>${escapeHtml(a.text)}</span>
        <button class="danger-btn" data-aff-del="${a.id}">×</button>
      </li>`,
    )
    .join("");
  ul.querySelectorAll("[data-aff-del]").forEach((el) =>
    el.addEventListener("click", (e) => {
      const id = e.target.dataset.affDel;
      state.affirmations = state.affirmations.filter((x) => x.id !== id);
      saveState();
      renderAffirmations();
      renderDashboard();
    }),
  );
}

// =====================================================
// 成功者の知恵
// =====================================================
document.getElementById("wisdom-generate").addEventListener("click", async () => {
  const topic = document.getElementById("wisdom-topic").value.trim();
  const btn = document.getElementById("wisdom-generate");
  const resultEl = document.getElementById("wisdom-result");
  btn.disabled = true;
  btn.textContent = "考えています...";
  try {
    const { wisdom } = await api("/api/wisdom", { topic });
    resultEl.textContent = wisdom;
    resultEl.classList.remove("hidden");
    state.wisdomHistory.unshift({ id: uid(), topic, wisdom, date: todayKey() });
    if (state.wisdomHistory.length > 50) state.wisdomHistory.length = 50;
    saveState();
    renderWisdomHistory();
  } catch (err) {
    toast("エラー: " + err.message);
  } finally {
    btn.disabled = false;
    btn.textContent = "知恵を求める";
  }
});

function renderWisdomHistory() {
  const list = document.getElementById("wisdom-history");
  if (state.wisdomHistory.length === 0) {
    list.innerHTML = "";
    return;
  }
  list.innerHTML = `<h3 class="card-h" style="margin-top:24px;">過去の知恵</h3>` +
    state.wisdomHistory
      .slice(0, 10)
      .map(
        (w) => `
          <div class="list-item" style="flex-direction: column; align-items: stretch;">
            <div style="display:flex; justify-content:space-between;">
              <strong>${escapeHtml(w.topic || "成功者の共通点")}</strong>
              <span class="muted">${formatDateJa(w.date)}</span>
            </div>
            <div style="margin-top:8px; white-space:pre-wrap; font-size:14px; color:var(--text-dim);">${escapeHtml(w.wisdom)}</div>
          </div>`,
      )
      .join("");
}

// =====================================================
// AI コーチ チャット
// =====================================================
function renderChat() {
  const log = document.getElementById("chat-log");
  // 最初の welcome メッセージは HTML に残す
  if (state.chatHistory.length === 0) return;
  log.innerHTML = "";
  state.chatHistory.forEach((m) => {
    const div = document.createElement("div");
    div.className = `chat-msg ${m.role}`;
    div.textContent = m.content;
    log.appendChild(div);
  });
  log.scrollTop = log.scrollHeight;
}

async function sendChat() {
  const input = document.getElementById("chat-input");
  const text = input.value.trim();
  if (!text) return;
  state.chatHistory.push({ role: "user", content: text });
  saveState();
  input.value = "";
  renderChat();

  const log = document.getElementById("chat-log");
  const loadingDiv = document.createElement("div");
  loadingDiv.className = "chat-msg assistant loading";
  loadingDiv.textContent = "考えています...";
  log.appendChild(loadingDiv);
  log.scrollTop = log.scrollHeight;

  const context = buildContext();
  try {
    const messages = state.chatHistory.slice(-12);
    const { reply } = await api("/api/chat", { messages, context });
    loadingDiv.remove();
    state.chatHistory.push({ role: "assistant", content: reply });
    saveState();
    renderChat();
  } catch (err) {
    loadingDiv.remove();
    const errDiv = document.createElement("div");
    errDiv.className = "chat-msg assistant";
    errDiv.textContent = "エラーが発生しました: " + err.message;
    log.appendChild(errDiv);
  }
}

function buildContext() {
  const activeGoals = state.goals.filter((g) => !g.done).map((g) => `・${g.title}${g.deadline ? `（〜${g.deadline}）` : ""}`).join("\n");
  const habits = state.habits.map((h) => `・${h.name}（連続${habitStreak(h)}日）`).join("\n");
  return [
    activeGoals ? `[現在の目標]\n${activeGoals}` : "",
    habits ? `[追っている習慣]\n${habits}` : "",
  ]
    .filter(Boolean)
    .join("\n\n");
}

document.getElementById("chat-send").addEventListener("click", sendChat);
document.getElementById("chat-input").addEventListener("keydown", (e) => {
  if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
    e.preventDefault();
    sendChat();
  }
});

// =====================================================
// ユーティリティ
// =====================================================
function escapeHtml(s) {
  return String(s ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

// =====================================================
// モード表示（AI / ローカル）
// =====================================================
async function refreshMode() {
  try {
    const res = await fetch("/api/health");
    const data = await res.json();
    const badge = document.getElementById("mode-badge");
    const text = badge.querySelector(".mode-text");
    if (data.mode === "ai") {
      badge.classList.remove("local");
      badge.classList.add("ai");
      text.textContent = "AI モード (Claude)";
    } else {
      badge.classList.remove("ai");
      badge.classList.add("local");
      text.textContent = "ローカルモード";
    }
  } catch (e) {
    // ignore
  }
}

// =====================================================
// 初期化
// =====================================================
function init() {
  applyTheme();
  refreshMode();
  renderDashboard();
  renderGoals();
  renderHabits();
  renderJournal();
  renderAffirmations();
  renderWisdomHistory();
  renderChat();

  // 初回ユーザー名（任意）
  if (!state.user.name) {
    setTimeout(() => {
      const n = prompt("お名前（呼び方）を教えてください。空欄でもOKです。", "");
      if (n && n.trim()) {
        state.user.name = n.trim();
        saveState();
        renderDashboard();
      }
    }, 600);
  }
}

init();
