import { usePendingAction } from "@graffiti/client/loading/usePendingAction.ts";
import { AppError } from "@graffiti/shared/errors/app-error.ts";
import { createFormDraft } from "@graffiti/shared/formDraft.ts";
import { FormSection } from "@graffiti/ui/FormSection";
import { LoadingButton } from "@graffiti/ui/LoadingButton";
import { OverlayFooter } from "@graffiti/ui/OverlayFooter";
import { SidePanel, SidePanelForm } from "@graffiti/ui/SidePanel";
import { useTimeClock } from "@graffiti/ui/TimeProvider";
import { Button, Stack, Text, Textarea, TextInput } from "@mantine/core";
import { useState } from "react";
import { useFateClient } from "react-fate";

import { unwrapMutation } from "../../client/fate/unwrap-mutation";
import { findVendorProblem } from "./find-vendor-problem";
import { newVendorEntry, toVendors, VendorEntries } from "./vendor-entries";
import type { VendorEntry } from "./vendor-entries";
import { TenderView } from "./views";
import type { VendorChoice } from "./views";
import { formatZonedTime, readZonedTime } from "./zoned-time";

import classes from "./tenders.module.css";

type NewTenderPanelProps = {
  /** The vendors there are to pick from. */
  vendorChoices: ReadonlyArray<VendorChoice>;
  onClose: () => void;
  /** Settles once the new tender is in the list. */
  onCreated: (id: string) => Promise<void>;
};

/** The form for a new tender, in the panel the tender then opens in. */
export const NewTenderPanel = ({ vendorChoices, onClose, onCreated }: NewTenderPanelProps) => {
  const fate = useFateClient();
  const { timeZone } = useTimeClock();
  const [draft] = useState(() => NEW_TENDER_DRAFT.read());
  const [title, setTitle] = useState(draft?.title ?? "");
  const [description, setDescription] = useState(draft?.description ?? "");
  const [closesAt, setClosesAt] = useState(draft?.closesAt ?? "");
  const [vendors, setVendors] = useState(() => draft?.vendors ?? [newVendorEntry()]);

  const [review, setReview] = useState<Date | null>(null);

  const create = usePendingAction(async () => {
    if (title.trim() === "") {
      return "Give the tender a title.";
    }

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

    if (!review) {
      setReview(closes);
      return;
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

      NEW_TENDER_DRAFT.clear();
      await onCreated(`${id}`);
    } catch (error) {
      return AppError.parseError(error).userMessage ?? "Couldn’t open the tender. Try again.";
    }
  });

  const hasTyped =
    [title, description, closesAt].some((value) => value !== "") ||
    vendors.some(({ name, email }) => name !== "" || email !== "");

  const closeAndKeep = () => {
    if (hasTyped) {
      NEW_TENDER_DRAFT.keep({ title, description, closesAt, vendors });
    } else {
      NEW_TENDER_DRAFT.clear();
    }

    onClose();
  };

  const cancel = () => {
    NEW_TENDER_DRAFT.clear();
    onClose();
  };

  return (
    <SidePanel
      title={review ? "Review tender" : "New tender"}
      isModal
      isHeld={hasTyped}
      closesOnEscape={!create.pending}
      onClose={() => {
        if (!create.pending) {
          closeAndKeep();
        }
      }}
    >
      <SidePanelForm
        key={review ? "review" : "edit"}
        onSubmit={() => create.run()}
        isSaving={create.pending}
        footer={
          <OverlayFooter
            note={
              review
                ? "Opening emails each vendor a private link. The work and deadline can’t be changed afterwards."
                : "You’ll check the tender before anyone is emailed."
            }
            error={create.error}
          >
            <Button
              variant="default"
              disabled={create.pending}
              onClick={() => {
                if (review) {
                  create.clearError();
                  setReview(null);
                } else {
                  cancel();
                }
              }}
            >
              {review ? "Back to edit" : "Cancel"}
            </Button>
            <LoadingButton type="submit" loading={create.pending} loadingLabel="Opening…">
              {review ? "Open tender" : "Review tender"}
            </LoadingButton>
          </OverlayFooter>
        }
      >
        {review ? (
          <>
            <FormSection title="What vendors will see">
              <Stack gap="xs" className={classes.description}>
                <Text fw={600}>{title.trim()}</Text>
                <Text size="sm">Closes {formatZonedTime(review, timeZone)}</Text>
                <Text size="sm">{description.trim() || "No description provided"}</Text>
              </Stack>
            </FormSection>
            <FormSection title={`Invitations (${vendors.length})`}>
              <Stack gap="sm" className={classes.description}>
                {vendors.map(({ id, name, email }) => (
                  <div key={id}>
                    <Text size="sm" fw={500}>
                      {name.trim()}
                    </Text>
                    <Text size="sm" c="dimmed">
                      {email.trim()}
                    </Text>
                  </div>
                ))}
              </Stack>
            </FormSection>
          </>
        ) : (
          <>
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
                  placeholder="Describe the scope, schedule, pricing breakdown and what to include in one PDF."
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
              <VendorEntries entries={vendors} onChange={setVendors} choices={vendorChoices} />
            </FormSection>
          </>
        )}
      </SidePanelForm>
    </SidePanel>
  );
};

const NEW_TENDER_DRAFT = createFormDraft<{
  title: string;
  description: string;
  closesAt: string;
  vendors: ReadonlyArray<VendorEntry>;
}>();
