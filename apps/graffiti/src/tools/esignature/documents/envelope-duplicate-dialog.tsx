import { EnvelopeType } from "@graffiti/shared/records/enums.ts";
import { formatDocumentsPath, formatTemplatesPath } from "@graffiti/shared/utils/teams.ts";
import { Button } from "@graffiti/ui/primitives/button";
import { Checkbox } from "@graffiti/ui/primitives/checkbox";
import { ControlNote } from "@graffiti/ui/primitives/control-note";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@graffiti/ui/primitives/dialog";
import { Label } from "@graffiti/ui/primitives/label";
import { useRouter } from "@void/react";
import { useState } from "react";
import { useFateClient } from "react-fate";
import { Controller, useForm, useWatch } from "react-hook-form";

import { unwrapMutation } from "~/client/fate/unwrap-mutation";
import { useCurrentTeam } from "~/client/team/team-provider";
import { toHref } from "~/client/url/href";

import { usePendingAction } from "./use-pending-action";
import { EnvelopeIdView } from "./views";

import classes from "../../../client/ui/dialogs.module.css";

type EnvelopeDuplicateDialogProps = {
  envelopeId: string;
  envelopeType: EnvelopeType;
  trigger?: React.ReactNode;
};

export const EnvelopeDuplicateDialog = ({
  envelopeId,
  envelopeType,
  trigger,
}: EnvelopeDuplicateDialogProps) => {
  const router = useRouter();

  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fate = useFateClient();
  const team = useCurrentTeam();

  const isDocument = envelopeType === EnvelopeType.DOCUMENT;

  const form = useForm({
    defaultValues: {
      includeRecipients: true,
      includeFields: true,
      includeContents: true,
    },
  });

  const includeRecipients = useWatch({
    control: form.control,
    name: "includeRecipients",
  });

  const [onDuplicate, isDuplicating] = usePendingAction(async () => {
    const { includeRecipients, includeFields, includeContents } = form.getValues();

    setError(null);

    try {
      const duplicate = await unwrapMutation(
        fate.mutations.envelope.duplicate({
          input: {
            teamId: team.id,
            envelopeId,
            includeRecipients,
            includeFields: includeRecipients && includeFields,
            includeContents,
          },
          view: EnvelopeIdView,
        }),
      );

      const path = isDocument ? formatDocumentsPath(team.url) : formatTemplatesPath(team.url);

      await router.visit(toHref(`${path}/${duplicate.envelopeId}/edit`));
      setOpen(false);
    } catch {
      setError(
        isDocument
          ? "This document could not be duplicated at this time. Please try again."
          : "This template could not be duplicated at this time. Please try again.",
      );
    }
  });

  return (
    <Dialog
      open={open}
      onOpenChange={(value) => {
        if (isDuplicating) {
          return;
        }

        setOpen(value);

        if (!value) {
          form.reset();
          setError(null);
        }
      }}
    >
      {trigger && <DialogTrigger asChild>{trigger}</DialogTrigger>}

      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            {isDocument ? <>Duplicate Document</> : <>Duplicate Template</>}
          </DialogTitle>
          <DialogDescription>
            {isDocument ? (
              <>This document will be duplicated.</>
            ) : (
              <>This template will be duplicated.</>
            )}
          </DialogDescription>
        </DialogHeader>

        <div className={classes.stack}>
          <Controller
            control={form.control}
            name="includeRecipients"
            render={({ field }) => (
              <div className={classes.inline}>
                <Checkbox
                  id="envelopeDuplicateIncludeRecipients"
                  checked={field.value}
                  onCheckedChange={(checked) => {
                    field.onChange(checked === true);

                    if (!checked) {
                      form.setValue("includeFields", false);
                    }
                  }}
                />
                <Label htmlFor="envelopeDuplicateIncludeRecipients">Include Recipients</Label>
              </div>
            )}
          />

          <Controller
            control={form.control}
            name="includeFields"
            render={({ field }) => (
              <div className={classes.inline}>
                <Checkbox
                  id="envelopeDuplicateIncludeFields"
                  checked={field.value}
                  disabled={!includeRecipients}
                  onCheckedChange={(checked) => field.onChange(checked === true)}
                />
                <Label
                  htmlFor="envelopeDuplicateIncludeFields"
                  className={includeRecipients ? undefined : classes.faded}
                >
                  Include Fields
                </Label>
              </div>
            )}
          />

          <Controller
            control={form.control}
            name="includeContents"
            render={({ field }) => (
              <div className={classes.inline}>
                <Checkbox
                  id="envelopeDuplicateIncludeContents"
                  checked={field.value}
                  onCheckedChange={(checked) => field.onChange(checked === true)}
                />
                <Label htmlFor="envelopeDuplicateIncludeContents">Include Contents</Label>
              </div>
            )}
          />
        </div>

        <DialogFooter>
          {error && (
            <div className={classes.grow}>
              <ControlNote>{error}</ControlNote>
            </div>
          )}

          <DialogClose asChild>
            <Button type="button" variant="secondary" disabled={isDuplicating}>
              Cancel
            </Button>
          </DialogClose>

          <Button type="button" loading={isDuplicating} onClick={onDuplicate}>
            Duplicate
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
