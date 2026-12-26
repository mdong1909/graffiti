import type { IslandPicker } from "@graffiti/client/markdown/islandPicker.ts";
import type { FileUploads } from "@graffiti/shared/upload/fileUploads.ts";
import { ActionIcon, CloseButton } from "@mantine/core";
import { ArrowUpIcon, KeyReturnIcon, PaperPlaneTiltIcon, StopIcon } from "@phosphor-icons/react";
import type { Icon } from "@phosphor-icons/react";
import type { Editor } from "@tiptap/core";
import { lazy, useImperativeHandle, useRef } from "react";
import type { ReactElement, ReactNode, Ref, RefObject } from "react";

import { SHARED_CONCEPTS } from "../concepts.ts";
import { Pending } from "../loading/Pending.tsx";
import { PlaceholderShape } from "../loading/Placeholder.tsx";
import { LoadingButton } from "../LoadingButton.tsx";
import { Mark } from "../Mark.tsx";
import { ShortcutKeys } from "../ShortcutKeys.tsx";
import {
  defineShortcut,
  defineShortcutGroup,
  useHasKeyboard,
  useShortcut,
  useShortcutBound,
} from "../shortcuts/index.ts";
import type { Shortcut } from "../shortcuts/index.ts";
import { ShortcutTooltip } from "../ShortcutTooltip.tsx";
import { UploadButton } from "../UploadButton.tsx";
import type { MentionSource } from "./MarkdownEditor.tsx";

import classes from "./Composer.module.css";

const ComposerEditor = lazy(() =>
  import("./ComposerEditor.tsx").then((module) => ({ default: module.ComposerEditor })),
);

/** The field's height before it grows: two lines of text. */
const FIELD_MIN_HEIGHT = 44;

const IN_COMPOSER = defineShortcutGroup({
  id: "composer",
  label: "In a composer",
  icon: PaperPlaneTiltIcon,
  color: "plum",
  where: "place",
});

/** Composer's send key, ⌘Enter. An app adds it to its shortcut list so Help shows it. */
export const COMPOSER_SEND = defineShortcut({
  id: "composer.send",
  keys: "mod+Enter",
  does: "Send the message",
  icon: PaperPlaneTiltIcon,
  group: IN_COMPOSER,
});

/**
 * Composer's Tab, which fills an empty field with its `suggestion`. An app adds it to its shortcut
 * list beside `COMPOSER_SEND` so Help shows it.
 */
export const COMPOSER_USE_SUGGESTION = defineShortcut({
  id: "composer.useSuggestion",
  keys: "Tab",
  does: "Use the suggested message",
  icon: KeyReturnIcon,
  group: IN_COMPOSER,
});

/**
 * Who a message goes to first when it isn't the agent: the thread's owner, for a message someone
 * else proposes. They read it, then send it, edit it, or decline it.
 */
export interface ComposerRecipient {
  /** Their first name, as the header and Send say it: "Val Pretend". */
  name: string;
  /** Their face, drawn at 20px. */
  avatar: ReactNode;
  /** The agent it doesn't go to, by the name the thread shows: "Codex". */
  agent: string;
  /** Leaves proposal mode, from the × beside them. */
  onCancel: () => void;
}

/** What a `Composer`'s `ref` does from outside its field, as a + menu does. */
export interface ComposerHandle {
  /**
   * Inserts `text` as plain text at the caret, where the field last had it, or with
   * `at: "start"` at the start of the message, and focuses the field there. Before the editor
   * has loaded, it's added to the end or start of `value`.
   */
  insert: (text: string, options?: { at?: "caret" | "start" | undefined }) => void;
}

/**
 * Where a message is written, in one bordered box that takes the page's accent on focus: `top`
 * holds what goes with the message (a `ComposerLine` for the goal, `AttachmentChip`s, a `Notice`
 * saying why it can't send yet), then the field, then a bar: `add` (the + menu), `settings` as
 * `ComposerChip`s, a `meter` (`UsageMeter`), and Send, filled with the page's accent (the brand's outside
 * a `PageAccent`) once there's something to send. Where the composer is narrow, `settings` give
 * way to `folded`, one chip that holds them. While a turn runs (`busy`), Stop joins Send, which
 * then steers the turn; `stopping` spins Stop while the interrupt is on its way.
 *
 * The field is `MarkdownEditor`, so `value` is Markdown: formatting is typed as Markdown or from
 * the selection's toolbar, with the nearest `MarkdownProvider`'s `@` references and `:` emoji, and
 * no `/` blocks. ⌘Enter (`send`, `COMPOSER_SEND` unless the app names its own) or Send sends, and
 * Enter makes a new paragraph. The editor loads lazily; until then the field is a placeholder of
 * the same height.
 *
 * To send somewhere other than the agent, give `sendText` ("Propose"), which words the button,
 * and a `note` saying where it goes and who sees it first. For a message someone proposes for the
 * thread's owner to send, give the owner as `recipient`: the composer sits on the proposal's tint
 * under a line naming them and the agent it doesn't go to, with a × to leave, and Send reads
 * Propose to them. It opens only from `ComposerViewOnly`'s action (Propose a message…), never by
 * typing. For someone who can't write at all, use `ComposerViewOnly` alone.
 *
 * With `sendText` and `uploads` (from `useFileUploads`), Send is an `UploadButton`: it shows the
 * message's files sending after it, retries the ones that failed, and the field stays read-only
 * until they're in.
 *
 * A `suggestion` (the message the thread suggests sending next) shows in the empty field in place
 * of `placeholder`, and Tab (`COMPOSER_USE_SUGGESTION`) fills it in, with a hint in the bar saying so.
 *
 * A `ref` (`ComposerHandle`) inserts text from outside the field, keeping the caret: a + menu's
 * Mention a file puts `@` where the caret was, and a command goes at the start. Setting `value`
 * instead starts the field again with the caret at the end.
 */
export function Composer({
  value,
  onChange,
  onSend,
  placeholder,
  top,
  add,
  settings,
  folded,
  meter,
  busy = false,
  onStop,
  stopping = false,
  sendLabel,
  sendText,
  sendIcon: SendIcon,
  note,
  disabled = false,
  sending = false,
  uploads,
  sendable,
  autoFocus = false,
  send = COMPOSER_SEND,
  pickers,
  mentions,
  onFiles,
  suggestion,
  recipient,
  ref,
}: {
  /** Markdown. Set from outside (cleared after Send, restored after a failure), it replaces the field. */
  value: string;
  onChange: (markdown: string) => void;
  /** Sends what's written, or steers the running turn with it while `busy`. */
  onSend: () => void;
  placeholder?: string | undefined;
  top?: ReactNode | undefined;
  /** The + button: attach, commands, and files. */
  add?: ReactNode | undefined;
  settings?: ReactNode | undefined;
  /** The one chip shown in place of `settings` where there's no room for them. */
  folded?: ReactNode | undefined;
  meter?: ReactNode | undefined;
  busy?: boolean | undefined;
  onStop?: (() => void) | undefined;
  /** The interrupt is on its way: Stop shows the spinner and ignores clicks. */
  stopping?: boolean | undefined;
  /** Send's tooltip: "Send", "Steer", "Queue it". */
  sendLabel?: string | undefined;
  /** Words Send as a button ("Propose"), for a message that goes somewhere other than the agent. */
  sendText?: string | undefined;
  /** Beside `sendText`: the icon of where the message goes, like the tool that takes it. */
  sendIcon?: Icon | undefined;
  /** In the bar, dimmed: where the message goes and who sees it first. */
  note?: ReactNode | undefined;
  /**
   * Nothing can be sent now, as while an engine starts or its machine is offline. The field stays
   * open for writing, and `note`, which says why, sits beside Send.
   */
  disabled?: boolean | undefined;
  /** A message is on its way: the field is read-only and Send shows the spinner. */
  sending?: boolean | undefined;
  /** The message's files, sent after it: Send shows them sending. Needs `sendText`. */
  uploads?: FileUploads | undefined;
  /** Whether there's something to send; text by default. Pass it when attached files alone are a message. */
  sendable?: boolean | undefined;
  /** Focuses the field once it loads. */
  autoFocus?: boolean | undefined;
  /** The send key: `COMPOSER_SEND` (⌘Enter), or the app's own declaration of it. */
  send?: Shortcut | undefined;
  /** Menus that open as you type. The nearest `MarkdownProvider`'s by default. */
  pickers?: ReadonlyArray<IslandPicker> | undefined;
  /** What `@` mentions. The provider's by default; `null` frees `@` for a picker. */
  mentions?: MentionSource | null | undefined;
  /** Files pasted into the field. Return true once they're attached, so the editor leaves them. */
  onFiles?: ((files: ReadonlyArray<File>) => boolean) | undefined;
  /** A message to send next, shown in the empty field and filled in with Tab. */
  suggestion?: string | undefined;
  /** Who reads the message first, when it's proposed rather than sent to the agent. */
  recipient?: ComposerRecipient | undefined;
  /** Inserts text from outside the field: `ComposerHandle`. */
  ref?: Ref<ComposerHandle> | undefined;
}) {
  const uploading = uploads !== undefined && uploads.summary.stage !== "idle";
  const canSend =
    !disabled && !sending && !uploading && (busy || (sendable ?? value.trim() !== ""));
  // Ready to send, not steering a running turn: Send fills with the page's accent.
  const ready = canSend && !busy;
  const root = useRef<HTMLDivElement>(null);
  const editor = useRef<Editor | null>(null);
  useImperativeHandle(
    ref,
    () => ({
      insert: (text, { at = "caret" } = {}) => {
        const current = editor.current;
        if (!current || current.isDestroyed) {
          onChange(at === "start" ? text + value : value + text);
          return;
        }
        const content = { type: "text", text };
        if (at === "start") {
          current.chain().focus("start").insertContent(content).run();
        } else {
          // Where the caret was when the field lost focus, as the + menu opened.
          current.chain().insertContentAt(current.state.selection, content).focus().run();
        }
      },
    }),
    [onChange, value],
  );
  const sendWords = sendText ?? (recipient && `Propose to ${recipient.name}`);
  const SendWordsIcon = SendIcon ?? (recipient && SHARED_CONCEPTS.proposedMessage.icon);
  const fieldPlaceholder =
    placeholder ??
    (recipient && `Write a message for ${recipient.name} to send to ${recipient.agent}`);
  const label = sendLabel ?? (busy ? "Steer" : "Send");
  // Offered while the field is empty and can be written in.
  const suggested =
    suggestion !== undefined && value.trim() === "" && !sending && !uploading
      ? suggestion
      : undefined;
  const run = () => canSend && onSend();
  const tip = (control: ReactElement) => (
    <ShortcutTooltip shortcut={send} label={label}>
      {control}
    </ShortcutTooltip>
  );
  const composer = (
    <div ref={root} className={classes.composer}>
      <SendShortcut shortcut={send} scope={root} run={run} />
      <SuggestionShortcut scope={root} suggestion={suggested} use={onChange} />
      {top && <div className={classes.top}>{top}</div>}
      <div className={classes.field}>
        <Pending
          clientOnly
          label="the editor"
          fallback={<FieldPlaceholder placeholder={suggested ?? fieldPlaceholder} />}
        >
          <ComposerEditor
            value={value}
            onChange={onChange}
            onSubmit={run}
            placeholder={suggested ?? fieldPlaceholder}
            autoFocus={autoFocus}
            readOnly={sending || uploading}
            minHeight={FIELD_MIN_HEIGHT}
            pickers={pickers}
            mentions={mentions}
            onFiles={onFiles}
            onReady={(ready) => {
              editor.current = ready;
            }}
          />
        </Pending>
      </div>
      <div className={classes.bar}>
        {add}
        {settings && <span className={classes.settings}>{settings}</span>}
        {folded && <span className={classes.folded}>{folded}</span>}
        {meter}
        {suggested !== undefined && <SuggestionHint />}
        {note && (
          <span className={classes.note} data-disabled={disabled || undefined}>
            {note}
          </span>
        )}
        <div className={classes.end} data-ready={ready || undefined}>
          {busy && onStop && (
            <LoadingButton
              size="compact-sm"
              variant="default"
              leftSection={stopping ? undefined : <StopIcon size={12} weight="fill" />}
              loading={stopping}
              loadingLabel="Stopping…"
              onClick={onStop}
            >
              Stop
            </LoadingButton>
          )}
          {tip(
            sendWords && uploads ? (
              <UploadButton
                uploads={uploads}
                icon={SendWordsIcon}
                size="compact-sm"
                disabled={!canSend}
                loading={sending}
                onClick={onSend}
              >
                {sendWords}
              </UploadButton>
            ) : sendWords ? (
              <LoadingButton
                size="compact-sm"
                leftSection={SendWordsIcon && <SendWordsIcon size={14} />}
                disabled={!canSend}
                loading={sending}
                loadingLabel="Sending…"
                onClick={onSend}
              >
                {sendWords}
              </LoadingButton>
            ) : (
              <ActionIcon
                size={32}
                radius="xl"
                {...(ready && { variant: "filled", color: "accent" })}
                aria-label={label}
                disabled={!canSend}
                loading={sending}
                onClick={onSend}
              >
                <ArrowUpIcon size={16} weight="bold" />
              </ActionIcon>
            ),
          )}
        </div>
      </div>
    </div>
  );
  return recipient ? (
    <div className={classes.recipientFrame}>
      <div className={classes.recipient}>
        <Mark
          color={SHARED_CONCEPTS.proposedMessage.color}
          icon={SHARED_CONCEPTS.proposedMessage.icon}
          size="xs"
        />
        {recipient.avatar}
        <span className={classes.recipientName}>Proposing to {recipient.name}</span>
        <span className={classes.recipientNote}>
          Not to {recipient.agent}: {recipient.name} reads it first.
        </span>
        <CloseButton size="sm" aria-label="Cancel the proposal" onClick={recipient.onCancel} />
      </div>
      {composer}
    </div>
  ) : (
    composer
  );
}

/** The field while the editor loads: the same height, with the placeholder in its place. */
function FieldPlaceholder({ placeholder }: { placeholder: string | undefined }) {
  return (
    <div className={classes.fieldPlaceholder} style={{ minHeight: FIELD_MIN_HEIGHT }}>
      {placeholder ?? <PlaceholderShape width="40%" />}
    </div>
  );
}

/** Binds Tab to fill the field with `suggestion` while there is one to use, in the field too. */
function SuggestionShortcut({
  scope,
  suggestion,
  use,
}: {
  scope: RefObject<HTMLDivElement | null>;
  suggestion: string | undefined;
  use: (markdown: string) => void;
}) {
  useShortcut(COMPOSER_USE_SUGGESTION, () => suggestion !== undefined && use(suggestion), {
    scope,
    inText: true,
    when: suggestion !== undefined,
  });
  return null;
}

/** “Tab to use the suggestion”, only where Tab does that: bound, on a device with a keyboard. */
function SuggestionHint() {
  const bound = useShortcutBound(COMPOSER_USE_SUGGESTION);
  const keyboard = useHasKeyboard();
  return bound && keyboard ? (
    <span className={classes.note}>
      <ShortcutKeys shortcut={COMPOSER_USE_SUGGESTION} first />
      to use the suggestion
    </span>
  ) : null;
}

/** Binds the send key while the composer is mounted, in its field too. */
function SendShortcut({
  shortcut,
  scope,
  run,
}: {
  shortcut: Shortcut;
  scope: RefObject<HTMLDivElement | null>;
  run: () => boolean | void;
}) {
  useShortcut(shortcut, run, { scope, inText: true });
  return null;
}
