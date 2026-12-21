import { IS_GRAFFITI_CLOUD } from '@graffiti/lib/constants/app';
import { ADMIN_ROLE, isAdmin } from '@graffiti/lib/utils/is-admin';
import { trpc } from '@graffiti/trpc/react';
import type { TGetUserResponse } from '@graffiti/trpc/server/admin-router/get-user.types';
import { ZUpdateUserRequestSchema } from '@graffiti/trpc/server/admin-router/update-user.types';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@graffiti/ui/primitives/accordion';
import { Button } from '@graffiti/ui/primitives/button';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@graffiti/ui/primitives/form/form';
import { Input } from '@graffiti/ui/primitives/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@graffiti/ui/primitives/select';
import { SpinnerBox } from '@graffiti/ui/primitives/spinner';
import { useToast } from '@graffiti/ui/primitives/use-toast';
import { zodResolver } from '@hookform/resolvers/zod';
import { Link, useParams } from '@void/react';
import { useForm } from 'react-hook-form';
import type { z } from 'zod';

import { AdminOrganisationCreateDialog } from '~/components/dialogs/admin-organisation-create-dialog';
import { AdminUserDeleteDialog } from '~/components/dialogs/admin-user-delete-dialog';
import { AdminUserDisableDialog } from '~/components/dialogs/admin-user-disable-dialog';
import { AdminUserEnableDialog } from '~/components/dialogs/admin-user-enable-dialog';
import { AdminUserResetTwoFactorDialog } from '~/components/dialogs/admin-user-reset-two-factor-dialog';
import { AdminTagsSection } from '~/components/general/admin-tags-section';
import { GenericErrorLayout } from '~/components/general/generic-error-layout';
import { SettingsHeader } from '~/components/general/settings-header';
import { AdminOrganisationsTable } from '~/components/tables/admin-organisations-table';
import { AdminUserTeamsTable } from '~/components/tables/admin-user-teams-table';

const USER_ROLE = 'user';

const ZUserFormSchema = ZUpdateUserRequestSchema.omit({ id: true });

type TUserFormSchema = z.infer<typeof ZUserFormSchema>;

export default function UserPage() {
  const params = useParams<{ id: string }>();

  const { data: user, isLoading: isLoadingUser } = trpc.admin.user.get.useQuery(
    {
      id: Number(params.id),
    },
    {
      enabled: !!params.id,
    },
  );

  if (isLoadingUser) {
    return <SpinnerBox className="py-32" />;
  }

  if (!user) {
    return (
      <GenericErrorLayout
        errorCode={404}
        errorCodeMap={{
          404: {
            heading: 'User not found',
            subHeading: '404 User not found',
            message: 'The user you are looking for may have been removed, renamed or may have never existed.',
          },
        }}
        primaryButton={
          <Button asChild>
            <Link href={`/admin/users`}>Go back</Link>
          </Button>
        }
        secondaryButton={null}
      />
    );
  }

  return <AdminUserPage user={user} />;
}

const AdminUserPage = ({ user }: { user: TGetUserResponse }) => {
  const { toast } = useToast();
  const trpcUtils = trpc.useUtils();

  const { mutateAsync: updateUserMutation } = trpc.admin.user.update.useMutation();

  const form = useForm<TUserFormSchema>({
    resolver: zodResolver(ZUserFormSchema),
    values: {
      name: user?.name ?? '',
      email: user?.email ?? '',
      role: isAdmin(user) ? ADMIN_ROLE : USER_ROLE,
    },
  });

  const onSubmit = async ({ name, email, role }: TUserFormSchema) => {
    try {
      await updateUserMutation({
        id: Number(user?.id),
        name,
        email,
        role,
      });

      await trpcUtils.admin.user.get.invalidate();

      toast({
        title: 'Profile updated',
        description: 'Your profile has been updated.',
        duration: 5000,
      });
    } catch {
      toast({
        title: 'Error',
        description: 'An error occurred while updating your profile.',
        variant: 'destructive',
      });
    }
  };

  return (
    <div>
      <SettingsHeader
        hideDivider
        title={<>Manage {user?.name}'s profile</>}
        subtitle="Update the user's details and roles"
      />

      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)}>
          <fieldset className="mt-4 flex w-full flex-col gap-y-4">
            <FormField
              control={form.control}
              name="name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel className="text-muted-foreground">Name</FormLabel>
                  <FormControl>
                    <Input type="text" {...field} value={field.value ?? ''} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="email"
              render={({ field }) => (
                <FormItem>
                  <FormLabel className="text-muted-foreground">Email</FormLabel>
                  <FormControl>
                    <Input type="text" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="role"
              render={({ field }) => (
                <FormItem>
                  <FormLabel className="text-muted-foreground">Role</FormLabel>
                  <Select value={field.value} onValueChange={field.onChange}>
                    <FormControl>
                      <SelectTrigger className="w-[200px]">
                        <SelectValue />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      <SelectItem value={USER_ROLE}>User</SelectItem>
                      <SelectItem value={ADMIN_ROLE}>Admin</SelectItem>
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="mt-4">
              <Button type="submit" loading={form.formState.isSubmitting}>
                Update user
              </Button>
            </div>
          </fieldset>
        </form>
      </Form>

      <hr className="my-8" />

      {IS_GRAFFITI_CLOUD() && (
        <>
          <AdminTagsSection subject={{ type: 'user', userId: user.id }} />

          <hr className="my-8" />
        </>
      )}

      <div>
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h3 className="font-semibold text-lg leading-none tracking-tight">User Organisations</h3>
            <p className="mt-1.5 text-muted-foreground text-sm">Organisations that the user is a member of.</p>
          </div>

          <AdminOrganisationCreateDialog
            ownerUserId={user.id}
            trigger={
              <Button variant="outline" size="sm">
                Create Organisation
              </Button>
            }
          />
        </div>

        <AdminOrganisationsTable memberUserId={user.id} showOwnerColumn={false} hidePaginationUntilOverflow />
      </div>

      <hr className="my-8" />

      <Accordion type="single" collapsible>
        <AccordionItem value="team-memberships" className="border-b-0">
          <AccordionTrigger className="py-0">
            <div className="text-left">
              <h3 className="font-semibold text-lg leading-none tracking-tight">Team Memberships</h3>
              <p className="mt-1.5 font-normal text-muted-foreground text-sm">
                Teams that this user is a member of and their roles.
              </p>
            </div>
          </AccordionTrigger>
          <AccordionContent>
            <div className="mt-4">
              <AdminUserTeamsTable userId={user.id} />
            </div>
          </AccordionContent>
        </AccordionItem>
      </Accordion>

      <div className="mt-16 flex flex-col gap-4">
        {user && user.twoFactorEnabled && <AdminUserResetTwoFactorDialog user={user} />}
        {user && user.banned && <AdminUserEnableDialog userToEnable={user} />}
        {user && !user.banned && <AdminUserDisableDialog userToDisable={user} />}
        {user && <AdminUserDeleteDialog user={user} />}
      </div>
    </div>
  );
};
