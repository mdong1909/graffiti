import { InlineReference } from "@graffiti/ui/InlineReference";
import { Mark } from "@graffiti/ui/Mark";
import { AudienceNote } from "@graffiti/ui/markdown/AudienceNote";
import { EDITOR_BLOCKS, findBlocks } from "@graffiti/ui/markdown/editorBlocks";
import { EditorHints } from "@graffiti/ui/markdown/EditorHints";
import { FormatToolbar } from "@graffiti/ui/markdown/FormatToolbar";
import { defineIsland } from "@graffiti/ui/markdown/islands";
import { MarkdownEditor } from "@graffiti/ui/markdown/MarkdownEditor";
import type { MarkdownEditorProps } from "@graffiti/ui/markdown/MarkdownEditor";
import { blockRow, SuggestionMenu } from "@graffiti/ui/markdown/SuggestionMenu";
import { Code, Group, Stack, Text, TextInput } from "@mantine/core";
import { FileIcon } from "@phosphor-icons/react";
import { useState } from "react";
import type { ReactNode } from "react";

import { EDITOR_HINTS } from "../../app/client/editor/hints.ts";
import { LoadedEditor } from "../../app/client/editor/LoadedEditor.tsx";
import { openHelp } from "../../app/client/help/helpStore.ts";
import { PersonAvatar } from "../../app/client/identity/PersonAvatar.tsx";
import { Entry, Variant } from "../Reference.tsx";

/** The editor `MarkdownEditor` hands to `onReady`. */
type TipTapEditor = Parameters<NonNullable<MarkdownEditorProps["onReady"]>>[0];

const SAMPLE = `## Release notes

Ask :person[Namey McFakerson]{username="namey"} before shipping, and read :wiki[Example wiki page]{ref="pages/1/" href="/wiki/pages/1/"} first.

:github[cloudflare/workerd#8512]{ref="cloudflare/workerd#8512"}

- [x] Write the **changelog**
- [ ] Tag the release

> Type \`/\` for blocks, \`@\` to mention someone, \`:\` and a name for an emoji, or select text to format it.

| Step | Owner |
| - | - |
| Tag the release | Namey |
| Announce it | Testy |

\`\`\`ts
const release = await relman.get(id);
release.advance();
\`\`\``;

/**
 * Mentions as the editor draws them, in a paragraph, a list item, and a heading, where the photo
 * once hung below the line. Made-up people have no photo to load, so this person island draws
 * the same reference with an initials avatar and fetches nothing.
 */
const MENTION_CONTEXTS = `Ask :person[Namey McFakerson]{username="namey"} before shipping.

- Review it with :person[Testy Namesworth]{username="testy"}

## Owned by :person[Namerson Placeholder]{username="namerson"}`;

const DEMO_ISLANDS = [
  defineIsland({
    name: "person",
    attributes: ["username"],
    props: ({ label }) => (typeof label === "string" ? { name: label } : null),
    render: ({ name }) => (
      <InlineReference
        photo
        mark={<PersonAvatar person={{ name, email: null, hasPhoto: false }} size={18} />}
        label={name}
      />
    ),
  }),
];

const NO_PICKERS = [] as const;

const SELECT_ME = "Select some of these words to format them.";

const PEOPLE = [
  { name: "Namey McFakerson", detail: ["Example Engineer", "Example Team"] },
  { name: "Namerson Placeholder", detail: ["Example Manager", "Example Team"] },
  { name: "Testy Namesworth", detail: ["Example Designer", "Another Team"] },
];

/** The editor's demos, loaded only when the section opens, since TipTap is large. */
export function EditorDemos() {
  const [markdown, setMarkdown] = useState(SAMPLE);
  const [toolbarEditor, setToolbarEditor] = useState<TipTapEditor | null>(null);
  const [slashQuery, setSlashQuery] = useState("he");
  const [slashSelected, setSlashSelected] = useState(0);
  const [mentionSelected, setMentionSelected] = useState(0);
  return (
    <Stack gap={48}>
      <Entry
        name="Editor"
        from="apps/design/src/app/client/editor/Editor.tsx"
        purpose="Rich editing for Markdown, the stored format: what you type below is saved as the Markdown under it. Pasting a supported link converts it to an inline preview or mention. Loads lazily."
      >
        <LoadedEditor defaultValue={SAMPLE} onChange={setMarkdown} minHeight={200} />
        <Text size="xs" c="dimmed">
          Saved as
        </Text>
        <Code block>{markdown}</Code>
      </Entry>
      <Entry
        name="EditorHints"
        from="@graffiti/ui/markdown/EditorHints"
        wide
        purpose="Under an editor: the characters that open its pickers as keycaps, and Formatting help. Graffiti passes onHelp to open Help at Writing beside the draft; without it, Formatting help is a short reference in a modal. Graffiti’s triggers are EDITOR_HINTS. compact shows only an Aa button, for a composer that should stay quiet, like the Wall’s."
      >
        <Variant label="Graffiti">
          <EditorHints hints={EDITOR_HINTS} onHelp={() => openHelp("writing")} />
        </Variant>
        <Variant label="compact">
          <EditorHints hints={EDITOR_HINTS} compact onHelp={() => openHelp("writing")} />
        </Variant>
        <Variant label="without onHelp">
          <EditorHints hints={EDITOR_HINTS} submit />
        </Variant>
      </Entry>
      <Entry
        name="AudienceNote"
        from="@graffiti/ui/markdown/AudienceNote"
        purpose="Who will see what’s being written, beside the send button."
      >
        <Stack gap={6}>
          <AudienceNote audience="everyone" />
          <AudienceNote audience="group" label="Members of +example-team" />
          <AudienceNote audience="private" />
          <AudienceNote audience="group" line="Private to the team’s leads" />
        </Stack>
      </Entry>
      <Entry
        name="Mentions in the editor"
        from="@graffiti/ui/InlineReference"
        purpose="A mention’s photo centers on the name beside it, in a paragraph, a list item, and a heading alike."
      >
        {/* Its own islands only: Graffiti's pickers and pasted links would insert others. */}
        <MarkdownEditor
          defaultValue={MENTION_CONTEXTS}
          islands={DEMO_ISLANDS}
          pickers={NO_PICKERS}
          pasteLink={null}
          images={null}
          minHeight={0}
        />
      </Entry>
      <Entry
        name="FormatToolbar"
        from="@graffiti/ui/markdown/FormatToolbar"
        purpose="Floats over selected text: the block it’s in, bold, italic, code, and a link (⌘K). Everything else is typed. Shown here fixed above an editor it acts on."
      >
        {toolbarEditor && (
          <Group>
            <FormatToolbar editor={toolbarEditor} />
          </Group>
        )}
        <LoadedEditor
          defaultValue={SELECT_ME}
          minHeight={60}
          aria-label="Toolbar demo"
          onReady={(editor) => {
            editor.commands.setTextSelection({ from: 8, to: 12 });
            setToolbarEditor(editor);
          }}
        />
      </Entry>
      <Entry
        name="SuggestionMenu: blocks"
        from="@graffiti/ui/markdown/SuggestionMenu"
        purpose="What / opens: every block, ranked as search ranks results and marked where it matches, each with the Markdown that makes it at the start of a line."
      >
        <Demo>
          <TextInput
            label="Typed after /"
            size="xs"
            w={300}
            value={slashQuery}
            onChange={(event) => {
              setSlashQuery(event.currentTarget.value);
              setSlashSelected(0);
            }}
          />
          <SuggestionMenu
            label="Blocks"
            query={slashQuery}
            empty="No blocks match"
            rows={findBlocks(EDITOR_BLOCKS, slashQuery).map(blockRow)}
            selected={slashSelected}
            onSelect={setSlashSelected}
            onPick={setSlashSelected}
          />
        </Demo>
      </Entry>
      <Entry
        name="SuggestionMenu: people"
        from="apps/design/src/app/client/editor/mentions.tsx"
        purpose="What @ opens: People search, queried and ranked the same way as the search box, with matching rows and highlights. Shows a prompt before typing and a loading state while searching."
      >
        <Group align="flex-start" gap="xl">
          <Demo caption="Results">
            <SuggestionMenu
              label="People"
              query="nam"
              empty="No one matches"
              rows={PEOPLE.map((person) => ({
                key: person.name,
                icon: (
                  <PersonAvatar
                    person={{ name: person.name, email: null, hasPhoto: false }}
                    size={28}
                    presence={false}
                  />
                ),
                title: person.name,
                subtitle: person.detail,
              }))}
              selected={mentionSelected}
              onSelect={setMentionSelected}
              onPick={setMentionSelected}
            />
          </Demo>
          <Demo caption="Grouped">
            <SuggestionMenu
              label="People and files"
              query="na"
              empty="Nothing matches"
              rows={[
                ...PEOPLE.slice(0, 2).map((person) => ({
                  key: person.name,
                  group: "People",
                  icon: (
                    <PersonAvatar
                      person={{ name: person.name, email: null, hasPhoto: false }}
                      size={28}
                      presence={false}
                    />
                  ),
                  title: person.name,
                })),
                ...["src/names.ts", "docs/naming.md"].map((path) => ({
                  key: path,
                  group: "Files",
                  icon: <Mark color="gray" size="sm" icon={FileIcon} />,
                  title: path,
                })),
              ]}
              selected={0}
              onSelect={() => {}}
              onPick={() => {}}
            />
          </Demo>
          <Demo caption="Before typing">
            <SuggestionMenu
              label="People"
              query=""
              empty="Type a name to mention someone"
              rows={[]}
              selected={0}
              onSelect={() => {}}
              onPick={() => {}}
            />
          </Demo>
          <Demo caption="Searching">
            <SuggestionMenu
              label="People"
              query="nam"
              empty="No one matches"
              loading
              rows={[]}
              selected={0}
              onSelect={() => {}}
              onPick={() => {}}
            />
          </Demo>
        </Group>
      </Entry>
    </Stack>
  );
}

function Demo({ caption, children }: { caption?: string; children: ReactNode }) {
  return (
    <Stack gap={6} align="flex-start">
      {caption && (
        <Text size="xs" c="dimmed">
          {caption}
        </Text>
      )}
      {children}
    </Stack>
  );
}
