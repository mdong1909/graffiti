import { usePendingAction } from "@graffiti/client/loading/usePendingAction.ts";
import { AppError } from "@graffiti/shared/errors/app-error.ts";
import { FormSection } from "@graffiti/ui/FormSection";
import { OverlayFooter } from "@graffiti/ui/OverlayFooter";
import { SidePanel } from "@graffiti/ui/SidePanel";
import { useTimeClock } from "@graffiti/ui/TimeProvider";
import { Button, Stack, Textarea, TextInput } from "@mantine/core";
import { useState } from "react";
import { useFateClient } from "react-fate";

import { unwrapMutation } from "../../client/fate/unwrap-mutation";
import { findVendorProblem, newVendorEntry, toVendors, VendorEntries } from "./vendor-entries";
import type { VendorEntry } from "./vendor-entries";
import { TenderView } from "./views";
import { readZonedTime } from "./zoned-time";

import classes from "./tenders.module.css";

type NewTenderPanelProps = {
  onClose: () => void;
  /** Settles once the new tender is in the list. */
  onCreated: (id: string) => Promise<void>;
};

/** The form for a new tender, in the panel the tender then opens in. */
export const NewTenderPanel = ({ onClose, onCreated }: NewTenderPanelProps) => {
  const fate = useFateClient();
  const { timeZone } = useTimeClock();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [closesAt, setClosesAt] = useState("");
  const [vendors, setVendors] = useState<ReadonlyArray<VendorEntry>>(() => [newVendorEntry()]);

  const create = usePendingAction(async () => {
    const closes = readZonedTime(closesAt, timeZone);

    if (!closes) {
      return "The clocks change then, so that time doesn’t exist. Pick another deadline.";
    }

    if (closes.getTime() <= Date.now()) {
      return "Pick a deadline that hasn’t passed.";
    }

    const problem = findVendorProblem(vendors);

    if (problem) {
      return problem;
    }

    try {
      const { id } = await unwrapMutation(
        fate.mutations.tender.create({
          input: {
            title,
            description,
            closesAt: closes.toISOString(),
            vendors: toVendors(vendors),
          },
          view: TenderView,
        }),
      );

      await onCreated(`${id}`);
    } catch (error) {
      return AppError.parseError(error).userMessage ?? "Couldn’t open the tender. Try again.";
    }
  });

  const hasTyped =
    [title, description, closesAt].some((value) => value !== "") ||
    vendors.some(({ name, email }) => name !== "" || email !== "");

  return (
    <SidePanel title="New tender" isModal isHeld={hasTyped} onClose={onClose}>
      <form
        className={classes.form}
        onSubmit={(event) => {
          event.preventDefault();
          create.run();
        }}
      >
        <div className={classes.fields}>
          <FormSection>
            <Stack gap="md">
              <TextInput
                label="Title"
                data-autofocus
                required
                maxLength={255}
                value={title}
                onChange={(event) => setTitle(event.currentTarget.value)}
              />
              <Textarea
                label="What the vendor will do"
                autosize
                minRows={4}
                maxLength={5000}
                value={description}
                onChange={(event) => setDescription(event.currentTarget.value)}
              />
              <TextInput
                type="datetime-local"
                label="Deadline"
                description={`In ${timeZone} time. Bids stay sealed until then, and can’t change after.`}
                required
                value={closesAt}
                onChange={(event) => setClosesAt(event.currentTarget.value)}
              />
            </Stack>
          </FormSection>
          <FormSection title="Vendors">
            <VendorEntries entries={vendors} onChange={setVendors} />
          </FormSection>
        </div>
        <OverlayFooter
          note="Every vendor is emailed a link once it’s open. It can’t be changed after that."
          error={create.error}
        >
          <Button variant="default" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" loading={create.pending}>
            Open tender
          </Button>
        </OverlayFooter>
      </form>
    </SidePanel>
  );
};
