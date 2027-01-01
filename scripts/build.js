#!/usr/bin/env node
/* data/sources/ içindeki listeleri, elle yazılan ad ve grupları ve kara listeyi (data/checks.json) birleştirip
v1/ klasörünü üretir. v1/ elle düzenlenmez; her çalıştırmada baştan yazılır. Ağa çıkmaz.

Bir adres ancak kara listede kaydı kötüyse çıkarılır. Hiç denenmemiş adres yayınlanır. */
import { existsSync, mkdirSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { curatedFeeds, data, GUIDE, hasLocal, hiddenFolders, KITE, kiteUrls, LANGS, loadChecks, readSource, ROOT, skipped } from "./common.js";
import { casefold, Namer } from "./names.js";

const VERSION = 1;
const STALE_DAYS = 180;
const OUT = join(ROOT, `v${VERSION}`);
const checks = loadChecks();
const info = new Map(data("lists.json").map((l) => [l.id, l]));
const sum = (xs) => xs.reduce((a, b) => a + b, 0);
const tally = (m) => Object.entries(Object.groupBy(m.values(), (x) => x)).map(([k, v]) => `${k} ${v.length}`).join(", ") || "yok";

/** Her kaynak ve klasör kendi satırında, gereksiz boşluk yok. */
function dump(file, obj) {
  const s = JSON.stringify;
  const node = (x) => "{" + Object.entries(x).map(([k, v]) =>
    `${s(k)}:` + (["categories", "feeds", "lists"].includes(k) ? `[\n${v.map(node).join(",\n")}\n]` : s(v))).join(",") + "}";
  const path = join(OUT, file);
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, node({ version: VERSION, ...obj }) + "\n");
}

/** Kara listeye göre kaynağın neden çıkarılacağı, kalıyorsa undefined. Tek seferlik aksaklık yüzünden kaynak çıkmaz. */
function verdict(url) {
  const c = checks[url];
  if (!c) return;
  if (c.s === "blocked") return "reddediyor";
  // Denendiği güne göre: araya zaman girince sağlam kaynak eski sayılmasın
  if (c.s === "ok") return c.last && (Date.parse(c.at) - Date.parse(c.last)) / 864e5 > STALE_DAYS ? "güncellenmiyor" : undefined;
  if (c.fails < 2) return;
  return { http: "açılmıyor", error: "açılmıyor", notfeed: "RSS değil", empty: "boş", big: "çok büyük" }[c.s];
}

const key = (url) => url.replace(/^.*?:\/\//, "").replace(/^www\./, "").replace(/\/+$/, "").toLowerCase();

/** Bir klasörde kalacak adresler; çıkarılanların nedeni dropped'a yazılır. */
function select(urls, dropped) {
  const seen = new Set(), keep = [];
  for (const u of urls) {
    const why = skipped(u) ? "site dışarıda" : verdict(u);
    if (why) { dropped.set(u, why); continue; }
    const ids = [key(u), key(checks[u]?.final ?? u)];
    if (ids.some((i) => seen.has(i))) continue;
    ids.forEach((i) => seen.add(i));
    keep.push(u);
  }
  return keep;
}

function checkNames(nodes) {
  for (const [i, n] of Object.entries(nodes))
    if (!LANGS.every((l) => n.name[l]) || (n.in && !nodes[n.in])) throw new Error(`Eksik ad ya da bilinmeyen üst klasör: ${i}`);
}

function curated() {
  const categories = data("curated.json").languages.map((l) => {
    const topics = l.topics.flatMap((t) => {
      const id = `${l.lang}-${t.id}`, feeds = t.feeds.filter((f) => !skipped(f.url));
      return feeds.length && !hiddenFolders.has(id) ? { id, name: t.name, count: feeds.length, feeds } : [];
    });
    const file = `curated/${l.lang}.json`;
    dump(file, { categories: topics });
    return { id: l.lang, name: l.name, lang: l.lang, count: sum(topics.map((t) => t.count)), file };
  });
  dump("curated.json", { categories });
  const count = sum(categories.map((c) => c.count));
  console.log(`Seçme: ${count} kaynak`);
  for (const f of curatedFeeds()) if (verdict(f.url)) console.log(`  sorunlu, silinmedi: ${f.name} ${f.url} (${verdict(f.url)})`);
  return count;
}

function world() {
  const kite = readSource(KITE), nodes = data("world.json");
  const hidden = (i) => !!i && (hiddenFolders.has(i) || hidden(nodes[i].in));
  const known = new Set(Object.values(nodes).flatMap((n) => n.kite ?? []));
  for (const k in kite) if (!known.has(k)) console.log(`YENİ KLASÖR, data/world.json'a ekle: ${k}`);
  for (const k of known) if (!kite[k]) console.log(`Kagi'de artık yok: ${k}`);
  checkNames(nodes);
  // Adlar aynı sitenin öteki başlıklarına bakar: başka listenin adresleri buradaki adları değiştirmesin
  const mine = new Set([...curatedFeeds().map((f) => f.url), ...kiteUrls()]);
  const namer = new Namer(Object.fromEntries(Object.entries(checks).filter(([u]) => mine.has(u))));
  const dropped = new Map(), own = {}, urls = new Set();
  for (const [i, n] of Object.entries(nodes)) {
    if (!kite[n.kite] || hidden(i)) continue;
    const keep = select(kite[n.kite].feeds.map((u) => u.trim()), dropped);
    const names = namer.folder(keep), order = new Map(keep.map((u) => [u, casefold(names[u])]));
    keep.sort((a, b) => (order.get(a) < order.get(b) ? -1 : order.get(a) > order.get(b) ? 1 : 0));
    own[i] = keep.map((u) => ({ name: names[u], url: u }));
    keep.forEach((u) => urls.add(u));
  }
  let folders = 0;
  function tree(parent) {
    const out = [];
    for (const [i, n] of Object.entries(nodes)) {
      if (n.in !== parent || hidden(i)) continue;
      const sub = tree(i), feeds = own[i] ?? [];
      if (!sub.length && !feeds.length) { console.log(`  boş kaldı, yazılmadı: ${i}`); continue; }
      const node = { id: i, name: n.name };
      const lang = feeds.length && (n.lang ?? kite[n.kite].source_language);
      if (lang) node.lang = lang;
      node.count = feeds.length + sum(sub.map((c) => c.count));
      if (feeds.length) {
        node.file = `world/${i}.json`;
        dump(node.file, { feeds });
        folders++;
      }
      if (sub.length) node.categories = sub;
      out.push(node);
    }
    // Kök sıra (Ülkeler, Konular) elle verildiği gibi; altı İngilizce ada göre
    return parent ? out.sort((a, b) => (a.name.en < b.name.en ? -1 : 1)) : out;
  }
  dump("world.json", { categories: tree() });
  console.log(`Dünya: ${folders} klasör, ${urls.size} kaynak. Çıkarılan: ${tally(dropped)}`);
  return urls.size;
}

function guide() {
  const src = readSource(GUIDE), nodes = data("guide.json"), categories = [], dropped = new Map();
  const known = new Set(Object.values(nodes).map((n) => n.heading));
  for (const h in src) if (!known.has(h)) console.log(`YENİ KATEGORİ, data/guide.json'a ekle: ${h}`);
  for (const h of known) if (!src[h]) console.log(`RSS Rehberi'nde artık yok: ${h}`);
  checkNames(nodes);
  for (const [id, n] of Object.entries(nodes)) {
    if (hiddenFolders.has(id)) continue;
    const names = new Map((src[n.heading] ?? []).map((f) => [f.url, f.name]));
    const feeds = select(names.keys(), dropped).map((u) => ({ name: names.get(u), url: u }));
    if (!feeds.length) { console.log(`  boş kaldı, yazılmadı: ${id}`); continue; }
    const file = `guide/${id}.json`;
    dump(file, { feeds });
    categories.push({ id, name: n.name, lang: "tr", count: feeds.length, file });
  }
  dump("guide.json", { categories });
  const count = sum(categories.map((c) => c.count));
  console.log(`RSS Rehberi: ${categories.length} klasör, ${count} kaynak. Çıkarılan: ${tally(dropped)}`);
  return count;
}

if (!hasLocal) console.log("DİKKAT: blacklist.json yok, yerel olarak gizlenenler yeniden yayınlanır");
rmSync(OUT, { recursive: true, force: true });
const lists = [["curated", curated], ["world", world, KITE], ["guide", guide, GUIDE]].flatMap(([id, make, source]) => {
  if (source && !existsSync(source)) { console.log(`${id}: indirilmemiş, atlandı (npm run rss:fetch)`); return []; }
  return { ...info.get(id), count: make(), file: `${id}.json` };
});
dump("index.json", { lists });

const files = readdirSync(OUT, { recursive: true }).filter((f) => f.endsWith(".json"));
const biggest = files.map((f) => [statSync(join(OUT, f)).size, f]).sort((a, b) => b[0] - a[0])[0];
console.log(`v${VERSION}/: ${files.length} dosya, en büyüğü ${biggest[1]} (${Math.round(biggest[0] / 1024)} KB)`);
