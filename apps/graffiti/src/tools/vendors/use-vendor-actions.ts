import { AppError } from "@graffiti/shared/errors/app-error.ts";
import type {
  CreateVendorInput,
  MergeVendorsInput,
  SetVendorArchivedInput,
  UpdateVendorInput,
} from "@graffiti/shared/vendors/inputs.ts";
import { useFateClient } from "react-fate";
import { z } from "zod";

import { postAccountRoute } from "../../client/account/account-route";
import { unwrapMutation } from "../../client/fate/unwrap-mutation";
import { useCurrentTeam } from "../../client/team/team-provider";
import { TeamIdView } from "../../client/team/views";
import { PROJECT_SELECTION } from "../issues/views";
import { VendorsPageView, VendorView } from "./views";

/** What people do to vendors. Each resolves to why it didn't work, or nothing when it did. */
export const useVendorActions = ({
  onChanged,
  onOpen,
}: {
  /** The list has one more or one less. Settles once it's read again. */
  onChanged: () => Promise<void>;
  onOpen: (id: string | null) => void;
}) => {
  const { project, team, vendor } = useFateClient().mutations;
  const { id: estateId } = useCurrentTeam();

  return {
    create: async (input: CreateVendorInput) =>
      await save(async () => {
        const { id } = await unwrapMutation(vendor.create({ input, view: VendorView }));

        await onChanged();
        onOpen(`${id}`);
      }),
    update: async (input: UpdateVendorInput) =>
      await save(async () => {
        await unwrapMutation(vendor.update({ input, view: VendorView }));
      }),
    /** Without a file, its initials are drawn and no logo is looked for again. */
    setLogo: async (id: string, file: File | null) =>
      await save(async () => {
        const body = new FormData();

        body.set("vendorId", id);

        if (file) {
          body.set("file", file);
        }

        await postAccountRoute("/api/vendors/logo", body, ZLogoResponseSchema);
        await onChanged();
      }),
    setArchived: async (input: SetVendorArchivedInput) =>
      await save(async () => {
        await unwrapMutation(vendor.setArchived({ input, view: VendorView }));
        await onChanged();
      }),
    remove: async (id: string) =>
      await save(async () => {
        await unwrapMutation(
          vendor.delete({
            input: {
              id,
            },
            view: VendorsPageView,
          }),
        );
        onOpen(null);
        await onChanged();
      }),
    invite: async (id: string, emails: ReadonlyArray<string>, projectIds: ReadonlyArray<string>) =>
      await save(async () => {
        try {
          await unwrapMutation(
            vendor.invite({
              input: {
                id,
                emails: [...emails],
                projectIds: [...projectIds],
              },
              view: VendorView,
            }),
          );
        } finally {
          // The invites are saved even when their emails couldn't be sent.
          await onChanged();
        }
      }),
    endAccess: async (id: string) =>
      await save(async () => {
        await unwrapMutation(
          vendor.endAccess({
            input: {
              id,
            },
            view: VendorView,
          }),
        );
        await onChanged();
      }),
    shareAgain: async (id: string, issueIds: ReadonlyArray<string>) =>
      await save(async () => {
        await unwrapMutation(
          vendor.shareAgain({
            input: {
              id,
              issueIds: [...issueIds],
            },
            view: VendorView,
          }),
        );
      }),
    addToProject: async (id: string, projectId: string) =>
      await save(async () => {
        await unwrapMutation(
          project.update({
            input: {
              id: projectId,
              addVendorIds: [id],
              removeVendorIds: [],
            },
            view: PROJECT_SELECTION,
          }),
        );
        await onChanged();
      }),
    takeOffProject: async (id: string, projectId: string) =>
      await save(async () => {
        await unwrapMutation(
          project.update({
            input: {
              id: projectId,
              addVendorIds: [],
              removeVendorIds: [id],
            },
            view: PROJECT_SELECTION,
          }),
        );
        await onChanged();
      }),
    createProject: async (id: string, name: string) =>
      await save(async () => {
        await unwrapMutation(
          project.create({
            input: {
              name,
              vendorIds: [id],
            },
            view: PROJECT_SELECTION,
          }),
        );
        await onChanged();
      }),
    endPerson: async (memberId: string) =>
      await save(async () => {
        await unwrapMutation(
          team.deleteMembers({
            input: {
              estateId,
              memberIds: [memberId],
            },
            view: TeamIdView,
          }),
        );
        await onChanged();
      }),
    resendInvite: async (invitationId: string) =>
      await save(async () => {
        await unwrapMutation(
          team.resendInvite({
            input: {
              estateId,
              invitationId,
            },
            view: TeamIdView,
          }),
        );
        await onChanged();
      }),
    withdrawInvite: async (invitationId: string) =>
      await save(async () => {
        await unwrapMutation(
          team.deleteInvites({
            input: {
              estateId,
              invitationIds: [invitationId],
            },
            view: TeamIdView,
          }),
        );
        await onChanged();
      }),
    merge: async (input: MergeVendorsInput) =>
      await save(async () => {
        await unwrapMutation(vendor.merge({ input, view: VendorsPageView }));
        onOpen(input.id);
        await onChanged();
      }),
  };
};

export type VendorActions = ReturnType<typeof useVendorActions>;

const ZLogoResponseSchema = z.object({
  logoImageId: z.string().nullable(),
});

const save = async (run: () => Promise<void>) => {
  try {
    await run();
  } catch (error) {
    return AppError.parseError(error).userMessage ?? "Couldn’t save it. Try again.";
  }
};
