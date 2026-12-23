import { Pending } from "@graffiti/ui/loading/Pending";
import { PlaceholderShape } from "@graffiti/ui/loading/Placeholder";
import { Stack } from "@mantine/core";
import { lazy } from "react";

import { SectionHeader } from "../Reference.tsx";

const EditorDemos = lazy(() =>
  import("./EditorDemos.tsx").then((module) => ({ default: module.EditorDemos })),
);

/** Graffiti's rich editor and its parts: the toolbar, the `/` menu, and the `@` picker. */
export function Editor() {
  return (
    <Stack gap={48}>
      <SectionHeader
        title="Editor"
        description="A rich editor for Markdown, with TipTap underneath. It reads and writes the Markdown <Markdown> renders, and draws mentions and previews with the same components. Switch the color scheme to check both."
      />
      <Pending
        clientOnly
        label="the editor"
        fallback={<PlaceholderShape width="100%" height={480} />}
      >
        <EditorDemos />
      </Pending>
    </Stack>
  );
}
