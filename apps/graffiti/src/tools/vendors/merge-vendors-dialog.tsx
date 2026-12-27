import { usePendingAction } from "@graffiti/client/loading/usePendingAction.ts";
import type { MergeVendorsInput } from "@graffiti/shared/vendors/inputs.ts";
import { haveDifferentUens } from "@graffiti/shared/vendors/vendor.ts";
import type { Vendor } from "@graffiti/shared/vendors/vendor.ts";
import { Dialog } from "@graffiti/ui/Dialog";
import { EmptyNote } from "@graffiti/ui/EmptyNote";
import { FormSection } from "@graffiti/ui/FormSection";
import { ListRow } from "@graffiti/ui/ListRow";
import { LoadingButton } from "@graffiti/ui/LoadingButton";
import { Notice } from "@graffiti/ui/Notice";
import { RowList } from "@graffiti/ui/RowList";
import { VendorHistoryRow } from "@graffiti/ui/vendors/VendorHistory";
import { Button, Radio, Select, Stack } from "@mantine/core";
import { ArrowsMergeIcon } from "@phosphor-icons/react";
import { useState } from "react";

type MergeVendorsDialogProps = {
  vendor: Vendor;
  vendors: ReadonlyArray<Vendor>;
  /** The one to merge it with, when it was suggested. */
  withId: string | null;
  onMerge: (input: MergeVendorsInput) => Promise<string | undefined>;
  onClose: () => void;
};

/** Makes two vendors one, once it has said which stays and what moves to it. */
export const MergeVendorsDialog = ({
  vendor,
  vendors,
  withId,
  onMerge,
  onClose,
}: MergeVendorsDialogProps) => {
  const [otherId, setOtherId] = useState(withId);
  const [keptId, setKeptId] = useState(vendor.id);
  const choices = vendors.filter(
    (other) => other.id !== vendor.id && !haveDifferentUens(vendor, other),
  );
  const other = choices.find(({ id }) => id === otherId);
  const [kept, merged] = other && keptId === other.id ? [other, vendor] : [vendor, other];

  const merge = usePendingAction(async () => {
    if (!merged) {
      return "Pick the vendor to merge.";
    }

    const problem = await onMerge({ id: kept.id, mergedId: merged.id });

    if (problem) {
      return problem;
    }

    onClose();
  });

  return (
    <Dialog
      opened
      onClose={onClose}
      icon={ArrowsMergeIcon}
      title="Merge vendors"
      size="md"
      error={merge.error}
      footer={
        <>
          <Button variant="default" onClick={onClose}>
            Cancel
          </Button>
          <LoadingButton
            type="submit"
            color="red"
            disabled={!merged}
            loading={merge.pending}
            loadingLabel="Merging…"
          >
            Merge
          </LoadingButton>
        </>
      }
      onSubmit={(event) => {
        event.preventDefault();
        merge.run();
      }}
    >
      <FormSection>
        <Stack gap="md">
          <Select
            label={`Merge ${vendor.name} with`}
            description="One with a different UEN is another company, so it isn’t listed"
            placeholder="Pick a vendor"
            searchable
            nothingFoundMessage="No vendor by that name"
            data={choices.map(({ id, name }) => ({ value: id, label: name }))}
            value={otherId}
            onChange={(id) => {
              setOtherId(id);
              setKeptId(vendor.id);
            }}
          />
          {other && (
            <Radio.Group label="Which name to keep" value={kept.id} onChange={setKeptId}>
              <Stack gap="xs" mt={6}>
                {[vendor, other].map(({ id, name }) => (
                  <Radio key={id} value={id} label={name} />
                ))}
              </Stack>
            </Radio.Group>
          )}
          {merged && (
            <Notice tone="warning">
              {`This can’t be undone. ${merged.name} goes, and typing its name finds ${kept.name} from then on.`}
            </Notice>
          )}
        </Stack>
      </FormSection>
      {merged && (
        <FormSection title={`What moves to ${kept.name}`} divider>
          <MovingRows vendor={merged} />
        </FormSection>
      )}
    </Dialog>
  );
};

const MovingRows = ({
  vendor: { contacts, history, categories, uen, canDelete },
}: {
  vendor: Vendor;
}) => {
  const details = [
    uen !== null && `UEN ${uen}`,
    ...categories.map(({ name }) => `The ${name} category`),
  ].filter((detail) => detail !== false);

  if (contacts.length + history.length + details.length === 0 && canDelete) {
    return <EmptyNote bordered>Only its name. Nothing links to it.</EmptyNote>;
  }

  return (
    <RowList bordered>
      {contacts.map(({ id, name, email, phone }) => (
        <ListRow key={id} title={name || email || phone} summary="Contact" />
      ))}
      {history.map((entry) => (
        <VendorHistoryRow key={`${entry.kind}:${entry.id}`} entry={entry} />
      ))}
      {details.map((detail) => (
        <ListRow key={detail} title={detail} />
      ))}
      {!canDelete && <ListRow title="Its files in the trash, if there are any" />}
    </RowList>
  );
};
