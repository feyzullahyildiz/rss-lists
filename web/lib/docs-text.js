/* "JSON adresleri" sayfasının yazıları. Öteki dillerde İngilizcesi görünür. */
const TR = {
  title: "JSON adresleri",
  intro: "Bütün listeler düz JSON dosyalarıdır. Anahtar ya da kayıt gerekmez, tarayıcıdan da okunabilir (CORS açık).",
  copy: "Kopyala", copied: "Kopyalandı", sources: "kaynak",
  start: "Başlangıç dosyası",
  startText: "Uygulamanın bilmesi gereken tek adres budur. Öteki dosyaların yolu <code>file</code> alanlarında yazar ve <code>v1/</code> klasörüne göredir. Yeni liste eklenince burada görünür.",
  lists: "Listeler",
  all: "Bütün dosyalar",
  allText: "Kaynaklar bu dosyaların <code>feeds</code> alanındadır. Her klasör ayrı dosyada durur, yalnızca açılan indirilir.",
  search: "Klasör ara: Türkiye, spor, bilim…", none: "Eşleşen dosya yok.",
  code: "Örnek", codeNote: "üç listenin adı ve dosyası", 
  shape: "Yapı",
  shapes: ["Dizin", "Liste", "Kaynaklar"],
  fields: [
    ["version", "Yapının sürümü. Eskisini bozacak değişiklik <code>v2/</code> klasörüne çıkar, <code>v1/</code> yerinde kalır."],
    ["id", "Kalıcı kimlik, liste içinde tektir."],
    ["name", "Ad; tr, en, es, ar, de, fr, it, pt, ru dillerinin hepsinde doludur."],
    ["about", "Listenin bir cümlelik tanıtımı, aynı 9 dilde. Yalnızca dizinde."],
    ["count", "Alt klasörler dahil kaynak sayısı."],
    ["lang", "Kaynakların dili. Bilinmiyorsa yoktur."],
    ["file", "Klasörün içeriğinin durduğu dosya. Yoksa içerik klasörün kendisindedir."],
    ["categories", "Alt klasörler. Bir klasörde hem bu hem kaynak olabilir."],
    ["feeds", "Kaynaklar: <code>name</code> ve RSS adresi <code>url</code>."],
    ["source, sourceUrl, license", "Listeyi derleyen ve lisansı. Kendi listemizde yoktur."],
  ],
  tips: "Bilmekte fayda var",
  tipList: [
    "Tanımadığın alanları yok say: yeni alan eklenmesi sürümü değiştirmez.",
    "Seçme kaynaklar ve Türkçe RSS Rehberi’nin sırası bilinçlidir. Dünya’nın klasörlerini gösterdiğin dildeki ada göre sırala; en üstteki Ülkeler ve Konular hariç.",
    "GitHub dosyaları 10 dakika önbellekte tutar; değişiklik o kadar gecikebilir.",
    "Açılmayan, isteği reddeden, RSS olmayan ya da uzun süredir güncellenmeyen kaynaklar çıkarılır. Denetim ara sıra yapılır, yine de bozuk kaynağa hazırlıklı ol.",
  ],
  credits: "Listelerin kaynağı",
  creditsText: "Haberlerin kendisi burada yoktur, hakları yayıncılarındır. Listeyi derleyenler bu siteyi hazırlamadı ve onaylamadı.",
  own: "Elle seçildi",
};
const EN = {
  title: "JSON endpoints",
  intro: "Every list is a plain JSON file. No key or sign-up needed, and browsers can read them too (CORS is open).",
  copy: "Copy", copied: "Copied", sources: "sources",
  start: "Start here",
  startText: "This is the only address your app needs to know. The paths of the other files are in the <code>file</code> fields, relative to the <code>v1/</code> folder. New lists appear here.",
  lists: "Lists",
  all: "All files",
  allText: "The sources are in the <code>feeds</code> field of these files. Each folder has its own file, so you only download what is opened.",
  search: "Search folders: Turkey, sports, science…", none: "No matching file.",
  code: "Example", codeNote: "name and file of each list",
  shape: "Structure",
  shapes: ["Index", "List", "Sources"],
  fields: [
    ["version", "Version of the structure. A breaking change goes to <code>v2/</code>; <code>v1/</code> stays."],
    ["id", "Permanent id, unique within a list."],
    ["name", "Name, always present in tr, en, es, ar, de, fr, it, pt and ru."],
    ["about", "One sentence about the list, in the same 9 languages. Index only."],
    ["count", "Number of sources, including subfolders."],
    ["lang", "Language of the sources. Missing if unknown."],
    ["file", "File that holds the folder’s content. If missing, the content is in the folder itself."],
    ["categories", "Subfolders. A folder can have both these and sources."],
    ["feeds", "Sources: <code>name</code> and the RSS address, <code>url</code>."],
    ["source, sourceUrl, license", "Who compiled the list, and its license. Not present on our own list."],
  ],
  tips: "Good to know",
  tipList: [
    "Ignore fields you don’t know: adding a field does not change the version.",
    "The order of Selected sources and the Turkish RSS Guide is intentional. Sort the folders of World by their name in the language you show, except Countries and Topics at the top.",
    "GitHub caches the files for 10 minutes, so a change can take that long to arrive.",
    "Sources that don’t open, refuse requests, aren’t RSS or haven’t been updated for a long time are removed. This is checked only now and then, so be ready for a broken source.",
  ],
  credits: "Where the lists come from",
  creditsText: "The news itself is not here and belongs to its publishers. The people who compiled the lists did not make or endorse this site.",
  own: "Hand-picked",
};

/** Bütün yazılar { tr, en } çifti olarak, aynı yapıda. */
const pair = (tr, en) =>
  typeof tr === "string" ? { tr, en }
  : Array.isArray(tr) ? tr.map((x, i) => pair(x, en[i]))
  : Object.fromEntries(Object.keys(tr).map((k) => [k, pair(tr[k], en[k])]));
export const DOCS = pair(TR, EN);
