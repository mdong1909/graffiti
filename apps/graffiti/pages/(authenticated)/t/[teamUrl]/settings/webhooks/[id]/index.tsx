import { Badge } from "@graffiti/ui/primitives/badge";
import { Button } from "@graffiti/ui/primitives/button";
import { Section, Sections } from "@graffiti/ui/primitives/section";
import { Group } from "@mantine/core";
import { PencilSimpleIcon, TerminalIcon } from "@phosphor-icons/react";
import { Link } from "@void/react";
import { useView } from "react-fate";
import { usePageRequest } from "void-fate/react";
import type { FatePageMode } from "void-fate/react";

import { AppFatePage } from "~/client/fate/app-fate-page";
import { External2faEndpointView, external2faEndpointRequest } from "~/client/team/views";
import { WebhookView, webhookRequest } from "~/client/webhook/views";

import { WebhookEditDialog } from "~/components/dialogs/webhook-edit-dialog";
import { WebhookTestDialog } from "~/components/dialogs/webhook-test-dialog";
import { GenericErrorLayout } from "~/components/general/generic-error-layout";
import { SettingsHeader } from "~/components/general/settings-header";
import { WebhookCallsTable } from "~/components/tables/webhook-calls-table";
import { useCurrentTeam } from "~/providers/team";
import pageClasses from "~/components/pages/page.module.css";

import type { Props } from "./index.server";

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

  // The team webhook reads leave out the external 2FA endpoint, which has its own root.
  const { external2faEndpoint: external2FAEndpointRef } = usePageRequest(
    external2faEndpointRequest(team.id),
    {
      mode,
    },
  );
  const external2FAEndpoint = useView(External2faEndpointView, external2FAEndpointRef);

  if (!webhook && external2FAEndpoint?.webhookId === webhookId) {
    return (
      <div>
        <SettingsHeader
          hideDivider
          title="External 2FA codes"
          subtitle={external2FAEndpoint.webhookUrl}
        />

        <Sections>
          <Section>
            <WebhookCallsTable webhookId={webhookId} hasEventFilter={false} />
          </Section>
        </Sections>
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
            heading: "Webhook not found",
            subHeading: "404 Webhook not found",
            message:
              "The webhook you are looking for may have been removed, renamed or may have never existed.",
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
          <Badge variant={webhook.enabled ? "default" : "secondary"}>
            {webhook.enabled ? <>Enabled</> : <>Disabled</>}
          </Badge>
        }
        subtitle={webhook.webhookUrl}
      >
        <Group gap="xs">
          <WebhookTestDialog webhook={webhook}>
            <Button variant="outline" disabled={!webhook.enabled}>
              <TerminalIcon size={24} className={pageClasses.icon} />
              Test
            </Button>
          </WebhookTestDialog>

          <WebhookEditDialog
            webhook={webhook}
            trigger={
              <Button>
                <PencilSimpleIcon size={24} className={pageClasses.icon} />
                Edit
              </Button>
            }
          />
        </Group>
      </SettingsHeader>

      <Sections>
        <Section>
          <WebhookCallsTable webhookId={webhookId} />
        </Section>
      </Sections>
    </div>
  );
};
