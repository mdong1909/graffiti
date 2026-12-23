import { avatarFileId } from "./avatarFile.ts";

/**
 * The demo's people. All of them are made up: never add a real person's name or picture. Someone
 * with no file in `people/` is drawn as their initials.
 */

/** One of the demo's people. */
export interface DemoPerson {
  /** Their GitHub login, lowercased: the id apps key them by. */
  id: string;
  /** Their GitHub login as GitHub writes it. */
  login: string;
  /** Their name on GitHub, or their login when they haven't set one. */
  name: string;
  /** Their avatar's URL in the app's build, or `null` to draw their initials. */
  avatar: string | null;
}

const MEMBERS = [
  { login: "SamSample", name: "SamSample" },
  { login: "PatPlaceholder", name: "Pat Placeholder" },
  { login: "robinrandom", name: "Robin Random" },
  { login: "leelorem", name: "Lee Lorem" },
  { login: "DanaDummy", name: "DanaDummy" },
  { login: "maxmockup", name: "Max Mockup" },
  { login: "i-p-s-a", name: "Ipsa Ipsum" },
  { login: "di-dolor", name: "Didi Dolor" },
  { login: "fakedev", name: "Finley Fake" },
  { login: "TESTYTESTERSON", name: "TESTYTESTERSON" },
  { login: "caseycorp", name: "Casey Example" },
  { login: "standin", name: "Stevie Standin" },
  { login: "notreal", name: "Nat Notreal" },
  { login: "nmcfake", name: "Namey McFakerson" },
  { login: "examplehotel", name: "examplehotel" },
  { login: "sample-blue", name: "Blue Sample" },
  { login: "sitamet", name: "Sita Met" },
  { login: "pretend-va", name: "Val Pretend" },
  { login: "faketeur", name: "Fay Keteur" },
  { login: "TheAlexAmple", name: "Alex Ample" },
  { login: "consec7", name: "Connie Sectetur" },
  { login: "adipisci", name: "Addy Pisci" },
  { login: "elit990101", name: "Eli Tempor" },
] as const;

export type DemoPersonId = Lowercase<(typeof MEMBERS)[number]["login"]>;

const AVATARS = import.meta.glob<string>("./people/*.{jpg,png}", {
  query: "?url",
  import: "default",
  eager: true,
});

const avatarUrls = new Map(Object.entries(AVATARS).map(([path, url]) => [avatarFileId(path), url]));

/** Everyone, in the order they're listed above. */
export const DEMO_PEOPLE: ReadonlyArray<DemoPerson> = MEMBERS.map(({ login, name }) => {
  const id = login.toLowerCase();
  return { id, login, name, avatar: avatarUrls.get(id) ?? null };
});

const BY_ID = new Map(DEMO_PEOPLE.map((person) => [person.id, person]));

export function isDemoPersonId(id: string): id is DemoPersonId {
  return BY_ID.has(id);
}

/** One of the demo's people by GitHub login (any case), or `null` for anyone else. */
export function demoPerson(login: string): DemoPerson | null {
  return BY_ID.get(login.toLowerCase()) ?? null;
}
