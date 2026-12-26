import { usePendingAction } from "@graffiti/client/loading/usePendingAction.ts";
import { ZNameSchema } from "@graffiti/shared/types/name.ts";
import { Dialog } from "@graffiti/ui/Dialog";
import { FormSection } from "@graffiti/ui/FormSection";
import { LoadingButton } from "@graffiti/ui/LoadingButton";
import { Button, TextInput } from "@mantine/core";
import { PencilSimpleIcon } from "@phosphor-icons/react";
import { useState } from "react";
import { useFateClient } from "react-fate";

import { unwrapMutation } from "~/client/fate/unwrap-mutation";
import { AdminUserView } from "~/client/team/people-views";
import type { TAdminUser } from "~/client/team/people-views";
import { notifyTeamDataChanged } from "~/client/team/team-data-changed";

type PersonRenameDialogProps = {
  user: TAdminUser;
};

export const PersonRenameDialog = ({ user }: PersonRenameDialogProps) => {
  const [name, setName] = useState<string | null>(null);
  const fate = useFateClient();

  const save = usePendingAction(async (next: string) => {
    const parsed = ZNameSchema.safeParse(next);

    if (!parsed.success) {
      return parsed.error.issues[0].message;
    }

    await unwrapMutation(
      fate.mutations.adminUser.update({
        input: {
          id: user.id,
          name: parsed.data,
        },
        view: AdminUserView,
      }),
    );

    void notifyTeamDataChanged();
    setName(null);
  });

  const onClose = () => {
    save.clearError();
    setName(null);
  };

  return (
    <>
      <Button variant="default" fullWidth onClick={() => setName(user.name)}>
        Change name
      </Button>
      <Dialog
        opened={name !== null}
        onClose={onClose}
        icon={PencilSimpleIcon}
        title="Change name"
        error={save.error}
        onSubmit={(event) => {
          event.preventDefault();
          save.run(name ?? "");
        }}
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
      >
        <FormSection>
          <TextInput
            label="Name"
            data-autofocus
            value={name ?? ""}
            onChange={(event) => setName(event.currentTarget.value)}
          />
        </FormSection>
      </Dialog>
    </>
  );
};
