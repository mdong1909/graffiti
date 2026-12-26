import { TilesPage } from "@graffiti/shell/layouts/TilesPage.tsx";
import { EstateWordmark } from "@graffiti/ui/EstateWordmark";
import { Box } from "@mantine/core";
import type { ReactNode } from "react";
import { useFateClient } from "react-fate";

import { useLinkedId } from "../../client/url/use-linked-id";
import { usePdfViewerWhenIdle } from "../esignature/viewer/use-pdf-viewer-when-idle";
import { useFilesUploaded } from "../files/file-upload";
import { OPEN_FILE_PARAM } from "../files/paths";
import { openFileRequest } from "../files/views";
import type { BriefFileRow } from "../files/views";
import { HomeFile } from "./home-file";

import classes from "./home.module.css";

type HomeProps = {
  /** The ones its posts are about. */
  files: ReadonlyArray<BriefFileRow>;
  /** Something was done to a file, which is news too, so the posts are out of date. */
  onChanged: () => Promise<void>;
  /** What happened across the estate, given what opens a file here. */
  children: (openFile: (id: string) => void) => ReactNode;
};

/** The wordmark, then what happened, and the panel with the file that's open. */
export const Home = ({ files, onChanged, children }: HomeProps) => {
  const fate = useFateClient();
  const [openId, setOpenId] = useLinkedId(OPEN_FILE_PARAM, ["action"]);

  const refreshOpen = async () => {
    if (openId) {
      await fate.request(openFileRequest(openId), { mode: "network-only" });
    }
  };

  useFilesUploaded({
    onUploaded: () => void onChanged(),
    // No post says which categories a file is in.
    onCategorized: () => void refreshOpen(),
  });
  usePdfViewerWhenIdle(files.length > 0);

  return (
    <div className={classes.home}>
      <TilesPage>
        <EstateWordmark />

        <Box component="section" aria-label="Activity">
          {children(setOpenId)}
        </Box>
      </TilesPage>

      {openId && (
        <HomeFile
          key={openId}
          id={openId}
          brief={files.find(({ id }) => id === openId)}
          onChanged={async () => {
            await Promise.all([onChanged(), refreshOpen()]);
          }}
          onClose={() => setOpenId(null)}
        />
      )}
    </div>
  );
};
