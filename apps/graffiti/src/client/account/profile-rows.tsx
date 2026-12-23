import { usePendingAction } from "@graffiti/client/loading/usePendingAction.ts";
import { ZNameSchema } from "@graffiti/shared/types/name.ts";
import { ControlNote } from "@graffiti/ui/ControlNote";
import { SavedSettingsRow } from "@graffiti/ui/SavedSettingsRow";
import { SettingsRow } from "@graffiti/ui/SettingsRow";
import { Button, TextInput } from "@mantine/core";
import { useFateClient } from "react-fate";

import { useSession } from "~/client/auth/session";
import { unwrapMutation } from "~/client/fate/unwrap-mutation";
import { SignaturePadDialog } from "~/client/ui/signature-pad/signature-pad-dialog";
import { SignatureRender } from "~/client/ui/signature-pad/signature-render";

import { ViewerProfileView } from "./views";

import classes from "./profile-rows.module.css";

export const NameRow = () => {
  const { user } = useSession();
  const updateProfile = useUpdateProfile();

  return (
    <SavedSettingsRow
      label="Name"
      value={user.name ?? ""}
      renderControl={({ value, onChange }) => (
        <TextInput
          aria-label="Name"
          autoComplete="name"
          value={value}
          onChange={(event) => onChange(event.currentTarget.value)}
        />
      )}
      onSave={async (value) => {
        const name = ZNameSchema.safeParse(value);

        if (!name.success) {
          return name.error.issues[0].message;
        }

        await updateProfile({
          name: name.data,
        });
      }}
    />
  );
};

export const SignatureRow = () => {
  const { user } = useSession();
  const updateProfile = useUpdateProfile();

  const save = usePendingAction(async (signature: string) => {
    await updateProfile({
      signature,
    });
  });

  return (
    <SettingsRow
      label="Signature"
      description="Filled in for you when you sign."
      value={
        user.signature ? (
          <div className={classes.signature} role="img" aria-label="Your signature">
            <SignatureRender value={user.signature} />
          </div>
        ) : (
          "None yet"
        )
      }
      actions={
        <SignaturePadDialog
          fullName={user.name ?? ""}
          value={user.signature ?? ""}
          dialogConfirmText="Save"
          onChange={(signature) => save.run(signature)}
          renderTrigger={(open) => (
            <Button variant="default" size="xs" loading={save.pending} onClick={open}>
              {user.signature ? "Change…" : "Add…"}
            </Button>
          )}
        />
      }
      detail={save.error && <ControlNote>{save.error}</ControlNote>}
    />
  );
};

/** Saves the name or the signature, and leaves the other as it is. */
const useUpdateProfile = () => {
  const { refreshSession } = useSession();
  const fate = useFateClient();

  return async (input: { name?: string; signature?: string }) => {
    await unwrapMutation(
      fate.mutations.viewer.updateProfile({
        input,
        view: ViewerProfileView,
      }),
    );

    await refreshSession();
  };
};
