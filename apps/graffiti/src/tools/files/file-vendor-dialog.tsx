import { usePendingAction } from "@graffiti/client/loading/usePendingAction.ts";
import { AppError } from "@graffiti/shared/errors/app-error.ts";
import { Dialog } from "@graffiti/ui/Dialog";
import { FormSection } from "@graffiti/ui/FormSection";
import { SkeletonLines } from "@graffiti/ui/loading/Skeletons";
import { LoadingButton } from "@graffiti/ui/LoadingButton";
import { VendorField } from "@graffiti/ui/vendors/VendorField";
import { Button } from "@mantine/core";
import { StorefrontIcon } from "@phosphor-icons/react";
import { Suspense, useState } from "react";
import { useFateClient, useView } from "react-fate";
import { usePageRequest } from "void-fate/react";

import { unwrapMutation } from "../../client/fate/unwrap-mutation";
import type { FileRow } from "./views";
import { FileView, VendorNamesPageView, vendorNamesRequest } from "./views";

type FileVendorDialogProps = {
  file: Pick<FileRow, "id" | "name">;
  onChanged: () => Promise<void>;
  onClose: () => void;
};

/** Says who a file is from, when nobody knows it yet. */
export const FileVendorDialog = ({ file, onChanged, onClose }: FileVendorDialogProps) => {
  const fate = useFateClient();
  const [vendor, setVendor] = useState("");

  const save = usePendingAction(async () => {
    try {
      await unwrapMutation(
        fate.mutations.file.update({
          input: {
            id: file.id,
            vendor: vendor.trim(),
          },
          view: FileView,
        }),
      );
    } catch (error) {
      return AppError.parseError(error).userMessage ?? "Couldn’t save it. Try again.";
    }

    await onChanged();
    onClose();
  });

  return (
    <Dialog
      opened
      onClose={onClose}
      icon={StorefrontIcon}
      title="Vendor"
      description={file.name}
      error={save.error}
      footer={
        <>
          <Button variant="default" onClick={onClose}>
            Cancel
          </Button>
          <LoadingButton
            type="submit"
            loading={save.pending}
            loadingLabel="Saving…"
            disabled={vendor.trim() === ""}
          >
            Save
          </LoadingButton>
        </>
      }
      onSubmit={(event) => {
        event.preventDefault();
        save.run();
      }}
    >
      <FormSection>
        <Suspense fallback={<SkeletonLines lines={2} />}>
          <VendorChoice value={vendor} onChange={setVendor} />
        </Suspense>
      </FormSection>
    </Dialog>
  );
};

type VendorChoiceProps = {
  value: string;
  onChange: (vendor: string) => void;
};

const VendorChoice = ({ value, onChange }: VendorChoiceProps) => {
  const { files } = usePageRequest(vendorNamesRequest(), { mode: "stale-while-revalidate" });
  const page = useView(VendorNamesPageView, files);

  return (
    <VendorField
      label="Who it’s from or about"
      description="Pick one or type a new one."
      data-autofocus
      comboboxProps={{ withinPortal: true }}
      vendors={page?.vendorNames ?? []}
      value={value}
      onChange={onChange}
    />
  );
};
