import type { FileCopyOf } from "@graffiti/shared/upload/fileUploads.ts";
import { formatDay } from "@graffiti/shared/utils/format-day.ts";
import { FileSummary } from "@graffiti/ui/files/FileSummary";
import { Anchor } from "@mantine/core";
import { Link } from "@void/react";
import { useEffect, useState } from "react";
import { useFateClient } from "react-fate";

import { toHref } from "../../client/url/href";
import { getFilePicture } from "./file-picture";
import { formatFilePath } from "./paths";
import { BriefFileView, briefFileRequest } from "./views";
import type { BriefFileRow } from "./views";

/** The file that a picked one is a copy of. Its name and link are there before the rest is in, and if that fails. */
export const CopiedFile = ({ copyOf: { id, name } }: { copyOf: FileCopyOf }) => {
  const file = useBriefFile(id);

  return (
    <FileSummary
      picture={file && !file.lockedUntil && getFilePicture(file)}
      name={
        <Anchor
          component={Link}
          href={toHref(formatFilePath(id))}
          inherit
          c="inherit"
          underline="always"
        >
          {name}
        </Anchor>
      }
      about={file && `Added ${formatDay(file.addedOn)} by ${file.addedBy ?? "someone"}`}
    />
  );
};

/** Read by hand, so a notice over every page neither suspends nor breaks it. */
const useBriefFile = (id: string) => {
  const fate = useFateClient();
  const [file, setFile] = useState<BriefFileRow | null>(null);

  useEffect(() => {
    let isCurrent = true;

    const read = async () => {
      const { file: found } = await fate.request(briefFileRequest(id));
      const answer = found && (await fate.readView(BriefFileView, found));

      if (isCurrent && answer) {
        setFile(answer.data);
      }
    };

    read().catch(() => undefined);

    return () => {
      isCurrent = false;
    };
  }, [fate, id]);

  return file;
};
