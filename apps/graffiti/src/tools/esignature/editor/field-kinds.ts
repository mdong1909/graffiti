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

/** What the signer writes or picks. */
export const FILLED_BY_SIGNER: ReadonlyArray<FieldKind<FieldType>> = [
  { type: FieldType.SIGNATURE, name: "Signature", icon: SignatureIcon },
  { type: FieldType.INITIALS, name: "Initials", icon: AddressBookIcon },
  { type: FieldType.TEXT, name: "Text", icon: TextAlignLeftIcon },
  { type: FieldType.CHECKBOX, name: "Checkbox", icon: CheckSquareIcon },
];

/** What comes from their record, or the moment they sign. */
export const FILLED_FOR_SIGNER: ReadonlyArray<FieldKind<FieldType>> = [
  { type: FieldType.NAME, name: "Name", icon: UserIcon },
  { type: FieldType.EMAIL, name: "Email", icon: EnvelopeIcon },
  { type: FieldType.DATE, name: "Date signed", icon: CalendarIcon },
];

export const FIELD_KINDS = [...FILLED_BY_SIGNER, ...FILLED_FOR_SIGNER];
