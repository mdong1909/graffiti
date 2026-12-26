import {
  createConnectionChanges,
  currentConnections,
} from "@graffiti/client/cloudflare-access/client.ts";
import type {
  AccessConnectRun,
  AccessConnectStepState,
  ConnectFailure,
  createAccessConnect,
} from "@graffiti/client/cloudflare-access/client.ts";
import { usePendingAction, untilPageLeaves } from "@graffiti/client/loading/usePendingAction.ts";
import { createConnectPrompts } from "@graffiti/shared/cloudflare-access/connect/prompts.ts";
import type {
  ConnectPrompts,
  ConnectPromptsSnapshot,
} from "@graffiti/shared/cloudflare-access/connect/prompts.ts";
import { connectableServiceGuard } from "@graffiti/shared/cloudflare-access/index.ts";
import type {
  AccessConnectionsOf,
  AccessServiceConfig,
  AccessServiceIdOf,
  ConnectableServiceIdOf,
  PromptableServiceIdOf,
} from "@graffiti/shared/cloudflare-access/index.ts";
import type { ToolColor } from "@graffiti/shared/theme/color.ts";
import { Stack } from "@mantine/core";
import { PlugIcon } from "@phosphor-icons/react";
import type { Icon } from "@phosphor-icons/react";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import type { ComponentType, ReactNode, RefObject } from "react";

import { ControlNote } from "../../ControlNote.tsx";
import { LoadingButton } from "../../LoadingButton.tsx";
import { scrollBehavior } from "../../theme/reducedMotion.ts";
import { ConnectAboveLine } from "./ConnectAboveLine.tsx";
import { ConnectLine } from "./ConnectLine.tsx";
import { ConnectPanel } from "./ConnectPanel.tsx";
import type { ConnectPanelItem } from "./ConnectPanel.tsx";
import { useWholePageConnect } from "./WholePageConnect.tsx";

/** An app's Access services, each with what its connect prompt says connecting will show. */
export type ConnectServices = Readonly<
  Record<string, AccessServiceConfig & { /** "Connect Jira to see …" */ connectPrompt: string }>
>;

/** How a service or account looks in a panel and on a prompt's line. */
export interface ConnectLook {
  icon: Icon;
  color: ToolColor;
}

/** What the page knows about the signed-in person, read during render. */
export interface ConnectState<Service extends string> {
  /** Nobody signed in is never asked to connect anything. */
  signedIn: boolean;
  /** How they reached each service when the page loaded; a missing one isn't connected. */
  connections: AccessConnectionsOf<Service>;
  /** Services and accounts the app can't use here: never asked for or named. */
  unavailable: ReadonlyArray<string>;
}

/**
 * Accounts a person connects on the provider's own site (OAuth), not through Access. Connecting
 * one leaves the page, so a panel connects its Access services first and then the first account.
 */
export interface ConnectAccounts<Account extends string> {
  /** Every account, in the order panels list them. */
  order: ReadonlyArray<Account>;
  label: (account: Account) => string;
  connectPrompt: (account: Account) => string;
  /** Sends the browser to the account's sign-in, which comes back to this page. */
  start: (account: Account) => void;
  /** The account's own prompt, drawn under a page's first panel. */
  Prompt: ComponentType<{ connection: Account; children?: ReactNode }>;
}

export interface ConnectSetup<Services extends ConnectServices, Account extends string> {
  /** The app's Access services, as `createAccessConnect` took them. */
  services: Services;
  /** The popup flow from `createAccessConnect` (`/client`) for those services. */
  flow: ReturnType<typeof createAccessConnect<Services>>;
  /** The app's name, in "Connect these so Graffiti can load your data." */
  appName: string;
  look: (id: AccessServiceIdOf<Services> | Account) => ConnectLook;
  /** A hook: the signed-in person's connections and what the app can't use here. */
  useConnectState: () => ConnectState<ConnectableServiceIdOf<Services>>;
  /**
   * A hook: fetches the page's data again without leaving it, as `router.refresh` does. A run that
   * connected some services and not others calls it, so the page shows what they bring while the
   * lines saying why the rest failed stay.
   */
  useRefresh: () => () => void;
  accounts?: ConnectAccounts<Account> | undefined;
  /** What a whole-page prompt draws when nothing it needs can be used here. */
  Unavailable?: ComponentType | undefined;
  /** Called once for each service or account a prompt starts asking for, for telemetry. */
  onPromptShown?: ((target: ConnectableServiceIdOf<Services> | Account) => void) | undefined;
}

/** Whether a prompt for `ids` asks for something, and every one can't be used here. */
function onlyUnavailable(ids: ReadonlyArray<string>, unavailable: ReadonlyArray<string>): boolean {
  return ids.length > 0 && ids.every((id) => unavailable.includes(id));
}

/** Two elements in document order. */
function documentOrder(a: HTMLElement, b: HTMLElement): number {
  if (a === b) {
    return 0;
  }
  return a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1;
}

/** "Jira", "Confluence and Jira", "People, Confluence, and GitLab". */
function joinNames(labels: ReadonlyArray<string>): string {
  return labels.length <= 2
    ? labels.join(" and ")
    : `${labels.slice(0, -1).join(", ")}, and ${labels.at(-1)}`;
}

/** Reloads the page, for prompts standing in for content its loader couldn't fetch. */
const reload = () => window.location.reload();

const subscribeOutside = () => () => {};

/**
 * Connect prompts for an app's Access services, typed by its registry. Call it once at module
 * scope with the app's services, popup flow and looks, and export what it returns: mount
 * `ConnectPromptsRoot` around the app's frame and `ConnectPromptScope` around a page's content,
 * then put `ConnectPrompt` wherever content needs a service. Prompts on a page collect into one
 * panel: the first draws it, listing every service the page's prompts need, and each later one
 * is a line pointing up at it. Every prompt hides itself once its service is connected.
 */
export function createConnectUI<
  const Services extends ConnectServices,
  Account extends string = never,
>(setup: ConnectSetup<Services, Account>) {
  type Id = AccessServiceIdOf<Services>;
  type Service = ConnectableServiceIdOf<Services>;
  type Prompted = PromptableServiceIdOf<Services>;
  type Prompts = ConnectPrompts<HTMLElement, Service, Account>;
  const { flow, accounts, appName, look, Unavailable, onPromptShown } = setup;
  // Keyed by the registry's own ids, not the string index, so a read is defined.
  const servicesById: { readonly [ServiceId in Id]: Services[ServiceId] } = setup.services;
  /** Every service people connect themselves, quiet ones included, in the registry's order. */
  const connectable: ReadonlyArray<Service> = Object.keys(setup.services).filter(
    connectableServiceGuard(setup.services),
  );
  const isQuiet = (id: Service) => servicesById[id].quiet === true;
  const isPrompted = (id: Service): id is Prompted => !isQuiet(id);
  /** Every service a prompt or panel may ask for, in the order panels list them. */
  const order: ReadonlyArray<Prompted> = connectable.filter(isPrompted);
  /** Quiet services, which only the app's own list of services offers (`useQuietServices`). */
  const quiet: ReadonlyArray<Service> = connectable.filter(isQuiet);
  const accountOrder: ReadonlyArray<Account> = accounts?.order ?? [];

  /** Connections changed since the page loaded, so every prompt keeps up without a reload. */
  const changes = createConnectionChanges<Id>();

  const serviceNames = (
    services: ReadonlyArray<Id>,
    connections: ReadonlyArray<Account> = [],
  ): string =>
    joinNames([
      ...services.map((service) => servicesById[service].label),
      ...connections.map((connection) => accounts?.label(connection) ?? connection),
    ]);

  /** What to say about a run's failures on one line: the reason for one, the names for several. */
  const failureSentence = (failed: ReadonlyArray<ConnectFailure<Id>>): string => {
    const [only] = failed;
    return only && failed.length === 1
      ? only.message
      : `Couldn’t connect ${serviceNames(failed.map(({ service }) => service))}.`;
  };

  /** "Connect Jira to see …" from its definition, or the services by name when there are several. */
  const servicesSentence = (services: ReadonlyArray<Service>): string => {
    const [only] = services;
    return only && services.length === 1
      ? servicesById[only].connectPrompt
      : `Connect ${serviceNames(services)} to see this.`;
  };

  /** What a page's prompt panel says under its title: why it's asking. */
  const promptDetail = ({
    services,
    onPage,
    wholePage,
    why,
  }: {
    services: ReadonlyArray<Service>;
    onPage: boolean;
    wholePage: boolean;
    why: ReactNode;
  }): ReactNode => {
    const several = services.length > 1;
    if (!onPage) {
      const [only] = services;
      return (
        why ??
        (only && !several
          ? servicesById[only].connectPrompt
          : `Connect these so ${appName} can load your data.`)
      );
    }
    if (wholePage) {
      return several ? "This page needs them." : "This page needs it.";
    }
    return several ? "Parts of this page need them." : "Parts of this page need it.";
  };

  const createPrompts = (): Prompts =>
    createConnectPrompts<HTMLElement, Service, Account>({
      compare: documentOrder,
      order,
      connectionOrder: accountOrder,
    });

  /** The page's prompts, held by the whole frame so its header can say what they need. */
  const RootContext = createContext<Prompts | null>(null);
  /** Where prompts register: the page's content. */
  const PromptsContext = createContext<Prompts | null>(null);

  const outside: ConnectPromptsSnapshot<Service, Account> = {
    mounted: false,
    first: null,
    services: [],
    connections: [],
  };
  const getOutside = () => outside;

  /**
   * Holds the page's connect prompts for the whole frame, header included, so the header can
   * say what the page is missing. Prompts register only inside `ConnectPromptScope`.
   */
  function ConnectPromptsRoot({ children }: { children: ReactNode }) {
    const [prompts] = useState(createPrompts);
    return <RootContext.Provider value={prompts}>{children}</RootContext.Provider>;
  }

  /**
   * Where connect prompts collect: the page's content. A prompt outside one, like a bell's, draws
   * its own panel.
   */
  function ConnectPromptScope({ children }: { children: ReactNode }) {
    const root = useContext(RootContext);
    const [own] = useState(() => (root ? null : createPrompts()));
    return <PromptsContext.Provider value={root ?? own}>{children}</PromptsContext.Provider>;
  }

  /** Every service and account the page's prompts still need, for the header's marks. */
  function usePagePromptNeeds(): PagePromptNeeds<Service, Account> {
    const prompts = useContext(RootContext);
    const snapshot = useSyncExternalStore(
      prompts?.subscribe ?? subscribeOutside,
      prompts?.getSnapshot ?? getOutside,
      prompts?.getServerSnapshot ?? getOutside,
    );
    return { services: snapshot.services, connections: snapshot.connections };
  }

  /**
   * A prompt's place among the page's prompts; `services` and `connections` are the ones it
   * still needs.
   */
  function useConnectPromptSlot(
    key: string,
    services: ReadonlyArray<Service>,
    connections: ReadonlyArray<Account> = [],
  ): ConnectPromptSlot<Service, Account> {
    const prompts = useContext(PromptsContext);
    const snapshot = useSyncExternalStore(
      prompts?.subscribe ?? subscribeOutside,
      prompts?.getSnapshot ?? getOutside,
      prompts?.getServerSnapshot ?? getOutside,
    );
    const ref = useRef<HTMLDivElement>(null);
    const servicesKey = services.join();
    const connectionsKey = connections.join();
    const active = services.length > 0 || connections.length > 0;
    const shown =
      active ||
      (prompts !== null &&
        snapshot.mounted &&
        snapshot.first === key &&
        (snapshot.services.length > 0 || snapshot.connections.length > 0));

    useLayoutEffect(() => {
      if (!prompts || !shown || !ref.current) {
        return;
      }
      const needed = order.filter((id) => servicesKey.split(",").includes(id));
      const wanted = accountOrder.filter((id) => connectionsKey.split(",").includes(id));
      return prompts.register(key, ref.current, needed, wanted);
    }, [prompts, key, servicesKey, connectionsKey, shown]);

    let first = true;
    if (prompts) {
      // Before any prompt is in the DOM, as on the server, whoever renders first is first.
      first = snapshot.mounted ? snapshot.first === key : active && prompts.claim(key);
    }

    const showPanel = () => {
      const panel = prompts?.firstElement()?.querySelector<HTMLElement>("[data-connect-panel]");
      if (!panel) {
        return;
      }
      panel.scrollIntoView({ behavior: scrollBehavior(), block: "center" });
      panel.removeAttribute("data-flash");
      // Read layout so the animation starts again when it was just playing.
      void panel.offsetWidth;
      panel.setAttribute("data-flash", "");
      panel.addEventListener("animationend", () => panel.removeAttribute("data-flash"), {
        once: true,
      });
    };

    return {
      scoped: prompts !== null,
      shown,
      ref,
      first,
      services: prompts && snapshot.mounted && first ? snapshot.services : services,
      connections: prompts && snapshot.mounted && first ? snapshot.connections : connections,
      showPanel,
    };
  }

  /** How the signed-in person reaches each service now; a missing service isn't connected. */
  function useConnections(): AccessConnectionsOf<Service> {
    const { connections } = setup.useConnectState();
    const changed = useSyncExternalStore(
      changes.subscribe,
      changes.getSnapshot,
      changes.getServerSnapshot,
    );
    return currentConnections<Service>(connectable, connections, changed);
  }

  /**
   * Services the signed-in person still has to connect, in the registry's order. One the app
   * can't use here is never among them, so nothing asks for it.
   */
  function useUnconnectedServices(): Array<Prompted> {
    const { signedIn, unavailable } = setup.useConnectState();
    const connections = useConnections();
    return signedIn ? order.filter((id) => !connections[id] && !unavailable.includes(id)) : [];
  }

  /**
   * Quiet services the signed-in person hasn't connected and could, in the registry's order:
   * what the app's own list of services offers under Optional, and nothing else asks for.
   */
  function useQuietServices(): Array<Service> {
    const { signedIn, unavailable } = setup.useConnectState();
    const connections = useConnections();
    return signedIn ? quiet.filter((id) => !connections[id] && !unavailable.includes(id)) : [];
  }

  /**
   * Connects, reconnects and disconnects `service`. Each change shows everywhere at once, and
   * then `onChanged` runs: pass something like `router.refresh` where the page's own data
   * depends on the service.
   */
  function useConnectChange(service: Id, onChanged?: () => void): AccessConnect {
    const change = usePendingAction(
      async (
        kind: "connect" | "reconnect" | "disconnect" | "cloudflared",
      ): Promise<string | null> => {
        if (kind === "disconnect") {
          if (!(await flow.disconnectAccessService(service))) {
            return `Couldn’t disconnect ${servicesById[service].label}.`;
          }
          changes.note(service, null);
        } else if (kind === "cloudflared") {
          if (!(await flow.switchToCloudflared(service))) {
            return "Couldn’t use the cloudflared token.";
          }
          changes.note(service, "dev");
        } else {
          const reconnect = kind === "reconnect";
          const outcome = await flow.connectAccessService(service, { reconnect });
          if (!outcome.ok) {
            if (reconnect) {
              // The old token went before the sign-in failed.
              changes.note(service, null);
            }
            return outcome.message;
          }
          changes.note(service, "user");
        }
        onChanged?.();
        return null;
      },
    );
    const { run } = change;

    return {
      connect: useCallback(() => run("connect"), [run]),
      reconnect: useCallback(() => run("reconnect"), [run]),
      disconnect: useCallback(() => run("disconnect"), [run]),
      backToCloudflared: useCallback(() => run("cloudflared"), [run]),
      busy: change.pending,
      error: change.error,
    };
  }

  /**
   * Connects `services` one after another in a single sign-in popup, noting each as it succeeds
   * so every prompt keeps up. One that fails doesn't stop the rest; the run says what connected
   * and why each other one didn't. Must be called straight from a click, so the popup isn't
   * blocked.
   */
  function connectServices(
    services: ReadonlyArray<Service>,
    onStep: (service: Id, step: AccessConnectStepState) => void,
  ): Promise<AccessConnectRun<Id>> {
    return flow.connectAccessServices(services, (service, step) => {
      if (step === "connected") {
        changes.note(service, "user");
      }
      onStep(service, step);
    });
  }

  /**
   * Connects services from a button of the app's own, and refreshes the page once if any did.
   * Must be called straight from a click, so the popup isn't blocked.
   */
  function useConnectServices(): (
    services: ReadonlyArray<Service>,
  ) => Promise<AccessConnectRun<Id>> {
    const refresh = setup.useRefresh();
    return async (services) => {
      const run = await connectServices(services, () => {});
      if (run.connected.length > 0) {
        refresh();
      }
      return run;
    };
  }

  /** `useConnectChange` for the services people connect themselves, the only ones prompts name. */
  const useAccessConnect: (service: Service, onChanged?: () => void) => AccessConnect =
    useConnectChange;

  /** What a finished Connect all run says went wrong, or null while nothing has failed. */
  function connectAllProblem(run: ConnectAllRun<Id, Service>): string | null {
    if (run.state.status !== "done") {
      return null;
    }
    const failed = run.state.failed.filter(({ service }) => run.left.some((id) => id === service));
    return failed.length > 0 ? failureSentence(failed) : null;
  }

  /** A button that connects `service`, with any error shown under it. */
  function ConnectButton({
    service,
    onConnected = reload,
    size = "sm",
  }: {
    service: Service;
    onConnected?: (() => void) | undefined;
    size?: "xs" | "sm" | "md" | undefined;
  }) {
    const { connect, busy, error } = useAccessConnect(service, onConnected);
    return (
      <Stack gap={6} align="flex-start">
        <LoadingButton
          variant="default"
          size={size}
          loading={busy}
          loadingLabel="Connecting…"
          leftSection={<PlugIcon size={16} />}
          onClick={connect}
        >
          Connect {servicesById[service].label}
        </LoadingButton>
        <ControlNote>{error}</ControlNote>
      </Stack>
    );
  }

  /**
   * Put where content needs `service` (or several services together), or an account a person
   * connects (`connection`). Shows nothing once they're connected (or signed out), so it can sit
   * there unconditionally; pass only the accounts still missing. Prompts on a page collect into
   * one panel: the first on the page draws it, listing every service and account the page's
   * prompts need, and each later prompt is a line pointing up at it. A service or account the
   * app can't use here is left out and never mentioned, so a prompt for nothing else draws
   * nothing.
   */
  function ConnectPrompt({
    service = [],
    connection = [],
    toSee,
    children,
    onConnected = reload,
  }: {
    /** Never a quiet service: only the app's own list of services offers one. */
    service?: Prompted | ReadonlyArray<Prompted> | undefined;
    connection?: Account | ReadonlyArray<Account> | undefined;
    /**
     * What connecting shows here, in place of the service's own words, which are about the viewer's
     * things: "Ada’s activity there" reads "Connect GitLab to see Ada’s activity there."
     */
    toSee?: string | undefined;
    /** Says why, when the prompt draws a panel of its own outside a page, like a bell's. */
    children?: ReactNode;
    onConnected?: (() => void) | undefined;
  }) {
    const wanted: ReadonlyArray<Service> = typeof service === "string" ? [service] : service;
    const requested: ReadonlyArray<Account> =
      typeof connection === "string" ? [connection] : connection;
    const { unavailable } = setup.useConnectState();
    const available = requested.filter((id) => !unavailable.includes(id));
    // A prompt standing in for the whole page still says something when nothing it needs can
    // be used here, so the page is never blank.
    if (useWholePageConnect() && onlyUnavailable([...wanted, ...requested], unavailable)) {
      return Unavailable ? <Unavailable /> : null;
    }
    return (
      <ServicesPrompt
        services={wanted}
        accounts={available}
        toSee={toSee}
        onConnected={onConnected}
      >
        {children}
      </ServicesPrompt>
    );
  }

  function ServicesPrompt({
    services: wanted,
    accounts: missingAccounts,
    toSee,
    children,
    onConnected,
  }: {
    services: ReadonlyArray<Service>;
    accounts: ReadonlyArray<Account>;
    toSee: string | undefined;
    children?: ReactNode;
    onConnected: () => void;
  }) {
    const unconnected = useUnconnectedServices();
    // In the registry's order, as the panel lists the page's services once they're collected.
    const missing = order.filter((id) => wanted.includes(id) && unconnected.includes(id));
    const slot = useConnectPromptSlot(useId(), missing, missingAccounts);
    const wholePage = useWholePageConnect();
    const missingKey = [...missing, ...missingAccounts].join();
    useEffect(() => {
      if (!onPromptShown) {
        return;
      }
      for (const target of [...order, ...accountOrder]) {
        if (missingKey.split(",").includes(target)) {
          onPromptShown(target);
        }
      }
    }, [missingKey]);
    if (!slot.shown) {
      return null;
    }
    // On a page, a prompt is one line where its content would be, and the header lists
    // everything the page is missing. A prompt standing in for the whole page keeps its panel.
    if (slot.scoped && !wholePage) {
      if (missing.length === 0 && missingAccounts.length === 0) {
        return null;
      }
      return (
        <Stack ref={slot.ref} gap={6}>
          {missing.length > 0 && (
            <ServicesLine services={missing} toSee={toSee} onConnected={onConnected} />
          )}
          {missingAccounts.map((id) => (
            <AccountLine key={id} connection={id} toSee={toSee} />
          ))}
        </Stack>
      );
    }
    const AccountPrompt = accounts?.Prompt;
    return (
      <div ref={slot.ref}>
        {slot.first ? (
          <Stack gap="sm">
            {slot.services.length > 0 && (
              <ConnectAllPanel
                services={slot.services}
                detail={promptDetail({
                  services: slot.services,
                  onPage: slot.scoped,
                  wholePage,
                  why: children,
                })}
                onConnected={onConnected}
              />
            )}
            {/* An account signs in on its provider's own site, so each has its own prompt. */}
            {AccountPrompt &&
              slot.connections.map((id) => (
                <AccountPrompt key={id} connection={id}>
                  {/* A whole page asking for one account says why in its own words. */}
                  {wholePage && slot.services.length === 0 ? children : undefined}
                </AccountPrompt>
              ))}
          </Stack>
        ) : (
          <ConnectAboveLine
            names={serviceNames(missing, missingAccounts)}
            onShow={slot.showPanel}
          />
        )}
      </div>
    );
  }

  /**
   * A page's prompt for services: the first one's mark, what connecting shows, and a Connect
   * that signs in to each in turn in one popup.
   */
  function ServicesLine({
    services,
    toSee,
    onConnected,
  }: {
    services: ReadonlyArray<Service>;
    toSee: string | undefined;
    onConnected: () => void;
  }) {
    const refresh = setup.useRefresh();
    const connect = usePendingAction(async () => {
      const run = await connectServices(services, () => {});
      if (run.failed.length > 0) {
        // The ones that connected already hide their prompts; the line stays for the rest.
        if (run.connected.length > 0) {
          refresh();
        }
        return failureSentence(run.failed);
      }
      onConnected();
      return null;
    });
    const [first] = services;
    return (
      <ConnectLine
        look={first ? look(first) : undefined}
        sentence={
          toSee ? `Connect ${serviceNames(services)} to see ${toSee}.` : servicesSentence(services)
        }
        label={`Connect ${serviceNames(services)}`}
        pending={connect.pending}
        error={connect.error}
        onConnect={() => connect.run()}
      />
    );
  }

  /** A page's prompt for an account, which signs in on its provider's own site. */
  function AccountLine({ connection, toSee }: { connection: Account; toSee: string | undefined }) {
    const signIn = usePendingAction(async () => {
      accounts?.start(connection);
      return untilPageLeaves();
    });
    return (
      <ConnectLine
        look={look(connection)}
        sentence={
          toSee
            ? `Connect ${serviceNames([], [connection])} to see ${toSee}.`
            : (accounts?.connectPrompt(connection) ?? "")
        }
        label={`Connect ${serviceNames([], [connection])}`}
        pending={signIn.pending}
        error={signIn.error}
        onConnect={() => signIn.run()}
      />
    );
  }

  /**
   * Connect all's flow: Access services sign in one after another in a single popup, then the
   * first account signs in on its provider's own site, leaving the page. A service that fails
   * doesn't stop the rest; the run ends `done` with what connected and what didn't. `onConnected`
   * runs once nothing's left failing, and `setup.useRefresh` runs for what connected before then.
   */
  function useConnectAll(
    services: ReadonlyArray<Service>,
    accountIds: ReadonlyArray<Account>,
    onConnected: () => void,
  ): ConnectAllRun<Id, Service> {
    const unconnected = useUnconnectedServices();
    const refresh = setup.useRefresh();
    const [state, setState] = useState<ConnectAllState<Id>>({ status: "idle" });
    const left = services.filter((id) => isPrompted(id) && unconnected.includes(id));
    const total = left.length + accountIds.length;

    const connectAccounts = () => {
      const [first] = accountIds;
      if (first) {
        setState({ status: "connecting", label: serviceNames([], [first]), step: total, total });
        accounts?.start(first);
      }
    };

    const connectAll = () => {
      if (left.length === 0) {
        connectAccounts();
        return;
      }
      const queue: ReadonlyArray<Id> = [...left];
      // Straight from the click, so the popup isn't blocked.
      void connectServices(left, (service, step) => {
        if (step === "connecting") {
          setState({
            status: "connecting",
            label: servicesById[service].label,
            step: queue.indexOf(service) + 1,
            total,
          });
        }
      }).then(({ connected, failed }) => {
        if (failed.length > 0) {
          // Refreshes rather than calling `onConnected`, which may leave the page, so the lines
          // saying why stay; that runs once the last of them connects.
          setState({ status: "done", connected, failed });
          if (connected.length > 0) {
            refresh();
          }
          return;
        }
        if (accountIds.length > 0) {
          // Leaves the page, which comes back with everything the services now let it show.
          connectAccounts();
          return;
        }
        setState({ status: "idle" });
        if (connected.length > 0) {
          onConnected();
        }
      });
    };
    return { left, total, state, connectAll };
  }

  /**
   * What's left to connect, behind one button: Access services sign in one after another in a
   * single popup, then the first account signs in on its provider's own site, leaving the page
   * and coming back. Each service's mark goes as it connects, and one that fails doesn't stop
   * the rest: once the run ends, each that didn't connect gets a line with why and Try again.
   */
  function ConnectAllPanel({
    services,
    accounts: accountIds = [],
    detail,
    error = null,
    onIcons,
    onConnected,
  }: {
    /** Access services still to connect. */
    services: ReadonlyArray<Service>;
    /** Accounts still to connect, which sign in on their own site, after the services. */
    accounts?: ReadonlyArray<Account> | undefined;
    /** The line under the title while nothing's under way. */
    detail: ReactNode;
    /** Something that went wrong before, like an account sign-in that came back failed. */
    error?: string | null | undefined;
    onIcons?: { label: string; onClick: () => void } | undefined;
    onConnected: () => void;
  }) {
    const { left, total, state, connectAll } = useConnectAll(services, accountIds, onConnected);
    const refresh = setup.useRefresh();
    if (total === 0) {
      return null;
    }

    const items: Array<ConnectPanelItem> = [
      ...left.map((id) => ({ key: id, label: servicesById[id].label, ...look(id) })),
      ...accountIds.map((id) => ({ key: id, label: serviceNames([], [id]), ...look(id) })),
    ];
    // A failed service that has since connected, from its own line or elsewhere, drops out.
    const failures =
      state.status === "done"
        ? state.failed.filter(({ service }) => left.some((id) => id === service))
        : [];
    const connectedNow = state.status === "done" ? state.connected : [];
    let detailText: ReactNode = error ?? detail;
    if (state.status === "connecting") {
      detailText = `Connecting ${state.label}… ${state.step} of ${state.total}`;
    } else if (failures.length > 0) {
      detailText =
        connectedNow.length > 0
          ? `Connected ${serviceNames(connectedNow)}. ${failures.length === 1 ? "One" : failures.length} didn’t connect:`
          : failureSentence(failures);
    }
    const failed = failures.length > 0 || (state.status !== "connecting" && error !== null);

    return (
      <ConnectPanel
        title={
          total <= 2 ? `Connect ${serviceNames(left, accountIds)}` : `Connect ${total} services`
        }
        detail={detailText}
        error={failed && connectedNow.length === 0}
        items={items}
        action={{
          label: failed ? "Try again" : total > 1 ? "Connect all" : "Connect",
          loading: state.status === "connecting",
          onClick: connectAll,
        }}
        onIcons={onIcons}
        renewNote={left.length > 0}
      >
        {failures.length > 0 &&
          (connectedNow.length > 0 || failures.length > 1) &&
          failures.map(({ service, message }) => (
            <RetryLine
              key={service}
              service={service}
              reason={message}
              // `onConnected` may leave the page, so it waits until nothing is left failing.
              onConnected={failures.length === 1 ? onConnected : refresh}
            />
          ))}
      </ConnectPanel>
    );
  }

  /** One service a run couldn't connect: why, and Try again for it alone. */
  function RetryLine({
    service,
    reason,
    onConnected,
  }: {
    service: Id;
    reason: string;
    onConnected: () => void;
  }) {
    const { connect, busy, error } = useConnectChange(service, onConnected);
    return (
      <ConnectLine
        look={look(service)}
        sentence={reason}
        label={`Try connecting ${servicesById[service].label} again`}
        pending={busy}
        error={error ?? reason}
        onConnect={connect}
      />
    );
  }

  return {
    /** Every service people connect themselves, in the order panels list them. */
    order,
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
  };
}

export interface PagePromptNeeds<Service extends string, Account extends string = never> {
  services: ReadonlyArray<Service>;
  connections: ReadonlyArray<Account>;
}

export interface ConnectPromptSlot<Service extends string, Account extends string = never> {
  /** In a page's content, where prompts collect, rather than somewhere like a bell. */
  scoped: boolean;
  /**
   * Whether the prompt shows: while it needs a service, and while it draws the panel for other
   * prompts' services after its own are connected.
   */
  shown: boolean;
  /** Goes on the element wrapping the prompt, so its place on the page is known. */
  ref: RefObject<HTMLDivElement | null>;
  /** Draws the panel. */
  first: boolean;
  /** What the panel lists: every service the page's prompts need, or this prompt's own. */
  services: ReadonlyArray<Service>;
  /** The same for accounts. */
  connections: ReadonlyArray<Account>;
  /** Scrolls to the panel and makes it flash. */
  showPanel: () => void;
}

export interface AccessConnect {
  /** Must be called straight from a click, so the sign-in popup isn't blocked. */
  connect: () => void;
  /** Forgets the current token and signs in again. Also called straight from a click. */
  reconnect: () => void;
  disconnect: () => void;
  /** Local dev: switches back to the `cloudflared` token after a disconnect. */
  backToCloudflared: () => void;
  /** A change is on its way. */
  busy: boolean;
  error: string | null;
}

/** Where one Connect all run is. */
export type ConnectAllState<Id extends string> =
  | { status: "idle" }
  | { status: "connecting"; label: string; step: number; total: number }
  | {
      status: "done";
      connected: ReadonlyArray<Id>;
      failed: ReadonlyArray<ConnectFailure<Id>>;
    };

/** One run of Connect all, shared by every button that offers it. */
export interface ConnectAllRun<Id extends string, Service extends Id = Id> {
  /** The Access services among those given that are still to connect. */
  left: Array<Service>;
  /** How many services and accounts are left: what "Connect 4" counts. */
  total: number;
  state: ConnectAllState<Id>;
  /** Must be called straight from a click, so the sign-in popup isn't blocked. */
  connectAll: () => void;
}
