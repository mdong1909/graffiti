import { usePendingAction } from "@graffiti/client/loading/usePendingAction.ts";
import { usePhone } from "@graffiti/client/phone.ts";
import { useFileUploads } from "@graffiti/client/upload/useFileUploads.ts";
import type { FeedbackHost } from "@graffiti/shared/feedback/client/host.ts";
import {
  FEEDBACK_KINDS,
  MAX_FEEDBACK_FILES,
  MAX_MESSAGE_LENGTH,
  MAX_SCREENSHOTS,
  SIMILAR_KINDS,
} from "@graffiti/shared/feedback/feedback.ts";
import type {
  FeedbackDevice,
  FeedbackKind,
  FeedbackReceipt,
} from "@graffiti/shared/feedback/feedback.ts";
import { FEEDBACK_FILE_ACCEPT, feedbackFileProblem } from "@graffiti/shared/feedback/files.ts";
import { FEEDBACK_KIND_LABELS } from "@graffiti/shared/feedback/labels.ts";
import { numberFormats } from "@graffiti/shared/format/format.js";
import { tintText } from "@graffiti/shared/theme/color.ts";
import type { FileUploads } from "@graffiti/shared/upload/fileUploads.ts";
import type { Action } from "@graffiti/ui/actions";
import { AttachmentChip } from "@graffiti/ui/AttachmentChip";
import { ComposerChip } from "@graffiti/ui/ComposerChip";
import { ContextMenu } from "@graffiti/ui/ContextMenu";
import { ControlNote } from "@graffiti/ui/ControlNote";
import { FileDropZone } from "@graffiti/ui/FileDropZone";
import { FloatingPanel } from "@graffiti/ui/FloatingPanel";
import { Composer } from "@graffiti/ui/markdown/Composer";
import { Popover } from "@graffiti/ui/Popover";
import { ProgressLabel } from "@graffiti/ui/ProgressLabel";
import { useTimeClock } from "@graffiti/ui/TimeProvider";
import {
  ActionIcon,
  Anchor,
  Box,
  Button,
  Group,
  Menu,
  Stack,
  Text,
  Tooltip,
  UnstyledButton,
} from "@mantine/core";
import {
  CameraIcon,
  CheckCircleIcon,
  CheckIcon,
  CrosshairIcon,
  EyeIcon,
  FileIcon,
  ImageIcon,
  GlobeHemisphereWestIcon,
  InfoIcon,
  ChatCenteredTextIcon,
  PaperclipIcon,
  PencilSimpleIcon,
  WarningCircleIcon,
  XIcon,
} from "@phosphor-icons/react";
import type { Icon } from "@phosphor-icons/react";
import { useCallback, useDeferredValue, useEffect, useRef, useState } from "react";
import type { RefObject } from "react";

import { describeDevice, readDeviceInput } from "../device.ts";
import { canCaptureTab, captureTab } from "./capture.ts";
import type { FeedbackShot } from "./capture.ts";
import { listenForErrors, pageTitle } from "./context.ts";
import {
  attachShot,
  clearDraft,
  draftId,
  isAttached,
  leaveShot,
  updateDraft,
  useFeedbackDraft,
} from "./draft.ts";
import type { FeedbackContextPart, FeedbackDraft } from "./draft.ts";
import { FeedbackAboutChip } from "./FeedbackAboutChip.tsx";
import { FeedbackMarkupEditor } from "./FeedbackMarkupEditor.tsx";
import { FeedbackPointer } from "./FeedbackPointer.tsx";
import type { PointedSection } from "./FeedbackPointer.tsx";
import { FeedbackSentWith } from "./FeedbackSentWith.tsx";
import { FEEDBACK_KIND_ICONS } from "./kindIcons.ts";
import { gather, sendInput } from "./send.ts";
import type { FeedbackGathered } from "./send.ts";
import { CLOSE_FEEDBACK, SEND } from "./shortcuts.ts";
import { closeFeedback, useFeedbackComposer } from "./store.ts";

import classes from "./Composer.module.css";

/** How long the message waits after typing stops before looking for similar feedback. */
const SIMILAR_WAIT_MS = 400;

/** Where feedback is sent from, as the address and the tab's title read now. */
function currentPage(own: FeedbackHost["pageTitle"]) {
  return {
    title: pageTitle(document.title, own).slice(0, 200),
    path: `${window.location.pathname}${window.location.search}${window.location.hash}`.slice(
      0,
      2000,
    ),
  };
}

function useDebounced(value: string, ms: number): string {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), ms);
    return () => clearTimeout(timer);
  }, [value, ms]);
  return debounced;
}

/**
 * Send feedback: the panel the header's button opens, docked at the bottom right over the page
 * (full screen on a phone), holding one composer. It gathers what's sent with it, adds a
 * screenshot of the tab only when the sender asks for one, and keeps the draft when closed.
 * Mounted once by the shell.
 */
export function FeedbackComposer({
  anchor,
  host,
}: {
  anchor: RefObject<HTMLElement | null>;
  host: FeedbackHost;
}) {
  const { opened, opening, openings } = useFeedbackComposer();
  const draft = useFeedbackDraft();
  const demo = host.demo ?? false;
  const { newTab, pageTitle: ownTitle } = host;
  const [gathered, setGathered] = useState<FeedbackGathered | null>(null);
  const [pointing, setPointing] = useState(false);
  const [capturing, setCapturing] = useState(false);
  const [editing, setEditing] = useState<FeedbackShot | null>(null);
  const [notes, setNotes] = useState<ReadonlyArray<string>>([]);
  const [sent, setSent] = useState<FeedbackReceipt | null>(null);
  // The feedback its files go to once the message is in, and which of them are screenshots.
  const sentTo = useRef<FeedbackReceipt>({ id: "", url: "" });
  const screenshots = useRef(new WeakSet<File>());
  const uploads = useFileUploads({
    send: (file, context) =>
      host.attach(sentTo.current, file, screenshots.current.has(file), context),
  });

  useEffect(listenForErrors, []);

  // Each opening: applies what it asked for, and reads what's sent with it.
  const applied = useRef(0);
  useEffect(() => {
    if (!opened || applied.current === openings) {
      return;
    }
    applied.current = openings;
    setSent(null);
    setNotes([]);
    const asked = opening ?? {};
    updateDraft(() => ({
      ...(asked.kind && { kind: asked.kind }),
      ...(asked.section && { section: asked.section }),
      ...(asked.report && { report: asked.report, kind: "bug" as const }),
    }));
    const page = currentPage(ownTitle);
    void readDeviceInput({ newTab: newTab?.() ?? false })
      .then((input) => describeDevice(input))
      .catch((): FeedbackDevice | null => null)
      .then((device) => setGathered(gather(device, page, demo)));
  }, [opened, opening, openings, demo, newTab, ownTitle]);

  // Closing keeps the draft; the next opening starts fresh around it, so what's on screen stays
  // as it was while the panel leaves.
  const close = useCallback(() => closeFeedback(), []);

  const addFiles = (files: ReadonlyArray<File>) => {
    if (message.pending) {
      return;
    }
    const problems: Array<string> = [];
    const kept: Array<File> = [];
    for (const file of files) {
      const problem = feedbackFileProblem(file);
      if (problem) {
        problems.push(`${file.name} wasn’t attached. ${problem}`);
      } else if (draft.files.length + draft.shots.length + kept.length >= MAX_FEEDBACK_FILES) {
        problems.push(
          `${file.name} wasn’t attached. Feedback holds up to ${MAX_FEEDBACK_FILES} files.`,
        );
      } else {
        kept.push(file);
      }
    }
    if (kept.length > 0) {
      updateDraft((current) => ({ files: [...current.files, ...kept] }));
    }
    setNotes(problems);
  };

  const point = useCallback((section: PointedSection) => {
    setPointing(false);
    updateDraft(() => ({ section: { anchor: section.anchor, title: section.title } }));
  }, []);
  const stopPointing = useCallback(() => setPointing(false), []);

  const addScreenshot = async () => {
    setNotes([]);
    const shot = await captureTab(
      () => setCapturing(true),
      () => setCapturing(false),
    );
    if (!shot) {
      setNotes([
        "No screenshot was added: screen sharing was canceled or blocked. Attach one instead.",
      ]);
      return;
    }
    // Nothing on it is hidden, so it opens to mark up: crop it, or hide anything private. It isn't
    // attached until they press Done.
    setEditing(shot);
  };

  // The message first, then its files, 2 at a time; it's sent once every file is in.
  const message = usePendingAction(
    async () => {
      if (!gathered) {
        return null;
      }
      setNotes([]);
      const receipt = await host.send(sendInput(draftId(), draft, gathered));
      if ("error" in receipt) {
        return receipt.error || "Couldn’t send it. Try again.";
      }
      sentTo.current = receipt;
      const shots = draft.shots.map((shot, index) => {
        const file = new File([shot.blob], `screenshot-${index + 1}.png`, { type: "image/png" });
        screenshots.current.add(file);
        return file;
      });
      void uploads.add([...shots, ...draft.files]);
      await uploads.allSent();
      uploads.clear();
      clearDraft();
      setSent(receipt);
      return null;
    },
    { failure: "Couldn’t send it. Try again." },
  );
  const sending = message.pending && uploads.summary.stage === "idle";
  const ready =
    draft.message.trim().length > 0 &&
    draft.message.length <= MAX_MESSAGE_LENGTH &&
    !message.pending &&
    gathered !== null;

  const kindLook = FEEDBACK_KIND_LABELS[draft.kind];
  return (
    <>
      <FloatingPanel
        opened={opened}
        onClose={close}
        exit={CLOSE_FEEDBACK}
        anchor={anchor}
        title="Send feedback"
        icon={ChatCenteredTextIcon}
        closeLabel={sent ? "Close" : "Close and keep the draft"}
        hidden={pointing || capturing}
      >
        {sent ? (
          <Sent receipt={sent} note={host.sentNote} onClose={close} />
        ) : (
          <ComposerBody
            draft={draft}
            gathered={gathered}
            notes={message.error ? [message.error, ...notes] : notes}
            sending={sending}
            uploads={uploads}
            ready={ready}
            host={host}
            placeholder={
              draft.report ? "What were you doing when it failed?" : kindLook.placeholder(host.app)
            }
            onSend={() => message.run()}
            onFiles={addFiles}
            onPoint={() => setPointing(true)}
            onScreenshot={() => void addScreenshot()}
            onEdit={setEditing}
          />
        )}
      </FloatingPanel>
      <FeedbackPointer active={pointing} onPick={point} onCancel={stopPointing} />
      <FeedbackMarkupEditor
        shot={editing}
        attached={editing !== null && isAttached(editing)}
        onClose={() => {
          if (editing) {
            leaveShot(editing);
          }
          setEditing(null);
        }}
        onDone={(shot, finished) => {
          attachShot(shot, finished);
          setEditing(null);
        }}
      />
    </>
  );
}

function toggled(
  removed: ReadonlyArray<FeedbackContextPart>,
  part: FeedbackContextPart,
): Array<FeedbackContextPart> {
  return removed.includes(part) ? removed.filter((each) => each !== part) : [...removed, part];
}

/**
 * The message in Graffiti's `Composer`: what goes with it in a tray above the field, then a bar
 * with the kind, Attach, Point at it, Add screenshot where the browser can share the tab, what's
 * sent with it, and Send, and who can see it under that. Files dropped anywhere on it, or pasted, are attached.
 */
function ComposerBody({
  draft,
  gathered,
  notes,
  sending,
  uploads,
  ready,
  host,
  placeholder,
  onSend,
  onFiles,
  onPoint,
  onScreenshot,
  onEdit,
}: {
  draft: FeedbackDraft;
  gathered: FeedbackGathered | null;
  notes: ReadonlyArray<string>;
  sending: boolean;
  uploads: FileUploads;
  ready: boolean;
  host: FeedbackHost;
  placeholder: string;
  onSend: () => void;
  onFiles: (files: ReadonlyArray<File>) => void;
  onPoint: () => void;
  onScreenshot: () => void;
  onEdit: (shot: FeedbackShot) => void;
}) {
  const picker = useRef<HTMLInputElement>(null);
  const numbers = numberFormats(useTimeClock().region);
  const phone = usePhone() === true;
  const screenshots =
    !phone &&
    canCaptureTab() &&
    draft.shots.length < MAX_SCREENSHOTS &&
    draft.shots.length + draft.files.length < MAX_FEEDBACK_FILES;
  const similarDraft = useDeferredValue(useDebounced(draft.message.trim(), SIMILAR_WAIT_MS));

  const outgoing = uploads.summary.stage !== "idle";
  const tray = [
    draft.section && (
      <FeedbackAboutChip
        key="section"
        section={draft.section}
        onRemove={() => updateDraft(() => ({ section: null }))}
      />
    ),
    draft.report && (
      <Tooltip key="report" label="The error’s details go with it" openDelay={300}>
        <span>
          <AttachmentChip
            icon={WarningCircleIcon}
            name={draft.report.reference ? `Error ${draft.report.reference}` : "Error details"}
            onRemove={() => updateDraft(() => ({ report: null }))}
          />
        </span>
      </Tooltip>
    ),
    ...(outgoing ? [] : draft.shots).map((shot) => (
      <ShotChip
        key={shot.id}
        shot={shot}
        onEdit={() => onEdit(shot)}
        onRemove={() =>
          updateDraft((current) => ({ shots: current.shots.filter((each) => each !== shot) }))
        }
      />
    )),
    ...(outgoing ? [] : draft.files).map((file, index) => (
      <AttachmentChip
        key={`${file.name}-${index}`}
        icon={file.type.startsWith("image/") ? ImageIcon : FileIcon}
        name={file.name}
        meta={numbers.fileSize(file.size)}
        onRemove={() =>
          updateDraft((current) => ({ files: current.files.filter((each) => each !== file) }))
        }
      />
    )),
    ...uploads.list.map((upload) => (
      <AttachmentChip
        key={upload.id}
        icon={upload.file.type.startsWith("image/") ? ImageIcon : FileIcon}
        name={upload.file.name}
        upload={upload}
        onRetry={() => uploads.retry(upload.id)}
        onRemove={() => uploads.remove(upload.id)}
      />
    )),
    outgoing && <UploadsProgress key="progress" uploads={uploads} />,
    draft.message.length > MAX_MESSAGE_LENGTH && (
      <ControlNote key="too-long" tone="warning">
        {`That’s ${numbers.number(draft.message.length - MAX_MESSAGE_LENGTH)} characters over the limit of ${numbers.number(MAX_MESSAGE_LENGTH)}. Shorten it, or attach the rest as a file.`}
      </ControlNote>
    ),
    ...notes.map((note) => (
      <ControlNote key={note} tone="warning">
        {note}
      </ControlNote>
    )),
  ].filter(Boolean);

  return (
    <FileDropZone cover className={classes.body} accept={FEEDBACK_FILE_ACCEPT} onFiles={onFiles}>
      <Composer
        value={draft.message}
        onChange={(message) => updateDraft(() => ({ message }))}
        onSend={onSend}
        placeholder={placeholder}
        autoFocus
        send={SEND}
        sendText="Send"
        sendIcon={ChatCenteredTextIcon}
        sending={sending}
        uploads={uploads}
        onFiles={(files) => {
          onFiles(files);
          return true;
        }}
        disabled={!ready && !sending && draft.message.trim() !== ""}
        sendLabel="Send feedback"
        top={tray.length > 0 ? tray : undefined}
        add={
          <>
            <KindMenu kind={draft.kind} onChange={(kind) => updateDraft(() => ({ kind }))} />
            <ToolbarButton
              icon={PaperclipIcon}
              label="Attach files"
              onClick={() => picker.current?.click()}
            />
            {!phone && (
              <ToolbarButton
                icon={CrosshairIcon}
                label="Point at part of the page"
                onClick={onPoint}
              />
            )}
            {screenshots && (
              <ComposerChip
                icon={<CameraIcon size={14} />}
                tip="Take a screenshot of this tab. Your browser asks first."
                onClick={onScreenshot}
              >
                Add screenshot
              </ComposerChip>
            )}
            {gathered && (
              <SentWithButton
                gathered={gathered}
                removed={draft.removed}
                onToggle={(part) =>
                  updateDraft((current) => ({ removed: toggled(current.removed, part) }))
                }
              />
            )}
          </>
        }
      />
      <Group gap={6} wrap="nowrap" align="flex-start" c="dimmed" px={4}>
        <GlobeHemisphereWestIcon size={12} aria-hidden style={{ flexShrink: 0, marginTop: 3 }} />
        <Text size="xs">
          {host.audience ??
            `Anyone at ${host.company} can read it and reply. Screenshots, files, and what’s sent with it stay with the ${host.app} team.`}
        </Text>
      </Group>
      <input
        ref={picker}
        type="file"
        multiple
        hidden
        accept={FEEDBACK_FILE_ACCEPT}
        onChange={(event) => {
          onFiles([...(event.currentTarget.files ?? [])]);
          event.currentTarget.value = "";
        }}
      />
      {host.similar &&
        SIMILAR_KINDS.has(draft.kind) &&
        similarDraft.length > 20 &&
        host.similar(draft.kind, similarDraft)}
    </FileDropZone>
  );
}

/** How far the files are, under their chips, and which didn't send. */
function UploadsProgress({ uploads }: { uploads: FileUploads }) {
  const { region } = useTimeClock();
  const { summary } = uploads;
  if (summary.stage === "sent") {
    return null;
  }
  const failed = uploads.list.filter((upload) => upload.stage === "failed");
  const going = summary.stage === "sending" || summary.stage === "saving";
  return (
    <Box w="100%">
      <ProgressLabel
        label={`${summary.sentFiles} of ${summary.files} files sent`}
        value={summary.percent ?? (summary.sentFiles / summary.files) * 100}
        captions={[
          failed.length > 0
            ? {
                text: `${failed.map((upload) => upload.file.name).join(", ")} didn’t send.${going ? " The others keep going." : " Retry it, or remove it to finish."}`,
                tone: "warning",
              }
            : {
                text: `${numberFormats(region).fileProgress(summary.sentBytes, summary.totalBytes)}, 2 at a time`,
              },
        ]}
      />
    </Box>
  );
}

function ToolbarButton({
  icon: ButtonIcon,
  label,
  onClick,
}: {
  icon: Icon;
  label: string;
  onClick: () => void;
}) {
  return (
    <Tooltip label={label} openDelay={300}>
      <ActionIcon variant="subtle" color="gray" size={28} aria-label={label} onClick={onClick}>
        <ButtonIcon size={16} />
      </ActionIcon>
    </Tooltip>
  );
}

/** The kind, as one quiet chip in the bar that opens the four. */
function KindMenu({
  kind,
  onChange,
}: {
  kind: FeedbackKind;
  onChange: (kind: FeedbackKind) => void;
}) {
  const { label, color } = FEEDBACK_KIND_LABELS[kind];
  const KindIcon = FEEDBACK_KIND_ICONS[kind];
  return (
    <Menu position="top-start" withinPortal>
      <Menu.Target>
        <ComposerChip
          icon={<KindIcon size={14} color={tintText(color)} />}
          caret
          aria-label={`Kind: ${label}`}
        >
          {label}
        </ComposerChip>
      </Menu.Target>
      <Menu.Dropdown>
        {FEEDBACK_KINDS.map((id) => {
          const look = FEEDBACK_KIND_LABELS[id];
          const ItemIcon = FEEDBACK_KIND_ICONS[id];
          return (
            <Menu.Item
              key={id}
              leftSection={<ItemIcon size={14} color={tintText(look.color)} />}
              rightSection={id === kind ? <CheckIcon size={12} /> : null}
              onClick={() => onChange(id)}
            >
              {look.label}
            </Menu.Item>
          );
        })}
      </Menu.Dropdown>
    </Menu>
  );
}

/** What's sent with it, and taking any of it off, behind one button in the bar. */
function SentWithButton({
  gathered,
  removed,
  onToggle,
}: {
  gathered: FeedbackGathered;
  removed: ReadonlyArray<FeedbackContextPart>;
  onToggle: (part: FeedbackContextPart) => void;
}) {
  return (
    <Popover label="What’s sent with it" position="top-start" width={360} shadow="md" withinPortal>
      <Popover.Target>
        <Tooltip label="Sends this page’s details" openDelay={300}>
          <ActionIcon variant="subtle" color="gray" size={28} aria-label="What’s sent with it">
            <InfoIcon size={16} />
          </ActionIcon>
        </Tooltip>
      </Popover.Target>
      <Popover.Dropdown data-portal>
        <Stack gap={8}>
          <Text size="xs" fw={600}>
            Sent with it
          </Text>
          <FeedbackSentWith gathered={gathered} removed={removed} onToggle={onToggle} />
        </Stack>
      </Popover.Dropdown>
    </Popover>
  );
}

/**
 * A screenshot in the tray: a thumbnail that opens it to mark up, with Mark up and Remove on
 * hover and in its right-click menu. It says when nothing on it is hidden, the last chance to see
 * that before it's sent.
 */
function ShotChip({
  shot,
  onEdit,
  onRemove,
}: {
  shot: FeedbackShot;
  onEdit: () => void;
  onRemove: () => void;
}) {
  const actions = (): ReadonlyArray<Action> => [
    { group: "primary", label: "Mark up", icon: PencilSimpleIcon, onSelect: onEdit },
    { group: "other", label: "Remove", icon: XIcon, onSelect: onRemove },
  ];
  return (
    <ContextMenu actions={actions} label="Screenshot">
      <span className={classes.shotChip}>
        <Tooltip
          label="Mark it up to crop it or cover anything private."
          openDelay={300}
          multiline
          maw={240}
        >
          <UnstyledButton
            className={classes.shotOpen}
            onClick={onEdit}
            aria-label={
              shot.redacted
                ? "Mark up the screenshot"
                : "Mark up the screenshot. Nothing on it is hidden."
            }
          >
            <span className={classes.shotThumb}>
              <img src={shot.url} alt="" />
            </span>
            <span className={classes.shotName}>Screenshot</span>
            {!shot.redacted && (
              <span className={classes.shotBare}>
                <EyeIcon size={12} aria-hidden />
                Nothing hidden
              </span>
            )}
          </UnstyledButton>
        </Tooltip>
        <span className={classes.shotActions}>
          <ChipButton icon={PencilSimpleIcon} label="Mark up" onClick={onEdit} />
        </span>
        <ChipButton icon={XIcon} label="Remove the screenshot" onClick={onRemove} />
      </span>
    </ContextMenu>
  );
}

function ChipButton({
  icon: ButtonIcon,
  label,
  onClick,
}: {
  icon: Icon;
  label: string;
  onClick: () => void;
}) {
  return (
    <Tooltip label={label} openDelay={300}>
      <ActionIcon variant="subtle" color="gray" size={20} aria-label={label} onClick={onClick}>
        <ButtonIcon size={12} />
      </ActionIcon>
    </Tooltip>
  );
}

/** After sending: where to find it. */
function Sent({
  receipt,
  note = "The bell tells you when someone replies or the team changes its status.",
  onClose,
}: {
  receipt: FeedbackReceipt;
  note?: string | undefined;
  onClose: () => void;
}) {
  return (
    <Stack gap={12} align="flex-start">
      <Group gap={8} wrap="nowrap">
        <CheckCircleIcon
          size={20}
          weight="fill"
          color="var(--mantine-color-positive-6)"
          aria-hidden
        />
        <Text fw={600} size="sm">
          Sent. Thank you.
        </Text>
      </Group>
      <Text size="sm" c="dimmed">
        {note}
      </Text>
      <Group gap={8}>
        {receipt.url !== null && (
          <Button
            size="compact-sm"
            variant="light"
            component="a"
            href={receipt.url}
            onClick={onClose}
          >
            Open it
          </Button>
        )}
        <Anchor size="sm" component="button" type="button" onClick={onClose}>
          Close
        </Anchor>
      </Group>
    </Stack>
  );
}
