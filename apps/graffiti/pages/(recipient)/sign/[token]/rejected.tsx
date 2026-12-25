import { StatusPage } from "@graffiti/shell/layouts/StatusPage.tsx";
import { Button } from "@mantine/core";
import { ProhibitIcon } from "@phosphor-icons/react";
import { Link } from "@void/react";

import { useOptionalSession } from "~/client/auth/session";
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

  const { truncatedTitle, hasRejected } = props;

  return (
    <StatusPage
      icon={ProhibitIcon}
      color="red"
      eyebrow={truncatedTitle && <SigningDocumentName title={truncatedTitle} />}
      title="Document Rejected"
      actions={
        user && (
          <Button size="xs" component={Link} href="/">
            Return Home
          </Button>
        )
      }
    >
      {hasRejected ? (
        <p>
          You have rejected this document. The document owner has been notified of your decision.
        </p>
      ) : (
        <p>Someone else asked to sign this document rejected it, so it can no longer be signed.</p>
      )}
      <p>
        The document owner may contact you with further instructions if necessary. No further action
        is required from you.
      </p>
    </StatusPage>
  );
};
