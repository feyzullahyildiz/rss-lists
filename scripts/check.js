#!/usr/bin/env node
/* Adresleri dener, sonucu data/checks.json dosyasına ekler ya da günceller; başka hiçbir dosyaya dokunmaz.
build.js bu dosyayı kara liste olarak okur. Her fetch'ten sonra çalıştırmak gerekmez.

  npm run rss:check                  hiç denenmemiş ve yalnızca bir kez açılmamış adresler
  npm run rss:check -- --blocked     ayrıca reddedenler
  npm run rss:check -- --older 30    ayrıca en az 30 gündür denenmemiş olanlar

Siteleri yormamak için aynı siteye sırayla ve aralıklı gidilir, üst üste engelleyen siteye devam edilmez. */
import http from "node:http";
import https from "node:https";
import net from "node:net";
import { setTimeout as sleep } from "node:timers/promises";
import { parseArgs } from "node:util";
import { createGunzip, constants } from "node:zlib";
import { decodeHTML } from "entities";
import { allUrls, loadChecks, saveChecks, SECRET, urlsplit } from "./common.js";

const UA = "Mozilla/5.0 (compatible; rss-reader/1.0)"; // uygulamanınkiyle aynı
const LIMIT = 5_000_000; // uygulama bundan büyüğünü açmıyor
const TIMEOUT = 30_000;
const WORKERS = 32;
// 401, 402, 418 ve 451: haber siteleri bunları da botları ya da ülkeyi reddetmek için kullanıyor
const BLOCK_CODES = new Set([401, 402, 403, 406, 418, 429, 451]);
// 200 ile gelen "robot musun" sayfaları
const CHALLENGE = /just a moment|bot verification|browser check|client challenge|not a bot|security challenge|attention required|access denied|are you (a )?(human|robot)|verify(ing)? you|ddos-guard/i;
const GIVE_UP = 3; // bir site üst üste bu kadar engellerse kalanı denenmez
const DELAY = { "google.com": 3.5, "theguardian.com": 15, "newscientist.com": 15, "euronews.com": 15 };
const DEFAULT_DELAY = 5;

net.setDefaultAutoSelectFamilyAttemptTimeout(3000); // 250 ms yavaş sitelere yetmiyor
// Node'un önce önerdiği yeni eğriyi bazı siteler robot sayıp reddediyor; tarayıcı ve TV'lerin yaygın kullandıkları yetiyor
const CURVES = "X25519:P-256:P-384";
const today = () => new Date().toLocaleDateString("sv"); // yerel gün, YYYY-AA-GG

function site(url) {
  const h = urlsplit(url).hostname.split(".");
  return h.slice(h.length > 2 && h.at(-1).length === 2 && h.at(-2).length <= 3 ? -3 : -2).join(".");
}

// --- Uygulamadaki FeedParser ile aynı kurallar: burada okunan akış TV'de de okunur ---
function cut(s, name, at = 0) {
  for (;;) {
    at = s.indexOf("<" + name, at);
    if (at < 0) return;
    at += name.length + 1;
    if (at >= s.length) return;
    if (s[at] !== ">" && !/\s/.test(s[at])) continue;
    const o = s.indexOf(">", at);
    if (o < 0) return;
    if (s[o - 1] === "/") continue;
    const e = s.indexOf(`</${name}>`, o);
    if (e < 0) return;
    return [s.slice(o + 1, e), e + name.length + 3];
  }
}

function tag(s, ...names) {
  for (const n of names) { const c = cut(s, n); if (c) return c[0]; }
}

const raw = (s) => (s.includes("<![CDATA[") ? s.split("<![CDATA[")[1].split("]]>")[0] : decodeHTML(s));
const text = (s) => decodeHTML(raw(s).replace(/<[^>]*>/g, " ")).replace(/\s+/g, " ").trim();

const MONTHS = "jan feb mar apr may jun jul aug sep oct nov dec".split(" ");
/** Haberin kendi saat dilimindeki günü, YYYY-AA-GG. */
function date(s) {
  let m, y, mo, d;
  if ((m = /^\s*(\d{4})-?(\d\d)-?(\d\d)(?!\d)/.exec(s))) [, y, mo, d] = m;
  else if ((m = /(\d{1,2})[\s-]+([a-z]{3})[a-z]*[\s.,-]+(\d{4}|\d\d)\b/i.exec(s)) && MONTHS.includes(m[2].toLowerCase())) [, d, mo, y] = m;
  else if ((m = /([a-z]{3})[a-z]*\.?\s+(\d{1,2}),?\s+(\d{4})/i.exec(s)) && MONTHS.includes(m[1].toLowerCase())) [, mo, d, y] = m;
  else if ((m = /(20\d\d)[-/.](\d\d?)[-/.](\d\d?)/.exec(s))) [, y, mo, d] = m;
  else if ((m = /\b(\d\d)[-/.](\d\d)[-/.](20\d\d)/.exec(s))) [, d, mo, y] = m;
  else return;
  if (isNaN(mo)) mo = MONTHS.indexOf(mo.toLowerCase()) + 1;
  if (y.length === 2) y = (y > 68 ? "19" : "20") + y;
  const t = new Date(Date.UTC(y, mo - 1, d));
  return y > 1990 && t.getUTCMonth() === mo - 1 && t.getUTCDate() === +d ? t.toISOString().slice(0, 10) : undefined;
}

export function parse(x) {
  const name = x.includes("<item") ? "item" : "entry";
  const limit = new Date(Date.now() + 864e5).toISOString().slice(0, 10);
  const sources = new Map();
  let n = 0, at = 0, last, c;
  while (n < 50 && (c = cut(x, name, at))) {
    const body = c[0];
    at = c[1];
    const t = tag(body, "title");
    if (!t || !text(t)) continue;
    if (!tag(body, "link") && !/<link\s[^>]*href/i.test(body) && !tag(body, "guid")?.trim().startsWith("http")) continue;
    n++;
    const d = date(text(tag(body, "pubDate", "published", "updated", "dc:date") ?? ""));
    if (d && d <= limit && !(last >= d)) last = d;
    const src = tag(body, "source");
    if (src && !src.includes("<")) sources.set(text(src), (sources.get(text(src)) ?? 0) + 1);
  }
  const first = x.search(new RegExp(`<${name}[>\\s]`));
  const title = tag(first < 0 ? x : x.slice(0, first), "title");
  return { n, last, title: title ? text(title) : "", source: [...sources].sort((a, b) => b[1] - a[1])[0]?.[0] };
}

/** Uygulama gibi yalın bir istek; yönlendirmeleri çerezleriyle izler. -> { url, code, headers, body } */
async function get(url) {
  const signal = AbortSignal.timeout(TIMEOUT), cookies = new Map();
  for (let hop = 0; hop < 10; hop++) {
    const u = new URL(url), jar = cookies.get(u.hostname);
    const headers = { "Accept-Encoding": "gzip", Host: u.host, "User-Agent": UA, ...(jar && { Cookie: [...jar].map((c) => c.join("=")).join("; ") }) };
    const res = await new Promise((ok, fail) => {
      (u.protocol === "https:" ? https : http)
        .get(u, { headers, signal, agent: false, ecdhCurve: CURVES, maxHeaderSize: 65536, insecureHTTPParser: true }, ok).on("error", fail);
    });
    for (const c of res.headers["set-cookie"] ?? []) {
      const [, k, v] = /^([^=;]*)=([^;]*)/.exec(c) ?? [];
      if (k) cookies.set(u.hostname, (jar ?? cookies.get(u.hostname) ?? new Map()).set(k.trim(), v.trim()));
    }
    const code = res.statusCode;
    if ([301, 302, 303, 307, 308].includes(code) && res.headers.location) {
      res.destroy();
      // Node başlıkları latin-1 okur, bazı siteler adresi UTF-8 yazar
      url = new URL(Buffer.from(res.headers.location, "latin1").toString(), u).href;
      if (!/^https?:/.test(url)) throw new Error("redirect");
      continue;
    }
    if (code !== 200) { res.destroy(); return { url, code, headers: res.headers }; }
    return { url, code, headers: res.headers, body: await readBody(res) };
  }
  throw new Error("redirect loop");
}

/** Çok büyükse null. */
async function readBody(res) {
  let stream = res;
  if (/gzip/i.test(res.headers["content-encoding"] ?? "")) {
    stream = createGunzip({ finishFlush: constants.Z_SYNC_FLUSH }); // yarım kesilen de okunsun
    res.on("error", (e) => stream.destroy(e)).pipe(stream);
  }
  const chunks = [];
  let size = 0;
  for await (const c of stream) {
    chunks.push(c);
    if ((size += c.length) > LIMIT) { res.destroy(); return null; }
  }
  return Buffer.concat(chunks);
}

function decode(body, type = "") {
  const label = /(?:encoding|charset)=["']?([\w-]+)/i.exec(body.subarray(0, 1000).toString("latin1") + " " + type)?.[1];
  try { return new TextDecoder(label ?? "utf-8").decode(body); } catch { return new TextDecoder().decode(body); }
}

/** -> [sonuç, kaç saniye beklenmeli] */
export async function test(url) {
  let r;
  try { r = await get(url.trim()); } catch (e) {
    const code = e.code ?? e.cause?.code ?? e.message;
    return [{ s: "error", why: /ABORT|TIMEDOUT/.test(code) || e.name === "TimeoutError" || e.name === "AbortError" ? "timeout" : /ENOTFOUND|EAI_AGAIN/.test(code) ? "dns" : String(code).slice(0, 60) }];
  }
  if (r.code !== 200) return [{ s: BLOCK_CODES.has(r.code) ? "blocked" : "http", code: r.code }, parseInt(r.headers["retry-after"]) || undefined];
  if (!r.body) return [{ s: "big" }];
  const x = decode(r.body, r.headers["content-type"]), { n, title, last, source } = parse(x);
  if (!n && !/<(rss|feed|rdf:RDF)[\s>]/.test(x.slice(0, 3000))) return [CHALLENGE.test(title) ? { s: "blocked", code: 403 } : { s: "notfeed" }];
  const out = n ? { s: "ok", n } : { s: "empty" };
  if (title) out.title = [...title].slice(0, 200).join("");
  if (last) out.last = last;
  if (source) out.source = source;
  if (r.url.replace(/\/+$/, "") !== new URL(url.trim()).href.replace(/\/+$/, "") && !SECRET.test(r.url)) out.final = r.url;
  return [out];
}

function record(checks, url, res) {
  const old = checks[url] ?? {};
  res = { ...res, at: today() };
  if (res.s !== "ok" && res.s !== "blocked") res.fails = (old.fails ?? 0) + 1;
  // Bir kez öğrenilen ad kaybolmasın
  if (res.s !== "ok") for (const k of ["title", "source", "last"]) if (old[k] && !res[k]) res[k] = old[k];
  checks[url] = res;
}

async function main() {
  const { values: opt } = parseArgs({ options: { blocked: { type: "boolean" }, older: { type: "string" } } });
  const checks = loadChecks();
  const due = (u) => {
    const c = checks[u];
    return !c || c.fails === 1 || (opt.blocked && c.s === "blocked") || (opt.older && (Date.parse(today()) - Date.parse(c.at)) / 864e5 >= +opt.older);
  };
  const urls = allUrls().filter(due);
  const delay = (s) => DELAY[s] ?? DEFAULT_DELAY;
  // Uzun sürecek siteler önce başlasın
  const jobs = [...Map.groupBy(urls, site)].sort(([a, x], [b, y]) => y.length * delay(b) - x.length * delay(a));
  console.log(`${urls.length} adres, ${jobs.length} site`);
  process.on("SIGINT", () => { saveChecks(checks); console.log("Yarıda kesildi, denenenler kaydedildi."); process.exit(130); });

  let done = 0;
  async function work() {
    for (let job; (job = jobs.shift()); ) {
      const [s, list] = job;
      let row = 0, code;
      for (const [i, u] of list.entries()) {
        let res, wait;
        if (row >= GIVE_UP) res = { s: "blocked", code, skipped: true };
        else {
          if (i) await sleep(delay(s) * 1000 * (0.8 + Math.random() / 2));
          [res, wait] = await test(u);
          if (res.code === 429) { await sleep(Math.min(wait ?? 60, 180) * 1000); [res] = await test(u); }
          if (res.s === "blocked") { row++; code = res.code; } else row = 0;
        }
        record(checks, u, res);
        if (++done % 100 === 0) { saveChecks(checks); console.log(`${done}/${urls.length}`); }
      }
    }
  }
  await Promise.all(Array.from({ length: WORKERS }, work));
  if (urls.length) saveChecks(checks);
  console.log(Object.entries(Object.groupBy(Object.values(checks), (c) => c.s)).map(([k, v]) => `${k} ${v.length}`).join(", "));
}

if (import.meta.main) await main();
