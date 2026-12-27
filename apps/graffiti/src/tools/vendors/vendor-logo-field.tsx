import { formatAvatarUrl } from "@graffiti/shared/utils/avatars.ts";
import type { Vendor } from "@graffiti/shared/vendors/vendor.ts";
import { AccountAvatar } from "@graffiti/ui/AccountAvatar";
import { ControlNote } from "@graffiti/ui/ControlNote";
import { FormSection } from "@graffiti/ui/FormSection";
import { Group } from "@mantine/core";

import { PictureButtons, usePictureUpload } from "../../client/ui/picture-upload";
import type { VendorActions } from "./use-vendor-actions";

type VendorLogoFieldProps = {
  vendor: Vendor;
  onSave: VendorActions["setLogo"];
};

/** A vendor's logo, saved as soon as it's picked rather than with the form around it. */
export const VendorLogoField = ({
  vendor: { id, name, logoImageId },
  onSave,
}: VendorLogoFieldProps) => {
  const upload = usePictureUpload({
    onSave: async (file) => await onSave(id, file),
    failure: "The logo wasn’t saved. Try again.",
  });

  return (
    <FormSection title="Logo">
      <Group gap="sm">
        <AccountAvatar name={name} src={formatAvatarUrl(logoImageId)} size={48} />
        <PictureButtons upload={upload} hasPicture={logoImageId !== null} />
      </Group>
      {upload.error && <ControlNote>{upload.error}</ControlNote>}
    </FormSection>
  );
};
