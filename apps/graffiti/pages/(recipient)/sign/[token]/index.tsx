import { StatusPage } from "@graffiti/shell/layouts/StatusPage.tsx";
import { Anchor, Button, Text } from "@mantine/core";
import { FileXIcon } from "@phosphor-icons/react";
import { Link } from "@void/react";

import { useOptionalSession } from "~/client/auth/session";
import { useReadWhileOpen } from "~/client/notifications/notifications-provider";
import { DocumentSigningAuthPageView } from "~/tools/esignature/signing/auth/document-signing-auth-page";
import { PasskeyNeededPage } from "~/tools/esignature/signing/auth/passkey-needed-page";
import { CscRecipientBlockedPage } from "~/tools/esignature/signing/csc/csc-recipient-blocked-page";
import { CscRecipientSigningInProgressPage } from "~/tools/esignature/signing/csc/csc-recipient-signing-in-progress-page";
import { DocumentSigningPageViewV2 } from "~/tools/esignature/signing/document-signing-page-view-v2";
import { DocumentSigningSenderDisabledPage } from "~/tools/esignature/signing/document-signing-sender-disabled-page";
import { EnvelopeSigningProvider } from "~/tools/esignature/signing/envelope-signing-provider";
import { SigningDocumentName } from "~/tools/esignature/signing/signing-document-name";
import { EnvelopeRenderProvider } from "~/tools/esignature/viewer/envelope-render-provider";

import type { Props } from "./index.server";

type SigningPayload = Extract<Props, { isSenderDisabled: false }>["payload"];

export default function SigningPage(data: Props) {
  if (data.isSenderDisabled) {
    return <DocumentSigningSenderDisabledPage />;
  }

  return <SigningPageContent data={data.payload} />;
}

const SigningPageContent = ({ data }: { data: SigningPayload }) => {
  const { sessionData } = useOptionalSession();
  const user = sessionData?.user;

  useReadWhileOpen(
    data.isDocumentAccessValid && "envelopeForSigning" in data && data.envelopeForSigning
      ? `contract:${data.envelopeForSigning.envelope.id}`
      : null,
  );

  if (!data.isDocumentAccessValid) {
    return <DocumentSigningAuthPageView reason={data.reason} />;
  }

  if ("cancelledTitle" in data && data.cancelledTitle !== undefined) {
    return <CancelledPage title={data.cancelledTitle} />;
  }

  if (data.isPasskeyNeeded) {
    return <PasskeyNeededPage />;
  }

  if ("csc" in data && data.csc?.state === "blocked") {
    return (
      <CscRecipientBlockedPage
        code={data.csc.code}
        recipientToken={data.envelopeForSigning.recipient.token}
      />
    );
  }

  if ("csc" in data && data.csc?.state === "signing-in-progress") {
    return (
      <CscRecipientSigningInProgressPage
        sessionId={data.csc.sessionId}
        recipientToken={data.envelopeForSigning.recipient.token}
      />
    );
  }

  const { envelope, recipient } = data.envelopeForSigning;

  if (envelope.deletedAt) {
    return <CancelledPage title={envelope.title} />;
  }

  // Someone who signs with their account is known to be the recipient, whichever email the document was sent to.
  const isRecipientSignedIn =
    data.confirmation !== null || user?.email.toLowerCase() === recipient.email.toLowerCase();

  return (
    <EnvelopeSigningProvider
      envelopeData={data.envelopeForSigning}
      email={recipient.email}
      fullName={isRecipientSignedIn ? user?.name : recipient.name}
      signature={isRecipientSignedIn ? user?.signature : undefined}
      confirmation={data.confirmation}
      confirmedUntil={"confirmedUntil" in data ? data.confirmedUntil : null}
    >
      <EnvelopeRenderProvider
        version="current"
        envelope={envelope}
        envelopeItems={envelope.envelopeItems}
        token={recipient.token}
      >
        <DocumentSigningPageViewV2 />
      </EnvelopeRenderProvider>
    </EnvelopeSigningProvider>
  );
};

const CancelledPage = ({ title }: { title: string }) => {
  const { sessionData } = useOptionalSession();
  const user = sessionData?.user;

  return (
    <StatusPage
      icon={FileXIcon}
      eyebrow={<SigningDocumentName title={title} />}
      title="Document Cancelled"
      actions={
        user && (
          <Button size="xs" component={Link} href="/">
            Go Back Home
          </Button>
        )
      }
      footer={
        !user && (
          <Text size="xs" c="dimmed">
            Want to send slick signing links like this one?{" "}
            <Anchor component={Link} href="/" inherit>
              Check out Graffiti
            </Anchor>
            .
          </Text>
        )
      }
    >
      This document has been cancelled by the owner and is no longer available to sign.
    </StatusPage>
  );
};
