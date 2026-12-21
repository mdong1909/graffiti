import signingCelebration from '@graffiti/assets/images/signing-celebration.png';
import { DocumentStatus } from '@graffiti/db/enums';
import { EnvelopeRenderProvider } from '@graffiti/lib/client-only/providers/envelope-render-provider';
import { useOptionalSession } from '@graffiti/lib/client-only/providers/session';
import { SigningCard3D } from '@graffiti/ui/components/signing-card';
import { Link } from '@void/react';
import { Clock8 } from 'lucide-react';

import { CscRecipientBlockedPage } from '~/components/general/document-signing/csc-recipient-blocked-page';
import { CscRecipientSigningInProgressPage } from '~/components/general/document-signing/csc-recipient-signing-in-progress-page';
import { DocumentSigningAuthPageView } from '~/components/general/document-signing/document-signing-auth-page';
import { DocumentSigningAuthProvider } from '~/components/general/document-signing/document-signing-auth-provider';
import { DocumentSigningPageViewV2 } from '~/components/general/document-signing/document-signing-page-view-v2';
import { DocumentSigningSenderDisabledPage } from '~/components/general/document-signing/document-signing-sender-disabled-page';
import { EnvelopeSigningProvider } from '~/components/general/document-signing/envelope-signing-provider';
import { RecipientBranding } from '~/components/general/recipient-branding';
import { useCspNonce } from '~/utils/nonce';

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
      <div className="-mx-4 flex max-w-[100vw] flex-col items-center overflow-x-hidden px-4 pt-16 md:-mx-8 md:px-8 lg:pt-16 xl:pt-24">
        <SigningCard3D
          name={recipient.name}
          signature={recipientSignature || undefined}
          signingCelebrationImage={signingCelebration}
        />

        <div className="relative mt-2 flex w-full flex-col items-center">
          <div className="mt-8 flex items-center text-center text-red-600">
            <Clock8 className="mr-2 h-5 w-5" />
            <span className="text-sm">Document Cancelled</span>
          </div>

          <h2 className="mt-6 max-w-[35ch] text-center font-semibold text-2xl leading-normal md:text-3xl lg:text-4xl">
            <span className="mt-1.5 block">"{envelope.title}"</span> is no longer available to sign
          </h2>

          <p className="mt-2.5 max-w-[60ch] text-center font-medium text-muted-foreground/60 text-sm md:text-base">
            This document has been cancelled by the owner.
          </p>

          {user ? (
            <Link href="/" className="mt-36 text-documenso-700 hover:text-documenso-600">
              Go Back Home
            </Link>
          ) : (
            <p className="mt-36 text-muted-foreground/60 text-sm">
              Want to send slick signing links like this one?{' '}
              <Link href="https://documenso.com" className="text-documenso-700 hover:text-documenso-600">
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
