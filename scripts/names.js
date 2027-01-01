/* Dünya listesindeki kaynak adları: önce data/names.json'daki elle yazılanlar, yoksa RSS başlığından ve adresten. */
import { curatedFeeds, data, urlsplit } from "./common.js";

const MAX = 42;
// \b ve \w yalnızca İngiliz harflerini tanır; W ve E her alfabede çalışır
const W = "[\\p{L}\\p{N}_]", E = `(?!${W})`, S = `(?<!${W})`;
const SPLIT = /\s+[-–—|»«›>•·/~]+\s+|\s*[|»«›•]\s*|\s*::+\s*|\s+[-–—]|[-–—]\s+|:\s+|\s+>\s*/u;
const JUNK = new RegExp(
  `toute l[’']actualité sur .*|latest news on .*|^latest (news )?from${E}|^news from${E}|^(the )?latest${E}|^rss[- ]?feeds?${E}( (for|of|von|de))?|${S}rss[- ]?feeds?$|${S}rss( 2\\.0)?$|^rss${E}|^infrankende${E}|${S}feed$|[ -](archives?|archiv|arhive|arhiva|arkiv|archivos|archivi|彙整)$` +
  `|^comments (on|for)${E}.*` +
  `|(news|info|actualités|infos)\\s*,\\s*(podcasts|videos|vidéos|reports|reportages).*|^powered by .*|^copyright .*|^©.*|^release notes from|^all (articles|posts|news|content)( (in|from|on))?${E}`,
  "giu");
const GENERIC = new Set(`home homepage startseite start news latest latestnews top topnews topstories headlines all main frontpage portada inicio actualité actualités accueil aktuelles aktuell
nachrichten alle rss feed feeds xml articles article posts blog comments nyheter nyheder uutiset noticias notícias noticia notizie haberler haber vesti vijesti novosti новости index default www
website officialsite официальныйсайт sitename untitled title channel posteddate newsfeed newsrss rssfeed latestarticles recent recentposts naslovnica новини почетна zprávy aktuality naujienos ziņas uudised api getrss rssd rss2 undefined null cibleprincipale service services en-us node category kategorie categoria categorie tag topic topics section rubrique rubrik search mrss wiadomości pagina principal hjem forside forsiden etusivu ultimasnoticias últimasnoticias`.split(/\s+/));
const TLD = /^(www\d?|feeds?|rss|news|m|blog|old|en|api|cdn|backend|partner-feeds|prod|content)\./;
// Başka sitelerin akışlarını barındıranlar: adresleri kaynağın adını vermez
const PLATFORM = /(^|\.)(feedburner\.com|feedblitz\.com|feedspot\.com|rss\.app|rssbridge\.\w+|fetchrss\.com|politepol\.com|morss\.it|publishing\.tamedia\.ch|wor\.jp|admin\.ch|youtube\.com|megaphone\.fm|libsyn\.com|simplecast\.com|transistor\.fm|buzzsprout\.com|podbean\.com|acast\.com|anchor\.fm|ivoox\.com|feedx\.net|rsshub\.\w+|openrss\.org)$/;

export const casefold = (s) => s.toLowerCase().replace(/ß/g, "ss").replace(/ς/g, "σ");
const norm = (s) => casefold(s.replace(/ı/g, "i").replace(/ß/g, "ss").normalize("NFKD")).replace(/[^\p{L}\p{N}]+/gu, "");
const len = (s) => [...s].length;
const words = (s) => s.split(/\s+/).filter(Boolean);
const count = (xs) => xs.reduce((m, x) => m.set(x, (m.get(x) ?? 0) + 1), new Map());
/** Puanı en yüksek ilk öğe; puanlar sırayla karşılaştırılır. */
const best = (xs, score) => xs.reduce((a, b) => {
  const x = score(a), y = score(b), i = x.findIndex((v, i) => v !== y[i]);
  return i >= 0 && y[i] > x[i] ? b : a;
});

const unquote = (s) => s.replace(/(%[0-9a-f]{2})+/gi, (m) => Buffer.from(m.replace(/%/g, ""), "hex").toString("utf8"));

function query(q) {
  const out = new Map();
  for (const p of q.split("&")) {
    const i = p.indexOf("=");
    if (i < 0 || i === p.length - 1) continue;
    const [k, v] = [p.slice(0, i), p.slice(i + 1)].map((x) => unquote(x.replace(/\+/g, " ")));
    out.set(k, [...(out.get(k) ?? []), v]);
  }
  return out;
}

function host(url) {
  let h = urlsplit(url).hostname;
  while (TLD.test(h) && h.split(".").length > 2) h = h.replace(TLD, "");
  return h;
}

function core(h) {
  const p = h.split(".");
  return norm(p.length > 2 && p.at(-1).length === 2 && p.at(-2).length <= 3 ? p.at(-3) : p.length > 1 ? p.at(-2) : p[0]);
}

function pretty(s) {
  s = unquote(s).replace(/[-_+\s]+/g, " ").trim();
  return s.slice(0, 1).toUpperCase() + s.slice(1);
}

function segments(title) {
  const out = [];
  for (let p of title.replace(/https?:\/\/(www\.)?([^/\s]+)\S*/g, "$2").split(SPLIT)) {
    p = p.replace(JUNK, "").replace(/^[ \t.,:;\-–—|»«>"“”„]+|[ \t.,:;\-–—|»«>"“”„]+$/g, "");
    if (p && !out.includes(p)) out.push(p);
  }
  return out;
}

function shorten(s, n = MAX) {
  const c = [...s];
  if (c.length <= n) return s;
  const cut = c.slice(0, n + 1);
  const at = cut.lastIndexOf(" ");
  return (at >= Math.floor(n / 2) ? cut.slice(0, at) : c.slice(0, n)).join("").replace(/[ ,;:\-–—&(/]+$/, "") + "…";
}

function generic(s) {
  const n = norm(s);
  return !n || GENERIC.has(n) || /^\p{Nd}+$/u.test(n);
}

const EXT = new RegExp(`\\.(xml|rss|rdf|atom|php|html?|aspx?|cms|json|feed)${E}`, "giu");

function pathWords(url) {
  const p = urlsplit(url);
  const parts = [...p.path.split("/").filter(Boolean), ...[...query(p.query).values()].flat().flatMap((v) => (v.includes("://") ? [] : v.split("/")))];
  const out = [];
  for (let x of parts) {
    x = unquote(x).replace(EXT, "").replace(/(^|[-_.])(rss|feeds?|xml|atom)([-_.]|$)/gi, " ");
    if (/^([0-9a-fA-F-]{12,}|a?[0-9]+)$/.test(x.trim())) continue;
    x = pretty(x);
    if (x && !generic(x) && !/^([^\p{L}\p{N}_]|\p{Nd})+$|^[0-9a-f-]{12,}$|^.$/u.test(x) && len(x) < 40) out.push(x);
  }
  return out;
}

export class Namer {
  constructor(checks) {
    this.checks = checks;
    const d = data("names.json");
    // Seçme listede aynı adres varsa oradaki adı kullan
    this.urls = { ...Object.fromEntries(curatedFeeds().map((f) => [f.url, f.name])), ...d.urls };
    this.hosts = d.hosts;
    this.perHost = count(Object.keys(checks).map((u) => this.group(host(u))));
    this.common = {};
    const titles = Map.groupBy(Object.entries(checks).filter(([, c]) => c.title), ([u]) => host(u));
    for (const [h, rows] of titles) {
      if (rows.length < 2) continue;
      const ts = rows.map(([, c]) => segments(c.title));
      // "Derry Journal Health", "Derry Journal Crime": ortak baş da sitenin adıdır
      const first = ts.filter((t) => t.length).map((t) => words(t[0]));
      if (first.length >= 3) {
        const pre = [];
        while (first.every((f) => f.length > pre.length && f[pre.length] === first[0][pre.length])) pre.push(first[0][pre.length]);
        if (pre.length && !generic(pre.join("")) && len(pre.join("")) > 2 && first.some((f) => f.length > pre.length)) {
          this.common[h] = pre.join(" ");
          continue;
        }
      }
      // Aynı sitenin başlıklarında en çok geçen parça sitenin adıdır
      const n = [...count(ts.flat())].reverse(); // eşitlikte sonra gelen
      if (!n.length) continue;
      const [s, k] = best(n, ([s, k]) => [k, len(s)]);
      if (k >= Math.max(2, ts.length * 0.5) && !generic(s)) this.common[h] = s;
    }
  }

  /** names.json'da adı yazılı en yakın alan adı, yoksa sitenin kendisi. */
  group(h) {
    for (let x = h; x; x = x.includes(".") ? x.slice(x.indexOf(".") + 1) : "") if (Object.hasOwn(this.hosts, x)) return x;
    return h;
  }

  brand(h, segs) {
    const known = this.hosts[this.group(h)];
    if (known !== undefined) return known;
    const c = core(h);
    const fits = segs.filter((s) => {
      const n = norm(s);
      return len(n) > 2 && (c.includes(n) || (len(c) > 2 && n.includes(c) && len(n) < 2 * len(c) + 6));
    });
    if (fits.length) return best(fits, (s) => [norm(s) === c, -Math.abs(len(norm(s)) - len(c))]);
    return this.common[h];
  }

  /** Bölüm adından site adını ve sloganı atar. */
  section(s, b, h) {
    const names = new Set([norm(b), core(h), norm(h), norm(this.common[h] ?? ""), casefold(words(b).map((w) => [...w][0]).join(""))]);
    names.delete("");
    if (names.has(norm(s))) return "";
    let w = words(s);
    for (let i = w.length - 1; i > 0; i--) if (names.has(norm(w.slice(0, i).join(" ")))) { w = w.slice(i); break; }
    for (let i = 1; i < w.length; i++) if (names.has(norm(w.slice(i).join(" ")))) { w = w.slice(0, i); break; }
    s = w.join(" ").replace(/^[ ,:;\-–]+|[ ,:;\-–]+$/g, "");
    if (len(s) > 28 && s.includes(",")) s = s.split(",")[0];
    if (len(s) > 5 && /\p{Lu}/u.test(s) && !/[\p{Ll}\p{Lt}]/u.test(s)) s = s.slice(0, 1) + s.slice(1).toLowerCase();
    return generic(s) ? "" : s;
  }

  /** -> [site adı, bölüm] */
  parts(url) {
    const c = this.checks[url] ?? {}, title = c.title ?? "";
    const p = urlsplit(url), q = query(p.query), h = host(url), path = p.path.split("/").filter(Boolean);
    if (p.hostname === "news.google.com") {
      const clean = (s, re) => (" " + s.replace(re, " ")).replace(/\s-\S+/g, "").trim();
      const text = q.get("q")?.[0] ?? "";
      const sites = [...text.matchAll(/site:\s*(?:https?:\/\/)?(?:www\.)?([^\s/()]+)/g)].map((m) => m[1]);
      if (sites.length)
        return [(new Set(sites).size === 1 && c.source) || sites[0], clean(text, /\(?-?site:\S+\)?|when:\S+|\bOR\b|\bAND\b|after:\S+|inurl:|allinurl:|intitle:|["()+]/g)];
      return ["Google News", clean(text, /when:\S+|\bOR\b|\bAND\b|after:\S+|intitle:|["()+]/g).replace(/\s+/g, " ") || segments(title)[0] || ""];
    }
    if (p.hostname.endsWith("reddit.com"))
      return [path[0] === "r" && path[1] ? "r/" + path[1].replace(/\.rss$/, "") : "Reddit", q.get("q")?.[0] ?? ""];
    if (p.hostname.includes("nitter") && path.length) return ["@" + path[0], ""];
    if (p.hostname === "github.com" && path.length > 1) return ["GitHub", path[1]];
    if (h === "steamcommunity.com") return ["Steam", segments(title.replaceAll("RSS Feed", ""))[0] ?? ""];
    const segs = segments(title), good = segs.find((s) => !generic(s));
    if (PLATFORM.test(p.hostname)) return good ? [good, ""] : [h, pathWords(url).at(-1) ?? ""];
    const b = this.brand(h, segs);
    // Sitenin tek kaynağı: bölüm adı gereksiz, gerisi slogandır
    if ((this.perHost.get(this.group(h)) ?? 0) < 2) return [b || good || h, ""];
    if (b) return [b, segs.map((s) => this.section(s, b, h)).find(Boolean) ?? ""];
    return [h, good ?? ""];
  }

  /** Bir klasördeki adreslerin adları; aynı ad iki kez kullanılmaz. */
  folder(urls) {
    const names = {}, todo = new Map();
    for (const u of urls) {
      if (Object.hasOwn(this.urls, u)) { names[u] = this.urls[u]; continue; }
      let [b, s] = this.parts(u);
      if (!this.checks[u]?.title && !s && (this.perHost.get(this.group(host(u))) ?? 0) > 1)
        s = pathWords(u).reverse().map((w) => this.section(w, b, host(u))).find(Boolean) ?? "";
      todo.set(u, [b, norm(s) === norm(b) ? "" : s]);
    }
    for (const [u, [b, s]] of todo) names[u] = shorten(s ? `${shorten(b, 28)} – ${s}` : b);
    // Aynı klasörde aynı ad: adresin en çok ayırt eden parçasını ekle
    for (let round = 0; round < 2; round++) {
      for (const us of [...Map.groupBy(todo.keys(), (u) => casefold(names[u])).values()]) {
        if (us.length < 2) continue;
        const parts = us.map((u) => [...pathWords(u).reverse(), ...host(u).split(".").slice(0, -2).filter((x) => x !== "co").map(pretty)]);
        let most = 1, hints;
        for (let i = 0; i < 6; i++) {
          const w = parts.map((p) => p[i] ?? ""), n = new Set(w).size;
          if (n > most) { most = n; hints = w; }
        }
        if (!hints) continue;
        us.forEach((u, i) => {
          const [b, s] = todo.get(u), w = hints[i] ? this.section(hints[i], b, host(u)) : "";
          if (!w || norm(w) === norm(s)) return;
          const both = s ? `${shorten(b, 28)} – ${s}, ${w}` : "";
          names[u] = both && len(both) <= MAX + 8 ? both : shorten(`${shorten(b, 28)} – ${w}`);
        });
      }
    }
    const used = new Map();
    for (const u of urls) {
      const k = casefold(names[u]), n = (used.get(k) ?? 0) + 1;
      used.set(k, n);
      if (n > 1) names[u] += ` (${n})`;
    }
    return names;
  }
}
