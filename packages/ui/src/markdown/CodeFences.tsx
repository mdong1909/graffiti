import { Suspense, lazy, useLayoutEffect, useState, useSyncExternalStore } from "react";
import type { ReactNode, RefObject } from "react";
import { createPortal } from "react-dom";

import { isDiagramFence } from "./codeFences.ts";
import type { CodeFence } from "./codeFences.ts";

const NO_SLOTS: ReadonlyArray<HTMLElement> = [];

// Pierre's code views load only for a page with a fence. Until they have, the fence's placeholder
// holds its place (the server's render of it, or its plain code), so the fallback draws nothing.
const CodeBlock = lazy(() =>
  import("./CodeBlock.tsx").then((module) => ({ default: module.CodeBlock })),
);
const DiagramBlock = lazy(() =>
  import("./DiagramBlock.tsx").then((module) => ({ default: module.DiagramBlock })),
);

/** The fence placeholders under `host`, kept as one array until they change. */
function createSlots(host: RefObject<HTMLElement | null>) {
  let slots = NO_SLOTS;
  return {
    subscribe: (onChange: () => void) => {
      const root = host.current;
      if (!root) {
        return () => {};
      }
      const observer = new MutationObserver(onChange);
      observer.observe(root, { childList: true, subtree: true });
      return () => observer.disconnect();
    },
    read: (): ReadonlyArray<HTMLElement> => {
      const found = host.current
        ? [...host.current.querySelectorAll<HTMLElement>("[data-graffiti-code]")]
        : [];
      if (found.length !== slots.length || found.some((slot, index) => slot !== slots[index])) {
        slots = found.length === 0 ? NO_SLOTS : found;
      }
      return slots;
    },
  };
}

/**
 * A container of its own inside a placeholder, for the block's portal. Words owns the placeholder
 * and may rewrite what's in it, so the block never renders into it directly: React would then try
 * to remove nodes Words already took away. If Words drops the container, it goes back in.
 */
function FenceSlot({
  slot,
  children,
}: {
  slot: HTMLElement;
  /** The block, given the container it renders into. */
  children: (live: HTMLElement) => ReactNode;
}) {
  const [live] = useState(() => {
    const element = document.createElement("div");
    element.dataset.fenceLive = "";
    return element;
  });
  useLayoutEffect(() => {
    const attach = () => {
      if (live.parentNode !== slot) {
        // `appendChild`, not `append`: Void's env types bring the Workers types into an app's browser
        // code by design, and their `Element.append` takes no nodes.
        // oxlint-disable-next-line unicorn/prefer-dom-node-append
        slot.appendChild(live);
      }
    };
    attach();
    const observer = new MutationObserver(attach);
    observer.observe(slot, { childList: true });
    return () => {
      observer.disconnect();
      live.remove();
    };
  }, [live, slot]);
  return createPortal(children(live), live);
}

/**
 * Mounts a `<CodeBlock>` (or a `<DiagramBlock>`, for Mermaid) into each fence placeholder
 * `codeFences.ts` rendered under `host`, once the page has hydrated. The placeholder's own HTML
 * stays until the block has drawn. Fences
 * are named in the address by their title, or by their key (`code-1x9k2a`), which follows their
 * code, so a link keeps working while the code is the same, whatever else the page holds.
 */
export function CodeFences({
  host,
  fences,
}: {
  host: RefObject<HTMLElement | null>;
  fences: ReadonlyMap<string, CodeFence>;
}) {
  const [store] = useState(() => createSlots(host));
  const slots = useSyncExternalStore(store.subscribe, store.read, () => NO_SLOTS);
  return slots.map((slot, index) => {
    const key = slot.dataset.graffitiCode ?? "";
    const fence = fences.get(key);
    if (!fence) {
      return null;
    }
    const block = fence.name ?? fence.title ?? `code-${key}`;
    return (
      <FenceSlot key={`${index}-${key}`} slot={slot}>
        {(live) => {
          const onDrawn = () => {
            live.setAttribute("data-drawn", "");
            // A Markdown rendered later reads only placeholders still as the server sent them.
            slot.removeAttribute("data-ssr");
          };
          return (
            <Suspense fallback={null}>
              {isDiagramFence(fence) ? (
                <DiagramBlock
                  contents={fence.contents}
                  lang={fence.lang}
                  name={fence.name}
                  title={fence.title}
                  id={key}
                  block={block}
                  onDrawn={onDrawn}
                />
              ) : (
                <CodeBlock {...fence} block={block} onDrawn={onDrawn} />
              )}
            </Suspense>
          );
        }}
      </FenceSlot>
    );
  });
}
