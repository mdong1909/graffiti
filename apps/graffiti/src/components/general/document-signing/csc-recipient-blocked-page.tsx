import { AppErrorCode } from '@graffiti/lib/errors/app-error';
import { cn } from '@graffiti/ui/lib/utils';
import { Button } from '@graffiti/ui/primitives/button';
import { WarningIcon } from '@phosphor-icons/react';
import { match } from 'ts-pattern';

import classes from './signing-status.module.css';

export type CscRecipientBlockedPageProps = {
  code: string;
  recipientToken: string;
};

/**
 * Terminal page rendered when the service-scope CSC OAuth callback surfaces a
 * hard error the recipient can't resolve themselves (empty credential list,
 * invalid cert, refused algorithm). The blocking-error cookie is read +
 * cleared by the loader; this page only renders the message + retry CTA.
 *
 * The retry link kicks a fresh service-scope OAuth round-trip — useful when
 * the TSP-side issue is transient (e.g. the recipient's admin has since
 * provisioned a credential).
 */
export const CscRecipientBlockedPage = ({ code, recipientToken }: CscRecipientBlockedPageProps) => {
  const retryUrl = `/api/csc/oauth/authorize?scope=service&token=${encodeURIComponent(recipientToken)}`;

  const { title, description } = getCscRecipientBlockedCopy(code);

  return (
    <div className={classes.page}>
      <WarningIcon size={24} weight="fill" className={cn(classes.iconLarge, classes.danger)} />

      <h2 className={cn(classes.title, classes.mt6)}>{title}</h2>

      <p className={classes.description}>{description}</p>

      <Button asChild className={classes.mt8}>
        <a href={retryUrl}>Try again</a>
      </Button>
    </div>
  );
};

const getCscRecipientBlockedCopy = (code: string) =>
  match(code)
    .with(AppErrorCode.CSC_CREDENTIAL_LIST_EMPTY, () => ({
      title: <>No signing credentials available</>,
      description: (
        <>
          Your signing provider returned no usable credentials for this account. Contact your administrator or signing
          provider for assistance.
        </>
      ),
    }))
    .with(AppErrorCode.CSC_CERT_INVALID, () => ({
      title: <>Signing certificate is invalid</>,
      description: (
        <>
          Your signing certificate is invalid, expired, or missing a required key. Contact your administrator or signing
          provider for assistance.
        </>
      ),
    }))
    .with(AppErrorCode.CSC_ALGORITHM_REFUSED, () => ({
      title: <>Signing algorithm is not supported</>,
      description: (
        <>
          Your signing provider does not advertise a signing algorithm this document accepts. Contact your administrator
          or signing provider for assistance.
        </>
      ),
    }))
    .otherwise(() => ({
      title: <>Unable to start the signing flow</>,
      description: <>Something went wrong while preparing the remote signature. Please try again.</>,
    }));
