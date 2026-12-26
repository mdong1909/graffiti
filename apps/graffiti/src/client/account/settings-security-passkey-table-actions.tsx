import { ZNameSchema } from "@graffiti/shared/types/name.ts";
import { Dialog } from "@graffiti/ui/Dialog";
import { FormSection } from "@graffiti/ui/FormSection";
import { LoadingButton } from "@graffiti/ui/LoadingButton";
import { zodResolver } from "@hookform/resolvers/zod";
import { Button, Fieldset, Group, Stack, Text, TextInput } from "@mantine/core";
import { FingerprintIcon } from "@phosphor-icons/react";
import { useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { z } from "zod";

import { DialogTrigger } from "~/client/ui/dialog-trigger";

import { authClient } from "../auth/auth-client";

export type SettingsSecurityPasskeyTableActionsProps = {
  className?: string;
  passkeyId: string;
  passkeyName: string;
  onChange: () => Promise<void>;
};

const ZUpdatePasskeySchema = z.object({
  name: ZNameSchema,
});

type TUpdatePasskeySchema = z.infer<typeof ZUpdatePasskeySchema>;

export const SettingsSecurityPasskeyTableActions = ({
  className,
  passkeyId,
  passkeyName,
  onChange,
}: SettingsSecurityPasskeyTableActionsProps) => {
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const [isUpdateDialogOpen, setIsUpdateDialogOpen] = useState(false);

  const form = useForm<TUpdatePasskeySchema>({
    resolver: zodResolver(ZUpdatePasskeySchema),
    defaultValues: {
      name: passkeyName,
    },
  });

  const [isUpdatingPasskey, setIsUpdatingPasskey] = useState(false);
  const [isDeletingPasskey, setIsDeletingPasskey] = useState(false);

  const [updateError, setUpdateError] = useState<string | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const updatePasskey = async ({ name }: TUpdatePasskeySchema) => {
    setIsUpdatingPasskey(true);
    setUpdateError(null);

    const { error } = await authClient.passkey.updatePasskey({
      id: passkeyId,
      name,
    });

    setIsUpdatingPasskey(false);

    if (error) {
      setUpdateError("We are unable to update this passkey at the moment. Please try again later.");

      return;
    }

    await onChange();

    setIsUpdateDialogOpen(false);
  };

  const deletePasskey = async () => {
    setIsDeletingPasskey(true);
    setDeleteError(null);

    const { error } = await authClient.passkey.deletePasskey({
      id: passkeyId,
    });

    setIsDeletingPasskey(false);

    if (error) {
      setDeleteError("We are unable to remove this passkey at the moment. Please try again later.");

      return;
    }

    await onChange();

    setIsDeleteDialogOpen(false);
  };

  const onDeleteOpenChange = (value: boolean) => {
    if (isDeletingPasskey) {
      return;
    }

    setDeleteError(null);
    setIsDeleteDialogOpen(value);
  };

  const onUpdateOpenChange = (value: boolean) => {
    if (isUpdatingPasskey) {
      return;
    }

    setUpdateError(null);
    setIsUpdateDialogOpen(value);
  };

  return (
    <Group justify="flex-end" gap="xs" wrap="nowrap" className={className}>
      <DialogTrigger onOpen={() => onUpdateOpenChange(true)}>
        <Button variant="default" size="xs">
          Edit
        </Button>
      </DialogTrigger>
      <Dialog
        opened={isUpdateDialogOpen}
        error={updateError}
        onClose={() => onUpdateOpenChange(false)}
        icon={FingerprintIcon}
        title="Update passkey"
        description={
          <>
            You are currently updating the <strong>{passkeyName}</strong> passkey.
          </>
        }
        onSubmit={form.handleSubmit(updatePasskey)}
        footer={
          <>
            <Button onClick={() => onUpdateOpenChange(false)} type="button" variant="default">
              Cancel
            </Button>

            <LoadingButton type="submit" loading={isUpdatingPasskey} loadingLabel="Updating…">
              Update
            </LoadingButton>
          </>
        }
      >
        <FormSection>
          <Fieldset variant="unstyled" disabled={isUpdatingPasskey}>
            <Stack gap="md">
              <Controller
                control={form.control}
                name="name"
                render={({ field, fieldState }) => (
                  <TextInput
                    label="Name"
                    withAsterisk
                    error={fieldState.error?.message}
                    {...field}
                  />
                )}
              />
            </Stack>
          </Fieldset>
        </FormSection>
      </Dialog>

      <DialogTrigger onOpen={() => onDeleteOpenChange(true)}>
        <Button color="red" size="xs">
          Delete
        </Button>
      </DialogTrigger>
      <Dialog
        opened={isDeleteDialogOpen}
        error={deleteError}
        onClose={() => onDeleteOpenChange(false)}
        size="xs"
        icon={FingerprintIcon}
        title="Delete passkey"
        footer={
          <>
            <Button onClick={() => onDeleteOpenChange(false)} type="button" variant="default">
              Cancel
            </Button>

            <LoadingButton
              onClick={deletePasskey}
              color="red"
              loading={isDeletingPasskey}
              loadingLabel="Deleting…"
            >
              Delete
            </LoadingButton>
          </>
        }
      >
        <FormSection>
          <Text size="sm">
            Are you sure you want to remove the <strong>{passkeyName}</strong> passkey?
          </Text>
        </FormSection>
      </Dialog>
    </Group>
  );
};
