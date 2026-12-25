import { StatusPage } from "@graffiti/shell/layouts/StatusPage.tsx";
import { Notice } from "@graffiti/ui/Notice";
import { Button, Group, SegmentedControl, Text } from "@mantine/core";
import {
  CheckCircleIcon,
  ClockIcon,
  DownloadSimpleIcon,
  FileTextIcon,
} from "@phosphor-icons/react";
import { useState } from "react";

import type { SketchInfo } from "../sketch";
import { DOCUMENT } from "./parts/signing-draft";

import classes from "./signed.module.css";

export const sketch: SketchInfo = {
  title: "After signing",
  summary:
    "What a signer sees once they have signed: the logo and a card over the faint plan of the estate from the home page. The switch at the top shows both states and isn’t part of the page.",
  tradeOff:
    "More to look at on a page that only has to say it worked, and a phone shows little of the plan.",
  status: "mirror",
  order: 11,
};

export const Sketch = () => {
  const [progress, setProgress] = useState<Progress>("waiting");

  return (
    <div className={classes.window}>
      <SegmentedControl<Progress>
        size="xs"
        className={classes.switch}
        aria-label="Which state to show"
        value={progress}
        onChange={setProgress}
        data={[
          { value: "waiting", label: "Others still to sign" },
          { value: "done", label: "Everyone has signed" },
        ]}
      />
      <StatusPage
        isOnEstate
        icon={CheckCircleIcon}
        color="positive"
        eyebrow={
          <Group gap={6} wrap="nowrap" maw="100%" c="dimmed">
            <FileTextIcon size={14} aria-hidden />
            <Text size="xs" fw={500} truncate>
              {DOCUMENT.title}
            </Text>
          </Group>
        }
        title="Document Signed"
        actions={
          progress === "done" && (
            <Button size="xs" variant="default" leftSection={<DownloadSimpleIcon size={14} />}>
              Download
            </Button>
          )
        }
      >
        {progress === "waiting" ? (
          <Notice
            tone="info"
            title="Waiting for others to sign"
            icon={ClockIcon}
            className={classes.notice}
          >
            You will receive an email copy of the signed document once everyone has signed.
          </Notice>
        ) : (
          <Notice tone="positive" title="Everyone has signed" className={classes.notice}>
            You will receive an email copy of the signed document.
          </Notice>
        )}
      </StatusPage>
    </div>
  );
};

type Progress = "waiting" | "done";
