import type { VendorContact } from "@graffiti/shared/vendors/vendor.ts";
import { useState } from "react";

import { findVendor, LIFTS_ID } from "./estate-vendors";

export const CONTACT_FIELDS = [
  { part: "name", label: "Name", type: "text" },
  { part: "role", label: "Role", type: "text" },
  { part: "email", label: "Email", type: "email" },
  { part: "phone", label: "Phone", type: "tel" },
] as const;

/** The vendor's contacts, and one that only has an email, to change until the page is reloaded. */
export const useContactEntries = () => {
  const [contacts, setContacts] = useState<ReadonlyArray<VendorContact>>([
    ...findVendor(LIFTS_ID).contacts,
    { ...makeContact(), id: "accounts", email: "accounts@updown.example" },
  ]);

  return {
    contacts,
    setContacts,
    add: (contact: VendorContact) => setContacts((current) => [...current, contact]),
    change: (id: string, changes: Partial<VendorContact>) =>
      setContacts((current) =>
        current.map((contact) => (contact.id === id ? { ...contact, ...changes } : contact)),
      ),
    remove: (id: string) =>
      setContacts((current) => current.filter((contact) => contact.id !== id)),
  };
};

export const makeContact = (): VendorContact => ({
  id: crypto.randomUUID(),
  name: "",
  role: "",
  email: "",
  phone: "",
});
