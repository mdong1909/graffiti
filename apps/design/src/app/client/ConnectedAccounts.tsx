// @ts-nocheck -- it reads records, and there is no server to type them yet

import { settleFateAction } from "@graffiti/client/fate/useFateAction.ts";
import { untilPageLeaves, usePendingAction } from "@graffiti/client/loading/usePendingAction.ts";
import { tintText } from "@graffiti/shared/theme/color.ts";
import { QuietErrorBoundary } from "@graffiti/shell/errors/index.ts";
import { ControlNote } from "@graffiti/ui/ControlNote";
import { ListRow } from "@graffiti/ui/ListRow";
import { Pending } from "@graffiti/ui/loading/Pending";
import { LoadingButton } from "@graffiti/ui/LoadingButton";
import { Mark } from "@graffiti/ui/Mark";
import { Notice } from "@graffiti/ui/Notice";
import { RowList } from "@graffiti/ui/RowList";
// @ts-nocheck -- it reads records, and there is no server to type them yet
import { Button, Menu, Stack, Text } from "@mantine/core";
import {
  ArrowClockwiseIcon,
  CaretDownIcon,
  CheckCircleIcon,
  PlugsConnectedIcon,
  PlugsIcon,
} from "@phosphor-icons/react";
import { Suspense } from "react";
import type { ReactNode } from "react";
import { useFateClient, useLiveView, useRequest, view } from "react-fate";

import type { Viewer } from "../records.ts";
import { CONNECT_FAILED_PARAM, CONNECTIONS } from "../shared/connections.ts";
import type { ConnectionId } from "../shared/connections.ts";
import { SERVICE_LOOKS } from "./services/serviceLook.ts";

/**
 * Accounts: services connected through their own sign-in (`CONNECTIONS`), as opposed to Access
 * services. Connecting leaves for the provider and comes back to the page it started on.
 */

const AccountsView = view<Viewer>()({
  id: true,
  connections: true,
});

/**
 * Every account Graffiti lists here, whether the viewer has connected it, and whether it can be
 * connected here at all (with the reason when it can't). Suspends until it's read.
 */
export function useConnectionStatuses() {
  const { viewer: ref } = useRequest({ viewer: { view: AccountsView } });
  const viewer = useLiveView(AccountsView, ref);
  return viewer?.connections ?? [];
}

/** How each connection looks on its card, from its definition in `src/shared/services/`. */
export const CONNECTION_LOOKS = SERVICE_LOOKS;

/**
 * Signs in to `connection`, coming back to this page. `reopen` names a query parameter that
 * reopens what the button was in (`?edit-profile=open` for Edit profile on your own profile).
 */
export function startConnecting(
  connection: ConnectionId,
  { reopen }: { reopen?: string | undefined } = {},
) {
  const back = new URL(window.location.href);
  back.searchParams.delete(CONNECT_FAILED_PARAM);
  if (reopen) {
    back.searchParams.set(reopen, "open");
  }
  const target = new URL(`/api/connect/${connection}`, window.location.origin);
  target.searchParams.set("return", `${back.pathname}${back.search}`);
  window.location.assign(target.toString());
}

/** The connection whose sign-in just failed, from the URL the page loaded with. */
const FAILED_AT_LOAD =
  typeof window === "undefined"
    ? null
    : new URLSearchParams(window.location.search).get(CONNECT_FAILED_PARAM);

function AccountCard({
  id,
  connected,
  account,
  failed,
  reopen,
}: {
  id: ConnectionId;
  connected: boolean;
  account: string | null;
  failed: boolean;
  reopen: string | undefined;
}) {
  const fate = useFateClient();
  const { label, unlocks } = CONNECTIONS[id];
  const { icon: AccountIcon, color } = CONNECTION_LOOKS[id];
  // Connecting signs in on the service's site, so its button stays busy until the page goes.
  const change = usePendingAction(
    async (kind: "connect" | "disconnect") => {
      if (kind === "connect") {
        startConnecting(id, { reopen });
        return untilPageLeaves();
      }
      return settleFateAction(
        fate.actions.viewer.disconnect.with(AccountsView),
        { input: { connection: id } },
        "Couldn’t disconnect. Try again.",
      );
    },
    {
      failure: "Couldn’t disconnect. Try again.",
      initialError: failed ? "Couldn’t connect. Try again." : null,
    },
  );
  const { pending: busy, error } = change;

  let action: ReactNode;
  if (!connected) {
    action = (
      <LoadingButton
        variant="light"
        size="compact-sm"
        radius="md"
        loading={busy}
        loadingLabel="Connecting…"
        onClick={() => change.run("connect")}
        aria-label={`Connect ${label}`}
      >
        Connect
      </LoadingButton>
    );
  } else {
    action = (
      <Menu position="bottom-end" width={170}>
        <Menu.Target>
          <LoadingButton
            variant="subtle"
            color="positive"
            // The same positive color as the Access services' Connected buttons.
            c={tintText("positive")}
            size="compact-sm"
            radius="md"
            loading={busy}
            loadingLabel="Connecting…"
            leftSection={<CheckCircleIcon size={16} weight="fill" />}
            rightSection={<CaretDownIcon size={12} />}
            aria-label={`${label} connected: reconnect or disconnect`}
          >
            Connected
          </LoadingButton>
        </Menu.Target>
        <Menu.Dropdown>
          <Menu.Item
            leftSection={<ArrowClockwiseIcon size={14} />}
            onClick={() => change.run("connect")}
          >
            Reconnect
          </Menu.Item>
          <Menu.Item
            color="red"
            leftSection={<PlugsIcon size={14} />}
            onClick={() => change.run("disconnect")}
          >
            Disconnect
          </Menu.Item>
        </Menu.Dropdown>
      </Menu>
    );
  }

  return (
    <ListRow
      tint={connected ? "positive" : undefined}
      mark={<Mark color={color} icon={AccountIcon} size="md" />}
      title={label}
      summary={
        error ? (
          <ControlNote size="xs">{error}</ControlNote>
        ) : connected && account ? (
          `As ${account}`
        ) : (
          unlocks
        )
      }
      end={action}
    />
  );
}

type AccountListProps = {
  /** Only these accounts, in this order; every one by default. */
  only?: ReadonlyArray<ConnectionId>;
  /** The query parameter that reopens what the list is in after connecting. */
  reopen?: string;
  /** What to show above the cards; the list's own heading by default. */
  heading?: ReactNode;
};

function AccountList({ only, reopen, heading }: AccountListProps) {
  const { viewer: ref } = useRequest({ viewer: { view: AccountsView } });
  const viewer = useLiveView(AccountsView, ref);
  // One Graffiti can't connect here is left out: only Integrations says why.
  const all = (viewer?.connections ?? []).filter((status) => status.available);
  const accounts = only ? only.flatMap((id) => all.filter((status) => status.id === id)) : all;
  if (accounts.length === 0) {
    return null;
  }
  return (
    <Stack gap={8}>
      {heading ?? (
        <Text size="sm" fw={600}>
          Accounts
        </Text>
      )}
      <RowList bordered>
        {accounts.map((status) => (
          <AccountCard
            key={status.id}
            id={status.id}
            connected={status.connected}
            account={status.account}
            failed={FAILED_AT_LOAD === status.id}
            reopen={reopen}
          />
        ))}
      </RowList>
    </Stack>
  );
}

/**
 * A prompt where content needs a connected account: what connecting shows, and a button that
 * signs in and comes back here. Where Graffiti can't connect it, nothing: only Integrations says
 * why. Place it only where the account isn't connected.
 */
export function ConnectAccountPrompt(props: { connection: ConnectionId; children?: ReactNode }) {
  const words = (
    <Text c="dimmed">{props.children ?? CONNECTIONS[props.connection].connectPrompt}</Text>
  );
  return (
    // While availability loads, or when it can't be read, the button waits; the words don't.
    <QuietErrorBoundary name="Account prompt" fallback={words}>
      <Suspense fallback={words}>
        <AccountPromptBody {...props} />
      </Suspense>
    </QuietErrorBoundary>
  );
}

function AccountPromptBody({
  connection,
  children,
}: {
  connection: ConnectionId;
  children?: ReactNode;
}) {
  const status = useConnectionStatuses().find((candidate) => candidate.id === connection);
  const signIn = usePendingAction(async () => {
    startConnecting(connection);
    return untilPageLeaves();
  });
  if (!status?.available) {
    return null;
  }
  return (
    <Stack gap="sm" align="flex-start">
      <Text c="dimmed">{children ?? CONNECTIONS[connection].connectPrompt}</Text>
      <LoadingButton
        variant="light"
        radius="md"
        loading={signIn.pending}
        loadingLabel="Connecting…"
        leftSection={<PlugsConnectedIcon size={16} />}
        onClick={() => signIn.run()}
      >
        Connect {CONNECTIONS[connection].label}
      </LoadingButton>
    </Stack>
  );
}

/** Account cards, as Edit profile lists them; nothing while none can be connected here. */
export function ConnectedAccounts(props: AccountListProps) {
  return (
    <QuietErrorBoundary
      name="Connected accounts"
      fallback={<Notice tone="warning">Couldn’t load your accounts.</Notice>}
    >
      {/* Nothing until it knows there's an account to offer, so the list doesn't jump. */}
      <Pending fallback={null} detail="none">
        <AccountList {...props} />
      </Pending>
    </QuietErrorBoundary>
  );
}
