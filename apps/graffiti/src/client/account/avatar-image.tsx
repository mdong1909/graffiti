import { formatAvatarUrl } from "@graffiti/shared/utils/avatars.ts";
import { AccountAvatar } from "@graffiti/ui/AccountAvatar";
import { ControlNote } from "@graffiti/ui/ControlNote";
import { SettingsRow } from "@graffiti/ui/SettingsRow";
import { z } from "zod";

import { useSession } from "~/client/auth/session";
import { PictureButtons, usePictureUpload } from "~/client/ui/picture-upload";

import { postAccountRoute } from "./account-route";

const ZAvatarResponseSchema = z.object({
  avatarImageId: z.string().nullable(),
});

type AvatarRowProps = {
  /** The team whose picture it is. The signed-in person's own when left out. */
  team?: {
    id: number;
    name: string;
    avatarImageId: string | null;
  };
};

/** A person's or a team's picture, uploaded or removed at once. */
export const AvatarRow = ({ team }: AvatarRowProps) => {
  const { user, refreshSession } = useSession();
  const avatarImageId = team ? team.avatarImageId : user.avatarImageId;

  const upload = usePictureUpload({
    onSave: async (file) => {
      const body = new FormData();

      if (file) {
        body.set("file", file);
      }

      if (team) {
        body.set("estateId", String(team.id));
      }

      await postAccountRoute("/api/account/avatar", body, ZAvatarResponseSchema);

      await refreshSession();
    },
    failure: "The picture wasn’t saved. Try again.",
  });

  return (
    <SettingsRow
      label="Picture"
      value={
        <AccountAvatar
          name={team?.name || user.name || user.email}
          src={formatAvatarUrl(avatarImageId)}
          size={32}
        />
      }
      actions={<PictureButtons upload={upload} hasPicture={avatarImageId !== null} />}
      detail={upload.error && <ControlNote>{upload.error}</ControlNote>}
    />
  );
};
