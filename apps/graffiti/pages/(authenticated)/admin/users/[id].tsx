import { TEAM_MEMBER_ROLE_MAP } from "@graffiti/shared/constants/teams-translations.ts";
import { ZUpdateUserRequestSchema } from "@graffiti/shared/types/admin/user.ts";
import { Badge } from "@graffiti/ui/primitives/badge";
import { Button } from "@graffiti/ui/primitives/button";
import { ControlNote } from "@graffiti/ui/primitives/control-note";
import { EntityPage } from "@graffiti/ui/primitives/entity-page";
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

import { AdminUserDisableDialog } from "~/client/admin/admin-user-disable-dialog";
import { AdminUserEnableDialog } from "~/client/admin/admin-user-enable-dialog";
import { AdminUserResetTwoFactorDialog } from "~/client/admin/admin-user-reset-two-factor-dialog";
import {
  AdminUserTeamsTable,
  AdminUserTeamsTableSkeleton,
} from "~/client/admin/admin-user-teams-table";
import { AdminUserView, adminUserRequest } from "~/client/admin/users-views";
import type { TAdminUser } from "~/client/admin/users-views";
import { AppFatePage } from "~/client/fate/app-fate-page";
import { unwrapMutation } from "~/client/fate/unwrap-mutation";
import { GenericErrorLayout } from "~/client/layouts/generic-error-layout";
import { LeftSignersNotice } from "~/tools/esignature/documents/left-signers-notice";
import { parsePendingSignatures } from "~/tools/esignature/documents/pending-signatures";

import type { Props } from "./[id].server";

import classes from "~/client/admin/admin-pages.module.css";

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
    },
  });

  const onSubmit = async ({ name }: TUserFormSchema) => {
    try {
      await unwrapMutation(
        fate.mutations.adminUser.update({
          input: {
            id: user.id,
            name,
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

  return (
    <EntityPage
      mark={<Mark size="lg" color={user.banned ? "gray" : "blue"} icon={UserIcon} />}
      title={user.name || user.email}
      handle={user.name ? user.email : undefined}
      badge={
        (user.role || user.banned) && (
          <>
            {user.role && <Badge variant="secondary">{TEAM_MEMBER_ROLE_MAP[user.role]}</Badge>}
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
            value: user.role ? TEAM_MEMBER_ROLE_MAP[user.role] : "None",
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
      {user.banned && (
        <LeftSignersNotice signatures={parsePendingSignatures(user.pendingSignatures)} />
      )}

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
              </Stack>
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

      <Section title="Teams" description="Teams that this user is a member of and their roles.">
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
      </Section>
    </EntityPage>
  );
};
