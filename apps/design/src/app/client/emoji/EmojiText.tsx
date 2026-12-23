// @ts-nocheck -- it reads records, and there is no server to type them yet

import { ShellExtra } from "@graffiti/shell/ShellExtra.tsx";
import { Fragment } from "react";

import { EmojiImage } from "../../tools/emoji/EmojiImage.tsx";
import { useCompanyEmoji } from "../../tools/emoji/useCompanyEmoji.ts";

import classes from "./EmojiText.module.css";

/** `:name:` shortcodes in running text. */
const SHORTCODE = /(:[a-z0-9_-]+:)/g;

/**
 * Text with each company emoji's shortcode drawn as the emoji, its image before its name
 * (`[img] :party:`), so a line about an emoji shows which one. A shortcode that isn't a shown
 * company emoji (deleted, hidden, or renamed since) stays plain text. It never holds up what
 * it's in: the server, the catalog's first load, and a catalog that can't be read show the text as
 * it is, so a page doesn't need the catalog in its snapshot.
 */
export function EmojiText({ text }: { text: string }) {
  return (
    <ShellExtra name="Emoji in text" fallback={text}>
      <Emojified text={text} />
    </ShellExtra>
  );
}

function Emojified({ text }: { text: string }) {
  const { byShortcode } = useCompanyEmoji();
  return text.split(SHORTCODE).map((part, index) => {
    const entry = index % 2 === 1 ? byShortcode.get(part) : undefined;
    return entry ? (
      <Fragment key={index}>
        <EmojiImage emoji={entry} alt="" className={classes.image} />
        {part}
      </Fragment>
    ) : (
      part
    );
  });
}
