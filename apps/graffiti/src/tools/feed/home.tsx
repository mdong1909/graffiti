import { EstateWordmark } from "@graffiti/ui/EstateWordmark";
import { Box } from "@mantine/core";
import type { ReactNode } from "react";

import { FileBrowser } from "../files/file-browser";
import type { CategoryRow, FileRow } from "../files/views";

import classes from "./home.module.css";

type HomeProps = {
  /** With the ones in the trash that the viewer can put back. */
  files: ReadonlyArray<FileRow>;
  categories: ReadonlyArray<CategoryRow>;
  /** A file or its request changed, so the page is out of date. */
  onChanged: () => Promise<void>;
  /** What happened across the estate, given what opens a file here. */
  children: (openFile: (id: string) => void) => ReactNode;
};

/** The wordmark, then what happened. */
export const Home = ({ files, categories, onChanged, children }: HomeProps) => (
  <div className={classes.home}>
    <FileBrowser files={files} categories={categories} shown={[]} onChanged={onChanged}>
      {({ openFile }) => (
        <>
          <EstateWordmark />

          <Box component="section" aria-label="Activity">
            {children(openFile)}
          </Box>
        </>
      )}
    </FileBrowser>
  </div>
);
