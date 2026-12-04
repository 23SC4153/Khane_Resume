const KEYS = {
  theme: "resume-theme",
  fields: "resume-structure-v1",
  photo: "resume-photo",
  skills: "resume-skills-v2",
};

// Restore saved resume structure BEFORE caching element refs,
// so add/delete of boxes survives reloads.
(function loadStructure() {
  const raw = localStorage.getItem(KEYS.fields);
  if (!raw || raw[0] !== "<") return; // ignore old array-format saves
  try {
    document.getElementById("resume").innerHTML = raw;
  } catch (_) {
    localStorage.removeItem(KEYS.fields);
  }
})();

const root = document.documentElement;
const printBtn = document.getElementById("printBtn");
const themeBtn = document.getElementById("themeBtn");
const editBtn = document.getElementById("editBtn");
const photoBtn = document.getElementById("photoBtn");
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

let editing = false;
let cropper = null;
let pendingFile = null;
let toastTimer = null;

// ── Theme (default: light / professional) ──
applyTheme(localStorage.getItem(KEYS.theme) || "light");

function applyTheme(theme) {
  root.setAttribute("data-theme", theme);
  themeBtn.textContent = theme === "dark" ? "Light mode" : "Dark mode";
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
  ".no-print, .bar, .ico, .avatar, .avatar-edit, .status, .modal, .skill-editor, .toolbar, .box-ctl";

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

// Serialize the whole resume (structure + text) so added/deleted boxes persist.
function serializeResume() {
  const clone = document.getElementById("resume").cloneNode(true);
  clone.querySelectorAll(".box-ctl").forEach((n) => n.remove());
  clone.querySelectorAll("[contenteditable]").forEach((n) =>
    n.removeAttribute("contenteditable")
  );
  clone.querySelector("#avatarImg")?.removeAttribute("src");
  clone.querySelector("#skillEditor")?.setAttribute("hidden", "");
  return clone.innerHTML;
}

function saveFields() {
  try {
    localStorage.setItem(KEYS.fields, serializeResume());
  } catch (_) {
    toast("Storage full — remove the photo or delete some boxes");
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
  if (!list) return;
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

if (skillApply) {
  skillApply.addEventListener("click", () => {
    const lines = skillText.value
      .split("\n")
      .map((s) => s.trim())
      .filter(Boolean);
    if (!lines.length) return;
    writeSkills(lines);
    toast("Skills updated");
  });
}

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

// ── Box controls (add / delete) ──
const BOX_SEL =
  "section.block, .item, .stat, .facts > div, .contact > li, .bullets > li, .plain > li, .skill-list > li";

function stripClone(clone) {
  clone.querySelectorAll(".box-ctl, .skill-editor, [contenteditable]").forEach((n) => {
    if (n.classList.contains("skill-editor")) n.remove();
    else if (n.classList.contains("box-ctl")) n.remove();
    else n.removeAttribute("contenteditable");
  });
  clone.querySelectorAll("[id]").forEach((n) => n.removeAttribute("id"));
}

function placeholderFor(el) {
  const t = el.tagName;
  if (t === "H1" || t === "H2" || t === "H3") return "New entry";
  if (el.classList.contains("date")) return "Date";
  if (el.classList.contains("sub")) return "Place / role";
  if (t === "DT") return "Label";
  if (t === "DD") return "Value";
  if (t === "B") return "0";
  if (el.classList.contains("muted")) return "Optional detail";
  return "Type here…";
}

function duplicateBox(box) {
  const clone = box.cloneNode(true);
  stripClone(clone);
  const isSection = box.matches("section.block");
  if (!isSection) {
    const targets = [];
    if (box.hasAttribute("data-field")) targets.push(clone);
    clone.querySelectorAll("[data-field]").forEach((el) => targets.push(el));
    targets.forEach((el) => {
      el.textContent = placeholderFor(el);
    });
  }
  box.after(clone);
  refreshAfterChange(isSection ? "Section added — edit its text" : "Box added");
}

function deleteBox(box) {
  if (box.matches("section.block")) {
    const column = box.parentElement;
    const siblings = column ? column.querySelectorAll(":scope > section.block") : [];
    if (siblings.length <= 1) {
      toast("Cannot delete the last section of a column");
      return;
    }
    if (!confirm("Delete this whole section?")) return;
  }
  box.remove();
  refreshAfterChange("Box deleted");
}

function refreshAfterChange(msg) {
  markEditableFields();
  applyEditable();
  mountBoxControls();
  saveFields();
  observeBars();
  toast(msg);
}

function mountBoxControls() {
  document.querySelectorAll(".box-ctl").forEach((n) => n.remove());
  if (!editing) return;
  document.querySelectorAll(BOX_SEL).forEach((box) => {
    const ctl = document.createElement("span");
    ctl.className = "box-ctl no-print";
    ctl.setAttribute("contenteditable", "false");
    ctl.innerHTML =
      '<button type="button" class="box-btn box-add" title="Add a box after this one" aria-label="Add box">＋</button>' +
      '<button type="button" class="box-btn box-del" title="Delete this box" aria-label="Delete box">✕</button>';
    ctl.addEventListener("click", (e) => {
      const btn = e.target.closest(".box-btn");
      if (!btn) return;
      e.preventDefault();
      e.stopPropagation();
      if (btn.classList.contains("box-add")) duplicateBox(box);
      else deleteBox(box);
    });
    box.appendChild(ctl);
  });
}

// ── Edit mode ──
function applyEditable() {
  fieldEls().forEach((el) => {
    if (editing) el.setAttribute("contenteditable", "true");
    else el.removeAttribute("contenteditable");
  });
}

function setEditing(on) {
  editing = on;
  document.body.classList.toggle("editing", on);
  editBtn.textContent = `Edit mode: ${on ? "ON" : "OFF"}`;

  applyEditable();
  mountBoxControls();

  if (skillEditor) skillEditor.hidden = !on;
  if (on) {
    if (skillText) skillText.value = readSkills().join("\n");
    toast("Click text to edit · ＋ adds a box · ✕ deletes it");
  } else {
    saveFields();
    try {
      localStorage.setItem(KEYS.skills, JSON.stringify(readSkills()));
    } catch (_) {}
    toast("Edits saved");
  }
}

editBtn.addEventListener("click", () => setEditing(!editing));

// Save while typing (debounced) — autosave on every edit
let saveTimer = null;
document.addEventListener("input", (e) => {
  if (!editing) return;
  if (!e.target.closest("[data-field]")) return;
  clearTimeout(saveTimer);
  saveTimer = setTimeout(saveFields, 400);
});

// Flush pending autosave if the tab closes before the debounce fires
window.addEventListener("beforeunload", () => {
  if (saveTimer) {
    clearTimeout(saveTimer);
    saveFields();
  }
});

// ── Print ──
printBtn.addEventListener("click", () => window.print());

// ── Export HTML (bake edits into the source file so commits keep them) ──
const exportBtn = document.getElementById("exportBtn");

function buildExportHtml() {
  const doc = document.documentElement.cloneNode(true);

  doc.setAttribute("data-theme", "light");
  doc.querySelector("body")?.classList.remove("editing");

  const resume = doc.querySelector("#resume");
  if (resume) resume.innerHTML = serializeResume();

  doc.querySelectorAll("[data-field]").forEach((n) => n.removeAttribute("data-field"));
  doc.querySelectorAll("[contenteditable]").forEach((n) => n.removeAttribute("contenteditable"));
  doc.querySelectorAll(".box-ctl").forEach((n) => n.remove());
  doc.querySelectorAll(".bar i").forEach((n) => n.classList.remove("in"));

  const avatar = doc.querySelector("#avatar");
  avatar?.classList.remove("has-photo");
  const avatarImg = doc.querySelector("#avatarImg");
  if (avatarImg) {
    avatarImg.removeAttribute("src");
    avatarImg.setAttribute("hidden", "");
  }
  doc.querySelector("#avatarInitials")?.removeAttribute("hidden");

  ["viewModal", "cropModal", "toast", "skillEditor", "fileInput", "viewEmpty"].forEach((id) => {
    const el = doc.querySelector("#" + id);
    if (el) el.setAttribute("hidden", "");
  });
  doc.querySelector("#viewChange")?.removeAttribute("hidden");
  const viewImg = doc.querySelector("#viewImg");
  if (viewImg) {
    viewImg.removeAttribute("src");
    viewImg.classList.remove("is-visible");
  }
  doc.querySelector("#cropImg")?.removeAttribute("src");
  const skillTextEl = doc.querySelector("#skillText");
  if (skillTextEl) skillTextEl.value = "";
  const toastEl2 = doc.querySelector("#toast");
  if (toastEl2) toastEl2.textContent = "";

  return "<!DOCTYPE html>\n" + doc.outerHTML;
}

if (exportBtn) {
  exportBtn.addEventListener("click", () => {
    const blob = new Blob([buildExportHtml()], { type: "text/html;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "index.html";
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 3000);
    toast("index.html saved — replace it in your repo, then commit");
  });
}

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
loadSkills();
loadPhoto();
observeBars();

// Re-bind after skill rewrite
const skillList = document.getElementById("skillList");
if (skillList) {
  new MutationObserver(() => observeBars()).observe(skillList, {
    childList: true,
  });
}
