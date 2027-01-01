#!/usr/bin/env node
/* Başkalarının MIT lisanslı kaynak listelerini data/sources/ klasörüne indirir. Başka hiçbir dosyaya dokunmaz.

  npm run rss:fetch            ikisini de
  npm run rss:fetch kagi       Kagi News
  npm run rss:fetch guide      Baki Nazik'in RSS Rehberi
*/
import { mkdirSync, writeFileSync } from "node:fs";
import { basename, dirname } from "node:path";
import { GUIDE, KITE, readSource, SECRET } from "./common.js";

const KAGI_URL = "https://raw.githubusercontent.com/kagisearch/kite-public/main/kite_feeds.json";
const GUIDE_URL = "https://raw.githubusercontent.com/bakinazik/rss/main/README.md";

async function get(url) {
  const r = await fetch(url, { signal: AbortSignal.timeout(60_000) });
  if (!r.ok) throw new Error(`${url}: HTTP ${r.status}`);
  return r.text();
}

function save(path, now, urls) {
  const old = urls(readSource(path)), cur = urls(now);
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, JSON.stringify(now, null, 2) + "\n");
  console.log(`${basename(path)}: ${Object.keys(now).length} klasör, ${cur.size} adres, ${cur.difference(old).size} yeni, ${old.difference(cur).size} kaldırılmış`);
}

const expect = (ok) => { if (!ok) throw new Error("dosya beklenen yapıda değil, eskisi yerinde bırakıldı"); };

async function kagi() {
  const now = JSON.parse(await get(KAGI_URL));
  for (const v of Object.values(now)) v.feeds = v.feeds.filter((u) => !SECRET.test(u));
  expect(Object.keys(now).length > 100 && Object.values(now).every((v) => v.feeds.length));
  save(KITE, now, (d) => new Set(Object.values(d).flatMap((v) => v.feeds)));
}

/** README'deki "# Kategori" başlıklarının altındaki "| ad | adres |" satırları. */
async function guide() {
  const now = {};
  let cat;
  for (const line of (await get(GUIDE_URL)).split(/\r?\n/)) {
    if (line.startsWith("#")) { cat = line.replace(/^[# ]+/, "").trim(); continue; }
    const m = /^\|\s*([^|]+?)\s*\|\s*(https?:\/\/[^|\s]+)\s*\|$/.exec(line.trim());
    if (m && !SECRET.test(m[2])) (now[cat] ??= []).push({ name: m[1], url: m[2] });
  }
  expect(Object.keys(now).length >= 5 && Object.values(now).flat().length > 300);
  save(GUIDE, now, (d) => new Set(Object.values(d).flat().map((f) => f.url)));
}

const jobs = { kagi, guide };
const names = process.argv.slice(2);
for (const name of names.length ? names : Object.keys(jobs)) {
  if (!jobs[name]) throw new Error(`Bilinmeyen liste: ${name} (${Object.keys(jobs).join(", ")})`);
  await jobs[name]();
}
