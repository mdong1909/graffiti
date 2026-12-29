import { KeyboardContext } from "@graffiti/client/keyboard.ts";
import { usePhone } from "@graffiti/client/phone.ts";
import { AppHeader } from "@graffiti/shell/AppHeader.tsx";
import { TabBar, TabBarLink } from "@graffiti/shell/TabBar.tsx";
import { useState } from "react";
import type { FocusEvent } from "react";

import { ColorSchemeButton } from "../../../components/color-scheme-button";
import { PhonePreview } from "../../../components/phone-preview";
import { findTool, TOOLS } from "../../../tools";
import { IssueInbox } from "./issue-inbox";
import { PhoneKeyboard } from "./phone-keyboard";

import classes from "./phone-typing.module.css";

/** An open issue in the app's shell on a phone, with a drawn keyboard that comes up for its fields. */
export const PhoneTyping = () => {
  const isPhone = usePhone();

  if (isPhone === null) {
    return null;
  }

  return isPhone ? (
    <Phone />
  ) : (
    <PhonePreview href="/tools/issues/typing" title="Writing an update" />
  );
};

const Phone = () => {
  const [isKeyboardOpen, setIsKeyboardOpen] = useState(false);
  const tool = findTool("issues");

  const onFocus = ({ target }: FocusEvent) => {
    if (target.matches("textarea, input:not([type=file])")) {
      setIsKeyboardOpen(true);
    }
  };

  // A computer's buttons take the focus when pressed, which a phone's keyboard stays open for.
  const onBlur = ({ target, relatedTarget }: FocusEvent) => {
    if (!target.closest("form")?.contains(relatedTarget)) {
      setIsKeyboardOpen(false);
    }
  };

  return (
    <KeyboardContext value={isKeyboardOpen}>
      <div className={classes.window} data-keyboard={isKeyboardOpen || undefined}>
        <div className={classes.screen} onFocus={onFocus} onBlur={onBlur}>
          <div className={classes.header}>
            <AppHeader
              app={{ name: "Graffiti" }}
              brand={<img src="/favicon.svg" alt="" width={28} height={28} />}
              tool={
                tool
                  ? { ...tool, name: () => tool.name, description: () => tool.description }
                  : undefined
              }
              end={<ColorSchemeButton />}
            />
          </div>
          <main className={classes.main}>
            <IssueInbox startsAt={42} />
          </main>
          {!isKeyboardOpen && (
            <TabBar aria-label="Main">
              {TOOLS.filter(({ isTab }) => isTab).map(({ slug, href, name, icon, color }) => (
                <TabBarLink key={slug} href={href} name={name} icon={icon} color={color} />
              ))}
            </TabBar>
          )}
        </div>
        {isKeyboardOpen && (
          <PhoneKeyboard
            onDone={() => {
              if (document.activeElement instanceof HTMLElement) {
                document.activeElement.blur();
              }
            }}
          />
        )}
      </div>
    </KeyboardContext>
  );
};
