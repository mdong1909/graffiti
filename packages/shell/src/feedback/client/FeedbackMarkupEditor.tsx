import { ControlNote } from "@graffiti/ui/ControlNote";
import { LoadingButton } from "@graffiti/ui/LoadingButton";
import { useShortcut } from "@graffiti/ui/shortcuts";
import type { Shortcut } from "@graffiti/ui/shortcuts";
import { ShortcutTooltip } from "@graffiti/ui/ShortcutTooltip";
import { ActionIcon, Button, Group, Modal, Text } from "@mantine/core";
import { ArrowClockwiseIcon, ArrowCounterClockwiseIcon } from "@phosphor-icons/react";
import type { Icon } from "@phosphor-icons/react";
import { useEffect, useImperativeHandle, useRef, useState } from "react";
import type { PointerEvent, Ref } from "react";

import type { FeedbackShot, ShotRect } from "./capture.ts";
import { flattenShot, REDACTION_COLOR } from "./flattenShot.ts";
import type { ShotMark } from "./flattenShot.ts";
import { BOX, CROP, HIGHLIGHT, REDACT, REDO_MARK, UNDO_MARK } from "./shortcuts.ts";

import classes from "./Composer.module.css";

type MarkupTool = "crop" | ShotMark["tool"];

const TOOLS: ReadonlyArray<{ id: MarkupTool; shortcut: Shortcut; hint: string }> = [
  { id: "crop", shortcut: CROP, hint: "Drag over the part to keep." },
  { id: "box", shortcut: BOX, hint: "Drag to draw a box." },
  { id: "highlight", shortcut: HIGHLIGHT, hint: "Drag over what matters." },
  {
    id: "redact",
    shortcut: REDACT,
    hint: "Drag over anything private. It’s covered in black before it’s sent.",
  },
];

/** The screenshot's size on screen: as large as fits, never larger than it is. */
function fitted(shot: FeedbackShot) {
  const maxWidth = Math.min(1100, window.innerWidth - 64) - 32;
  const maxHeight = window.innerHeight - 240;
  const scale = Math.min(1, maxWidth / shot.width, maxHeight / shot.height);
  return { width: Math.round(shot.width * scale), height: Math.round(shot.height * scale) };
}

/**
 * Marking up a screenshot before it's sent: crop it, box or highlight what matters, and
 * redact what's private. Marks are drawn into the image when it's done, so nothing under a
 * redaction is sent. Nothing on a screenshot is blurred for the sender, so it opens on Redact.
 *
 * The marks are only here until Done, so nothing closes it by accident: a click beside it does
 * nothing, and Esc and Cancel ask before they drop any.
 */
export function FeedbackMarkupEditor({
  shot,
  attached,
  onClose,
  onDone,
}: {
  shot: FeedbackShot | null;
  /** It's in the feedback already, so leaving keeps it as it was rather than dropping it. */
  attached: boolean;
  /** Left without Done. */
  onClose: () => void;
  /** `finished` is the screenshot with its marks drawn in, or `shot` itself with none. */
  onDone: (shot: FeedbackShot, finished: FeedbackShot) => void;
}) {
  const editor = useRef<EditorHandle>(null);
  return (
    <Modal
      opened={shot !== null}
      onClose={() => editor.current?.leave()}
      closeOnClickOutside={false}
      withCloseButton={false}
      size="auto"
      padding={0}
      centered
      zIndex={400}
      // On the dialog itself: the modal's own label goes on the element around it.
      attributes={{ content: { "aria-label": "Mark up the screenshot" } }}
    >
      {/* Keyed by the screenshot, so each one starts with no marks. */}
      {shot && (
        <Editor
          key={shot.id}
          ref={editor}
          shot={shot}
          attached={attached}
          onClose={onClose}
          onDone={onDone}
        />
      )}
    </Modal>
  );
}

/** What Esc does, which only the editor knows: it has the marks. */
type EditorHandle = { leave: () => void };

function Editor({
  ref,
  shot,
  attached,
  onClose,
  onDone,
}: {
  ref: Ref<EditorHandle>;
  shot: FeedbackShot;
  attached: boolean;
  onClose: () => void;
  onDone: (shot: FeedbackShot, finished: FeedbackShot) => void;
}) {
  const [tool, setTool] = useState<MarkupTool>("redact");
  const [marks, setMarks] = useState<Array<ShotMark>>([]);
  const [undone, setUndone] = useState<Array<ShotMark>>([]);
  const [crop, setCrop] = useState<ShotRect | null>(null);
  const [draft, setDraft] = useState<ShotRect | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Asking before the marks are dropped.
  const [asking, setAsking] = useState(false);
  const [size, setSize] = useState(() => fitted(shot));
  const start = useRef<{ x: number; y: number } | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const scale = size.width / shot.width;

  useEffect(() => {
    const resize = () => setSize(fitted(shot));
    window.addEventListener("resize", resize);
    return () => window.removeEventListener("resize", resize);
  }, [shot]);

  const changed = marks.length > 0 || crop !== null;
  const leave = () => {
    if (!changed) {
      onClose();
      return;
    }
    // Esc again answers it the safe way.
    setAsking(!asking);
  };
  useImperativeHandle(ref, () => ({ leave }));

  const undo = () => {
    const last = marks.at(-1);
    if (!last) {
      return false;
    }
    setMarks(marks.slice(0, -1));
    setUndone([...undone, last]);
    return true;
  };
  const redo = () => {
    const last = undone.at(-1);
    if (!last) {
      return false;
    }
    setUndone(undone.slice(0, -1));
    setMarks([...marks, last]);
    return true;
  };

  // Scoped to the editor, so its keys answer while its modal is the open layer.
  const keys = { scope: rootRef };
  useShortcut(CROP, () => setTool("crop"), keys);
  useShortcut(BOX, () => setTool("box"), keys);
  useShortcut(HIGHLIGHT, () => setTool("highlight"), keys);
  useShortcut(REDACT, () => setTool("redact"), keys);
  useShortcut(UNDO_MARK, undo, keys);
  useShortcut(REDO_MARK, redo, keys);

  /** Where the pointer is, in the image's pixels, kept inside it. */
  const at = (event: PointerEvent<HTMLDivElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    return {
      x: Math.min(shot.width, Math.max(0, (event.clientX - rect.left) / scale)),
      y: Math.min(shot.height, Math.max(0, (event.clientY - rect.top) / scale)),
    };
  };
  const onDown = (event: PointerEvent<HTMLDivElement>) => {
    setAsking(false);
    start.current = at(event);
    event.currentTarget.setPointerCapture(event.pointerId);
  };
  const onMove = (event: PointerEvent<HTMLDivElement>) => {
    const from = start.current;
    if (!from) {
      return;
    }
    const to = at(event);
    setDraft({
      x: Math.min(from.x, to.x),
      y: Math.min(from.y, to.y),
      w: Math.abs(to.x - from.x),
      h: Math.abs(to.y - from.y),
    });
  };
  const onUp = () => {
    const minimum = 4 / scale;
    if (draft && draft.w > minimum && draft.h > minimum) {
      if (tool === "crop") {
        setCrop(draft);
      } else {
        setMarks([...marks, { ...draft, tool }]);
        setUndone([]);
      }
    }
    start.current = null;
    setDraft(null);
  };

  const done = async () => {
    if (!changed) {
      onDone(shot, shot);
      return;
    }
    setAsking(false);
    setSaving(true);
    try {
      const result = await flattenShot(shot, marks, crop);
      onDone(shot, {
        ...result,
        id: `${shot.id}-marked`,
        url: URL.createObjectURL(result.blob),
        redacted: shot.redacted || marks.some((mark) => mark.tool === "redact"),
      });
    } catch (error_) {
      setError(error_ instanceof Error ? error_.message : "Couldn’t save the marks.");
      setSaving(false);
    }
  };

  const shown = (rect: ShotRect) => ({
    left: rect.x * scale,
    top: rect.y * scale,
    width: rect.w * scale,
    height: rect.h * scale,
  });
  const markStyle = (rect: ShotRect, as: MarkupTool) =>
    as === "redact" ? { ...shown(rect), background: REDACTION_COLOR } : shown(rect);
  const cropShown = tool === "crop" && draft ? draft : crop;
  const active = TOOLS.find((each) => each.id === tool);
  const ActiveIcon: Icon | undefined = active?.shortcut.icon;

  return (
    <div ref={rootRef}>
      <div className={classes.editorBar}>
        <Text fw={600} size="sm" mr="sm">
          Mark up
        </Text>
        {TOOLS.map(({ id, shortcut }) => {
          const ToolIcon = shortcut.icon;
          return (
            <ShortcutTooltip key={id} shortcut={shortcut} label={shortcut.does}>
              <Button
                size="compact-sm"
                variant={tool === id ? "light" : "subtle"}
                {...(tool !== id && { color: "gray" })}
                leftSection={ToolIcon ? <ToolIcon size={14} /> : null}
                aria-pressed={tool === id}
                onClick={() => setTool(id)}
              >
                {shortcut.does}
              </Button>
            </ShortcutTooltip>
          );
        })}
        <div className={classes.editorRule} />
        <ShortcutTooltip shortcut={UNDO_MARK} label="Undo">
          <ActionIcon
            variant="subtle"
            color="gray"
            aria-label="Undo"
            disabled={marks.length === 0}
            onClick={undo}
          >
            <ArrowCounterClockwiseIcon size={16} />
          </ActionIcon>
        </ShortcutTooltip>
        <ShortcutTooltip shortcut={REDO_MARK} label="Redo">
          <ActionIcon
            variant="subtle"
            color="gray"
            aria-label="Redo"
            disabled={undone.length === 0}
            onClick={redo}
          >
            <ArrowClockwiseIcon size={16} />
          </ActionIcon>
        </ShortcutTooltip>
        <Group gap={6} ml="auto">
          <Button size="compact-sm" variant="default" onClick={() => leave()}>
            Cancel
          </Button>
          <LoadingButton
            size="compact-sm"
            loading={saving}
            loadingLabel="Saving…"
            onClick={() => void done()}
          >
            Done
          </LoadingButton>
        </Group>
      </div>
      <div className={classes.editorStage}>
        <div
          className={classes.canvas}
          style={{ width: size.width, height: size.height, cursor: "crosshair" }}
          onPointerDown={onDown}
          onPointerMove={onMove}
          onPointerUp={onUp}
          onPointerCancel={onUp}
        >
          <img src={shot.url} alt="The screenshot being marked up" draggable={false} />
          {marks.map((mark, index) => (
            <span
              key={index}
              className={classes.mark}
              data-tool={mark.tool}
              style={markStyle(mark, mark.tool)}
            />
          ))}
          {draft && tool !== "crop" && (
            <span className={classes.mark} data-tool={tool} style={markStyle(draft, tool)} />
          )}
          {cropShown && <span className={classes.crop} style={shown(cropShown)} />}
        </div>
      </div>
      {asking ? (
        <div className={classes.editorFoot} role="alert">
          <ControlNote tone="warning" size="xs">
            {attached
              ? "Discard your marks? The screenshot stays as it was."
              : "Discard your marks? The screenshot won’t be attached."}
          </ControlNote>
          <Group gap={6} ml="auto">
            <Button size="compact-sm" variant="subtle" color="red" onClick={onClose}>
              Discard
            </Button>
            <Button size="compact-sm" autoFocus onClick={() => setAsking(false)}>
              Keep editing
            </Button>
          </Group>
        </div>
      ) : (
        <div className={classes.editorFoot}>
          {ActiveIcon && <ActiveIcon size={14} color="var(--mantine-color-dimmed)" aria-hidden />}
          <Text size="xs" c={error ? "red" : "dimmed"}>
            {error ?? active?.hint}
          </Text>
        </div>
      )}
    </div>
  );
}
