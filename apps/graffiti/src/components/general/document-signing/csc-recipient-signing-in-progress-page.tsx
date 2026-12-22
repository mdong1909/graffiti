import { AppError, AppErrorCode } from '@graffiti/lib/errors/app-error';
import { cn } from '@graffiti/ui/lib/utils';
import { Button } from '@graffiti/ui/primitives/button';
import { CircleNotchIcon, WarningIcon } from '@phosphor-icons/react';
import { useEffect, useRef, useState } from 'react';

import { signEnvelopeWithCsc } from '~/client/signing/sign-routes';

import classes from './signing-status.module.css';

export type CscRecipientSigningInProgressPageProps = {
  sessionId: string;
  recipientToken: string;
};

/**
 * Rendered when the credential-scope OAuth callback has attached a SAD to the
 * server-side `CscSession` and set the `csc_sad_session` cookie. The page
 * auto-posts to `/api/sign/:token/csc` on mount and navigates to the
 * completion page on success. On failure, it surfaces an error message and
 * a retry CTA pointing at a fresh credential-scope OAuth round-trip.
 */
export const CscRecipientSigningInProgressPage = ({
  sessionId,
  recipientToken,
}: CscRecipientSigningInProgressPageProps) => {
  const [error, setError] = useState<string | null>(null);

  // Ref rather than state for the fire-once guard. Refs mutate synchronously,
  // so React StrictMode's double-invoke of the effect sees the updated value
  // on the second pass and short-circuits. A useState guard would still let
  // the second effect fire because the queued setState from the first run
  // hasn't been committed yet when the second one reads it — that double-fire
  // races two signEnvelope calls; whichever loses sees the SAD already
  // consumed and flashes "Signing failed" before the winning call's
  // navigation kicks in.
  const hasFiredRef = useRef(false);

  useEffect(() => {
    if (hasFiredRef.current) {
      return;
    }

    hasFiredRef.current = true;

    const run = async () => {
      try {
        await signEnvelopeWithCsc(recipientToken, sessionId);

        window.location.href = `/sign/${recipientToken}/complete`;
      } catch (error_) {
        const parsed = AppError.parseError(error_);
        setError(parsed.code || AppErrorCode.UNKNOWN_ERROR);
      }
    };

    void run();
  }, []);

  const retryUrl = `/api/csc/oauth/authorize?scope=credential&session=${encodeURIComponent(sessionId)}`;

  return (
    <div className={classes.page}>
      {error ? (
        <>
          <WarningIcon size={24} weight="fill" className={cn(classes.iconLarge, classes.danger)} />

          <h2 className={cn(classes.title, classes.mt6)}>Signing failed</h2>

          <p className={classes.description}>
            {error === AppErrorCode.CSC_TSP_TIMEOUT ? (
              <>The signing provider did not respond in time. Please retry.</>
            ) : error === AppErrorCode.CSC_SAD_EXPIRED_PRE_SIGN ? (
              <>
                Your signing authorisation expired before the signature could be applied. Please reauthorise to retry.
              </>
            ) : (
              <>Something went wrong while applying your signature. Please retry.</>
            )}
          </p>

          <Button asChild className={classes.mt8}>
            <a href={retryUrl}>Reauthorise and retry</a>
          </Button>
        </>
      ) : (
        <>
          <CircleNotchIcon size={24} className={cn(classes.iconLarge, classes.spin, classes.accent)} />

          <h2 className={cn(classes.title, classes.mt6)}>Applying your signature</h2>

          <p className={classes.description}>
            Please don't close this tab. The signing provider is finalising your signature.
          </p>
        </>
      )}
    </div>
  );
};
