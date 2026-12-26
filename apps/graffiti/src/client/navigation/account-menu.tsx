import { formatAvatarUrl } from "@graffiti/shared/utils/avatars.ts";
import { AccountMenu as ShellAccountMenu } from "@graffiti/shell/AccountMenu.tsx";
import { openFeedback } from "@graffiti/shell/feedback/client/index.ts";
import { OPEN_HELP } from "@graffiti/shell/help/index.ts";
import { AccountAvatar } from "@graffiti/ui/AccountAvatar";
import { ShortcutHint } from "@graffiti/ui/ShortcutHint";
import { useHasKeyboard } from "@graffiti/ui/shortcuts";
import { ShortcutTooltip } from "@graffiti/ui/ShortcutTooltip";
import { Menu } from "@mantine/core";
import { ChatCenteredTextIcon, KeyboardIcon, SignOutIcon, UserIcon } from "@phosphor-icons/react";
import { Link } from "@void/react";

import { SEND_FEEDBACK } from "~/tools/feedback/send-feedback";

import { useSession } from "../auth/session";
import { signOut } from "../auth/sign-out";
import { openShortcuts } from "./app-help";

/** The header's avatar, which opens your account, and the menu beside it. */
export const AccountMenu = () => {
  const { user } = useSession();

  const hasKeyboard = useHasKeyboard();

  const name = user.name || user.email;

  return (
    <ShellAccountMenu
      user={{ name, email: user.email }}
      avatar={<AccountAvatar name={name} src={formatAvatarUrl(user.avatarImageId)} size={28} />}
      profileHref="/settings"
      avatarTip={name}
      avatarLabel={`Your account (${name})`}
      // Only the mode is saved (`pages/layout.tsx`), so the whole Appearance panel would forget the rest.
      appearance="theme"
      footer={
        <>
          <ShortcutTooltip shortcut={SEND_FEEDBACK} label={null} position="left">
            <Menu.Item
              leftSection={<ChatCenteredTextIcon size={15} />}
              onClick={() => openFeedback()}
            >
              Send feedback
            </Menu.Item>
          </ShortcutTooltip>
          {hasKeyboard && (
            <Menu.Item
              leftSection={<KeyboardIcon size={15} />}
              rightSection={<ShortcutHint shortcut={OPEN_HELP} />}
              onClick={openShortcuts}
            >
              Keyboard shortcuts
            </Menu.Item>
          )}
          <Menu.Item leftSection={<SignOutIcon size={15} />} onClick={signOut}>
            Sign Out
          </Menu.Item>
        </>
      }
    >
      <Menu.Item component={Link} href="/settings" leftSection={<UserIcon size={15} />}>
        Account
      </Menu.Item>
    </ShellAccountMenu>
  );
};
