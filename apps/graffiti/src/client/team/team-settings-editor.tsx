import { usePendingAction } from "@graffiti/client/loading/usePendingAction.ts";
import { IS_AI_FEATURES_CONFIGURED } from "@graffiti/shared/constants/app.ts";
import { DEFAULT_DOCUMENT_EMAIL_SETTINGS } from "@graffiti/shared/types/document-email.ts";
import { generateDefaultTeamSettings } from "@graffiti/shared/utils/teams.ts";
import { FormBar } from "@graffiti/ui/forms/FormBar";
import { ResetToDefaults } from "@graffiti/ui/ResetToDefaults";
import { Section } from "@graffiti/ui/Section";
import { SettingsRow } from "@graffiti/ui/SettingsRow";
import { zodResolver } from "@hookform/resolvers/zod";
import { Button, Fieldset, Text, TextInput, VisuallyHidden } from "@mantine/core";
import {
  BellIcon,
  EnvelopeSimpleIcon,
  FileTextIcon,
  IdentificationCardIcon,
  SealCheckIcon,
  UserPlusIcon,
  UsersIcon,
} from "@phosphor-icons/react";
import { useState } from "react";
import type { FormEvent, ReactNode } from "react";
import { useFateClient } from "react-fate";
import { Controller, useForm, useWatch } from "react-hook-form";

import { AvatarRow } from "~/client/account/avatar-image";
import { useSession } from "~/client/auth/session";
import { unwrapMutation } from "~/client/fate/unwrap-mutation";
import { TeamSettingsPage } from "~/client/settings/settings-page";

import { TeamMemberInviteDialog } from "./team-member-invite-dialog";
import { TeamMemberInvitesTable } from "./team-member-invites-table";
import { TeamMemberList } from "./team-member-list";
import type { TeamMemberItem } from "./team-member-list";
import { useCurrentTeam } from "./team-provider";
import { TeamRemovalDialog } from "./team-removal-dialog";
import {
  getTeamSettingsChanges,
  getTeamSettingsForm,
  pruneMemberChanges,
  ZTeamSettingsFormSchema,
} from "./team-settings-form";
import type {
  TeamSettingsChanges,
  TTeamSettingsForm,
  TTeamSettingsFormInput,
} from "./team-settings-form";
import { CertificateRows, DocumentRows, EmailRows, ReminderRows } from "./team-settings-rows";
import { useUpdateTeamSettings } from "./use-team-settings";
import { TeamIdView } from "./views";
import type { TTeamSettings } from "./views";

type TeamSettingsEditorProps = {
  settings: TTeamSettings;
  members: ReadonlyArray<TeamMemberItem>;
  refetchMembers: () => Promise<void>;
  /** The team's address, which saves itself. */
  teamEmail: ReactNode;
};

/** Every team setting and its members, open to change, with one bar that saves them all. */
export const TeamSettingsEditor = ({
  settings,
  members,
  refetchMembers,
  teamEmail,
}: TeamSettingsEditorProps) => {
  const team = useCurrentTeam();

  const [saved, setSaved] = useState(() => getTeamSettingsForm(team.name, settings));
  const [removing, setRemoving] = useState<TTeamSettingsForm | null>(null);
  const [hasSaved, setHasSaved] = useState(false);

  const form = useForm<TTeamSettingsFormInput, unknown, TTeamSettingsForm>({
    resolver: zodResolver(ZTeamSettingsFormSchema),
    defaultValues: saved,
  });

  const watched = useWatch({
    control: form.control,
    compute: (current: TTeamSettingsFormInput) => current,
  });

  const memberChanges = pruneMemberChanges(watched.memberChanges, members);
  const values: TTeamSettingsForm = {
    ...watched,
    emailDocumentSettings: {
      ...DEFAULT_DOCUMENT_EMAIL_SETTINGS,
      ...watched.emailDocumentSettings,
    },
    memberChanges,
  };
  const { count } = getTeamSettingsChanges(saved, values);

  const write = useWriteTeamSettings(refetchMembers);

  const save = usePendingAction(
    async (next: TTeamSettingsForm) => {
      const changes = getTeamSettingsChanges(saved, next);

      // What's saved leaves the bar as it goes, so if a later write fails only what's left is still unsaved.
      await write(changes, {
        onSettingsSaved: () => {
          const { memberChanges: _, ...fields } = next;

          setSaved((current) => ({ ...current, ...fields, name: current.name }));
        },
        onNameSaved: () => {
          setSaved((current) => ({ ...current, name: next.name }));
          form.setValue("name", next.name);
        },
      });

      setHasSaved(true);
    },
    { failure: "Some changes weren’t saved. Try again." },
  );

  const onSubmit = (submitted: TTeamSettingsForm) => {
    const next = {
      ...submitted,
      memberChanges: pruneMemberChanges(submitted.memberChanges, members),
    };
    const changes = getTeamSettingsChanges(saved, next);

    if (changes.count === 0) {
      return;
    }

    if (changes.removedMemberIds.length > 0) {
      setRemoving(next);
      return;
    }

    save.run(next);
  };

  const onFormSubmit = (event: FormEvent<HTMLFormElement>) => {
    // React also sends this the submits of the dialogs opened from the page, such as an invitation's.
    if (event.target !== event.currentTarget) {
      return;
    }

    setHasSaved(false);
    void form.handleSubmit(onSubmit)(event);
  };

  const onUndo = () => {
    save.clearError();
    form.reset(saved);
  };

  const { errors } = form.formState;
  const problem = Object.values(errors).find((error) => error?.message)?.message;
  const error = (typeof problem === "string" ? problem : null) ?? save.error;

  const hasAiFeatures = IS_AI_FEATURES_CONFIGURED();
  const defaults = getDocumentDefaults(hasAiFeatures);

  return (
    <form onSubmit={onFormSubmit} noValidate>
      <Fieldset variant="unstyled" disabled={save.pending}>
        <TeamSettingsPage>
          <Section id="general" title="General" icon={IdentificationCardIcon} card>
            <AvatarRow team={team} />
            <Controller
              control={form.control}
              name="name"
              render={({ field, fieldState }) => (
                <SettingsRow
                  label="Team name"
                  panel={false}
                  value={
                    <TextInput
                      aria-label="Team name"
                      error={fieldState.error?.message}
                      {...field}
                    />
                  }
                />
              )}
            />
            {teamEmail}
          </Section>

          <Section
            id="documents"
            title="Documents"
            icon={FileTextIcon}
            description="What a new document starts with. Existing ones keep what they have."
            action={
              <ResetToDefaults
                changed={getTeamSettingsChanges({ ...values, ...defaults }, values).count > 0}
                onReset={() => form.reset({ ...values, ...defaults }, { keepDefaultValues: true })}
              />
            }
            card
          >
            <DocumentRows control={form.control} teamId={team.id} hasAiFeatures={hasAiFeatures} />
          </Section>

          <Section id="email" title="Email" icon={EnvelopeSimpleIcon} card>
            <EmailRows control={form.control} />
          </Section>

          <Section id="reminders" title="Reminders" icon={BellIcon} card>
            <ReminderRows control={form.control} />
          </Section>

          <Section id="certificates" title="Certificates" icon={SealCheckIcon} card>
            <CertificateRows control={form.control} />
          </Section>

          <Section
            id="members"
            title="Members"
            icon={UsersIcon}
            action={
              <TeamMemberInviteDialog
                trigger={
                  <Button variant="default" size="xs" leftSection={<UserPlusIcon size={14} />}>
                    Invite…
                  </Button>
                }
              />
            }
          >
            <TeamMemberList
              members={members}
              ownerUserId={team.ownerUserId}
              changes={memberChanges}
              onChange={(next) => form.setValue("memberChanges", next)}
            />
          </Section>

          <TeamMemberInvitesTable />

          {count > 0 && (
            <FormBar
              status={
                error ? (
                  <Text span inherit c="var(--mantine-color-error)">
                    {error}
                  </Text>
                ) : count === 1 ? (
                  "1 unsaved change"
                ) : (
                  `${count} unsaved changes`
                )
              }
            >
              <Button variant="default" size="xs" onClick={onUndo}>
                Undo
              </Button>
              <Button type="submit" size="xs" loading={save.pending}>
                Save changes
              </Button>
            </FormBar>
          )}

          <VisuallyHidden role="status">
            {hasSaved && count === 0 && "Changes saved"}
          </VisuallyHidden>
        </TeamSettingsPage>
      </Fieldset>

      <TeamRemovalDialog
        names={
          removing
            ? members
                .filter(({ id }) => removing.memberChanges[id] === null)
                .map(({ name, email }) => name || email)
            : []
        }
        onCancel={() => setRemoving(null)}
        onConfirm={() => {
          if (removing) {
            save.run(removing);
          }

          setRemoving(null);
        }}
      />
    </form>
  );
};

type SaveProgress = {
  onSettingsSaved: () => void;
  onNameSaved: () => void;
};

/** Writes the changes one after another, stopping at the first that fails. */
const useWriteTeamSettings = (refetchMembers: () => Promise<void>) => {
  const team = useCurrentTeam();
  const { refreshSession } = useSession();
  const fate = useFateClient();
  const updateTeamSettings = useUpdateTeamSettings();

  const writeMembers = async ({ roles, removedMemberIds }: TeamSettingsChanges) => {
    for (const { memberId, role } of roles) {
      await unwrapMutation(
        fate.mutations.team.updateMember({
          input: {
            teamId: team.id,
            memberId,
            data: {
              role,
            },
          },
          view: TeamIdView,
        }),
      );
    }

    if (removedMemberIds.length > 0) {
      await unwrapMutation(
        fate.mutations.team.deleteMembers({
          input: {
            teamId: team.id,
            memberIds: [...removedMemberIds],
          },
          view: TeamIdView,
        }),
      );
    }
  };

  return async (changes: TeamSettingsChanges, { onSettingsSaved, onNameSaved }: SaveProgress) => {
    if (changes.settings) {
      await updateTeamSettings({
        teamId: team.id,
        data: changes.settings,
      });

      onSettingsSaved();
    }

    if (changes.name !== null) {
      await unwrapMutation(
        fate.mutations.team.update({
          input: {
            teamId: team.id,
            data: {
              name: changes.name,
            },
          },
          view: TeamIdView,
        }),
      );

      onNameSaved();
      await refreshSession();
    }

    if (changes.roles.length > 0 || changes.removedMemberIds.length > 0) {
      try {
        await writeMembers(changes);
      } finally {
        // The members as they are now settle which of the changes are still to save.
        await refetchMembers();
      }
    }
  };
};

/** The Documents section's defaults. A team keeps its AI choice where the page doesn't offer one. */
const getDocumentDefaults = (hasAiFeatures: boolean) => {
  const defaults = getTeamSettingsForm("", generateDefaultTeamSettings());

  return {
    documentDateFormat: defaults.documentDateFormat,
    documentTimezone: defaults.documentTimezone,
    delegateDocumentOwnership: defaults.delegateDocumentOwnership,
    signatureTypes: defaults.signatureTypes,
    allowDocumentRejection: defaults.allowDocumentRejection,
    defaultRecipients: defaults.defaultRecipients,
    ...(hasAiFeatures && { aiFeaturesEnabled: defaults.aiFeaturesEnabled }),
  };
};
