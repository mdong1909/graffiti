import { Button } from "@graffiti/ui/primitives/button";
import { StatusPage } from "@graffiti/ui/primitives/centered-page";
import { useOptionalSession } from "@graffiti/ui/providers/session";
import { ProhibitIcon } from "@phosphor-icons/react";
import { Link } from "@void/react";

import { DocumentSigningAuthPageView } from "~/tools/esignature/signing/auth/document-signing-auth-page";
import { SigningDocumentName } from "~/tools/esignature/signing/signing-document-name";

import type { Props } from "./rejected.server";

export default function RejectedSigningPage(props: Props) {
  if (!props.isDocumentAccessValid) {
    return <DocumentSigningAuthPageView reason={props.reason} />;
  }

  return <RejectedSigning {...props} />;
}

type AllowedProps = Extract<Props, { isDocumentAccessValid: true }>;

const RejectedSigning = (props: AllowedProps) => {
  const { sessionData } = useOptionalSession();
  const user = sessionData?.user;

  const { truncatedTitle } = props;

  return (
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
      <p>You have rejected this document. The document owner has been notified of your decision.</p>
      <p>
        They may contact you with further instructions if necessary. No further action is required
        from you.
      </p>
    </StatusPage>
  );
};
