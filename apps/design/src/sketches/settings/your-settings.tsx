import { formatDate } from "@graffiti/shared/utils/format-date.ts";
import { ListRow } from "@graffiti/ui/ListRow";
import { RowList } from "@graffiti/ui/RowList";
import { Section } from "@graffiti/ui/Section";
import { SettingsRow } from "@graffiti/ui/SettingsRow";
import { Avatar, Button, Group, PasswordInput, Stack } from "@mantine/core";
import {
  LockSimpleIcon,
  SignatureIcon,
  SignInIcon,
  UserIcon,
  UsersThreeIcon,
} from "@phosphor-icons/react";
import { useState } from "react";

import { ACCOUNT, ACCOUNT_TEAMS, NAME_SETTING } from "../../estate/settings/account";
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
  <SettingsPage title="Your settings" sections={SECTIONS}>
    <Section id="profile" title="Profile" icon={UserIcon} card>
      <SettingsRow
        label="Picture"
        value={<Avatar name={ACCOUNT.name} color="initials" size={32} />}
        actions={
          <Button variant="default" size="xs">
            Upload…
          </Button>
        }
      />
      <SavedSetting setting={NAME_SETTING} />
      <SettingsRow
        label="Email"
        description="You sign in with it. It can’t be changed here."
        value={ACCOUNT.email}
      />
      <SettingsRow
        label="Signature"
        description="Filled in for you when you sign."
        value={<SignatureIcon size={40} aria-label="Your signature" />}
        actions={
          <Button variant="default" size="xs">
            Change…
          </Button>
        }
      />
    </Section>
    <Section id="teams" title="Teams" icon={UsersThreeIcon}>
      <RowList bordered>
        {ACCOUNT_TEAMS.map((team) => (
          <ListRow
            key={team.name}
            mark={<Avatar name={team.name} color="initials" size={28} />}
            title={team.name}
            summary={team.role}
          />
        ))}
      </RowList>
    </Section>
    <Section id="security" title="Security" icon={LockSimpleIcon} card>
      <PasswordRow />
      <SettingsRow
        label="Two-factor authentication"
        description="Asks for a code from your phone when you sign in or sign a document."
        value="Off"
        actions={
          <Button variant="default" size="xs">
            Turn on…
          </Button>
        }
      />
      <SettingsRow
        label="Passkeys"
        description="Sign in with your fingerprint, face or a security key."
        value={ACCOUNT.passkeys.join(", ")}
        actions={
          <Button variant="default" size="xs">
            Manage…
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
              Manage…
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
            Manage…
          </Button>
        }
      />
    </Section>
  </SettingsPage>
);

const PasswordRow = () => {
  const [isEditing, setIsEditing] = useState(false);

  return (
    <SettingsRow
      label="Password"
      value="Set"
      caption={`Last changed on ${formatDate(ACCOUNT.passwordChangedAt)}`}
      actions={
        !isEditing && (
          <Button variant="default" size="xs" onClick={() => setIsEditing(true)}>
            Change…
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
  { id: "teams", label: "Teams", icon: UsersThreeIcon },
  { id: "security", label: "Security", icon: LockSimpleIcon },
  { id: "access", label: "Signed in", icon: SignInIcon },
];
