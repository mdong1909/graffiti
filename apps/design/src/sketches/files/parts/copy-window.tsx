import { summarize } from "@graffiti/shared/upload/fileUploads.ts";
import type { FileUpload, FileUploads } from "@graffiti/shared/upload/fileUploads.ts";
import { Group, SegmentedControl, Stack } from "@mantine/core";
import { useState } from "react";
import type { ReactNode } from "react";

import { ESTATE_FILES } from "./estate-files";
import type { EstateFile } from "./estate-files";
import { FilesView } from "./files-view";

/** One that was picked and is in Files already. */
export type Copy = {
  upload: FileUpload;
  file: EstateFile;
};

export type CopyUploads = Pick<FileUploads, "list" | "summary" | "retry" | "remove" | "clear">;

type CopyWindowProps = {
  /** Over the page. */
  renderAnswer: (uploads: CopyUploads, copies: ReadonlyArray<Copy>) => ReactNode;
  /** In the page, above the files. */
  renderInPage?: (uploads: CopyUploads, copies: ReadonlyArray<Copy>) => ReactNode;
};

/** Files, just after uploading some it has already. Nothing is uploaded. */
export const CopyWindow = ({ renderAnswer, renderInPage }: CopyWindowProps) => {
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

  const copies = list.flatMap((upload) => {
    const file = PICKED.find(({ id }) => id === upload.copyOf?.id);

    return file ? [{ upload, file }] : [];
  });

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
        notice={renderInPage?.(uploads, copies)}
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
      {renderAnswer(uploads, copies)}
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
