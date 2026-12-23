/**
 * Who may do what to which record, in an internal Void app. Everything is under `Policy`:
 *
 * - `Policy.resource(type, …)` declares a type: its actions, its roles, and how each is held
 *   (`everyone`, a rule, an app role, a grant, or the parent's role).
 * - `Policy.app(resources)` collects an app's types; `app.request({ identity, context, grants })`
 *   answers one request's `can`, `filter`, `require`, `actions`, and `decide`.
 * - `Policy.everyId` loads a type whose records need nothing loaded to be checked.
 * - `Policy.asMember(identity)` is the identity a list of someone's own things filters with,
 *   without the app roles a check on one record counts.
 * - `Policy.Refusal` is what `require` throws by default.
 * - `Policy.Unchecked` is what a rule or a loader throws when it couldn't find out, which is neither
 *   yes nor no: asking throws it too, unless another role allows the action.
 *
 * The types are `Policy.Identity`, `Policy.Grantee`, `Policy.Grant`, `Policy.HeldRole`,
 * `Policy.Ref`, `Policy.Rule`, `Policy.Resource`, `Policy.Decision`, `Policy.Request`, and
 * `Policy.App`. fate's mutations and live topics are in `@graffiti/server/policy/fate` (`PolicyFate`).
 */

import { Refusal, Unchecked, asMember, createApp, defineResource, everyId } from "./core.ts";
import type {
  Identity as CoreIdentity,
  KnownTeams as CoreKnownTeams,
  Grantee as CoreGrantee,
  Grant as CoreGrant,
  GrantLoader as CoreGrantLoader,
  HeldRole as CoreHeldRole,
  Ref as CoreRef,
  Rule as CoreRule,
  Resource as CoreResource,
  Decision as CoreDecision,
  Request as CoreRequest,
  App as CoreApp,
  Refusal as CoreRefusal,
  Unchecked as CoreUnchecked,
} from "./core.ts";

export const Policy = {
  resource: defineResource,
  app: createApp,
  everyId,
  asMember,
  Refusal,
  Unchecked,
};

// Types only, so it's erased like any type.
export declare namespace Policy {
  export type Identity = CoreIdentity;
  export type KnownTeams = CoreKnownTeams;
  export type Grantee = CoreGrantee;
  export type Grant = CoreGrant;
  export type GrantLoader = CoreGrantLoader;
  export type HeldRole = CoreHeldRole;
  export type Ref = CoreRef;
  export type Rule<Rec, Context> = CoreRule<Rec, Context>;
  export type Resource<
    Rec = unknown,
    Action extends string = string,
    Role extends string = string,
    Context = unknown,
  > = CoreResource<Rec, Action, Role, Context>;
  export type Decision = CoreDecision;
  export type Request<Context> = CoreRequest<Context>;
  export type App<Context> = CoreApp<Context>;
  export type Refusal = CoreRefusal;
  export type Unchecked = CoreUnchecked;
}
