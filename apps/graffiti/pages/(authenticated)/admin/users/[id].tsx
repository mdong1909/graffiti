import { ZUpdateUserRequestSchema } from "@graffiti/shared/types/admin/user.ts";
import { ADMIN_ROLE, isAdmin } from "@graffiti/shared/utils/is-admin.ts";
import { Badge } from "@graffiti/ui/primitives/badge";
import { Button } from "@graffiti/ui/primitives/button";
import { ControlNote } from "@graffiti/ui/primitives/control-note";
import { EntityPage } from "@graffiti/ui/primitives/entity-page";
import { FormRow } from "@graffiti/ui/primitives/form-row";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@graffiti/ui/primitives/form/form";
import { Input } from "@graffiti/ui/primitives/input";
import { Mark } from "@graffiti/ui/primitives/mark";
import { Section } from "@graffiti/ui/primitives/section";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@graffiti/ui/primitives/select";
import { useFlash } from "@graffiti/ui/primitives/use-flash";
import { zodResolver } from "@hookform/resolvers/zod";
import { Group, Stack } from "@mantine/core";
import {
  CheckIcon,
  EnvelopeSimpleIcon,
  HashIcon,
  LockKeyIcon,
  ShieldIcon,
  UserIcon,
} from "@phosphor-icons/react";
import { Link } from "@void/react";
import { Suspense } from "react";
import { useFateClient, useView } from "react-fate";
import { useForm } from "react-hook-form";
import { usePageRequest } from "void-fate/react";
import type { FatePageMode } from "void-fate/react";
import type { z } from "zod";

import { AdminUserView, adminUserRequest } from "~/client/admin/users-views";
import type { TAdminUser } from "~/client/admin/users-views";
import { AppFatePage } from "~/client/fate/app-fate-page";
import { unwrapMutation } from "~/client/fate/unwrap-mutation";
import { AdminTeamCreateDialog } from "~/components/dialogs/admin-team-create-dialog";
import { AdminUserDeleteDialog } from "~/components/dialogs/admin-user-delete-dialog";
import { AdminUserDisableDialog } from "~/components/dialogs/admin-user-disable-dialog";
import { AdminUserEnableDialog } from "~/components/dialogs/admin-user-enable-dialog";
import { AdminUserResetTwoFactorDialog } from "~/components/dialogs/admin-user-reset-two-factor-dialog";
import { GenericErrorLayout } from "~/components/general/generic-error-layout";
import {
  AdminUserTeamsTable,
  AdminUserTeamsTableSkeleton,
} from "~/components/tables/admin-user-teams-table";

import type { Props } from "./[id].server";

import classes from "~/components/pages/admin/admin-pages.module.css";

const USER_ROLE = "user";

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
            heading: "User not found",
            subHeading: "404 User not found",
            message:
              "The user you are looking for may have been removed, renamed or may have never existed.",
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

const AdminUserPage = ({ user }: { user: TAdminUser & { emailVerified: boolean } }) => {
  const fate = useFateClient();
  const saved = useFlash();

  const form = useForm<TUserFormSchema>({
    resolver: zodResolver(ZUserFormSchema),
    values: {
      name: user?.name ?? "",
      email: user?.email ?? "",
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

      saved.flash();
    } catch {
      form.setError("root", {
        message: "An error occurred while updating your profile.",
      });
    }
  };

  const isUserAdmin = isAdmin(user);

  return (
    <EntityPage
      mark={<Mark size="lg" color={user.banned ? "gray" : "blue"} icon={UserIcon} />}
      title={user.name || user.email}
      handle={user.name ? user.email : undefined}
      badge={
        (isUserAdmin || user.banned) && (
          <>
            {isUserAdmin && <Badge variant="secondary">Admin</Badge>}
            {user.banned && <Badge variant="destructive">Disabled</Badge>}
          </>
        )
      }
      facts={[
        [
          {
            label: "User ID",
            icon: HashIcon,
            value: user.id,
          },
          {
            label: "Role",
            icon: ShieldIcon,
            value: isUserAdmin ? "Admin" : "User",
          },
        ],
        [
          {
            label: "Email verified",
            icon: EnvelopeSimpleIcon,
            value: user.emailVerified ? "Yes" : "No",
          },
          {
            label: "Two-factor",
            icon: LockKeyIcon,
            value: user.twoFactorEnabled ? "On" : "Off",
          },
        ],
      ]}
    >
      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)}>
          <Stack
            component="fieldset"
            w="100%"
            gap="var(--gravity-section-gap)"
            className={classes.fieldset}
          >
            <Section title="Details">
              <Stack gap="md">
                <FormField
                  control={form.control}
                  name="name"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Name</FormLabel>
                      <FormControl>
                        <Input type="text" {...field} value={field.value ?? ""} />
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
                      <FormLabel>Email</FormLabel>
                      <FormControl>
                        <Input type="text" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </Stack>
            </Section>

            <Section title="Access" card>
              <FormField
                control={form.control}
                name="role"
                render={({ field, fieldState }) => (
                  <FormRow
                    label="Role"
                    description="Admins can open this panel and manage every user, team and document."
                    error={fieldState.error?.message}
                  >
                    {({ labelId, descriptionId }) => (
                      <Select value={field.value} onValueChange={field.onChange}>
                        <SelectTrigger
                          aria-labelledby={labelId}
                          aria-describedby={descriptionId}
                          aria-invalid={!!fieldState.error}
                          className={classes.roleSelect}
                        >
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value={USER_ROLE}>User</SelectItem>
                          <SelectItem value={ADMIN_ROLE}>Admin</SelectItem>
                        </SelectContent>
                      </Select>
                    )}
                  </FormRow>
                )}
              />
            </Section>

            <Group gap="sm" wrap="nowrap">
              <Button type="submit" loading={form.formState.isSubmitting}>
                {saved.isOn && <CheckIcon size={16} className={classes.buttonIcon} />}
                {saved.isOn ? "Saved" : "Update user"}
              </Button>

              <ControlNote>{form.formState.errors.root?.message}</ControlNote>
            </Group>
          </Stack>
        </form>
      </Form>

      <Section
        title="Teams"
        description="Teams that this user is a member of and their roles."
        action={
          <AdminTeamCreateDialog
            ownerUserId={user.id}
            trigger={
              <Button variant="outline" size="sm">
                Create Team
              </Button>
            }
          />
        }
      >
        <Suspense fallback={<AdminUserTeamsTableSkeleton />}>
          <AdminUserTeamsTable userId={user.id} />
        </Suspense>
      </Section>

      <Section title="Account" card>
        {user.twoFactorEnabled && <AdminUserResetTwoFactorDialog user={user} />}
        {user.banned ? (
          <AdminUserEnableDialog userToEnable={user} />
        ) : (
          <AdminUserDisableDialog userToDisable={user} />
        )}
        <AdminUserDeleteDialog user={user} />
      </Section>
    </EntityPage>
  );
};
