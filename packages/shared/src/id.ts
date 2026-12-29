import { customAlphabet } from "nanoid";

export const alphaid = customAlphabet("0123456789abcdefghijklmnopqrstuvwxyz", 21);

export { nanoid } from "nanoid";

const FANCY_ID_ALPHABET = "abcdefhiklmnorstuvwxyz";

const fancyId = customAlphabet(FANCY_ID_ALPHABET, 16);

export const prefixedId = (prefix: string, length = 16) => {
  return `${prefix}_${fancyId(length)}`;
};

type DatabaseIdPrefix =
  | "envelope"
  | "envelope_item"
  | "field"
  | "email_domain"
  | "email_transport"
  | "estate_monthly_stat"
  | "estate_setting"
  | "member"
  | "member_invite"
  | "admin_tag"
  | "category"
  | "vendor"
  | "vendor_contact"
  | "file"
  | "file_version"
  | "tender"
  | "tender_invite"
  | "tender_bid"
  | "issue"
  | "issue_comment"
  | "issue_comment_text"
  | "issue_reference"
  | "project"
  | "estate_map"
  | "map_pin"
  | "equipment"
  | "equipment_item"
  | "equipment_unit"
  | "equipment_file"
  | "feed_post"
  | "feed_comment";

export const generateDatabaseId = (prefix: DatabaseIdPrefix) => prefixedId(prefix, 16);

const GENERATED_ID_SUFFIX = new RegExp(`^[${FANCY_ID_ALPHABET}]{16}$`);

/**
 * Whether `id` has the shape `generateDatabaseId(prefix)` gives, for an id a browser made.
 */
export const isGeneratedDatabaseId = (prefix: DatabaseIdPrefix, id: string) =>
  id.startsWith(`${prefix}_`) && GENERATED_ID_SUFFIX.test(id.slice(prefix.length + 1));
