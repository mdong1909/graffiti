import type { RecipientRole } from "@graffiti/shared/records/enums.ts";
import type { StackRecipient } from "@graffiti/ui/people/RecipientStack";

/** Whoever is looking at the list, who may send documents. */
export const VIEWER = "Namey McFakerson";

/** Today in the made-up list, so its dates never drift out of the date filter. */
export const TODAY = new Date("2026-12-23T12:00:00Z");

export type SketchStatus = "DRAFT" | "PENDING" | "COMPLETED" | "REJECTED" | "CANCELLED";

export type SketchDocument = {
  id: string;
  title: string;
  status: SketchStatus;
  sender: string;
  createdAt: Date;
  recipients: ReadonlyArray<StackRecipient>;
  /** Whose signing link ran out, if anyone's. */
  expired: "viewer" | "other" | null;
};

type Progress = "unsent" | "waiting" | "opened" | "signed" | "rejected";

let lastId = 0;

const person = (
  name: string,
  progress: Progress,
  role: RecipientRole = "SIGNER",
): StackRecipient => {
  lastId += 1;

  return {
    id: lastId,
    name,
    email: `${name.split(" ")[0]?.toLowerCase()}@example.com`,
    role,
    signingStatus:
      progress === "signed" ? "SIGNED" : progress === "rejected" ? "REJECTED" : "NOT_SIGNED",
    readStatus: progress === "unsent" || progress === "waiting" ? "NOT_OPENED" : "OPENED",
    sendStatus: progress === "unsent" ? "NOT_SENT" : "SENT",
  };
};

const document = (
  title: string,
  status: SketchStatus,
  sender: string,
  day: string,
  recipients: ReadonlyArray<StackRecipient>,
  expired: SketchDocument["expired"] = null,
): SketchDocument => ({
  id: title,
  title,
  status,
  sender,
  createdAt: new Date(`${day}T04:00:00Z`),
  recipients,
  expired,
});

/** Every status, every main action, a very long title, and recipients at each step. */
export const DOCUMENTS: ReadonlyArray<SketchDocument> = [
  document("Lift maintenance contract", "PENDING", "Lee Lorem", "2026-12-22", [
    person("Fakey McFakeface", "signed"),
    person(VIEWER, "opened"),
    person("Example Person", "signed", "CC"),
  ]),
  document(
    "Annual maintenance agreement for the north and south towers, including the car park and every shared corridor",
    "PENDING",
    VIEWER,
    "2026-12-21",
    [
      person("Fakey McFakeface", "signed"),
      person("Example Person", "signed"),
      person("Pretend Colleague", "signed"),
      person("Mock Teammate", "opened"),
      person("Stubby McStubface", "waiting"),
      person("Dummy Neighbour", "waiting"),
      person("Lee Lorem", "waiting"),
    ],
  ),
  document("Pool cleaning renewal", "DRAFT", VIEWER, "2026-12-20", [
    person("Example Person", "unsent"),
    person("Mock Teammate", "unsent"),
  ]),
  document("Guardhouse services", "PENDING", "Lee Lorem", "2026-12-18", [
    person("Pretend Colleague", "signed"),
    person(VIEWER, "waiting"),
  ]),
  document("Fire insurance", "COMPLETED", VIEWER, "2026-12-15", [
    person("Fakey McFakeface", "signed"),
    person("Stubby McStubface", "signed"),
  ]),
  document(
    "Water pump repair",
    "PENDING",
    VIEWER,
    "2026-12-10",
    [person("Example Person", "signed"), person("Dummy Neighbour", "opened")],
    "other",
  ),
  document(
    "Generator servicing",
    "PENDING",
    "Lee Lorem",
    "2026-12-09",
    [person(VIEWER, "opened"), person("Pretend Colleague", "signed")],
    "viewer",
  ),
  document("Waste collection", "PENDING", "Lee Lorem", "2026-12-08", [
    person(VIEWER, "signed"),
    person("Mock Teammate", "waiting"),
  ]),
  document("Lobby furniture order", "PENDING", VIEWER, "2026-12-04", [
    person("Fakey McFakeface", "signed"),
    person("Stubby McStubface", "waiting"),
  ]),
  document("Pool heating quote", "REJECTED", VIEWER, "2026-12-01", [
    person("Pretend Colleague", "rejected"),
    person("Fakey McFakeface", "signed"),
  ]),
  document("Gate access", "CANCELLED", "Lee Lorem", "2026-11-26", [
    person("Stubby McStubface", "waiting"),
  ]),
  document("Annual audit letter", "COMPLETED", "Lee Lorem", "2026-11-12", [
    person("Example Person", "signed"),
  ]),
];
