import { Button } from "@graffiti/ui/primitives/button";
import { StatusPage } from "@graffiti/ui/primitives/centered-page";
import { ControlNote } from "@graffiti/ui/primitives/control-note";
import { CheckCircleIcon, FlagIcon } from "@phosphor-icons/react";
import { useState } from "react";

import { reportSender } from "~/tools/esignature/signing/sign-routes";

import type { Props } from "./index.server";

export default function ReportSenderPage({ token }: Props) {
  const [isReported, setIsReported] = useState(false);

  const [isPending, setIsPending] = useState(false);

  const [hasReportFailed, setHasReportFailed] = useState(false);

  const onReportClick = async () => {
    setIsPending(true);
    setHasReportFailed(false);

    try {
      await reportSender(token);

      setIsReported(true);
    } catch {
      setHasReportFailed(true);
    } finally {
      setIsPending(false);
    }
  };

  if (isReported) {
    return (
      <StatusPage icon={CheckCircleIcon} color="positive" role="status" title="Sender reported">
        Thank you for letting us know, we have flagged this sender for review.
      </StatusPage>
    );
  }

  return (
    <StatusPage
      icon={FlagIcon}
      color="red"
      title="Report this sender?"
      actions={
        <Button type="button" size="sm" loading={isPending} onClick={() => void onReportClick()}>
          Report sender
        </Button>
      }
      footer={
        hasReportFailed && (
          <ControlNote>
            We were unable to report this sender at this time. Please try again later.
          </ControlNote>
        )
      }
    >
      If you did not expect this email or believe it is spam, you can report the sender to our team
      for review.
    </StatusPage>
  );
}
