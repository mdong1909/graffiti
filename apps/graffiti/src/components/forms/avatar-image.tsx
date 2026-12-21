import { useSession } from '@graffiti/lib/client-only/providers/session';
import { AppError } from '@graffiti/lib/errors/app-error';
import { formatAvatarUrl } from '@graffiti/lib/utils/avatars';
import { extractInitials } from '@graffiti/lib/utils/recipient-formatter';
import { cn } from '@graffiti/ui/lib/utils';
import { Avatar, AvatarFallback, AvatarImage } from '@graffiti/ui/primitives/avatar';
import { Button } from '@graffiti/ui/primitives/button';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@graffiti/ui/primitives/form/form';
import { useToast } from '@graffiti/ui/primitives/use-toast';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMemo } from 'react';
import { ErrorCode, useDropzone } from 'react-dropzone';
import { useForm } from 'react-hook-form';
import { match } from 'ts-pattern';
import { z } from 'zod';

import { postAccountRoute } from '~/client/account-route';
import { AVATAR_MAX_BYTES } from '~/shared/avatar';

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
  organisation?: {
    id: string;
    name: string;
    avatarImageId: string | null;
  };
};

export const AvatarImageForm = ({ className, team, organisation }: AvatarImageFormProps) => {
  const { user, refreshSession } = useSession();
  const { toast } = useToast();

  const initials = extractInitials(team?.name || organisation?.name || user.name || '');

  const hasAvatarImage = useMemo(() => {
    if (team) {
      return team.avatarImageId !== null;
    }

    if (organisation) {
      return organisation.avatarImageId !== null;
    }

    return user.avatarImageId !== null;
  }, [team, organisation, user.avatarImageId]);

  const avatarImageId = team ? team.avatarImageId : organisation ? organisation.avatarImageId : user.avatarImageId;

  const form = useForm<TAvatarImageFormSchema>({
    values: {
      file: null,
    },
    resolver: zodResolver(ZAvatarImageFormSchema),
  });

  const { getRootProps, getInputProps } = useDropzone({
    maxSize: AVATAR_MAX_BYTES,
    accept: {
      'image/*': ['.png', '.jpg', '.jpeg'],
    },
    multiple: false,
    onDropAccepted: ([file]) => {
      form.setValue('file', file);
      void form.handleSubmit(onFormSubmit)();
    },
    onDropRejected: ([file]) => {
      form.setError('file', {
        type: 'onChange',
        message: match(file.errors[0].code)
          .with(ErrorCode.FileTooLarge, () => 'Uploaded file is too large')
          .with(ErrorCode.FileTooSmall, () => 'Uploaded file is too small')
          .with(ErrorCode.FileInvalidType, () => 'Uploaded file not an allowed file type')
          .otherwise(() => 'An unknown error occurred'),
      });
    },
  });

  const onFormSubmit = async (data: TAvatarImageFormSchema) => {
    try {
      const body = new FormData();

      if (data.file) {
        body.set('file', data.file);
      }

      if (team) {
        body.set('teamId', String(team.id));
      }

      if (organisation) {
        body.set('organisationId', organisation.id);
      }

      await postAccountRoute('/api/account/avatar', body, ZAvatarResponseSchema);

      await refreshSession();

      toast({
        title: 'Avatar Updated',
        description: 'Your avatar has been updated successfully.',
        duration: 5000,
      });
    } catch (error_) {
      const error = AppError.parseError(error_);

      const errorMessage = match(error.code).otherwise(
        () => 'We encountered an unknown error while attempting to update your password. Please try again later.',
      );

      toast({
        title: 'An error occurred',
        description: errorMessage,
        variant: 'destructive',
      });
    }
  };

  return (
    <Form {...form}>
      <form
        className={cn('flex w-full flex-col gap-y-4', className)}
        // onSubmit={form.handleSubmit(onFormSubmit)}
      >
        <fieldset className="flex w-full flex-col gap-y-4" disabled={form.formState.isSubmitting}>
          <FormField
            control={form.control}
            name="file"
            render={() => (
              <FormItem>
                <FormLabel>Avatar</FormLabel>

                <FormControl>
                  <div className="flex items-center gap-8">
                    <div className="relative">
                      <Avatar className="h-16 w-16 border-2 border-solid">
                        {avatarImageId && <AvatarImage src={formatAvatarUrl(avatarImageId)} />}
                        <AvatarFallback className="text-gray-400 text-sm">{initials}</AvatarFallback>
                      </Avatar>

                      {hasAvatarImage && (
                        <button
                          type="button"
                          className="absolute inset-0 flex cursor-pointer items-center justify-center bg-background/70 text-destructive text-xs opacity-0 transition-opacity hover:opacity-100"
                          disabled={form.formState.isSubmitting}
                          onClick={() => void onFormSubmit({ file: null })}
                        >
                          Remove
                        </button>
                      )}
                    </div>

                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      {...getRootProps()}
                      loading={form.formState.isSubmitting}
                      disabled={form.formState.isSubmitting}
                    >
                      Upload Avatar
                      <input {...getInputProps()} />
                    </Button>
                  </div>
                </FormControl>

                <FormMessage />
              </FormItem>
            )}
          />
        </fieldset>
      </form>
    </Form>
  );
};
