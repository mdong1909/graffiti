# @documenso/docs

The Documenso documentation site, built with [VitePress](https://vitepress.dev/).

Pages live under `content/docs/` as Markdown. See [WRITING_STYLE.md](../../WRITING_STYLE.md) for the documentation writing conventions.

```bash
# From the monorepo root
pnpm run dev:docs
```

## Structure

- `content/docs/`: Documentation pages (Markdown). A page's URL follows its path: `content/docs/users/index.md` is `/docs/users/`.
- `content/public/`: Images and other static files, served from the site root.
- `.vitepress/config.ts`: Site config, top navigation and Markdown options.
- `.vitepress/sidebar.ts`: Sidebar order for each section. Add new pages here.
- `.vitepress/theme/`: The default theme plus styles for numbered steps and Mermaid diagrams.
