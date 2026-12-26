import { Autocomplete } from "@mantine/core";
import type { AutocompleteProps } from "@mantine/core";

type VendorFieldProps = Omit<AutocompleteProps, "data" | "maxLength"> & {
  /** The names there are to pick from. */
  vendors: ReadonlyArray<string>;
};

/** Picks a vendor by name, or takes a new one that's made when it's saved. */
export const VendorField = ({ vendors, ...props }: VendorFieldProps) => (
  <Autocomplete
    maxLength={255}
    comboboxProps={{ withinPortal: false }}
    limit={50}
    data={[...vendors]}
    {...props}
  />
);
