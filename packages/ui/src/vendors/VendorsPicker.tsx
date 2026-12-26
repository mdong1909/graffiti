import { usePendingAction } from "@graffiti/client/loading/usePendingAction.ts";
import type { PendingActionOutcome } from "@graffiti/client/loading/usePendingAction.ts";
import { ActionIcon, Anchor, Button, Group, Popover, Stack, Text } from "@mantine/core";
import { StorefrontIcon, XIcon } from "@phosphor-icons/react";
import { useState } from "react";

import { AppLink } from "../AppLink.tsx";
import { LoadingButton } from "../LoadingButton.tsx";
import { VendorField } from "./VendorField.tsx";

type PickedVendor = {
  id: string;
  name: string;
};

type VendorsPickerProps = {
  picked: ReadonlyArray<PickedVendor>;
  /** The names there are to pick from. */
  vendors: ReadonlyArray<string>;
  /** Where a vendor opens. */
  getHref: (vendorId: string) => string;
  /** Takes a name there is or a new one, and resolves to why it didn't work, or nothing when it did. */
  onAdd: (name: string) => Promise<PendingActionOutcome>;
  onRemove: (vendorId: string) => void;
};

/** The vendors something involves, and a list to change that. */
export const VendorsPicker = ({
  picked,
  vendors,
  getHref,
  onAdd,
  onRemove,
}: VendorsPickerProps) => {
  const [name, setName] = useState("");
  const isPicked = (vendor: string) => picked.some((each) => each.name === vendor);

  const add = usePendingAction(async () => {
    const problem = await onAdd(name.trim());

    if (!problem) {
      setName("");
    }

    return problem;
  });

  return (
    <Group gap={6}>
      {picked.map((vendor) => (
        <Anchor key={vendor.id} component={AppLink} href={getHref(vendor.id)} size="sm">
          {vendor.name}
        </Anchor>
      ))}
      <Popover position="bottom-start" shadow="md" trapFocus width={280}>
        <Popover.Target>
          <Button
            variant="subtle"
            color="gray"
            size="compact-sm"
            ml={picked.length === 0 ? -8 : undefined}
            leftSection={<StorefrontIcon size={16} />}
            aria-label={picked.length > 0 ? "Edit vendors" : undefined}
          >
            {picked.length > 0 ? "Edit" : "Add vendor"}
          </Button>
        </Popover.Target>
        <Popover.Dropdown>
          <Stack gap="xs">
            {picked.map((vendor) => (
              <Group key={vendor.id} justify="space-between" wrap="nowrap">
                <Text size="sm" truncate>
                  {vendor.name}
                </Text>
                <ActionIcon
                  variant="subtle"
                  color="gray"
                  aria-label={`Remove ${vendor.name}`}
                  onClick={() => onRemove(vendor.id)}
                >
                  <XIcon size={16} />
                </ActionIcon>
              </Group>
            ))}
            <form
              onSubmit={(event) => {
                event.preventDefault();
                add.run();
              }}
            >
              <Group gap="xs" wrap="nowrap" align="flex-start">
                <VendorField
                  aria-label="Vendor"
                  placeholder="Pick one or type a new one"
                  data-autofocus
                  flex={1}
                  vendors={vendors.filter((vendor) => !isPicked(vendor))}
                  value={name}
                  onChange={setName}
                  error={add.error}
                />
                <LoadingButton
                  type="submit"
                  loading={add.pending}
                  loadingLabel="Adding…"
                  disabled={name.trim() === ""}
                >
                  Add
                </LoadingButton>
              </Group>
            </form>
          </Stack>
        </Popover.Dropdown>
      </Popover>
    </Group>
  );
};
