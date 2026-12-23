import { AppError } from "@graffiti/shared/errors/app-error.ts";
import { isHttpUrl, toSafeHref } from "@graffiti/shared/utils/is-http-url.ts";
import { ControlNote } from "@graffiti/ui/ControlNote";
import { Popover } from "@graffiti/ui/Popover";
import { zodResolver } from "@hookform/resolvers/zod";
import { Button, TextInput } from "@mantine/core";
import { PaperclipIcon, PlusIcon, XIcon } from "@phosphor-icons/react";
import { clsx } from "clsx";
import { useState } from "react";
import { useFateClient } from "react-fate";
import { Controller, useForm } from "react-hook-form";
import { z } from "zod";

import { unwrapMutation } from "~/client/fate/unwrap-mutation";
import { useCurrentTeam } from "~/client/team/team-provider";

import { usePendingAction } from "../documents/use-pending-action";
import { useEnvelopeAttachments } from "./use-envelope-attachments";

import classes from "./document-attachments-popover.module.css";

export type DocumentAttachmentsPopoverProps = {
  envelopeId: string;
  isEditable: boolean;
  buttonClassName?: string;
  buttonSize?: "xs" | "sm";
};

const ZAttachmentFormSchema = z.object({
  label: z.string().min(1, "Label is required"),
  url: z
    .string()
    .url("Must be a valid URL")
    .refine(isHttpUrl, "URL must use the http or https protocol"),
});

type TAttachmentFormSchema = z.infer<typeof ZAttachmentFormSchema>;

export const DocumentAttachmentsPopover = ({
  envelopeId,
  isEditable,
  buttonClassName,
  buttonSize,
}: DocumentAttachmentsPopoverProps) => {
  const [isOpen, setIsOpen] = useState(false);
  const [isAdding, setIsAdding] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fate = useFateClient();
  const team = useCurrentTeam();

  const [attachments, reloadAttachments] = useEnvelopeAttachments(envelopeId);

  const form = useForm<TAttachmentFormSchema>({
    resolver: zodResolver(ZAttachmentFormSchema),
    defaultValues: {
      label: "",
      url: "",
    },
  });

  const [onSubmit, isCreating] = usePendingAction(async (data: TAttachmentFormSchema) => {
    setError(null);

    try {
      await unwrapMutation(
        fate.mutations.envelopeAttachment.create({
          input: {
            teamId: team.id,
            envelopeId,
            data: {
              label: data.label,
              data: data.url,
            },
          },
          view: ATTACHMENT_SELECTION,
        }),
      );

      void reloadAttachments();

      form.reset();

      setIsAdding(false);
    } catch (error_) {
      setError(AppError.parseError(error_).message);
    }
  });

  const onDeleteAttachment = async (id: string) => {
    setError(null);

    try {
      await unwrapMutation(
        fate.mutations.envelopeAttachment.delete({
          input: {
            teamId: team.id,
            id,
          },
          delete: true,
        }),
      );

      void reloadAttachments();
    } catch (error_) {
      setError(AppError.parseError(error_).message);
    }
  };

  return (
    <Popover label="Attachments" position="bottom-end" opened={isOpen} onChange={setIsOpen}>
      <Popover.Target>
        <Button
          onClick={() => setIsOpen(!isOpen)}
          variant="default"
          className={clsx(classes.trigger, buttonClassName)}
          size={buttonSize}
        >
          <PaperclipIcon size={16} />

          <span>
            Attachments
            {attachments.length > 0 && (
              <span className={classes.count}>({attachments.length})</span>
            )}
          </span>
        </Button>
      </Popover.Target>

      <Popover.Dropdown className={classes.content}>
        <div className={classes.body}>
          <div>
            <h4 className={classes.title}>Attachments</h4>
            <p className={classes.description}>
              {isEditable
                ? "Add links to relevant documents or resources."
                : "Attachments cannot be changed once the document has been sent."}
            </p>
          </div>

          {attachments.length > 0 && (
            <div className={classes.list}>
              {attachments.map((attachment) => (
                <div
                  key={attachment.id}
                  data-testid="envelope-attachment-item"
                  className={classes.item}
                >
                  <div className={classes.itemText}>
                    <p className={classes.itemLabel}>{attachment.label}</p>
                    <a
                      href={toSafeHref(attachment.data)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={classes.itemLink}
                    >
                      {attachment.data}
                    </a>
                  </div>

                  {isEditable && (
                    <Button
                      variant="subtle"
                      color="gray"
                      size="xs"
                      onClick={() => void onDeleteAttachment(attachment.id)}
                      className={classes.remove}
                    >
                      <XIcon size={16} />
                    </Button>
                  )}
                </div>
              ))}
            </div>
          )}

          {isEditable && !isAdding && (
            <Button
              variant="default"
              size="xs"
              className={classes.add}
              onClick={() => setIsAdding(true)}
            >
              <PlusIcon size={16} className={classes.addIcon} />
              Add Attachment
            </Button>
          )}

          {isAdding && (
            <form onSubmit={form.handleSubmit(onSubmit)} className={classes.form}>
              <Controller
                control={form.control}
                name="label"
                render={({ field, fieldState }) => (
                  <TextInput error={fieldState.error?.message} placeholder="Label" {...field} />
                )}
              />

              <Controller
                control={form.control}
                name="url"
                render={({ field, fieldState }) => (
                  <TextInput
                    error={fieldState.error?.message}
                    type="url"
                    placeholder="URL"
                    {...field}
                  />
                )}
              />

              <div className={classes.actions}>
                <Button
                  type="button"
                  variant="default"
                  size="xs"
                  className={classes.action}
                  onClick={() => {
                    setIsAdding(false);
                    form.reset();
                  }}
                >
                  Cancel
                </Button>
                <Button type="submit" size="xs" className={classes.action} loading={isCreating}>
                  Add
                </Button>
              </div>
            </form>
          )}

          <ControlNote>{error}</ControlNote>
        </div>
      </Popover.Dropdown>
    </Popover>
  );
};

const ATTACHMENT_SELECTION = {
  id: true,
} as const;
