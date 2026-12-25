export type Person = {
  id: string;
  name: string;
  email: string;
  role: Role;
  isAdmin: boolean;
  documents: number;
  joinedAt: Date;
  lastSeenAt: Date | null;
};

export type Role = (typeof ROLES)[number];

export const ROLES = ["Agent", "Council member"] as const;

export const VIEWER = "Namey McFakerson";

export const PEOPLE: ReadonlyArray<Person> = [
  {
    id: "1",
    name: VIEWER,
    email: "namey@example.com",
    role: "Agent",
    isAdmin: true,
    documents: 48,
    joinedAt: new Date("2026-02-03T09:00:00+08:00"),
    lastSeenAt: new Date("2026-12-23T14:52:00+08:00"),
  },
  {
    id: "2",
    name: "Casey Example",
    email: "casey@example.com",
    role: "Council member",
    isAdmin: true,
    documents: 6,
    joinedAt: new Date("2026-02-10T09:00:00+08:00"),
    lastSeenAt: new Date("2026-12-22T20:15:00+08:00"),
  },
  {
    id: "3",
    name: "Testy Placeholder",
    email: "testy@example.com",
    role: "Agent",
    isAdmin: false,
    documents: 131,
    joinedAt: new Date("2026-03-16T09:00:00+08:00"),
    lastSeenAt: new Date("2026-12-23T11:30:00+08:00"),
  },
  {
    id: "4",
    name: "Sample von Demo",
    email: "sample@example.com",
    role: "Council member",
    isAdmin: false,
    documents: 0,
    joinedAt: new Date("2026-12-01T09:00:00+08:00"),
    lastSeenAt: null,
  },
];
