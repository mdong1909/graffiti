import { defineConfig } from "void/config";

// Before first paint: the scheme Mantine saved, otherwise the system's, so dark never flashes light.
const colorSchemeScript = `try {
  var saved = localStorage.getItem('mantine-color-scheme-value');
  var dark = saved === 'dark' || (saved !== 'light' && matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.setAttribute('data-mantine-color-scheme', dark ? 'dark' : 'light');
} catch (e) {}`;

export default defineConfig({
  head: {
    title: "Graffiti Design",
    titleTemplate: "%s - Graffiti Design",
    htmlAttrs: {
      lang: "en",
    },
    meta: [
      // oxlint-disable-next-line unicorn/text-encoding-identifier-case -- HTML requires "utf-8"
      { charset: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { name: "robots", content: "noindex" },
    ],
    link: [{ rel: "icon", type: "image/svg+xml", href: "/favicon.svg" }],
    script: [{ innerHTML: colorSchemeScript }],
  },
  worker: {
    compatibility_date: "2026-03-24",
    compatibility_flags: ["nodejs_compat"],
  },
});
