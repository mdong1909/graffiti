import { AppLink } from "@graffiti/ui/AppLink";
import { Badge } from "@graffiti/ui/Badge";
import type { BadgeTone } from "@graffiti/ui/Badge";
import { CopyButton } from "@graffiti/ui/CopyButton";
import { EmptyNote } from "@graffiti/ui/EmptyNote";
import { ListRow } from "@graffiti/ui/ListRow";
import { RowList } from "@graffiti/ui/RowList";
import { Section } from "@graffiti/ui/Section";
import { RecipientRow, ResendButton } from "@graffiti/ui/signing/RecipientRow";
import { ActionIcon, Button, Group, Menu, Stack, Text, Tooltip } from "@mantine/core";
import {
  ClockIcon,
  DotsThreeIcon,
  DownloadSimpleIcon,
  PencilSimpleIcon,
  ScrollIcon,
  SignatureIcon,
  UserMinusIcon,
  UsersIcon,
  WarningIcon,
  XCircleIcon,
} from "@phosphor-icons/react";
import type { Icon } from "@phosphor-icons/react";
import { useState } from "react";

import { getMainAction } from "./estate-files";
import type { EarlierRequest, EstateFile, MainAction, Signer } from "./estate-files";
import { formatDay } from "./filed-contracts";

type AppSigningProps = {
  file: EstateFile;
};

/** Who signs a file and what has happened to its request, as the app's panel has them. */
export const AppSigning = ({ file }: AppSigningProps) => {
  const signers = file.signing?.signers ?? [];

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
                action={getSignerAction(file, signer)}
              />
            ))}
          </RowList>
        )}
      </Section>
      <AuditLogs file={file} />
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
      <Tooltip label="Audit Logs">
        <ActionIcon variant="subtle" color="gray" ml="auto" aria-label="Audit logs of this request">
          <ScrollIcon size={16} />
        </ActionIcon>
      </Tooltip>
    </Group>
    <RowList bordered>
      {request.signers.map((signer) => (
        <SignerRow key={signer.email} signer={signer} action={null} />
      ))}
    </RowList>
  </Stack>
);

/** What can be done about one recipient, or null once they have signed or refused. */
const getSignerAction = ({ signing }: EstateFile, { state }: Signer): SignerAction | null => {
  if (state === "left") {
    return "replace";
  }

  if (signing?.status !== "sent" || (state !== "asked" && state !== "later")) {
    return null;
  }

  if (signing.isByLinks) {
    return "copy";
  }

  // Someone whose turn hasn't come has had no email to send again.
  return state === "asked" ? "resend" : null;
};

type SignerRowProps = {
  signer: Signer;
  action: SignerAction | null;
};

const SignerRow = ({ signer, action }: SignerRowProps) => {
  const { label, tone, icon: StateIcon } = SIGNER_STATES[signer.state];

  return (
    <RecipientRow
      email={signer.email}
      role="Signer"
      status={
        <Badge tone={tone} icon={<StateIcon size={12} weight="bold" />}>
          {label}
        </Badge>
      }
      action={action && <SignerButton signer={signer} action={action} />}
    />
  );
};

const SignerButton = ({ signer, action }: { signer: Signer; action: SignerAction }) => {
  const [isResent, setIsResent] = useState(false);

  switch (action) {
    case "replace":
      return (
        <Button size="xs" variant="default">
          Replace
        </Button>
      );
    case "copy":
      return (
        <CopyButton
          withText
          label="Copy link"
          value={`https://graffiti.example/sign/${signer.email}`}
        />
      );
    case "resend":
      return <ResendButton isSent={isResent} onResend={() => setIsResent(true)} />;
  }
};

/** Everything that happened to a request, with who did it and where from, the newest first. */
const AuditLogs = ({ file }: { file: EstateFile }) => (
  <Section
    title="Audit Logs"
    action={
      file.signing?.status === "signed" && (
        <Button size="xs" variant="default" leftSection={<DownloadSimpleIcon size={14} />}>
          Download Certificate
        </Button>
      )
    }
  >
    <RowList bordered>
      {getLogs(file).map(({ what, who, from, on }) => (
        <ListRow
          key={what}
          title={what}
          summary={[who, from].filter(Boolean).join(" · ")}
          time={formatDay(on)}
        />
      ))}
    </RowList>
  </Section>
);

const getLogs = ({ addedOn, addedBy, signing }: EstateFile) => {
  const signers = signing?.signers ?? [];

  const created = { what: "Request created", who: addedBy, from: AGENT_DEVICE, on: addedOn };
  const sent = {
    what: signing?.isByLinks ? "Signing links created" : "Sent for signatures",
    who: addedBy,
    from: AGENT_DEVICE,
    on: addedOn,
  };
  const answers = signers
    .filter(({ on }) => on !== "")
    .flatMap(({ name, email, state, on }) => [
      { what: `${name} opened the document`, who: email, from: SIGNER_DEVICE, on },
      {
        what: `${name} ${state === "refused" ? "refused" : "signed"}`,
        who: email,
        from: SIGNER_DEVICE,
        on,
      },
    ]);

  return [created, ...(signers.length > 0 ? [sent] : []), ...answers].toReversed();
};

/** Beside the panel's tabs: the next thing to do about its signatures, and a menu with the rest. */
export const AppSigningActions = ({ file }: AppSigningProps) => {
  const main = getMainAction(file);
  const mainButton =
    file.signing?.status === "signed" ? DOWNLOAD_BUTTON : main && MAIN_BUTTONS[main];

  const menuItems = file.signing?.status === "sent" ? MENU_ITEMS : [];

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
      {menuItems.length > 0 && (
        <Menu position="bottom-end" width={208}>
          <Menu.Target>
            <ActionIcon variant="default" size="input-sm" aria-label="More actions">
              <DotsThreeIcon size={18} weight="bold" />
            </ActionIcon>
          </Menu.Target>
          <Menu.Dropdown>
            {menuItems.map(({ label, icon: ItemIcon }) => (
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

// Reminding someone is in their own row.
const MAIN_BUTTONS: Record<MainAction, Action | null> = {
  request: { label: "Request signatures", icon: SignatureIcon },
  continue: { label: "Continue draft" },
  sign: { label: "Sign", icon: PencilSimpleIcon },
  resend: null,
};

/** Only while it's out for signing. At any other status everything is a button in the panel already. */
const MENU_ITEMS: ReadonlyArray<{ label: string; icon: Icon }> = [
  { label: "Download", icon: DownloadSimpleIcon },
  { label: "Cancel", icon: XCircleIcon },
];

const AGENT_DEVICE = "Chrome on macOS · 192.0.2.10";
const SIGNER_DEVICE = "Safari on iOS · 198.51.100.24";

type SignerAction = "replace" | "copy" | "resend";

const SIGNER_STATES: Record<Signer["state"], { label: string; tone: BadgeTone; icon: Icon }> = {
  signed: { label: "Signed", tone: "positive", icon: SignatureIcon },
  asked: { label: "Pending", tone: "info", icon: ClockIcon },
  later: { label: "Pending", tone: "info", icon: ClockIcon },
  refused: { label: "Rejected", tone: "danger", icon: WarningIcon },
  left: { label: "Account off", tone: "danger", icon: UserMinusIcon },
};
