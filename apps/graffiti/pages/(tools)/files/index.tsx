import { useHead } from "@void/react";
import type { FatePageMode } from "void-fate/react";
import type { PageClientProps } from "void/routes";

import { AppFatePage } from "../../../src/client/fate/app-fate-page";
import { NAVIGATED_PAGE } from "../../../src/shared/fate-page";
import { FilesList } from "../../../src/tools/files/files-list";
import { useFilesPage } from "../../../src/tools/files/use-files-page";
import { filesPageRequests } from "../../../src/tools/files/views";
import type { Props } from "./index.server";

export const prefetch = filesPageRequests.prefetch();

export const clientProps: PageClientProps<"/files"> = () => NAVIGATED_PAGE;

export default function FilesPage(page: Props) {
  useHead({ title: "Files" });

  return (
    <AppFatePage {...page} record="files">
      {(mode) => <FilesContent mode={mode} />}
    </AppFatePage>
  );
}

const FilesContent = ({ mode }: { mode: FatePageMode }) => {
  const { files, categories, filesEmail, refetch } = useFilesPage(mode);

  return (
    <FilesList
      files={files}
      categories={categories}
      filesEmail={filesEmail}
      onChanged={async () => {
        await refetch();
      }}
    />
  );
};
