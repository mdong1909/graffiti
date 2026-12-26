import { usePendingAction } from "@graffiti/client/loading/usePendingAction.ts";
import { TeamMemberRole } from "@graffiti/shared/records/enums.ts";
import { generateDefaultTeamSettings } from "@graffiti/shared/utils/teams.ts";
import { FormBar } from "@graffiti/ui/forms/FormBar";
import { LoadingButton } from "@graffiti/ui/LoadingButton";
import { ResetToDefaults } from "@graffiti/ui/ResetToDefaults";
import { Section } from "@graffiti/ui/Section";
import { SettingsRow } from "@graffiti/ui/SettingsRow";
import { zodResolver } from "@hookform/resolvers/zod";
import { Button, Fieldset, Text, TextInput, VisuallyHidden } from "@mantine/core";
import {
  EnvelopeSimpleIcon,
  FileTextIcon,
  IdentificationCardIcon,
  ListChecksIcon,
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
import { EstateSettingsPage } from "~/client/settings/settings-page";

import { TeamMemberInviteDialog } from "./team-member-invite-dialog";
import { TeamMemberInvitesTable } from "./team-member-invites-table";
import { TeamMembersTable } from "./team-members-table";
import type { TeamMemberItem } from "./team-members-table";
import { useCurrentTeam } from "./team-provider";
import { TeamRemovalDialog } from "./team-removal-dialog";
import {
  getTeamSettingsChanges,
  getTeamSettingsForm,
  pruneMemberChanges,
  ZTeamSettingsFormSchema,
} from "./team-settings-form";
import type {
  MemberChanges,
  TeamSettingsChanges,
  TTeamSettingsForm,
  TTeamSettingsFormInput,
} from "./team-settings-form";
import { CertificateRows, DocumentRows, EmailRows, IssueRows } from "./team-settings-rows";
import type { IssueAgent } from "./team-settings-rows";
import { useUpdateTeamSettings } from "./use-team-settings";
import { TeamIdView } from "./views";
import type { TTeamSettings } from "./views";

type TeamSettingsEditorProps = {
  settings: TTeamSettings;
  members: ReadonlyArray<TeamMemberItem>;
  refetchMembers: () => Promise<void>;
  /** The team's address, which saves itself. */
  teamEmail: ReactNode;
  /** The estate's map, which saves itself too. */
  map: ReactNode;
  /** The categories of the estate's files, which save themselves too. */
  categories: ReactNode;
};

/** Every team setting and its members, open to change, with one bar that saves them all. */
export const TeamSettingsEditor = ({
  settings,
  members,
  refetchMembers,
  teamEmail,
  map,
  categories,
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
    memberChanges,
  };
  const { count } = getTeamSettingsChanges(saved, values);

  const write = useWriteTeamSettings(members, refetchMembers);

  const save = usePendingAction(
    async (next: TTeamSettingsForm) => {
      const changes = getTeamSettingsChanges(saved, next);

      // What's saved leaves the bar as it goes, so if a later write fails only what's left is still unsaved.
      await write(changes, {
        onSettingsSaved: () => {
          const { memberChanges: _, ...fields } = next;

          setSaved((current) => ({ ...current, ...fields, name: current.name }));
          // The one picked on removing the last, which the form hasn't got.
          form.setValue("issueOwnerId", next.issueOwnerId);
          form.setValue("mcstNumber", next.mcstNumber);
        },
        onNameSaved: () => {
          setSaved((current) => ({ ...current, name: next.name }));
          form.setValue("name", next.name);
        },
      });

      // Left in the form, a saved removal would apply again once that person's account is back on.
      form.setValue("memberChanges", {});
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
      // Only spaces around a text field differed, and validation trims them.
      form.reset(saved);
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

  const defaults = getDocumentDefaults();

  return (
    <form onSubmit={onFormSubmit} noValidate>
      <Fieldset variant="unstyled" disabled={save.pending}>
        <EstateSettingsPage>
          <Section id="general" title="General" icon={IdentificationCardIcon} card>
            <AvatarRow team={team} />
            <Controller
              control={form.control}
              name="name"
              render={({ field, fieldState }) => (
                <SettingsRow
                  label="Estate name"
                  value={
                    <TextInput
                      aria-label="Estate name"
                      error={fieldState.error?.message}
                      {...field}
                    />
                  }
                />
              )}
            />
            <Controller
              control={form.control}
              name="mcstNumber"
              render={({ field, fieldState }) => (
                <SettingsRow
                  label="MCST number"
                  description="The estate’s Management Corporation Strata Title number."
                  value={
                    <TextInput
                      aria-label="MCST number"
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
            id="members"
            title="Members"
            icon={UsersIcon}
            description="Everyone with an account, past members included. Open one to manage it."
            action={
              <TeamMemberInviteDialog
                trigger={
                  <Button variant="default" size="xs" leftSection={<UserPlusIcon size={14} />}>
                    Invite
                  </Button>
                }
              />
            }
          >
            <TeamMembersTable
              members={members}
              ownerUserId={team.ownerUserId}
              changes={memberChanges}
              onChange={(next) => form.setValue("memberChanges", next)}
            />
          </Section>

          <TeamMemberInvitesTable />

          <Section id="email" title="Email" icon={EnvelopeSimpleIcon} card>
            <EmailRows control={form.control} />
          </Section>

          <Section id="certificates" title="Certificates" icon={SealCheckIcon} card>
            <CertificateRows control={form.control} />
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
            <DocumentRows control={form.control} teamId={team.id} />
          </Section>

          <Section id="issues" title="Issues" icon={ListChecksIcon} card>
            <IssueRows control={form.control} agents={findIssueAgents(members, memberChanges)} />
          </Section>

          {map}

          {categories}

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
              <LoadingButton type="submit" size="xs" loading={save.pending} loadingLabel="Saving…">
                Save changes
              </LoadingButton>
            </FormBar>
          )}

          <VisuallyHidden role="status">
            {hasSaved && count === 0 && "Changes saved"}
          </VisuallyHidden>
        </EstateSettingsPage>
      </Fieldset>

      <TeamRemovalDialog
        names={
          removing
            ? members
                .filter(({ id }) => removing.memberChanges[id] === null)
                .map(({ name, email }) => name || email)
            : []
        }
        newIssueAgents={
          removing && isRemovingIssueOwner(removing, saved.issueOwnerId, members)
            ? findIssueAgents(members, removing.memberChanges)
            : []
        }
        onCancel={() => setRemoving(null)}
        onConfirm={(issueOwnerId) => {
          if (removing) {
            // Saved before anyone is removed, so their open issues go to the new one.
            save.run(issueOwnerId === null ? removing : { ...removing, issueOwnerId });
          }

          setRemoving(null);
        }}
      />
    </form>
  );
};

/** The agents who will be left once `changes` are saved. */
const findIssueAgents = (
  members: ReadonlyArray<TeamMemberItem>,
  changes: MemberChanges,
): Array<IssueAgent> =>
  members.flatMap(({ id, userId, name, email, role }) => {
    const access = changes[id];
    const newRole = access === undefined ? role : access?.role;

    return newRole === TeamMemberRole.AGENT ? [{ userId, name: name || email }] : [];
  });

/** Whoever gets new issues is going, and nobody else was picked yet. */
const isRemovingIssueOwner = (
  { issueOwnerId, memberChanges }: TTeamSettingsForm,
  savedOwnerId: number | null,
  members: ReadonlyArray<TeamMemberItem>,
) =>
  issueOwnerId !== null &&
  issueOwnerId === savedOwnerId &&
  members.some(({ id, userId }) => userId === issueOwnerId && memberChanges[id] === null);

type SaveProgress = {
  onSettingsSaved: () => void;
  onNameSaved: () => void;
};

/** Writes the changes one after another, stopping at the first that fails. */
const useWriteTeamSettings = (
  members: ReadonlyArray<TeamMemberItem>,
  refetchMembers: () => Promise<void>,
) => {
  const team = useCurrentTeam();
  const { refreshSession } = useSession();
  const fate = useFateClient();
  const updateTeamSettings = useUpdateTeamSettings();

  const writeAccess = async (changed: TeamSettingsChanges["access"]) => {
    for (const { memberId, access } of changed) {
      await unwrapMutation(
        fate.mutations.team.updateMember({
          input: {
            teamId: team.id,
            memberId,
            data: access,
          },
          view: TeamIdView,
        }),
      );
    }
  };

  const writeMembers = async ({ access, removedMemberIds }: TeamSettingsChanges) => {
    await writeAccess(access);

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

  return async (
    { access, ...changes }: TeamSettingsChanges,
    { onSettingsSaved, onNameSaved }: SaveProgress,
  ) => {
    // Someone only becoming an agent now can be who gets new issues once they are one.
    const isNextOwner = ({ memberId }: { memberId: string }) =>
      members.some(
        ({ id, userId }) => id === memberId && userId === changes.settings?.issueOwnerId,
      );

    const hasMemberChanges = access.length > 0 || changes.removedMemberIds.length > 0;

    try {
      await writeAccess(access.filter(isNextOwner));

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

      if (hasMemberChanges) {
        await writeMembers({
          ...changes,
          access: access.filter((change) => !isNextOwner(change)),
        });
        // An admin can change their own role, which decides what they see around the page.
        await refreshSession();
      }
    } finally {
      // The members as they are now settle which of the changes are still to save, whichever write failed.
      if (hasMemberChanges) {
        await refetchMembers();
      }
    }
  };
};

/** The Documents section's defaults. */
const getDocumentDefaults = () => {
  const defaults = getTeamSettingsForm("", generateDefaultTeamSettings());

  return {
    documentDateFormat: defaults.documentDateFormat,
    documentTimezone: defaults.documentTimezone,
    delegateDocumentOwnership: defaults.delegateDocumentOwnership,
    defaultRecipients: defaults.defaultRecipients,
  };
};
