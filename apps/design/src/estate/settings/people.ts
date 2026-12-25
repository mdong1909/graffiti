export type Person = {
  id: string;
  name: string;
  email: string;
  role: Role;
  isAdmin: boolean;
  documents: number;
  joinedAt: Date;
  lastSeenAt: Date | null;
  whatsappNumber: string | null;
};

export type Role = (typeof ROLES)[number];

export const ROLES = ["Agent", "Council"] as const;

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
    whatsappNumber: "+6500000001",
  },
  {
    id: "2",
    name: "Casey Example",
    email: "casey@example.com",
    role: "Council",
    isAdmin: true,
    documents: 6,
    joinedAt: new Date("2026-02-10T09:00:00+08:00"),
    lastSeenAt: new Date("2026-12-22T20:15:00+08:00"),
    whatsappNumber: "+6500000002",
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
    whatsappNumber: "+60000000003",
  },
  {
    id: "4",
    name: "Sample von Demo",
    email: "sample@example.com",
    role: "Council",
    isAdmin: false,
    documents: 0,
    joinedAt: new Date("2026-12-01T09:00:00+08:00"),
    lastSeenAt: null,
    whatsappNumber: null,
  },
];
