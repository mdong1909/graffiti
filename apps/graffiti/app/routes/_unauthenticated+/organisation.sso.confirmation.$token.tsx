import { db } from '@graffiti/db';
import { organisations, verificationTokens } from '@graffiti/db/schema';
import { ORGANISATION_ACCOUNT_LINK_VERIFICATION_TOKEN_IDENTIFIER } from '@graffiti/lib/constants/organisations';
import { ZOrganisationAccountLinkMetadataSchema } from '@graffiti/lib/types/organisation';
import { formatAvatarUrl } from '@graffiti/lib/utils/avatars';
import { formatOrganisationLoginPath } from '@graffiti/lib/utils/organisation-authentication-portal';
import { extractInitials } from '@graffiti/lib/utils/recipient-formatter';
import { trpc } from '@graffiti/trpc/react';
import { Alert, AlertDescription } from '@graffiti/ui/primitives/alert';
import { AvatarWithText } from '@graffiti/ui/primitives/avatar';
import { Badge } from '@graffiti/ui/primitives/badge';
import { Button } from '@graffiti/ui/primitives/button';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@graffiti/ui/primitives/card';
import { Checkbox } from '@graffiti/ui/primitives/checkbox';
import { Separator } from '@graffiti/ui/primitives/separator';
import { useToast } from '@graffiti/ui/primitives/use-toast';
import { and, eq } from 'drizzle-orm';
import { AlertTriangle, Building2, Database, Eye, Settings, UserCircle2 } from 'lucide-react';
import { useState } from 'react';
import { data, isRouteErrorResponse, useNavigate } from 'react-router';
import { match } from 'ts-pattern';

import { defaultErrorCodeMap, GenericErrorLayout } from '~/components/general/generic-error-layout';

import type { Route } from './+types/organisation.sso.confirmation.$token';

export function ErrorBoundary({ error }: Route.ErrorBoundaryProps) {
  const errorData: unknown = isRouteErrorResponse(error) ? error.data : null;
  const errorCode = typeof errorData === 'object' && errorData !== null && 'type' in errorData ? errorData.type : 500;

  const errorMap = match(errorCode)
    .with('invalid-token', () => ({
      subHeading: '400 Error',
      heading: 'Invalid Token',
      message: 'The token is invalid or has expired.',
    }))
    .otherwise(() => defaultErrorCodeMap[500]);

  return <GenericErrorLayout errorCode={500} errorCodeMap={{ 500: errorMap }} secondaryButton={null} />;
}

export async function loader({ params }: Route.LoaderArgs) {
  const { token } = params;

  if (!token) {
    throw data({
      type: 'invalid-token',
    });
  }

  const verificationToken = await db.query.verificationTokens.findFirst({
    where: and(
      eq(verificationTokens.token, token),
      eq(verificationTokens.identifier, ORGANISATION_ACCOUNT_LINK_VERIFICATION_TOKEN_IDENTIFIER),
    ),
    with: {
      user: {
        columns: {
          name: true,
          email: true,
          avatarImageId: true,
        },
      },
    },
  });

  if (!verificationToken || verificationToken.completed || verificationToken.expires < new Date()) {
    throw data({
      type: 'invalid-token',
    });
  }

  const metadata = ZOrganisationAccountLinkMetadataSchema.safeParse(verificationToken.metadata);

  if (!metadata.success) {
    throw data({
      type: 'invalid-token',
    });
  }

  const organisation = await db.query.organisations.findFirst({
    where: eq(organisations.id, metadata.data.organisationId),
    columns: {
      name: true,
      url: true,
      avatarImageId: true,
    },
  });

  if (!organisation) {
    throw data({
      type: 'invalid-token',
    });
  }

  return {
    token,
    type: metadata.data.type,
    user: {
      name: verificationToken.user.name,
      email: verificationToken.user.email,
      avatar: verificationToken.user.avatarImageId,
    },
    organisation: {
      name: organisation.name,
      url: organisation.url,
      avatar: organisation.avatarImageId,
    },
  } as const;
}

export default function OrganisationSsoConfirmationTokenPage({ loaderData }: Route.ComponentProps) {
  const { token, type, user, organisation } = loaderData;

  const { toast } = useToast();
  const navigate = useNavigate();

  const [isConfirmationChecked, setIsConfirmationChecked] = useState(false);

  const { mutate: declineLinkOrganisationAccount, isPending: isDeclining } =
    trpc.enterprise.organisation.authenticationPortal.declineLinkAccount.useMutation({
      onSuccess: async () => {
        await navigate('/');

        toast({
          title: 'Account link declined',
        });
      },
      onError: (error) => {
        toast({
          title: 'Error declining account link',
          description: error.message,
        });
      },
    });

  const { mutate: linkOrganisationAccount, isPending: isLinking } =
    trpc.enterprise.organisation.authenticationPortal.linkAccount.useMutation({
      onSuccess: async () => {
        await navigate(formatOrganisationLoginPath(organisation.url));

        toast({
          title: 'Account linked successfully',
        });
      },
      onError: (error) => {
        toast({
          title: 'Error linking account',
          description: error.message,
        });
      },
    });

  return (
    <div>
      <Card className="w-full max-w-2xl border">
        <CardHeader>
          <CardTitle>{type === 'link' ? <>Account Linking Request</> : <>Account Creation Request</>}</CardTitle>
          <CardDescription>
            {type === 'link' ? (
              <>An organisation wants to link your account. Please review the details below.</>
            ) : (
              <>An organisation wants to create an account for you. Please review the details below.</>
            )}
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-6">
          {/* Current User Section */}
          <div className="space-y-3">
            <h3 className="flex items-center gap-2 font-semibold text-muted-foreground">
              <UserCircle2 className="h-4 w-4" />
              Your Account
            </h3>
            <div className="flex items-center justify-between gap-3 rounded-lg bg-muted/50 p-3">
              <AvatarWithText
                avatarSrc={formatAvatarUrl(user.avatar)}
                avatarFallback={extractInitials(user.name || user.email)}
                primaryText={user.name}
                secondaryText={user.email}
              />

              <Badge variant="secondary">Account</Badge>
            </div>
          </div>

          <Separator />

          {/* Organisation Section */}
          <div className="space-y-3">
            <h3 className="flex items-center gap-2 font-semibold text-muted-foreground">
              <Building2 className="h-4 w-4" />
              Requesting Organisation
            </h3>
            <div className="flex items-center justify-between gap-3 rounded-lg bg-muted/50 p-3">
              <AvatarWithText
                avatarSrc={formatAvatarUrl(organisation.avatar)}
                avatarFallback={extractInitials(organisation.name)}
                primaryText={organisation.name}
                secondaryText={`/o/${organisation.url}`}
              />

              <Badge variant="secondary">Organisation</Badge>
            </div>
          </div>

          <Separator />

          {/* Warnings Section */}
          <div className="space-y-3">
            <h3 className="flex items-center gap-2 font-semibold text-muted-foreground">
              <AlertTriangle className="h-4 w-4" />
              Important: What This Means
            </h3>
            <div className="space-y-3 rounded-lg border p-4">
              <p className="font-medium text-sm">
                By accepting this request, you grant {organisation.name} the following permissions:
              </p>
              <ul className="space-y-2 text-sm">
                <li className="flex items-start gap-2">
                  <Eye className="mt-0.5 h-4 w-4 flex-shrink-0" />
                  <span>
                    <span className="font-semibold text-muted-foreground">Full account access:</span> View all your
                    profile information, settings, and activity
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <Settings className="mt-0.5 h-4 w-4 flex-shrink-0" />
                  <span>
                    <span className="font-semibold text-muted-foreground">Account management:</span> Modify your account
                    settings, permissions, and preferences
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <Database className="mt-0.5 h-4 w-4 flex-shrink-0" />
                  <span>
                    <span className="font-semibold text-muted-foreground">Data access:</span> Access all data associated
                    with your account
                  </span>
                </li>
              </ul>

              <Alert variant="warning" className="mt-3">
                <AlertDescription>
                  This organisation will have administrative control over your account. You can revoke this access
                  later, but they will retain access to any data they've already collected.
                </AlertDescription>
              </Alert>
            </div>
          </div>

          <div className="mb-4 flex items-center gap-x-2">
            <Checkbox
              id={`accept-conditions`}
              checked={isConfirmationChecked}
              onCheckedChange={(checked) => setIsConfirmationChecked(checked === 'indeterminate' ? false : checked)}
            />

            <label
              className="ml-2 flex flex-row items-center text-muted-foreground text-sm"
              htmlFor={`accept-conditions`}
            >
              I agree to link my account with this organization
            </label>
          </div>
        </CardContent>

        <CardFooter className="flex justify-end gap-3">
          <Button
            variant="outline"
            disabled={isDeclining || isLinking}
            onClick={() => declineLinkOrganisationAccount({ token })}
          >
            Decline
          </Button>

          <Button
            disabled={!isConfirmationChecked || isDeclining || isLinking}
            loading={isLinking}
            onClick={() => linkOrganisationAccount({ token })}
          >
            Accept & Link Account
          </Button>
        </CardFooter>
      </Card>
    </div>
  );
}
