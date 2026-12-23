import type { EditorHint } from "@graffiti/ui/markdown/EditorHints";

/** What Graffiti's editor opens on each trigger (`REFERENCE_PICKERS` and the emoji picker), for `EditorHints`. */
export const EDITOR_HINTS: ReadonlyArray<EditorHint> = [
  { trigger: "@", label: "Reference", description: "Insert a reference" },
  { trigger: "~", label: "Person", description: "Mention someone" },
  { trigger: "+", label: "Team", description: "Mention a team" },
  { trigger: ":", label: "Emoji", description: "Insert an emoji or an icon" },
];
