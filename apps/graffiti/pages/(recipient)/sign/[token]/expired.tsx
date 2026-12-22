import { useOptionalSession } from '@graffiti/lib/client-only/providers/session';
import { cn } from '@graffiti/ui/lib/utils';
import { Badge } from '@graffiti/ui/primitives/badge';
import { Button } from '@graffiti/ui/primitives/button';
import { HourglassSimpleLowIcon } from '@phosphor-icons/react';
import { Link } from '@void/react';

import { DocumentSigningAuthPageView } from '~/components/general/document-signing/document-signing-auth-page';
import { RecipientBranding } from '~/components/general/recipient-branding';
import { useCspNonce } from '~/utils/nonce';
import { truncateTitle } from '~/utils/truncate-title';
import classes from '~/components/general/document-signing/signing-status.module.css';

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
      <div className={classes.pageTall}>
        <Badge variant="neutral" size="default" title={title} className={classes.titleBadge}>
          {truncateTitle(title ?? '')}
        </Badge>

        <div className={classes.column}>
          <div className={classes.headline}>
            <HourglassSimpleLowIcon size={24} weight="fill" className={cn(classes.icon, classes.warning)} />

            <h2 className={classes.title}>Signing Deadline Expired</h2>
          </div>

          <p className={cn(classes.text, classes.mt6)}>
            The signing deadline for this document has passed. Please contact the document owner if you need a new copy
            to sign.
          </p>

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
