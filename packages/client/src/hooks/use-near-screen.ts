import { useEffect, useRef, useState } from "react";

/**
 * Whether an element has come within a screen of being seen, for drawing what costs a lot only then. It stays true
 * afterwards. With `isDrawnAtOnce` it is true from the start, on the server too.
 */
export const useNearScreen = <Target extends Element>(isDrawnAtOnce: boolean) => {
  const ref = useRef<Target>(null);
  const [hasComeNear, setHasComeNear] = useState(isDrawnAtOnce);
  const isNear = isDrawnAtOnce || hasComeNear;

  useEffect(() => {
    const element = ref.current;

    if (isNear || !element) {
      return;
    }

    return watch(element, () => setHasComeNear(true));
  }, [isNear]);

  return { ref, isNear };
};

const waiting = new WeakMap<Element, () => void>();

// One for every element, because a list can have a thousand of them.
let observer: IntersectionObserver | null = null;

const watch = (element: Element, onNear: () => void) => {
  observer ??= new IntersectionObserver(
    (entries) => {
      for (const { target, isIntersecting } of entries) {
        if (isIntersecting) {
          waiting.get(target)?.();
        }
      }
    },
    { rootMargin: "100% 0px" },
  );

  waiting.set(element, onNear);
  observer.observe(element);

  return () => {
    waiting.delete(element);
    observer?.unobserve(element);
  };
};
