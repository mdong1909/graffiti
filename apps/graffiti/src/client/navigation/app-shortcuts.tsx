import { SETTINGS_PAGE_SHORTCUT } from "@graffiti/shared/constants/keyboard-shortcuts.ts";
import { useRouter } from "@void/react";
import { useHotkeys } from "react-hotkeys-hook";

import { useSession } from "~/client/auth/session";
import { toHref } from "~/client/url/href";
import { getVisibleTools } from "~/tools/registry";

/** The keys that open a tool or the settings from any signed-in page, whether or not search is on screen. */
export const AppShortcuts = () => {
  const { team } = useSession();

  return (
    <>
      <Shortcut keys={SETTINGS_PAGE_SHORTCUT} href="/settings" />

      {getVisibleTools(team?.currentTeamRole ?? null).map(
        ({ href, shortcut }) => shortcut && <Shortcut key={href} keys={shortcut} href={href} />,
      )}
    </>
  );
};

const Shortcut = ({ keys, href }: { keys: string; href: string }) => {
  const router = useRouter();

  useHotkeys(keys, () => void router.visit(toHref(href)));

  return null;
};
