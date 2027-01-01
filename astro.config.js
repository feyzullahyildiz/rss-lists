import { defineConfig } from "astro/config";

// Her klasör kendi HTML sayfası. Stil ve betik sayfaların içinde, bağlantılar göreli:
// dist/ herhangi bir sunucuda, herhangi bir klasörden ayarsız sunulur.
export default defineConfig({
  srcDir: "./web",
  publicDir: "./web/public",
  trailingSlash: "ignore",
  devToolbar: { enabled: false },
  build: { inlineStylesheets: "always" },
  vite: { build: { assetsInlineLimit: 1e7 } },
});
