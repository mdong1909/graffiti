import { FieldType } from "@graffiti/shared/records/enums.ts";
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

/** What the signer writes, picks or clicks to fill in. */
export const FILLED_BY_SIGNER: ReadonlyArray<FieldKind<FieldType>> = [
  { type: FieldType.SIGNATURE, name: "Signature", icon: SignatureIcon },
  { type: FieldType.INITIALS, name: "Initials", icon: AddressBookIcon },
  { type: FieldType.NAME, name: "Name", icon: UserIcon },
  { type: FieldType.TEXT, name: "Text", icon: TextAlignLeftIcon },
  { type: FieldType.CHECKBOX, name: "Checkbox", icon: CheckSquareIcon },
];

/** Their email, filled in when the document is sent, and the moment they complete it. */
export const FILLED_AUTOMATICALLY: ReadonlyArray<FieldKind<FieldType>> = [
  { type: FieldType.EMAIL, name: "Email", icon: EnvelopeIcon, isAutomatic: true },
  { type: FieldType.DATE, name: "Date signed", icon: CalendarIcon, isAutomatic: true },
];

export const FIELD_KINDS = [...FILLED_BY_SIGNER, ...FILLED_AUTOMATICALLY];
