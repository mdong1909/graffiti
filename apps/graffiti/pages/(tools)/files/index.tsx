import { useListView, useView, useViews } from "react-fate";
import { usePageRequest } from "void-fate/react";
import type { FatePageMode } from "void-fate/react";

import { AppFatePage } from "../../../src/client/fate/app-fate-page";
import { FilesList } from "../../../src/tools/files/files-list";
import {
  FiledDocumentListView,
  FiledDocumentView,
  filesRequest,
  FilesPageView,
  toFiledContract,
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
  const page = useView(FilesPageView, files);
  const [items = []] = useListView(FiledDocumentListView, page?.documents);
  const documents = useViews(
    FiledDocumentView,
    items.map(({ node }) => node),
  );

  return <FilesList contracts={documents.map(toFiledContract)} areas={page?.areas ?? []} />;
};
