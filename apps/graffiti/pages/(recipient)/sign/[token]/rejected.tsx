import { useOptionalSession } from '@graffiti/lib/client-only/providers/session';
import { Badge } from '@graffiti/ui/primitives/badge';
import { Button } from '@graffiti/ui/primitives/button';
import { Link } from '@void/react';
import { XCircle } from 'lucide-react';

import { DocumentSigningAuthPageView } from '~/components/general/document-signing/document-signing-auth-page';
import { RecipientBranding } from '~/components/general/recipient-branding';
import { useCspNonce } from '~/utils/nonce';

import type { Props } from './rejected.server';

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
      <div className="flex flex-col items-center pt-24 lg:pt-36 xl:pt-44">
        <Badge variant="neutral" size="default" className="mb-6 rounded-xl border bg-transparent">
          {truncatedTitle}
        </Badge>

        <div className="flex flex-col items-center">
          <div className="flex items-center gap-x-4">
            <XCircle className="h-10 w-10 text-destructive" />

            <h2 className="max-w-[35ch] text-center font-semibold text-2xl leading-normal md:text-3xl lg:text-4xl">
              Document Rejected
            </h2>
          </div>

          <div className="mt-4 flex items-center text-center text-destructive text-sm">
            You have rejected this document
          </div>

          <p className="mt-6 max-w-[60ch] text-center text-muted-foreground text-sm">
            The document owner has been notified of your decision. They may contact you with further instructions if
            necessary.
          </p>

          <p className="mt-2 max-w-[60ch] text-center text-muted-foreground text-sm">
            No further action is required from you at this time.
          </p>

          {user && (
            <Button className="mt-6" asChild>
              <Link href={`/`}>Return Home</Link>
            </Button>
          )}
        </div>
      </div>
    </>
  );
}
