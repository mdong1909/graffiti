/**
 * Who may do what to which record, in an internal Void app. Each resource type declares its
 * actions and roles once; a role is held through a rule computed in code (the owner, a manager),
 * an app-wide role (admin), a stored grant (a person, a team, or everyone), or a role on the
 * record's parent. One request checker answers `can`, `filter`, `require`, and `decide`
 * from those declarations, so every path (fate, routes, live topics, the CLI, search) asks the
 * same question. Plain data and pure functions: records, grants, and rule inputs come from what
 * the app passes in, so this runs in the browser, the Worker, and Node alike.
 */

/** The teams someone is on, or why that couldn't be read. */
export type KnownTeams = ReadonlyArray<string> | Unchecked;

/** Who's asking, built once per request from the verified identity. */
export interface Identity {
  /** The app's user id. */
  id: string;
  email: string;
  /** Their username, only for an address the app recognizes as its own. */
  username: string | null;
  /**
   * The teams they're listed on directly, or why that couldn't be read. A grant to a team reaches
   * these members only, and while the teams aren't known, neither is whether it reaches them. A
   * function reads them the first time a record has a grant to a team, so a check that needs none
   * never waits for the service that knows them. A list in SQL (`PolicyD1.table`) can't wait, so it
   * takes only teams that are read.
   */
  teams: KnownTeams | (() => Promise<KnownTeams>);
  /** App-wide roles (`@graffiti/shared/policy/roles`), which reach a resource only where it maps them. */
  roles: ReadonlySet<string>;
}

/**
 * `identity` as a member, without its app roles: what it owns, was granted, or inherits, never what
 * an app role such as admin reaches. A list of someone's own things (their threads, their
 * projects) filters with this, so an admin's lists hold what's theirs and what's shared with them
 * like anyone's. Checks on a record, reads by id, and a list that offers everything someone may
 * read (an Everyone scope) take the whole identity.
 */
export function asMember(identity: Identity): Identity;
export function asMember(identity: Identity | null): Identity | null;
export function asMember(identity: Identity | null): Identity | null {
  return identity === null || identity.roles.size === 0
    ? identity
    : { ...identity, roles: new Set() };
}

/**
 * Who a grant names: a person by their email, lowercase, so they can be granted access before
 * they've ever signed in, or a team by its slug, reaching the people listed on it directly.
 */
export type Grantee = { kind: "person"; email: string } | { kind: "team"; slug: string };

/** A role on one record, given to a grantee, as stored. */
export interface Grant {
  /** The record it's on. */
  on: Ref;
  grantee: Grantee;
  role: string;
  /** When it stops counting, in epoch milliseconds; `null` for never. */
  expiresAt: number | null;
}

/** How a role came to be held, for `decide` and for `ruleOnly` actions. */
export type HeldVia =
  | { kind: "rule" }
  | { kind: "everyone" }
  | { kind: "appRole"; role: string }
  | { kind: "grant"; grantee: Grantee };

/** A role the identity holds on a record, and where it came from. */
export interface HeldRole {
  role: string;
  via: HeldVia;
  /** The record the role was found on: this one, or an ancestor it was inherited from. */
  on: Ref;
}

/** A record, by its type and id. */
export interface Ref {
  type: string;
  id: string;
}

/**
 * What a rule or a loader throws when it couldn't find out, such as when the service that knows is
 * down: neither yes nor no. An action another role allows is still allowed; otherwise asking throws
 * this, so nobody is told they may not do something the policy never got an answer about. `filter`
 * leaves the record out. Any other error is a fault, and stays one.
 */
export class Unchecked extends Error {}

/** Whether a rule or a loader couldn't find out, told apart from a fault by its class. */
function isUnchecked(value: unknown): value is Unchecked {
  return value instanceof Unchecked;
}

/**
 * Records by id. An id that isn't in the map doesn't exist, or isn't one the loader can read. One
 * whose existence couldn't be checked maps to an `Unchecked`.
 */
export type RecordLoader<Rec, Context> = (
  ids: ReadonlyArray<string>,
  context: Context,
) => Promise<ReadonlyMap<string, Rec | Unchecked>>;

/** A loader for types whose records need nothing loaded to be checked: every id exists, as `{ id }`. */
export async function everyId(ids: ReadonlyArray<string>): Promise<Map<string, { id: string }>> {
  return new Map(ids.map((id) => [id, { id }]));
}

/** Whether the identity holds a role on a record, worked out from data the app has. */
export type Rule<Rec, Context> = (
  identity: Identity,
  record: Rec,
  context: Context,
) => boolean | Promise<boolean>;

export interface ResourceOptions<Rec, Action extends string, Role extends string, Context> {
  /** Every action on this type. `view` comes first: whoever can't view a record can't find it. */
  actions: readonly ["view", ...Array<Action>];
  /** Each role and the actions it allows. */
  roles: Readonly<Record<Role, ReadonlyArray<"view" | NoInfer<Action>>>>;
  /**
   * Loads records by id, batched. Pass a named function (or annotate its parameters): a generic
   * call written inline can't tell TypeScript the record type before the rules need it.
   * `everyId` is the loader for a type whose records need nothing loaded.
   */
  load: RecordLoader<Rec, Context>;
  /** The role anyone signed in holds. */
  everyone?: NoInfer<Role> | undefined;
  /** Roles held through data the app has: `owner: (identity, record) => record.userId === identity.id`. */
  rules?: Partial<Record<NoInfer<Role>, Rule<Rec, Context>>> | undefined;
  /** App-wide roles that reach this type, and the role each gives here. Unmapped ones don't. */
  appRoles?: Readonly<Record<string, NoInfer<Role>>> | undefined;
  /** Roles a stored grant may give. A grant naming any other role counts for nothing. */
  grantable?: ReadonlyArray<NoInfer<Role>> | undefined;
  /**
   * Actions only a rule's role allows, on this record or inherited from its parent: never a
   * grant, an app role, or `everyone`. Bastion's `steer` is one: it runs on the owner's machine.
   */
  ruleOnly?: ReadonlyArray<NoInfer<Action>> | undefined;
  /** The record's parent, whose roles carry down as `inherit` says (`{ viewer: "viewer" }`). */
  parent?: ResourceParent<Rec, NoInfer<Role>> | undefined;
  /**
   * Parents of more than one type, or the same parent carrying different roles down in different
   * states: each whose `id` gives an id for the record applies, and one that gives `null` doesn't.
   * A conversation's parent is whatever it's about (a person, a team), and it reads that
   * subject's readers only while its own audience is everyone.
   */
  parents?: ReadonlyArray<ResourceParent<Rec, NoInfer<Role>>> | undefined;
  /**
   * The role a stored grant of `granted` counts as on this record right now: itself, another
   * role, or `null` for none. Grants are kept whatever it says, so a change back brings back
   * everyone who held them: a locked conversation counts its chosen commenters as viewers, who
   * still read it but can't write. Without it, every grant counts as the role it gives.
   */
  grantRole?: ((record: Rec, granted: NoInfer<Role>) => NoInfer<Role> | null) | undefined;
  /**
   * Tells open pages a record changed, once a write about it commits (`PolicyD1.writes`):
   * `live.update` for the record and anything that lists it, `changed` naming the fields the
   * write changed (`undefined` for every field). Without it, the writer's own `live` publishes
   * the record's topic.
   */
  live?:
    | ((id: string, changed: ReadonlyArray<string> | undefined) => void | Promise<void>)
    | undefined;
}

/** A record's parent: its type, its id for the record (`null` for none), and the roles carried down. */
export interface ResourceParent<Rec, Role extends string> {
  type: string;
  id: (record: Rec) => string | null;
  inherit: Readonly<Record<string, Role>>;
}

/** The roles a record's rules give someone, and each role they couldn't check, with why. */
interface RuleRoles {
  held: Array<string>;
  unchecked: ReadonlyMap<string, Unchecked>;
}

/** A loaded record, with what the checker needs from it, worked out by its own resource. */
export interface ResourceEntry {
  /** The roles its rules give `identity`, and each it couldn't check. */
  ruleRoles: (identity: Identity) => Promise<RuleRoles>;
  /** Its id under each of its resource's `parents`, in their order, or `null` where none applies. */
  parentIds: ReadonlyArray<string | null>;
  /** The role a grant of `granted` counts as now (`grantRole`), or `null` for none. */
  grantRole: (granted: string) => string | null;
}

/** What the checker reads of a resource, the same shape whatever its record type. */
export interface ErasedResource<Context> {
  type: string;
  actions: ReadonlyArray<string>;
  roles: ReadonlyMap<string, ReadonlySet<string>>;
  everyone: string | null;
  appRoles: ReadonlyArray<readonly [appRole: string, role: string]>;
  grantable: ReadonlySet<string>;
  ruleOnly: ReadonlySet<string>;
  parents: ReadonlyArray<{ type: string; inherit: ReadonlyMap<string, string> }>;
  load: (
    ids: ReadonlyArray<string>,
    context: Context,
  ) => Promise<ReadonlyMap<string, ResourceEntry | Unchecked>>;
}

/**
 * A resource type, as `defineResource` makes it. `Resource<unknown, string, string, Context>`
 * is any resource of an app.
 */
export interface Resource<
  Rec = unknown,
  Action extends string = string,
  Role extends string = string,
  Context = unknown,
> {
  readonly type: string;
  readonly erased: ErasedResource<Context>;
  /** Every action, `view` first. */
  readonly actions: ReadonlyArray<Action>;
  /** Every role. */
  readonly roles: ReadonlyArray<Role>;
  /** The roles a grant can give, for a Manage access dialog's choices. */
  readonly grantable: ReadonlyArray<Role>;
  /** The record behind an entry this resource loaded. */
  readonly recordOf: (entry: ResourceEntry) => Rec | undefined;
  /** What publishes a record's change once a write commits, or null for the writer's default. */
  readonly live:
    | ((id: string, changed: ReadonlyArray<string> | undefined) => void | Promise<void>)
    | null;
}

/** Declares a resource type: its actions, its roles, and how each role is held. */
export function defineResource<
  Rec,
  // `never` when `actions` is only `["view"]`, so roles can't name an action it doesn't list.
  Action extends string = never,
  Role extends string = never,
  Context = unknown,
>(
  type: string,
  options: ResourceOptions<Rec, Action, Role, Context>,
): Resource<Rec, "view" | Action, Role, Context> {
  if (options.actions[0] !== "view") {
    throw new Error(`${type}'s first action must be "view".`);
  }
  const actions = new Set<string>(options.actions);
  const roleTable = new Map<string, ReadonlySet<string>>();
  for (const [role, allowed] of Object.entries<ReadonlyArray<string>>(options.roles)) {
    for (const action of allowed) {
      if (!actions.has(action)) {
        throw new Error(
          `${type}'s role "${role}" allows "${action}", which isn't one of its actions.`,
        );
      }
    }
    roleTable.set(role, new Set(allowed));
  }
  const parents = [...(options.parent ? [options.parent] : []), ...(options.parents ?? [])];
  const roleNames = Object.keys(options.roles).filter((key): key is Role => key in options.roles);
  const ruleTable: Partial<Record<string, Rule<Rec, Context>>> = options.rules ?? {};
  const rules = Object.entries(ruleTable).flatMap(([role, rule]) =>
    rule === undefined ? [] : [[role, rule] as const],
  );
  const named = [
    ...(options.everyone ? [options.everyone] : []),
    ...rules.map(([role]) => role),
    ...Object.values(options.appRoles ?? {}),
    ...(options.grantable ?? []),
    ...parents.flatMap((parent) => Object.values<string>(parent.inherit)),
  ];
  for (const role of named) {
    if (!roleTable.has(role)) {
      throw new Error(`${type} names a role "${role}" it doesn't declare.`);
    }
  }
  for (const action of options.ruleOnly ?? []) {
    if (!actions.has(action)) {
      throw new Error(`${type}'s ruleOnly action "${action}" isn't one of its actions.`);
    }
  }

  const records = new WeakMap<ResourceEntry, Rec>();
  const isRole = (role: string): role is Role => roleTable.has(role);
  const grantRole = options.grantRole;
  const erased: ErasedResource<Context> = {
    type,
    actions: options.actions,
    roles: roleTable,
    everyone: options.everyone ?? null,
    appRoles: Object.entries(options.appRoles ?? {}),
    grantable: new Set(options.grantable ?? []),
    ruleOnly: new Set(options.ruleOnly ?? []),
    parents: parents.map((parent) => ({
      type: parent.type,
      inherit: new Map(Object.entries<string>(parent.inherit)),
    })),
    async load(ids, context) {
      const found = await options.load(ids, context);
      const entries = new Map<string, ResourceEntry | Unchecked>();
      for (const [id, record] of found) {
        if (isUnchecked(record)) {
          entries.set(id, record);
          continue;
        }
        const entry: ResourceEntry = {
          async ruleRoles(identity) {
            const unchecked = new Map<string, Unchecked>();
            const held = await Promise.all(
              rules.map(async ([role, rule]) => {
                try {
                  return (await rule(identity, record, context)) ? role : null;
                } catch (error) {
                  if (!isUnchecked(error)) {
                    throw error;
                  }
                  unchecked.set(role, error);
                  return null;
                }
              }),
            );
            return { held: held.flatMap((role) => (role === null ? [] : [role])), unchecked };
          },
          parentIds: parents.map((parent) => parent.id(record)),
          grantRole: (granted) =>
            !grantRole ? granted : isRole(granted) ? grantRole(record, granted) : null,
        };
        records.set(entry, record);
        entries.set(id, entry);
      }
      return entries;
    },
  };
  return {
    type,
    actions: options.actions,
    roles: roleNames,
    grantable: options.grantable ?? [],
    recordOf: (entry) => records.get(entry),
    live: options.live ?? null,
    erased,
  };
}

/**
 * Grants on records, batched: every grant on any of `refs`, each naming the record it's on.
 * Return them all, live or expired; the request checker drops the expired ones.
 */
export type GrantLoader = (refs: ReadonlyArray<Ref>) => Promise<ReadonlyArray<Grant>>;

/** What `require` throws by default: `NOT_FOUND` for a record they can't view, else `FORBIDDEN`. */
export class Refusal extends Error {
  readonly code: "FORBIDDEN" | "NOT_FOUND";

  constructor(code: "FORBIDDEN" | "NOT_FOUND", message: string) {
    super(message);
    this.code = code;
  }
}

/** Whether an action is allowed, and as which role. */
export interface Decision {
  allowed: boolean;
  /** The first role that allows it, or null when refused. */
  as: string | null;
  /** Every role that allows it, with where each came from. Empty when refused. */
  heldRoles: ReadonlyArray<HeldRole>;
}

/** One request's answers, from `App.request`. */
export interface Request<Context> {
  readonly identity: Identity | null;
  /**
   * Whether the identity may take `action` on the record. A missing record allows nothing. Like
   * `require` and `decide`, it throws `Unchecked` when no role is known to allow it and one that
   * might couldn't be checked.
   */
  can<Action extends string>(
    resource: Resource<unknown, Action, string, Context>,
    action: NoInfer<Action>,
    id: string,
  ): Promise<boolean>;
  /**
   * The same, for a type named at runtime (a live topic): false for a type the policy lacks. It
   * answers with why it couldn't be checked rather than throwing it, so the caller can tell that
   * from a fault.
   */
  canType(type: string, action: string, id: string): Promise<boolean | Unchecked>;
  /**
   * The ids, in their order, of records the identity may take `action` on, leaving out any that
   * couldn't be checked. Loads them once.
   */
  filter<Action extends string>(
    resource: Resource<unknown, Action, string, Context>,
    action: NoInfer<Action>,
    ids: ReadonlyArray<string>,
  ): Promise<Array<string>>;
  /**
   * The record, when the identity may take `action` on it. Otherwise throws `NOT_FOUND` when they
   * can't view it (so a refused id looks like a missing one) and `FORBIDDEN`, with `message`,
   * when they can.
   */
  require<Rec, Action extends string>(
    resource: Resource<Rec, Action, string, Context>,
    action: NoInfer<Action>,
    id: string,
    message?: string,
  ): Promise<Rec>;
  /** Every action the identity may take on the record, leaving out any that couldn't be checked. */
  actions<Action extends string>(
    resource: Resource<unknown, Action, string, Context>,
    id: string,
  ): Promise<Set<Action>>;
  /** Whether `action` is allowed, and the roles that allow it. */
  decide<Action extends string>(
    resource: Resource<unknown, Action, string, Context>,
    action: NoInfer<Action>,
    id: string,
  ): Promise<Decision>;
}

/** Every resource type an app has, from `Policy.app`. */
export interface App<Context> {
  /** The resource for a type, or null for a type the policy doesn't declare. */
  resource(type: string): ErasedResource<Context> | null;
  /** Every type it declares. */
  readonly types: ReadonlyArray<string>;
  /**
   * One request's answers. Records, grants, and roles are looked up once each for as long as it
   * lives, so make one per request: a record changed or a grant removed shows on the next.
   * Signed out (`identity: null`) allows nothing.
   */
  request(options: {
    identity: Identity | null;
    context: Context;
    grants?: GrantLoader | undefined;
    now: number;
    /** The error `require` throws; `Refusal` by default. */
    error?: ((code: "FORBIDDEN" | "NOT_FOUND", message: string) => Error) | undefined;
    /** The error to throw for an `Unchecked`; itself by default. */
    unchecked?: ((cause: Unchecked) => Error) | undefined;
  }): Request<Context>;
}

/**
 * Every resource type an app has. Refuses two declarations of one type, a parent it doesn't
 * declare, and inheriting a role the parent doesn't have.
 */
export function createApp<Context>(
  resources: ReadonlyArray<Resource<unknown, string, string, Context>>,
): App<Context> {
  const byType = new Map<string, ErasedResource<Context>>();
  for (const { erased } of resources) {
    if (byType.has(erased.type)) {
      throw new Error(`${erased.type} is declared twice.`);
    }
    byType.set(erased.type, erased);
  }
  for (const resource of byType.values()) {
    for (const parent of resource.parents) {
      const declared = byType.get(parent.type);
      if (!declared) {
        throw new Error(`${resource.type}'s parent ${parent.type} isn't declared.`);
      }
      for (const role of parent.inherit.keys()) {
        if (!declared.roles.has(role)) {
          throw new Error(
            `${resource.type} inherits "${role}", which ${parent.type} doesn't have.`,
          );
        }
      }
    }
  }
  const app: App<Context> = {
    resource: (type) => byType.get(type) ?? null,
    types: [...byType.keys()],
    request: (options) => createRequest(app, options),
  };
  return app;
}

/**
 * Whether a grant's grantee is this person: their email, or a team they're on directly, or why that
 * couldn't be checked.
 */
async function matches(
  grantee: Grantee,
  who: Identity,
  teamsOf: () => Promise<KnownTeams>,
): Promise<boolean | Unchecked> {
  switch (grantee.kind) {
    case "person":
      return grantee.email === who.email.trim().toLowerCase();
    case "team": {
      const teams = await teamsOf();
      return isUnchecked(teams) ? teams : teams.includes(grantee.slug);
    }
  }
}

async function readTeams({ teams }: Identity): Promise<KnownTeams> {
  return typeof teams === "function" ? await teams() : teams;
}

/** A role on a record that couldn't be checked, and why. */
interface UncheckedRole {
  role: string;
  why: Unchecked;
  /** Whether a grant would give it, which never allows a `ruleOnly` action. */
  granted?: true;
}

/** The roles someone holds on a record, and those nobody could check. */
interface RolesOnRecord {
  held: Array<HeldRole>;
  unchecked: Array<UncheckedRole>;
}

const NO_ROLES: RolesOnRecord = { held: [], unchecked: [] };

function refKey({ type, id }: Ref): string {
  return `${type}\n${id}`;
}

/**
 * `load`, once for all the keys asked for before any answer is waited on: a list of a hundred
 * records, each checked on its own, is then one lookup for the records, one for their parents, and
 * one for the grants on each, as `filter` over all of them would be.
 */
function together<Key, Found>(
  load: (keys: ReadonlyArray<Key>) => Promise<Found>,
): (keys: ReadonlyArray<Key>) => Promise<Found> {
  let asked: Array<Key> = [];
  let answer: Promise<Found> | null = null;
  return (keys) => {
    asked.push(...keys);
    answer ??= Promise.resolve().then(() => {
      const all = asked;
      asked = [];
      answer = null;
      return load(all);
    });
    return answer;
  };
}

/** Ancestors followed at most this deep, so a parent loop can't run forever. */
const MAX_DEPTH = 8;

function createRequest<Context>(
  app: App<Context>,
  {
    identity,
    context,
    grants = async () => [],
    now,
    error = (code, message) => new Refusal(code, message),
    unchecked: uncheckedError = (cause) => cause,
  }: Parameters<App<Context>["request"]>[0],
): Request<Context> {
  const entries = new Map<string, Promise<ResourceEntry | Unchecked | null>>();
  const grantLookups = new Map<string, Promise<ReadonlyArray<Grant>>>();
  const held = new Map<string, Promise<RolesOnRecord>>();
  let teams: Promise<KnownTeams> | null = null;

  const loaders = new Map<
    string,
    (ids: ReadonlyArray<string>) => Promise<ReadonlyMap<string, ResourceEntry | Unchecked>>
  >();

  /** Loads a type's records, in one call with every other check that asks at the same time. */
  function loadTogether(resource: ErasedResource<Context>, ids: ReadonlyArray<string>) {
    const load =
      loaders.get(resource.type) ??
      together((all: ReadonlyArray<string>) => resource.load(all, context));
    loaders.set(resource.type, load);
    return load(ids);
  }

  const grantsTogether = together(async (refs: ReadonlyArray<Ref>) => {
    const byRef = new Map<string, Array<Grant>>();
    for (const grant of await grants(refs)) {
      const key = refKey(grant.on);
      byRef.set(key, [...(byRef.get(key) ?? []), grant]);
    }
    return byRef;
  });

  function declared(type: string): ErasedResource<Context> {
    const found = app.resource(type);
    if (!found) {
      throw new Error(`${type} isn't in the policy.`);
    }
    return found;
  }

  /** Loads every id not already asked for in one call, then answers from what's kept. */
  function loadEntries(
    resource: ErasedResource<Context>,
    ids: ReadonlyArray<string>,
  ): Array<Promise<ResourceEntry | Unchecked | null>> {
    const missing = [...new Set(ids)].filter(
      (id) => !entries.has(refKey({ type: resource.type, id })),
    );
    if (missing.length > 0) {
      const batch = loadTogether(resource, missing);
      for (const id of missing) {
        entries.set(
          refKey({ type: resource.type, id }),
          batch.then((found) => found.get(id) ?? null),
        );
      }
    }
    return ids.map(
      (id) => entries.get(refKey({ type: resource.type, id })) ?? Promise.resolve(null),
    );
  }

  function loadGrants(refs: ReadonlyArray<Ref>): Array<Promise<ReadonlyArray<Grant>>> {
    const missing = refs.filter((ref) => !grantLookups.has(refKey(ref)));
    if (missing.length > 0) {
      const batch = grantsTogether(missing);
      for (const ref of missing) {
        grantLookups.set(
          refKey(ref),
          batch.then((byRef) => byRef.get(refKey(ref)) ?? []),
        );
      }
    }
    return refs.map((ref) => grantLookups.get(refKey(ref)) ?? Promise.resolve([]));
  }

  function rolesOn(
    resource: ErasedResource<Context>,
    id: string,
    depth = 0,
  ): Promise<RolesOnRecord> {
    const key = refKey({ type: resource.type, id });
    let found = held.get(key);
    if (!found) {
      found = lookUpRoles(resource, id, depth);
      held.set(key, found);
    }
    return found;
  }

  async function lookUpRoles(
    resource: ErasedResource<Context>,
    id: string,
    depth: number,
  ): Promise<RolesOnRecord> {
    const who = identity;
    if (!who || depth > MAX_DEPTH) {
      return NO_ROLES;
    }
    const [entryLookup] = loadEntries(resource, [id]);
    const [grantLookup] = loadGrants([{ type: resource.type, id }]);
    const entry = await entryLookup;
    if (!entry) {
      return NO_ROLES;
    }
    if (isUnchecked(entry)) {
      // Whether it's there at all isn't known, so neither is any role on it.
      return {
        held: [],
        unchecked: [...resource.roles.keys()].map((role) => ({ role, why: entry })),
      };
    }
    const on = { type: resource.type, id };
    const roles: Array<HeldRole> = [];
    if (resource.everyone) {
      roles.push({ role: resource.everyone, via: { kind: "everyone" }, on });
    }
    const rules = await entry.ruleRoles(who);
    for (const role of rules.held) {
      roles.push({ role, via: { kind: "rule" }, on });
    }
    const unchecked: Array<UncheckedRole> = [...rules.unchecked].map(([role, why]) => ({
      role,
      why,
    }));
    for (const [appRole, role] of resource.appRoles) {
      if (who.roles.has(appRole)) {
        roles.push({ role, via: { kind: "appRole", role: appRole }, on });
      }
    }
    for (const grant of (await grantLookup) ?? []) {
      const live = grant.expiresAt === null || grant.expiresAt > now;
      const theirs =
        live &&
        resource.grantable.has(grant.role) &&
        (await matches(grant.grantee, who, () => (teams ??= readTeams(who))));
      const role = theirs ? entry.grantRole(grant.role) : null;
      if (role === null) {
        continue;
      }
      if (isUnchecked(theirs)) {
        unchecked.push({ role, why: theirs, granted: true });
      } else {
        roles.push({ role, via: { kind: "grant", grantee: grant.grantee }, on });
      }
    }
    const inheritedRoles = await Promise.all(
      resource.parents.map(async (parent, index) => {
        const parentId = entry.parentIds[index] ?? null;
        if (parentId === null) {
          return NO_ROLES;
        }
        const found = await rolesOn(declared(parent.type), parentId, depth + 1);
        const carried = <Found extends { role: string }>(each: Found) => {
          const role = parent.inherit.get(each.role);
          return role ? [{ ...each, role }] : [];
        };
        return { held: found.held.flatMap(carried), unchecked: found.unchecked.flatMap(carried) };
      }),
    );
    return {
      held: [...roles, ...inheritedRoles.flatMap((each) => each.held)],
      unchecked: [...unchecked, ...inheritedRoles.flatMap((each) => each.unchecked)],
    };
  }

  /** The roles that allow `action`, respecting `ruleOnly`. */
  function allowing(
    resource: ErasedResource<Context>,
    roles: ReadonlyArray<HeldRole>,
    action: string,
  ): Array<HeldRole> {
    const ruleOnly = resource.ruleOnly.has(action);
    return roles.filter(
      (role) =>
        (resource.roles.get(role.role)?.has(action) ?? false) &&
        (!ruleOnly || role.via.kind === "rule"),
    );
  }

  /**
   * Whether `action` is allowed, or why it couldn't be checked. When a role that costs nothing to
   * work out already allows it (`everyone`, an app role the identity has), this only checks the
   * record exists, without running rules, which may call other services: `can` on a type everyone
   * may view stays one record lookup.
   */
  async function answer(
    resource: ErasedResource<Context>,
    action: string,
    id: string,
  ): Promise<boolean | Unchecked> {
    const who = identity;
    if (who && !resource.ruleOnly.has(action)) {
      const free = [
        resource.everyone,
        ...resource.appRoles.filter(([appRole]) => who.roles.has(appRole)).map(([, role]) => role),
      ];
      if (free.some((role) => role !== null && (resource.roles.get(role)?.has(action) ?? false))) {
        const [lookup] = loadEntries(resource, [id]);
        const entry = (await lookup) ?? null;
        return isUnchecked(entry) ? entry : entry !== null;
      }
    }
    const { decision, unchecked } = await decided(resource, action, id);
    return unchecked ?? decision.allowed;
  }

  /** `answer`, throwing when it couldn't be checked. */
  async function allows(
    resource: ErasedResource<Context>,
    action: string,
    id: string,
  ): Promise<boolean> {
    const allowed = await answer(resource, action, id);
    if (typeof allowed === "boolean") {
      return allowed;
    }
    throw uncheckedError(allowed);
  }

  /**
   * The roles that allow `action`, and when none does, why one that might couldn't be checked: null
   * when every one was, so the answer is no.
   */
  async function decided(
    resource: ErasedResource<Context>,
    action: string,
    id: string,
  ): Promise<{ decision: Decision; unchecked: Unchecked | null }> {
    const { held, unchecked } = await rolesOn(resource, id);
    const heldRoles = allowing(resource, held, action);
    const maybe = unchecked.find(
      ({ role, granted }) =>
        resource.roles.get(role)?.has(action) && !(granted && resource.ruleOnly.has(action)),
    );
    return {
      decision: { allowed: heldRoles.length > 0, as: heldRoles[0]?.role ?? null, heldRoles },
      unchecked: heldRoles.length === 0 && maybe ? maybe.why : null,
    };
  }

  async function decideErased(
    resource: ErasedResource<Context>,
    action: string,
    id: string,
  ): Promise<Decision> {
    const { decision, unchecked } = await decided(resource, action, id);
    if (unchecked) {
      throw uncheckedError(unchecked);
    }
    return decision;
  }

  return {
    identity,
    can: (resource, action, id) => allows(declared(resource.type), action, id),
    async canType(type, action, id) {
      const resource = app.resource(type);
      return resource ? await answer(resource, action, id) : false;
    },
    async filter(resource, action, ids) {
      const erased = declared(resource.type);
      await Promise.all([
        ...loadEntries(erased, ids),
        ...loadGrants(ids.map((id) => ({ type: erased.type, id }))),
      ]);
      const allowed = await Promise.all(ids.map((id) => answer(erased, action, id)));
      return ids.filter((_, index) => allowed[index] === true);
    },
    async require(resource, action, id, message) {
      const erased = declared(resource.type);
      if (await allows(erased, action, id)) {
        const [entry] = await Promise.all(loadEntries(erased, [id]));
        const record = entry && !isUnchecked(entry) ? resource.recordOf(entry) : undefined;
        if (record !== undefined) {
          return record;
        }
      }
      if (!(await allows(erased, "view", id))) {
        throw error("NOT_FOUND", "That doesn’t exist.");
      }
      throw error("FORBIDDEN", message ?? "You don’t have permission to do that.");
    },
    async actions(resource, id) {
      const erased = declared(resource.type);
      const { held: roles } = await rolesOn(erased, id);
      return new Set(
        resource.actions.filter((action) => allowing(erased, roles, action).length > 0),
      );
    },
    decide: (resource, action, id) => decideErased(declared(resource.type), action, id),
  };
}
