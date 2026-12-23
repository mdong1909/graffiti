import { Notice } from "@graffiti/ui/Notice";
import { Button } from "@mantine/core";
import { SignatureIcon } from "@phosphor-icons/react";

import type { SketchInfo } from "../sketch";
import { FilesPage } from "./parts/files-page";

export const sketch: SketchInfo = {
  title: "One line above the list",
  summary:
    "Uploads, drafts and contracts in one list. A line says how many files wait for your signature, and Show them searches for those.",
  tradeOff:
    "Closest to today’s Files page, but it takes two clicks to reach what you have to sign.",
  alternativesFor: "Files and signing in one list",
  status: "proposed",
  order: 2,
};

export const Sketch = () => (
  <FilesPage
    renderLead={({ waiting, onSearch }) =>
      waiting.length > 0 && (
        <Notice
          tone="info"
          icon={SignatureIcon}
          action={
            <Button size="compact-sm" variant="default" onClick={() => onSearch("waiting for you")}>
              Show them
            </Button>
          }
        >
          {waiting.length === 1
            ? "1 file is waiting for your signature"
            : `${waiting.length} files are waiting for your signature`}
        </Notice>
      )
    }
  />
);
