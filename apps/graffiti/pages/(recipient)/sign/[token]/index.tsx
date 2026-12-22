import { DocumentStatus } from "@graffiti/db/enums";
import { EnvelopeRenderProvider } from "@graffiti/lib/client-only/providers/envelope-render-provider";
import { useOptionalSession } from "@graffiti/lib/client-only/providers/session";
import { Button } from "@graffiti/ui/primitives/button";
import { StatusPage } from "@graffiti/ui/primitives/centered-page";
import { Anchor, Text } from "@mantine/core";
import { FileXIcon } from "@phosphor-icons/react";
import { Link } from "@void/react";

import { CscRecipientBlockedPage } from "~/components/general/document-signing/csc-recipient-blocked-page";
import { CscRecipientSigningInProgressPage } from "~/components/general/document-signing/csc-recipient-signing-in-progress-page";
import { DocumentSigningAuthPageView } from "~/components/general/document-signing/document-signing-auth-page";
import { DocumentSigningAuthProvider } from "~/components/general/document-signing/document-signing-auth-provider";
import { DocumentSigningPageViewV2 } from "~/components/general/document-signing/document-signing-page-view-v2";
import { DocumentSigningSenderDisabledPage } from "~/components/general/document-signing/document-signing-sender-disabled-page";
import { EnvelopeSigningProvider } from "~/components/general/document-signing/envelope-signing-provider";
import { SigningDocumentName } from "~/components/general/document-signing/signing-document-name";
import { RecipientBranding } from "~/components/general/recipient-branding";
import { useCspNonce } from "~/utils/nonce";

import type { Props } from "./index.server";

type SigningPayload = Extract<Props, { isSenderDisabled: false }>["payload"];

export default function SigningPage(data: Props) {
  const cspNonce = useCspNonce();

  if (data.isSenderDisabled) {
    return <DocumentSigningSenderDisabledPage />;
  }

  return (
    <>
      <RecipientBranding branding={data.branding} cspNonce={cspNonce} />
      <SigningPageContent data={data.payload} />
    </>
  );
}

const SigningPageContent = ({ data }: { data: SigningPayload }) => {
  const { sessionData } = useOptionalSession();
  const user = sessionData?.user;

  if (!data.isDocumentAccessValid) {
    return (
      <DocumentSigningAuthPageView
        email={data.recipientEmail}
        emailHasAccount={!!data.recipientHasAccount}
      />
    );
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

  if (envelope.deletedAt || envelope.status === DocumentStatus.REJECTED) {
    return (
      <StatusPage
        icon={FileXIcon}
        eyebrow={<SigningDocumentName title={envelope.title} />}
        title="Document Cancelled"
        actions={
          user && (
            <Button size="sm" asChild>
              <Link href="/">Go Back Home</Link>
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
  }

  return (
    <EnvelopeSigningProvider
      envelopeData={data.envelopeForSigning}
      email={recipient.email}
      fullName={user?.email === recipient.email ? user?.name : recipient.name}
      signature={user?.email === recipient.email ? user?.signature : undefined}
    >
      <DocumentSigningAuthProvider
        documentAuthOptions={envelope.authOptions}
        recipient={recipient}
        user={user}
      >
        <EnvelopeRenderProvider
          version="current"
          envelope={envelope}
          envelopeItems={envelope.envelopeItems}
          contents={envelope.contents}
          token={recipient.token}
        >
          <DocumentSigningPageViewV2 />
        </EnvelopeRenderProvider>
      </DocumentSigningAuthProvider>
    </EnvelopeSigningProvider>
  );
};
