import { limitWarnings, worstMeter } from "@graffiti/shared/admin/scopes.ts";
import type {
  SettingLimitWarning,
  SettingMeter,
  SettingUsageLevel,
  SettingUsageReport,
} from "@graffiti/shared/admin/scopes.ts";
import type { Action } from "@graffiti/ui/actions";
import { EmptyNote } from "@graffiti/ui/EmptyNote";
import { ListRow } from "@graffiti/ui/ListRow";
import { Notice } from "@graffiti/ui/Notice";
import { RowList } from "@graffiti/ui/RowList";
import { Section } from "@graffiti/ui/Section";
import { Stack } from "@mantine/core";
import { FingerprintIcon, GaugeIcon, WarningIcon } from "@phosphor-icons/react";
import type { ReactElement } from "react";

import { LevelMeters } from "./LevelMeters.tsx";
import { SettingLevelMark } from "./SettingLevelMark.tsx";

export interface AdminUsageProps {
  /** From `settings.usage`, which only admins can read. */
  reports: ReadonlyArray<SettingUsageReport>;
  /** Where a setting's history is in the audit log, for each row's Who changed it. */
  historyHref?: ((key: string) => string) | undefined;
}

/**
 * The admin Usage page's body: the levels near a limit first, then each limit setting with every
 * level's meters against its own use. Usage is admins' alone, so the app shows it only to them.
 */
export function AdminUsage({ reports, historyHref }: AdminUsageProps): ReactElement {
  if (reports.length === 0) {
    return <EmptyNote icon={GaugeIcon}>No limits count their use yet.</EmptyNote>;
  }
  const warnings = limitWarnings(reports);
  return (
    <>
      {warnings.length > 0 ? (
        <Section title="Near a limit" icon={WarningIcon}>
          <RowList bordered>
            {warnings.map((warning) => (
              <WarningRow
                key={levelKey(warning.key, warning)}
                warning={warning}
                historyHref={historyHref}
              />
            ))}
          </RowList>
        </Section>
      ) : null}
      {reports.map((report) => (
        <Section key={report.key} id={`usage-${report.key}`} title={report.label} card>
          {report.levels === null ? (
            <Notice tone="warning">Couldn’t read this limit’s use just now.</Notice>
          ) : (
            <RowList>
              {report.levels.map((level) => (
                <LevelRow
                  key={levelKey(report.key, level)}
                  settingKey={report.key}
                  level={level}
                  historyHref={historyHref}
                />
              ))}
            </RowList>
          )}
        </Section>
      ))}
    </>
  );
}

function levelKey(key: string, { source, subject }: SettingUsageLevel): string {
  return [key, source.scope, source.id ?? "", subject?.id ?? ""].join(":");
}

/** Who a level's use is: the ID under an each row, Everyone at the default, or the level. */
function whose({ source, subject }: SettingUsageLevel): string {
  return subject?.name ?? (source.scope === "default" ? "Everyone" : source.name);
}

function historyActions(
  key: string,
  historyHref: ((key: string) => string) | undefined,
): (() => ReadonlyArray<Action>) | undefined {
  if (!historyHref) {
    return undefined;
  }
  const href = historyHref(key);
  return () => [{ group: "open", label: "Who changed it", icon: FingerprintIcon, href }];
}

function WarningRow({
  warning,
  historyHref,
}: {
  warning: SettingLimitWarning;
  historyHref: ((key: string) => string) | undefined;
}): ReactElement {
  return (
    <ListRow
      href={`#usage-${warning.key}`}
      mark={<SettingLevelMark source={warning.source} />}
      title={whose(warning)}
      summary={warning.label}
      status="limit"
      detail={<InsetMeters meters={[warning.meter]} />}
      actions={historyActions(warning.key, historyHref)}
      label={whose(warning)}
    />
  );
}

function LevelRow({
  settingKey,
  level,
  historyHref,
}: {
  settingKey: string;
  level: SettingUsageLevel;
  historyHref: ((key: string) => string) | undefined;
}): ReactElement {
  const near = worstMeter(level.meters) !== null;
  return (
    <ListRow
      mark={<SettingLevelMark source={level.source} />}
      title={whose(level)}
      summary={level.subject ? level.source.name : (level.source.note ?? undefined)}
      {...(near && { status: "limit" as const })}
      actions={historyActions(settingKey, historyHref)}
      label={whose(level)}
      detail={level.meters.length > 0 ? <InsetMeters meters={level.meters} /> : undefined}
    />
  );
}

/** A level's meters under its row, inset to the row's text. */
function InsetMeters({ meters }: { meters: ReadonlyArray<SettingMeter> }): ReactElement {
  return (
    <Stack px="var(--graffiti-card-padding)" pb="var(--graffiti-row-padding-block)">
      <LevelMeters meters={meters} />
    </Stack>
  );
}
