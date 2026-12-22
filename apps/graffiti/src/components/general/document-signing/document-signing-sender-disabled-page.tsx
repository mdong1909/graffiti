import { useOptionalSession } from '@graffiti/lib/client-only/providers/session';
import { Button } from '@graffiti/ui/primitives/button';
import { StatusPage } from '@graffiti/ui/primitives/centered-page';
import { ShieldSlashIcon } from '@phosphor-icons/react';
import { Link } from '@void/react';

/**
 * Intentionally shows no title, sender or branding since the content itself may be the abuse.
 */
export const DocumentSigningSenderDisabledPage = () => {
  const { sessionData } = useOptionalSession();
  const user = sessionData?.user;

  return (
    <StatusPage
      icon={ShieldSlashIcon}
      color="red"
      title="Sender Account Disabled"
      actions={
        user && (
          <Button size="sm" asChild>
            <Link href="/">Return Home</Link>
          </Button>
        )
      }
    >
      <p>
        This document is no longer available to sign because the account that sent it has been disabled, likely due to
        spam or abuse.
      </p>
      <p>If you believe this is a mistake, please contact the sender directly.</p>
    </StatusPage>
  );
};
