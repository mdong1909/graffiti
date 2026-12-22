import { defineConfig } from "void/config";

// Before first paint: the saved theme class if the server drew one, otherwise the system's, so a
// dark-mode visitor never sees a light flash. P2-A replaces it with the theme cookie remix-themes read.
const themeScript = `try {
  var root = document.documentElement;
  if (!root.classList.contains('light') && !root.classList.contains('dark')) {
    var theme = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    root.classList.add(theme);
    root.setAttribute('data-theme', theme);
  }
  root.setAttribute('data-mantine-color-scheme', root.classList.contains('dark') ? 'dark' : 'light');
} catch (e) {}`;

// Zod decides when a schema is created whether to compile it with `new Function`, which the CSP blocks. Most schemas are
// created while modules load, so the setting has to be there before any of them.
const zodScript = "globalThis.__zod_globalConfig = { jitless: true };";

const description =
  "Graffiti is open document signing: send documents, collect signatures and get a sealed, verifiable PDF back.";

export default defineConfig({
  // No `casing`: columns keep the camelCase names the schema and its raw SQL use (docs/decisions.md).
  database: "pg",
  routing: {
    typedRoutes: true,
    // A signing link opens these without a session, so Void does not mark them `no-store` by itself, and the old link of
    // a signer who was replaced would still show the page a browser kept.
    headers: {
      "/sign/*": ["Cache-Control: private, no-store"],
      "/api/sign/*": ["Cache-Control: private, no-store"],
      "/api/files/*": ["Cache-Control: private, no-store"],
      "/share/qr_*": ["Cache-Control: private, no-store"],
      "/report/*": ["Cache-Control: private, no-store"],
    },
  },
  // Report-only until P2-A has ported the pages and the reports are clean; `middleware/00.request.ts`
  // adds the app's own directives. The old policy was enforced, so remove `reportOnly` before launch.
  csp: {
    reportOnly: true,
  },
  head: {
    title: "Graffiti",
    titleTemplate: "%s - Graffiti",
    htmlAttrs: {
      lang: "en",
      translate: "no",
    },
    meta: [
      // oxlint-disable-next-line unicorn/text-encoding-identifier-case -- HTML requires "utf-8"
      { charset: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { name: "google", content: "notranslate" },
      { name: "description", content: description },
      {
        name: "keywords",
        content:
          "Graffiti, open source, DocuSign alternative, document signing, open signing infrastructure, open-source community, fast signing, beautiful signing, smart templates",
      },
      { name: "author", content: "Graffiti, Inc." },
      { name: "robots", content: "index, follow" },
      { property: "og:title", content: "Graffiti - The Open Source DocuSign Alternative" },
      { property: "og:description", content: description },
      { property: "og:image", content: "/opengraph-image.jpg" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:description", content: description },
      { name: "twitter:image", content: "/opengraph-image.jpg" },
    ],
    link: [
      { rel: "apple-touch-icon", sizes: "180x180", href: "/apple-touch-icon.png" },
      { rel: "icon", type: "image/png", sizes: "32x32", href: "/favicon-32x32.png" },
      { rel: "icon", type: "image/png", sizes: "16x16", href: "/favicon-16x16.png" },
      { rel: "manifest", href: "/site.webmanifest" },
    ],
    script: [{ innerHTML: themeScript }, { innerHTML: zodScript }],
  },
  worker: {
    // Matches gravity's APP_COMPATIBILITY_DATE, so both apps move to a new date together (plan X2).
    compatibility_date: "2026-03-24",
    // VOID-WORKAROUND(prerender-nodejs-compat): Void adds `nodejs_compat` to the Worker it uploads,
    // but not to the one a deploy runs first to find the pages to prerender, which fails to start
    // without it. Drop it from this list once Void gives both the same flags.
    //
    // `global_fetch_strictly_public`: every app on the platform shares one zone, and without it a
    // `fetch()` to another app's hostname in that zone skips its Worker and fails with error 1002.
    compatibility_flags: ["nodejs_compat", "global_fetch_strictly_public"],
    // A Void platform gives a request 50 ms unless the app asks for more. Checking a password takes about 40 ms on a fast
    // laptop and sealing a long PDF several times that. This is the most the platform's `standard` plan allows.
    limits: {
      cpu_ms: 30_000,
    },
  },
  cloudflare: {
    images: { binding: "IMAGES" },
  },
});
