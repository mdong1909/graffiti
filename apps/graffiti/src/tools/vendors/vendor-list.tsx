import { countHistory, findSameVendors, matchesVendor } from "@graffiti/shared/vendors/vendor.ts";
import type { Vendor } from "@graffiti/shared/vendors/vendor.ts";
import { TilesPage } from "@graffiti/shell/layouts/TilesPage.tsx";
import { AccountAvatar } from "@graffiti/ui/AccountAvatar";
import { Badge } from "@graffiti/ui/Badge";
import { EmptyNote } from "@graffiti/ui/EmptyNote";
import { FilterButtons } from "@graffiti/ui/FilterButtons";
import { Notice } from "@graffiti/ui/Notice";
import { PageActionButton } from "@graffiti/ui/PageActionButton";
import { Tile } from "@graffiti/ui/Tile";
import { Tiles } from "@graffiti/ui/Tiles";
import { Button, Group, Stack, TextInput, VisuallyHidden } from "@mantine/core";
import {
  ArchiveIcon,
  ArrowLeftIcon,
  MagnifyingGlassIcon,
  PlusIcon,
  StorefrontIcon,
  TagIcon,
} from "@phosphor-icons/react";
import { useState } from "react";

import { toHref } from "../../client/url/href";
import { usePickedParam } from "../../client/url/use-picked-param";
import { CATEGORY_PARAM, formatVendorPath } from "./paths";
import { ADD_VENDOR } from "./shortcuts";

type VendorListProps = {
  vendors: ReadonlyArray<Vendor>;
  categories: ReadonlyArray<{ id: string; name: string }>;
  /** The address names one that isn't there. */
  isMissing: boolean;
  /** Left out for someone who can't add one. */
  onAdd: (() => void) | undefined;
};

/** The vendors as tiles, to find by a word or by the kind of work they do. */
export const VendorList = ({ vendors, categories, isMissing, onAdd }: VendorListProps) => {
  const [typed, setTyped] = useState("");
  const [showsArchived, setShowsArchived] = useState(false);
  const [picked, setPicked] = usePickedParam(CATEGORY_PARAM);

  const archived = vendors.filter(({ archivedOn }) => archivedOn !== null);
  const isArchive = showsArchived && archived.length > 0;
  const listed = isArchive ? archived : vendors.filter(({ archivedOn }) => archivedOn === null);
  const words = typed.split(/\s+/).filter(Boolean);
  const shown = listed.filter(
    (vendor) =>
      matchesVendor(vendor, words) &&
      (picked.length === 0 || vendor.categories.some(({ id }) => picked.includes(id))),
  );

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
          <TextInput
            type="search"
            aria-label="Find a vendor"
            placeholder="Name, UEN or contact"
            leftSection={<MagnifyingGlassIcon size={16} />}
            flex={1}
            miw={160}
            value={typed}
            onChange={(event) => setTyped(event.currentTarget.value)}
          />
          {categories.length > 0 && (
            <FilterButtons
              filters={[
                {
                  label: "Category",
                  icon: TagIcon,
                  options: categories.map(({ id, name }) => ({
                    value: id,
                    label: name,
                    count: listed.filter((vendor) =>
                      vendor.categories.some((category) => category.id === id),
                    ).length,
                  })),
                  value: picked,
                  onChange: (ids) => void setPicked(ids),
                  isMultiple: true,
                },
              ]}
            />
          )}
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

        {shown.length > 0 ? (
          <Tiles columns={3} phoneColumns={1}>
            {shown.map((vendor) => (
              <Tile
                key={vendor.id}
                href={toHref(formatVendorPath(vendor.id))}
                mark={<AccountAvatar name={vendor.name} size={28} />}
                name={vendor.name}
                meta={describeVendor(vendor)}
                metaLines={2}
                badge={
                  findSameVendors(vendor, vendors).length > 0 && (
                    <Badge tone="warning" size="xs">
                      Listed twice?
                    </Badge>
                  )
                }
              />
            ))}
          </Tiles>
        ) : (
          <EmptyNote icon={listed.length > 0 ? MagnifyingGlassIcon : StorefrontIcon} bordered>
            {listed.length > 0 ? "Nothing matches" : "No vendors yet"}
          </EmptyNote>
        )}
      </Stack>
    </TilesPage>
  );
};

const describeVendor = (vendor: Vendor) =>
  countHistory(vendor)
    .map(({ label }) => label)
    .join(", ") || "Nothing yet";
