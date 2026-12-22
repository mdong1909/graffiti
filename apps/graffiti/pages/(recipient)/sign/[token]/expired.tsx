import { useOptionalSession } from "@graffiti/lib/client-only/providers/session";
import { Button } from "@graffiti/ui/primitives/button";
import { StatusPage } from "@graffiti/ui/primitives/centered-page";
import { HourglassSimpleLowIcon } from "@phosphor-icons/react";
import { Link } from "@void/react";

import { DocumentSigningAuthPageView } from "~/components/general/document-signing/document-signing-auth-page";
import { SigningDocumentName } from "~/components/general/document-signing/signing-document-name";

import type { Props } from "./expired.server";

export default function ExpiredSigningPage(props: Props) {
  const { sessionData } = useOptionalSession();
  const user = sessionData?.user;

  const { isDocumentAccessValid, recipientEmail, title } = props;

  if (!isDocumentAccessValid) {
    return <DocumentSigningAuthPageView email={recipientEmail} />;
  }

  return (
    <StatusPage
      icon={HourglassSimpleLowIcon}
      color="yellow"
      eyebrow={title && <SigningDocumentName title={title} />}
      title="Signing Deadline Expired"
      actions={
        user && (
          <Button size="sm" asChild>
            <Link href="/">Return Home</Link>
          </Button>
        )
      }
    >
      The signing deadline for this document has passed. Please contact the document owner if you
      need a new copy to sign.
    </StatusPage>
  );
}
