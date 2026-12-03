const SUPABASE_URL = "https://gyafrsglkmvpxrlihhyo.supabase.co";
const SUPABASE_KEY = "sb_publishable_VBVwY0-bo-7RbEeeDRlnQA_qn4wkJrO";

const db = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

const contentInput = document.getElementById("contentInput");
const tagSelect = document.getElementById("tagSelect");
const dropBtn = document.getElementById("dropBtn");
const feedEl = document.getElementById("feed");
const statusPill = document.getElementById("statusPill");
const errorBanner = document.getElementById("errorBanner");

function showError(message) {
  if (!message) {
    errorBanner.style.display = "none";
    errorBanner.textContent = "";
    return;
  }
  errorBanner.textContent = message;
  errorBanner.style.display = "block";
}

function formatTimestamp(isoString) {
  return new Date(isoString).toLocaleString([], {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function createCard(item) {
  const card = document.createElement("article");
  card.className = `card${item.is_pinned ? " pinned" : ""}`;

  const header = document.createElement("div");
  header.className = "card-header";

  const badges = document.createElement("div");
  badges.className = "badges";

  const tagBadge = document.createElement("span");
  const tagName = ["Link", "Note", "Code"].includes(item.tag) ? item.tag : "Note";
  tagBadge.className = `tag tag-${tagName}`;
  tagBadge.textContent = tagName;
  badges.appendChild(tagBadge);

  if (item.is_pinned) {
    const pinBadge = document.createElement("span");
    pinBadge.className = "pin-badge";
    pinBadge.textContent = "Pinned";
    badges.appendChild(pinBadge);
  }

  const timeEl = document.createElement("span");
  timeEl.className = "timestamp";
  timeEl.textContent = formatTimestamp(item.created_at);

  header.appendChild(badges);
  header.appendChild(timeEl);

  const contentEl = document.createElement("p");
  contentEl.className = `card-content${tagName === "Code" ? " code" : ""}`;
  contentEl.textContent = item.content;

  const actions = document.createElement("div");
  actions.className = "card-actions";

  const copyBtn = document.createElement("button");
  copyBtn.className = "btn-sm";
  copyBtn.textContent = "Copy";
  copyBtn.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(item.content);
      copyBtn.textContent = "Copied!";
      copyBtn.classList.add("copied");
      setTimeout(() => {
        copyBtn.textContent = "Copy";
        copyBtn.classList.remove("copied");
      }, 1500);
    } catch {
      showError("Clipboard permission denied. Copy the text manually.");
    }
  });

  const pinBtn = document.createElement("button");
  pinBtn.className = `btn-sm${item.is_pinned ? " pin-active" : ""}`;
  pinBtn.textContent = item.is_pinned ? "Unpin" : "Pin";
  pinBtn.addEventListener("click", () => togglePin(item.id, item.is_pinned));

  const deleteBtn = document.createElement("button");
  deleteBtn.className = "btn-sm delete";
  deleteBtn.textContent = "Delete";
  deleteBtn.addEventListener("click", () => deleteDrop(item.id));

  actions.append(copyBtn, pinBtn, deleteBtn);
  card.append(header, contentEl, actions);
  return card;
}

function renderDrops(drops) {
  feedEl.innerHTML = "";
  if (!drops.length) {
    const empty = document.createElement("div");
    empty.className = "empty-state";
    empty.textContent = "No drops yet. Paste something above to sync it across your devices.";
    feedEl.appendChild(empty);
    return;
  }

  const fragment = document.createDocumentFragment();
  drops.forEach((item) => fragment.appendChild(createCard(item)));
  feedEl.appendChild(fragment);
}

async function fetchDrops() {
  showError("");
  const { data, error } = await db
    .from("quick_drops")
    .select("*")
    .order("is_pinned", { ascending: false })
    .order("created_at", { ascending: false });

  if (error) {
    statusPill.textContent = "Sync error";
    showError(`Failed to load drops: ${error.message}`);
    return;
  }

  statusPill.textContent = `${data.length} ${data.length === 1 ? "drop" : "drops"} synced`;
  renderDrops(data);
}

async function addDrop() {
  const content = contentInput.value.trim();
  if (!content) {
    contentInput.focus();
    return;
  }

  dropBtn.disabled = true;
  dropBtn.textContent = "Dropping...";
  showError("");

  const { error } = await db.from("quick_drops").insert({
    content,
    tag: tagSelect.value,
  });

  dropBtn.disabled = false;
  dropBtn.textContent = "Drop";

  if (error) {
    showError(`Failed to save drop: ${error.message}`);
    return;
  }

  contentInput.value = "";
  await fetchDrops();
}

async function togglePin(id, currentlyPinned) {
  showError("");
  const { error } = await db
    .from("quick_drops")
    .update({ is_pinned: !currentlyPinned })
    .eq("id", id);

  if (error) {
    showError(`Failed to update pin: ${error.message}`);
    return;
  }

  await fetchDrops();
}

async function deleteDrop(id) {
  showError("");
  const { error } = await db.from("quick_drops").delete().eq("id", id);

  if (error) {
    showError(`Failed to delete drop: ${error.message}`);
    return;
  }

  await fetchDrops();
}

dropBtn.addEventListener("click", addDrop);
contentInput.addEventListener("keydown", (event) => {
  if ((event.ctrlKey || event.metaKey) && event.key === "Enter") {
    addDrop();
  }
});

fetchDrops();
