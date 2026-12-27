import "@mantine/core/styles/RollingNumber.layer.css";
import "@mantine/core/styles/Stat.layer.css";
import type { VendorHistoryKind } from "@graffiti/shared/vendors/vendor.ts";
import { RowList } from "@graffiti/ui/RowList";
import { Section } from "@graffiti/ui/Section";
import { VendorContactRow } from "@graffiti/ui/vendors/VendorContactRow";
import { VendorHistoryRow } from "@graffiti/ui/vendors/VendorHistory";
import { Card, SimpleGrid, Stat, Text } from "@mantine/core";
import { useState } from "react";

import type { SketchInfo } from "../sketch";
import { findVendor, LIFTS_ID } from "./parts/estate-vendors";
import { SketchedVendor } from "./parts/sketched-vendor";

import classes from "./page-record.module.css";

export const sketch: SketchInfo = {
  title: "Its record first",
  summary:
    "Opens on the sum of it: how many contracts, bids, issues and documents, and how those stand. Pressing one shows only those in the list under it.",
  tradeOff:
    "What’s open now is a number until you press it, and contacts move to the end of the page.",
  adds: ["Cards that count a list’s kinds and filter it"],
  status: "proposed",
  alternativesFor: "A vendor’s page",
  order: 30,
};

export const Sketch = () => {
  const [picked, setPicked] = useState<VendorHistoryKind | null>(null);
  const shown = VENDOR.history.filter(({ kind }) => picked === null || kind === picked);
  const card = CARDS.find(({ kind }) => kind === picked);

  return (
    <SketchedVendor vendor={VENDOR}>
      <Section title="Record">
        <SimpleGrid cols={{ base: 2, sm: 4 }} spacing="sm">
          {CARDS.map(({ kind, label, value, note }) => (
            <Card
              key={kind}
              component="button"
              type="button"
              padding="sm"
              withBorder
              className={classes.card}
              aria-pressed={picked === kind}
              data-picked={picked === kind || undefined}
              onClick={() => setPicked(picked === kind ? null : kind)}
            >
              <Stat size="sm">
                <Stat.Value>{value}</Stat.Value>
                <Stat.Label>{label}</Stat.Label>
              </Stat>
              <Text size="xs" c="dimmed">
                {note}
              </Text>
            </Card>
          ))}
        </SimpleGrid>
      </Section>
      <Section id="history" title={card ? card.label : "Everything"}>
        <RowList bordered>
          {shown.map((entry) => (
            <VendorHistoryRow key={entry.id} entry={entry} />
          ))}
        </RowList>
      </Section>
      <Section title="Contacts">
        <RowList bordered>
          {VENDOR.contacts.map((contact) => (
            <VendorContactRow key={contact.id} contact={contact} />
          ))}
        </RowList>
      </Section>
    </SketchedVendor>
  );
};

const VENDOR = findVendor(LIFTS_ID);

const listKind = (kind: VendorHistoryKind) => VENDOR.history.filter((entry) => entry.kind === kind);

const countOpen = (kind: VendorHistoryKind) => listKind(kind).filter(({ isOpen }) => isOpen).length;

const countBids = () => listKind("tender").filter(({ status }) => status?.label === "Bid").length;

const CARDS = [
  {
    kind: "contract",
    label: "Contracts",
    value: listKind("contract").length,
    note: `${countOpen("contract")} waiting for signatures`,
  },
  {
    kind: "tender",
    label: "Tenders",
    value: listKind("tender").length,
    note: `Bid for ${countBids()}`,
  },
  {
    kind: "issue",
    label: "Issues",
    value: listKind("issue").length,
    note: `${countOpen("issue")} open`,
  },
  {
    kind: "document",
    label: "Documents",
    value: listKind("document").length,
    note: `Since ${VENDOR.history.at(-1)?.day.slice(0, 4)}`,
  },
] as const;
