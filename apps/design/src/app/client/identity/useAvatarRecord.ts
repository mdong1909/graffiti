import { useHydrated } from "@graffiti/client/useHydrated.ts";
import { useEffect, useState } from "react";
import { useFateClient } from "react-fate";

import { PersonAvatarView } from "./views.ts";

type AvatarRecord = ReturnType<typeof cachedAvatar>;

/**
 * Someone's avatar fields from their record, by username, for a source that names them without
 * it: what fate already has, or else read once mounted, where avatars mounted together share one
 * request. `undefined` until it's in, and for `null`.
 *
 * It's `undefined` on the server and while the page hydrates too. The server and this browser each
 * have records the other doesn't, so reading either's cache then draws a photo where the other
 * drew initials, and React throws the page away to draw it again.
 */
export function useAvatarRecord(username: string | null): AvatarRecord {
  const fate = useFateClient();
  const hydrated = useHydrated();
  const [read, setRead] = useState<{ username: string; record: AvatarRecord }>();
  const cached = hydrated ? cachedAvatar(fate, username) : undefined;
  // A new username starts from what fate has for them, not the last one's record.
  const record = read && read.username === username ? read.record : cached;
  useEffect(() => {
    if (!hydrated || record || !username) {
      return;
    }
    let current = true;
    fate.request({ person: { id: username, view: PersonAvatarView } }).then(
      () => current && setRead({ username, record: cachedAvatar(fate, username) }),
      () => {},
    );
    return () => {
      current = false;
    };
  }, [fate, hydrated, username, record]);
  return record;
}

function cachedAvatar(fate: ReturnType<typeof useFateClient>, username: string | null) {
  return username
    ? fate.peekView(PersonAvatarView, fate.ref("Person", username, PersonAvatarView))?.data
    : undefined;
}
