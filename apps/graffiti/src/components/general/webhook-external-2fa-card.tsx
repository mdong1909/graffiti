import { Badge } from "@graffiti/ui/primitives/badge";
import { Button } from "@graffiti/ui/primitives/button";
import { ControlNote } from "@graffiti/ui/primitives/control-note";
import { Section } from "@graffiti/ui/primitives/section";
import { SettingsRow } from "@graffiti/ui/primitives/settings-row";
import { SkeletonBlock } from "@graffiti/ui/primitives/skeletons";
import {
  SplitButton,
  SplitButtonAction,
  SplitButtonDropdown,
  SplitButtonDropdownItem,
} from "@graffiti/ui/primitives/split-button";
import { Text } from "@mantine/core";
import { PaperPlaneTiltIcon, ScrollIcon, TrashIcon } from "@phosphor-icons/react";
import { Link } from "@void/react";
import { Suspense, useState } from "react";
import { useRefetch, useView } from "react-fate";
import { usePageRequest } from "void-fate/react";

import { External2faEndpointView, external2faEndpointRequest } from "~/client/team/views";
import { useCurrentTeam } from "~/providers/team";

import { External2FAEndpointCreateDialog } from "../dialogs/external-2fa-endpoint-create-dialog";
import { External2FAEndpointDeleteDialog } from "../dialogs/external-2fa-endpoint-delete-dialog";
import { External2FAEndpointEditDialog } from "../dialogs/external-2fa-endpoint-edit-dialog";
import { useExternal2FAEndpointTest } from "./external-2fa-endpoint-test-button";

import classes from "./webhook-external-2fa-card.module.css";

export const WebhookExternal2FACard = () => {
  return (
    <Section title="External 2FA codes" card>
      <Suspense fallback={<SkeletonBlock height="4rem" />}>
        <WebhookExternal2FACardContent />
      </Suspense>
    </Section>
  );
};

const WebhookExternal2FACardContent = () => {
  const team = useCurrentTeam();

  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);

  const request = external2faEndpointRequest(team.id);

  const { external2faEndpoint: endpointRef } = usePageRequest(request);
  const refetch = useRefetch(request);

  const endpoint = useView(External2faEndpointView, endpointRef);

  const { sendTest, isPending: isSendingTest, result: testResult } = useExternal2FAEndpointTest();

  return (
    <SettingsRow
      label="Endpoint"
      badge={
        <Badge variant={endpoint ? "default" : "neutral"} size="small">
          {endpoint ? <>Active</> : <>Not set up</>}
        </Badge>
      }
      description={
        endpoint ? (
          <>
            <Text inherit truncate title={endpoint.webhookUrl}>
              {endpoint.webhookUrl}
            </Text>

            {testResult && <ControlNote tone={testResult.tone}>{testResult.message}</ControlNote>}
          </>
        ) : (
          "Send 2FA codes to your recipients through your own channel, such as SMS."
        )
      }
      actions={
        <>
          {endpoint ? (
            <SplitButton variant="outline" size="sm">
              <External2FAEndpointEditDialog
                webhookUrl={endpoint.webhookUrl}
                trigger={<SplitButtonAction>Edit</SplitButtonAction>}
              />

              <SplitButtonDropdown loading={isSendingTest}>
                <SplitButtonDropdownItem asChild>
                  <Link href={`/t/${team.url}/settings/webhooks/${endpoint.webhookId}`}>
                    <ScrollIcon size={14} className={classes.menuIcon} />
                    Logs
                  </Link>
                </SplitButtonDropdownItem>

                <SplitButtonDropdownItem onSelect={() => void sendTest()}>
                  <PaperPlaneTiltIcon size={14} className={classes.menuIcon} />
                  Send test
                </SplitButtonDropdownItem>

                <External2FAEndpointDeleteDialog
                  onDeleted={() => void refetch()}
                  trigger={
                    <SplitButtonDropdownItem asChild onSelect={(e) => e.preventDefault()}>
                      <div>
                        <TrashIcon size={14} className={classes.menuIcon} />
                        Delete
                      </div>
                    </SplitButtonDropdownItem>
                  }
                />
              </SplitButtonDropdown>
            </SplitButton>
          ) : (
            <Button variant="outline" size="sm" onClick={() => setIsCreateDialogOpen(true)}>
              Set up
            </Button>
          )}

          {/* Rendered outside the branches above: creating the endpoint switches the branch while this still shows the secret. */}
          <External2FAEndpointCreateDialog
            open={isCreateDialogOpen}
            onOpenChange={setIsCreateDialogOpen}
            onCreated={() => void refetch()}
          />
        </>
      }
    />
  );
};
