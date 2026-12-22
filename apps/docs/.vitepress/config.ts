import { defineConfig } from "vitepress";

import { sidebar } from "./sidebar";

export default defineConfig({
  title: "Documenso Docs",
  description:
    "The official documentation for Documenso, the open-source document signing platform.",
  srcDir: "content",
  cleanUrls: true,
  // Self-hosting pages link to the reader's own instance on localhost.
  ignoreDeadLinks: "localhostLinks",
  head: [
    ["link", { rel: "icon", type: "image/png", sizes: "32x32", href: "/favicon-32x32.png" }],
    ["link", { rel: "icon", type: "image/png", sizes: "16x16", href: "/favicon-16x16.png" }],
    ["link", { rel: "apple-touch-icon", href: "/apple-touch-icon.png" }],
  ],
  markdown: {
    config: (md) => {
      const fence = md.renderer.rules.fence;
      // Mermaid blocks render as diagrams in the browser (see theme/index.ts), not as code.
      // Inline code is shown as written; without v-pre Vue reads `{{ }}` in it as an expression.
      const codeInline = md.renderer.rules.code_inline;
      md.renderer.rules.code_inline = (tokens, index, options, env, self) => {
        const html = codeInline
          ? codeInline(tokens, index, options, env, self)
          : self.renderToken(tokens, index, options);
        return html.replace(/^<code/, "<code v-pre");
      };
      md.renderer.rules.fence = (tokens, index, options, env, self) => {
        const token = tokens[index];
        if (token.info.trim() === "mermaid") {
          return `<pre class="mermaid" v-pre>${md.utils.escapeHtml(token.content)}</pre>`;
        }
        return fence
          ? fence(tokens, index, options, env, self)
          : self.renderToken(tokens, index, options);
      };
    },
  },
  themeConfig: {
    logo: "/logo.png",
    siteTitle: false,
    nav: [
      { text: "Users", link: "/docs/users/", activeMatch: "^/docs/users/" },
      { text: "Developers", link: "/docs/developers/", activeMatch: "^/docs/developers/" },
      { text: "Self-Hosting", link: "/docs/self-hosting/", activeMatch: "^/docs/self-hosting/" },
      {
        text: "Resources",
        items: [
          { text: "Concepts", link: "/docs/concepts/" },
          { text: "Compliance", link: "/docs/compliance/" },
          { text: "Policies", link: "/docs/policies/" },
        ],
      },
    ],
    sidebar,
    socialLinks: [{ icon: "github", link: "https://github.com/documenso/documenso" }],
    search: { provider: "local" },
    outline: [2, 3],
  },
});
