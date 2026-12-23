/// <reference types="fbtee/ReactTypes.d.ts" />

import { mayHoldRedactedSecret, redactedTextParts } from "@graffiti/shared/redaction.ts";
import { Text, Tooltip } from "@mantine/core";
import { fbs } from "fbtee";
import { useEffect, useState } from "react";
import type { ReactNode } from "react";

import { redactedSecretSize, redactedWord } from "./redactedSecret.ts";

import "./redactedSecret.css";

/**
 * Where a secret was taken out of a thread, as a redaction bar saying what it was: "Redacted
 * Cloudflare API token", or "Redacted" alone in words about them. Copying it gives the plain text
 * it stands for. `RedactedSecretTip` says why it's there.
 */
export function RedactedSecret({
  kind,
  focusable = false,
}: {
  kind?: string | undefined;
  /** Takes focus, for its tip, when it isn't inside a link or a button. */
  focusable?: boolean | undefined;
}) {
  return (
    <span
      data-redacted-secret={redactedSecretSize(kind ?? "")}
      tabIndex={focusable ? 0 : undefined}
    >
      <span>{kind === undefined ? "[redacted]" : "[redacted: "}</span>
      <i data-word={redactedWord()} aria-hidden="true" />
      {kind}
      {kind !== undefined && <span>]</span>}
    </span>
  );
}

/**
 * How many secrets were taken out of a thread, as the same bar, linking to the first (`href`, its
 * permalink), or only saying so without one, as in a row that's a link. `more` says the count is of what's loaded so far.
 */
export function RedactedCount({
  count,
  more = false,
  href,
}: {
  count: number;
  more?: boolean | undefined;
  href?: string | undefined;
}) {
  const shown = more ? `${count}+` : String(count);
  const words = (
    <>
      <i data-word="" aria-hidden="true" />
      {shown}
      <Text span inherit visibleFrom="sm">
        {" "}
        <fbt desc="After the count of secrets taken out of a thread, on its header: 3 redacted">
          redacted
        </fbt>
      </Text>
    </>
  );
  return href === undefined ? (
    <span
      data-redacted-secret=""
      role="img"
      aria-label={fbs(
        [fbs.param("count", shown), " redacted secrets"],
        "Names the count of secrets taken out of a thread, in its row in a list",
      )}
    >
      {words}
    </span>
  ) : (
    <a
      data-redacted-secret=""
      href={href}
      aria-label={fbs(
        [fbs.param("count", shown), " redacted secrets, go to the first"],
        "Names the link over a thread that counts the secrets taken out of it and goes to the first",
      )}
    >
      {words}
    </a>
  );
}

/**
 * Plain text from a thread, with a bar wherever a secret was removed. `<Markdown redacted>`,
 * `<CodeBlock>` and `<DiffBlock>` draw their own. Anything but a string is drawn as it is, so a
 * component that takes text or elements can pass either.
 */
export function RedactedText({
  text,
  focusable,
}: {
  text: ReactNode;
  focusable?: boolean | undefined;
}): ReactNode {
  if (typeof text !== "string" || !mayHoldRedactedSecret(text)) {
    return text;
  }
  return redactedTextParts(text).map((part, index) =>
    "secret" in part ? (
      <RedactedSecret key={index} kind={part.secret} focusable={focusable} />
    ) : (
      part.text
    ),
  );
}

function isElement(target: EventTarget): target is Element {
  return "closest" in target;
}

/** The bar under the pointer or taking focus, inside a shadow root too. */
function barAt(event: Event): HTMLElement | null {
  const target = event.composedPath()[0];
  return target && isElement(target) ? target.closest<HTMLElement>("[data-redacted-secret]") : null;
}

/**
 * The tip for every removed secret on the page, mounted once by the app. Bars in Markdown and in
 * highlighted code are plain HTML, so one listener finds the one pointed at or focused. It listens
 * to moves because moving within a shadow root sends nothing else out of it.
 */
export function RedactedSecretTip() {
  const [bar, setBar] = useState<HTMLElement | null>(null);
  useEffect(() => {
    const onReach = (event: Event) => setBar(barAt(event));
    const onLeave = () => setBar(null);
    document.addEventListener("focusin", onReach);
    document.addEventListener("focusout", onLeave);
    document.addEventListener("pointermove", onReach, { passive: true });
    document.addEventListener("pointerdown", onReach, { passive: true });
    document.documentElement.addEventListener("pointerleave", onLeave);
    return () => {
      document.removeEventListener("focusin", onReach);
      document.removeEventListener("focusout", onLeave);
      document.removeEventListener("pointermove", onReach);
      document.removeEventListener("pointerdown", onReach);
      document.documentElement.removeEventListener("pointerleave", onLeave);
    };
  }, []);
  return bar ? (
    <Tooltip
      key="tip"
      target={bar}
      opened
      label={fbs(
        "Bastion removed it before the session left the computer",
        "Tooltip on the black bar in a thread's text where a secret, such as an API token, was taken out",
      )}
    />
  ) : null;
}
