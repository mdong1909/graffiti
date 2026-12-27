import { usePendingAction } from "@graffiti/client/loading/usePendingAction.ts";
import { formatAvatarUrl } from "@graffiti/shared/utils/avatars.ts";
import { AccountAvatar } from "@graffiti/ui/AccountAvatar";
import { ControlNote } from "@graffiti/ui/ControlNote";
import { LoadingButton } from "@graffiti/ui/LoadingButton";
import { SettingsRow } from "@graffiti/ui/SettingsRow";
import { Button } from "@mantine/core";
import { useState } from "react";
import { ErrorCode, useDropzone } from "react-dropzone";
import { match } from "ts-pattern";
import { z } from "zod";

import { useSession } from "~/client/auth/session";
import { AVATAR_MAX_BYTES } from "~/shared/avatar";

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
  const [fileError, setFileError] = useState<string | null>(null);

  const avatarImageId = team ? team.avatarImageId : user.avatarImageId;

  const save = usePendingAction(
    async (file: File | null) => {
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
    { failure: "The picture wasn’t saved. Try again." },
  );

  const { getInputProps, open } = useDropzone({
    // It only picks files here. Left on, it takes every drop on the page from the app's own drop zone.
    preventDropOnDocument: false,
    maxSize: AVATAR_MAX_BYTES,
    accept: {
      "image/*": [".png", ".jpg", ".jpeg"],
    },
    multiple: false,
    noClick: true,
    noDrag: true,
    noKeyboard: true,
    onDropAccepted: ([file]) => {
      setFileError(null);
      save.run(file);
    },
    onDropRejected: ([file]) => {
      setFileError(
        match(file.errors[0].code)
          .with(ErrorCode.FileTooLarge, () => "Uploaded file is too large")
          .with(ErrorCode.FileTooSmall, () => "Uploaded file is too small")
          .with(ErrorCode.FileInvalidType, () => "Uploaded file not an allowed file type")
          .otherwise(() => "An unknown error occurred"),
      );
    },
  });

  const error = fileError ?? save.error;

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
      actions={
        <>
          {avatarImageId !== null && (
            <Button
              variant="subtle"
              color="gray"
              size="xs"
              disabled={save.pending}
              onClick={() => {
                setFileError(null);
                save.run(null);
              }}
            >
              Remove
            </Button>
          )}
          <LoadingButton
            variant="default"
            size="xs"
            loading={save.pending}
            loadingLabel="Saving…"
            onClick={open}
          >
            Upload
          </LoadingButton>
          <input {...getInputProps()} />
        </>
      }
      detail={error && <ControlNote>{error}</ControlNote>}
    />
  );
};
