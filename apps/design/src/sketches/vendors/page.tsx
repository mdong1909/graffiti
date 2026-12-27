import { RowList } from "@graffiti/ui/RowList";
import { Section } from "@graffiti/ui/Section";
import { VendorContactRow } from "@graffiti/ui/vendors/VendorContactRow";
import { VendorHistory, VendorHistoryRow } from "@graffiti/ui/vendors/VendorHistory";

import type { SketchInfo } from "../sketch";
import { findVendor, LIFTS_ID } from "./parts/estate-vendors";
import { SketchedVendor } from "./parts/sketched-vendor";

export const sketch: SketchInfo = {
  title: "In the app",
  summary:
    "Contacts, contracts and open issues in lists of their own, then everything again in one dated history that a filter narrows.",
  tradeOff: "Contracts and open issues are listed twice, and the history starts far down.",
  status: "mirror",
  alternativesFor: "A vendor’s page",
  order: 10,
};

export const Sketch = () => (
  <SketchedVendor vendor={VENDOR}>
    <Section title="Contacts">
      <RowList bordered>
        {VENDOR.contacts.map((contact) => (
          <VendorContactRow key={contact.id} contact={contact} />
        ))}
      </RowList>
    </Section>
    <Section title="Contracts">
      <RowList bordered>
        {CONTRACTS.map((entry) => (
          <VendorHistoryRow key={entry.id} entry={entry} />
        ))}
      </RowList>
    </Section>
    <Section title="Open issues">
      <RowList bordered>
        {OPEN_ISSUES.map((entry) => (
          <VendorHistoryRow key={entry.id} entry={entry} />
        ))}
      </RowList>
    </Section>
    <VendorHistory history={VENDOR.history} />
  </SketchedVendor>
);

const VENDOR = findVendor(LIFTS_ID);
const CONTRACTS = VENDOR.history.filter(({ kind }) => kind === "contract");
const OPEN_ISSUES = VENDOR.history.filter(({ kind, isOpen }) => kind === "issue" && isOpen);
