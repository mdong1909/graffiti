import { findSameVendors, sortVendors } from "@graffiti/shared/vendors/vendor.ts";
import type { Vendor, VendorOrder } from "@graffiti/shared/vendors/vendor.ts";
import { TilesPage } from "@graffiti/shell/layouts/TilesPage.tsx";
import { AccountAvatar } from "@graffiti/ui/AccountAvatar";
import { AppLink } from "@graffiti/ui/AppLink";
import { Badge } from "@graffiti/ui/Badge";
import { Anchor, Box, Group, SimpleGrid, Stack, Text } from "@mantine/core";
import { useState } from "react";

import type { SketchInfo } from "../sketch";
import { ESTATE_VENDORS, VENDOR_HREF } from "./parts/estate-vendors";
import { VENDOR_LOGOS } from "./parts/vendor-logos";
import { VendorsBar } from "./parts/vendors-bar";

import classes from "./list-plain.module.css";

export const sketch: SketchInfo = {
  title: "Like gravity’s teams",
  summary:
    "Every vendor as a logo and a name without a box, as gravity lists teams and a vendor’s page lists its people. Under the name is what it does, from its tags, and how much is open with it now. Sorting, adding and “Duplicate?” are as they were.",
  tradeOff:
    "Without boxes the columns are quieter and harder to tell apart at a glance, and a vendor with no tag and nothing open has only its name.",
  status: "proposed",
  alternativesFor: "The list",
  order: 20,
};

export const Sketch = () => {
  const [order, setOrder] = useState<VendorOrder>("name");

  return (
    <TilesPage>
      <Stack gap="lg">
        <VendorsBar order={order} onOrderChange={setOrder} />
        <SimpleGrid cols={{ base: 1, xs: 2, lg: 3 }} spacing="lg" verticalSpacing="lg">
          {sortVendors(ESTATE_VENDORS, order).map((vendor) => (
            <PlainVendor key={vendor.id} vendor={vendor} />
          ))}
        </SimpleGrid>
      </Stack>
    </TilesPage>
  );
};

const PlainVendor = ({ vendor }: { vendor: Vendor }) => {
  const line = describe(vendor);

  return (
    <Group gap="sm" wrap="nowrap" className={classes.row}>
      <AccountAvatar name={vendor.name} src={VENDOR_LOGOS[vendor.id]} size={36} />
      <Box miw={0} lh={1.3}>
        <Anchor
          component={AppLink}
          href={VENDOR_HREF}
          className={classes.name}
          c="var(--mantine-color-text)"
          size="sm"
          fw={500}
          underline="never"
        >
          {vendor.name}
        </Anchor>
        {line !== "" && (
          <Text size="xs" mt={3} c="dimmed" truncate title={line}>
            {line}
          </Text>
        )}
      </Box>
      {findSameVendors(vendor, ESTATE_VENDORS).length > 0 && (
        <Badge tone="warning" size="xs">
          Duplicate?
        </Badge>
      )}
    </Group>
  );
};

const describe = ({ categories, history }: Vendor) => {
  const openCount = history.filter(({ isOpen }) => isOpen).length;

  return [categories.map(({ name }) => name).join(", "), openCount > 0 ? `${openCount} open` : ""]
    .filter(Boolean)
    .join(" · ");
};
