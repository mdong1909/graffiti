import { getUserDisplayName, getUserUsername } from "../../shared/user.ts";
import { useConnections } from "../ConnectAccess.tsx";
import { useCurrentUser } from "../useCurrentUser.ts";
import type { PersonLike } from "./person.ts";

/**
 * The signed-in user's name, email and photo from the session, which the server and the browser
 * both have from the first render, so their own avatar never waits for their record. `null` when
 * signed out.
 */
export function useOwnFace(): (PersonLike & { username: string | null }) | null {
  const { user } = useCurrentUser();
  // A photo only once People is connected, since that's where it comes from.
  const hasPhoto = useConnections().people !== undefined;
  return user
    ? {
        name: getUserDisplayName(user),
        email: user.email,
        username: getUserUsername(user),
        hasPhoto,
      }
    : null;
}
