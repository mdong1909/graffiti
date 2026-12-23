// @ts-nocheck -- it reads records, and there is no server to type them yet

import type { ComponentProps } from "react";
// @ts-nocheck -- it reads records, and there is no server to type them yet
import { useLiveView, useRequest } from "react-fate";

import { PersonAvatar } from "./PersonAvatar.tsx";
import { useOwnFace } from "./useOwnFace.ts";
import { OwnProfileView } from "./views.ts";

type Props = Omit<ComponentProps<typeof PersonAvatar>, "person">;

/**
 * The signed-in user's avatar: in the header, the phone menu, and beside a composer. It leaves off
 * the status emoji that profiles and other people's avatars show: here it only crowded the corner
 * of a small avatar the tour points at. The session draws it at once (photo, name, and email); the
 * color of its initials arrives from fate once the page is showing, and changes the moment you
 * change it, here or in another tab.
 *
 * The avatar reads them from the cache without suspending, and the shell's `FetchOwnProfile`
 * fetches them once for every avatar on the page. Putting the avatar itself under a client-only
 * boundary would swap the server's avatar for a new one as the page hydrates, loading the photo
 * again.
 */
export function OwnAvatar(props: Props) {
  const face = useOwnFace() ?? { name: "", email: null, username: null, hasPhoto: false };
  const result = useRequest(
    { person: { id: face.username ?? "", view: OwnProfileView } },
    { mode: "cache-only" },
  );
  const data = useLiveView(OwnProfileView, result?.person ?? undefined);
  return (
    <PersonAvatar
      person={{ ...face, color: data?.color ?? null }}
      presence={false}
      // Your own avatar is the account menu's button, never a link to your profile.
      linked={false}
      {...props}
    />
  );
}
