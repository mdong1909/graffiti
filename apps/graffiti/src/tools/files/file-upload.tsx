import { useFileUploads } from "@graffiti/client/upload/useFileUploads.ts";
import { DROP_ACCEPT, UPLOAD_ACCEPT } from "@graffiti/shared/files/file-types.ts";
import type { FileUploads } from "@graffiti/shared/upload/fileUploads.ts";
import { sendFile } from "@graffiti/shared/upload/sendFile.ts";
import { CornerNotice } from "@graffiti/ui/CornerNotice";
import { PageDropZone } from "@graffiti/ui/PageDropZone";
import { UploadNotice } from "@graffiti/ui/UploadNotice";
import { ActionIcon, Button, FileButton } from "@mantine/core";
import { UploadSimpleIcon } from "@phosphor-icons/react";
import { Link, useRouter } from "@void/react";
import { createContext, use, useEffect, useEffectEvent, useState } from "react";
import type { ReactNode } from "react";
import { z } from "zod";

import { toHref } from "../../client/url/href";
import { FILES_PATH } from "./paths";
import { readUpload } from "./read-upload";

type EstateUploadsProps = {
  /** Files can be dropped anywhere in the window. */
  takesDrops: boolean;
  children: ReactNode;
};

/**
 * Sends PDFs and photos to the estate's files from any signed-in page. It is around the pages, so an upload goes on while people
 * move between them. `EstateUploadsNotice` says how far they are.
 */
export const EstateUploads = ({ takesDrops, children }: EstateUploadsProps) => {
  const [listeners] = useState(() => new Set<() => void>());
  const uploads = useFileUploads({ send: sendEstateFile });
  const { stage } = uploads.summary;

  const upload = (files: ReadonlyArray<File>) => {
    // A new batch is counted on its own, once the last one has stopped.
    if (stage === "sent" || stage === "failed") {
      uploads.clear();
    }

    void uploads.add(files);
  };

  const onStopped = useEffectEvent(() => {
    if (uploads.summary.sentFiles > 0) {
      for (const listener of listeners) {
        listener();
      }
    }
  });

  useEffect(() => {
    if (stage === "sent" || stage === "failed") {
      onStopped();
    }
  }, [stage]);

  const { clear } = uploads;

  // A failed one stays until it's dismissed.
  useEffect(() => {
    if (stage !== "sent") {
      return;
    }

    const timer = setTimeout(clear, SENT_NOTICE_MS);

    return () => clearTimeout(timer);
  }, [stage, clear]);

  return (
    <EstateUploadsContext value={{ uploads, upload, listeners }}>
      {children}

      {takesDrops && (
        <PageDropZone
          accept={DROP_ACCEPT}
          onFiles={upload}
          refusedLabel="Only PDFs and photos can be uploaded here"
        />
      )}
    </EstateUploadsContext>
  );
};

/** How far the uploads are, in the corner. It goes inside the app's frame, which says how tall its tab bar is. */
export const EstateUploadsNotice = () => {
  const { path } = useRouter();
  const { uploads } = useEstateUploads();

  if (uploads.summary.stage === "idle") {
    return null;
  }

  return (
    <CornerNotice isOverDialogs>
      <UploadNotice
        uploads={uploads}
        action={
          path !== FILES_PATH && (
            <Button component={Link} href={toHref(FILES_PATH)} size="compact-xs" variant="default">
              Show files
            </Button>
          )
        }
      />
    </CornerNotice>
  );
};

/** Runs when uploads have stopped and at least one is in, for a page that lists files. */
export const useFilesUploaded = (onUploaded: () => void) => {
  const { listeners } = useEstateUploads();
  const listener = useEffectEvent(onUploaded);

  useEffect(() => {
    const onStopped = () => listener();

    listeners.add(onStopped);

    return () => {
      listeners.delete(onStopped);
    };
  }, [listeners]);
};

/** Picks PDFs and photos to upload. On a phone it is an icon. */
export const FileUploadButton = () => {
  const { upload } = useEstateUploads();

  return (
    <FileButton multiple accept={UPLOAD_ACCEPT} onChange={upload}>
      {({ onClick }) => (
        <>
          <Button
            visibleFrom="xs"
            size="compact-sm"
            leftSection={<UploadSimpleIcon size={14} />}
            onClick={onClick}
          >
            Upload
          </Button>
          <ActionIcon
            hiddenFrom="xs"
            size="lg"
            variant="filled"
            color="var(--mantine-primary-color-filled)"
            aria-label="Upload"
            onClick={onClick}
          >
            <UploadSimpleIcon size={18} />
          </ActionIcon>
        </>
      )}
    </FileButton>
  );
};

const sendEstateFile: Parameters<typeof useFileUploads>[0]["send"] = async (
  file,
  { signal, progress },
) => {
  await sendFile("/api/files/upload", {
    file,
    attachments: await readUpload(file),
    signal,
    progress,
    answer: ZUploadAnswerSchema,
  });
};

const ZUploadAnswerSchema = z.object({
  id: z.string(),
});

const useEstateUploads = () => {
  const value = use(EstateUploadsContext);

  if (!value) {
    throw new Error("Files are uploaded inside EstateUploads");
  }

  return value;
};

const EstateUploadsContext = createContext<{
  uploads: FileUploads;
  upload: (files: ReadonlyArray<File>) => void;
  /** Told when uploads have stopped and at least one is in. */
  listeners: Set<() => void>;
} | null>(null);

/** Long enough to read, and to follow its link. */
const SENT_NOTICE_MS = 8000;
