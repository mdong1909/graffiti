/** Longer than this between frames is a pause (a hidden tab, a stalled page), which nothing should jump across. */
const PAUSE_SECONDS = 0.25;

/** Runs something that moves, a frame at a time, and nothing at all while it's still. */
export interface FrameLoop extends Disposable {
  /** Starts it, if it's asleep. */
  wake: () => void;
}

/**
 * One loop for everything that moves together. `frame` moves it by `seconds` and draws it, and returns
 * whether it's still moving; once it isn't, the loop sleeps, with no timer, observer, or listener left
 * behind, until `wake`. It also stops while `element` is off screen or the tab is hidden, and carries
 * on from where it was.
 */
export function createFrameLoop(element: Element, frame: (seconds: number) => boolean): FrameLoop {
  let awake = false;
  let onScreen = true;
  let request = 0;
  let last: number | null = null;
  let observer: IntersectionObserver | null = null;

  const sleep = () => {
    awake = false;
    cancelAnimationFrame(request);
    request = 0;
    observer?.disconnect();
    observer = null;
  };
  const tick = (now: number) => {
    const passed = last === null ? 0 : (now - last) / 1000;
    last = now;
    if (frame(passed > PAUSE_SECONDS ? 0 : passed)) {
      request = requestAnimationFrame(tick);
    } else {
      sleep();
    }
  };
  const resume = () => {
    last = null;
    cancelAnimationFrame(request);
    request = requestAnimationFrame(tick);
  };
  return {
    wake() {
      if (awake) {
        return;
      }
      awake = true;
      onScreen = true;
      observer = new IntersectionObserver((entries) => {
        const seen = entries.at(-1)?.isIntersecting ?? true;
        if (seen === onScreen) {
          return;
        }
        onScreen = seen;
        if (seen) {
          resume();
        } else {
          cancelAnimationFrame(request);
        }
      });
      observer.observe(element);
      resume();
    },
    [Symbol.dispose]: sleep,
  };
}
