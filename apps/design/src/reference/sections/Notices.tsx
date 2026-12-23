import { NEW_BANNER, siteBannerRules } from "@graffiti/shared/admin/banner/banner.ts";
import type { AdminBanner } from "@graffiti/shared/admin/banner/banner.ts";
import { BannerEditor, SiteBanner } from "@graffiti/shell/admin/banner/react.ts";
import { SHARED_CONCEPTS } from "@graffiti/ui/concepts";
import { Notice } from "@graffiti/ui/Notice";
import { RelativeTime } from "@graffiti/ui/RelativeTime";
import { useNow } from "@graffiti/ui/TimeProvider";
import { TurnFoot } from "@graffiti/ui/TurnFoot";
import { Avatar, Paper, Stack, Text } from "@mantine/core";
import {
  ArrowClockwiseIcon,
  ArrowsClockwiseIcon,
  DatabaseIcon,
  LightningIcon,
} from "@phosphor-icons/react";
import { useState } from "react";

import { BANNER_LINKS } from "../../app/shared/banner.ts";
import { Entry, SectionHeader, Variant } from "../Reference.tsx";

/** An action the demo doesn't take anywhere. */
function DemoAction({ children }: { children: string }) {
  return <button type="button">{children}</button>;
}

const DEMO_BANNER: AdminBanner = {
  message: "Deploys pause tonight at 22:00 UTC for the database move.",
  tone: "warning",
  link: { label: "See the plan", href: "/wiki" },
  startsAt: null,
  endsAt: null,
  dismissible: true,
  menuBar: false,
};

// A persistent banner, for a serious issue: no ×, and always in the desktop apps' menu bar.
const PERSISTENT_BANNER: AdminBanner = {
  message: "Sign-in is failing for some people. We’re on it.",
  tone: "danger",
  link: { label: "Status", href: "/status" },
  startsAt: null,
  endsAt: null,
  dismissible: false,
  menuBar: true,
};

const SITE_BANNER = siteBannerRules(BANNER_LINKS);

export function Notices() {
  const [offline, setOffline] = useState(true);
  const [bannerOpen, setBannerOpen] = useState(true);
  const [draft, setDraft] = useState(() => JSON.stringify(NEW_BANNER));
  // Times are offsets from the page's own clock, so the server and the browser agree.
  const now = useNow();
  return (
    <Stack gap={48}>
      <SectionHeader
        title="Notices"
        description="Something worth knowing in a page or a transcript, in one tinted line, and the quiet line under an agent’s turn."
      />

      <Entry
        name="Notice"
        from="@graffiti/ui/Notice"
        purpose="A tinted line in five tones with its icon, an action, and Dismiss, never a colored edge. A retry gets a spinner instead of the icon. banner spans the frame under a header for something about the whole page; the site banner is one. It’s Mantine’s Alert, which the theme draws this way, so a plain Alert with a title (under Feedback) matches it."
      >
        <Variant label="the five tones, with actions and a retry">
          <Stack gap={8} maw={640}>
            <Notice tone="info">
              Codex is signed in as a different account than this thread used.
            </Notice>
            <Notice tone="warning" action={<DemoAction>Compact</DemoAction>}>
              This thread has used 91% of Claude’s context window.
            </Notice>
            <Notice tone="danger" action={<DemoAction>Sign in</DemoAction>}>
              Claude can’t start: the host’s sign-in expired.
            </Notice>
            <Notice tone="positive">Merged 3 commits into main.</Notice>
            <Notice tone="neutral" running>
              Rate limited. Retrying in 8s (attempt 2 of 5).
            </Notice>
          </Stack>
        </Variant>
        <Variant label="a usage limit, once, above the composer">
          <div style={{ maxWidth: 640 }}>
            <Notice
              tone="warning"
              action={<DemoAction>Switch account</DemoAction>}
              onDismiss={() => {}}
            >
              You’ve used 92% of Claude’s 5-hour limit. It resets at 3:40 PM.
            </Notice>
          </div>
        </Variant>
        <Variant label="a person’s face instead of the icon, for a notice about them or what’s theirs">
          <div style={{ maxWidth: 640 }}>
            <Notice
              tone="warning"
              icon={<Avatar name="Maya Okafor" color="initials" size={20} />}
              action={<DemoAction>Host settings</DemoAction>}
            >
              Maya’s MacBook Pro is offline. Its threads pick up where they stopped once it’s back.
            </Notice>
          </div>
        </Variant>
        <Variant label="banner, under a page’s header">
          <Paper withBorder radius="md" style={{ overflow: "hidden" }}>
            {offline ? (
              <Notice
                tone="warning"
                banner
                action={<DemoAction>Host settings</DemoAction>}
                onDismiss={() => setOffline(false)}
              >
                mac-mini went offline{" "}
                <RelativeTime
                  at={now === null ? undefined : now - 2 * 60_000}
                  verb="Went offline"
                  sentence
                />
                . The thread picks up where it stopped once it’s back.
              </Notice>
            ) : (
              <Notice tone="positive" banner action={<DemoAction>Show it again</DemoAction>}>
                Dismissed.
              </Notice>
            )}
            <div style={{ height: 48 }} />
          </Paper>
        </Variant>
      </Entry>

      <Entry
        name="SiteBanner"
        from="@graffiti/shell/admin/banner/react.ts"
        purpose="The site banner every app’s AppFrame draws above the header on every page, from the site.banner setting defineSettings adds. Each app passes only the hosts its links may go to (siteBannerLinks); BannerEditor is the form on the Admin page, with Show in the menu bar for the desktop apps and Persistent for a serious issue, which can’t be dismissed."
      >
        <Variant label="with a link, dismissible">
          {bannerOpen ? (
            <SiteBanner
              rules={SITE_BANNER}
              banner={DEMO_BANNER}
              onDismiss={() => setBannerOpen(false)}
            />
          ) : (
            <DemoAction>Show it again</DemoAction>
          )}
        </Variant>
        <Variant label="persistent, with no ×">
          <SiteBanner rules={SITE_BANNER} banner={PERSISTENT_BANNER} onDismiss={() => {}} />
        </Variant>
        <Variant label="the editor">
          <Paper maw={640} p="md" withBorder>
            <BannerEditor rules={SITE_BANNER} text={draft} onChange={setDraft} error={null} />
          </Paper>
        </Variant>
      </Entry>

      <Entry
        name="TurnFoot"
        from="@graffiti/ui/TurnFoot"
        purpose="One quiet, dimmed line under an agent’s turn: the tokens, a cache miss, a retry, and how long it worked when no StepGroup’s head says so. Never a colored bar; anything that needs the reader is a Notice. Its children end the line, for a page’s own note about the turn."
        props={[["children", "a note at the end of the line, like a landing page’s credit"]]}
      >
        <Variant label="per turn, under its message">
          <TurnFoot
            items={[
              { icon: LightningIcon, label: "112k tokens" },
              { icon: DatabaseIcon, label: "Cache missed twice" },
              { icon: ArrowsClockwiseIcon, label: "Compacted the context" },
            ]}
          />
        </Variant>
        <Variant label="a turn with no steps, after a rate limit">
          <TurnFoot
            items={[
              { icon: SHARED_CONCEPTS.duration.icon, label: "1m 12s" },
              { icon: LightningIcon, label: "48k tokens" },
              { icon: DatabaseIcon, label: "Cache missed once" },
              { icon: ArrowClockwiseIcon, label: "Retried after a 429" },
            ]}
          />
        </Variant>
        <Variant label="ending with a landing page’s credit">
          <TurnFoot items={[{ icon: SHARED_CONCEPTS.duration.icon, label: "3m" }]}>
            <Text component="span" fz="xs" c="dimmed">
              Every change kept in the archive
            </Text>
          </TurnFoot>
        </Variant>
      </Entry>
    </Stack>
  );
}
