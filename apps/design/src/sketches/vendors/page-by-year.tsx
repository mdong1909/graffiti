import type { VendorContact } from "@graffiti/shared/vendors/vendor.ts";
import { DayDivider } from "@graffiti/ui/DayDivider";
import { RowList } from "@graffiti/ui/RowList";
import { Section } from "@graffiti/ui/Section";
import { VendorHistoryRow } from "@graffiti/ui/vendors/VendorHistory";
import { Anchor, Stack, Text } from "@mantine/core";
import { Fragment } from "react";

import type { SketchInfo } from "../sketch";
import { findVendor, LIFTS_ID } from "./parts/estate-vendors";
import { SketchedVendor } from "./parts/sketched-vendor";
import { VENDOR_LOGOS } from "./parts/vendor-logos";

export const sketch: SketchInfo = {
  title: "Contacts beside, history by year",
  summary:
    "Who to call stays in view in the side column. Beside it, what’s open now, then what’s finished under the year it happened. Nothing is listed twice. Edit is the only button.",
  tradeOff:
    "To see only the contracts you read down the years, as there is no filter. Archiving, deleting and merging by hand move into Edit.",
  status: "approved",
  alternativesFor: "A vendor’s page",
  order: 20,
};

export const Sketch = () => (
  <SketchedVendor
    vendor={VENDOR}
    logo={VENDOR_LOGOS[VENDOR.id]}
    hasOnlyEdit
    moreFacts={[
      [
        {
          label: "Contacts",
          value: (
            <Stack gap="sm">
              {VENDOR.contacts.map((contact) => (
                <Reach key={contact.id} contact={contact} />
              ))}
            </Stack>
          ),
        },
      ],
    ]}
  >
    <Section title="Open now">
      <RowList bordered>
        {OPEN.map((entry) => (
          <VendorHistoryRow key={entry.id} entry={entry} />
        ))}
      </RowList>
    </Section>
    <Section title="History">
      <RowList bordered>
        {YEARS.map((year) => (
          <Fragment key={year}>
            <DayDivider>{year}</DayDivider>
            {PAST.filter(({ day }) => day.startsWith(year)).map((entry) => (
              <VendorHistoryRow key={entry.id} entry={entry} />
            ))}
          </Fragment>
        ))}
      </RowList>
    </Section>
  </SketchedVendor>
);

const Reach = ({ contact: { name, role, email, phone } }: { contact: VendorContact }) => (
  <div>
    <Text size="sm" fw={500}>
      {name}
    </Text>
    <Text size="xs" c="dimmed">
      {role}
    </Text>
    <Anchor href={`tel:${phone.replaceAll(" ", "")}`} size="sm" display="block">
      {phone}
    </Anchor>
    <Anchor href={`mailto:${email}`} size="sm" display="block">
      {email}
    </Anchor>
  </div>
);

const VENDOR = findVendor(LIFTS_ID);
const OPEN = VENDOR.history.filter(({ isOpen }) => isOpen);
const PAST = VENDOR.history.filter(({ isOpen }) => !isOpen);
const YEARS = [...new Set(PAST.map(({ day }) => day.slice(0, 4)))];
