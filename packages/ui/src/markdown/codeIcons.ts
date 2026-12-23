import { tintText } from "@graffiti/shared/theme/color.ts";
import { createFileTreeIconResolver, getBuiltInSpriteSheet } from "@pierre/trees";

/**
 * Pierre's file icons (@pierre/trees' "complete" set), drawn inline from its sprite sheet so an
 * icon needs no sprite on the page, and the server's HTML for a fence (`codeFences.ts`) can carry
 * the same SVG as `<FileIcon>`.
 */

/** Pierre's icon colors, mapped onto Mantine's palette by the icon's token. */
const ICON_COLORS: ReadonlyMap<string, string> = new Map(
  Object.entries({
    typescript: "blue",
    javascript: "yellow",
    json: "orange",
    bash: "green",
    markdown: "green",
    python: "blue",
    go: "cyan",
    rust: "orange",
    yml: "red",
    graphql: "pink",
    react: "cyan",
    css: "blue",
    html: "orange",
    docker: "blue",
  }),
);

export type FileIconShape = { viewBox: string; body: string; color: string };

const resolver = createFileTreeIconResolver({ set: "complete" });
let symbols: ReadonlyMap<string, { viewBox: string; body: string }> | undefined;

function sprite() {
  symbols ??= new Map(
    Array.from(
      getBuiltInSpriteSheet("complete").matchAll(
        /<symbol id="([^"]+)" viewBox="([^"]+)">([\s\S]*?)<\/symbol>/g,
      ),
      ([, id = "", viewBox = "", body = ""]) => [id, { viewBox, body: body.trim() }],
    ),
  );
  return symbols;
}

/** The icon for a file of this name, with its color as a CSS value. */
export function fileIcon(fileName: string): FileIconShape | undefined {
  const icon = resolver.resolveIcon("file-tree-icon-file", fileName);
  const symbol = sprite().get(icon.name);
  if (!symbol) {
    return undefined;
  }
  const color = ICON_COLORS.get(icon.token ?? "") ?? "gray";
  return { ...symbol, color: color === "gray" ? "var(--mantine-color-dimmed)" : tintText(color) };
}

/** `fileIcon` as an SVG string, for HTML built outside React. */
export function fileIconHtml(fileName: string, className: string): string {
  const icon = fileIcon(fileName);
  return icon
    ? `<svg class="${className}" viewBox="${icon.viewBox}" style="color: ${icon.color}" aria-hidden="true">${icon.body}</svg>`
    : "";
}
