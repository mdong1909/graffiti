import { EmailChangeDialog } from "@graffiti/ui/people/EmailChangeDialog";
import { Stack } from "@mantine/core";
import { useFateClient, useRequest, useView } from "react-fate";

import { unwrapMutation } from "~/client/fate/unwrap-mutation";
import { LeftSignersNotice } from "~/tools/esignature/documents/left-signers-notice";
import { parsePendingSignatures } from "~/tools/esignature/documents/pending-signatures";

import { AdminUserView, adminUserRequest } from "./people-views";
import { PersonDisableDialog } from "./person-disable-dialog";
import { PersonEnableDialog } from "./person-enable-dialog";
import { PersonRenameDialog } from "./person-rename-dialog";
import { PersonResetTwoFactorDialog } from "./person-reset-two-factor-dialog";

type PersonActionsProps = {
  userId: number;
  /** A member is removed from their row, which also switches the account off. */
  isMember: boolean;
};

/** What an admin can do with someone's account, and what still waits on them once it's off. */
export const PersonActions = ({ userId, isMember }: PersonActionsProps) => {
  // Saving the page can switch an account off or back on, which what was read the last time it was open won't say.
  const { adminUser: userRef } = useRequest(adminUserRequest(userId), {
    mode: "network-only",
  });
  const fate = useFateClient();
  const user = useView(AdminUserView, userRef);

  if (!user) {
    return null;
  }

  return (
    <Stack gap="xs">
      {user.banned && (
        <LeftSignersNotice signatures={parsePendingSignatures(user.pendingSignatures)} />
      )}
      <PersonRenameDialog user={user} />
      {isMember && !user.banned && user.emailVerified && (
        <EmailChangeDialog
          currentEmail={user.email}
          onRequest={async (email) => {
            await unwrapMutation(
              fate.mutations.adminUser.requestEmailChange({
                input: { id: user.id, email },
                view: AdminUserView,
              }),
            );
          }}
        />
      )}
      {user.twoFactorEnabled && <PersonResetTwoFactorDialog user={user} />}
      {user.banned && <PersonEnableDialog userToEnable={user} />}
      {!user.banned && !isMember && <PersonDisableDialog userToDisable={user} />}
    </Stack>
  );
};
