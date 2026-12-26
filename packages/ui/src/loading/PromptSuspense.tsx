import { useHydrated } from "@graffiti/client/useHydrated.ts";
import { startTransition, Suspense, use, useEffect, useState } from "react";
import type { ReactNode } from "react";

interface PromptSuspenseProps {
  fallback: ReactNode;
  /**
   * How long a transition that brings this in, such as following a link, leaves the screen as it
   * was before `fallback` shows. It has to be the same promise each time React tries again. Only
   * for a transition: anything else would blank the page around it.
   */
  patience?: Promise<void> | undefined;
  children: ReactNode;
}

/**
 * A `Suspense` that shows `children` the moment they're ready. React keeps a fallback on screen for
 * at least 300 ms, however soon the content is there, so once it shows, the content is drawn a
 * second time in a transition, which React doesn't hold back. Content that waits again after it
 * has shown gets the fallback as in any `Suspense`.
 */
export function PromptSuspense({ fallback, patience, children }: PromptSuspenseProps) {
  const [isDrawnAgain, setIsDrawnAgain] = useState(false);
  const [isShown, setIsShown] = useState(false);

  const firstFallback = isDrawnAgain ? (
    <KeepScreen />
  ) : (
    <Patient patience={patience}>
      {fallback}
      <OnMount onMount={() => startTransition(() => setIsDrawnAgain(true))} />
    </Patient>
  );

  return (
    <Suspense key={isDrawnAgain ? "again" : "first"} fallback={isShown ? fallback : firstFallback}>
      {children}
      <OnMount onMount={() => setIsShown(true)} />
    </Suspense>
  );
}

function Patient({ patience, children }: Pick<PromptSuspenseProps, "patience" | "children">) {
  if (patience) {
    use(patience);
  }
  return children;
}

/**
 * A fallback that never finishes drawing, which leaves what to show to the boundary around it, or
 * in a transition to what's on screen already.
 */
export function KeepScreen() {
  // The server draws a large boundary's fallback too, and would wait for this one for ever.
  return useHydrated() ? use(NEVER) : null;
}

const NEVER = new Promise<never>(() => {});

function OnMount({ onMount }: { onMount: () => void }) {
  // oxlint-disable-next-line react/exhaustive-deps -- once
  useEffect(onMount, []);
  return null;
}
