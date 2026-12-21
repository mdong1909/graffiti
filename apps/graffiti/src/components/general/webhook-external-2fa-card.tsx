import { Badge } from '@graffiti/ui/primitives/badge';
import { Button } from '@graffiti/ui/primitives/button';
import { Skeleton } from '@graffiti/ui/primitives/skeleton';
import {
  SplitButton,
  SplitButtonAction,
  SplitButtonDropdown,
  SplitButtonDropdownItem,
} from '@graffiti/ui/primitives/split-button';
import { Link } from '@void/react';
import { ScrollTextIcon, SendIcon, Trash2Icon } from 'lucide-react';
import { Suspense, useState } from 'react';
import { useRefetch, useView } from 'react-fate';
import { usePageRequest } from 'void-fate/react';

import { External2faEndpointView, external2faEndpointRequest } from '~/client/team/views';
import { useCurrentTeam } from '~/providers/team';
import { External2FAEndpointCreateDialog } from '../dialogs/external-2fa-endpoint-create-dialog';
import { External2FAEndpointDeleteDialog } from '../dialogs/external-2fa-endpoint-delete-dialog';
import { External2FAEndpointEditDialog } from '../dialogs/external-2fa-endpoint-edit-dialog';

import { useExternal2FAEndpointTest } from './external-2fa-endpoint-test-button';

export const WebhookExternal2FACard = () => {
  return (
    <Suspense fallback={<Skeleton className="h-20 w-full rounded-lg" />}>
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
    <section
      aria-label="External 2FA codes"
      className="flex flex-col gap-4 rounded-lg border border-border p-4 md:flex-row md:items-center md:justify-between"
    >
      <div className="min-w-0">
        <div className="flex items-center gap-2">
          <h3 className="font-semibold text-foreground text-sm">External 2FA codes</h3>

          <Badge variant={endpoint ? 'default' : 'neutral'} size="small">
            {endpoint ? <>Active</> : <>Not set up</>}
          </Badge>
        </div>

        {endpoint ? (
          <p className="mt-1 truncate text-muted-foreground text-sm" title={endpoint.webhookUrl}>
            {endpoint.webhookUrl}
          </p>
        ) : (
          <p className="mt-1 text-muted-foreground text-sm">
            Send 2FA codes to your recipients through your own channel, such as SMS.
          </p>
        )}
      </div>

      {endpoint ? (
        <SplitButton variant="outline" size="sm" className="flex-shrink-0 self-start md:self-center">
          <External2FAEndpointEditDialog
            webhookUrl={endpoint.webhookUrl}
            trigger={<SplitButtonAction>Edit</SplitButtonAction>}
          />

          <SplitButtonDropdown loading={isSendingTest}>
            <SplitButtonDropdownItem asChild>
              <Link href={`/t/${team.url}/settings/webhooks/${endpoint.webhookId}`}>
                <ScrollTextIcon className="mr-2 h-4 w-4" />
                Logs
              </Link>
            </SplitButtonDropdownItem>

            <SplitButtonDropdownItem onSelect={() => void sendTest()}>
              <SendIcon className="mr-2 h-4 w-4" />
              Send test
            </SplitButtonDropdownItem>

            <External2FAEndpointDeleteDialog
              onDeleted={() => void refetch()}
              trigger={
                <SplitButtonDropdownItem asChild onSelect={(e) => e.preventDefault()}>
                  <div>
                    <Trash2Icon className="mr-2 h-4 w-4" />
                    Delete
                  </div>
                </SplitButtonDropdownItem>
              }
            />
          </SplitButtonDropdown>
        </SplitButton>
      ) : (
        <Button variant="outline" size="sm" className="flex-shrink-0" onClick={() => setIsCreateDialogOpen(true)}>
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
