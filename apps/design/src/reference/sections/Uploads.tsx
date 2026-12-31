import { useFileUploads } from "@graffiti/client/upload/useFileUploads.ts";
import { PDF_TYPE } from "@graffiti/shared/files/file-types.ts";
import { numberFormats } from "@graffiti/shared/format/format.js";
import { acceptsType } from "@graffiti/shared/upload/accept.ts";
import { summarize } from "@graffiti/shared/upload/fileUploads.ts";
import type {
  FileUpload,
  FileUploads,
  SendFileUpload,
} from "@graffiti/shared/upload/fileUploads.ts";
import { AttachmentChip } from "@graffiti/ui/AttachmentChip";
import { CornerNotice } from "@graffiti/ui/CornerNotice";
import { FileDropZone } from "@graffiti/ui/FileDropZone";
import { FileSummary } from "@graffiti/ui/files/FileSummary";
import { PageDropZone } from "@graffiti/ui/PageDropZone";
import { PhotoUploadOverlay } from "@graffiti/ui/PhotoUploadOverlay";
import { ProgressLabel } from "@graffiti/ui/ProgressLabel";
import { useTimeClock } from "@graffiti/ui/TimeProvider";
import { UploadButton } from "@graffiti/ui/UploadButton";
import { UploadNotice } from "@graffiti/ui/UploadNotice";
import { UploadRing } from "@graffiti/ui/UploadRing";
import { Anchor, Button, Group, Stack, Switch, Text } from "@mantine/core";
import {
  FileIcon,
  FileTextIcon,
  ImageIcon,
  MegaphoneSimpleIcon,
  SmileyIcon,
} from "@phosphor-icons/react";
import { useRef, useState } from "react";

import { PreviewFace } from "../../app/client/home/preview/PreviewFace.tsx";
import { Entry, SectionHeader, Variant } from "../Reference.tsx";

const MB = 1024 * 1024;

/** A send that pretends: about 4 MB a second, a moment to save, and console.log fails once. */
function useSimulatedSend(): SendFileUpload {
  const failedOnce = useRef(new Set<string>());
  return (file, { signal, progress }) =>
    new Promise((resolve) => {
      let sent = 0;
      const timer = setInterval(() => {
        sent = Math.min(file.size, sent + 420_000);
        const failing = file.name === "console.log" && !failedOnce.current.has(file.name);
        if (failing && sent > file.size * 0.55) {
          clearInterval(timer);
          failedOnce.current.add(file.name);
          resolve("You seem to be offline.");
          return;
        }
        progress(sent, file.size);
        if (sent >= file.size) {
          clearInterval(timer);
          setTimeout(() => resolve(null), 600);
        }
      }, 100);
      signal.addEventListener("abort", () => clearInterval(timer));
    });
}

function demoFiles(): Array<File> {
  return [
    new File([new Uint8Array(1.8 * MB)], "screenshot-1.png", { type: "image/png" }),
    new File([new Uint8Array(14.2 * MB)], "network.har"),
    new File([new Uint8Array(1.2 * MB)], "console.log"),
  ];
}

/** An upload frozen in one stage, for the still states. */
function still(stage: FileUpload["stage"], sentBytes = 0, error: string | null = null) {
  const totalBytes = 14.2 * MB;
  return {
    id: stage,
    file: new File([], "network.har"),
    stage,
    sentBytes,
    totalBytes,
    percent: stage === "sending" ? Math.round((sentBytes / totalBytes) * 100) : null,
    error,
  } satisfies FileUpload;
}

/** A store frozen with these uploads, for `UploadButton`'s still states. */
function frozen(list: ReadonlyArray<FileUpload>): FileUploads {
  const idle = () => Promise.resolve(list);
  return {
    list,
    summary: summarize(list),
    add: idle,
    of: () => undefined,
    retry: () => {},
    retryFailed: idle,
    remove: () => {},
    clear: () => {},
    settled: () => Promise.resolve(),
    allSent: () => Promise.resolve(),
    subscribe: () => () => {},
  };
}

function FeedbackDemo() {
  const send = useSimulatedSend();
  const uploads = useFileUploads({ send });
  const numbers = numberFormats(useTimeClock().region);
  const [files, setFiles] = useState<Array<File>>([]);
  const { summary } = uploads;
  return (
    <Stack gap="sm" maw={460}>
      <Group gap={6}>
        {files.length === 0 && (
          <Text size="sm" c="dimmed">
            Press Send to attach three files and send them.
          </Text>
        )}
        {files.map((file) => {
          const upload = uploads.of(file);
          return (
            <AttachmentChip
              key={file.name}
              icon={file.type.startsWith("image/") ? ImageIcon : FileIcon}
              name={file.name}
              upload={upload}
              onRetry={() => upload && uploads.retry(upload.id)}
              onRemove={() => upload && uploads.remove(upload.id)}
            />
          );
        })}
      </Group>
      {summary.stage !== "idle" && summary.stage !== "sent" && (
        <ProgressLabel
          label={`${summary.sentFiles} of ${summary.files} files sent`}
          value={summary.percent ?? 100}
          captions={[
            summary.failedFiles > 0
              ? { text: "A file didn’t send. The others keep going.", tone: "warning" }
              : {
                  text: `${numbers.fileProgress(summary.sentBytes, summary.totalBytes)}, 2 at a time`,
                },
          ]}
        />
      )}
      <Group justify="space-between">
        <Button
          size="xs"
          variant="subtle"
          color="gray"
          onClick={() => {
            uploads.clear();
            setFiles([]);
          }}
        >
          Reset
        </Button>
        <UploadButton
          uploads={uploads}
          sentLabel="Sent"
          icon={MegaphoneSimpleIcon}
          onClick={() => {
            const picked = demoFiles();
            setFiles(picked);
            void uploads.add(picked);
          }}
        >
          Send
        </UploadButton>
      </Group>
    </Stack>
  );
}

const IMAGES = "image/png,image/jpeg,image/gif";

const nameTaken = (files: ReadonlyArray<File>, accept: string) =>
  files
    .filter((file) => acceptsType(accept, file.type))
    .map((file) => file.name)
    .join(", ");

function DropZoneDemo() {
  const [picked, setPicked] = useState<string | null>(null);
  return (
    <FileDropZone accept={IMAGES} onFiles={(files) => setPicked(nameTaken(files, IMAGES))}>
      <Text size="sm">
        {picked ??
          "Drop images here, or click to choose them. Try dragging a file that isn’t an image."}
      </Text>
    </FileDropZone>
  );
}

function PageDropDemo() {
  const [dropped, setDropped] = useState<string | null>(null);
  const [isShown, setIsShown] = useState(false);
  return (
    <Stack gap="sm">
      <Text size="sm">
        {dropped ?? "Drag a PDF over any part of this window, the sidebar included."}
      </Text>
      <Switch
        label="Show it with 2 files over the window"
        checked={isShown}
        onChange={(event) => setIsShown(event.currentTarget.checked)}
      />
      <PageDropZone
        accept={PDF_TYPE}
        refusedLabel="Only PDF files can be added here."
        previewOver={isShown ? 2 : undefined}
        onFiles={(files) => setDropped(nameTaken(files, PDF_TYPE))}
      />
    </Stack>
  );
}

function CornerNoticeDemo() {
  const send = useSimulatedSend();
  const uploads = useFileUploads({ send });
  return (
    <>
      <Button
        size="xs"
        disabled={uploads.summary.stage !== "idle"}
        onClick={() => void uploads.add(demoFiles())}
      >
        Upload three files
      </Button>
      {uploads.summary.stage !== "idle" && (
        <CornerNotice>
          <UploadNotice uploads={uploads} />
        </CornerNotice>
      )}
    </>
  );
}

const LEFT = [still("sent", 14.2 * MB)];
const WAITING_IMAGE: FileUpload = {
  ...still("sending", 4 * MB),
  file: new File([], "shot.png", { type: "image/png" }),
};

export function Uploads() {
  return (
    <Stack gap={48}>
      <SectionHeader
        title="Uploads"
        description="Files on their way somewhere, and how far each is. One hook holds an upload’s whole state, and these pieces draw it, so no page keeps its own busy flags or spinners."
      />

      <Entry
        name="useFileUploads"
        from="@graffiti/client/upload/useFileUploads.ts"
        purpose={
          <>
            Sends files through <code>send</code>, 2 at a time, and gives each one’s stage (waiting,
            sending, saving, sent, failed), bytes, and error, every file together in{" "}
            <code>summary</code>, and <code>add</code>, <code>retry</code>, <code>remove</code>, and{" "}
            <code>clear</code>. <code>sendFile</code> (
            <code>@graffiti/shared/upload/sendFile.ts</code>) posts multipart form data with real
            progress; a fate mutation is a send too and shows Saving, since fate can’t count bytes.
            Closing the tab while files send asks first.
          </>
        }
      >
        <Variant label="Feedback’s files, with console.log failing once">
          <FeedbackDemo />
        </Variant>
      </Entry>

      <Entry
        name="UploadButton"
        from="@graffiti/ui/UploadButton"
        purpose="The button that sends files, filling behind its label as bytes go. Saving with a sheen once they’re sent, Retry for the ones that failed, and its sent label once everything is in. With waits, files send on their own (an editor’s images) and a click acts once they’re stored."
      >
        <Variant label="Ready">
          <UploadButton uploads={frozen([])} icon={MegaphoneSimpleIcon}>
            Send
          </UploadButton>
        </Variant>
        <Variant label="Sending one file, and several">
          <Group gap="xs">
            <UploadButton uploads={frozen([still("sending", 6 * MB)])}>Send</UploadButton>
            <UploadButton uploads={frozen([...LEFT, still("sending", 6 * MB), still("waiting")])}>
              Send
            </UploadButton>
          </Group>
        </Variant>
        <Variant label="Saving, failed, and sent">
          <Group gap="xs">
            <UploadButton uploads={frozen([still("saving", 14.2 * MB)])}>Send</UploadButton>
            <UploadButton uploads={frozen([still("failed", 3 * MB, "You seem to be offline.")])}>
              Send
            </UploadButton>
            <UploadButton uploads={frozen(LEFT)} sentLabel="Added :cat_vibing:" icon={SmileyIcon}>
              Add emoji
            </UploadButton>
          </Group>
        </Variant>
        <Variant label="Waiting on an editor’s image">
          <UploadButton uploads={frozen([WAITING_IMAGE])} waits size="compact-sm">
            Post
          </UploadButton>
        </Variant>
      </Entry>

      <Entry
        name="UploadNotice"
        from="@graffiti/ui/UploadNotice"
        purpose="Files going on their own while people use the page: how far each is, × to cancel it, and why one failed with Retry. It can be dismissed once none are going. Ones that are already there turn it orange until each is skipped or uploaded anyway, with a FileSummary of the file that’s there."
      >
        <Variant label="On their way">
          <UploadNotice
            uploads={frozen([
              ...LEFT,
              { ...still("sending", 6 * MB), id: "b" },
              { ...still("saving", 14.2 * MB), id: "c" },
              { ...still("waiting"), id: "d" },
            ])}
          />
        </Variant>
        <Variant label="One failed">
          <UploadNotice
            uploads={frozen([...LEFT, still("failed", 3 * MB, "You seem to be offline.")])}
          />
        </Variant>
        <Variant label="One that’s already there">
          <UploadNotice
            uploads={frozen([
              ...LEFT,
              {
                ...still("failed", 0, "Already uploaded"),
                copyOf: { id: "lift", name: "Lift contract" },
              },
            ])}
            place="in Files"
            renderCopy={({ name }) => (
              <FileSummary
                name={
                  <Anchor href="/tools/files/list" inherit c="inherit" underline="always">
                    {name}
                  </Anchor>
                }
                about="Added Dec 22, 2026 by Namey McFakerson"
              />
            )}
          />
        </Variant>
        <Variant label="All in, with where they went">
          <UploadNotice
            uploads={frozen(LEFT)}
            action={
              <Button size="compact-xs" variant="default">
                Show files
              </Button>
            }
          />
        </Variant>
      </Entry>

      <Entry
        name="CornerNotice"
        from="@graffiti/ui/CornerNotice"
        purpose="Holds a notice in the window’s bottom right corner while the page stays usable, or across the bottom of a phone. UpdateNotice and UploadNotice go in it. isOverDialogs keeps it in view over an open dialog or side panel."
      >
        <Variant label="Three files, with console.log failing once">
          <CornerNoticeDemo />
        </Variant>
      </Entry>

      <Entry
        name="AttachmentChip"
        from="@graffiti/ui/AttachmentChip"
        purpose="Given an upload, the chip shows it sending: its ring, how much is sent, Saving, or why it failed with Retry. × cancels while it sends."
      >
        <Variant label="Waiting, sending, saving, failed, and sent">
          <Group gap={6}>
            <AttachmentChip icon={FileTextIcon} name="network.har" upload={still("waiting")} />
            <AttachmentChip
              icon={FileTextIcon}
              name="network.har"
              upload={still("sending", 5.9 * MB)}
              onRemove={() => {}}
            />
            <AttachmentChip
              icon={FileTextIcon}
              name="network.har"
              upload={still("saving", 14.2 * MB)}
            />
            <AttachmentChip
              icon={FileTextIcon}
              name="network.har"
              upload={still("failed", 3 * MB, "Files can be up to 25 MB.")}
              onRetry={() => {}}
              onRemove={() => {}}
            />
            <AttachmentChip icon={FileTextIcon} name="network.har" upload={still("sent")} />
          </Group>
        </Variant>
        <Variant label="Sent ahead of the message it’s for, so it can still be taken off">
          <AttachmentChip
            icon={FileTextIcon}
            name="network.har"
            upload={still("sent")}
            isPending
            onRemove={() => {}}
          />
        </Variant>
        <Variant label="Attached, with its name leading to the file">
          <AttachmentChip icon={FileTextIcon} name="network.har" href="/ui" onRemove={() => {}} />
        </Variant>
      </Entry>

      <Entry
        name="UploadRing"
        from="@graffiti/ui/UploadRing"
        purpose="How far one file is, in the space of an icon: a ring for a number, the spinner when bytes can’t be counted, and a warning when it failed."
      >
        <Variant label="0, 35, and 80 percent, uncounted, and failed">
          <Group gap="md">
            <UploadRing value={0} />
            <UploadRing value={35} />
            <UploadRing value={80} />
            <UploadRing value={null} />
            <UploadRing value={0} failed />
          </Group>
        </Variant>
      </Entry>

      <Entry
        name="FileDropZone"
        from="@graffiti/ui/FileDropZone"
        purpose="Where files are dropped or picked. As files are dragged over it says how many it’ll take, and refuses them when none are the right type, or with together, when any isn’t. It shows its uploads sending. cover wraps an area instead, like a composer, with a veil over it while files are over it."
      >
        <Variant label="Drop or pick images">
          <DropZoneDemo />
        </Variant>
        <Variant label="Files over it, sending, and a file it refused">
          <Stack gap="sm">
            <FileDropZone onFiles={() => {}} action="Upload PDF">
              Send your quote as one PDF
            </FileDropZone>
            <FileDropZone onFiles={() => {}} previewOver={3}>
              Drop files here
            </FileDropZone>
            <FileDropZone onFiles={() => {}} uploads={frozen([...LEFT, still("sending", 6 * MB)])}>
              Drop files here
            </FileDropZone>
            <FileDropZone
              onFiles={() => {}}
              problem="installer.dmg can’t be attached. Feedback takes images, videos, logs, and HAR files."
            >
              Drop files here
            </FileDropZone>
          </Stack>
        </Variant>
      </Entry>

      <Entry
        name="PageDropZone"
        from="@graffiti/ui/PageDropZone"
        purpose="Takes files dropped anywhere in the window, for a page whose main action is an upload, like home. The window gets an outline and a pill says what a drop will do and how many of the files it’ll take, with the page still readable. A FileDropZone on the page keeps its own drops, and nothing is taken while a dialog is open, unless it’s a side panel marked data-takes-page-drops."
      >
        <Variant label="Drop a PDF anywhere">
          <PageDropDemo />
        </Variant>
      </Entry>

      <Entry
        name="PhotoUploadOverlay"
        from="@graffiti/ui/PhotoUploadOverlay"
        purpose="Over a photo or icon being replaced: the new picture dims under its ring, or the spinner and Saving for a fate mutation, and keeps Retry if it failed. A person’s photo, a team’s icon, or an editor’s image."
      >
        <Variant label="Sending, saving, and failed">
          <Group gap="lg">
            <PhotoUploadOverlay upload={still("sending", 8.2 * MB)} onCancel={() => {}}>
              <PreviewFace who="thealexample" size={96} />
            </PhotoUploadOverlay>
            <PhotoUploadOverlay upload={still("saving")}>
              <PreviewFace who="caseycorp" size={96} />
            </PhotoUploadOverlay>
            <PhotoUploadOverlay
              upload={still("failed", 0, "Couldn’t save your photo.")}
              onRetry={() => {}}
            >
              <PreviewFace who="leelorem" size={96} />
            </PhotoUploadOverlay>
            <PhotoUploadOverlay upload={still("saving")}>
              <PreviewFace who="sitamet" size={96} />
            </PhotoUploadOverlay>
          </Group>
        </Variant>
      </Entry>
    </Stack>
  );
}
