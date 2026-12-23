import { CountBadge } from "@graffiti/ui/CountBadge";
import { Group, ScrollArea, SegmentedControl } from "@mantine/core";
import { useState } from "react";

import type { SketchInfo } from "../sketch";
import { getFileStatus, isWaitingForYou } from "./parts/estate-files";
import type { EstateFile } from "./parts/estate-files";
import { FilesPage } from "./parts/files-page";

export const sketch: SketchInfo = {
  title: "Tabs over the list",
  summary:
    "The same list, cut by where each file is: all, waiting for you, out for signature, drafts, and contracts.",
  tradeOff:
    "Every stage is one click away, at the cost of a row of controls that council members mostly won’t use.",
  alternativesFor: "Files and signing in one list",
  status: "proposed",
  order: 3,
};

export const Sketch = () => {
  const [stage, setStage] = useState<Stage>("all");

  return (
    <FilesPage
      isShown={STAGES[stage].isIn}
      renderLead={({ waiting }) => (
        <ScrollArea type="never">
          <SegmentedControl<Stage>
            size="xs"
            aria-label="Which files"
            data={STAGE_KEYS.map((value) => ({
              value,
              label: (
                <Group gap={6} wrap="nowrap" justify="center">
                  {STAGES[value].label}
                  <CountBadge count={value === "waiting" ? waiting.length : 0} tone="warning" />
                </Group>
              ),
            }))}
            value={stage}
            onChange={setStage}
          />
        </ScrollArea>
      )}
    />
  );
};

type Stage = (typeof STAGE_KEYS)[number];

const STAGE_KEYS = ["all", "waiting", "out", "drafts", "contracts"] as const;

const STAGES: Record<Stage, { label: string; isIn: (file: EstateFile) => boolean }> = {
  all: { label: "All", isIn: () => true },
  waiting: { label: "Waiting for you", isIn: isWaitingForYou },
  out: { label: "Out for signature", isIn: ({ signing }) => signing?.status === "sent" },
  drafts: { label: "Drafts", isIn: ({ signing }) => signing?.status === "draft" },
  contracts: {
    label: "Contracts",
    isIn: (file) => ["Ongoing", "Ended"].includes(getFileStatus(file)?.label ?? ""),
  },
};
