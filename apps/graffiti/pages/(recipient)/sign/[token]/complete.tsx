import signingCelebration from '@graffiti/assets/images/signing-celebration.png';
import { DocumentStatus, RecipientRole } from '@graffiti/db/enums';
import { useOptionalSession } from '@graffiti/lib/client-only/providers/session';
import { isDocumentCompleted } from '@graffiti/lib/utils/document';
import { SigningCard3D } from '@graffiti/ui/components/signing-card';
import { cn } from '@graffiti/ui/lib/utils';
import { Badge } from '@graffiti/ui/primitives/badge';
import { Button } from '@graffiti/ui/primitives/button';
import { CheckCircleIcon, CircleNotchIcon, ClockIcon, DownloadSimpleIcon } from '@phosphor-icons/react';
import { Link } from '@void/react';
import { useEffect, useState } from 'react';
import { match } from 'ts-pattern';
import { toHref } from '~/client/href';
import { fetchSigningStatus } from '~/client/signing/sign-routes';
import { DocumentShareButton } from '~/components/general/document/document-share-button';

import { EnvelopeDownloadDialog } from '~/components/dialogs/envelope-download-dialog';
import { ClaimAccount } from '~/components/general/claim-account';
import { DocumentSigningAuthPageView } from '~/components/general/document-signing/document-signing-auth-page';
import { RecipientBranding } from '~/components/general/recipient-branding';
import { useCspNonce } from '~/utils/nonce';

import classes from '~/components/general/document-signing/signing-complete-page.module.css';
import statusClasses from '~/components/general/document-signing/signing-status.module.css';

import type { Props } from './complete.server';

export default function CompletedSigningPage(props: Props) {
  const { sessionData } = useOptionalSession();
  const user = sessionData?.user;
  const cspNonce = useCspNonce();

  const {
    isDocumentAccessValid,
    canSignUp,
    recipientName,
    signatures,
    document,
    recipient,
    recipientEmail,
    returnToHomePath,
    branding,
  } = props;

  const signingStatus = useSigningStatus(
    recipient?.token ?? '',
    match(document?.status)
      .with(DocumentStatus.COMPLETED, () => 'COMPLETED' as const)
      .with(DocumentStatus.REJECTED, () => 'REJECTED' as const)
      .otherwise(() => 'PENDING' as const),
  );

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
      <div className={cn(classes.page, canSignUp && classes.pageWithSignUp)}>
        <div className={cn(classes.layout, canSignUp && classes.layoutWithSignUp)}>
          <div className={cn(classes.summary, canSignUp && classes.summaryWithSignUp)}>
            <Badge variant="neutral" size="default" className={classes.titleBadge}>
              <span className={classes.badgeTitle}>{document.title}</span>
            </Badge>

            {/* Card with recipient */}
            <SigningCard3D
              name={recipientName}
              signature={signatures.at(0)}
              signingCelebrationImage={signingCelebration}
            />

            <h2 className={cn(statusClasses.title, statusClasses.mt6)}>
              {recipient.role === RecipientRole.SIGNER && <>Document Signed</>}
              {recipient.role === RecipientRole.VIEWER && <>Document Viewed</>}
              {recipient.role === RecipientRole.APPROVER && <>Document Approved</>}
            </h2>

            {match({ status: signingStatus, deletedAt: document.deletedAt })
              .with({ status: 'COMPLETED' }, () => (
                <div className={cn(classes.status, classes.completed)}>
                  <CheckCircleIcon size={24} weight="fill" className={classes.statusIcon} />
                  <span>Everyone has signed</span>
                </div>
              ))
              .with({ status: 'PROCESSING' }, () => (
                <div className={cn(classes.status, classes.processing)}>
                  <CircleNotchIcon size={24} className={cn(classes.statusIcon, classes.spin)} />
                  <span>Processing document</span>
                </div>
              ))
              .with({ deletedAt: null }, () => (
                <div className={cn(classes.status, classes.waiting)}>
                  <ClockIcon size={24} weight="duotone" className={classes.statusIcon} />
                  <span>Waiting for others to sign</span>
                </div>
              ))
              .otherwise(() => (
                <div className={cn(classes.status, classes.unavailable)}>
                  <ClockIcon size={24} weight="duotone" className={classes.statusIcon} />
                  <span>Document no longer available to sign</span>
                </div>
              ))}

            {match({ status: signingStatus, deletedAt: document.deletedAt })
              .with({ status: 'COMPLETED' }, () => (
                <p className={statusClasses.description}>
                  Everyone has signed! You will receive an email copy of the signed document.
                </p>
              ))
              .with({ status: 'PROCESSING' }, () => (
                <p className={statusClasses.description}>
                  All recipients have signed. The document is being processed and you will receive an email copy
                  shortly.
                </p>
              ))
              .with({ deletedAt: null }, () => (
                <p className={statusClasses.description}>
                  You will receive an email copy of the signed document once everyone has signed.
                </p>
              ))
              .otherwise(() => (
                <p className={statusClasses.description}>
                  This document has been cancelled by the owner and is no longer available for others to sign.
                </p>
              ))}

            <div className={classes.actions}>
              <DocumentShareButton
                envelopeId={document.envelopeId}
                token={recipient.token}
                className={classes.shareButton}
              />

              {isDocumentCompleted(document) && (
                <EnvelopeDownloadDialog
                  envelopeId={document.envelopeId}
                  envelopeStatus={document.status}
                  envelopeItems={document.envelopeItems}
                  token={recipient?.token}
                  trigger={
                    <Button type="button" variant="outline" className={classes.downloadButton}>
                      <DownloadSimpleIcon size={24} className={classes.buttonIcon} />
                      Download
                    </Button>
                  }
                />
              )}

              {user && (
                <Button asChild>
                  <Link href={toHref(returnToHomePath)}>Go Back Home</Link>
                </Button>
              )}
            </div>
          </div>

          <div className={classes.signUpColumn}>
            {canSignUp && (
              <div className={classes.signUp}>
                <h2 className={classes.signUpTitle}>Need to sign documents?</h2>

                <p className={classes.signUpText}>
                  Create your account and start using state-of-the-art document signing.
                </p>

                <ClaimAccount defaultName={recipientName} defaultEmail={recipient.email} />
              </div>
            )}
          </div>
        </div>
      </div>
    </>
  );
}

const SIGNING_STATUS_POLL_MS = 3000;

/**
 * The document's signing status, polled from `/api/sign/:token/status` while the page is open.
 */
const useSigningStatus = (token: string, initialStatus: Awaited<ReturnType<typeof fetchSigningStatus>>) => {
  const [status, setStatus] = useState(initialStatus);

  useEffect(() => {
    if (!token) {
      return;
    }

    let isCurrent = true;

    const interval = setInterval(() => {
      fetchSigningStatus(token)
        .then((nextStatus) => {
          if (isCurrent) {
            setStatus(nextStatus);
          }
        })
        .catch(() => {
          // A failed poll keeps the last status; the next one tries again.
        });
    }, SIGNING_STATUS_POLL_MS);

    return () => {
      isCurrent = false;
      clearInterval(interval);
    };
  }, [token]);

  return status;
};
