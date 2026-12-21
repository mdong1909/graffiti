import signingCelebration from '@graffiti/assets/images/signing-celebration.png';
import { DocumentStatus, RecipientRole } from '@graffiti/db/enums';
import { useOptionalSession } from '@graffiti/lib/client-only/providers/session';
import { isDocumentCompleted } from '@graffiti/lib/utils/document';
import { SigningCard3D } from '@graffiti/ui/components/signing-card';
import { cn } from '@graffiti/ui/lib/utils';
import { Badge } from '@graffiti/ui/primitives/badge';
import { Button } from '@graffiti/ui/primitives/button';
import { Link } from '@void/react';
import { CheckCircle2, Clock8, DownloadIcon, Loader2 } from 'lucide-react';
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
      <div
        className={cn(
          '-mx-4 flex flex-col items-center overflow-hidden px-4 pt-16 md:-mx-8 md:px-8 lg:pt-20 xl:pt-28',
          { 'pt-0 lg:pt-0 xl:pt-0': canSignUp },
        )}
      >
        <div
          className={cn('relative mt-6 flex w-full flex-col items-center justify-center', {
            'mt-0 flex-col divide-y overflow-hidden pt-6 md:pt-16 lg:flex-row lg:divide-x lg:divide-y-0 lg:pt-20 xl:pt-24':
              canSignUp,
          })}
        >
          <div
            className={cn('flex flex-col items-center', {
              'mb-8 p-4 md:mb-0 md:p-12': canSignUp,
            })}
          >
            <Badge variant="neutral" size="default" className="mb-6 rounded-xl border bg-transparent">
              <span className="block max-w-[10rem] truncate font-medium hover:underline md:max-w-[20rem]">
                {document.title}
              </span>
            </Badge>

            {/* Card with recipient */}
            <SigningCard3D
              name={recipientName}
              signature={signatures.at(0)}
              signingCelebrationImage={signingCelebration}
            />

            <h2 className="mt-6 max-w-[35ch] text-center font-semibold text-2xl leading-normal md:text-3xl lg:text-4xl">
              {recipient.role === RecipientRole.SIGNER && <>Document Signed</>}
              {recipient.role === RecipientRole.VIEWER && <>Document Viewed</>}
              {recipient.role === RecipientRole.APPROVER && <>Document Approved</>}
            </h2>

            {match({ status: signingStatus, deletedAt: document.deletedAt })
              .with({ status: 'COMPLETED' }, () => (
                <div className="mt-4 flex items-center text-center text-documenso-700">
                  <CheckCircle2 className="mr-2 h-5 w-5" />
                  <span className="text-sm">Everyone has signed</span>
                </div>
              ))
              .with({ status: 'PROCESSING' }, () => (
                <div className="mt-4 flex items-center text-center text-orange-600">
                  <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                  <span className="text-sm">Processing document</span>
                </div>
              ))
              .with({ deletedAt: null }, () => (
                <div className="mt-4 flex items-center text-center text-blue-600">
                  <Clock8 className="mr-2 h-5 w-5" />
                  <span className="text-sm">Waiting for others to sign</span>
                </div>
              ))
              .otherwise(() => (
                <div className="flex items-center text-center text-red-600">
                  <Clock8 className="mr-2 h-5 w-5" />
                  <span className="text-sm">Document no longer available to sign</span>
                </div>
              ))}

            {match({ status: signingStatus, deletedAt: document.deletedAt })
              .with({ status: 'COMPLETED' }, () => (
                <p className="mt-2.5 max-w-[60ch] text-center font-medium text-muted-foreground/60 text-sm md:text-base">
                  Everyone has signed! You will receive an email copy of the signed document.
                </p>
              ))
              .with({ status: 'PROCESSING' }, () => (
                <p className="mt-2.5 max-w-[60ch] text-center font-medium text-muted-foreground/60 text-sm md:text-base">
                  All recipients have signed. The document is being processed and you will receive an email copy
                  shortly.
                </p>
              ))
              .with({ deletedAt: null }, () => (
                <p className="mt-2.5 max-w-[60ch] text-center font-medium text-muted-foreground/60 text-sm md:text-base">
                  You will receive an email copy of the signed document once everyone has signed.
                </p>
              ))
              .otherwise(() => (
                <p className="mt-2.5 max-w-[60ch] text-center font-medium text-muted-foreground/60 text-sm md:text-base">
                  This document has been cancelled by the owner and is no longer available for others to sign.
                </p>
              ))}

            <div className="mt-8 flex w-full max-w-xs flex-col items-stretch gap-4 md:w-auto md:max-w-none md:flex-row md:items-center">
              <DocumentShareButton
                envelopeId={document.envelopeId}
                token={recipient.token}
                className="w-full max-w-none md:flex-1"
              />

              {isDocumentCompleted(document) && (
                <EnvelopeDownloadDialog
                  envelopeId={document.envelopeId}
                  envelopeStatus={document.status}
                  envelopeItems={document.envelopeItems}
                  token={recipient?.token}
                  trigger={
                    <Button type="button" variant="outline" className="flex-1 md:flex-initial">
                      <DownloadIcon className="mr-2 h-5 w-5" />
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

          <div className="flex flex-col items-center">
            {canSignUp && (
              <div className="flex max-w-xl flex-col items-center justify-center p-4 md:p-12">
                <h2 className="mt-8 text-center font-semibold text-xl md:mt-0">Need to sign documents?</h2>

                <p className="mt-4 max-w-[55ch] text-center text-muted-foreground/60 leading-normal">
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
