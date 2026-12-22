import { useOptionalSession } from '@graffiti/lib/client-only/providers/session';
import { cn } from '@graffiti/ui/lib/utils';
import { Button } from '@graffiti/ui/primitives/button';
import { ShieldSlashIcon } from '@phosphor-icons/react';
import { Link } from '@void/react';

import classes from './signing-status.module.css';

/**
 * Intentionally shows no title, sender or branding since the content itself may be the abuse.
 */
export const DocumentSigningSenderDisabledPage = () => {
  const { sessionData } = useOptionalSession();
  const user = sessionData?.user;

  return (
    <div className={classes.pageTall}>
      <div className={classes.column}>
        <div className={classes.headline}>
          <ShieldSlashIcon size={24} weight="fill" className={cn(classes.icon, classes.danger)} />

          <h2 className={classes.title}>Sender Account Disabled</h2>
        </div>

        <p className={cn(classes.text, classes.mt6)}>
          This document is no longer available to sign because the account that sent it has been disabled, likely due to
          spam or abuse.
        </p>

        <p className={cn(classes.text, classes.mt2)}>
          If you believe this is a mistake, please contact the sender directly.
        </p>

        {user && (
          <Button className={classes.mt6} asChild>
            <Link href="/">Return Home</Link>
          </Button>
        )}
      </div>
    </div>
  );
};
