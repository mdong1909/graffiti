import { TilesPage } from "@graffiti/shell/layouts/TilesPage.tsx";
import { EstateWordmark } from "@graffiti/ui/EstateWordmark";
import { Box } from "@mantine/core";
import { useState } from "react";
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
  /** A pull all the way down on a phone says they've seen what's here, and asks for what came since. */
  onPulled: () => Promise<void>;
  /** What happened across the estate, given what opens a file here and whether what's new was cleared. */
  children: (openFile: (id: string) => void, isCleared: boolean) => ReactNode;
};

/** The wordmark, then what happened, and the panel with the file that's open. */
export const Home = ({ files, onChanged, onPulled, children }: HomeProps) => {
  const fate = useFateClient();
  const [openId, setOpenId] = useLinkedId(OPEN_FILE_PARAM, ["action"]);
  const [isCleared, setIsCleared] = useState(false);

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
        <EstateWordmark
          onSnapBack={() => {
            setIsCleared(true);
            void onPulled();
          }}
        />

        <Box component="section" aria-label="Activity">
          {children(setOpenId, isCleared)}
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
