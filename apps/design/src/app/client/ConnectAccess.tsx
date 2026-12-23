// @ts-nocheck -- it reads records, and there is no server to type them yet

import { QuietErrorBoundary } from "@graffiti/shell/errors/index.ts";
import { createConnectUI, ANCHOR_KEY } from "@graffiti/ui/cloudflare-access/connect";
// @ts-nocheck -- it reads records, and there is no server to type them yet
import { useRouter } from "@void/react";
import { Suspense, useEffect, useState } from "react";
import { useLiveView, useRequest } from "react-fate";

import { ACCESS_SERVICES } from "../shared/access-services.ts";
import {
  CONNECT_FAILED_PARAM,
  CONNECTIONS,
  HOME_CONNECTION_IDS,
  homeDetail,
  isConnectionId,
} from "../shared/connections.ts";
import type { ConnectionId } from "../shared/connections.ts";
import { FIRST_RUN_PARAM } from "../shared/first-run.ts";
import { accessConnectFlow } from "./accessConnect.ts";
import { ConnectAccountPrompt, startConnecting } from "./ConnectedAccounts.tsx";
import { useHomeRequestOptions } from "./home/requestMode.ts";
import { HomeConnectionsView } from "./home/views.ts";
import { useHidePageServiceMarks } from "./services/PageServices.tsx";
import { SERVICE_LOOKS } from "./services/serviceLook.ts";
import { useUnavailableServices } from "./services/useUnavailableServices.ts";
import { trackTelemetryEvent } from "./telemetry.ts";
import { UnavailableHere } from "./UnavailableHere.tsx";
import { useCurrentUser } from "./useCurrentUser.ts";

import classes from "./ConnectAccess.module.css";

/**
 * Everything the browser does about connecting Access-protected services, built on
 * `createConnectUI` from `@graffiti/ui/cloudflare-access/connect`. Which services exist, what their
 * prompts say, and whether people still connect them at all lives in `ACCESS_SERVICES`; how this
 * user reaches each comes from the shell's shared state, plus any change made since the page
 * loaded. Every prompt hides itself once its service is connected, so a service moved to a
 * service token needs no UI changes, and setting its `userConnect` to false turns every prompt
 * left for it into a type error.
 */
const connect = createConnectUI({
  services: ACCESS_SERVICES,
  flow: accessConnectFlow,
  appName: "Graffiti",
  look: (id) => SERVICE_LOOKS[id],
  useConnectState: () => {
    const { user, connections } = useCurrentUser();
    return { signedIn: user !== null, connections, unavailable: useUnavailableServices() };
  },
  useRefresh: () => {
    const router = useRouter();
    return () => void router.refresh();
  },
  accounts: {
    order: Object.keys(CONNECTIONS).filter(isConnectionId),
    label: (id: ConnectionId) => CONNECTIONS[id].label,
    connectPrompt: (id: ConnectionId) => CONNECTIONS[id].connectPrompt,
    start: (id: ConnectionId) => startConnecting(id),
    Prompt: ConnectAccountPrompt,
  },
  Unavailable: UnavailableHere,
  onPromptShown: (target) => trackTelemetryEvent("connect_prompt_shown", { target }),
});

export const {
  ConnectPromptsRoot,
  ConnectPromptScope,
  usePagePromptNeeds,
  useConnectPromptSlot,
  useConnections,
  useUnconnectedServices,
  useQuietServices,
  useAccessConnect,
  useConnectServices,
  connectAllProblem,
  useConnectAll,
  ConnectButton,
  ConnectPrompt,
  ConnectAllPanel,
} = connect;

/** How each service looks on its card, from its definition in `src/shared/services/`. */
export { SERVICE_LOOKS };

/**
 * The homepage's notice of what's left to connect: which services and accounts, that parts of
 * Graffiti stay empty until they are, and one button that connects all of them. Access services
 * sign in one after another in a single popup; an account (the MCP portal) signs in on its
 * provider's own site, so it goes last and the page comes back here. Choosing one at a time is
 * in Integrations. It goes once nothing is left. While it's on the page, the header shows
 * no service marks.
 */
export function ConnectServicesPanel() {
  // It lists everything left to connect, so the header's service marks would only repeat it.
  useHidePageServiceMarks();
  return (
    <QuietErrorBoundary name="Accounts to connect" fallback={<ServicesPanel candidates={[]} />}>
      <Suspense fallback={<ServicesPanel candidates={[]} />}>
        <ServicesPanelWithAccounts />
      </Suspense>
    </QuietErrorBoundary>
  );
}

function ServicesPanelWithAccounts() {
  const { viewer: ref } = useRequest(
    { viewer: { view: HomeConnectionsView } },
    useHomeRequestOptions(),
  );
  const viewer = useLiveView(HomeConnectionsView, ref);
  const candidates = (viewer?.connections ?? [])
    .filter((status) => status.available && !status.connected)
    .map((status) => status.id);
  return <ServicesPanel candidates={candidates} />;
}

/**
 * The homepage's panel. `candidates` are the accounts the viewer could connect but hasn't; it asks
 * for those the homepage always asks for (`HOME_CONNECTION_IDS`) and any a prompt below needs.
 */
function ServicesPanel({ candidates }: { candidates: Array<ConnectionId> }) {
  const unconnected = useUnconnectedServices();
  const router = useRouter();
  const [failed, setFailed] = useState<string | null>(null);
  // The page's panel: every prompt below it on the homepage is a line pointing here.
  const slot = useConnectPromptSlot(ANCHOR_KEY, unconnected);
  const accounts = candidates.filter(
    (id) => HOME_CONNECTION_IDS.includes(id) || slot.connections.includes(id),
  );

  // Coming back from an account's sign-in that didn't work: say so, and tidy the address.
  useEffect(() => {
    const url = new URL(window.location.href);
    const account = accounts.find((id) => id === url.searchParams.get(CONNECT_FAILED_PARAM));
    // Coming back to the first-run connections step, that step says so itself.
    if (!account || url.searchParams.has(FIRST_RUN_PARAM)) {
      return;
    }
    url.searchParams.delete(CONNECT_FAILED_PARAM);
    window.history.replaceState(window.history.state, "", url);
    const timer = setTimeout(() =>
      setFailed(`Couldn’t connect ${CONNECTIONS[account].label}. Try again.`),
    );
    return () => clearTimeout(timer);
  }, [accounts]);

  const total = unconnected.length + accounts.length;
  if (total === 0) {
    return null;
  }
  const [onlyAccount] = unconnected.length === 0 && accounts.length === 1 ? accounts : [];
  const [onlyService] = total === 1 ? unconnected : [];
  let detail = "Connect these so Graffiti can load your data.";
  if (onlyAccount) {
    detail = homeDetail(onlyAccount) ?? detail;
  } else if (onlyService) {
    detail = `Pages that depend on ${ACCESS_SERVICES[onlyService].label} won’t load until you connect.`;
  }

  return (
    <div ref={slot.ref} className={classes.anchor}>
      <ConnectAllPanel
        services={unconnected}
        accounts={accounts}
        detail={detail}
        error={failed}
        // Each service on its own, with its state, is a click on their icons away.
        onIcons={{ label: "See each service", onClick: () => void router.visit("/integrations") }}
        // The page was loaded without these services; fetch what they now let it show.
        onConnected={() => void router.refresh()}
      />
    </div>
  );
}
