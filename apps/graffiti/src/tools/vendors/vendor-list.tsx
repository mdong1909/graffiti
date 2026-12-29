import { formatAvatarUrl } from "@graffiti/shared/utils/avatars.ts";
import {
  findSameVendors,
  sortVendors,
  summarizeVendor,
  VENDOR_ORDERS,
} from "@graffiti/shared/vendors/vendor.ts";
import type { Vendor } from "@graffiti/shared/vendors/vendor.ts";
import { TilesPage } from "@graffiti/shell/layouts/TilesPage.tsx";
import { EmptyNote } from "@graffiti/ui/EmptyNote";
import { Notice } from "@graffiti/ui/Notice";
import { PageActionButton } from "@graffiti/ui/PageActionButton";
import { SortMenu } from "@graffiti/ui/SortMenu";
import { VendorGrid } from "@graffiti/ui/vendors/VendorGrid";
import { Button, Group, Stack, VisuallyHidden } from "@mantine/core";
import { ArchiveIcon, ArrowLeftIcon, PlusIcon, StorefrontIcon } from "@phosphor-icons/react";
import { useState } from "react";

import { toHref } from "../../client/url/href";
import { useSortParam } from "../../client/url/use-sort-param";
import { formatVendorPath } from "./paths";
import { ADD_VENDOR } from "./shortcuts";

type VendorListProps = {
  /** From A to Z, archived ones too. */
  vendors: ReadonlyArray<Vendor>;
  /** The address names one that isn't there. */
  isMissing: boolean;
  /** Left out for someone who can't add one. */
  onAdd: (() => void) | undefined;
};

/** The vendors in the picked order, each with what it does and how much is open. The header’s search finds one by a word. */
export const VendorList = ({ vendors, isMissing, onAdd }: VendorListProps) => {
  const [showsArchived, setShowsArchived] = useState(false);
  const [order, setOrder] = useSortParam(VENDOR_ORDERS, "name");

  const archived = vendors.filter(({ archivedOn }) => archivedOn !== null);
  const isArchive = showsArchived && archived.length > 0;
  const listed = isArchive ? archived : vendors.filter(({ archivedOn }) => archivedOn === null);
  const shown = sortVendors(listed, order);

  return (
    <TilesPage>
      <VisuallyHidden component="h1">Vendors</VisuallyHidden>
      <Stack gap="lg">
        {isMissing && (
          <Notice tone="info">
            That vendor isn’t here any more. It may have been merged into another one.
          </Notice>
        )}
        <Group gap="xs">
          {shown.length > 0 && (
            <SortMenu value={order} options={VENDOR_ORDERS} onChange={setOrder} align="start" />
          )}
          <Group gap="xs" ml="auto">
            {archived.length > 0 && (
              <Button
                variant="subtle"
                color="gray"
                leftSection={isArchive ? <ArrowLeftIcon size={16} /> : <ArchiveIcon size={16} />}
                onClick={() => setShowsArchived(!isArchive)}
              >
                {isArchive ? "In the list" : "Archived"}
              </Button>
            )}
            {onAdd && (
              <PageActionButton
                shortcut={ADD_VENDOR}
                icon={PlusIcon}
                label="Add"
                name="Add vendor"
                onClick={onAdd}
              />
            )}
          </Group>
        </Group>

        {shown.length > 0 ? (
          <VendorGrid
            vendors={shown.map((vendor) => ({
              id: vendor.id,
              name: vendor.name,
              href: toHref(formatVendorPath(vendor.id)),
              logoUrl: formatAvatarUrl(vendor.logoImageId),
              summary: summarizeVendor(vendor),
              isDuplicate: findSameVendors(vendor, vendors).length > 0,
            }))}
          />
        ) : (
          <EmptyNote icon={StorefrontIcon} bordered>
            No vendors yet
          </EmptyNote>
        )}
      </Stack>
    </TilesPage>
  );
};
