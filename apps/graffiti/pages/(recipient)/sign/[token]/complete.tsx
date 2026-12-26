import { useRefreshWhileVisible } from "@graffiti/client/useRefreshWhileVisible.ts";
import { ONE_SECOND } from "@graffiti/shared/constants/time.ts";
import type { TSigningStatus } from "@graffiti/shared/types/signing/recipient-signing.ts";
import { StatusPage } from "@graffiti/shell/layouts/StatusPage.tsx";
import { Notice } from "@graffiti/ui/Notice";
import { Button } from "@mantine/core";
import { XCircleIcon, CheckCircleIcon, ClockIcon } from "@phosphor-icons/react";
import { Link } from "@void/react";
import { useState } from "react";
import { match } from "ts-pattern";

import { useOptionalSession } from "~/client/auth/session";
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

  const { token, title, envelopeItem } = props;

  const signingStatus = useSigningStatus(token, props.signingStatus);

  const declined = signingStatus === "REJECTED";

  return (
    <StatusPage
      isOnEstate
      icon={declined ? XCircleIcon : CheckCircleIcon}
      color={declined ? "gray" : "positive"}
      eyebrow={<SigningDocumentName title={title} />}
      title={declined ? "Signing stopped" : "Document Signed"}
      actions={
        <>
          {(signingStatus === "COMPLETED" || signingStatus === "PROCESSING") && (
            <SignedPdfButton
              envelopeItem={envelopeItem}
              token={token}
              isReady={signingStatus === "COMPLETED"}
            />
          )}

          {user && (
            <Button size="xs" variant="subtle" color="gray" component={Link} href="/">
              Go Back Home
            </Button>
          )}
        </>
      }
    >
      {match(signingStatus)
        .with("COMPLETED", () => (
          <Notice tone="positive" title="Everyone has signed" className={classes.notice}>
            Download the signed PDF here. We’ll email you a copy too.
          </Notice>
        ))
        .with("PROCESSING", () => (
          <Notice tone="info" title="Preparing your PDF" running className={classes.notice}>
            Everyone has signed. You can download the signed PDF here in a moment, and we’ll email
            you a copy.
          </Notice>
        ))
        .with("REJECTED", () => (
          <Notice tone="warning" title="A signer declined" className={classes.notice}>
            This request is closed. Contact the sender if you need a new request.
          </Notice>
        ))
        .with("PENDING", () => (
          <Notice
            tone="info"
            title="Waiting for others to sign"
            icon={ClockIcon}
            className={classes.notice}
          >
            You will receive an email copy of the signed document once everyone has signed.
          </Notice>
        ))
        .with("CANCELLED", () => (
          <Notice
            tone="warning"
            title="Document no longer available to sign"
            className={classes.notice}
          >
            This document has been cancelled by the owner and is no longer available for others to
            sign.
          </Notice>
        ))
        .exhaustive()}
    </StatusPage>
  );
};

/**
 * The document's signing status, kept up to date until it's final. Other people can take days to sign, while the
 * sealed PDF takes seconds.
 */
const useSigningStatus = (token: string, initialStatus: TSigningStatus) => {
  const [status, setStatus] = useState(initialStatus);

  useRefreshWhileVisible(
    async () => setStatus(await fetchSigningStatus(token)),
    CHECK_EVERY[status],
  );

  return status;
};

const CHECK_EVERY: Record<TSigningStatus, number | null> = {
  PENDING: 30 * ONE_SECOND,
  PROCESSING: ONE_SECOND,
  COMPLETED: null,
  REJECTED: null,
  CANCELLED: null,
};
