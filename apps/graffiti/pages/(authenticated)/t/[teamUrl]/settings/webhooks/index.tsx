import { Badge } from '@graffiti/ui/primitives/badge';
import { DataTable } from '@graffiti/ui/primitives/data-table';
import type { DataTableColumnDef } from '@graffiti/ui/primitives/data-table';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from '@graffiti/ui/primitives/dropdown-menu';
import { Link } from '@void/react';
import { EditIcon, MoreHorizontalIcon, ScrollTextIcon, Trash2Icon } from 'lucide-react';
import { useMemo } from 'react';
import { useListView, useRefetch, useView, useViews } from 'react-fate';
import type { FatePageMode } from 'void-fate/react';
import { usePageRequest } from 'void-fate/react';

import { formatDate } from '@graffiti/lib/utils/format-date';
import { AppFatePage } from '~/client/fate/app-fate-page';
import { TeamWebhookListView, TeamWebhooksView, teamWebhooksRequest, WebhookView } from '~/client/webhook/views';
import { WebhookCreateDialog } from '~/components/dialogs/webhook-create-dialog';
import { WebhookDeleteDialog } from '~/components/dialogs/webhook-delete-dialog';
import { WebhookEditDialog } from '~/components/dialogs/webhook-edit-dialog';
import { SettingsHeader } from '~/components/general/settings-header';
import { WebhookExternal2FACard } from '~/components/general/webhook-external-2fa-card';
import { useCurrentTeam } from '~/providers/team';

import type { Props } from './index.server';

export default function WebhookPage({ teamUrl, ...page }: Props) {
  return (
    <AppFatePage {...page} record={teamUrl}>
      {(mode) => <WebhookPageContent teamUrl={teamUrl} mode={mode} />}
    </AppFatePage>
  );
}

const WebhookPageContent = ({ teamUrl, mode }: { teamUrl: string; mode: FatePageMode }) => {
  const team = useCurrentTeam();

  const request = teamWebhooksRequest(teamUrl);

  const { team: teamRef } = usePageRequest(request, { mode });
  const refetch = useRefetch(request);

  const teamWebhooks = useView(TeamWebhooksView, teamRef);
  const [items = []] = useListView(TeamWebhookListView, teamWebhooks?.webhooks);
  const webhooks = useViews(
    WebhookView,
    items.map(({ node }) => node),
  );

  const results = {
    data: webhooks,
    perPage: 0,
    currentPage: 0,
    totalPages: 0,
  };

  const columns = useMemo(() => {
    return [
      {
        header: 'Webhook',
        cell: ({ row }) => (
          <Link href={`/t/${team.url}/settings/webhooks/${row.original.id}`}>
            <p className="text-muted-foreground text-xs">{row.original.id}</p>
            <p className="max-w-sm truncate font-semibold text-foreground text-xs" title={row.original.webhookUrl}>
              {row.original.webhookUrl}
            </p>
          </Link>
        ),
      },
      {
        header: 'Status',
        cell: ({ row }) => (
          <Badge variant={row.original.enabled ? 'default' : 'neutral'} size="small">
            {row.original.enabled ? <>Enabled</> : <>Disabled</>}
          </Badge>
        ),
      },
      {
        header: 'Listening to',
        cell: ({ row }) => (
          <p className="text-foreground" title={row.original.events.join(', ')}>
            {row.original.events.length === 1 ? '1 Event' : `${row.original.events.length} Events`}
          </p>
        ),
      },
      {
        header: 'Created',
        cell: ({ row }) => formatDate(row.original.createdAt),
      },
      {
        header: 'Actions',
        cell: ({ row }) => <WebhookTableActionDropdown webhook={row.original} />,
      },
    ] satisfies Array<DataTableColumnDef<(typeof webhooks)[number]>>;
  }, []);

  return (
    <div>
      <SettingsHeader
        hideDivider
        title="Webhooks"
        subtitle="On this page, you can create new Webhooks and manage the existing ones."
      >
        <WebhookCreateDialog onCreated={() => void refetch()} />
      </SettingsHeader>

      <div className="mb-4">
        <WebhookExternal2FACard />
      </div>

      <DataTable
        columns={columns}
        data={[...results.data]}
        perPage={results.perPage}
        currentPage={results.currentPage}
        totalPages={results.totalPages}
        emptyState={
          <div className="flex h-60 flex-col items-center justify-center gap-y-4 text-muted-foreground/60">
            <p>You have no webhooks yet. Your webhooks will be shown here once you create them.</p>
          </div>
        }
      />
    </div>
  );
};

type WebhookRow = {
  id: string;
  webhookUrl: string;
  events: Array<string>;
  enabled: boolean;
};

const WebhookTableActionDropdown = ({ webhook }: { webhook: WebhookRow }) => {
  const team = useCurrentTeam();

  return (
    <DropdownMenu>
      <DropdownMenuTrigger data-testid="webhook-table-action-btn">
        <MoreHorizontalIcon className="h-5 w-5 text-muted-foreground" />
      </DropdownMenuTrigger>

      <DropdownMenuContent align="end" forceMount>
        <DropdownMenuLabel>Action</DropdownMenuLabel>

        <DropdownMenuItem asChild>
          <Link href={`/t/${team.url}/settings/webhooks/${webhook.id}`}>
            <ScrollTextIcon className="mr-2 h-4 w-4" />
            Logs
          </Link>
        </DropdownMenuItem>

        <WebhookEditDialog
          webhook={webhook}
          trigger={
            <DropdownMenuItem asChild onSelect={(e) => e.preventDefault()}>
              <div>
                <EditIcon className="mr-2 h-4 w-4" />
                Edit
              </div>
            </DropdownMenuItem>
          }
        />

        <WebhookDeleteDialog webhook={webhook}>
          <DropdownMenuItem asChild onSelect={(e) => e.preventDefault()}>
            <div>
              <Trash2Icon className="mr-2 h-4 w-4" />
              Delete
            </div>
          </DropdownMenuItem>
        </WebhookDeleteDialog>
      </DropdownMenuContent>
    </DropdownMenu>
  );
};
