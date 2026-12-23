import { Dialog } from "@graffiti/ui/Dialog";
import { DateRangeInput } from "@graffiti/ui/forms/DateRangeInput";
import { FormSection } from "@graffiti/ui/FormSection";
import { Autocomplete, Button, Select, Stack, Textarea, TextInput } from "@mantine/core";
import { PencilSimpleIcon } from "@phosphor-icons/react";
import { useState } from "react";

import type { FiledContract } from "./filed-contracts";

type EditContractDialogProps = {
  title?: string;
  contract: FiledContract;
  areas: ReadonlyArray<string>;
  vendors: ReadonlyArray<string>;
  onSave: (changes: Partial<FiledContract>) => void;
  onClose: () => void;
};

export const EditContractDialog = ({
  title = "Edit contract",
  contract,
  areas,
  vendors,
  onSave,
  onClose,
}: EditContractDialogProps) => {
  const [name, setName] = useState(contract.name);
  const [description, setDescription] = useState(contract.description);
  const [vendor, setVendor] = useState(contract.vendor ?? "");
  const [area, setArea] = useState(contract.area);
  const [dates, setDates] = useState({ start: contract.startsOn, end: contract.endsOn });

  return (
    <Dialog
      opened
      onClose={onClose}
      icon={PencilSimpleIcon}
      title={title}
      note="Saving also confirms the dates"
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
        onSave({
          name,
          description,
          vendor: vendor.trim() || null,
          area,
          startsOn: dates.start,
          endsOn: dates.end,
          confirmedBy: "You",
          toCheck: null,
          suggestion: undefined,
        });
      }}
    >
      <FormSection>
        <Stack gap="md">
          <TextInput
            label="Name"
            value={name}
            onChange={(event) => setName(event.currentTarget.value)}
          />
          <Textarea
            label="Description"
            autosize
            minRows={2}
            value={description}
            onChange={(event) => setDescription(event.currentTarget.value)}
          />
          <Autocomplete label="Vendor" data={[...vendors]} value={vendor} onChange={setVendor} />
          <Select
            label="Area of work"
            allowDeselect={false}
            data={[...areas]}
            value={area}
            onChange={(next) => next !== null && setArea(next)}
          />
          <DateRangeInput
            label="First and last day"
            value={dates}
            onChange={setDates}
            terms={[
              { months: 12, label: "1 year" },
              { months: 24, label: "2 years" },
            ]}
          />
        </Stack>
      </FormSection>
    </Dialog>
  );
};
