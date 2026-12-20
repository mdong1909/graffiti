import { authClient } from '@graffiti/auth/client';
import { getOptionalSession } from '@graffiti/auth/server/lib/utils/get-session';
import { db } from '@graffiti/db';
import { organisations } from '@graffiti/db/schema';
import { AppError, AppErrorCode } from '@graffiti/lib/errors/app-error';
import { Button } from '@graffiti/ui/primitives/button';
import { Checkbox } from '@graffiti/ui/primitives/checkbox';
import { useToast } from '@graffiti/ui/primitives/use-toast';
import { eq } from 'drizzle-orm';
import { MailsIcon } from 'lucide-react';
import { useState } from 'react';
import { Link, redirect, useSearchParams } from 'react-router';

import { GenericErrorLayout } from '~/components/general/generic-error-layout';
import { appMetaTags } from '~/utils/meta';

import type { Route } from './+types/o.$orgUrl.signin';

export function meta() {
  return appMetaTags('Sign In');
}

export function ErrorBoundary() {
  return (
    <GenericErrorLayout
      errorCode={404}
      errorCodeMap={{
        404: {
          heading: 'Authentication Portal Not Found',
          subHeading: '404 Not Found',
          message: 'The organisation authentication portal does not exist, or is not configured',
        },
      }}
      primaryButton={
        <Button asChild>
          <Link to={`/`}>Go back</Link>
        </Button>
      }
      secondaryButton={null}
    />
  );
}

export async function loader({ request, params }: Route.LoaderArgs) {
  const { session, user } = await getOptionalSession(request);

  const isAuthenticated = session !== null;

  const orgUrl = params.orgUrl;

  const organisation = await db.query.organisations.findFirst({
    where: eq(organisations.url, orgUrl),
    columns: {
      name: true,
    },
    with: {
      organisationClaim: true,
      organisationAuthenticationPortal: {
        columns: {
          enabled: true,
        },
      },
      members: {
        columns: {
          userId: true,
        },
      },
    },
  });

  if (
    !organisation ||
    !organisation.organisationAuthenticationPortal.enabled ||
    !organisation.organisationClaim.flags.authenticationPortal
  ) {
    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: 'Organisation not found',
    });
  }

  // Redirect to organisation if already signed in and a member of the organisation.
  if (isAuthenticated && user && organisation.members.some((member) => member.userId === user.id)) {
    throw redirect(`/o/${orgUrl}`);
  }

  return {
    organisationName: organisation.name,
    orgUrl,
  };
}

export default function OrganisationSignIn({ loaderData }: Route.ComponentProps) {
  const [searchParams] = useSearchParams();

  const { organisationName, orgUrl } = loaderData;

  const { toast } = useToast();

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isConfirmationChecked, setIsConfirmationChecked] = useState(false);

  const action = searchParams.get('action');

  const onSignInWithOIDCClick = async () => {
    setIsSubmitting(true);

    try {
      await authClient.oidc.org.signIn({
        orgUrl,
      });
    } catch {
      toast({
        title: 'An unknown error occurred',
        description: 'We encountered an unknown error while attempting to sign you In. Please try again later.',
        variant: 'destructive',
      });
    }

    setIsSubmitting(false);
  };

  if (action === 'verification-required') {
    return (
      <div className="w-screen max-w-lg px-4">
        <div className="flex items-start">
          <div className="mt-1 mr-4 hidden md:block">
            <MailsIcon className="h-10 w-10 text-primary" strokeWidth={2} />
          </div>
          <div className="">
            <h2 className="font-bold text-2xl md:text-4xl">Confirmation email sent</h2>

            <p className="mt-4 text-muted-foreground">
              To gain access to your account, please confirm your email address by clicking on the confirmation link
              from your inbox.
            </p>

            <div className="mt-4 flex items-center gap-x-2">
              <Button asChild>
                <Link to={`/o/${orgUrl}/signin`} replace>
                  Return
                </Link>
              </Button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="w-screen max-w-lg px-4">
      <div className="z-10 rounded-xl border border-border bg-neutral-100 p-6 dark:bg-background">
        <h1 className="font-semibold text-2xl">Welcome to {organisationName}</h1>

        <p className="mt-2 text-muted-foreground text-sm">Sign in to your account</p>

        <hr className="-mx-6 my-4" />

        <div className="mb-4 flex items-center gap-x-2">
          <Checkbox
            id={`flag-3rd-party-service`}
            checked={isConfirmationChecked}
            onCheckedChange={(checked) => setIsConfirmationChecked(checked === 'indeterminate' ? false : checked)}
          />

          <label
            className="ml-2 flex flex-row items-center text-muted-foreground text-sm"
            htmlFor={`flag-3rd-party-service`}
          >
            I understand that I am providing my credentials to a 3rd party service configured by this organisation
          </label>
        </div>

        <Button
          type="button"
          size="lg"
          variant="outline"
          className="w-full bg-background"
          loading={isSubmitting}
          disabled={!isConfirmationChecked}
          onClick={onSignInWithOIDCClick}
        >
          Sign In
        </Button>

        <div className="relative mt-2 flex items-center justify-center gap-x-4 py-2 text-xs uppercase">
          <div className="h-px flex-1 bg-border" />
          <span className="bg-transparent text-muted-foreground">OR</span>
          <div className="h-px flex-1 bg-border" />
        </div>

        <div className="mt-1 flex items-center justify-center text-muted-foreground text-xs">
          <Link to="/signin">Return to Graffiti sign in page here</Link>
        </div>
      </div>
    </div>
  );
}
