import type { PersonLike } from "./person.ts";
import { useAvatarRecord } from "./useAvatarRecord.ts";
import { useOwnFace } from "./useOwnFace.ts";

/**
 * Someone a source names without saying whether they have a photo, with what their record says of
 * it once that's read by `username`: no photo until then, and `known` after. The viewer's own needs
 * no record: the session has it, so it's known from the start.
 */
export function useLookedUpPerson(person: PersonLike, username: string) {
  const own = useOwnFace();
  const yours = own?.username === username ? own : null;
  const record = useAvatarRecord(yours ? null : username);
  const known = yours ?? record;
  return {
    person: {
      ...person,
      email: known?.email ?? person.email,
      hasPhoto: known?.hasPhoto ?? false,
      photoVersion: known?.photoVersion ?? null,
    } satisfies PersonLike,
    known: known !== undefined,
  };
}
