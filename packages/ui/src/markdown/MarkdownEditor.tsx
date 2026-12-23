import { pageNonce } from "@graffiti/client/csp/nonce.ts";
import { suggestionMenu } from "@graffiti/client/markdown/editorSuggestions.ts";
import type { SuggestionStore } from "@graffiti/client/markdown/editorSuggestions.ts";
import { TableHeaderRow } from "@graffiti/client/markdown/editorTables.ts";
import { islandMenu, pickerReady } from "@graffiti/client/markdown/islandPicker.ts";
import type { IslandPicker, PickerItem } from "@graffiti/client/markdown/islandPicker.ts";
import type { FileUploads } from "@graffiti/shared/upload/fileUploads.ts";
import { Code } from "@mantine/core";
import { Image as ImageIcon } from "@phosphor-icons/react";
import { Extension } from "@tiptap/core";
import type { Editor } from "@tiptap/core";
import { Placeholder } from "@tiptap/extensions";
import type { PlaceholderOptions } from "@tiptap/extensions";
import { EditorContent, useEditor } from "@tiptap/react";
import { useEffect, useMemo, useRef, useState } from "react";

import { ControlNote } from "../ControlNote.tsx";
import { useCodeThemes } from "./codeThemes.ts";
import { EDITOR_BLOCKS, findBlocks } from "./editorBlocks.ts";
import type { EditorBlock } from "./editorBlocks.ts";
import { EditorBubbleMenu } from "./EditorBubbleMenu.tsx";
import { docToMarkdown, markdownToDoc } from "./editorDocument.ts";
import {
  CodeHighlighting,
  editorCodeThemes,
  redrawCodeHighlighting,
} from "./editorHighlighting.ts";
import { chooseImages, editorImages, matchUploads, placeStoredImages } from "./editorImages.ts";
import type { EditorImages } from "./editorImages.ts";
import { EditorLinkMenu } from "./EditorLinkMenu.tsx";
import { hasFormattableSelection, openLinkField } from "./editorLinks.ts";
import { editorPaste } from "./editorPaste.ts";
import type { PastedLink } from "./editorPaste.ts";
import { EditorReferenceMenu } from "./EditorReferenceMenu.tsx";
import { editorSchema } from "./editorSchema.ts";
import { EditorSuggestionPopover } from "./EditorSuggestionPopover.tsx";
import { EditorTableMenu } from "./EditorTableMenu.tsx";
import { EditorUploadsContext, useEditorUploads } from "./editorUploads.ts";
import type { Island } from "./islands.ts";
import { editorCallOptions } from "./markdownDefaults.ts";
import { useMarkdownDefaults } from "./MarkdownProvider.tsx";
import { blockRow, SuggestionMenu } from "./SuggestionMenu.tsx";

import classes from "./editor.module.css";
import prose from "./prose.module.css";

/** Someone the mention picker offers: a picker row like any other island picker's. */
export type MentionItem = PickerItem;
export type { EditorImages };

export interface MentionSource {
  /** The island a picked item becomes. */
  island: string;
  /** Items for a query, ranked as the app's search ranks them. */
  search: (query: string) => Promise<ReadonlyArray<MentionItem>>;
  /** Shown until `minQueryLength` characters are typed after `@`. */
  prompt: string;
  /** How much to type before searching, as the app's search box waits for; 1 by default. */
  minQueryLength?: number | undefined;
}

export interface MarkdownEditorProps {
  /** The Markdown to start from. Later changes are ignored; remount with a `key` to reset. */
  defaultValue: string;
  /** The document as Markdown after every change. */
  onChange?: ((markdown: string) => void) | undefined;
  /** The islands it can insert and draw. The provider's by default; `[]` for none. */
  islands?: ReadonlyArray<Island> | undefined;
  /** What `@` mentions. The provider's by default; without one, or `null`, `@` is just a character. */
  mentions?: MentionSource | null | undefined;
  /** Other menus that insert an island as you type, like `:` for emoji. The provider's by default; `[]` for none. */
  pickers?: ReadonlyArray<IslandPicker> | undefined;
  /**
   * Where pasted, dropped, and chosen images are stored, and which image addresses may show.
   * The provider's by default. Without it, or `null`, images can't be added and every image shows.
   */
  images?: EditorImages | null | undefined;
  /**
   * The store images send through, from `useEditorUploads`, for a Post button to wait on
   * (`<UploadButton uploads waits>`). The editor keeps its own without it. While one is still
   * uploading, ⌘Enter waits for it.
   */
  uploads?: FileUploads | undefined;
  /**
   * What a pasted link becomes (null for a plain link). The provider's by default; `null` keeps
   * every pasted link plain.
   */
  pasteLink?: ((url: string) => PastedLink | null) | null | undefined;
  /** Shown while it's empty. By default it names `/`, and `@` when something mentions. */
  placeholder?: string | undefined;
  autoFocus?: boolean | undefined;
  /** The text area's height before it grows. */
  minHeight?: number | undefined;
  "aria-label"?: string | undefined;
  /** ⌘Enter (Ctrl+Enter elsewhere) sends the document as Markdown, like a comment's Send. */
  onSubmit?: ((markdown: string) => void) | undefined;
  /** Shows the document without letting it change. */
  readOnly?: boolean | undefined;
  /** Called with the editor once it's made, for demos that drive it. */
  onReady?: ((editor: Editor) => void) | undefined;
  /** Whether `/` opens the block menu. On by default; off for a message, and it frees `/` for a picker. */
  blocks?: boolean | undefined;
  /** Drawn without its own border and padding, inside something that draws them, like `Composer`. */
  bare?: boolean | undefined;
}

/**
 * A rich editor for Markdown, the stored format, with TipTap underneath. It reads Markdown in
 * and writes Markdown out, and draws islands with the components `<Markdown>` uses.
 *
 * Formatting is typed: Markdown at the start of a line (`#`, `-`, `>`, three backticks), around
 * words (`**bold**`, `` `code` ``), `/` for blocks, and `@` for people. Selecting text floats a
 * small toolbar with the block, bold, italic, code, and a link. Pasted links become islands
 * where the app knows them, pasted plain text is read as Markdown with code and stack traces kept
 * as code, and copied text is Markdown.
 * Pasted, dropped, and chosen images are stored through `images`, which also says which image
 * addresses may show; each shows dimmed under its ring until it's stored, and one that fails
 * stays with Retry. They send through `uploads`, so Post can wait for them.
 * Code blocks are colored by @pierre/highlights as you type.
 *
 * Islands, mentions, pickers, images and pasted links default to the nearest
 * `<MarkdownProvider>`'s; a prop wins. Without either, it has blocks and formatting only.
 *
 * It's large (ProseMirror and TipTap), so load it lazily where someone edits.
 */
export function MarkdownEditor({
  defaultValue,
  onChange,
  autoFocus = false,
  minHeight = 120,
  "aria-label": ariaLabel = "Editor",
  onSubmit,
  readOnly = false,
  onReady,
  blocks = true,
  bare = false,
  islands: ownIslands,
  mentions: ownMentions,
  pickers: ownPickers,
  images: ownImages,
  uploads: givenUploads,
  pasteLink: ownPasteLink,
  placeholder: ownPlaceholder,
}: MarkdownEditorProps) {
  const provided = useMarkdownDefaults();
  const { islands, mentions, pickers, images, pasteLink, placeholder } = useMemo(
    () =>
      editorCallOptions(
        {
          islands: ownIslands,
          mentions: ownMentions,
          pickers: ownPickers,
          images: ownImages,
          pasteLink: ownPasteLink,
          placeholder: ownPlaceholder,
        },
        provided,
      ),
    [ownIslands, ownMentions, ownPickers, ownImages, ownPasteLink, ownPlaceholder, provided],
  );

  const ownUploads = useEditorUploads(images ?? null);
  const uploads = givenUploads ?? ownUploads;
  // The store's methods stay the same; only its list changes, which the editor reads when it acts.
  const { add } = uploads;
  const changed = useRef(onChange);
  const submitted = useRef(onSubmit);
  const latestUploads = useRef(uploads);
  const codeThemes = useCodeThemes();
  const [editorThemes] = useState(() => editorCodeThemes(codeThemes));
  useEffect(() => {
    changed.current = onChange;
    submitted.current = onSubmit;
    latestUploads.current = uploads;
  }, [onChange, onSubmit, uploads]);
  const failedImage = uploads.list.find((upload) => upload.stage === "failed");
  // ⌘Enter pressed while images were uploading, to send once they're stored.
  const waiting = useRef(false);

  const menus = useMemo(
    () => ({
      slash: blocks
        ? suggestionMenu<EditorBlock>({
            name: "slashMenu",
            char: "/",
            items: (query) =>
              findBlocks(
                images ? [...EDITOR_BLOCKS, imageBlock(images, add)] : EDITOR_BLOCKS,
                query,
              ),
            pick: (editor, range, block) => block.insert(editor, range),
          })
        : null,
      mention: mentions ? withMenu("mentionMenu", mentionPicker(mentions)) : null,
      // Named by place: pickers can share an island (`@` and `~` both insert people).
      pickers: pickers.map((picker, index) => withMenu(`pickerMenu${index}`, picker)),
    }),
    [blocks, mentions, pickers, images, add],
  );

  const editor = useEditor(
    {
      extensions: [
        ...editorSchema(islands, { allowImage: images?.allows }),
        Placeholder.configure({ placeholder }),
        CodeHighlighting.configure({ themes: editorThemes.get }),
        TableHeaderRow,
        ...(images ? [editorImages({ images, uploads: { add } })] : []),
        editorPaste({ islands, pasteLink }),
        LinkShortcut,
        Extension.create({
          name: "submitShortcut",
          addKeyboardShortcuts: () => ({
            "Mod-Enter": ({ editor: current }) => {
              const submit = submitted.current;
              if (!submit) {
                return false;
              }
              // An image still uploading isn't in the Markdown yet: send once it's stored.
              const { stage } = latestUploads.current.summary;
              if (stage === "sending" || stage === "saving") {
                waiting.current = true;
                return true;
              }
              // One that failed would be left out without a word: retry or delete it first.
              if (stage === "failed") {
                return true;
              }
              submit(docToMarkdown(current.getJSON(), islands));
              return true;
            },
          }),
        }),
        ...(menus.slash ? [menus.slash.extension] : []),
        ...(menus.mention ? [menus.mention.menu.extension] : []),
        ...menus.pickers.map(({ menu }) => menu.extension),
      ],
      content: markdownToDoc(defaultValue, islands),
      autofocus: autoFocus ? "end" : false,
      editable: !readOnly,
      // Drawn in the browser only: the editor never renders on the server.
      immediatelyRender: false,
      // Tiptap adds its base styles (`.ProseMirror`'s white-space and more) as an inline `<style>`,
      // which a content policy refuses without the page's nonce.
      injectNonce: pageNonce(),
      editorProps: { attributes: fieldAttributes(ariaLabel, minHeight) },
      onCreate: ({ editor: created }) => onReady?.(created),
      onUpdate: ({ editor: updated }) => {
        matchUploads(updated.view, latestUploads.current);
        changed.current?.(docToMarkdown(updated.getJSON(), islands));
      },
    },
    [menus, islands, images, add, pasteLink],
  );

  // Code the person recolors (another highlight theme) is redrawn in the open editor.
  useEffect(() => {
    editorThemes.set(codeThemes);
    if (editor && !editor.isDestroyed) {
      redrawCodeHighlighting(editor);
    }
  }, [editor, codeThemes, editorThemes]);

  // A new placeholder or label (a composer's while a turn runs) is set on the editor rather than
  // making another, so it keeps its focus, cursor, and history. Setting the options redraws it.
  useEffect(() => {
    if (!editor || editor.isDestroyed) {
      return;
    }
    const shown = editor.extensionManager.extensions.find(
      (extension): extension is Extension<PlaceholderOptions> => extension.name === "placeholder",
    );
    if (shown) {
      shown.options.placeholder = placeholder;
    }
    editor.setOptions({ editorProps: { attributes: fieldAttributes(ariaLabel, minHeight) } });
  }, [editor, placeholder, ariaLabel, minHeight]);

  // Each image that finishes uploading is pointed at where it was stored.
  const { subscribe } = uploads;
  useEffect(() => {
    if (!editor) {
      return;
    }
    const place = () => placeStoredImages(editor.view, latestUploads.current);
    place();
    return subscribe(place);
  }, [editor, subscribe]);

  // A store outlives its editor, so one starting may find files the last one left behind.
  useEffect(() => {
    if (editor && !editor.isDestroyed) {
      matchUploads(editor.view, uploads);
    }
  }, [editor, uploads]);

  // Sends what ⌘Enter waited for once the images stop going, after the page has rendered the
  // Markdown with them, as UploadButton's `waits` does. An image that failed keeps it from sending.
  const going = uploads.summary.stage === "sending" || uploads.summary.stage === "saving";
  useEffect(() => {
    if (going || !waiting.current || !editor) {
      return;
    }
    waiting.current = false;
    if (latestUploads.current.summary.failedFiles === 0) {
      submitted.current?.(docToMarkdown(editor.getJSON(), islands));
    }
  }, [going, editor, islands]);

  useEffect(() => {
    editor?.setEditable(!readOnly);
  }, [editor, readOnly]);

  return (
    <div
      className={classes.frame}
      data-readonly={readOnly || undefined}
      data-bare={bare || undefined}
    >
      <EditorUploadsContext value={uploads}>
        <EditorContent editor={editor} />
      </EditorUploadsContext>
      {editor && <EditorBubbleMenu editor={editor} />}
      {editor && <EditorTableMenu editor={editor} />}
      {editor && <EditorReferenceMenu editor={editor} islands={islands} />}
      {editor && pasteLink && <EditorLinkMenu editor={editor} pasteLink={pasteLink} />}
      {menus.slash && <BlockPopover store={menus.slash.store} />}
      {[...(menus.mention ? [menus.mention] : []), ...menus.pickers].map(
        ({ name, picker, menu }) => (
          <PickerPopover key={name} picker={picker} store={menu.store} />
        ),
      )}
      {failedImage && (
        <div className={classes.imageError}>
          <ControlNote size="xs">{failedImage.error}</ControlNote>
        </div>
      )}
    </div>
  );
}

/** The field's attributes, which TipTap writes onto the editable element. */
function fieldAttributes(label: string, minHeight: number) {
  return {
    class: `${prose.prose} ${classes.content}`,
    "aria-label": label,
    "aria-multiline": "true",
    role: "textbox",
    style: `min-height: ${minHeight}px`,
  };
}

/** The `/` menu of blocks at the caret while it's open. */
function BlockPopover({ store }: { store: SuggestionStore<EditorBlock> }) {
  return (
    <EditorSuggestionPopover store={store}>
      {(state) => (
        <SuggestionMenu
          label="Blocks"
          query={state.query}
          empty="No blocks match"
          rows={state.items.map(blockRow)}
          selected={state.selected}
          onSelect={store.select}
          onPick={(index) => {
            const block = state.items[index];
            if (block) {
              state.pick(block);
            }
          }}
        />
      )}
    </EditorSuggestionPopover>
  );
}

/** `/` Image: picks files and uploads them where the `/` was. */
function imageBlock(images: EditorImages, add: FileUploads["add"]): EditorBlock {
  return {
    id: "image",
    title: "Image",
    icon: ImageIcon,
    keywords: ["picture", "photo", "screenshot", "upload"],
    insert: (editor, range) => {
      editor.chain().focus().deleteRange(range).run();
      chooseImages(editor, images, { add });
    },
  };
}

/** `@` as an island picker: people, searched as the app's search box searches them. */
function mentionPicker(mentions: MentionSource): IslandPicker {
  return {
    char: "@",
    label: "People",
    island: mentions.island,
    search: mentions.search,
    prompt: mentions.prompt,
    empty: "No one matches",
    minQueryLength: mentions.minQueryLength,
    debounce: 150,
  };
}

function withMenu(name: string, picker: IslandPicker) {
  return { name, picker, menu: islandMenu(name, picker) };
}

/** An island picker's menu at the caret while it's open. */
function PickerPopover({
  picker,
  store,
}: {
  picker: IslandPicker;
  store: SuggestionStore<PickerItem>;
}) {
  return (
    <EditorSuggestionPopover store={store}>
      {(state) => {
        const ready = pickerReady(picker, state.query);
        return (
          <SuggestionMenu
            label={picker.label}
            query={state.query}
            empty={ready ? picker.empty : picker.prompt}
            help={picker.help}
            loading={state.loading && ready}
            rows={state.items.map((item) => ({
              key: item.key,
              icon: item.icon,
              title: item.title ?? item.label,
              subtitle: item.subtitle,
              label: item.code === undefined ? undefined : <Code fz="xs">{item.code}</Code>,
              group: item.group,
            }))}
            selected={state.selected}
            onSelect={store.select}
            onPick={(index) => {
              const item = state.items[index];
              if (item) {
                state.pick(item);
              }
            }}
          />
        );
      }}
    </EditorSuggestionPopover>
  );
}

/** ⌘K opens the toolbar's link field over the selection, or over the link the caret is in. */
const LinkShortcut = Extension.create({
  name: "linkShortcut",
  addKeyboardShortcuts() {
    return {
      "Mod-k": () => {
        if (this.editor.state.selection.empty) {
          // In a link, ⌘K edits the whole link, as its toolbar's Edit does.
          if (!this.editor.isActive("link")) {
            return false;
          }
          this.editor.chain().extendMarkRange("link").run();
        }
        if (!hasFormattableSelection(this.editor)) {
          return false;
        }
        openLinkField(this.editor);
        return true;
      },
    };
  },
});
