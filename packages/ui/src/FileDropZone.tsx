import { isNode } from "@graffiti/shared/dom.ts";
import { numberFormats } from "@graffiti/shared/format/format.js";
import { acceptsType, judgeDrag } from "@graffiti/shared/upload/accept.ts";
import type { FileUploads } from "@graffiti/shared/upload/fileUploads.ts";
import { Button, UnstyledButton } from "@mantine/core";
import { UploadSimpleIcon, WarningCircleIcon } from "@phosphor-icons/react";
import { useRef, useState } from "react";
import type { DragEvent, ReactNode } from "react";

import { useTimeClock } from "./TimeProvider.tsx";
import { UploadRing } from "./UploadRing.tsx";

import classes from "./FileDropZone.module.css";

type DropState = "idle" | "over" | "refused" | "sending";

/**
 * Where files are dropped or picked. It checks dragged files' types against `accept` as they
 * come over, so a drag with none it'll take is refused before it's dropped, and says how many it'll
 * take (“Drop to attach 3 files”). Every dropped and picked file goes to `onFiles`, ones of the wrong
 * type among them included, and its own checks have the last word; `problem` shows what they refused
 * until the next pick.
 *
 * By default it's a dashed box that opens the file picker when clicked, with `children` as its
 * idle text, and shows `uploads` sending. With `cover`, it wraps an area instead (a composer):
 * anywhere on `children` takes a drop, and a veil over them says what it'll do.
 */
export function FileDropZone({
  onFiles,
  accept,
  multiple = true,
  together = false,
  children,
  action,
  cover = false,
  className,
  problem,
  uploads,
  overLabel = attachLabel,
  refusedLabel = "That kind of file can’t be added here.",
  previewOver,
}: {
  onFiles: (files: Array<File>) => void;
  /** As a file input's: `image/png,image/jpeg`, `image/*`, `.har`. */
  accept?: string | undefined;
  multiple?: boolean | undefined;
  /** The files become one thing, so one it won't take refuses them all. */
  together?: boolean | undefined;
  children: ReactNode;
  /** What clicking does, "Upload a PDF", drawn as a button at the zone's end. For where people come to send a file. */
  action?: string | undefined;
  cover?: boolean | undefined;
  /** The covered area's own class, so it needn't be wrapped in another element. */
  className?: string | undefined;
  /** Why the files given last weren't taken, shown in the refused style. */
  problem?: ReactNode | undefined;
  /** Shown sending, with a ring and how much is sent, while any of them go. */
  uploads?: FileUploads | undefined;
  /** What the zone says while files it'll take are over it. */
  overLabel?: ((count: number) => string) | undefined;
  /** What it says while files it won't take are over it. */
  refusedLabel?: string | undefined;
  /** Draws it as if this many files it takes were over it, for a preview like `/ui`'s. */
  previewOver?: number | undefined;
}) {
  const numbers = numberFormats(useTimeClock().region);
  const input = useRef<HTMLInputElement>(null);
  const [dragged, setDrag] = useState<"over" | "refused" | null>(null);
  const [draggedCount, setCount] = useState(0);
  const drag = dragged ?? (previewOver === undefined ? null : "over");
  const count = dragged ? draggedCount : (previewOver ?? 0);
  const summary = uploads?.summary;
  const sending = summary?.stage === "sending" || summary?.stage === "saving";
  const state: DropState = drag ?? (problem ? "refused" : sending ? "sending" : "idle");

  const handlers = {
    onDragOver: (event: DragEvent<HTMLElement>) => {
      if (!event.dataTransfer.types.includes("Files")) {
        return;
      }
      const { state, count } = judgeDrag(accept, event.dataTransfer.items, { together });
      // Prevented even when refused, or the browser opens the dropped file in place of the page.
      event.preventDefault();
      event.dataTransfer.dropEffect = state === "over" ? "copy" : "none";
      setDrag(state);
      setCount(multiple ? count : Math.min(count, 1));
    },
    onDragLeave: (event: DragEvent<HTMLElement>) => {
      const to = event.relatedTarget;
      if (!isNode(to) || !event.currentTarget.contains(to)) {
        setDrag(null);
      }
    },
    onDrop: (event: DragEvent<HTMLElement>) => {
      event.preventDefault();
      setDrag(null);
      const files = [...event.dataTransfer.files];
      if (files.length > 0) {
        onFiles(
          multiple ? files : [files.find((file) => acceptsType(accept, file.type)) ?? files[0]],
        );
      }
    },
  };

  const message =
    state === "over"
      ? { icon: <UploadSimpleIcon size={20} weight="bold" />, text: overLabel(count) }
      : state === "refused"
        ? {
            icon: <WarningCircleIcon size={20} weight="fill" />,
            text: drag ? refusedLabel : problem,
          }
        : null;

  if (cover) {
    return (
      <div className={className ? `${classes.cover} ${className}` : classes.cover} {...handlers}>
        {children}
        {drag && message && (
          <div className={classes.veil} data-state={state}>
            {message.icon}
            {message.text}
          </div>
        )}
      </div>
    );
  }

  const content =
    message ??
    (state === "sending" && summary
      ? {
          icon: <UploadRing value={summary.percent} size={24} />,
          text: `Sending ${summary.files === 1 ? "1 file" : `${summary.files} files`}: ${numbers.fileProgress(summary.sentBytes, summary.totalBytes)}`,
        }
      : null);
  return (
    <UnstyledButton
      className={classes.zone}
      data-state={state}
      onClick={() => input.current?.click()}
      {...handlers}
    >
      <input
        ref={input}
        type="file"
        hidden
        accept={accept}
        multiple={multiple}
        onChange={(event) => {
          const files = [...(event.currentTarget.files ?? [])];
          event.currentTarget.value = "";
          if (files.length > 0) {
            onFiles(files);
          }
        }}
      />
      {content ? (
        <>
          <span className={classes.icon}>{content.icon}</span>
          <span>{content.text}</span>
        </>
      ) : (
        children
      )}
      {action && !drag && state !== "sending" && (
        <Button
          component="span"
          size="sm"
          className={classes.action}
          leftSection={<UploadSimpleIcon size={16} />}
        >
          {action}
        </Button>
      )}
    </UnstyledButton>
  );
}

function attachLabel(count: number): string {
  return count === 1 ? "Drop to attach 1 file" : `Drop to attach ${count} files`;
}
