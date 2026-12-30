import { useFreshRead } from "@graffiti/client/fate/useFreshRead.ts";
import { FileDetailsWaiting } from "@graffiti/ui/files/FileDetailsWaiting";
import { useMemo } from "react";
import { useListView, useView, useViews } from "react-fate";

import { OpenFile } from "../files/open-file";
import {
  CategoriesPageView,
  CategoryListView,
  CategoryView,
  FileView,
  openFileRequest,
} from "../files/views";
import type { BriefFileRow } from "../files/views";

type HomeFileProps = {
  id: string;
  /** What its post says of it, to open on at once. Left out for a linked file that's on none of them. */
  brief: BriefFileRow | undefined;
  onChanged: () => Promise<void>;
  /** Left out at the first and last file of its post. */
  onPrevious: (() => void) | undefined;
  onNext: (() => void) | undefined;
  onClose: () => void;
};

/** The panel with a file opened on home, which has only what its posts show of a file until one is opened. */
export const HomeFile = ({ id, brief, onChanged, onPrevious, onNext, onClose }: HomeFileProps) => {
  const request = useMemo(() => openFileRequest(id), [id]);
  const { cached, state, retry } = useFreshRead(request);
  const details = useView(FileView, cached?.file ?? null);
  const page = useView(CategoriesPageView, cached?.files ?? null);
  const [categoryItems = []] = useListView(CategoryListView, page?.categories);
  const categories = useViews(
    CategoryView,
    categoryItems.map(({ node }) => node),
  );

  // Once it's read, one without details is gone, whatever its post still says.
  const file = details ?? (state === "done" ? null : brief);

  if (!file || file.deletedOn !== null) {
    return null;
  }

  return (
    <OpenFile
      file={file}
      details={details}
      waiting={<FileDetailsWaiting hasFailed={state === "failed"} onRetry={() => void retry()} />}
      categories={categories}
      isBehindDialog={false}
      onChanged={onChanged}
      onPrevious={onPrevious}
      onNext={onNext}
      onClose={onClose}
    />
  );
};
