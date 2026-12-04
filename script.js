const root = document.documentElement;
const printBtn = document.getElementById("printBtn");
const themeBtn = document.getElementById("themeBtn");
const editBtn = document.getElementById("editBtn");
const photoBtn = document.getElementById("photoBtn");
const resetBtn = document.getElementById("resetBtn");
const fileInput = document.getElementById("fileInput");
const avatar = document.getElementById("avatar");
const avatarImg = document.getElementById("avatarImg");
const avatarEditBtn = document.getElementById("avatarEditBtn");
const cropModal = document.getElementById("cropModal");
const cropImg = document.getElementById("cropImg");
const zoomRange = document.getElementById("zoomRange");
const skillEditor = document.getElementById("skillEditor");
const skillText = document.getElementById("skillText");
const skillApply = document.getElementById("skillApply");
const toastEl = document.getElementById("toast");

const KEYS = {
  theme: "resume-theme",
  fields: "resume-fields-v2",
  photo: "resume-photo",
  skills: "resume-skills-v2",
};

let editing = false;
let cropper = null;
let pendingFile = null;
let toastTimer = null;

// ── Theme ──
const prefersLight = window.matchMedia("(prefers-color-scheme: light)").matches;
applyTheme(localStorage.getItem(KEYS.theme) || (prefersLight ? "light" : "dark"));

function applyTheme(theme) {
  root.setAttribute("data-theme", theme);
  themeBtn.textContent = theme === "dark" ? "☀️ Light mode" : "🌙 Dark mode";
  themeBtn.setAttribute(
    "aria-label",
    theme === "dark" ? "Switch to light mode" : "Switch to dark mode"
  );
  localStorage.setItem(KEYS.theme, theme);
}

themeBtn.addEventListener("click", () => {
  const next = root.getAttribute("data-theme") === "dark" ? "light" : "dark";
  applyTheme(next);
  toast(next === "light" ? "Light mode on" : "Dark mode on");
});

// ── Toast ──
function toast(msg) {
  toastEl.textContent = msg;
  toastEl.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toastEl.hidden = true;
  }, 2200);
}

// ── Text fields ──
const EDIT_EXCLUDE =
  ".no-print, .bar, .ico, .avatar, .avatar-edit, .status, .modal, .skill-editor, .toolbar";

function markEditableFields() {
  const resume = document.getElementById("resume");
  if (!resume) return;
  resume.querySelectorAll("*").forEach((el) => {
    if (el.hasAttribute("data-field")) return;
    if (el.closest(EDIT_EXCLUDE)) return;
    if (el.closest("[data-field]")) return;
    if (el.querySelector("[data-field]")) return;
    const ownText = [...el.childNodes].some(
      (n) => n.nodeType === Node.TEXT_NODE && n.textContent.trim()
    );
    if (ownText) el.setAttribute("data-field", "");
  });
}

function fieldEls() {
  return [...document.querySelectorAll("[data-field]")];
}

function saveFields() {
  const data = fieldEls().map((el) => el.innerHTML);
  localStorage.setItem(KEYS.fields, JSON.stringify(data));
}

function loadFields() {
  const raw = localStorage.getItem(KEYS.fields);
  if (!raw) return;
  try {
    const data = JSON.parse(raw);
    fieldEls().forEach((el, i) => {
      if (data[i] != null) el.innerHTML = data[i];
    });
  } catch (_) {
    localStorage.removeItem(KEYS.fields);
  }
}

// ── Skills ──
function readSkills() {
  return [...document.querySelectorAll("#skillList li")].map((li) => {
    const name = li.querySelector("[data-field]")?.textContent?.trim() || "";
    const v = li.querySelector(".bar i")?.style.getPropertyValue("--v") || "50%";
    return `${name}|${v.replace("%", "")}`;
  });
}

function writeSkills(lines) {
  const list = document.getElementById("skillList");
  list.innerHTML = "";
  lines.forEach((line) => {
    const [name, pct] = line.split("|");
    const value = Math.min(100, Math.max(0, parseFloat(pct) || 50));
    const li = document.createElement("li");
    li.innerHTML =
      `<span data-field></span><span class="bar"><i style="--v:${value}%"></i></span>`;
    li.querySelector("[data-field]").textContent = (name || "Skill").trim();
    list.appendChild(li);
    li.querySelector(".bar i").classList.add("in");
  });
  saveFields();
  localStorage.setItem(KEYS.skills, JSON.stringify(lines));
}

function loadSkills() {
  const raw = localStorage.getItem(KEYS.skills);
  if (!raw) return;
  try {
    writeSkills(JSON.parse(raw));
  } catch (_) {
    localStorage.removeItem(KEYS.skills);
  }
}

skillApply.addEventListener("click", () => {
  const lines = skillText.value
    .split("\n")
    .map((s) => s.trim())
    .filter(Boolean);
  if (!lines.length) return;
  writeSkills(lines);
  toast("Skills updated");
});

// ── Photo ──
const viewModal = document.getElementById("viewModal");
const viewImg = document.getElementById("viewImg");
const viewEmpty = document.getElementById("viewEmpty");
const viewClose = document.getElementById("viewClose");
const viewChange = document.getElementById("viewChange");

function getPhotoSrc() {
  return localStorage.getItem(KEYS.photo) || "";
}

function loadPhoto() {
  const src = getPhotoSrc();
  if (src) {
    avatarImg.src = src;
    avatarImg.hidden = false;
    avatar.classList.add("has-photo");
    document.getElementById("avatarInitials").hidden = true;
  } else {
    avatarImg.removeAttribute("src");
    avatarImg.hidden = true;
    avatar.classList.remove("has-photo");
    document.getElementById("avatarInitials").hidden = false;
  }
}

function setPhoto(dataUrl) {
  if (dataUrl) {
    try {
      localStorage.setItem(KEYS.photo, dataUrl);
    } catch (err) {
      toast("Photo too large to save — try a smaller image");
      return;
    }
  } else {
    localStorage.removeItem(KEYS.photo);
  }
  loadPhoto();
}

function openFilePicker() {
  fileInput.value = "";
  fileInput.click();
}

function openViewPhoto() {
  const src = getPhotoSrc();
  if (src) {
    viewImg.src = src;
    viewImg.classList.add("is-visible");
    viewEmpty.hidden = true;
    viewChange.hidden = false;
  } else {
    viewImg.removeAttribute("src");
    viewImg.classList.remove("is-visible");
    viewEmpty.hidden = false;
    viewChange.hidden = true;
  }
  viewModal.hidden = false;
}

function closeViewPhoto() {
  viewModal.hidden = true;
  viewImg.removeAttribute("src");
  viewImg.classList.remove("is-visible");
}

photoBtn.addEventListener("click", openFilePicker);
avatarEditBtn.addEventListener("click", (e) => {
  e.stopPropagation();
  openFilePicker();
});

// Click avatar → VIEW photo only (never opens file dialog)
avatar.addEventListener("click", (e) => {
  if (e.target.closest(".avatar-edit")) return;
  e.preventDefault();
  e.stopPropagation();
  openViewPhoto();
});

viewClose.addEventListener("click", closeViewPhoto);
viewChange.addEventListener("click", () => {
  closeViewPhoto();
  openFilePicker();
});
viewModal.addEventListener("click", (e) => {
  if (e.target === viewModal) closeViewPhoto();
});

document.addEventListener("keydown", (e) => {
  if (e.key !== "Escape") return;
  if (!viewModal.hidden) closeViewPhoto();
  if (!cropModal.hidden) closeCrop();
});

fileInput.addEventListener("change", () => {
  const file = fileInput.files && fileInput.files[0];
  if (!file) return;
  if (!file.type.startsWith("image/")) {
    toast("Please choose an image file");
    return;
  }
  pendingFile = file;
  const reader = new FileReader();
  reader.onload = () => openCrop(reader.result);
  reader.readAsDataURL(file);
});

function openCrop(src) {
  cropImg.src = src;
  cropModal.hidden = false;
  if (cropper) {
    cropper.destroy();
    cropper = null;
  }
  const init = () => {
    cropper = new Cropper(cropImg, {
      aspectRatio: 1,
      viewMode: 1,
      dragMode: "move",
      autoCropArea: 0.9,
      responsive: true,
      background: false,
      ready() {
        zoomRange.value = String(cropper.getZoom() || 1);
      },
    });
  };
  if (cropImg.complete && cropImg.naturalWidth) init();
  else cropImg.onload = init;
}

function closeCrop() {
  cropModal.hidden = true;
  if (cropper) {
    cropper.destroy();
    cropper = null;
  }
  cropImg.onload = null;
  pendingFile = null;
}

document.getElementById("cropCancel").addEventListener("click", closeCrop);

cropModal.addEventListener("click", (e) => {
  if (e.target === cropModal) closeCrop();
});

document.getElementById("cropSave").addEventListener("click", () => {
  if (!cropper) return;
  const canvas = cropper.getCroppedCanvas({
    width: 512,
    height: 512,
    imageSmoothingQuality: "high",
  });
  const dataUrl = canvas.toDataURL("image/jpeg", 0.88);
  setPhoto(dataUrl);
  closeCrop();
  toast("Profile photo saved");
});

document.getElementById("cropRemove").addEventListener("click", () => {
  setPhoto(null);
  closeCrop();
  toast("Photo removed");
});

document.getElementById("zoomIn").addEventListener("click", () => {
  if (!cropper) return;
  cropper.zoom(0.1);
  zoomRange.value = String(cropper.getZoom());
});

document.getElementById("zoomOut").addEventListener("click", () => {
  if (!cropper) return;
  cropper.zoom(-0.1);
  zoomRange.value = String(cropper.getZoom());
});

document.getElementById("rotateBtn").addEventListener("click", () => {
  if (!cropper) return;
  cropper.rotate(90);
});

zoomRange.addEventListener("input", () => {
  if (!cropper) return;
  const target = parseFloat(zoomRange.value);
  try {
    cropper.zoomTo(target);
  } catch (_) {}
});

// ── Edit mode ──
function setEditing(on) {
  editing = on;
  document.body.classList.toggle("editing", on);
  editBtn.textContent = `Edit mode: ${on ? "ON" : "OFF"}`;

  fieldEls().forEach((el) => {
    if (on) el.setAttribute("contenteditable", "true");
    else el.removeAttribute("contenteditable");
  });

  skillEditor.hidden = !on;
  if (on) {
    skillText.value = readSkills().join("\n");
    toast("Click any text to edit · 📷 changes photo · click avatar to view");
  } else {
    saveFields();
    localStorage.setItem(KEYS.skills, JSON.stringify(readSkills()));
    toast("Edits saved");
  }
}

editBtn.addEventListener("click", () => setEditing(!editing));

// Save while typing (debounced)
let saveTimer = null;
document.addEventListener("input", (e) => {
  if (!editing) return;
  if (!e.target.closest("[data-field]")) return;
  clearTimeout(saveTimer);
  saveTimer = setTimeout(saveFields, 400);
});

// ── Reset ──
resetBtn.addEventListener("click", () => {
  if (!confirm("Reset all text, skills, and photo to the original resume?")) return;
  localStorage.removeItem(KEYS.fields);
  localStorage.removeItem(KEYS.photo);
  localStorage.removeItem(KEYS.skills);
  location.reload();
});

// ── Print ──
printBtn.addEventListener("click", () => window.print());

window.addEventListener("beforeprint", () => {
  document.querySelectorAll(".bar i").forEach((bar) => bar.classList.add("in"));
  if (editing) setEditing(false);
});

// ── Skill bars animation ──
const observer = new IntersectionObserver(
  (entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.classList.add("in");
        observer.unobserve(entry.target);
      }
    });
  },
  { threshold: 0.4 }
);

function observeBars() {
  document.querySelectorAll(".bar i").forEach((bar) => observer.observe(bar));
}

// ── Init ──
markEditableFields();
loadFields();
loadSkills();
loadPhoto();
observeBars();

// Re-bind after skill rewrite
const skillList = document.getElementById("skillList");
new MutationObserver(() => observeBars()).observe(skillList, { childList: true });
