import { trpc } from '@documenso/trpc/react';
import { Badge } from '@documenso/ui/primitives/badge';
import { Button } from '@documenso/ui/primitives/button';
import { SpinnerBox } from '@documenso/ui/primitives/spinner';
import { PencilIcon, TerminalIcon } from 'lucide-react';
import { Link } from 'react-router';

import { WebhookEditDialog } from '~/components/dialogs/webhook-edit-dialog';
import { WebhookTestDialog } from '~/components/dialogs/webhook-test-dialog';
import { GenericErrorLayout } from '~/components/general/generic-error-layout';
import { SettingsHeader } from '~/components/general/settings-header';
import { WebhookCallsTable } from '~/components/tables/webhook-calls-table';
import { useCurrentTeam } from '~/providers/team';
import { appMetaTags } from '~/utils/meta';

import type { Route } from './+types/settings.webhooks.$id._index';

export function meta() {
  return appMetaTags('Webhooks');
}

export default function WebhookPage({ params }: Route.ComponentProps) {
  const team = useCurrentTeam();

  // The version 1 routes cannot read the external 2FA endpoint, so it is loaded through its own route.
  const { data: external2FAEndpoint, isLoading: isExternal2FAEndpointLoading } =
    trpc.webhook.external2FAEndpoint.get.useQuery();

  const isExternal2FAEndpoint = external2FAEndpoint?.id === params.id;

  const { data: webhook, isLoading } = trpc.webhook.getWebhookById.useQuery(
    {
      id: params.id,
    },
    { enabled: !!params.id && !isExternal2FAEndpointLoading && !isExternal2FAEndpoint, retry: false },
  );

  if (isLoading || isExternal2FAEndpointLoading) {
    return <SpinnerBox className="py-32" />;
  }

  if (isExternal2FAEndpoint) {
    return (
      <div>
        <SettingsHeader hideDivider title="External 2FA codes" subtitle={external2FAEndpoint.webhookUrl} />

        <div className="mt-4">
          <WebhookCallsTable webhookId={params.id} hasEventFilter={false} />
        </div>
      </div>
    );
  }

  // Todo: Update UI, currently out of place.
  if (!webhook) {
    return (
      <GenericErrorLayout
        errorCode={404}
        errorCodeMap={{
          404: {
            heading: 'Webhook not found',
            subHeading: '404 Webhook not found',
            message: 'The webhook you are looking for may have been removed, renamed or may have never existed.',
          },
        }}
        primaryButton={
          <Button asChild>
            <Link to={`/t/${team.url}/settings/webhooks`}>Go back</Link>
          </Button>
        }
        secondaryButton={null}
      />
    );
  }

  return (
    <div>
      <SettingsHeader
        hideDivider
        title="Webhook"
        badge={
          <Badge variant={webhook.enabled ? 'default' : 'secondary'}>
            {webhook.enabled ? <>Enabled</> : <>Disabled</>}
          </Badge>
        }
        subtitle={webhook.webhookUrl}
      >
        <div className="flex gap-2">
          <WebhookTestDialog webhook={webhook}>
            <Button variant="outline" disabled={!webhook.enabled}>
              <TerminalIcon className="mr-2 h-4 w-4" />
              Test
            </Button>
          </WebhookTestDialog>

          <WebhookEditDialog
            webhook={webhook}
            trigger={
              <Button>
                <PencilIcon className="mr-2 h-4 w-4" />
                Edit
              </Button>
            }
          />
        </div>
      </SettingsHeader>

      <div className="mt-4">
        <WebhookCallsTable webhookId={params.id} />
      </div>
    </div>
  );
}
