/**
 * Connect prompts collect into one panel per page. Every prompt registers the services and the
 * accounts (connections, like GitLab) it still needs; the first on the page draws the panel,
 * listing everything the page's prompts need, and the rest collapse to a line pointing at it.
 *
 * Which is first is known only once the page is in the DOM. Until then, as on the server and
 * while hydrating, the first prompt to render claims it, which matches document order for a page
 * rendered top to bottom. Once a prompt has registered, document order decides.
 */

/** A page's anchor, like the homepage's notice: it claims the panel under this key. */
export const ANCHOR_KEY = "anchor";

export interface ConnectPromptsSnapshot<Service extends string, Connection extends string = never> {
  /** Whether any prompt has registered, so `first` and `services` can be trusted. */
  mounted: boolean;
  /** The key of the prompt drawing the panel. */
  first: string | null;
  /** Every service the page's prompts still need, each once, in `order`. */
  services: ReadonlyArray<Service>;
  /** Every account the page's prompts still need, each once, in `connectionOrder`. */
  connections: ReadonlyArray<Connection>;
}

interface Entry<Element, Service, Connection> {
  element: Element;
  services: ReadonlyArray<Service>;
  connections: ReadonlyArray<Connection>;
}

/**
 * The page's prompts. `compare` puts two elements in document order (negative when the first
 * comes first); `order` is every service in the order panels list them, and `connectionOrder`
 * every account.
 */
export function createConnectPrompts<
  Element,
  Service extends string,
  Connection extends string = never,
>({
  compare,
  order,
  connectionOrder = [],
}: {
  compare: (a: Element, b: Element) => number;
  order: ReadonlyArray<Service>;
  connectionOrder?: ReadonlyArray<Connection>;
}) {
  type Snapshot = ConnectPromptsSnapshot<Service, Connection>;
  const entries = new Map<string, Entry<Element, Service, Connection>>();
  const listeners = new Set<() => void>();
  const serverSnapshot: Snapshot = { mounted: false, first: null, services: [], connections: [] };
  let snapshot: Snapshot = serverSnapshot;
  let claimed: string | null = null;

  const sorted = () => [...entries].sort(([, a], [, b]) => compare(a.element, b.element));

  function update(): void {
    const list = sorted();
    const needed = new Set(list.flatMap(([, entry]) => entry.services));
    const services = order.filter((service) => needed.has(service));
    const accounts = new Set(list.flatMap(([, entry]) => entry.connections));
    const connections = connectionOrder.filter((connection) => accounts.has(connection));
    const first = list[0]?.[0] ?? null;
    if (
      snapshot.mounted &&
      snapshot.first === first &&
      snapshot.services.join() === services.join() &&
      snapshot.connections.join() === connections.join()
    ) {
      return;
    }
    snapshot = { mounted: true, first, services, connections };
    for (const listener of listeners) {
      listener();
    }
  }

  return {
    /**
     * Called while rendering, before any prompt has registered: whether `key` is first, which
     * is whoever asked first. Asking again with the same key gives the same answer.
     */
    claim: (key: string): boolean => {
      claimed ??= key;
      return claimed === key;
    },
    /** Called once a prompt is in the DOM, and again when what it needs changes. */
    register: (
      key: string,
      element: Element,
      services: ReadonlyArray<Service>,
      connections: ReadonlyArray<Connection> = [],
    ): (() => void) => {
      entries.set(key, { element, services, connections });
      update();
      return () => {
        if (entries.get(key)?.element === element) {
          entries.delete(key);
          update();
        }
      };
    },
    /** The element of the prompt drawing the panel, to scroll to. */
    firstElement: (): Element | undefined => {
      return sorted()[0]?.[1].element;
    },
    subscribe: (listener: () => void): (() => void) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    getSnapshot: (): Snapshot => snapshot,
    getServerSnapshot: (): Snapshot => serverSnapshot,
  };
}

export type ConnectPrompts<
  Element,
  Service extends string,
  Connection extends string = never,
> = ReturnType<typeof createConnectPrompts<Element, Service, Connection>>;
