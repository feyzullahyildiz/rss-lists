import { existsSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

export const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
export const DATA = join(ROOT, "data");
export const KITE = join(DATA, "sources/kite_feeds.json"); // fetch.js yazar
export const GUIDE = join(DATA, "sources/rss_rehberi.json"); // fetch.js yazar
const CHECKS = join(DATA, "checks.json"); // check.js yazar
export const LANGS = ["tr", "en", "es", "ar", "de", "fr", "it", "pt", "ru"];

export const read = (path) => JSON.parse(readFileSync(path, "utf8"));
export const data = (name) => read(join(DATA, name));
/** İndirilmemiş liste boş sayılır: betikler birbirini beklemez. */
export const readSource = (path) => (existsSync(path) ? read(path) : {});

/** Adreste API anahtarı: bu repoya girmez. */
export const SECRET = /[?&]\w*(api_?key|partner_?key|token|secret|password)=/i;

/** Yalnızca bu bilgisayarda duran, git'e girmeyen liste: { sites: [alan adı], folders: [klasör kimliği] } */
const LOCAL = join(ROOT, "blacklist.json");
export const hasLocal = existsSync(LOCAL);
const local = { sites: [], folders: [], ...readSource(LOCAL) };
export const hiddenFolders = new Set(local.folders);

const SKIP = [...Object.keys(data("skip.json")), ...local.sites];
/** Bütünüyle dışarıda bırakılan siteler: data/skip.json ve blacklist.json. */
export function skipped(url) {
  const h = urlsplit(url).hostname;
  return SKIP.some((s) => h === s || h.endsWith("." + s));
}

export const loadChecks = () => readSource(CHECKS);

/** Her adres bir satır: değişiklik git'te okunur kalsın. */
export function saveChecks(checks) {
  const row = (o) => "{" + Object.entries(o).map(([k, v]) => `${JSON.stringify(k)}: ${JSON.stringify(v)}`).join(", ") + "}";
  const rows = Object.keys(checks).sort().map((u) => `${JSON.stringify(u)}: ${row(checks[u])}`);
  writeFileSync(CHECKS + ".tmp", "{\n" + rows.join(",\n") + "\n}\n");
  renameSync(CHECKS + ".tmp", CHECKS);
}

export const curatedFeeds = () => data("curated.json").languages.flatMap((l) => l.topics.flatMap((t) => t.feeds));
export const kiteUrls = () => Object.values(readSource(KITE)).flatMap((v) => v.feeds.map((u) => u.trim()));
const guideUrls = () => Object.values(readSource(GUIDE)).flatMap((v) => v.map((f) => f.url));
export const allUrls = () =>
  [...new Set([...curatedFeeds().map((f) => f.url), ...kiteUrls(), ...guideUrls()])].filter((u) => !skipped(u));

/** Adresi olduğu gibi böler; URL sınıfının aksine hiçbir harfini değiştirmez. */
export function urlsplit(url) {
  const m = /^[a-z][\w+.-]*:\/\/([^/?#]*)([^?#]*)(?:\?([^#]*))?/i.exec(url) ?? [];
  return { hostname: (m[1] ?? "").replace(/^.*@/, "").replace(/:\d*$/, "").toLowerCase(), path: m[2] ?? "", query: m[3] ?? "" };
}
