import signingCelebration from '@graffiti/assets/images/signing-celebration.png';
import { DocumentStatus } from '@graffiti/db/enums';
import { EnvelopeRenderProvider } from '@graffiti/lib/client-only/providers/envelope-render-provider';
import { useOptionalSession } from '@graffiti/lib/client-only/providers/session';
import { SigningCard3D } from '@graffiti/ui/components/signing-card';
import { cn } from '@graffiti/ui/lib/utils';
import { ClockIcon } from '@phosphor-icons/react';
import { Link } from '@void/react';

import { CscRecipientBlockedPage } from '~/components/general/document-signing/csc-recipient-blocked-page';
import { CscRecipientSigningInProgressPage } from '~/components/general/document-signing/csc-recipient-signing-in-progress-page';
import { DocumentSigningAuthPageView } from '~/components/general/document-signing/document-signing-auth-page';
import { DocumentSigningAuthProvider } from '~/components/general/document-signing/document-signing-auth-provider';
import { DocumentSigningPageViewV2 } from '~/components/general/document-signing/document-signing-page-view-v2';
import { DocumentSigningSenderDisabledPage } from '~/components/general/document-signing/document-signing-sender-disabled-page';
import { EnvelopeSigningProvider } from '~/components/general/document-signing/envelope-signing-provider';
import { RecipientBranding } from '~/components/general/recipient-branding';
import { useCspNonce } from '~/utils/nonce';
import classes from '~/components/general/document-signing/signing-status.module.css';

import type { Props } from './index.server';

type SigningPayload = Extract<Props, { isSenderDisabled: false }>['payload'];

export default function SigningPage(data: Props) {
  const cspNonce = useCspNonce();

  if (data.isSenderDisabled) {
    return <DocumentSigningSenderDisabledPage />;
  }

  return (
    <>
      <RecipientBranding branding={data.branding} cspNonce={cspNonce} />
      <SigningPageContent data={data.payload} />
    </>
  );
}

const SigningPageContent = ({ data }: { data: SigningPayload }) => {
  const { sessionData } = useOptionalSession();
  const user = sessionData?.user;

  if (!data.isDocumentAccessValid) {
    return <DocumentSigningAuthPageView email={data.recipientEmail} emailHasAccount={!!data.recipientHasAccount} />;
  }

  if ('csc' in data && data.csc?.state === 'blocked') {
    return <CscRecipientBlockedPage code={data.csc.code} recipientToken={data.envelopeForSigning.recipient.token} />;
  }

  if ('csc' in data && data.csc?.state === 'signing-in-progress') {
    return (
      <CscRecipientSigningInProgressPage
        sessionId={data.csc.sessionId}
        recipientToken={data.envelopeForSigning.recipient.token}
      />
    );
  }

  const { envelope, recipientSignature, recipient } = data.envelopeForSigning;

  if (envelope.deletedAt || envelope.status === DocumentStatus.REJECTED) {
    return (
      <div className={classes.page}>
        <SigningCard3D
          name={recipient.name}
          signature={recipientSignature || undefined}
          signingCelebrationImage={signingCelebration}
        />

        <div className={classes.cancelled}>
          <div className={classes.cancelledStatus}>
            <ClockIcon size={24} weight="duotone" className={classes.cancelledIcon} />
            <span>Document Cancelled</span>
          </div>

          <h2 className={cn(classes.title, classes.mt6)}>
            <span className={classes.cancelledTitle}>"{envelope.title}"</span> is no longer available to sign
          </h2>

          <p className={classes.description}>This document has been cancelled by the owner.</p>

          {user ? (
            <Link href="/" className={cn(classes.link, classes.mt36)}>
              Go Back Home
            </Link>
          ) : (
            <p className={cn(classes.faintText, classes.mt36)}>
              Want to send slick signing links like this one?{' '}
              <Link href="/" className={classes.link}>
                Check out Graffiti
              </Link>
              .
            </p>
          )}
        </div>
      </div>
    );
  }

  return (
    <EnvelopeSigningProvider
      envelopeData={data.envelopeForSigning}
      email={recipient.email}
      fullName={user?.email === recipient.email ? user?.name : recipient.name}
      signature={user?.email === recipient.email ? user?.signature : undefined}
    >
      <DocumentSigningAuthProvider documentAuthOptions={envelope.authOptions} recipient={recipient} user={user}>
        <EnvelopeRenderProvider
          version="current"
          envelope={envelope}
          envelopeItems={envelope.envelopeItems}
          contents={envelope.contents}
          token={recipient.token}
        >
          <DocumentSigningPageViewV2 />
        </EnvelopeRenderProvider>
      </DocumentSigningAuthProvider>
    </EnvelopeSigningProvider>
  );
};
