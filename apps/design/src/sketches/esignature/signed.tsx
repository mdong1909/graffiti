import { StatusPage } from "@graffiti/shell/layouts/StatusPage.tsx";
import { Notice } from "@graffiti/ui/Notice";
import { Button, Group, SegmentedControl, Text } from "@mantine/core";
import {
  XCircleIcon,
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
    "What a signer sees once they have signed: the logo and a card over the faint plan of the estate from the home page. The switch at the top shows each state and isn’t part of the page.",
  tradeOff:
    "More to look at on a page that only has to say it worked, and a phone shows little of the plan.",
  status: "mirror",
  order: 11,
};

export const Sketch = () => {
  const [progress, setProgress] = useState<Progress>("waiting");

  const declined = progress === "declined";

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
          { value: "preparing", label: "Preparing the PDF" },
          { value: "done", label: "Everyone has signed" },
          { value: "declined", label: "Declined" },
        ]}
      />
      <StatusPage
        isOnEstate
        icon={declined ? XCircleIcon : CheckCircleIcon}
        color={declined ? "gray" : "positive"}
        eyebrow={
          <Group gap={6} wrap="nowrap" maw="100%" c="dimmed">
            <FileTextIcon size={14} aria-hidden />
            <Text size="xs" fw={500} truncate>
              {DOCUMENT.title}
            </Text>
          </Group>
        }
        title={declined ? "Signing stopped" : "Document Signed"}
        actions={
          !declined &&
          progress !== "waiting" && (
            <Button
              size="xs"
              disabled={progress === "preparing"}
              leftSection={<DownloadSimpleIcon size={14} />}
            >
              Download PDF
            </Button>
          )
        }
      >
        {declined && (
          <Notice tone="warning" title="A signer declined" className={classes.notice}>
            This request is closed. Contact the sender if you need a new request.
          </Notice>
        )}
        {progress === "waiting" && (
          <Notice
            tone="info"
            title="Waiting for others to sign"
            icon={ClockIcon}
            className={classes.notice}
          >
            You will receive an email copy of the signed document once everyone has signed.
          </Notice>
        )}

        {progress === "preparing" && (
          <Notice tone="info" title="Preparing your PDF" running className={classes.notice}>
            Everyone has signed. You can download the signed PDF here in a moment, and we’ll email
            you a copy.
          </Notice>
        )}

        {progress === "done" && (
          <Notice tone="positive" title="Everyone has signed" className={classes.notice}>
            Download the signed PDF here. We’ll email you a copy too.
          </Notice>
        )}
      </StatusPage>
    </div>
  );
};

type Progress = "waiting" | "preparing" | "done" | "declined";
