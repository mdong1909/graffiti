import { IS_GRAFFITI_CLOUD } from '@graffiti/lib/constants/app';
import { ZUpdateUserRequestSchema } from '@graffiti/lib/types/admin/user';
import { ADMIN_ROLE, isAdmin } from '@graffiti/lib/utils/is-admin';
import { Button } from '@graffiti/ui/primitives/button';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@graffiti/ui/primitives/form/form';
import { Input } from '@graffiti/ui/primitives/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@graffiti/ui/primitives/select';
import { SpinnerBox } from '@graffiti/ui/primitives/spinner';
import { useToast } from '@graffiti/ui/primitives/use-toast';
import { zodResolver } from '@hookform/resolvers/zod';
import { Box, Divider, Group, Stack, Text } from '@mantine/core';
import { Link } from '@void/react';
import { Suspense } from 'react';
import { useFateClient, useView } from 'react-fate';
import { useForm } from 'react-hook-form';
import { usePageRequest } from 'void-fate/react';
import type { FatePageMode } from 'void-fate/react';
import type { z } from 'zod';

import { AdminUserView, adminUserRequest } from '~/client/admin/users-views';
import type { TAdminUser } from '~/client/admin/users-views';
import { AppFatePage } from '~/client/fate/app-fate-page';
import { unwrapMutation } from '~/client/fate/unwrap-mutation';

import { AdminTeamCreateDialog } from '~/components/dialogs/admin-team-create-dialog';
import { AdminUserDeleteDialog } from '~/components/dialogs/admin-user-delete-dialog';
import { AdminUserDisableDialog } from '~/components/dialogs/admin-user-disable-dialog';
import { AdminUserEnableDialog } from '~/components/dialogs/admin-user-enable-dialog';
import { AdminUserResetTwoFactorDialog } from '~/components/dialogs/admin-user-reset-two-factor-dialog';
import { AdminTagsSection } from '~/components/general/admin-tags-section';
import { GenericErrorLayout } from '~/components/general/generic-error-layout';
import { SettingsHeader } from '~/components/general/settings-header';
import { AdminUserTeamsTable } from '~/components/tables/admin-user-teams-table';
import classes from '~/components/pages/admin/admin-pages.module.css';

import type { Props } from './[id].server';

const USER_ROLE = 'user';

const ZUserFormSchema = ZUpdateUserRequestSchema.omit({ id: true });

type TUserFormSchema = z.infer<typeof ZUserFormSchema>;

export default function UserPage({ userId, ...page }: Props) {
  return (
    <AppFatePage {...page} record={userId}>
      {(mode) => <UserPageContent userId={userId} mode={mode} />}
    </AppFatePage>
  );
}

const UserPageContent = ({ userId, mode }: { userId: number; mode: FatePageMode }) => {
  const { adminUser: userRef } = usePageRequest(adminUserRequest(userId), { mode });
  const user = useView(AdminUserView, userRef);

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
};

const AdminUserPage = ({ user }: { user: TAdminUser }) => {
  const { toast } = useToast();
  const fate = useFateClient();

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
      await unwrapMutation(
        fate.mutations.adminUser.update({
          input: {
            id: user.id,
            name,
            email,
            role,
          },
          view: AdminUserView,
        }),
      );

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
          <Stack component="fieldset" mt="md" w="100%" gap="md" className={classes.fieldset}>
            <FormField
              control={form.control}
              name="name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel className={classes.dimmedLabel}>Name</FormLabel>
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
                  <FormLabel className={classes.dimmedLabel}>Email</FormLabel>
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
                  <FormLabel className={classes.dimmedLabel}>Role</FormLabel>
                  <Select value={field.value} onValueChange={field.onChange}>
                    <FormControl>
                      <SelectTrigger className={classes.roleSelect}>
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

            <Box mt="md">
              <Button type="submit" loading={form.formState.isSubmitting}>
                Update user
              </Button>
            </Box>
          </Stack>
        </form>
      </Form>

      <Divider my="xl" />

      {IS_GRAFFITI_CLOUD() && (
        <>
          <AdminTagsSection subject={{ type: 'user', userId: user.id }} />

          <Divider my="xl" />
        </>
      )}

      <div>
        <Group justify="space-between" mb="md">
          <div>
            <Text component="h3" fw={600} size="lg" lh={1} className={classes.sectionTitle}>
              User Teams
            </Text>
            <Text c="dimmed" size="sm" mt={6}>
              Teams that this user is a member of and their roles.
            </Text>
          </div>

          <AdminTeamCreateDialog
            ownerUserId={user.id}
            trigger={
              <Button variant="outline" size="sm">
                Create Team
              </Button>
            }
          />
        </Group>

        <Suspense fallback={<SpinnerBox className={classes.spinnerBox} />}>
          <AdminUserTeamsTable userId={user.id} />
        </Suspense>
      </div>

      <Stack mt="4rem" gap="md">
        {user && user.twoFactorEnabled && <AdminUserResetTwoFactorDialog user={user} />}
        {user && user.banned && <AdminUserEnableDialog userToEnable={user} />}
        {user && !user.banned && <AdminUserDisableDialog userToDisable={user} />}
        {user && <AdminUserDeleteDialog user={user} />}
      </Stack>
    </div>
  );
};
