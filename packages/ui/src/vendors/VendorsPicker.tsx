import { usePendingAction } from "@graffiti/client/loading/usePendingAction.ts";
import type { PendingActionOutcome } from "@graffiti/client/loading/usePendingAction.ts";
import { Button, Group, Popover, Stack } from "@mantine/core";
import { StorefrontIcon } from "@phosphor-icons/react";
import { useState } from "react";

import { LoadingButton } from "../LoadingButton.tsx";
import { VendorField } from "./VendorField.tsx";
import { VendorNames } from "./VendorNames.tsx";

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

/** The vendors something involves, to open or take off, and a way to add one. */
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
    <Stack gap={4} align="flex-start" fz="sm">
      <VendorNames vendors={picked} getHref={getHref} onRemove={onRemove} />
      <Popover position="bottom-start" shadow="md" trapFocus width={280}>
        <Popover.Target>
          <Button
            variant="subtle"
            color="gray"
            size="compact-sm"
            ml={-8}
            leftSection={<StorefrontIcon size={16} />}
          >
            Add vendor
          </Button>
        </Popover.Target>
        <Popover.Dropdown>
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
        </Popover.Dropdown>
      </Popover>
    </Stack>
  );
};
