import { FieldType } from "@graffiti/shared/records/enums.ts";

export const FRIENDLY_FIELD_TYPE: Record<FieldType, string> = {
  [FieldType.SIGNATURE]: "Signature",
  [FieldType.FREE_SIGNATURE]: "Free Signature",
  [FieldType.INITIALS]: "Initials",
  [FieldType.TEXT]: "Text",
  [FieldType.DATE]: "Date",
  [FieldType.EMAIL]: "Email",
  [FieldType.NAME]: "Name",
  [FieldType.NUMBER]: "Number",
  [FieldType.RADIO]: "Radio",
  [FieldType.CHECKBOX]: "Checkbox",
  [FieldType.DROPDOWN]: "Select",
};
