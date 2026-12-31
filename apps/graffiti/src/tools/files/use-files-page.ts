import { useListView, useRefetch, useView, useViews } from "react-fate";
import { usePageRequest } from "void-fate/react";
import type { FatePageMode } from "void-fate/react";

import {
  CategoryListView,
  CategoryView,
  FileListView,
  filesRequest,
  FilesPageView,
  FileView,
} from "./views";

/** The team's files and categories, for a page whose loader asked for `filesRequest`. */
export const useFilesPage = (mode: FatePageMode) => {
  const { files } = usePageRequest(filesRequest(), { mode });
  const refetch = useRefetch(filesRequest());
  const page = useView(FilesPageView, files);
  const [fileItems = []] = useListView(FileListView, page?.files);
  const [categoryItems = []] = useListView(CategoryListView, page?.categories);

  return {
    files: useViews(
      FileView,
      fileItems.map(({ node }) => node),
    ),
    categories: useViews(
      CategoryView,
      categoryItems.map(({ node }) => node),
    ),
    filesEmail: page?.filesEmail ?? null,
    refetch,
  };
};
