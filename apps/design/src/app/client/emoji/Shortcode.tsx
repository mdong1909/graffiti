import type { ReactElement } from "react";

import { parseIconCode } from "../../shared/icon-code.ts";
import { PickedIcon } from "../icons/PickedIcon.tsx";
import { EMOJI_SHORTCODES } from "./emojiData.ts";

/**
 * A shortcode written as text, drawn as what it names: an icon's code (`brand-jira-orange`) as the
 * icon, and GitHub's or Slack's name for an emoji (`fire`) as the emoji, once their names load.
 * Until then, and for a name that's neither, it reads as written, so the server and the first
 * render in the browser agree.
 */
export function Shortcode({ code }: { code: string }): ReactElement {
  return parseIconCode(code) ? <PickedIcon code={code} /> : <StandardEmoji name={code} />;
}

function StandardEmoji({ name }: { name: string }): ReactElement {
  const emoji = EMOJI_SHORTCODES.useValue()?.byName.get(name);
  const text = `:${name}:`;
  return emoji ? (
    <span role="img" aria-label={text} title={text}>
      {emoji}
    </span>
  ) : (
    <>{text}</>
  );
}
