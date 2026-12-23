import {
  BANNER_LINK_LABEL_MAX,
  BANNER_MESSAGE_MAX,
  BANNER_TONES,
  NEW_BANNER,
  fromLocalInput,
  localZone,
  toLocalInput,
} from "@graffiti/shared/admin/banner/banner.ts";
import type {
  AdminBanner,
  BannerTone,
  SiteBannerRules,
} from "@graffiti/shared/admin/banner/banner.ts";
import { Badge } from "@graffiti/ui/Badge";
import { ControlNote } from "@graffiti/ui/ControlNote";
import {
  Group,
  Paper,
  SegmentedControl,
  Stack,
  Switch,
  Text,
  TextInput,
  Textarea,
} from "@mantine/core";
import { LockSimpleIcon } from "@phosphor-icons/react";
import { useState } from "react";

import { SiteBanner } from "./SiteBanner.tsx";

const TONE_LABELS: Record<BannerTone, string> = {
  info: "Info",
  warning: "Warning",
  danger: "Danger",
};

/** The editor's JSON as a banner, or null for none or anything it can't read. */
function readDraft(rules: SiteBannerRules, text: string): AdminBanner | null {
  try {
    const parsed = rules.settingSchema.safeParse(JSON.parse(text));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

/**
 * The site banner's editor on the admin page: the banner's fields, Show in the menu bar and
 * Persistent (which locks the menu bar on), and a preview of it as pages will show it. Works on the setting row's JSON text, so saving, the reason and the event log stay
 * the row's. `siteBannerEditor` registers it with the settings panel.
 */
export function BannerEditor({
  rules,
  text,
  onChange,
  error,
}: {
  rules: SiteBannerRules;
  text: string;
  onChange: (text: string) => void;
  error: string | null;
}) {
  // The fields as typed: a half-written banner doesn't pass the schema, so it isn't read back.
  const [draft, setDraft] = useState<AdminBanner | null>(() => readDraft(rules, text));
  const [linkLabel, setLinkLabel] = useState(draft?.link?.label ?? "");
  const [linkHref, setLinkHref] = useState(draft?.link?.href ?? "");

  const update = (next: AdminBanner | null) => {
    setDraft(next);
    onChange(JSON.stringify(next));
  };
  const updateLink = (label: string, href: string) => {
    setLinkLabel(label);
    setLinkHref(href);
    if (draft) {
      update({ ...draft, link: label.trim() || href.trim() ? { label, href: href.trim() } : null });
    }
  };

  return (
    <Stack gap="xs">
      <Switch
        label="Show a banner"
        checked={draft !== null}
        onChange={(event) =>
          update(
            event.currentTarget.checked
              ? {
                  ...NEW_BANNER,
                  link: linkLabel || linkHref ? { label: linkLabel, href: linkHref } : null,
                }
              : null,
          )
        }
      />
      {draft && (
        <>
          <Textarea
            size="xs"
            label="Message"
            description="One line. Write links as [label](/path) or [label](https://…)."
            autosize
            minRows={1}
            maxLength={BANNER_MESSAGE_MAX + 50}
            value={draft.message}
            onChange={(event) =>
              update({ ...draft, message: event.currentTarget.value.replaceAll(/[\r\n]+/gu, " ") })
            }
          />
          <Stack gap={4}>
            <Text size="xs" fw={500}>
              Tone
            </Text>
            <SegmentedControl
              size="xs"
              w="fit-content"
              value={draft.tone}
              disabled={!draft.dismissible}
              onChange={(tone) => {
                const next = BANNER_TONES.find((each) => each === tone);
                if (next) {
                  update({ ...draft, tone: next });
                }
              }}
              data={BANNER_TONES.map((tone) => ({ value: tone, label: TONE_LABELS[tone] }))}
            />
            {!draft.dismissible && (
              <Group>
                <Badge icon={<LockSimpleIcon />}>Danger while persistent</Badge>
              </Group>
            )}
          </Stack>
          <Group gap="xs" align="start" grow>
            <TextInput
              size="xs"
              label="Link text"
              description="Optional, shown after the message."
              maxLength={BANNER_LINK_LABEL_MAX}
              value={linkLabel}
              onChange={(event) => updateLink(event.currentTarget.value, linkHref)}
            />
            <TextInput
              size="xs"
              label="Link URL"
              description={`A ${rules.app ? `${rules.app} ` : ""}path or an https:// URL.`}
              value={linkHref}
              onChange={(event) => updateLink(linkLabel, event.currentTarget.value)}
            />
          </Group>
          <Group gap="xs" align="start" grow>
            <TextInput
              size="xs"
              type="datetime-local"
              label="Starts"
              description={`Leave empty to start immediately. ${localZone()}.`}
              value={toLocalInput(draft.startsAt)}
              onChange={(event) =>
                update({ ...draft, startsAt: fromLocalInput(event.currentTarget.value) })
              }
            />
            <TextInput
              size="xs"
              type="datetime-local"
              label="Ends"
              description={`Leave empty for no end. ${localZone()}.`}
              value={toLocalInput(draft.endsAt)}
              onChange={(event) =>
                update({ ...draft, endsAt: fromLocalInput(event.currentTarget.value) })
              }
            />
          </Group>
          <Group gap={8} wrap="nowrap" align="flex-start">
            <Switch
              size="xs"
              label="Show in the menu bar"
              description="Puts a mark on the desktop apps’ menu bar icon."
              checked={draft.menuBar}
              disabled={!draft.dismissible}
              onChange={(event) => update({ ...draft, menuBar: event.currentTarget.checked })}
            />
            {!draft.dismissible && <Badge icon={<LockSimpleIcon />}>On while persistent</Badge>}
          </Group>
          <Group gap={8} wrap="nowrap" align="flex-start">
            <Switch
              size="xs"
              color="red"
              label="Persistent"
              description="Can’t be dismissed, on any page or in the menu bar."
              checked={!draft.dismissible}
              onChange={(event) => {
                const persistent = event.currentTarget.checked;
                // Persistent always shows in the menu bar; turning it off leaves that on.
                update({
                  ...draft,
                  dismissible: !persistent,
                  // Persistent is always the strongest tone; turning it off leaves the tone as it is.
                  tone: persistent ? "danger" : draft.tone,
                  menuBar: persistent || draft.menuBar,
                });
              }}
            />
            <Badge tone="danger" icon={<LockSimpleIcon />}>
              Serious issues
            </Badge>
          </Group>
          {draft.message.trim() && (
            <Stack gap={4}>
              <Text size="xs" fw={500}>
                Preview
              </Text>
              <Paper withBorder radius="md" style={{ overflow: "hidden" }}>
                <SiteBanner
                  rules={rules}
                  banner={{ ...draft, message: draft.message.trim() }}
                  onDismiss={() => {}}
                />
              </Paper>
            </Stack>
          )}
        </>
      )}
      <ControlNote size="xs">{error}</ControlNote>
    </Stack>
  );
}
