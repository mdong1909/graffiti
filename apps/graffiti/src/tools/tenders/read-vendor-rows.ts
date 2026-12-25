import { MAX_VENDORS, ZVendorSchema } from "./schema";
import type { VendorInput } from "./schema";

type VendorRows = { vendors: Array<VendorInput> } | { problem: string };

/**
 * The vendors in a CSV file's rows. The email may be in any column, and the company is the column its heading names, or
 * the first other one with something in it. Gives a problem when any row is wrong, so that nobody is left out unnoticed.
 */
export const readVendorRows = (rows: ReadonlyArray<ReadonlyArray<string>>): VendorRows => {
  const filled = rows.flatMap((row, index) => {
    const cells = row.map((cell) => cell.trim());

    return cells.some((cell) => cell !== "") ? [{ line: index + 1, cells }] : [];
  });
  // Only a row that names the email column, so that a first vendor with no email isn't taken for headings, even one
  // called "Mail Services".
  const hasHeadings =
    filled.length > 0 &&
    !filled[0].cells.some(isEmailLike) &&
    filled[0].cells.some((cell) => EMAIL_HEADING.test(cell));
  const nameColumn = hasHeadings
    ? filled[0].cells.findIndex(
        (cell) => /company|vendor|name/i.test(cell) && !EMAIL_HEADING.test(cell),
      )
    : -1;

  const vendors = new Map<string, VendorInput>();
  const wrongLines: Array<number> = [];

  for (const { line, cells } of hasHeadings ? filled.slice(1) : filled) {
    const email = cells.find(isEmailLike);
    const vendor = ZVendorSchema.safeParse({
      name:
        nameColumn === -1 ? cells.find((cell) => cell !== "" && cell !== email) : cells[nameColumn],
      email,
    });

    if (!vendor.success) {
      wrongLines.push(line);
    } else if (!vendors.has(vendor.data.email)) {
      vendors.set(vendor.data.email, vendor.data);
    }
  }

  if (wrongLines.length > 0) {
    return {
      problem: `Nothing was added. Each row needs a company and an email: check ${formatLines(wrongLines)}.`,
    };
  }

  if (vendors.size === 0) {
    return {
      problem: "There are no vendors in that file. Each row needs a company and an email.",
    };
  }

  return { vendors: [...vendors.values()] };
};

/** What was typed, then the vendors from a file who aren't there yet. */
export const addVendors = <Entry extends VendorInput>(
  entries: ReadonlyArray<Entry>,
  added: ReadonlyArray<Entry>,
): { entries: Array<Entry> } | { problem: string } => {
  const typed = entries.filter(({ name, email }) => name.trim() !== "" || email.trim() !== "");
  const emails = new Set(typed.map(({ email }) => email.trim().toLowerCase()));
  const all = [...typed, ...added.filter(({ email }) => !emails.has(email))];

  return all.length > MAX_VENDORS
    ? {
        problem: `Nothing was added. That makes ${all.length} vendors, and up to ${MAX_VENDORS} can be invited at a time.`,
      }
    : { entries: all };
};

const EMAIL_HEADING = /^((company|vendor|contact|work|business)[ _-])?e-?mail([ _-]address)?$/i;

const isEmailLike = (cell: string) => cell.includes("@");

const formatLines = (lines: ReadonlyArray<number>) => {
  const shown = lines.slice(0, 5).join(", ");

  return `${lines.length === 1 ? "row" : "rows"} ${shown}${lines.length > 5 ? " and more" : ""}`;
};
