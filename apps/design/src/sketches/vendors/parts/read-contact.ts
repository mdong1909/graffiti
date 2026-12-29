import type { VendorContact } from "@graffiti/shared/vendors/vendor.ts";

/** What a line someone typed or pasted says about a contact: "Alex Example, Technician, alex@example.com, 5550 0123". */
export const readContact = (text: string): Omit<VendorContact, "id"> => {
  const email = /[^\s,;<>]+@[^\s,;<>]+\.[^\s,;<>]+/.exec(text)?.[0] ?? "";
  const withoutEmail = text.replace(email, " ");
  const phone = /\+?\d[\d\s()-]{5,}\d/.exec(withoutEmail)?.[0] ?? "";
  const [name = "", role = ""] = withoutEmail
    .replace(phone, " ")
    .split(/[,;<>\n\t]+/)
    .map((part) => part.trim())
    .filter(Boolean);

  return { name, role, email: email.toLowerCase(), phone: phone.trim() };
};
