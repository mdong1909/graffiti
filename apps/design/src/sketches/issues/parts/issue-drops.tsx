import { useFileUploads } from "@graffiti/client/upload/useFileUploads.ts";
import { DROP_ACCEPT } from "@graffiti/shared/files/file-types.ts";
import { describeIssueDrop } from "@graffiti/shared/issues/describeIssueDrop.ts";
import { CornerNotice } from "@graffiti/ui/CornerNotice";
import { PageDropZone } from "@graffiti/ui/PageDropZone";
import { UploadNotice } from "@graffiti/ui/UploadNotice";
import { Button } from "@mantine/core";
import { Link } from "@void/react";

import { sendNowhere } from "../../files/parts/send-nowhere";

type IssueDropsProps = {
  number: number;
  /** The vendors whose people see the issue. */
  sharedWith: ReadonlyArray<string>;
  onAttach: (name: string) => void;
};

/** Puts files dropped anywhere in the window on the open issue. */
export const IssueDrops = ({ number, sharedWith, onAttach }: IssueDropsProps) => {
  const uploads = useFileUploads({
    send: async (file, context) => {
      const problem = await sendNowhere(file, context);

      if (problem) {
        return problem;
      }

      onAttach(file.name);

      return null;
    },
  });

  return (
    <>
      <PageDropZone
        accept={DROP_ACCEPT}
        onFiles={(files) => {
          if (uploads.summary.stage === "sent") {
            uploads.clear();
          }

          void uploads.add(files);
        }}
        overLabel={(count) => describeIssueDrop({ count, number, sharedWith })}
        refusedLabel="Only PDFs and photos can be uploaded here"
      />
      {uploads.summary.stage !== "idle" && (
        <CornerNotice isOverDialogs>
          <UploadNotice
            uploads={uploads}
            place="in Files"
            action={
              <Button component={Link} href="/tools/files" size="compact-xs" variant="default">
                Show files
              </Button>
            }
          />
        </CornerNotice>
      )}
    </>
  );
};
