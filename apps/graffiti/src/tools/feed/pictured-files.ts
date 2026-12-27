import { readFilePath } from "../files/paths";
import type { BriefFileRow } from "../files/views";
import type { FeedPostRow } from "./views";

/** The files a post shows pictures of, in the order its events name them. */
export const findPicturedFiles = <
  File extends Pick<BriefFileRow, "id" | "deletedOn" | "hasPreview">,
>(
  events: FeedPostRow["events"],
  files: ReadonlyArray<File>,
) =>
  [...new Set(events.flatMap(({ href }) => (href && readFilePath(href)) || []))].flatMap(
    (id) =>
      files.find((each) => each.id === id && each.deletedOn === null && each.hasPreview) ?? [],
  );
