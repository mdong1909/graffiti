import { StatusPage } from "@graffiti/shell/layouts/StatusPage.tsx";
import { Button } from "@mantine/core";
import { HourglassSimpleLowIcon } from "@phosphor-icons/react";
import { Link } from "@void/react";

import { useOptionalSession } from "~/client/auth/session";
import { DocumentSigningAuthPageView } from "~/tools/esignature/signing/auth/document-signing-auth-page";
import { SigningDocumentName } from "~/tools/esignature/signing/signing-document-name";

import type { Props } from "./expired.server";

export default function ExpiredSigningPage(props: Props) {
  if (!props.isDocumentAccessValid) {
    return <DocumentSigningAuthPageView reason={props.reason} />;
  }

  return <ExpiredSigning {...props} />;
}

type AllowedProps = Extract<Props, { isDocumentAccessValid: true }>;

const ExpiredSigning = (props: AllowedProps) => {
  const { sessionData } = useOptionalSession();
  const user = sessionData?.user;

  const { title } = props;

  return (
    <StatusPage
      icon={HourglassSimpleLowIcon}
      color="yellow"
      eyebrow={title && <SigningDocumentName title={title} />}
      title="Signing Deadline Expired"
      actions={
        user && (
          <Button size="xs" component={Link} href="/">
            Return Home
          </Button>
        )
      }
    >
      The signing deadline for this document has passed. Please contact the document owner if you
      need a new copy to sign.
    </StatusPage>
  );
};
