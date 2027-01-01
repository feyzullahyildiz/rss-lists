/* "JSON adresleri" sayfası: arama, kopyalama ve sitenin bulunduğu yere göre tam adresler. */
import { fold } from "./lib/fold.js";

const root = document.getElementById("docs"), search = document.getElementById("search"), none = document.getElementById("none");
for (const a of root.querySelectorAll("[data-absolute]")) a.textContent = a.href;
root.querySelector("[data-base]").textContent = new URL("../v1/", location.href).href;

search.oninput = () => {
  const words = fold(search.value).split(/\s+/).filter(Boolean);
  let found = 0;
  for (const group of root.querySelectorAll("details")) {
    let hits = 0;
    for (const li of group.querySelectorAll("li")) {
      li.hidden = !words.every((w) => li.dataset.words.includes(w));
      if (!li.hidden) hits++;
    }
    group.hidden = !hits;
    group.open = words.length > 0 && hits > 0;
    found += hits;
  }
  none.hidden = found > 0;
};

root.onclick = async (e) => {
  const button = e.target.closest(".copy");
  if (!button || !(await copy(button.parentElement.querySelector("a").href))) return;
  const before = button.textContent, done = JSON.parse(button.dataset.done);
  button.textContent = done[document.documentElement.lang] ?? done.en;
  setTimeout(() => { button.textContent = before; }, 1500);
};

async function copy(text) {
  try { await navigator.clipboard.writeText(text); return true; } catch {
    // https olmayan sunucuda pano izni yoktur
    const box = Object.assign(document.createElement("textarea"), { value: text });
    document.body.append(box);
    box.select();
    const ok = document.execCommand("copy");
    box.remove();
    return ok;
  }
}
