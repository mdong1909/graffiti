import { usePendingAction } from "@graffiti/client/loading/usePendingAction.ts";
import { formatPhone, formatPhoneText, readPhone } from "@graffiti/shared/phone.ts";
import { ZNameSchema } from "@graffiti/shared/types/name.ts";
import { ZPhoneNumberSchema } from "@graffiti/shared/types/phone-number.ts";
import { ControlNote } from "@graffiti/ui/ControlNote";
import { PhoneInput } from "@graffiti/ui/forms/PhoneInput";
import { LoadingButton } from "@graffiti/ui/LoadingButton";
import { SavedSettingsRow } from "@graffiti/ui/SavedSettingsRow";
import { SettingsRow } from "@graffiti/ui/SettingsRow";
import { TextInput } from "@mantine/core";

import { useSession } from "~/client/auth/session";
import { SignaturePadDialog } from "~/client/ui/signature-pad/signature-pad-dialog";
import { SignatureRender } from "~/client/ui/signature-pad/signature-render";

import { useUpdateProfile } from "./use-update-profile";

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

export const WhatsappRow = () => {
  const { user } = useSession();
  const updateProfile = useUpdateProfile();

  return (
    <SavedSettingsRow
      label="WhatsApp"
      description="For the estate’s admins to reach you."
      value={user.whatsappNumber ?? ""}
      format={(value) => (value ? formatPhoneText(value) : "None yet")}
      renderControl={({ value, onChange }) => (
        <PhoneInput
          label="WhatsApp number"
          value={readPhone(value)}
          onChange={(phone) => onChange(formatPhone(phone))}
        />
      )}
      onSave={async (value) => {
        const whatsappNumber = ZPhoneNumberSchema.safeParse(value);

        if (!whatsappNumber.success) {
          return whatsappNumber.error.issues[0].message;
        }

        await updateProfile({
          whatsappNumber: whatsappNumber.data,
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
            <LoadingButton
              variant="default"
              size="xs"
              loading={save.pending}
              loadingLabel="Saving…"
              onClick={open}
            >
              {user.signature ? "Change" : "Add"}
            </LoadingButton>
          )}
        />
      }
      detail={save.error && <ControlNote>{save.error}</ControlNote>}
    />
  );
};
