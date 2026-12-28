import { CornerNotice } from "@graffiti/ui/CornerNotice";
import { UploadNotice } from "@graffiti/ui/UploadNotice";
import { Button, Text } from "@mantine/core";
import { WarningIcon } from "@phosphor-icons/react";
import type { ReactNode } from "react";

import { CopyFace } from "./copy-face";
import type { Copy, CopyUploads } from "./copy-window";

import classes from "./copy-warning.module.css";

type CopyWarningProps = {
  uploads: CopyUploads;
  copies: ReadonlyArray<Copy>;
  /** Over the page, rather than part of it. */
  isFloating?: boolean;
};

/** An orange card that stays until each copy is answered, while the page stays usable. */
export const CopyWarning = ({ uploads, copies, isFloating = false }: CopyWarningProps) => {
  const isOne = copies.length === 1;
  const { sentFiles } = uploads.summary;

  return (
    <section
      className={classes.card}
      role="alert"
      aria-label="Already in Files"
      data-floating={isFloating || undefined}
    >
      <div className={classes.title}>
        <WarningIcon size={20} weight="fill" aria-hidden />
        <Text fw={600} size="sm">
          {isOne ? "This file is already in Files" : `${copies.length} files are already in Files`}
        </Text>
      </div>
      <div className={classes.copies}>
        {copies.map(({ upload, file }) => (
          <div key={upload.id} className={classes.copy}>
            <CopyFace file={file} href="/tools/files/list" />
            <div className={classes.answers}>
              <Button
                size="xs"
                variant="default"
                aria-label={`Upload anyway, ${file.name}`}
                onClick={() => uploads.retry(upload.id)}
              >
                Upload anyway
              </Button>
              <Button
                size="xs"
                aria-label={`Skip ${file.name}`}
                onClick={() => uploads.remove(upload.id)}
              >
                Skip
              </Button>
            </div>
          </div>
        ))}
        {sentFiles > 0 && (
          <Text size="xs" c="dimmed">
            {`${sentFiles} other ${sentFiles === 1 ? "file" : "files"} uploaded`}
          </Text>
        )}
      </div>
    </section>
  );
};

/** What's left once every copy is answered: the usual notice, for the files that were sent. */
export const SentNotice = ({ uploads }: { uploads: CopyUploads }) =>
  uploads.list.length > 0 && (
    <CornerNotice isOverDialogs>
      <UploadNotice uploads={uploads} />
    </CornerNotice>
  );

/** Holds the warning in the middle of the window's top, under the header. */
export const TopNotice = ({ children }: { children: ReactNode }) => (
  <div className={classes.top}>{children}</div>
);
