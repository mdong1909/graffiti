import { Button } from '@graffiti/ui/primitives/button';
import { Link } from '@void/react';
import { toHref } from '~/client/href';

import { RecipientBranding } from '~/components/general/recipient-branding';
import { useCspNonce } from '~/utils/nonce';

import type { Props } from './waiting.server';

export default function WaitingForTurnToSignPage(props: Props) {
  const { documentPathForEditing, branding } = props;
  const cspNonce = useCspNonce();

  return (
    <>
      <RecipientBranding branding={branding} cspNonce={cspNonce} />
      <div className="relative flex flex-col items-center justify-center px-4 py-12 sm:px-6 lg:px-8">
        <div className="w-full max-w-md text-center">
          <h2 className="font-bold text-3xl tracking-tight">Waiting for Your Turn</h2>

          <p className="mt-2 text-muted-foreground text-sm">
            It's currently not your turn to sign. You will receive an email with instructions once it's your turn to
            sign the document.
          </p>

          <p className="mt-4 text-muted-foreground text-sm">Please check your email for updates.</p>

          <div className="mt-4">
            {documentPathForEditing ? (
              <Button variant="link" asChild>
                <Link href={toHref(documentPathForEditing)}>Were you trying to edit this document instead?</Link>
              </Button>
            ) : (
              <Button variant="link" asChild>
                <Link href="/">Return Home</Link>
              </Button>
            )}
          </div>
        </div>
      </div>
    </>
  );
}
