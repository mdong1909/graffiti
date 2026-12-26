import { getRecipientColor } from "@graffiti/shared/recipient-colors.ts";
import { RecipientRole } from "@graffiti/shared/records/enums.ts";
import type { FieldKind } from "@graffiti/ui/signing/FieldsPanel";
import {
  AddressBookIcon,
  CalendarIcon,
  CheckSquareIcon,
  EnvelopeIcon,
  SignatureIcon,
  TextAlignLeftIcon,
  UserIcon,
} from "@phosphor-icons/react";

export type FieldType = "signature" | "initials" | "text" | "checkbox" | "name" | "email" | "date";

export type Signer = {
  id: string;
  name: string;
  email: string;
  role: RecipientRole;
  /** Their turn, when people sign in order. Those with the same one sign in any order. */
  signingOrder?: number | undefined;
  /** Kept when others are removed, so nobody's fields change color. */
  colorIndex: number;
};

/** Where a field is on its page, each a percentage of the page's width or height. */
export type FieldBox = {
  x: number;
  y: number;
  width: number;
  height: number;
};

export type SigningField = FieldBox & {
  id: string;
  type: FieldType;
  signerId: string;
  /** From 1. */
  page: number;
};

export const DOCUMENT = {
  title: "Pool maintenance contract 2027",
  path: "/samples/esignature/pool.pdf",
};

/** What the signer writes, picks or clicks to fill in. */
export const FILLED_BY_SIGNER: ReadonlyArray<FieldKind<FieldType>> = [
  { type: "signature", name: "Signature", icon: SignatureIcon },
  { type: "initials", name: "Initials", icon: AddressBookIcon },
  { type: "name", name: "Name", icon: UserIcon },
  { type: "text", name: "Text", icon: TextAlignLeftIcon },
  { type: "checkbox", name: "Checkbox", icon: CheckSquareIcon },
];

/** Their email, filled in when the document is sent, and the moment they complete it. */
export const FILLED_AUTOMATICALLY: ReadonlyArray<FieldKind<FieldType>> = [
  { type: "email", name: "Email", icon: EnvelopeIcon, isAutomatic: true },
  { type: "date", name: "Date signed", icon: CalendarIcon, isAutomatic: true },
];

export const FIELD_KINDS: ReadonlyArray<FieldKind<FieldType>> = [
  ...FILLED_BY_SIGNER,
  ...FILLED_AUTOMATICALLY,
];

const NAMEY: Signer = {
  id: "namey",
  name: "Namey McFakerson",
  email: "namey@example.com",
  role: RecipientRole.SIGNER,
  colorIndex: 0,
};

const PAT: Signer = {
  id: "pat",
  name: "Pat Placeholder",
  email: "pat@example.com",
  role: RecipientRole.SIGNER,
  colorIndex: 1,
};

/** Partway through, so each sketch shows placed fields and what is still missing. */
export const STARTING_SIGNERS: ReadonlyArray<Signer> = [NAMEY, PAT];

/** Whose signature is still missing, so the first drag is the one that's needed. */
export const STARTING_SIGNER_ID = PAT.id;

/** The app places every kind of field at one size. */
export const NEW_FIELD_SIZE = { width: 11.25, height: 2.7 };

export const STARTING_FIELDS: ReadonlyArray<SigningField> = [
  {
    id: "namey-signature",
    type: "signature",
    signerId: NAMEY.id,
    page: 1,
    x: 10.4,
    y: 54.9,
    ...NEW_FIELD_SIZE,
  },
  {
    id: "namey-date",
    type: "date",
    signerId: NAMEY.id,
    page: 1,
    x: 15.8,
    y: 64.8,
    ...NEW_FIELD_SIZE,
  },
  {
    id: "pat-date",
    type: "date",
    signerId: PAT.id,
    page: 1,
    x: 58.8,
    y: 64.8,
    ...NEW_FIELD_SIZE,
  },
];

const MIN_WIDTH = 3;
const MIN_HEIGHT = 2;

/** Moves a field by this much, stopping at the page's edges. */
export const moveBox = (box: FieldBox, byX: number, byY: number): FieldBox => ({
  ...box,
  x: clamp(box.x + byX, 0, 100 - box.width),
  y: clamp(box.y + byY, 0, 100 - box.height),
});

/** Drags its bottom right corner by this much. */
export const resizeBox = (box: FieldBox, byX: number, byY: number): FieldBox => ({
  ...box,
  width: clamp(box.width + byX, MIN_WIDTH, 100 - box.x),
  height: clamp(box.height + byY, MIN_HEIGHT, 100 - box.y),
});

/** A new field's box, centered on a point and kept on the page. */
export const centerBox = (
  { width, height }: Pick<FieldBox, "width" | "height">,
  x: number,
  y: number,
): FieldBox =>
  moveBox(
    {
      x: x - width / 2,
      y: y - height / 2,
      width,
      height,
    },
    0,
    0,
  );

export const getSignerColor = (signer: Signer | null | undefined) =>
  getRecipientColor(signer?.colorIndex ?? 0);

/** What a signer is called: their name, else their email, else their place in the list. */
export const signerLabel = (signer: Signer, signers: ReadonlyArray<Signer>) =>
  signer.name || signer.email || `Signer ${signers.indexOf(signer) + 1}`;

const needsSignature = (signer: Signer, fields: ReadonlyArray<SigningField>) =>
  signer.role === RecipientRole.SIGNER &&
  !fields.some(({ signerId, type }) => signerId === signer.id && type === "signature");

/** What stops the document being sent, as a line to show, or null when it's ready. */
export const describeMissing = (
  signers: ReadonlyArray<Signer>,
  fields: ReadonlyArray<SigningField>,
) => {
  const signing = signers.filter(({ role }) => role === RecipientRole.SIGNER);

  if (signing.length === 0) {
    return "Add someone who signs";
  }

  const withoutEmail = signers.filter(({ email }) => !email);

  if (withoutEmail.length > 0) {
    return `Add an email for ${joinNames(withoutEmail, signers)}`;
  }

  const withoutSignature = signing.filter((signer) => needsSignature(signer, fields));

  if (withoutSignature.length > 0) {
    return `Add a signature field for ${joinNames(withoutSignature, signers)}`;
  }

  return null;
};

/** The lowest color nobody has. */
export const nextColorIndex = (signers: ReadonlyArray<Signer>) => {
  const taken = new Set(signers.map(({ colorIndex }) => colorIndex));
  let index = 0;

  while (taken.has(index)) {
    index += 1;
  }

  return index;
};

export const countFields = (count: number) => `${count} ${count === 1 ? "field" : "fields"}`;

const joinNames = (some: ReadonlyArray<Signer>, all: ReadonlyArray<Signer>) =>
  new Intl.ListFormat("en-US").format(some.map((signer) => signerLabel(signer, all)));

const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max);
