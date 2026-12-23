import { editSize, filePatches } from "@graffiti/shared/markdown/patches.ts";
import { redactedSecretText } from "@graffiti/shared/redaction.ts";
import { DiffSize } from "@graffiti/ui/DiffSize";
import { CodeBlock } from "@graffiti/ui/markdown/CodeBlock";
import { CodeLines } from "@graffiti/ui/markdown/CodeLines";
import type { CodeLine } from "@graffiti/ui/markdown/CodeLines";
import { CodeMatches } from "@graffiti/ui/markdown/CodeMatches";
import { DiffBlock } from "@graffiti/ui/markdown/DiffBlock";
import { FileTree } from "@graffiti/ui/markdown/FileTree";
import { Markdown as PackageMarkdown } from "@graffiti/ui/markdown/Markdown";
import { RedactedCount, RedactedSecret, RedactedText } from "@graffiti/ui/RedactedSecret";
import { Group, Stack, Text } from "@mantine/core";

import { Markdown } from "../../app/client/ui/Markdown.tsx";
import { ORIGINS } from "../../app/shared/origins.ts";
import { Entry, SectionHeader, Variant } from "../Reference.tsx";

const SAMPLE_MARKDOWN = `## Stalled releases

Most stalled releases **heal themselves** within five minutes. If one doesn't:

1. Open the release in [Services](/services/component/release-manager).
2. Check its \`HMDO\` signals.
3. Ask in the team's chat space.

The fix is tracked in:

:github[cloudflare/workerd#8512]{ref="cloudflare/workerd#8512"}

> Example blockquote.

| Step | Owner |
| ---- | ----- |
| VET  | Namey McFakerson |

\`\`\`ts
const release = await relman.get(id);
\`\`\`

\`\`\`ts title="src/release.ts"
export async function advance(release: Release) {
  if (release.stalled && !release.canHeal) {
    await notifyOwner(release);
    return;
  }
  await release.next();
}
\`\`\`
`;

const PROVIDER_SAMPLE = `Release Manager's [catalog entry](${ORIGINS.backstage}/catalog/default/component/release-manager) tracks :github[cloudflare/workerd#8512]{ref="cloudflare/workerd#8512" view="link"}.`;

const SAMPLE_COMMAND = "cfi graffiti service release-manager";

const SAMPLE_PAYLOAD = JSON.stringify(
  {
    id: "evt_example",
    kind: "settings.changed",
    actor: "namey@example.com",
    data: { key: "home.panels", reason: "A long reason that wraps instead of scrolling sideways." },
  },
  null,
  2,
);

const SAMPLE_FILE = `openapi: 3.0.3
info:
  title: Example API
  version: 1.0.0
paths:
${Array.from(
  { length: 12 },
  (_, index) => `  /releases/{id}/step-${index + 1}:
    get:
      summary: Get step ${index + 1} of a release`,
).join("\n")}
`;

/** Lines 39 to 46 of a file, shown as an excerpt. */
const SAMPLE_EXCERPT = `export async function advance(release: Release) {
  const next = release.steps.find((step) => step.state === "pending");
  if (!next) {
    return release;
  }
  await relman.start(next.id);
  return relman.get(release.id);
}`;

const SAMPLE_PATCH = `diff --git a/src/release.ts b/src/release.ts
--- a/src/release.ts
+++ b/src/release.ts
@@ -1,6 +1,7 @@
 export async function advance(release: Release) {
-  if (release.stalled) {
-    throw new Error("stalled");
+  if (release.stalled && !release.canHeal) {
+    await notifyOwner(release);
+    return;
   }
   await release.next();
 }
`;

/** A file whose patch changes one line in the middle, so the diff has folds to open. */
const STEPS = Array.from(
  { length: 40 },
  (_, index) => `const step${index + 1} = await release.step(${index + 1});`,
);
const NEW_STEPS = STEPS.map((line, index) =>
  index === 19 ? "const step20 = await release.step(20, { retry: true });" : line,
);
const STEPS_PATCH = `${[
  "diff --git a/src/steps.ts b/src/steps.ts",
  "--- a/src/steps.ts",
  "+++ b/src/steps.ts",
  "@@ -17,7 +17,7 @@",
  ...STEPS.slice(16, 19).map((line) => ` ${line}`),
  `-${STEPS[19]}`,
  `+${NEW_STEPS[19]}`,
  ...STEPS.slice(20, 23).map((line) => ` ${line}`),
].join("\n")}\n`;

/** Two files' changes in one diff, as `git diff` writes it. */
const TWO_FILE_PATCH = `${SAMPLE_PATCH}diff --git a/docs/releases.md b/docs/releases.md
--- a/docs/releases.md
+++ b/docs/releases.md
@@ -3,3 +3,4 @@
 A release moves one step at a time.
-A stalled release stops.
+A stalled release that can heal tells its owner and waits.
+One that can't stops.
`;

/** A diff of several files, shown as each file's DiffBlock under the edit's size. */
function SplitPatchDemo() {
  const files = filePatches(TWO_FILE_PATCH);
  const { added, removed } = editSize(files.map((patch) => ({ patch })));
  return (
    <Stack gap="md">
      <DiffSize added={added} removed={removed} files={files.length} />
      {files.map((patch, index) => (
        <DiffBlock key={patch} patch={patch} block={`playground-split-${index}`} />
      ))}
    </Stack>
  );
}

async function loadSteps() {
  return { oldFile: `${STEPS.join("\n")}\n`, newFile: `${NEW_STEPS.join("\n")}\n` };
}

const SAMPLE_PATHS = [
  "docs/index.md",
  "docs/Troubleshooting/Stalled_Release.md",
  "docs/Troubleshooting/Permissions.md",
  "src/release.ts",
  "src/server/api.ts",
  "catalog-info.yaml",
  "mkdocs.yml",
];

/** Lines of one made-up file a code search matched for "advance", with the lines around them. */
const SAMPLE_MATCHES: Array<CodeLine> = [
  { number: 11, text: "", marks: [] },
  {
    number: 12,
    text: "export async function advance(release: Release) {",
    marks: [{ start: 22, end: 29 }],
  },
  { number: 13, text: "  const next = nextStage(release.stage);", marks: [] },
  { number: 14, text: "  if (!next) {", marks: [] },
  { number: 40, text: "  // Each stage waits for the last to settle.", marks: [] },
  { number: 41, text: "  await advance(release);", marks: [{ start: 8, end: 15 }] },
  { number: 42, text: "}", marks: [] },
];

const REMOVED_TOKEN = redactedSecretText("Cloudflare API token");

const REMOVED_SENTENCE = `Deployed with CLOUDFLARE_API_TOKEN=${REMOVED_TOKEN} from the shell.`;

const REMOVED_MARKDOWN = `The deploy failed because **${REMOVED_TOKEN}** had expired. Set a new one in \`.env\`, as \`CLOUDFLARE_API_TOKEN=${REMOVED_TOKEN}\`:

\`\`\`sh
export CLOUDFLARE_API_TOKEN="${REMOVED_TOKEN}"
curl -H "Authorization: Bearer $CLOUDFLARE_API_TOKEN" https://api.example.com
\`\`\`
`;

const REMOVED_PATCH = `diff --git a/.env b/.env
--- a/.env
+++ b/.env
@@ -1,3 +1,3 @@
 ACCOUNT=example
-CLOUDFLARE_API_TOKEN=${REMOVED_TOKEN}
+CLOUDFLARE_API_TOKEN=${REMOVED_TOKEN}
 REGION=weur
`;

/** Graffiti's Markdown, code, diff, and file tree components, drawn with Pierre's packages. */
export function MarkdownAndCode() {
  return (
    <Stack gap={48}>
      <SectionHeader
        title="Markdown and code"
        description="@pierre/words, @pierre/diffs, and @pierre/trees, themed from Mantine. Switch the color scheme to check both."
      />
      <Entry
        name="Markdown"
        from="apps/design/src/app/client/ui/Markdown.tsx"
        purpose="@graffiti/ui/markdown’s Markdown with Graffiti’s links, mentions, and GitHub references, in the prose style TechDocs articles share."
      >
        <Markdown>{SAMPLE_MARKDOWN}</Markdown>
      </Entry>
      <Entry
        name="MarkdownProvider"
        from="@graffiti/ui/markdown/MarkdownProvider"
        wide
        purpose="Sets Graffiti’s islands, link rewriting, editor pickers, image uploads, and pasted links once, in the root layout, for every Markdown and editor. A call’s own prop wins, and null turns a default off, as for anyone’s text in a README. Whether text may fetch (remoteContent) stays on each call."
      >
        <Variant label="Provider defaults">
          <PackageMarkdown compact>{PROVIDER_SAMPLE}</PackageMarkdown>
        </Variant>
        <Variant label="islands={null} rewriteHref={null}">
          <PackageMarkdown compact islands={null} rewriteHref={null}>
            {PROVIDER_SAMPLE}
          </PackageMarkdown>
        </Variant>
      </Entry>
      <Entry
        name="CodeBlock"
        from="@graffiti/ui/markdown/CodeBlock"
        purpose="Code, a file, or a payload. Short code puts its language and Copy in the corner; a file name or long code gets a header. Line numbers from 10 lines select into the address; past 24 lines it shows Show all and Find. An excerpt passes startLine, so its numbers and selections match the file’s."
      >
        <Stack gap="md">
          <CodeBlock contents={SAMPLE_COMMAND} lang="sh" block="playground-command" />
          <CodeBlock contents={SAMPLE_PAYLOAD} lang="json" block="playground-payload" wrap />
          <CodeBlock contents={SAMPLE_FILE} name="openapi.yaml" block="playground-file" />
          <CodeBlock
            contents={SAMPLE_EXCERPT}
            name="src/release.ts"
            title="Excerpt"
            block="playground-excerpt"
            startLine={39}
          />
        </Stack>
      </Entry>
      <Entry
        name="CodeMatches"
        from="@graffiti/ui/markdown/CodeMatches"
        purpose="The parts of one file a search matched: its header, then each run of lines numbered as in the file, matches marked, and a gap where lines were left out."
      >
        <CodeMatches
          path="src/release.ts"
          href="#"
          lines={SAMPLE_MATCHES}
          lineHref={(line) => `#L${line}`}
        />
      </Entry>
      <Entry
        name="CodeLines"
        from="@graffiti/ui/markdown/CodeLines"
        purpose="Lines of a file out of the file, highlighted like CodeBlock. With glimpse, one short row per line starting near its first match, for search results."
      >
        <CodeLines
          glimpse
          path="src/release.ts"
          lines={SAMPLE_MATCHES.filter((line) => (line.marks ?? []).length > 0)}
        />
      </Entry>
      <Entry
        name="DiffBlock"
        from="@graffiti/ui/markdown/DiffBlock"
        purpose="One file’s patch as a unified diff. With loadFiles, folded lines open, and Expand all and Collapse all open and close them."
      >
        <Stack gap="md">
          <DiffBlock patch={SAMPLE_PATCH} block="playground-patch" />
          <DiffBlock patch={STEPS_PATCH} loadFiles={loadSteps} block="playground-steps" />
        </Stack>
      </Entry>
      <Entry
        name="RedactedSecret"
        from="@graffiti/ui/RedactedSecret"
        purpose="Where a secret was taken out of a thread before it left the machine, as a solid redaction bar naming its kind. The text holds plain words, [redacted: Cloudflare API token], and copying the bar gives them back. RedactedCount counts a thread’s and links to the first. RedactedText draws it in plain text, Markdown with redacted, and CodeBlock and DiffBlock on their own. The tip comes from one RedactedSecretTip, in ShellProviders."
      >
        <Stack gap="md">
          <Text size="sm">
            <RedactedSecret kind="npm access token" focusable />
          </Text>
          <Group>
            <RedactedCount count={3} href="#redactedsecret" />
          </Group>
          <Text size="sm">
            <RedactedText text={REMOVED_SENTENCE} focusable />
          </Text>
          <PackageMarkdown redacted remoteContent={false}>
            {REMOVED_MARKDOWN}
          </PackageMarkdown>
          <DiffBlock patch={REMOVED_PATCH} block="playground-removed" />
        </Stack>
      </Entry>
      <Entry
        name="filePatches and editSize"
        from="@graffiti/shared/markdown/patches.ts"
        purpose="A diff of several files split into each file’s patch for DiffBlock, and the lines an edit added and removed, from patches or a file’s before and after."
      >
        <SplitPatchDemo />
      </Entry>
      <Entry
        name="FileTree"
        from="@graffiti/ui/markdown/FileTree"
        purpose="A repository’s paths as a tree, with search."
      >
        <FileTree paths={SAMPLE_PATHS} height={260} search />
      </Entry>
    </Stack>
  );
}
