import { summarize } from "@graffiti/shared/upload/fileUploads.ts";
import type { FileUpload, FileUploads } from "@graffiti/shared/upload/fileUploads.ts";
import { CornerNotice } from "@graffiti/ui/CornerNotice";
import { UploadNotice } from "@graffiti/ui/UploadNotice";
import { Group, SegmentedControl, Stack } from "@mantine/core";
import { useState } from "react";

import { CopiedFile } from "./copied-file";
import { ESTATE_FILES } from "./estate-files";
import { FilesView } from "./files-view";

type CopyUploads = Pick<FileUploads, "list" | "summary" | "retry" | "remove" | "clear">;

/** Files, just after uploading some it has already. Nothing is uploaded. */
export const CopyWindow = () => {
  const [scene, setScene] = useState<Scene>("one");
  const [list, setList] = useState(SCENES.one);

  const show = (next: Scene) => {
    setScene(next);
    setList(SCENES[next]);
  };

  const uploads: CopyUploads = {
    list,
    summary: summarize(list),
    retry: (id) =>
      setList((every) => every.map((upload) => (upload.id === id ? markSent(upload) : upload))),
    remove: (id) => setList((every) => every.filter((upload) => upload.id !== id)),
    clear: () => setList([]),
  };

  return (
    <Stack gap="sm">
      <Group p="md">
        <SegmentedControl
          size="xs"
          aria-label="What was uploaded"
          value={scene}
          onChange={show}
          data={[
            { value: "one", label: "One copy" },
            { value: "several", label: "Two copies of three" },
          ]}
        />
      </Group>
      <FilesView
        place="files"
        files={ESTATE_FILES}
        searched=""
        hasTrash={false}
        onOpen={doNothing}
        onAction={doNothing}
        onUpload={() => show(scene)}
        onOpenTrash={doNothing}
        onClearSearch={doNothing}
      />
      {list.length > 0 && (
        <CornerNotice isOverDialogs>
          <UploadNotice
            uploads={uploads}
            place="in Files"
            renderCopy={({ id }) =>
              PICKED.filter((file) => file.id === id).map((file) => (
                <CopiedFile key={file.id} file={file} onOpen={doNothing} />
              ))
            }
          />
        </CornerNotice>
      )}
    </Stack>
  );
};

const doNothing = () => undefined;

const markSent = (upload: FileUpload): FileUpload => ({
  ...upload,
  stage: "sent",
  error: null,
  copyOf: undefined,
});

const PICKED = ESTATE_FILES.filter(
  ({ photo, isLocked, opensOn }) => photo === undefined && !isLocked && opensOn === undefined,
).slice(0, 2);

const makeUpload = (id: string, name: string): FileUpload => ({
  id,
  file: new File([], name),
  stage: "sent",
  sentBytes: 0,
  totalBytes: 0,
  percent: null,
  error: null,
});

const COPIES = PICKED.map(({ id, name }): FileUpload => ({
  ...makeUpload(id, `${name} (1).pdf`),
  stage: "failed",
  error: "Already uploaded",
  copyOf: { id, name },
}));

const SCENES = {
  one: COPIES.slice(0, 1),
  several: [makeUpload("new", "Pool cleaning quote.pdf"), ...COPIES],
} satisfies Record<string, ReadonlyArray<FileUpload>>;

type Scene = keyof typeof SCENES;
