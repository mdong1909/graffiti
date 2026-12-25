import { AppLink } from "@graffiti/ui/AppLink";
import { Badge } from "@graffiti/ui/Badge";
import type { BadgeTone } from "@graffiti/ui/Badge";
import { EmptyNote } from "@graffiti/ui/EmptyNote";
import { EventLine } from "@graffiti/ui/EventLine";
import { ListRow } from "@graffiti/ui/ListRow";
import { Mark } from "@graffiti/ui/Mark";
import { RowList } from "@graffiti/ui/RowList";
import { Section } from "@graffiti/ui/Section";
import { ActionIcon, Avatar, Button, Group, Menu, Stack, Text, Tooltip } from "@mantine/core";
import {
  CheckIcon,
  ClockCounterClockwiseIcon,
  ClockIcon,
  CopyIcon,
  DotsThreeIcon,
  DownloadSimpleIcon,
  GearIcon,
  LinkSimpleIcon,
  PencilSimpleIcon,
  ProhibitIcon,
  ScrollIcon,
  SignatureIcon,
  UserMinusIcon,
  UsersIcon,
  WarningIcon,
} from "@phosphor-icons/react";
import type { Icon } from "@phosphor-icons/react";

import { getMainAction } from "./estate-files";
import type { EarlierRequest, EstateFile, MainAction, Signer, Signing } from "./estate-files";
import { formatDay } from "./filed-contracts";

type AppSigningProps = {
  file: EstateFile;
};

/** Who signs a file and what has happened to its request, as the app's panel has them. */
export const AppSigning = ({ file }: AppSigningProps) => {
  const signers = file.signing?.signers ?? [];
  const activity = getActivity(file);

  return (
    <Stack gap="lg">
      <Section title="Recipients">
        {signers.length === 0 ? (
          <EmptyNote icon={UsersIcon} bordered>
            No recipients
          </EmptyNote>
        ) : (
          <RowList bordered>
            {signers.map((signer) => (
              <SignerRow
                key={signer.email}
                signer={signer}
                canCopyLink={
                  file.signing?.status === "sent" && ["asked", "later"].includes(signer.state)
                }
              />
            ))}
          </RowList>
        )}
      </Section>
      <Section title="Recent activity">
        {activity.length === 0 ? (
          <EmptyNote icon={ClockCounterClockwiseIcon} flush>
            No recent activity
          </EmptyNote>
        ) : (
          <Stack gap={10}>
            {activity.map(({ what, on }) => (
              <EventLine
                key={what}
                mark={<Mark size="xs" color="gray" icon={CheckIcon} />}
                title={what}
                time={formatDay(on)}
              >
                {what}
              </EventLine>
            ))}
          </Stack>
        )}
      </Section>
      {file.signing?.earlier && (
        <Section title="Earlier requests">
          <Stack gap="lg">
            {file.signing.earlier.map((request) => (
              <Earlier key={request.startedOn} request={request} />
            ))}
          </Stack>
        </Section>
      )}
    </Stack>
  );
};

/** Oldest first. The upload is under Added. */
const getActivity = ({ addedOn, signing }: EstateFile) => [
  ...(signing && signing.signers.length > 0 ? [{ what: "Sent for signatures", on: addedOn }] : []),
  ...(signing?.signers ?? [])
    .filter(({ on }) => on !== "")
    .map(({ name, state, on }) => ({
      what: `${name} ${state === "refused" ? "refused" : "signed"}`,
      on,
    })),
];

const Earlier = ({ request }: { request: EarlierRequest }) => (
  <Stack gap="xs">
    <Group gap="xs" wrap="nowrap">
      {request.status === "refused" ? (
        <Badge tone="danger">Rejected</Badge>
      ) : (
        <Badge tone="neutral">Cancelled</Badge>
      )}
      <Text size="sm" c="dimmed" truncate>
        Started {formatDay(request.startedOn)} by {request.startedBy}
      </Text>
      <Tooltip label="Audit logs">
        <ActionIcon variant="subtle" color="gray" ml="auto" aria-label="Audit logs of this request">
          <ScrollIcon size={16} />
        </ActionIcon>
      </Tooltip>
    </Group>
    <RowList bordered>
      {request.signers.map((signer) => (
        <SignerRow key={signer.email} signer={signer} canCopyLink={false} />
      ))}
    </RowList>
  </Stack>
);

const SignerRow = ({ signer, canCopyLink }: { signer: Signer; canCopyLink: boolean }) => {
  const { label, tone, icon: StateIcon } = SIGNER_STATES[signer.state];

  return (
    <ListRow
      mark={<Avatar size={28}>{signer.email.slice(0, 1).toUpperCase()}</Avatar>}
      title={signer.email}
      summary="Signer"
      status={
        <Badge tone={tone} icon={<StateIcon size={12} weight="bold" />}>
          {label}
        </Badge>
      }
      end={
        canCopyLink ? (
          <ActionIcon variant="subtle" color="gray" aria-label={`Copy ${signer.email}’s link`}>
            <CopyIcon size={16} />
          </ActionIcon>
        ) : signer.state === "left" ? (
          <Button size="xs" variant="default">
            Replace
          </Button>
        ) : undefined
      }
    />
  );
};

/** Beside the panel's tabs: the next thing to do about its signatures, and a menu with the rest. */
export const AppSigningActions = ({ file }: AppSigningProps) => {
  const main = getMainAction(file);
  const mainButton =
    file.signing?.status === "signed" ? DOWNLOAD_BUTTON : main && MAIN_BUTTONS[main];

  return (
    <>
      {mainButton && (
        <Button
          component={AppLink}
          href="/tools/esignature"
          leftSection={mainButton.icon && <mainButton.icon size={16} />}
        >
          {mainButton.label}
        </Button>
      )}
      {file.signing && (
        <Menu position="bottom-end" width={208}>
          <Menu.Target>
            <ActionIcon variant="default" size="input-sm" aria-label="More actions">
              <DotsThreeIcon size={18} weight="bold" />
            </ActionIcon>
          </Menu.Target>
          <Menu.Dropdown>
            <Menu.Label>Action</Menu.Label>
            {MENU_ITEMS[file.signing.status].map(({ label, icon: ItemIcon }) => (
              <Menu.Item key={label} leftSection={<ItemIcon size={14} />}>
                {label}
              </Menu.Item>
            ))}
          </Menu.Dropdown>
        </Menu>
      )}
    </>
  );
};

type Action = { label: string; icon?: Icon };

const DOWNLOAD_BUTTON: Action = { label: "Download", icon: DownloadSimpleIcon };

// Reminding someone is only in the menu.
const MAIN_BUTTONS: Record<MainAction, Action | null> = {
  request: { label: "Request signatures", icon: SignatureIcon },
  continue: { label: "Continue draft" },
  sign: { label: "Sign", icon: PencilSimpleIcon },
  resend: null,
};

const DOWNLOAD = { label: "Download", icon: DownloadSimpleIcon };
const LOGS = { label: "Audit Logs", icon: ScrollIcon };
const DUPLICATE = { label: "Duplicate", icon: CopyIcon };

const MENU_ITEMS: Record<Signing["status"], ReadonlyArray<{ label: string; icon: Icon }>> = {
  draft: [DOWNLOAD, LOGS, DUPLICATE],
  sent: [
    { label: "Resend", icon: ClockCounterClockwiseIcon },
    { label: "Signing Links", icon: LinkSimpleIcon },
    { label: "View setup", icon: GearIcon },
    DOWNLOAD,
    LOGS,
    DUPLICATE,
    { label: "Cancel", icon: ProhibitIcon },
  ],
  signed: [DOWNLOAD, LOGS, DUPLICATE],
  refused: [LOGS, DUPLICATE],
  cancelled: [LOGS, DUPLICATE],
};

const SIGNER_STATES: Record<Signer["state"], { label: string; tone: BadgeTone; icon: Icon }> = {
  signed: { label: "Signed", tone: "positive", icon: SignatureIcon },
  asked: { label: "Pending", tone: "info", icon: ClockIcon },
  later: { label: "Pending", tone: "info", icon: ClockIcon },
  refused: { label: "Rejected", tone: "danger", icon: WarningIcon },
  left: { label: "Account off", tone: "danger", icon: UserMinusIcon },
};
