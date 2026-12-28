import { Dialog } from "@graffiti/ui/Dialog";
import { VendorField } from "@graffiti/ui/vendors/VendorField";
import { Button } from "@mantine/core";
import { StorefrontIcon } from "@phosphor-icons/react";
import { useState } from "react";

type VendorDialogProps = {
  fileName: string;
  vendors: ReadonlyArray<string>;
  onSave: (vendor: string) => void;
  onClose: () => void;
};

/** Says who a file is from, when nobody knows it yet. */
export const VendorDialog = ({ fileName, vendors, onSave, onClose }: VendorDialogProps) => {
  const [vendor, setVendor] = useState("");

  return (
    <Dialog
      opened
      onClose={onClose}
      icon={StorefrontIcon}
      title="Vendor"
      description={fileName}
      footer={
        <>
          <Button variant="default" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit">Save</Button>
        </>
      }
      onSubmit={(event) => {
        event.preventDefault();
        onSave(vendor.trim());
        onClose();
      }}
    >
      <VendorField
        label="Who it’s from or about"
        description="Pick one or type a new one."
        data-autofocus
        comboboxProps={{ withinPortal: true }}
        vendors={vendors}
        value={vendor}
        onChange={setVendor}
      />
    </Dialog>
  );
};
