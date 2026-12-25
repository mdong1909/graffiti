import { useListView, useRefetch, useView, useViews } from "react-fate";
import { usePageRequest } from "void-fate/react";
import type { FatePageMode } from "void-fate/react";

import { AppFatePage } from "../../../src/client/fate/app-fate-page";
import { FilesList } from "../../../src/tools/files/files-list";
import {
  FileListView,
  FileView,
  filesRequest,
  FilesPageView,
} from "../../../src/tools/files/views";
import type { Props } from "./index.server";

export default function FilesPage(page: Props) {
  return (
    <AppFatePage {...page} record="files">
      {(mode) => <FilesPageContent mode={mode} />}
    </AppFatePage>
  );
}

const FilesPageContent = ({ mode }: { mode: FatePageMode }) => {
  const { files } = usePageRequest(filesRequest(), { mode });
  const refetch = useRefetch(filesRequest());
  const page = useView(FilesPageView, files);
  const [items = []] = useListView(FileListView, page?.files);
  const rows = useViews(
    FileView,
    items.map(({ node }) => node),
  );

  return (
    <FilesList
      files={rows}
      areas={page?.areas ?? []}
      onChanged={async () => {
        await refetch();
      }}
    />
  );
};
