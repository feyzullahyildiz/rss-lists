# rss-lists

RSS okuyucular için hazır haber kaynağı listeleri. Hepsi aynı JSON yapısında; sunucu yok, dosyalar GitHub Pages'tan okunur.

- Listelere göz at: <https://feyzullahyildiz.github.io/rss-lists/>
- Bütün JSON adresleri: <https://feyzullahyildiz.github.io/rss-lists/json/>
- Uygulamalar için başlangıç dosyası: <https://feyzullahyildiz.github.io/rss-lists/v1/index.json>

## Listeler

| Liste | Düzen | Kaynağı |
| --- | --- | --- |
| Seçme kaynaklar (`curated`) | dil → konu → kaynak | Elle seçildi |
| Dünya (`world`) | Ülkeler ve Konular → klasör → kaynak | [Kagi News, kite-public](https://github.com/kagisearch/kite-public) içindeki `kite_feeds.json`, MIT lisanslı: [LICENSES/kite-public-MIT.txt](LICENSES/kite-public-MIT.txt) |
| Türkçe RSS Rehberi (`guide`) | konu → kaynak | [Baki Nazik, RSS Rehberi](https://github.com/bakinazik/rss), MIT lisanslı: [LICENSES/rss-rehberi-MIT.txt](LICENSES/rss-rehberi-MIT.txt) |

Dünya listesi Kagi'nin dosyasından türetildi: klasörler gruplandı, adlar 9 dile tamamlandı, kaynaklara ad verildi, çalışmayan adresler çıkarıldı. Kagi bu listeyi hazırlamadı ve onaylamadı.

Türkçe RSS Rehberi'nde kaynak adları, kategoriler ve sıra Baki Nazik'in listesindeki gibidir; kategori adları 9 dile çevrildi, çalışmayan adresler çıkarıldı.

Haberlerin kendisi bu repoda yoktur, hakları yayıncılarındır.

## Yapı

Her dosyanın başında `"version": 1` vardır. Dosya yolları (`file`) `v1/` klasörüne göredir.

`v1/index.json` listeleri sayar. Yeni liste buraya eklenir, uygulamayı güncellemek gerekmez:

```json
{"version":1,"lists":[
  {"id":"world","name":{"tr":"Dünya","en":"World"},"about":{"tr":"…","en":"…"},"source":"Kagi News (kite-public)","sourceUrl":"https://github.com/kagisearch/kite-public","license":"MIT","count":1234,"file":"world.json"}
]}
```

`about` listeyi bir cümleyle tanıtır (`name` gibi 9 dilde). `source`, `sourceUrl` ve `license` yalnızca listenin başka bir kaynağı varsa bulunur.

Listenin dosyasında iç içe klasörler (`categories`) vardır:

```json
{"version":1,"categories":[
  {"id":"germany","name":{"tr":"Almanya","en":"Germany"},"lang":"de","count":321,"file":"world/germany.json","categories":[
    {"id":"germany-bavaria","name":{"tr":"Bavyera","en":"Bavaria"},"lang":"de","count":45,"file":"world/germany-bavaria.json"}
  ]}
]}
```

| Alan | Anlamı |
| --- | --- |
| `id` | Kalıcı kimlik, liste içinde tektir |
| `name` | tr, en, es, ar, de, fr, it, pt, ru adları; dokuzu da doludur |
| `lang` | Kaynakların dili (isteğe bağlı). Seçme listede `name[lang]` dilin kendi dilindeki adını verir |
| `count` | Alt klasörler dahil kaynak sayısı |
| `categories` | Alt klasörler (isteğe bağlı) |
| `feeds` | Klasörün kendi kaynakları (isteğe bağlı) |
| `file` | Klasörün içeriği ayrı dosyada: dosyadaki `categories` ve `feeds` bu klasöre aittir |

Bir klasörün hem kendi kaynakları hem alt klasörleri olabilir (Almanya gibi) ya da yalnızca alt klasörleri (ABD gibi).

Kaynak:

```json
{"name":"Bloomberg HT","url":"https://www.bloomberght.com/rss"}
```

Okuyan, tanımadığı alanları yok saymalı. Yeni alan eklemek sürümü değiştirmez; eski okuyucuyu bozacak bir değişiklik `v2/` klasöründe yayınlanır, `v1/` yerinde kalır.

Sıra: seçme listenin ve RSS Rehberi'nin sırası korunmalıdır. Dünya listesindeki klasörler İngilizce ada göre dizilidir, başka dilde gösterirken ada göre yeniden sıralamak gerekir (en üstteki Ülkeler ve Konular hariç).

## Listeleri üretmek

Node.js 22.23+ gerekir. Önce bir kez `npm install`.

```sh
npm run rss:fetch   # Kagi'nin ve RSS Rehberi'nin listelerini indirir
npm run rss:check   # yeni adresleri dener, kara listeyi günceller (yavaş, isteğe bağlı)
npm run rss:build   # v1/ klasörünü üretir
npm run build       # v1/ içeriğini gösteren siteyi üretir: dist/
```

Betikler birbirini çağırmaz ve beklemez, yalnızca dosyalar üzerinden konuşur:

| Betik | Okur | Yazar |
| --- | --- | --- |
| `rss:fetch` | internet | `data/sources/` |
| `rss:check` | `data/sources/`, `data/curated.json` | `data/checks.json` |
| `rss:build` | `data/`, varsa `blacklist.json` | `v1/` |
| `build` | `v1/` | `dist/` |

`data/checks.json` kara liste gibi çalışır. `rss:check` buraya yalnızca ekler ya da var olan kaydı günceller. `rss:build` bir adresi ancak buradaki kaydı kötüyse çıkarır; **hiç denenmemiş adres yayınlanır**. Bu yüzden her `rss:fetch` sonrası `rss:check` gerekmez. Dosyada çalışan adresler de durur: yeniden denenmesinler diye ve Dünya listesindeki adlar akışların başlığından geldiği için.

Kötü kayıt: isteği reddeden (HTTP 401, 402, 403, 406, 418, 429, 451 ya da robot denetimi), iki ayrı denemede açılmayan, RSS olmayan, boş ya da çok büyük gelen ve denendiği gün son haberi 180 günden eski olan adres. Reddeden siteler yeniden denenip açılırsa listeye döner. Seçme listede hiçbir kaynak kendiliğinden silinmez, `rss:build` yalnızca uyarır.

`rss:check` seçenekleri: `npm run rss:check -- --older 30` en az 30 gündür denenmemişleri, `-- --blocked` reddeden siteleri de yeniden dener. Aynı siteye aralıklı gider, üst üste üç kez reddeden siteyi bırakır.

Elle düzenlenen dosyalar; hiçbir betik bunlara yazmaz:

| Dosya | İçeriği |
| --- | --- |
| `data/lists.json` | Listelerin adları ve künyeleri |
| `data/curated.json` | Seçme kaynaklar |
| `data/world.json` | Dünya klasörlerinin adları ve grupları |
| `data/guide.json` | RSS Rehberi kategorilerinin kimlikleri ve adları |
| `data/names.json` | Dünya listesinde başlıktan iyi çıkmayan site ve kaynak adları |
| `data/skip.json` | Bütünüyle dışarıda bırakılan siteler ve gerekçesi |

Yayınlanmasını istemediğin site ve klasörler kökteki `blacklist.json` dosyasına yazılır. Bu dosya git'e girmez; yoksa `rss:build` uyarır ve her şeyi yayınlar:

```json
{ "sites": ["example.com"], "folders": ["klasor-kimligi"] }
```

İndirilen listede yeni bir klasör ya da kategori varsa `rss:build` söyler; `data/world.json` ya da `data/guide.json` dosyasına eklenene kadar yayınlanmaz. Kagi'nin dosyasından, adresinde API anahtarı olan birkaç kaynak indirilirken çıkarılır.

## Sayfa

`web/` Android uygulamasındaki hazır kaynaklar penceresine benzeyen bir önizleme ile JSON adreslerini anlatan sayfadır (Astro). `npm run dev` geliştirirken açar. `npm run build` `dist/` klasörüne düz HTML üretir: her klasörün kendi adresi vardır (`/world/countries/turkey/` gibi), JSON dosyaları `/v1/` altındadır. Bağlantılar göreli olduğu için herhangi bir sunucuda, herhangi bir klasörden ayarsız sunulur:

```sh
docker run --rm -p 8080:80 -v "$PWD/dist:/usr/share/nginx/html:ro" nginx
```

Seçimler yalnızca o tarayıcıda saklanır.

## Yayın

`main`'e her push'ta `.github/workflows/pages.yml` sayfayı ve `v1/` dosyalarını GitHub Pages'a koyar. `v1/` orada üretilmez, repodaki hali yayınlanır: listeyi değiştirince `npm run rss:build` çalıştırıp `v1/` ile birlikte commit atmak yeterli.
