import { trpc } from '@graffiti/trpc/react';
import { Badge } from '@graffiti/ui/primitives/badge';
import { Button } from '@graffiti/ui/primitives/button';
import { SpinnerBox } from '@graffiti/ui/primitives/spinner';
import { Link } from '@void/react';
import { PencilIcon, TerminalIcon } from 'lucide-react';
import { useView } from 'react-fate';
import { usePageRequest } from 'void-fate/react';
import type { FatePageMode } from 'void-fate/react';

import { AppFatePage } from '~/client/fate/app-fate-page';
import { WebhookView, webhookRequest } from '~/client/webhook/views';

import { WebhookEditDialog } from '~/components/dialogs/webhook-edit-dialog';
import { WebhookTestDialog } from '~/components/dialogs/webhook-test-dialog';
import { GenericErrorLayout } from '~/components/general/generic-error-layout';
import { SettingsHeader } from '~/components/general/settings-header';
import { WebhookCallsTable } from '~/components/tables/webhook-calls-table';
import { useCurrentTeam } from '~/providers/team';

import type { Props } from './index.server';

export default function WebhookPage({ webhookId, ...page }: Props) {
  return (
    <AppFatePage {...page} record={webhookId}>
      {(mode) => <WebhookPageContent webhookId={webhookId} mode={mode} />}
    </AppFatePage>
  );
}

const WebhookPageContent = ({ webhookId, mode }: { webhookId: string; mode: FatePageMode }) => {
  const team = useCurrentTeam();

  const { webhook: webhookRef } = usePageRequest(webhookRequest(webhookId), { mode });
  const webhook = useView(WebhookView, webhookRef);

  // The team webhook reads leave out the external 2FA endpoint, which tRPC still serves.
  const { data: external2FAEndpoint, isLoading: isExternal2FAEndpointLoading } =
    trpc.webhook.external2FAEndpoint.get.useQuery(undefined, {
      enabled: !webhook,
    });

  if (!webhook && isExternal2FAEndpointLoading) {
    return <SpinnerBox className="py-32" />;
  }

  if (!webhook && external2FAEndpoint?.id === webhookId) {
    return (
      <div>
        <SettingsHeader hideDivider title="External 2FA codes" subtitle={external2FAEndpoint.webhookUrl} />

        <div className="mt-4">
          <WebhookCallsTable webhookId={webhookId} hasEventFilter={false} />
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
            <Link href={`/t/${team.url}/settings/webhooks`}>Go back</Link>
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
        <WebhookCallsTable webhookId={webhookId} />
      </div>
    </div>
  );
};
