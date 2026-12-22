import { useOptionalSession } from "@graffiti/lib/client-only/providers/session";
import { Button } from "@graffiti/ui/primitives/button";
import { StatusPage } from "@graffiti/ui/primitives/centered-page";
import { ProhibitIcon } from "@phosphor-icons/react";
import { Link } from "@void/react";

import { DocumentSigningAuthPageView } from "~/components/general/document-signing/document-signing-auth-page";
import { SigningDocumentName } from "~/components/general/document-signing/signing-document-name";
import { RecipientBranding } from "~/components/general/recipient-branding";
import { useCspNonce } from "~/utils/nonce";

import type { Props } from "./rejected.server";

export default function RejectedSigningPage(props: Props) {
  const { sessionData } = useOptionalSession();
  const user = sessionData?.user;
  const cspNonce = useCspNonce();

  const { isDocumentAccessValid, recipientReference, truncatedTitle, branding } = props;

  if (!isDocumentAccessValid) {
    return (
      <>
        <RecipientBranding branding={branding} cspNonce={cspNonce} />
        <DocumentSigningAuthPageView email={recipientReference} />
      </>
    );
  }

  return (
    <>
      <RecipientBranding branding={branding} cspNonce={cspNonce} />

      <StatusPage
        icon={ProhibitIcon}
        color="red"
        eyebrow={truncatedTitle && <SigningDocumentName title={truncatedTitle} />}
        title="Document Rejected"
        actions={
          user && (
            <Button size="sm" asChild>
              <Link href="/">Return Home</Link>
            </Button>
          )
        }
      >
        <p>
          You have rejected this document. The document owner has been notified of your decision.
        </p>
        <p>
          They may contact you with further instructions if necessary. No further action is required
          from you.
        </p>
      </StatusPage>
    </>
  );
}
