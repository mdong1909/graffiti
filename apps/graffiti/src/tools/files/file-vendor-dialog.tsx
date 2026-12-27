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
  file: Pick<FileRow, "id" | "name" | "vendor" | "broker">;
  onChanged: () => Promise<void>;
  onClose: () => void;
};

/** Says which vendor a file is from or about. */
export const FileVendorDialog = ({ file, onChanged, onClose }: FileVendorDialogProps) => {
  const fate = useFateClient();
  const [vendor, setVendor] = useState(file.vendor ?? "");

  const [broker, setBroker] = useState(file.broker ?? "");
  const save = usePendingAction(async () => {
    try {
      await unwrapMutation(
        fate.mutations.file.update({
          input: {
            id: file.id,
            ...(vendor.trim() !== (file.vendor ?? "") && { vendor: vendor.trim() || null }),
            ...(broker.trim() !== (file.broker ?? "") && { broker: broker.trim() || null }),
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
          <LoadingButton type="submit" loading={save.pending} loadingLabel="Saving…">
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
          <VendorChoice
            value={vendor}
            onChange={setVendor}
            broker={broker}
            onBrokerChange={setBroker}
          />
        </Suspense>
      </FormSection>
    </Dialog>
  );
};

type VendorChoiceProps = {
  broker: string;
  onBrokerChange: (value: string) => void;
  value: string;
  onChange: (vendor: string) => void;
};

const VendorChoice = ({ value, onChange, broker, onBrokerChange }: VendorChoiceProps) => {
  const { files } = usePageRequest(vendorNamesRequest(), { mode: "stale-while-revalidate" });
  const page = useView(VendorNamesPageView, files);

  return (
    <>
      <VendorField
        label="Who it’s from or about"
        description="Pick one or type a new one. Leave it empty if there’s none."
        data-autofocus
        comboboxProps={{ withinPortal: true }}
        vendors={page?.vendorNames ?? []}
        value={value}
        onChange={onChange}
      />
      <VendorField
        label="Insurance broker"
        description="Optional. Keep the insurer as the primary vendor."
        vendors={page?.vendorNames ?? []}
        comboboxProps={{ withinPortal: true }}
        value={broker}
        onChange={onBrokerChange}
      />
    </>
  );
};
