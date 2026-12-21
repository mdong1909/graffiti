import { useOptionalSession } from '@graffiti/lib/client-only/providers/session';
import { Badge } from '@graffiti/ui/primitives/badge';
import { Button } from '@graffiti/ui/primitives/button';
import { Link } from '@void/react';
import { TimerOffIcon } from 'lucide-react';

import { DocumentSigningAuthPageView } from '~/components/general/document-signing/document-signing-auth-page';
import { RecipientBranding } from '~/components/general/recipient-branding';
import { useCspNonce } from '~/utils/nonce';
import { truncateTitle } from '~/utils/truncate-title';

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
      <div className="flex flex-col items-center pt-24 lg:pt-36 xl:pt-44">
        <Badge variant="neutral" size="default" title={title} className="mb-6 rounded-xl border bg-transparent">
          {truncateTitle(title ?? '')}
        </Badge>

        <div className="flex flex-col items-center">
          <div className="flex items-center gap-x-4">
            <TimerOffIcon className="h-10 w-10 text-orange-500" />

            <h2 className="max-w-[35ch] text-center font-semibold text-2xl leading-normal md:text-3xl lg:text-4xl">
              Signing Deadline Expired
            </h2>
          </div>

          <p className="mt-6 max-w-[60ch] text-center text-muted-foreground text-sm">
            The signing deadline for this document has passed. Please contact the document owner if you need a new copy
            to sign.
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
