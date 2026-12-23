import { siteBannerRules } from "@graffiti/shared/admin/banner/banner.ts";
import { SITE_BANNER_KEY, SITE_SECTION } from "@graffiti/shared/admin/define.ts";
import { linkAttributes } from "@graffiti/shared/links.ts";
import { tintText } from "@graffiti/shared/theme/color.ts";
import { ActionsButton } from "@graffiti/ui/ActionsButton";
import { Badge } from "@graffiti/ui/Badge";
import { SHARED_CONCEPTS } from "@graffiti/ui/concepts";
import { HelpTip } from "@graffiti/ui/HelpTip";
import type { RowLinkComponent } from "@graffiti/ui/ListRow";
import { PlaceholderText } from "@graffiti/ui/loading/Placeholder";
import { Section } from "@graffiti/ui/Section";
import { SettingsLayout, settingsSectionIcon } from "@graffiti/ui/SettingsLayout";
import type { SettingsNavLink, SettingsTool } from "@graffiti/ui/SettingsLayout";
import { SettingsRow } from "@graffiti/ui/SettingsRow";
import { Button, Code, Group, Stack, Text } from "@mantine/core";
import { CodeIcon, LockSimpleIcon } from "@phosphor-icons/react";
import { useMemo } from "react";
import type { ComponentType, ReactNode } from "react";

import { useShellPage } from "../shellPage.ts";
import { siteBannerEditor } from "./banner/siteBannerEditor.tsx";
import { SettingsPanelContext } from "./context.ts";
import { ProposalRow } from "./ProposalRow.tsx";
import { ScopedSettingCard } from "./ScopedSettingCard.tsx";
import { SettingBadges } from "./SettingBadges.tsx";
import { SettingRow } from "./SettingRow.tsx";
import type {
  AdminFixed,
  AdminSettingsResult,
  JsonValue,
  SettingsPanelOptions,
  SettingsSectionInfo,
} from "./types.ts";

/** Proposals waiting on another admin, first on the page and in its list. */
const WAITING = {
  id: "waiting",
  label: "Waiting",
  icon: SHARED_CONCEPTS.waiting.icon,
  color: SHARED_CONCEPTS.waiting.color,
};

/** The section the site banner is in, first on every admin page unless the app lists its own. */
const SITE: SettingsSectionInfo = {
  id: SITE_SECTION,
  label: "Site",
  icon: SHARED_CONCEPTS.announcement.icon,
  color: SHARED_CONCEPTS.announcement.color,
};

/**
 * The admin page's sections: Site, which holds the site banner every app has, first unless the app
 * lists a section with its id, then the app's. `SettingsPanel` uses it; an app's other admin pages
 * that list the settings' sections beside them use it too.
 */
export function withSiteSection(
  sections: ReadonlyArray<SettingsSectionInfo>,
): ReadonlyArray<SettingsSectionInfo> {
  return sections.some((section) => section.id === SITE_SECTION) ? sections : [SITE, ...sections];
}

export interface SettingsPanelProps extends Omit<SettingsPanelOptions, "viewerEmail"> {
  /**
   * What the app's admin settings read returned. Render this only for admins. `undefined` inside
   * a `Placeholder`, while it loads: every section with its settings' names and descriptions
   * from `definitions`, their values as placeholders, and as many fixed rows as each says.
   */
  result: AdminSettingsResult | undefined;
  /**
   * The page's sections, in order. One shows only when it has a setting or a fixed value. Site,
   * with the site banner, comes first unless the app lists a section with its id (`"site"`).
   */
  sections: ReadonlyArray<SettingsSectionInfo>;
  /** The app's name, as the note on values fixed in code says it. */
  appName: string;
  /** Other admin pages, listed under the sections. */
  links?: Array<SettingsNavLink> | undefined;
  linkComponent?: RowLinkComponent | undefined;
  /**
   * The app's admin tool, whose color the current section's icon takes in the page's list,
   * unless the section is about a tool of its own. Without one, the page's accent.
   */
  tool?: SettingsTool | undefined;
  /** @deprecated Pass the admin `tool` instead, so the color is the tool's. A CSS color. */
  accent?: string | undefined;
  /** Where a fixed value's file is in the app's repository. No View source button without it. */
  sourceUrl?: ((file: string) => string) | undefined;
  /** The View source button's icon. Defaults to a code icon. */
  sourceIcon?: ReactNode | undefined;
  /**
   * The app's own drawings of values fixed in code, by the `view` name `defineFixed` gives
   * them. A fixed value without one draws as badges.
   */
  fixedViews?: Readonly<Record<string, ComponentType<{ value: JsonValue }>>> | undefined;
}

/**
 * An app's admin settings page: proposals waiting for a second admin first, then every setting
 * by section, after the constants fixed in code that frame it, and links to other admin pages. The
 * app reads the data and makes the writes; this draws them.
 */
export function SettingsPanel(props: SettingsPanelProps) {
  const { result, sections, editors, ...rest } = props;
  const banner = useShellPage()?.app.banner;
  // The site banner every app has (`defineSettings`): its section and its editor, links checked
  // as the app's `defineApp({ banner })` says.
  const withSite = withSiteSection(sections);
  const withBanner = { [SITE_BANNER_KEY]: siteBannerEditor(siteBannerRules(banner)), ...editors };
  return result ? (
    <LoadedPanel {...rest} sections={withSite} editors={withBanner} result={result} />
  ) : (
    <PlaceholderPanel {...rest} sections={withSite} editors={withBanner} />
  );
}

/** The page before its data is in: what the definitions already say, the rest as placeholders. */
function PlaceholderPanel({
  sections,
  appName,
  links,
  linkComponent,
  tool,
  accent,
  sourceUrl,
  sourceIcon,
  definitions,
}: Omit<SettingsPanelProps, "result">) {
  return (
    <SettingsLayout
      tool={tool}
      accent={accent}
      sections={sections}
      linkComponent={linkComponent}
      links={links}
    >
      {sections.map((section) => {
        const settings = Object.values(definitions).filter(
          (definition) => definition.section === section.id,
        );
        const fixed = section.fixed ?? 0;
        return (
          <Section
            key={section.id}
            id={section.id}
            title={section.label}
            icon={settingsSectionIcon(section)}
            card
            action={fixed > 0 && <FixedCount count={fixed} appName={appName} />}
          >
            {Array.from({ length: fixed }, (_, index) => (
              <SettingsRow
                key={index}
                label={<PlaceholderText width={120} />}
                icon={<LockSimpleIcon size={13} weight="bold" aria-label="Fixed in code" />}
                description={<PlaceholderText width="80%" />}
                value={<PlaceholderText width={160} />}
                caption={<PlaceholderText width={220} />}
                actions={
                  sourceUrl && (
                    <Button
                      size="xs"
                      variant="default"
                      leftSection={sourceIcon ?? <CodeIcon size={14} />}
                    >
                      View source
                    </Button>
                  )
                }
              />
            ))}
            {settings.map((definition) => (
              <SettingsRow
                key={definition.label}
                label={definition.label}
                badges={
                  <SettingBadges tier={definition.tier} isPublic={definition.public ?? false} />
                }
                description={definition.description}
                value={<PlaceholderText width={140} />}
                caption={<PlaceholderText width={100} />}
                actions={
                  <>
                    <Button size="xs" variant="default">
                      {definition.tier === "two-admin" ? "Propose a change" : "Change"}
                    </Button>
                    <ActionsButton actions={() => []} label={`More for ${definition.label}`} />
                  </>
                }
              />
            ))}
          </Section>
        );
      })}
    </SettingsLayout>
  );
}

/** "3 fixed in code", at the end of a section's heading. */
function FixedCount({ count, appName }: { count: number; appName: string }) {
  return (
    <Group gap={4} wrap="nowrap">
      <LockSimpleIcon size={12} color="var(--mantine-color-dimmed)" />
      <Text size="xs" c="dimmed">
        {count} fixed in code
      </Text>
      <HelpTip label="What fixed in code means" size={12}>
        Security-critical values, and values code has to change along with, change only in a deploy.
        They’re shown here so you can see every value that shapes {appName}.
      </HelpTip>
    </Group>
  );
}

function LoadedPanel({
  result,
  sections,
  appName,
  links,
  linkComponent,
  tool,
  accent,
  sourceUrl,
  sourceIcon,
  fixedViews,
  actions,
  definitions,
  person,
  historyHref,
  editors,
  viewerAvatar,
}: SettingsPanelProps & { result: AdminSettingsResult }) {
  const options = useMemo<SettingsPanelOptions>(
    () => ({
      actions,
      definitions,
      viewerEmail: result.viewerEmail,
      person,
      historyHref,
      editors,
      viewerAvatar,
    }),
    [actions, definitions, result.viewerEmail, person, historyHref, editors, viewerAvatar],
  );
  const shown = sections.filter(
    (section) =>
      result.settings.some((setting) => setting.section === section.id) ||
      result.fixed.some((fixed) => fixed.section === section.id),
  );
  const waiting = result.proposals.filter((proposal) => proposal.status === "pending");
  return (
    <SettingsPanelContext.Provider value={options}>
      <SettingsLayout
        tool={tool}
        accent={accent}
        sections={[
          ...(waiting.length > 0 ? [{ ...WAITING, count: waiting.length }] : []),
          ...shown,
        ]}
        linkComponent={linkComponent}
        links={links}
      >
        {waiting.length > 0 && (
          <Section
            id={WAITING.id}
            title="Waiting for approval"
            icon={WAITING.icon}
            iconColor={tintText(WAITING.color)}
          >
            <Stack gap="sm">
              {waiting.flatMap((proposal) => {
                const setting = result.settings.find((item) => item.key === proposal.key);
                return setting
                  ? [
                      <ProposalRow
                        key={proposal.id}
                        proposal={proposal}
                        setting={setting}
                        viewerEmail={result.viewerEmail}
                      />,
                    ]
                  : [];
              })}
            </Stack>
          </Section>
        )}
        {shown.map((section) => (
          <SettingsGroup
            key={section.id}
            section={section}
            result={result}
            appName={appName}
            sourceUrl={sourceUrl}
            sourceIcon={sourceIcon}
            fixedViews={fixedViews}
          />
        ))}
      </SettingsLayout>
    </SettingsPanelContext.Provider>
  );
}

function SettingsGroup({
  section,
  result,
  appName,
  sourceUrl,
  sourceIcon,
  fixedViews,
}: Pick<SettingsPanelProps, "appName" | "sourceUrl" | "sourceIcon" | "fixedViews"> & {
  section: SettingsSectionInfo;
  result: AdminSettingsResult;
}) {
  const { id, label } = section;
  const icon = settingsSectionIcon(section);
  const inSection = result.settings.filter((setting) => setting.section === id);
  // A setting with scopes is a section of its own, its levels rows in one card.
  const settings = inSection.filter((setting) => !setting.levels);
  const scoped = inSection.filter((setting) => setting.levels);
  const fixed = result.fixed.filter((item) => item.section === id);
  const grouped = settings.length > 0 || fixed.length > 0;
  return (
    <>
      {grouped && (
        <SettingsSettings
          id={id}
          label={label}
          icon={icon}
          settings={settings}
          fixed={fixed}
          result={result}
          appName={appName}
          sourceUrl={sourceUrl}
          sourceIcon={sourceIcon}
          fixedViews={fixedViews}
        />
      )}
      {scoped.map((setting, index) => (
        <ScopedSettingCard
          key={setting.key}
          id={!grouped && index === 0 ? id : setting.key}
          setting={setting}
          icon={icon}
          appName={appName}
        />
      ))}
    </>
  );
}

function SettingsSettings({
  id,
  label,
  icon,
  settings,
  fixed,
  result,
  appName,
  sourceUrl,
  sourceIcon,
  fixedViews,
}: Pick<SettingsPanelProps, "appName" | "sourceUrl" | "sourceIcon" | "fixedViews"> & {
  id: string;
  label: string;
  icon: ReturnType<typeof settingsSectionIcon>;
  settings: Array<AdminSettingsResult["settings"][number]>;
  fixed: Array<AdminFixed>;
  result: AdminSettingsResult;
}) {
  return (
    <Section
      id={id}
      title={label}
      icon={icon}
      card
      action={fixed.length > 0 && <FixedCount count={fixed.length} appName={appName} />}
    >
      {fixed.map((item) => (
        <FixedRow
          key={item.label}
          fixed={item}
          sourceUrl={sourceUrl}
          sourceIcon={sourceIcon}
          View={item.view ? fixedViews?.[item.view] : undefined}
        />
      ))}
      {settings.map((setting) => (
        <SettingRow
          key={setting.key}
          setting={setting}
          proposal={
            result.proposals.find(
              (proposal) => proposal.key === setting.key && proposal.status === "pending",
            ) ?? null
          }
        />
      ))}
    </Section>
  );
}

function fixedItems(value: JsonValue): Array<string> {
  return Array.isArray(value)
    ? value.map((item) => (typeof item === "string" ? item : JSON.stringify(item)))
    : [typeof value === "string" ? value : JSON.stringify(value)];
}

/**
 * A constant that only changes in code, drawn by the app's own `View` or as badges, with where
 * it comes from under it.
 */
function FixedRow({
  fixed,
  sourceUrl,
  sourceIcon,
  View,
}: Pick<SettingsPanelProps, "sourceUrl" | "sourceIcon"> & {
  fixed: AdminFixed;
  View: ComponentType<{ value: JsonValue }> | undefined;
}) {
  return (
    <SettingsRow
      label={fixed.label}
      icon={<LockSimpleIcon size={13} weight="bold" aria-label="Fixed in code" />}
      description={fixed.description}
      value={
        View ? (
          <View value={fixed.value} />
        ) : (
          <Group gap={4}>
            {fixedItems(fixed.value).map((item) => (
              <Badge key={item} variant="outline">
                {item}
              </Badge>
            ))}
          </Group>
        )
      }
      caption={
        fixed.caption ?? (
          <span>
            Changes only in code, in <Code fz="xs">{fixed.file}</Code>
          </span>
        )
      }
      actions={
        sourceUrl && (
          <Button
            component="a"
            href={sourceUrl(fixed.file)}
            {...linkAttributes(sourceUrl(fixed.file))}
            size="xs"
            variant="default"
            leftSection={sourceIcon ?? <CodeIcon size={14} />}
          >
            View source
          </Button>
        )
      }
    />
  );
}
