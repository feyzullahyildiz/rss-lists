/* rss:build'in ürettiği v1/ klasörü ve her klasörün site adresi. Yalnızca site üretilirken çalışır. */
import { readdirSync, readFileSync } from "node:fs";

export const PUBLISHED = "https://feyzullahyildiz.github.io/rss-lists/";

/** Dosya yolu -> dosyanın metni. */
export const raw = new Map(
  readdirSync("v1", { recursive: true, encoding: "utf8" })
    .filter((f) => f.endsWith(".json"))
    .map((f) => [f.replaceAll("\\", "/"), readFileSync(`v1/${f}`, "utf8")]),
);
export const files = Object.fromEntries([...raw].map(([f, s]) => [f, JSON.parse(s)]));
export const lists = files["index.json"].lists;

/** Klasörün içi: kendi içindekiler ve varsa ayrı dosyasındakiler. */
export function inside(node) {
  const more = node.file ? files[node.file] : {};
  return { categories: [...(node.categories ?? []), ...(more.categories ?? [])], feeds: [...(node.feeds ?? []), ...(more.feeds ?? [])] };
}

/** Kaynakları klasörün içinde yazan alt klasör ayrı sayfa değil, sayfada bir başlıktır. */
export const isSection = (node) => !!node.feeds && !node.file;

/** Bütün sayfalar: { route: "world/countries/turkey", trail: [liste, …, klasör] }. Ana sayfanın yolu boştur. */
export const pages = [{ route: "", trail: [] }];
/** Kaynak adresi -> bulunduğu sayfalar. Açık kaynakların hangi klasörlerde sayılacağı buradan bilinir. */
export const found = new Map();
(function walk(nodes, parent) {
  for (const node of nodes) {
    if (isSection(node)) continue;
    const trail = [...parent.trail, node], route = trail.map((n) => n.id).join("/"), { categories, feeds } = inside(node);
    pages.push({ route, trail });
    for (const f of [...feeds, ...categories.filter(isSection).flatMap((c) => c.feeds)])
      found.set(f.url, [...(found.get(f.url) ?? []), route]);
    walk(categories, { trail });
  }
})(lists, pages[0]);

/** Seçme listede dillerin adı kendi dilinde yazılır, uygulamadaki gibi; ötekiler seçilen dilde. */
export const nameOf = (trail) => {
  const node = trail.at(-1);
  return trail.length === 2 && trail[0].id === "curated" ? { en: node.name[node.lang] } : node.name;
};
