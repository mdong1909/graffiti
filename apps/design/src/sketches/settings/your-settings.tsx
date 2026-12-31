import { formatPhoneText } from "@graffiti/shared/phone.ts";
import { formatDate } from "@graffiti/shared/utils/format-date.ts";
import { AccountAvatar } from "@graffiti/ui/AccountAvatar";
import { AiAppsSection } from "@graffiti/ui/ai-apps/AiAppsSection";
import { Section } from "@graffiti/ui/Section";
import { SettingsRow } from "@graffiti/ui/SettingsRow";
import { useTimeClock } from "@graffiti/ui/TimeProvider";
import { Button, Group, PasswordInput, Stack } from "@mantine/core";
import {
  LockSimpleIcon,
  SignatureIcon,
  SignInIcon,
  SparkleIcon,
  UserIcon,
} from "@phosphor-icons/react";
import { useState } from "react";

import { ACCOUNT, NAME_SETTING } from "../../estate/settings/account";
import { AI_ADDRESS, AI_APPS } from "../../estate/settings/ai-apps";
import { SavedSetting } from "../../estate/settings/saved-setting";
import { SettingsPage } from "../../estate/settings/settings-page";
import type { SketchInfo } from "../sketch";

export const sketch: SketchInfo = {
  title: "Your settings",
  summary: "Gravity’s page: each row says how things stand, and a form opens only when you ask.",
  tradeOff: "You see your whole account at once, but a password change is one click further away.",
  status: "approved",
  order: 2,
};

export const Sketch = () => (
  <SettingsPage title="Your settings" scope="you" sections={SECTIONS}>
    <Section id="profile" title="Profile" icon={UserIcon} card>
      <SettingsRow
        label="Picture"
        value={<AccountAvatar name={ACCOUNT.name} size={32} />}
        actions={
          <Button variant="default" size="xs">
            Upload
          </Button>
        }
      />
      <SavedSetting setting={NAME_SETTING} />
      <SettingsRow
        label="Email"
        description="To change your sign-in email, ask an admin to send a link to the new address."
        value={ACCOUNT.email}
      />
      <SettingsRow
        label="WhatsApp"
        description="For the estate’s admins to reach you."
        value={formatPhoneText(ACCOUNT.whatsappNumber)}
        actions={
          <Button variant="default" size="xs">
            Change
          </Button>
        }
      />
      <SettingsRow
        label="Signature"
        description="Filled in for you when you sign."
        value={<SignatureIcon size={40} aria-label="Your signature" />}
        actions={
          <Button variant="default" size="xs">
            Change
          </Button>
        }
      />
    </Section>
    <Section id="security" title="Security" icon={LockSimpleIcon} card>
      <PasswordRow />
      <SettingsRow
        label="Two-factor authentication"
        description="Asks for a code from your phone when you sign in or sign a document."
        value="Off"
        actions={
          <Button variant="default" size="xs">
            Turn on
          </Button>
        }
      />
      <SettingsRow
        label="Passkeys"
        description="Sign in with your fingerprint, face or a security key."
        value={ACCOUNT.passkeys.join(", ")}
        actions={
          <Button variant="default" size="xs">
            Manage
          </Button>
        }
      />
    </Section>
    <Section id="access" title="Signed in" icon={SignInIcon} card>
      <SettingsRow
        label="Where you’re signed in"
        value={`${ACCOUNT.sessionCount} devices`}
        caption="Last active today"
        actions={
          <>
            <Button variant="subtle" color="gray" size="xs">
              See activity
            </Button>
            <Button variant="default" size="xs">
              Manage
            </Button>
          </>
        }
      />
      <SettingsRow
        label="Linked accounts"
        description="Other accounts you can sign in with."
        value={ACCOUNT.linkedAccounts.join(", ")}
        actions={
          <Button variant="default" size="xs">
            Manage
          </Button>
        }
      />
    </Section>
    <OwnAiApps />
  </SettingsPage>
);

const OwnAiApps = () => {
  const [apps, setApps] = useState(() =>
    AI_APPS.flatMap(({ person, ...app }) => (person === ACCOUNT.name ? [app] : [])),
  );

  return (
    <AiAppsSection
      isOn
      address={AI_ADDRESS}
      apps={apps}
      onDisconnect={async (id) => setApps((every) => every.filter((app) => app.id !== id))}
    />
  );
};

const PasswordRow = () => {
  const { timeZone } = useTimeClock();
  const [isEditing, setIsEditing] = useState(false);

  return (
    <SettingsRow
      label="Password"
      value="Set"
      caption={`Last changed on ${formatDate(ACCOUNT.passwordChangedAt, { timeZone })}`}
      actions={
        !isEditing && (
          <Button variant="default" size="xs" onClick={() => setIsEditing(true)}>
            Change
          </Button>
        )
      }
      detail={
        isEditing && (
          <Stack gap="md">
            <PasswordInput label="Current password" />
            <PasswordInput label="New password" />
            <PasswordInput label="New password again" />
            <Group gap={8} justify="flex-end">
              <Button variant="default" size="xs" onClick={() => setIsEditing(false)}>
                Cancel
              </Button>
              <Button size="xs" onClick={() => setIsEditing(false)}>
                Save
              </Button>
            </Group>
          </Stack>
        )
      }
    />
  );
};

const SECTIONS = [
  { id: "profile", label: "Profile", icon: UserIcon },
  { id: "security", label: "Security", icon: LockSimpleIcon },
  { id: "access", label: "Signed in", icon: SignInIcon },
  { id: "ai-apps", label: "AI apps", icon: SparkleIcon },
];
