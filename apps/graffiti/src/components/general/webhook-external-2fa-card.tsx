import { Badge } from '@graffiti/ui/primitives/badge';
import { Button } from '@graffiti/ui/primitives/button';
import { Skeleton } from '@graffiti/ui/primitives/skeleton';
import {
  SplitButton,
  SplitButtonAction,
  SplitButtonDropdown,
  SplitButtonDropdownItem,
} from '@graffiti/ui/primitives/split-button';
import { Group, Text, Title } from '@mantine/core';
import { PaperPlaneTiltIcon, ScrollIcon, TrashIcon } from '@phosphor-icons/react';
import { Link } from '@void/react';
import { Suspense, useState } from 'react';
import { useRefetch, useView } from 'react-fate';
import { usePageRequest } from 'void-fate/react';

import { External2faEndpointView, external2faEndpointRequest } from '~/client/team/views';
import { useCurrentTeam } from '~/providers/team';
import { External2FAEndpointCreateDialog } from '../dialogs/external-2fa-endpoint-create-dialog';
import { External2FAEndpointDeleteDialog } from '../dialogs/external-2fa-endpoint-delete-dialog';
import { External2FAEndpointEditDialog } from '../dialogs/external-2fa-endpoint-edit-dialog';

import { useExternal2FAEndpointTest } from './external-2fa-endpoint-test-button';
import classes from './webhook-external-2fa-card.module.css';

export const WebhookExternal2FACard = () => {
  return (
    <Suspense fallback={<Skeleton className={classes.skeleton} />}>
      <WebhookExternal2FACardContent />
    </Suspense>
  );
};

const WebhookExternal2FACardContent = () => {
  const team = useCurrentTeam();

  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);

  const request = external2faEndpointRequest(team.id);

  const { external2faEndpoint: endpointRef } = usePageRequest(request);
  const refetch = useRefetch(request);

  const endpoint = useView(External2faEndpointView, endpointRef);

  const { sendTest, isPending: isSendingTest } = useExternal2FAEndpointTest();

  return (
    <section aria-label="External 2FA codes" className={classes.card}>
      <div className={classes.details}>
        <Group gap="xs">
          <Title order={3} size="h6">
            External 2FA codes
          </Title>

          <Badge variant={endpoint ? 'default' : 'neutral'} size="small">
            {endpoint ? <>Active</> : <>Not set up</>}
          </Badge>
        </Group>

        {endpoint ? (
          <Text mt={4} size="sm" c="dimmed" truncate title={endpoint.webhookUrl}>
            {endpoint.webhookUrl}
          </Text>
        ) : (
          <Text mt={4} size="sm" c="dimmed">
            Send 2FA codes to your recipients through your own channel, such as SMS.
          </Text>
        )}
      </div>

      {endpoint ? (
        <SplitButton variant="outline" size="sm" className={classes.splitButton}>
          <External2FAEndpointEditDialog
            webhookUrl={endpoint.webhookUrl}
            trigger={<SplitButtonAction>Edit</SplitButtonAction>}
          />

          <SplitButtonDropdown loading={isSendingTest}>
            <SplitButtonDropdownItem asChild>
              <Link href={`/t/${team.url}/settings/webhooks/${endpoint.webhookId}`}>
                <ScrollIcon size={16} className={classes.menuIcon} />
                Logs
              </Link>
            </SplitButtonDropdownItem>

            <SplitButtonDropdownItem onSelect={() => void sendTest()}>
              <PaperPlaneTiltIcon size={16} className={classes.menuIcon} />
              Send test
            </SplitButtonDropdownItem>

            <External2FAEndpointDeleteDialog
              onDeleted={() => void refetch()}
              trigger={
                <SplitButtonDropdownItem asChild onSelect={(e) => e.preventDefault()}>
                  <div>
                    <TrashIcon size={16} className={classes.menuIcon} />
                    Delete
                  </div>
                </SplitButtonDropdownItem>
              }
            />
          </SplitButtonDropdown>
        </SplitButton>
      ) : (
        <Button variant="outline" size="sm" className={classes.setUp} onClick={() => setIsCreateDialogOpen(true)}>
          Set up
        </Button>
      )}

      {/* Rendered outside the branches above: creating the endpoint switches the branch while this still shows the secret. */}
      <External2FAEndpointCreateDialog
        open={isCreateDialogOpen}
        onOpenChange={setIsCreateDialogOpen}
        onCreated={() => void refetch()}
      />
    </section>
  );
};
