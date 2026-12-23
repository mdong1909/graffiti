import { CODE_FONTS } from "@graffiti/shared/theme/appearance.ts";
import type { CodeAppearance } from "@graffiti/shared/theme/appearance.ts";

import { highlightSample } from "./highlightSamples.ts";

function token(color: string, text: string) {
  return <span style={{ color }}>{text}</span>;
}

/**
 * A few lines of code in the picked font, size, and highlighting, on the page's own code surface,
 * so a change to any of them shows where code is drawn.
 */
export function CodeSample({ code }: { code: CodeAppearance }) {
  const colors = highlightSample(code.highlight);
  const font = CODE_FONTS.find((each) => each.id === code.font)?.stack;
  return (
    <pre
      aria-label="Code sample"
      style={{
        margin: 0,
        padding: "10px 12px",
        // The base's sunken well: gray 1 in light and dark 8 in dark, as every base sets them.
        background: "light-dark(var(--mantine-color-gray-1), var(--mantine-color-dark-8))",
        borderRadius: "calc(var(--mantine-radius-md) - 2px)",
        boxShadow: "inset 0 0 0 1px var(--mantine-color-default-border)",
        fontFamily: font,
        fontSize: code.size,
        lineHeight: 1.6,
        color: colors.fg,
        whiteSpace: "pre-wrap",
        overflowX: "hidden",
      }}
    >
      {token(colors.comment, "// On call this week")}
      {"\n"}
      {token(colors.keyword, "async function")} {token(colors.fn, "onCall")}(team:{" "}
      {token(colors.type, "string")}) {"{"}
      {"\n  "}
      {token(colors.keyword, "const")} rota = {token(colors.keyword, "await")}{" "}
      {token(colors.fn, "loadRota")}(team, {token(colors.number, "7")});
      {"\n  "}
      {token(colors.keyword, "return")} rota.{token(colors.fn, "find")}({token(colors.fn, "byTeam")}
      ({token(colors.string, '"edge"')}));
      {"\n}"}
    </pre>
  );
}
