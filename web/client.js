/* Bütün sayfalarda çalışır: dil, açık kaynaklar ve kumanda gibi gezinme. Sayfanın içeriği HTML'de hazırdır. */
const $ = (id) => document.getElementById(id);
const all = (selector, root = document) => [...root.querySelectorAll(selector)];
const html = document.documentElement, rows = $("rows"), picker = $("lang"), link = $("url");

// Gizli pencerede kayıt kapalı olabilir; sayfa yine çalışır
function load(storage, key) { try { return JSON.parse(window[storage].getItem(key)); } catch { return null; } }
function save(storage, key, value) { try { window[storage].setItem(key, JSON.stringify(value)); } catch {} }

// ---------- Dil ----------

const codes = [...picker.options].map((o) => o.value);
let lang = [load("localStorage", "lang"), ...navigator.languages.map((l) => l.slice(0, 2)), "en"].find((l) => codes.includes(l));

/** data-i18n'deki yazının seçilen dildeki hali, yoksa İngilizcesi. */
function translate(e, json = e.dataset.i18n) {
  const t = JSON.parse(json);
  e.innerHTML = (t[lang] ?? t.en).replace("#", Number(e.dataset.n).toLocaleString(lang));
}

function draw() {
  const rtl = lang === "ar" && rows;
  html.lang = picker.value = lang;
  html.dir = rtl ? "rtl" : "ltr";
  all("[data-i18n]").forEach((e) => translate(e));
  for (const e of all("[data-i18n-label]")) {
    const t = JSON.parse(e.dataset.i18nLabel);
    e.ariaLabel = t[lang] ?? t.en;
    if (e.placeholder) e.placeholder = e.ariaLabel;
  }
  if (!rows) return;
  // Arapça kaynaklar sağdan başlar
  rows.dir = rtl || "rtl" in rows.dataset ? "rtl" : "ltr";
  if ("sorted" in rows.dataset) {
    const folders = all("a.row", rows), name = (r) => r.querySelector(".name").textContent;
    rows.prepend(...folders.sort((a, b) => name(a).localeCompare(name(b), lang)));
  }
}
picker.onchange = () => { lang = picker.value; save("localStorage", "lang", lang); draw(); };

// ---------- Açık kaynaklar: adres -> bulunduğu klasörler ----------

const enabled = load("localStorage", "on") ?? {};

function drawEnabled() {
  const places = Object.values(enabled);
  for (const r of all("[data-url]", rows)) r.ariaChecked = r.dataset.url in enabled;
  for (const e of all("[data-on]")) {
    const route = e.dataset.on, n = places.filter((p) => !route || p.some((x) => `${x}/`.startsWith(`${route}/`))).length;
    e.dataset.n = n;
    e.hidden = !n;
    translate(e);
  }
}

// ---------- Liste ----------

function showUrl(row) {
  const url = row?.dataset.url ?? (row?.dataset.file ? new URL(`${html.dataset.root}v1/${row.dataset.file}`, location.href).href : "");
  link.textContent = url;
  if (url) link.href = url; else link.removeAttribute("href");
}

if (rows) {
  rows.addEventListener("click", (e) => {
    const row = e.target.closest("[data-url]");
    if (!row) return;
    const { url } = row.dataset;
    if (url in enabled) delete enabled[url]; else enabled[url] = row.dataset.in.split(" ");
    save("localStorage", "on", enabled);
    drawEnabled();
  });

  // Geri dönünce kaldığı satır seçili gelsin
  const key = `row:${location.pathname}`, id = (row) => row.dataset.url ?? row.getAttribute("href");
  rows.addEventListener("focusin", (e) => {
    const row = e.target.closest(".row");
    if (row) { save("sessionStorage", key, id(row)); showUrl(row); }
  });
  rows.addEventListener("pointerover", (e) => { const row = e.target.closest(".row"); if (row) showUrl(row); });

  addEventListener("keydown", (e) => {
    if (e.target === picker || e.ctrlKey || e.metaKey || e.altKey) return;
    const list = all(".row", rows), at = list.indexOf(document.activeElement), step = { ArrowDown: 1, ArrowUp: -1 }[e.key];
    if (step) list[at < 0 ? 0 : Math.min(Math.max(at + step, 0), list.length - 1)]?.focus();
    else if ((e.key === "Escape" || e.key === "Backspace") && $("back")) $("back").click();
    else return;
    e.preventDefault();
  });

  draw();
  drawEnabled();
  // Tarayıcı sayfayı bellekten geri getirince başka sayfada açılanlar da görünsün
  addEventListener("pageshow", (e) => {
    if (!e.persisted) return;
    for (const url in enabled) delete enabled[url];
    Object.assign(enabled, load("localStorage", "on"));
    drawEnabled();
  });
  const last = load("sessionStorage", key), list = all(".row", rows), row = list.find((r) => id(r) === last);
  if (row || !matchMedia("(pointer: coarse)").matches) (row ?? list[0])?.focus();
} else draw();
