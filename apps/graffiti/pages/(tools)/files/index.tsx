import type { FatePageMode } from "void-fate/react";

import { AppFatePage } from "../../../src/client/fate/app-fate-page";
import { FilesList } from "../../../src/tools/files/files-list";
import { useFilesPage } from "../../../src/tools/files/use-files-page";
import { filesPageRequests } from "../../../src/tools/files/views";
import type { Props } from "./index.server";

export const prefetch = filesPageRequests.prefetch();

export default function FilesPage(page: Props) {
  return (
    <AppFatePage {...page} record="files">
      {(mode) => <FilesContent mode={mode} />}
    </AppFatePage>
  );
}

const FilesContent = ({ mode }: { mode: FatePageMode }) => {
  const { files, categories, refetch } = useFilesPage(mode);

  return (
    <FilesList
      files={files}
      categories={categories}
      onChanged={async () => {
        await refetch();
      }}
    />
  );
};
