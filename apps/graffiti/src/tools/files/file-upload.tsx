import { useFileUploads } from "@graffiti/client/upload/useFileUploads.ts";
import { DROP_ACCEPT } from "@graffiti/shared/files/file-types.ts";
import type { FileUploads } from "@graffiti/shared/upload/fileUploads.ts";
import { CornerNotice } from "@graffiti/ui/CornerNotice";
import { UploadFilesButton } from "@graffiti/ui/files/UploadFilesButton";
import { PageDropZone } from "@graffiti/ui/PageDropZone";
import { UploadNotice } from "@graffiti/ui/UploadNotice";
import { Button } from "@mantine/core";
import { useTimeout } from "@mantine/hooks";
import { Link, useRouter } from "@void/react";
import { createContext, use, useEffect, useEffectEvent, useState } from "react";
import type { ReactNode } from "react";
import { useFateClient } from "react-fate";

import { shouldHideAppFrame } from "../../client/layouts/layout-mode";
import { toHref } from "../../client/url/href";
import { CopiedFile } from "./copied-file";
import { FILES_PATH } from "./paths";
import { findOrSendEstateFile, sendNewEstateFile } from "./send-estate-file";

/** Something on the page that dropped files are put on, once they're in Files. */
export type DropTarget = {
  /** What it's called where a file couldn't be put on it, such as `#12`. */
  name: string;
  /** What a drop will do; `count` is 0 when the browser doesn't say how many files there are. */
  dropLabel: (count: number) => string;
  /** Puts on the file the estate has already when it's the same one, rather than a second copy. */
  takesExisting: boolean;
  /** Rejects when it didn't work. It can be called after the page is gone. */
  attach: (fileId: string) => Promise<void>;
};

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
  const fate = useFateClient();
  const [listeners] = useState(() => new Set<() => void>());
  const [target, setTarget] = useState<DropTarget | null>(null);
  // Where each file was dropped, for people who have moved on by the time it's in.
  const [dropped] = useState(() => new WeakMap<File, { target: DropTarget; fileId?: string }>());

  const uploads = useFileUploads({
    send: async (file, context) => {
      const drop = dropped.get(file);

      if (!drop) {
        return await sendNewEstateFile(fate, file, context);
      }

      // Kept, so trying again after only the attaching failed doesn't upload it twice.
      drop.fileId ??= await findOrSendEstateFile(fate, file, {
        ...context,
        isCopyAllowed: !drop.target.takesExisting,
      });

      if (context.signal.aborted) {
        return null;
      }

      try {
        await drop.target.attach(drop.fileId);
      } catch {
        return `It’s in Files, but couldn’t be attached to ${drop.target.name}`;
      }

      return null;
    },
  });
  const { stage } = uploads.summary;

  const upload = (files: ReadonlyArray<File>) => {
    // A new batch is counted on its own, once the last one has stopped.
    if (stage === "sent" || stage === "failed") {
      for (const { id, copyOf } of uploads.list) {
        // One that's there already still waits for an answer.
        if (!copyOf) {
          uploads.remove(id);
        }
      }
    }

    void uploads.add(files);
  };

  const onDrop = (files: ReadonlyArray<File>) => {
    if (target) {
      for (const file of files) {
        dropped.set(file, { target });
      }
    }

    upload(files);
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
    <EstateUploadsContext value={{ uploads, upload, listeners, setTarget }}>
      {children}

      {takesDrops && (
        <PageDropZone
          accept={DROP_ACCEPT}
          onFiles={onDrop}
          overLabel={target?.dropLabel}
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

  if (
    uploads.summary.stage === "idle" ||
    (uploads.summary.stage === "sent" && shouldHideAppFrame(path))
  ) {
    return null;
  }

  return (
    <CornerNotice isOverDialogs>
      <UploadNotice
        uploads={uploads}
        place="in Files"
        renderCopy={(copyOf) => <CopiedFile copyOf={copyOf} />}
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

/** While the page shows it, files dropped anywhere in the window go on `target`. Memoize it. */
export const useDropTarget = (target: DropTarget) => {
  const { setTarget } = useEstateUploads();

  useEffect(() => {
    setTarget(target);

    return () => setTarget(null);
  }, [setTarget, target]);
};

type UploadedOptions = {
  /** Uploads have stopped and at least one is in. */
  onUploaded: () => void;
  /** The AI has had time to pick their categories. */
  onCategorized: () => void;
};

/** For a page that shows files, to read them again after an upload. */
export const useFilesUploaded = ({ onUploaded, onCategorized }: UploadedOptions) => {
  const { listeners } = useEstateUploads();
  const { start: waitForCategories } = useTimeout(onCategorized, CATEGORIZED_AFTER_MS);
  const listener = useEffectEvent(() => {
    onUploaded();
    waitForCategories();
  });

  useEffect(() => {
    const onStopped = () => listener();

    listeners.add(onStopped);

    return () => {
      listeners.delete(onStopped);
    };
  }, [listeners]);
};

/** Long enough for the AI to have picked the categories of most uploads. */
const CATEGORIZED_AFTER_MS = 8000;

/** Uploads the files picked with it. */
export const FileUploadButton = () => {
  const { upload } = useEstateUploads();

  return <UploadFilesButton onUpload={upload} />;
};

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
  setTarget: (target: DropTarget | null) => void;
} | null>(null);

/** Long enough to read, and to follow its link. */
const SENT_NOTICE_MS = 8000;
