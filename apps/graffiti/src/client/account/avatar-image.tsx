import { AppError } from "@graffiti/shared/errors/app-error.ts";
import { formatAvatarUrl } from "@graffiti/shared/utils/avatars.ts";
import { extractInitials } from "@graffiti/shared/utils/recipient-formatter.ts";
import { zodResolver } from "@hookform/resolvers/zod";
import { Avatar, Button, Fieldset, Group, Input } from "@mantine/core";
import { clsx } from "clsx";
import { useMemo } from "react";
import { ErrorCode, useDropzone } from "react-dropzone";
import { Controller, useForm } from "react-hook-form";
import { match } from "ts-pattern";
import { z } from "zod";

import { useSession } from "~/client/auth/session";
import { AVATAR_MAX_BYTES } from "~/shared/avatar";

import { postAccountRoute } from "./account-route";

import formClasses from "../ui/form.module.css";
import classes from "./avatar-image.module.css";

const ZAvatarImageFormSchema = z.object({
  file: z.instanceof(File).nullish(),
});

const ZAvatarResponseSchema = z.object({
  avatarImageId: z.string().nullable(),
});

export type TAvatarImageFormSchema = z.infer<typeof ZAvatarImageFormSchema>;

export type AvatarImageFormProps = {
  className?: string;
  team?: {
    id: number;
    name: string;
    avatarImageId: string | null;
  };
};

export const AvatarImageForm = ({ className, team }: AvatarImageFormProps) => {
  const { user, refreshSession } = useSession();

  const initials = extractInitials(team?.name || user.name || "");

  const hasAvatarImage = useMemo(() => {
    if (team) {
      return team.avatarImageId !== null;
    }

    return user.avatarImageId !== null;
  }, [team, user.avatarImageId]);

  const avatarImageId = team ? team.avatarImageId : user.avatarImageId;

  const form = useForm<TAvatarImageFormSchema>({
    values: {
      file: null,
    },
    resolver: zodResolver(ZAvatarImageFormSchema),
  });

  const { getRootProps, getInputProps } = useDropzone({
    maxSize: AVATAR_MAX_BYTES,
    accept: {
      "image/*": [".png", ".jpg", ".jpeg"],
    },
    multiple: false,
    onDropAccepted: ([file]) => {
      form.setValue("file", file);
      void form.handleSubmit(onFormSubmit)();
    },
    onDropRejected: ([file]) => {
      form.setError("file", {
        type: "onChange",
        message: match(file.errors[0].code)
          .with(ErrorCode.FileTooLarge, () => "Uploaded file is too large")
          .with(ErrorCode.FileTooSmall, () => "Uploaded file is too small")
          .with(ErrorCode.FileInvalidType, () => "Uploaded file not an allowed file type")
          .otherwise(() => "An unknown error occurred"),
      });
    },
  });

  const onFormSubmit = async (data: TAvatarImageFormSchema) => {
    form.clearErrors("file");

    try {
      const body = new FormData();

      if (data.file) {
        body.set("file", data.file);
      }

      if (team) {
        body.set("teamId", String(team.id));
      }

      await postAccountRoute("/api/account/avatar", body, ZAvatarResponseSchema);

      await refreshSession();
    } catch (error_) {
      const error = AppError.parseError(error_);

      const errorMessage = match(error.code).otherwise(
        () =>
          "We encountered an unknown error while attempting to update your password. Please try again later.",
      );

      form.setError("file", {
        message: errorMessage,
      });
    }
  };

  return (
    <form
      className={clsx(formClasses.form, className)}
      // onSubmit={form.handleSubmit(onFormSubmit)}
    >
      <Fieldset
        variant="unstyled"
        className={formClasses.stack}
        disabled={form.formState.isSubmitting}
      >
        <Controller
          control={form.control}
          name="file"
          render={({ fieldState }) => (
            <Input.Wrapper
              label="Avatar"
              labelElement="div"
              error={fieldState.error?.message}
              errorProps={{ mt: 6 }}
            >
              <Group gap="xl">
                <div className={classes.preview}>
                  <Avatar
                    size={64}
                    src={avatarImageId ? formatAvatarUrl(avatarImageId) : null}
                    classNames={{ root: classes.avatar, placeholder: classes.fallback }}
                  >
                    {initials}
                  </Avatar>

                  {hasAvatarImage && (
                    <button
                      type="button"
                      className={classes.remove}
                      disabled={form.formState.isSubmitting}
                      onClick={() => void onFormSubmit({ file: null })}
                    >
                      Remove
                    </button>
                  )}
                </div>

                <Button
                  type="button"
                  variant="default"
                  size="xs"
                  {...getRootProps()}
                  loading={form.formState.isSubmitting}
                  disabled={form.formState.isSubmitting}
                >
                  Upload Avatar
                  <input {...getInputProps()} />
                </Button>
              </Group>
            </Input.Wrapper>
          )}
        />
      </Fieldset>
    </form>
  );
};
