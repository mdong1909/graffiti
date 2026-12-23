// @ts-nocheck -- it reads records, and there is no server to type them yet

import type { AuthUser } from "void/auth";

import type {
  AccessConnections,
  AccessLapses,
  ConnectableServiceId,
} from "../shared/access-services.ts";
// @ts-nocheck -- it reads records, and there is no server to type them yet
import { useSharedData } from "./useSharedData.ts";

export interface CurrentUserState {
  user: AuthUser | null;
  isDevFallback: boolean;
  /** Which services the user could use when the page loaded; `useConnected` adds any connected since. */
  connections: AccessConnections;
  /** Services they connected whose token has since lapsed, with when. */
  lapsed: AccessLapses;
  /** Local dev: services with a `cloudflared` token, which a disconnect can switch back to. */
  cloudflared: Array<ConnectableServiceId>;
}

/** Returns the Void Better Auth user injected by `middleware/01.current-user.ts`. */
export function useCurrentUser(): CurrentUserState {
  const auth = useSharedData()?.auth;
  const user = auth?.user ?? null;
  if (!user) {
    return { user: null, isDevFallback: false, connections: {}, lapsed: {}, cloudflared: [] };
  }
  return {
    user,
    isDevFallback: auth?.isDevFallback ?? false,
    connections: auth?.connections ?? {},
    lapsed: auth?.lapsed ?? {},
    cloudflared: auth?.cloudflared ?? [],
  };
}
