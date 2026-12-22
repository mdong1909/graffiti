import { useOptionalSession } from '@graffiti/lib/client-only/providers/session';
import { Button } from '@graffiti/ui/primitives/button';
import { StatusPage } from '@graffiti/ui/primitives/centered-page';
import { HourglassSimpleLowIcon } from '@phosphor-icons/react';
import { Link } from '@void/react';

import { DocumentSigningAuthPageView } from '~/components/general/document-signing/document-signing-auth-page';
import { SigningDocumentName } from '~/components/general/document-signing/signing-document-name';
import { RecipientBranding } from '~/components/general/recipient-branding';
import { useCspNonce } from '~/utils/nonce';

import type { Props } from './expired.server';

export default function ExpiredSigningPage(props: Props) {
  const { sessionData } = useOptionalSession();
  const user = sessionData?.user;
  const cspNonce = useCspNonce();

  const { isDocumentAccessValid, recipientEmail, title, branding } = props;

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
        The signing deadline for this document has passed. Please contact the document owner if you need a new copy to
        sign.
      </StatusPage>
    </>
  );
}
