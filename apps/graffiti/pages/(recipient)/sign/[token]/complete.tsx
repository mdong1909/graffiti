import { DocumentStatus, RecipientRole } from "@graffiti/db/enums";
import { useOptionalSession } from "@graffiti/lib/client-only/providers/session";
import { isDocumentCompleted } from "@graffiti/lib/utils/document";
import { Button } from "@graffiti/ui/primitives/button";
import { StatusPage } from "@graffiti/ui/primitives/centered-page";
import { Notice } from "@graffiti/ui/primitives/notice";
import { Paper, Stack, Text, Title } from "@mantine/core";
import { CheckCircleIcon, ClockIcon, DownloadSimpleIcon, SparkleIcon } from "@phosphor-icons/react";
import { Link, useRouter } from "@void/react";
import { useEffect, useState } from "react";
import { match } from "ts-pattern";

import { toHref } from "~/client/href";
import { fetchSigningStatus } from "~/client/signing/sign-routes";
import { EnvelopeDownloadDialog } from "~/components/dialogs/envelope-download-dialog";
import { ClaimAccount } from "~/components/general/claim-account";
import { DocumentSigningAuthPageView } from "~/components/general/document-signing/document-signing-auth-page";
import { SigningDocumentName } from "~/components/general/document-signing/signing-document-name";
import { DocumentShareButton } from "~/components/general/document/document-share-button";
import { RecipientBranding } from "~/components/general/recipient-branding";
import { useCspNonce } from "~/utils/nonce";

import type { Props } from "./complete.server";

import classes from "~/components/general/document-signing/signing-complete-page.module.css";

export default function CompletedSigningPage(props: Props) {
  const { sessionData } = useOptionalSession();
  const user = sessionData?.user;
  const cspNonce = useCspNonce();
  const router = useRouter();

  const {
    isDocumentAccessValid,
    canSignUp,
    recipientName,
    document,
    recipient,
    recipientEmail,
    returnToHomePath,
    branding,
  } = props;

  const signingStatus = useSigningStatus(
    recipient?.token ?? "",
    match(document?.status)
      .with(DocumentStatus.COMPLETED, () => "COMPLETED" as const)
      .with(DocumentStatus.REJECTED, () => "REJECTED" as const)
      .otherwise(() => "PENDING" as const),
  );

  const isSealedSinceLoad =
    signingStatus === "COMPLETED" && isDocumentAccessValid && !isDocumentCompleted(document);

  // The download is offered from the loaded document, which was still pending.
  useEffect(() => {
    if (isSealedSinceLoad) {
      void router.refresh();
    }
  }, [isSealedSinceLoad]);

  if (!isDocumentAccessValid) {
    return (
      <>
        <RecipientBranding branding={branding} cspNonce={cspNonce} />
        <DocumentSigningAuthPageView email={recipientEmail} />
      </>
    );
  }

  return (
    <>
      <RecipientBranding branding={branding} cspNonce={cspNonce} />

      <StatusPage
        icon={CheckCircleIcon}
        color="positive"
        eyebrow={<SigningDocumentName title={document.title} />}
        title={match(recipient.role)
          .with(RecipientRole.VIEWER, () => "Document Viewed")
          .with(RecipientRole.APPROVER, () => "Document Approved")
          .otherwise(() => "Document Signed")}
        actions={
          <>
            <DocumentShareButton
              envelopeId={document.envelopeId}
              token={recipient.token}
              trigger={({ disabled, loading }) => (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={disabled || !recipient.token}
                  loading={loading}
                >
                  <SparkleIcon size={14} />
                  Share
                </Button>
              )}
            />

            {isDocumentCompleted(document) && (
              <EnvelopeDownloadDialog
                envelopeId={document.envelopeId}
                envelopeStatus={document.status}
                envelopeItems={document.envelopeItems}
                token={recipient?.token}
                trigger={
                  <Button type="button" size="sm" variant="outline">
                    <DownloadSimpleIcon size={14} />
                    Download
                  </Button>
                }
              />
            )}

            {user && (
              <Button size="sm" variant="ghost" asChild>
                <Link href={toHref(returnToHomePath)}>Go Back Home</Link>
              </Button>
            )}
          </>
        }
        footer={
          canSignUp && (
            <Paper withBorder radius="lg" p="lg" className={classes.signUp}>
              <Stack gap={4} mb="md">
                <Title order={2} fz="md" fw={600}>
                  Need to sign documents?
                </Title>

                <Text size="sm" c="dimmed">
                  Create your account and start using state-of-the-art document signing.
                </Text>
              </Stack>

              <ClaimAccount defaultName={recipientName} defaultEmail={recipient.email} />
            </Paper>
          )
        }
      >
        {match({ status: signingStatus, deletedAt: document.deletedAt })
          .with({ status: "COMPLETED" }, () => (
            <Notice tone="positive" title="Everyone has signed" className={classes.notice}>
              You will receive an email copy of the signed document.
            </Notice>
          ))
          .with({ status: "PROCESSING" }, () => (
            <Notice tone="info" title="Processing document" isRunning className={classes.notice}>
              All recipients have signed. The document is being processed and you will receive an
              email copy shortly.
            </Notice>
          ))
          .with({ deletedAt: null }, () => (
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
    </>
  );
}

const SIGNING_STATUS_POLL_MS = 3000;

/**
 * The document's signing status, polled from `/api/sign/:token/status` while the page is open.
 */
const useSigningStatus = (
  token: string,
  initialStatus: Awaited<ReturnType<typeof fetchSigningStatus>>,
) => {
  const [status, setStatus] = useState(initialStatus);

  useEffect(() => {
    if (!token) {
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
    }, SIGNING_STATUS_POLL_MS);

    return () => {
      isCurrent = false;
      clearInterval(interval);
    };
  }, [token]);

  return status;
};
