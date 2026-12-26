import { DocumentStatus } from "@graffiti/shared/records/enums.ts";
import { StatusPage } from "@graffiti/shell/layouts/StatusPage.tsx";
import { Notice } from "@graffiti/ui/Notice";
import { Button } from "@mantine/core";
import { CheckCircleIcon, ClockIcon } from "@phosphor-icons/react";
import { Link } from "@void/react";
import { useEffect, useState } from "react";
import { match } from "ts-pattern";

import { useOptionalSession } from "~/client/auth/session";
import { toHref } from "~/client/url/href";
import { DocumentSigningAuthPageView } from "~/tools/esignature/signing/auth/document-signing-auth-page";
import { fetchSigningStatus } from "~/tools/esignature/signing/sign-routes";
import { SignedPdfButton } from "~/tools/esignature/signing/signed-pdf-button";
import { SigningDocumentName } from "~/tools/esignature/signing/signing-document-name";

import type { Props } from "./complete.server";

import classes from "~/tools/esignature/signing/signing-complete-page.module.css";

export default function CompletedSigningPage(props: Props) {
  if (!props.isDocumentAccessValid) {
    return <DocumentSigningAuthPageView reason={props.reason} />;
  }

  return <CompletedSigning {...props} />;
}

type AllowedProps = Extract<Props, { isDocumentAccessValid: true }>;

const CompletedSigning = (props: AllowedProps) => {
  const { sessionData } = useOptionalSession();
  const user = sessionData?.user;

  const { document, recipient, returnToHomePath } = props;

  const isCancelled = document.status === DocumentStatus.CANCELLED || document.deletedAt !== null;

  const signingStatus = useSigningStatus(recipient.token, props.signingStatus);

  return (
    <StatusPage
      isOnEstate
      icon={CheckCircleIcon}
      color="positive"
      eyebrow={<SigningDocumentName title={document.title} />}
      title="Document Signed"
      actions={
        <>
          {(signingStatus === "COMPLETED" || signingStatus === "PROCESSING") && (
            <SignedPdfButton
              envelopeItem={document.envelopeItems[0]}
              token={recipient.token}
              isReady={signingStatus === "COMPLETED"}
            />
          )}

          {user && (
            <Button
              size="xs"
              variant="subtle"
              color="gray"
              component={Link}
              href={toHref(returnToHomePath)}
            >
              Go Back Home
            </Button>
          )}
        </>
      }
    >
      {match({ status: signingStatus, isCancelled })
        .with({ status: "COMPLETED" }, () => (
          <Notice tone="positive" title="Everyone has signed" className={classes.notice}>
            Download the signed PDF here. We’ll email you a copy too.
          </Notice>
        ))
        .with({ status: "PROCESSING" }, () => (
          <Notice tone="info" title="Preparing your PDF" running className={classes.notice}>
            Everyone has signed. You can download the signed PDF here in a moment, and we’ll email
            you a copy.
          </Notice>
        ))
        .with({ isCancelled: false }, () => (
          <Notice
            tone="info"
            title="Waiting for others to sign"
            icon={ClockIcon}
            className={classes.notice}
          >
            You will receive an email copy of the signed document once everyone has signed.
          </Notice>
        ))
        .otherwise(() => (
          <Notice
            tone="warning"
            title="Document no longer available to sign"
            className={classes.notice}
          >
            This document has been cancelled by the owner and is no longer available for others to
            sign.
          </Notice>
        ))}
    </StatusPage>
  );
};

const POLL_MS = {
  // Waiting on people, which can take days.
  PENDING: 3000,
  // Waiting on the sealed PDF, which takes seconds.
  PROCESSING: 1000,
};

type SigningStatus = Awaited<ReturnType<typeof fetchSigningStatus>>;

/**
 * The document's signing status, polled from `/api/sign/:token/status` until it's final.
 */
const useSigningStatus = (token: string, initialStatus: SigningStatus) => {
  const [status, setStatus] = useState(initialStatus);

  useEffect(() => {
    if (status === "COMPLETED" || status === "REJECTED") {
      return;
    }

    let isCurrent = true;

    const interval = setInterval(() => {
      fetchSigningStatus(token)
        .then((nextStatus) => {
          if (isCurrent) {
            setStatus(nextStatus);
          }
        })
        .catch(() => {
          // A failed poll keeps the last status; the next one tries again.
        });
    }, POLL_MS[status]);

    return () => {
      isCurrent = false;
      clearInterval(interval);
    };
  }, [token, status]);

  return status;
};
