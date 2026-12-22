import { formatDate } from "@graffiti/shared/utils/format-date.ts";
import { Badge } from "@graffiti/ui/primitives/badge";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@graffiti/ui/primitives/dropdown-menu";
import { EmptyNote } from "@graffiti/ui/primitives/empty-note";
import { Mark } from "@graffiti/ui/primitives/mark";
import { ListRow, ListRowMenuButton, RowList } from "@graffiti/ui/primitives/row-list";
import { Section, Sections } from "@graffiti/ui/primitives/section";
import { PencilSimpleIcon, ScrollIcon, TrashIcon, WebhooksLogoIcon } from "@phosphor-icons/react";
import { Link } from "@void/react";
import { useListView, useRefetch, useView, useViews } from "react-fate";
import type { FatePageMode } from "void-fate/react";
import { usePageRequest } from "void-fate/react";

import { AppFatePage } from "~/client/fate/app-fate-page";
import {
  TeamWebhookListView,
  TeamWebhooksView,
  teamWebhooksRequest,
  WebhookView,
} from "~/client/webhook/views";
import { WebhookCreateDialog } from "~/components/dialogs/webhook-create-dialog";
import { WebhookDeleteDialog } from "~/components/dialogs/webhook-delete-dialog";
import { WebhookEditDialog } from "~/components/dialogs/webhook-edit-dialog";
import { SettingsHeader } from "~/components/general/settings-header";
import { WebhookExternal2FACard } from "~/components/general/webhook-external-2fa-card";
import { useCurrentTeam } from "~/providers/team";

import type { Props } from "./index.server";

import pageClasses from "~/components/pages/page.module.css";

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

  return (
    <div>
      <SettingsHeader
        hideDivider
        title="Webhooks"
        subtitle="On this page, you can create new Webhooks and manage the existing ones."
      >
        <WebhookCreateDialog onCreated={() => void refetch()} />
      </SettingsHeader>

      <Sections>
        <WebhookExternal2FACard />

        <Section title="Webhooks">
          {webhooks.length === 0 ? (
            <EmptyNote icon={WebhooksLogoIcon} bordered>
              You have no webhooks yet. Your webhooks will be shown here once you create them.
            </EmptyNote>
          ) : (
            <RowList bordered data-testid="webhooks-list">
              {webhooks.map((webhook) => (
                <ListRow
                  key={webhook.id}
                  href={`/t/${team.url}/settings/webhooks/${webhook.id}`}
                  component={Link}
                  mark={<Mark color="gray" icon={WebhooksLogoIcon} />}
                  title={webhook.webhookUrl}
                  summary={
                    <span title={webhook.events.join(", ")}>
                      Listening to{" "}
                      {webhook.events.length === 1 ? "1 event" : `${webhook.events.length} events`}
                    </span>
                  }
                  time={formatDate(webhook.createdAt)}
                  status={
                    <Badge variant={webhook.enabled ? "default" : "neutral"} size="small">
                      {webhook.enabled ? "Enabled" : "Disabled"}
                    </Badge>
                  }
                  end={<WebhookActions webhook={webhook} />}
                />
              ))}
            </RowList>
          )}
        </Section>
      </Sections>
    </div>
  );
};

type WebhookRow = {
  id: string;
  webhookUrl: string;
  events: Array<string>;
  enabled: boolean;
};

const WebhookActions = ({ webhook }: { webhook: WebhookRow }) => {
  const team = useCurrentTeam();

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <ListRowMenuButton label={webhook.webhookUrl} data-testid="webhook-table-action-btn" />
      </DropdownMenuTrigger>

      <DropdownMenuContent align="end" forceMount>
        <DropdownMenuLabel>Action</DropdownMenuLabel>

        <DropdownMenuItem asChild>
          <Link href={`/t/${team.url}/settings/webhooks/${webhook.id}`}>
            <ScrollIcon size={14} className={pageClasses.icon} />
            Logs
          </Link>
        </DropdownMenuItem>

        <WebhookEditDialog
          webhook={webhook}
          trigger={
            <DropdownMenuItem asChild onSelect={(e) => e.preventDefault()}>
              <div>
                <PencilSimpleIcon size={14} className={pageClasses.icon} />
                Edit
              </div>
            </DropdownMenuItem>
          }
        />

        <WebhookDeleteDialog webhook={webhook}>
          <DropdownMenuItem asChild onSelect={(e) => e.preventDefault()}>
            <div>
              <TrashIcon size={14} className={pageClasses.icon} />
              Delete
            </div>
          </DropdownMenuItem>
        </WebhookDeleteDialog>
      </DropdownMenuContent>
    </DropdownMenu>
  );
};
