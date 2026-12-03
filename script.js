const SUPABASE_URL = "https://gyafrsglkmvpxrlihhyo.supabase.co";
const SUPABASE_KEY = "sb_publishable_VBVwY0-bo-7RbEeeDRlnQA_qn4wkJrO";
const RIDERS = 4;
const BUDGET_PER_RIDER = 150;
const TOTAL_POOL = RIDERS * BUDGET_PER_RIDER;

const db = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

const state = {
  user: null,
  pendingUser: null,
  activeMonth: "2026-12",
  fares: [],
  activeTab: "add",
};

const el = (id) => document.getElementById(id);

function showToast(msg) {
  const toast = el("toast");
  toast.textContent = msg;
  toast.classList.add("show");
  setTimeout(() => toast.classList.remove("show"), 2200);
}

function showAuthError(msg) {
  const box = el("authError");
  box.textContent = msg || "";
  box.style.display = msg ? "block" : "none";
}

function formatAED(num) {
  const rounded = Math.round(num * 100) / 100;
  return Number.isInteger(rounded) ? `${rounded}` : rounded.toFixed(2).replace(/0$/, "");
}

function getMonthBounds(ym) {
  const [y, m] = ym.split("-").map(Number);
  const start = `${ym}-01`;
  const lastDay = new Date(y, m, 0).getDate();
  const end = `${ym}-${String(lastDay).padStart(2, "0")}`;
  return { start, end, year: y, month: m, lastDay };
}

function shiftMonth(ym, delta) {
  const [y, m] = ym.split("-").map(Number);
  const d = new Date(y, m - 1 + delta, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

function formatMonthLabel(ym) {
  const [y, m] = ym.split("-").map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString("en-US", { month: "long", year: "numeric" });
}

/* Theme */
function initTheme() {
  const saved = localStorage.getItem("taxi_theme") || "light";
  document.documentElement.setAttribute("data-theme", saved);
  el("themeToggleBtn").textContent = saved === "dark" ? "☀️ Light" : "🌙 Dark";
}

el("themeToggleBtn").addEventListener("click", () => {
  const next = document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark";
  document.documentElement.setAttribute("data-theme", next);
  localStorage.setItem("taxi_theme", next);
  el("themeToggleBtn").textContent = next === "dark" ? "☀️ Light" : "🌙 Dark";
});

/* Auth Flow */
async function handleNameContinue() {
  const raw = el("nameInput").value.trim().toLowerCase();
  if (!raw) return showAuthError("Please enter your name.");
  showAuthError("");
  el("continueBtn").disabled = true;

  const { data, error } = await db
    .from("taxi_users")
    .select("name, display_name, role")
    .eq("name", raw)
    .maybeSingle();

  el("continueBtn").disabled = false;

  if (error) return showAuthError(`Supabase error: ${error.message}`);
  if (!data) return showAuthError("Name not recognized. Try 'jazlaan' or 'rabeeh'.");

  state.pendingUser = data;
  el("stepName").classList.add("hidden");
  el("stepPin").classList.remove("hidden");
  const roleLabel = data.role === "adder" ? "Rider" : "Viewer";
  el("rolePill").textContent = `Authorized as ${roleLabel} · Hi, ${data.display_name}.`;
  el("pinInput").value = "";
  el("pinInput").focus();
}

async function handlePinSubmit() {
  const pin = el("pinInput").value.trim();
  if (pin.length !== 4 || !state.pendingUser) return showAuthError("Enter your 4-digit PIN.");
  showAuthError("");
  el("openBtn").disabled = true;

  const { data, error } = await db
    .from("taxi_users")
    .select("name, display_name, role")
    .eq("name", state.pendingUser.name)
    .eq("pin", pin)
    .maybeSingle();

  el("openBtn").disabled = false;

  if (error) return showAuthError(`Supabase error: ${error.message}`);
  if (!data) {
    el("pinInput").value = "";
    return showAuthError("Incorrect PIN. Please try again.");
  }

  state.user = data;
  localStorage.setItem("taxi_user", JSON.stringify(data));
  enterApp();
}

el("continueBtn").addEventListener("click", handleNameContinue);
el("nameInput").addEventListener("keydown", (e) => e.key === "Enter" && handleNameContinue());
el("openBtn").addEventListener("click", handlePinSubmit);
el("pinInput").addEventListener("input", (e) => {
  if (e.target.value.length === 4) handlePinSubmit();
});
el("changeNameBtn").addEventListener("click", () => {
  state.pendingUser = null;
  showAuthError("");
  el("stepPin").classList.add("hidden");
  el("stepName").classList.remove("hidden");
  el("nameInput").focus();
});
el("logoutBtn").addEventListener("click", () => {
  state.user = null;
  state.pendingUser = null;
  localStorage.removeItem("taxi_user");
  el("appView").classList.add("hidden");
  el("authView").classList.remove("hidden");
  el("stepPin").classList.add("hidden");
  el("stepName").classList.remove("hidden");
  el("nameInput").value = "";
});

/* App Logic */
function enterApp() {
  el("authView").classList.add("hidden");
  el("appView").classList.remove("hidden");
  const isAdder = state.user.role === "adder";
  el("userChip").textContent = `${state.user.display_name} · ${isAdder ? "Adder" : "Viewer"}`;

  if (!isAdder) {
    el("viewerNotice").textContent = "View-only mode: Rabeeh can inspect totals, history, and charts.";
    el("viewerNotice").style.display = "block";
    el("viewerNotice").style.background = "var(--gold-soft)";
    el("viewerNotice").style.color = "var(--gold-text)";
    switchTab("history");
  } else {
    el("viewerNotice").style.display = "none";
    switchTab("add");
  }

  el("fareDate").value = "2026-12-03";
  loadMonthData();
}

function switchTab(tab) {
  state.activeTab = tab;
  ["add", "history", "insights"].forEach((t) => {
    el(`tab${t[0].toUpperCase() + t.slice(1)}`).classList.toggle("active", t === tab);
    el(`panel${t[0].toUpperCase() + t.slice(1)}`).classList.toggle("hidden", t !== tab);
  });
}

document.querySelectorAll(".tab-btn").forEach((btn) => {
  btn.addEventListener("click", () => switchTab(btn.dataset.tab));
});

el("prevMonthBtn").addEventListener("click", () => {
  state.activeMonth = shiftMonth(state.activeMonth, -1);
  loadMonthData();
});
el("nextMonthBtn").addEventListener("click", () => {
  state.activeMonth = shiftMonth(state.activeMonth, 1);
  loadMonthData();
});

async function loadMonthData() {
  el("monthLabel").textContent = formatMonthLabel(state.activeMonth);
  const { start, end } = getMonthBounds(state.activeMonth);

  const { data, error } = await db
    .from("taxi_fares")
    .select("*")
    .gte("fare_date", start)
    .lte("fare_date", end)
    .order("fare_date", { ascending: false });

  if (error) {
    showToast(`Sync error: ${error.message}`);
    return;
  }

  state.fares = data || [];
  renderSummary();
  renderDateForm();
  renderHistory();
  renderChart();
}

function renderSummary() {
  let total = 0;
  let trips = 0;
  let days = 0;

  state.fares.forEach((row) => {
    if (row.is_holiday) return;
    const g = row.going_amount != null ? Number(row.going_amount) : 0;
    const c = row.coming_amount != null ? Number(row.coming_amount) : 0;
    if (row.going_amount != null) trips++;
    if (row.coming_amount != null) trips++;
    if (row.going_amount != null || row.coming_amount != null) days++;
    total += g + c;
  });

  const shareEach = total / RIDERS;
  const leftEach = Math.max(0, BUDGET_PER_RIDER - shareEach);
  const leftTotal = Math.max(0, TOTAL_POOL - total);
  const pct = Math.min(100, Math.round((total / TOTAL_POOL) * 100));

  el("budgetPct").textContent = `${pct}% (${formatAED(total)} / ${TOTAL_POOL} AED)`;
  el("budgetFill").style.width = `${pct}%`;

  el("kpiTotal").textContent = `AED ${formatAED(total)}`;
  el("kpiTotalSub").textContent = `${trips} trips on ${days} ${days === 1 ? "day" : "days"}`;

  el("kpiLeftEach").textContent = `AED ${formatAED(leftEach)}`;
  el("kpiLeftEachSub").textContent = `Share so far ${formatAED(shareEach)} each`;

  el("kpiLeftTotal").textContent = `AED ${formatAED(leftTotal)}`;

  const isCurrentMonth = state.activeMonth === "2026-12";
  if (isCurrentMonth) {
    const avgDay = days > 0 ? total / days : 27;
    const estRemainingDays = 5;
    const projectedLeftTotal = Math.max(0, leftTotal - avgDay * estRemainingDays);
    el("kpiReturnLabel").textContent = "Expected Return Each";
    el("kpiReturn").textContent = `AED ${formatAED(projectedLeftTotal / RIDERS)}`;
    el("kpiReturnSub").textContent = `~${formatAED(projectedLeftTotal)} AED left · ${estRemainingDays} school days`;
  } else {
    el("kpiReturnLabel").textContent = "Returned at Month End";
    el("kpiReturn").textContent = `AED ${formatAED(leftEach)}`;
    el("kpiReturnSub").textContent = `${formatAED(leftTotal)} AED left for all 4`;
  }
}

function renderDateForm() {
  const dateStr = el("fareDate").value;
  const record = state.fares.find((r) => r.fare_date === dateStr);
  const isAdder = state.user?.role === "adder";

  ["goingInput", "comingInput", "saveGoingBtn", "saveComingBtn", "holidayBtn", "preset1Btn", "preset2Btn"].forEach((id) => {
    el(id).disabled = !isAdder;
  });

  if (record && record.is_holiday) {
    el("goingInput").value = "";
    el("comingInput").value = "";
    el("goingSaved").textContent = "";
    el("comingSaved").textContent = "";
    el("removeGoingBtn").classList.add("hidden");
    el("removeComingBtn").classList.add("hidden");
    el("holidayStatus").textContent = `Holiday: ${record.holiday_reason || "No school"}`;
    el("holidayBtn").textContent = "Mark as school day";
    return;
  }

  el("holidayStatus").textContent = "School day";
  el("holidayBtn").textContent = `No school on ${dateStr}`;

  const g = record?.going_amount;
  const c = record?.coming_amount;

  el("goingInput").value = g != null ? g : "";
  el("goingSaved").textContent = g != null ? `Saved: ${formatAED(Number(g))} AED` : "";
  el("saveGoingBtn").textContent = g != null ? "Update" : "Save";
  el("removeGoingBtn").classList.toggle("hidden", !(isAdder && g != null));

  el("comingInput").value = c != null ? c : "";
  el("comingSaved").textContent = c != null ? `Saved: ${formatAED(Number(c))} AED` : "";
  el("saveComingBtn").textContent = c != null ? "Update" : "Save";
  el("removeComingBtn").classList.toggle("hidden", !(isAdder && c != null));
}

async function upsertTrip(field, value) {
  if (state.user?.role !== "adder") return;
  const dateStr = el("fareDate").value;
  if (!dateStr) return;

  const existing = state.fares.find((r) => r.fare_date === dateStr);
  const payload = {
    fare_date: dateStr,
    going_amount: existing ? existing.going_amount : null,
    coming_amount: existing ? existing.coming_amount : null,
    is_holiday: false,
    holiday_reason: null,
    added_by: state.user.name,
    updated_at: new Date().toISOString(),
  };
  payload[field] = value;

  if (payload.going_amount == null && payload.coming_amount == null && !payload.is_holiday) {
    const { error } = await db.from("taxi_fares").delete().eq("fare_date", dateStr);
    if (error) return showToast(`Error: ${error.message}`);
    showToast("Fare removed");
  } else {
    const { error } = await db.from("taxi_fares").upsert(payload, { onConflict: "fare_date" });
    if (error) return showToast(`Error: ${error.message}`);
    showToast("Saved to Supabase");
  }

  state.activeMonth = dateStr.slice(0, 7);
  await loadMonthData();
}

el("fareDate").addEventListener("change", async () => {
  const ym = el("fareDate").value.slice(0, 7);
  if (ym && ym !== state.activeMonth) {
    state.activeMonth = ym;
    await loadMonthData();
  } else {
    renderDateForm();
  }
});

el("preset1Btn").addEventListener("click", () => {
  el("goingInput").value = "12";
  el("comingInput").value = "15";
});
el("preset2Btn").addEventListener("click", () => {
  el("goingInput").value = "12.5";
  el("comingInput").value = "14";
});

el("saveGoingBtn").addEventListener("click", () => {
  const val = parseFloat(el("goingInput").value);
  if (isNaN(val) || val < 0) return showToast("Enter a valid Going amount");
  upsertTrip("going_amount", val);
});
el("saveComingBtn").addEventListener("click", () => {
  const val = parseFloat(el("comingInput").value);
  if (isNaN(val) || val < 0) return showToast("Enter a valid Coming amount");
  upsertTrip("coming_amount", val);
});
el("removeGoingBtn").addEventListener("click", () => upsertTrip("going_amount", null));
el("removeComingBtn").addEventListener("click", () => upsertTrip("coming_amount", null));

el("holidayBtn").addEventListener("click", async () => {
  if (state.user?.role !== "adder") return;
  const dateStr = el("fareDate").value;
  const existing = state.fares.find((r) => r.fare_date === dateStr);

  if (existing?.is_holiday) {
    const { error } = await db.from("taxi_fares").delete().eq("fare_date", dateStr);
    if (error) return showToast(`Error: ${error.message}`);
    showToast("Marked as school day");
  } else {
    const reason = window.prompt("Holiday reason (optional):", "No school") || "No school";
    const { error } = await db.from("taxi_fares").upsert({
      fare_date: dateStr,
      going_amount: null,
      coming_amount: null,
      is_holiday: true,
      holiday_reason: reason,
      added_by: state.user.name,
      updated_at: new Date().toISOString(),
    }, { onConflict: "fare_date" });
    if (error) return showToast(`Error: ${error.message}`);
    showToast("Marked as holiday");
  }
  await loadMonthData();
});

function renderHistory() {
  const tbody = el("historyBody");
  const tfoot = el("historyFoot");
  tbody.innerHTML = "";
  tfoot.innerHTML = "";

  let sumGoing = 0;
  let sumComing = 0;
  let loggedDays = 0;

  if (!state.fares.length) {
    tbody.innerHTML = `<tr><td colspan="4" style="text-align:center;color:var(--muted);padding:1.5rem;">No entries for ${formatMonthLabel(state.activeMonth)} yet.</td></tr>`;
    el("historyDays").textContent = "0 days";
    el("historyAvg").textContent = "Average 0 AED / day";
    return;
  }

  state.fares.forEach((row) => {
    const tr = document.createElement("tr");
    const dateLabel = new Date(`${row.fare_date}T00:00:00`).toLocaleDateString("en-US", {
      weekday: "short",
      month: "short",
      day: "numeric",
    });

    if (row.is_holiday) {
      tr.className = "holiday-row clickable";
      tr.innerHTML = `<td>${dateLabel}</td><td colspan="3">Holiday · ${row.holiday_reason || "No school"}</td>`;
    } else {
      const g = row.going_amount != null ? Number(row.going_amount) : 0;
      const c = row.coming_amount != null ? Number(row.coming_amount) : 0;
      const dayTotal = g + c;
      sumGoing += g;
      sumComing += c;
      loggedDays++;

      tr.className = `clickable${row.is_auto_added ? " auto-row" : ""}`;
      tr.innerHTML = `
        <td>${dateLabel}${row.is_auto_added ? '<span class="auto-tag">auto-added</span>' : ""}</td>
        <td class="num">${row.going_amount != null ? formatAED(g) : "—"}</td>
        <td class="num">${row.coming_amount != null ? formatAED(c) : "—"}</td>
        <td class="num"><strong>${formatAED(dayTotal)}</strong></td>
      `;
    }

    tr.addEventListener("click", () => {
      el("fareDate").value = row.fare_date;
      renderDateForm();
      if (state.user?.role === "adder") switchTab("add");
    });
    tbody.appendChild(tr);
  });

  const avg = loggedDays > 0 ? (sumGoing + sumComing) / loggedDays : 0;
  el("historyDays").textContent = `${loggedDays} ${loggedDays === 1 ? "day" : "days"}`;
  el("historyAvg").textContent = `Average ${formatAED(avg)} AED / day`;

  tfoot.innerHTML = `
    <tr>
      <td>MONTH</td>
      <td class="num">${formatAED(sumGoing)}</td>
      <td class="num">${formatAED(sumComing)}</td>
      <td class="num">${formatAED(sumGoing + sumComing)} AED</td>
    </tr>
  `;
}

function renderChart() {
  const wrap = el("chartWrap");
  const schoolRows = state.fares.filter((r) => !r.is_holiday).slice().reverse();
  if (!schoolRows.length) {
    wrap.innerHTML = `<p style="color:var(--muted);font-size:0.88rem;">No trip data to chart for this month.</p>`;
    return;
  }

  const maxDay = Math.max(30, ...schoolRows.map((r) => Number(r.going_amount || 0) + Number(r.coming_amount || 0)));
  const barW = 34;
  const gap = 14;
  const width = Math.max(320, schoolRows.length * (barW + gap) + 20);
  const height = 180;
  const chartH = 135;

  const bars = schoolRows.map((r, i) => {
    const g = Number(r.going_amount || 0);
    const c = Number(r.coming_amount || 0);
    const gH = (g / maxDay) * chartH;
    const cH = (c / maxDay) * chartH;
    const x = 14 + i * (barW + gap);
    const yComing = chartH - cH;
    const yGoing = yComing - gH;
    const dayNum = r.fare_date.slice(8, 10);

    return `
      <g>
        <rect x="${x}" y="${yGoing}" width="${barW}" height="${gH}" rx="4" fill="var(--gold-bright)"></rect>
        <rect x="${x}" y="${yComing}" width="${barW}" height="${cH}" rx="4" fill="var(--green)"></rect>
        <text x="${x + barW / 2}" y="${Math.max(12, yGoing - 5)}" text-anchor="middle" font-size="10" fill="var(--muted)" font-family="DM Mono, monospace">${formatAED(g + c)}</text>
        <text x="${x + barW / 2}" y="${height - 14}" text-anchor="middle" font-size="11" fill="var(--muted)" font-family="DM Mono, monospace">${dayNum}</text>
      </g>
    `;
  }).join("");

  wrap.innerHTML = `<svg width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">${bars}</svg>`;
}

/* Boot */
initTheme();
const savedUser = localStorage.getItem("taxi_user");
if (savedUser) {
  try {
    state.user = JSON.parse(savedUser);
    enterApp();
  } catch {
    localStorage.removeItem("taxi_user");
  }
}
