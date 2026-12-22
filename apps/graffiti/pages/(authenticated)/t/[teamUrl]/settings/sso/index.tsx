import { TEAM_MEMBER_ROLE_MAP } from "@graffiti/shared/constants/teams-translations.ts";
import { TEAM_MEMBER_ROLE_HIERARCHY } from "@graffiti/shared/constants/teams.ts";
import { TeamMemberRole } from "@graffiti/shared/records/enums.ts";
import { ZUpdateTeamAuthenticationPortalRequestSchema } from "@graffiti/shared/types/team/update-team-authentication-portal.types.ts";
import { domainRegex } from "@graffiti/shared/utils/domain-regex.ts";
import { logger } from "@graffiti/shared/utils/logger.ts";
import {
  formatTeamCallbackUrl,
  formatTeamLoginUrl,
} from "@graffiti/shared/utils/team-authentication-portal.ts";
import { CopyTextButton } from "@graffiti/ui/components/common/copy-text-button";
import { Button } from "@graffiti/ui/primitives/button";
import { ControlNote } from "@graffiti/ui/primitives/control-note";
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
import { Label } from "@graffiti/ui/primitives/label";
import { Notice } from "@graffiti/ui/primitives/notice";
import { Section, Sections } from "@graffiti/ui/primitives/section";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@graffiti/ui/primitives/select";
import { SkeletonBlock, SkeletonLine } from "@graffiti/ui/primitives/skeletons";
import { Switch } from "@graffiti/ui/primitives/switch";
import { Textarea } from "@graffiti/ui/primitives/textarea";
import { useFlash } from "@graffiti/ui/primitives/use-flash";
import { zodResolver } from "@hookform/resolvers/zod";
import { Fieldset, Group, SimpleGrid, Stack, Text } from "@mantine/core";
import { CheckIcon } from "@phosphor-icons/react";
import { useFateClient, useView } from "react-fate";
import { useForm, useWatch } from "react-hook-form";
import { usePageRequest } from "void-fate/react";
import { z } from "zod";

import { AppFatePage } from "~/client/fate/app-fate-page";
import { unwrapMutation } from "~/client/fate/unwrap-mutation";
import { TeamAuthenticationPortalView, teamAuthenticationPortalRequest } from "~/client/team/views";
import { SettingsHeader } from "~/components/general/settings-header";
import { useCurrentTeam } from "~/providers/team";

import type { Props } from "./index.server";

import classes from "~/components/pages/settings/settings-pages.module.css";

const ZProviderFormSchema = ZUpdateTeamAuthenticationPortalRequestSchema.shape.data
  .pick({
    enabled: true,
    wellKnownUrl: true,
    clientId: true,
    autoProvisionUsers: true,
    defaultTeamRole: true,
    allowPersonalTeams: true,
  })
  .extend({
    clientSecret: z.string().nullable(),
    allowedDomains: z.string().refine(
      (value) => {
        const domains = value.split(" ").filter(Boolean);

        return domains.every((domain) => domainRegex.test(domain));
      },
      {
        message: "Invalid domains",
      },
    ),
  });

type TProviderFormSchema = z.infer<typeof ZProviderFormSchema>;

export default function TeamSettingsSsoPage({ teamUrl, ...page }: Props) {
  return (
    <AppFatePage {...page} record={teamUrl}>
      {() => <TeamSettingsSsoPageContent teamUrl={teamUrl} />}
    </AppFatePage>
  );
}

function TeamSettingsSsoPageContent({ teamUrl }: { teamUrl: string }) {
  const { team: teamRef } = usePageRequest(teamAuthenticationPortalRequest(teamUrl));
  const authenticationPortal = useView(TeamAuthenticationPortalView, teamRef)?.authenticationPortal;

  return (
    <div>
      <SettingsHeader
        hideDivider
        title="Team SSO Portal"
        subtitle="Manage a custom SSO login portal for your team."
      />

      {authenticationPortal ? (
        <SSOProviderForm authenticationPortal={authenticationPortal} />
      ) : (
        <Stack gap="lg">
          {Array.from({ length: 4 }, (_, index) => (
            <Stack key={index} gap="xs">
              <SkeletonLine width={120} />
              <SkeletonBlock height={36} />
            </Stack>
          ))}
        </Stack>
      )}
    </div>
  );
}

type SSOProviderFormProps = {
  authenticationPortal: {
    defaultTeamRole: TeamMemberRole;
    enabled: boolean;
    clientId: string;
    wellKnownUrl: string;
    autoProvisionUsers: boolean;
    allowedDomains: ReadonlyArray<string>;
    allowPersonalTeams: boolean;
    clientSecretProvided: boolean;
  };
};

const SSOProviderForm = ({ authenticationPortal }: SSOProviderFormProps) => {
  const saved = useFlash();

  const team = useCurrentTeam();

  const fate = useFateClient();

  const updateTeamAuthenticationPortal = async (
    input: z.infer<typeof ZUpdateTeamAuthenticationPortalRequestSchema>,
  ) => {
    await unwrapMutation(
      fate.mutations.team.updateAuthenticationPortal({
        input,
        view: TeamAuthenticationPortalView,
      }),
    );
  };

  const form = useForm<TProviderFormSchema>({
    resolver: zodResolver(ZProviderFormSchema),
    defaultValues: {
      enabled: authenticationPortal.enabled,
      clientId: authenticationPortal.clientId,
      clientSecret: authenticationPortal.clientSecretProvided ? null : "",
      wellKnownUrl: authenticationPortal.wellKnownUrl,
      autoProvisionUsers: authenticationPortal.autoProvisionUsers,
      defaultTeamRole: authenticationPortal.defaultTeamRole,
      allowedDomains: authenticationPortal.allowedDomains.join(" "),
      allowPersonalTeams: authenticationPortal.allowPersonalTeams,
    },
  });

  const onSubmit = async (values: TProviderFormSchema) => {
    const { enabled, clientId, clientSecret, wellKnownUrl } = values;

    if (enabled && !clientId) {
      form.setError("clientId", {
        message: "Client ID is required",
      });

      return;
    }

    if (enabled && clientSecret === "") {
      form.setError("clientSecret", {
        message: "Client secret is required",
      });

      return;
    }

    if (enabled && !wellKnownUrl) {
      form.setError("wellKnownUrl", {
        message: "Well-known URL is required",
      });

      return;
    }

    try {
      await updateTeamAuthenticationPortal({
        teamId: team.id,
        data: {
          enabled,
          clientId,
          clientSecret: values.clientSecret ?? undefined,
          wellKnownUrl,
          autoProvisionUsers: values.autoProvisionUsers,
          defaultTeamRole: values.defaultTeamRole,
          allowedDomains: values.allowedDomains.split(" ").filter(Boolean),
          allowPersonalTeams: values.allowPersonalTeams,
        },
      });

      saved.flash();
    } catch (error) {
      logger.error(error);

      form.setError("root", {
        message: `We couldn't update the provider. Please try again.`,
      });
    }
  };

  const isSsoEnabled = useWatch({
    control: form.control,
    name: "enabled",
  });

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)}>
        <Fieldset variant="unstyled" disabled={form.formState.isSubmitting}>
          <Sections>
            <Section title="Portal">
              <Stack gap="lg">
                <Stack gap="xs">
                  <Label>Team authentication portal URL</Label>

                  <div className={classes.copyField}>
                    <Input
                      className={classes.copyInput}
                      disabled
                      value={formatTeamLoginUrl(team.url)}
                    />
                    <div className={classes.copyButton}>
                      <CopyTextButton value={formatTeamLoginUrl(team.url)} />
                    </div>
                  </div>

                  <Text c="dimmed" size="xs">
                    This is the URL which users will use to sign in to your team.
                  </Text>
                </Stack>

                <Stack gap="xs">
                  <Label>Redirect URI</Label>

                  <div className={classes.copyField}>
                    <Input
                      className={classes.copyInput}
                      disabled
                      value={formatTeamCallbackUrl(team.id)}
                    />
                    <div className={classes.copyButton}>
                      <CopyTextButton value={formatTeamCallbackUrl(team.id)} />
                    </div>
                  </div>

                  <Text c="dimmed" size="xs">
                    Add this URL to your provider's allowed redirect URIs
                  </Text>
                </Stack>

                <Stack gap="xs">
                  <Label>Required scopes</Label>

                  <Input className={classes.copyInput} disabled value={`openid profile email`} />

                  <Text c="dimmed" size="xs">
                    This is the required scopes you must set in your provider's settings
                  </Text>
                </Stack>
              </Stack>
            </Section>

            <Section title="Provider">
              <Stack gap="lg">
                <FormField
                  control={form.control}
                  name="wellKnownUrl"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel required={isSsoEnabled}>Issuer URL</FormLabel>
                      <FormControl>
                        <Input
                          placeholder="https://your-provider.com/.well-known/openid-configuration"
                          {...field}
                        />
                      </FormControl>

                      {!form.formState.errors.wellKnownUrl && (
                        <Text c="dimmed" size="xs">
                          The OpenID discovery endpoint URL for your provider
                        </Text>
                      )}
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="md">
                  <FormField
                    control={form.control}
                    name="clientId"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel required={isSsoEnabled}>Client ID</FormLabel>
                        <FormControl>
                          <Input id="client-id" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="clientSecret"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel required={isSsoEnabled}>Client Secret</FormLabel>
                        <FormControl>
                          <Input
                            id="client-secret"
                            type="password"
                            {...field}
                            value={field.value ?? ""}
                            placeholder="**********************"
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </SimpleGrid>

                <FormField
                  control={form.control}
                  name="allowedDomains"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Allowed Email Domains</FormLabel>
                      <FormControl>
                        <Textarea
                          {...field}
                          placeholder="your-domain.com another-domain.com"
                          className={classes.textarea}
                        />
                      </FormControl>

                      {!form.formState.errors.allowedDomains && (
                        <Text c="dimmed" size="xs">
                          Space-separated list of domains. Leave empty to allow all domains.
                        </Text>
                      )}

                      <FormMessage />
                    </FormItem>
                  )}
                />
              </Stack>
            </Section>

            <Section title="Sign-in" card>
              <FormField
                control={form.control}
                name="defaultTeamRole"
                render={({ field, fieldState }) => (
                  <FormRow
                    label="Default team role for new users"
                    error={fieldState.error?.message}
                  >
                    {({ labelId, descriptionId }) => (
                      <FormItem>
                        <FormControl>
                          <Select value={field.value} onValueChange={field.onChange}>
                            <SelectTrigger
                              aria-labelledby={labelId}
                              aria-describedby={descriptionId}
                            >
                              <SelectValue placeholder="Select default role" />
                            </SelectTrigger>
                            <SelectContent>
                              {TEAM_MEMBER_ROLE_HIERARCHY[TeamMemberRole.MANAGER].map((role) => (
                                <SelectItem key={role} value={role}>
                                  {TEAM_MEMBER_ROLE_MAP[role]}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </FormControl>
                      </FormItem>
                    )}
                  </FormRow>
                )}
              />

              <FormField
                control={form.control}
                name="allowPersonalTeams"
                render={({ field, fieldState }) => (
                  <FormRow
                    label="Allow personal teams"
                    description="When enabled, users signing in via SSO for the first time will also receive their own personal team."
                    error={fieldState.error?.message}
                  >
                    {({ labelId, descriptionId }) => (
                      <FormItem>
                        <FormControl>
                          <Switch
                            aria-labelledby={labelId}
                            aria-describedby={descriptionId}
                            checked={field.value}
                            onCheckedChange={field.onChange}
                          />
                        </FormControl>
                      </FormItem>
                    )}
                  </FormRow>
                )}
              />

              <FormField
                control={form.control}
                name="enabled"
                render={({ field, fieldState }) => (
                  <FormRow
                    label="Enable SSO portal"
                    description="Whether to enable the SSO portal for your team"
                    error={fieldState.error?.message}
                  >
                    {({ labelId, descriptionId }) => (
                      <FormItem>
                        <FormControl>
                          <Switch
                            aria-labelledby={labelId}
                            aria-describedby={descriptionId}
                            checked={field.value}
                            onCheckedChange={field.onChange}
                          />
                        </FormControl>
                      </FormItem>
                    )}
                  </FormRow>
                )}
              />
            </Section>

            <Notice tone="warning">
              Please note that anyone who signs in through your portal will be added to your team as
              a member.
            </Notice>

            <Group justify="flex-end" gap="sm" wrap="nowrap">
              <ControlNote>{form.formState.errors.root?.message}</ControlNote>

              <Button loading={form.formState.isSubmitting} type="submit">
                {saved.isOn ? (
                  <Group component="span" gap={6} wrap="nowrap">
                    <CheckIcon size={16} />
                    Saved
                  </Group>
                ) : (
                  "Update"
                )}
              </Button>
            </Group>
          </Sections>
        </Fieldset>
      </form>
    </Form>
  );
};
