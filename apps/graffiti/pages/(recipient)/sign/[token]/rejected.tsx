import { useOptionalSession } from '@graffiti/lib/client-only/providers/session';
import { cn } from '@graffiti/ui/lib/utils';
import { Badge } from '@graffiti/ui/primitives/badge';
import { Button } from '@graffiti/ui/primitives/button';
import { XCircleIcon } from '@phosphor-icons/react';
import { Link } from '@void/react';

import { DocumentSigningAuthPageView } from '~/components/general/document-signing/document-signing-auth-page';
import { RecipientBranding } from '~/components/general/recipient-branding';
import { useCspNonce } from '~/utils/nonce';
import classes from '~/components/general/document-signing/signing-status.module.css';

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
      <div className={classes.pageTall}>
        <Badge variant="neutral" size="default" className={classes.titleBadge}>
          {truncatedTitle}
        </Badge>

        <div className={classes.column}>
          <div className={classes.headline}>
            <XCircleIcon size={24} weight="fill" className={cn(classes.icon, classes.danger)} />

            <h2 className={classes.title}>Document Rejected</h2>
          </div>

          <div className={cn(classes.text, classes.danger, classes.mt4)}>You have rejected this document</div>

          <p className={cn(classes.text, classes.mt6)}>
            The document owner has been notified of your decision. They may contact you with further instructions if
            necessary.
          </p>

          <p className={cn(classes.text, classes.mt2)}>No further action is required from you at this time.</p>

          {user && (
            <Button className={classes.mt6} asChild>
              <Link href={`/`}>Return Home</Link>
            </Button>
          )}
        </div>
      </div>
    </>
  );
}
