import { assert, expect, it, onTestFinished, vi } from "vite-plus/test";
import { page } from "vite-plus/test/browser";

import { renderInBrowser } from "./browser-testing.tsx";
import { EstateWordmark } from "./EstateWordmark.tsx";
import { FloweringLogo } from "./FloweringWordmark.tsx";

it("grows the crown and adds buds as the pull deepens, then reverses as the finger moves back", async () => {
  const surface = await drawPhone();
  const width = () => surface.querySelector("[data-crown]")?.getBoundingClientRect().width ?? 0;
  const buds = () => surface.querySelectorAll("[data-bud]").length;
  touch(surface, "touchstart", 100);
  expect(touch(surface, "touchmove", 150)).toBe(true);
  await expect.poll(width).toBeGreaterThan(0);
  const small = width();
  const logo = surface.querySelector("h1 svg");
  const initialLeft = logo?.getBoundingClientRect().left ?? 0;
  expect(buds()).toBe(0);
  touch(surface, "touchmove", 510);
  await expect.poll(buds).toBeGreaterThan(6);
  expect(width()).toBeGreaterThan(small * 2);
  const blooms = Array.from(
    surface.querySelectorAll("[data-bud]"),
    (bud) => bud.getBoundingClientRect().bottom,
  );
  const letters = logo?.querySelector("g")?.getBoundingClientRect();
  expect(letters?.left).toBeGreaterThan(initialLeft);
  expect(Math.max(...blooms)).toBeLessThan(letters?.top ?? 0);
  touch(surface, "touchmove", 150);
  await expect.poll(buds).toBe(0);
  expect(width()).toBeCloseTo(small);
  touch(surface, "touchcancel");
  await expect.poll(width).toBe(0);
});

it("signals full bloom just once per pull even after backing up and crossing it again", async () => {
  const surface = await drawPhone();
  const pulses: number[] = [];
  const vibrate = vi.spyOn(navigator, "vibrate").mockImplementation((duration) => {
    pulses.push(Number(duration));
    return true;
  });
  onTestFinished(() => vibrate.mockRestore());
  touch(surface, "touchstart", 100);
  touch(surface, "touchmove", 680);
  expect(pulses).toEqual([]);
  touch(surface, "touchmove", 690);
  await expect.poll(() => surface.querySelector("[data-bloomed]")).not.toBeNull();
  touch(surface, "touchmove", 230);
  touch(surface, "touchmove", 730);
  touch(surface, "touchend");
  expect(pulses).toEqual([10]);
  touch(surface, "touchstart", 100);
  touch(surface, "touchmove", 710);
  expect(pulses).toEqual([10, 10]);
  touch(surface, "touchcancel");
});

it("keeps full bloom open for two seconds, then snaps back without another touch and says so", async () => {
  let snaps = 0;
  const surface = await drawPhone(390, false, () => {
    snaps += 1;
  });
  touch(surface, "touchstart", 100);
  touch(surface, "touchmove", 710);
  const crown = () => surface.querySelector("[data-bloomed]")?.getBoundingClientRect().width ?? 0;
  await expect.poll(crown).toBeGreaterThan(0);
  vi.useFakeTimers({
    toFake: [
      "performance",
      "requestAnimationFrame",
      "cancelAnimationFrame",
      "setTimeout",
      "clearTimeout",
    ],
  });
  try {
    touch(surface, "touchend");
    await vi.advanceTimersByTimeAsync(1950);
    expect(crown()).toBeGreaterThan(100);
    expect(snaps).toBe(0);
    await vi.advanceTimersByTimeAsync(450);
  } finally {
    vi.useRealTimers();
  }
  await expect.poll(() => surface.querySelector("[data-tree]")).toBeNull();
  expect(snaps).toBe(1);
});

it("doesn't say it snapped back after a pull that stops short of full bloom", async () => {
  let snaps = 0;
  const surface = await drawPhone(390, false, () => {
    snaps += 1;
  });
  touch(surface, "touchstart", 100);
  touch(surface, "touchmove", 510);
  await expect.poll(() => surface.querySelector("[data-tree]")).not.toBeNull();
  touch(surface, "touchend");
  await expect.poll(() => surface.querySelector("[data-tree]")).toBeNull();
  expect(snaps).toBe(0);
});

it("keeps the same tree during a pull and changes its visitors on the next pull", async () => {
  const surface = await drawPhone();
  const tree = () => surface.querySelector("[data-tree]")?.getAttribute("data-tree");
  touch(surface, "touchstart", 100);
  touch(surface, "touchmove", 210);
  await expect.poll(tree).toBeTruthy();
  const first = tree();
  touch(surface, "touchmove", 510);
  await expect.poll(() => surface.querySelectorAll("[data-bud]").length).toBeGreaterThan(6);
  expect(tree()).toBe(first);
  touch(surface, "touchend");
  touch(surface, "touchstart", 100);
  touch(surface, "touchmove", 510);
  await expect.poll(() => tree() && tree() !== first).toBe(true);
  touch(surface, "touchend");
  await expect.poll(tree).toBeUndefined();
});

it("flies a bird to its perch and takes a bee between open cherry blossoms", () => {
  const { container } = renderInBrowser(<FloweringLogo growth={{ tree: "Cherry", depth: 1 }} />);
  const root = document.documentElement;
  const previous = root.dataset.graffitiMotion;
  root.dataset.graffitiMotion = "full";
  onTestFinished(() => {
    if (previous === undefined) {
      delete root.dataset.graffitiMotion;
    } else {
      root.dataset.graffitiMotion = previous;
    }
  });
  const bird = container.querySelector("[data-bird]");
  const bee = container.querySelector("[data-bee]");
  assert(bird);
  assert(bee);
  const animations = container.getAnimations({ subtree: true });
  const seek = (time: number) => {
    for (const animation of animations) {
      animation.pause();
      animation.currentTime = time;
    }
  };
  const distanceToPerch = () => new DOMMatrix(getComputedStyle(bird).transform).e;
  seek(150);
  expect(distanceToPerch()).toBeGreaterThan(15);
  seek(820);
  expect(distanceToPerch()).toBeCloseTo(0);
  const first = bee.getBoundingClientRect().x;
  seek(1800);
  expect(distanceToPerch()).toBeCloseTo(0);
  expect(bee.getBoundingClientRect().x).toBeGreaterThan(first);
});

it("leaves upward swipes, horizontal swipes and pinches to the browser", async () => {
  const surface = await drawPhone();
  for (const [y, x, count] of [
    [20, 100, 1],
    [120, 200, 1],
    [250, 100, 2],
  ] as const) {
    touch(surface, "touchstart", 100);
    expect(touch(surface, "touchmove", y, x, count)).toBe(false);
    touch(surface, "touchend");
  }
  expect(surface.querySelector("[data-tree]")).toBeNull();
});

it("waits for a clear direction but leaves an upward swipe alone even if it reverses", async () => {
  const surface = await drawPhone();
  touch(surface, "touchstart", 150);
  touch(surface, "touchmove", 110);
  expect(touch(surface, "touchmove", 250)).toBe(false);
  touch(surface, "touchend");
  touch(surface, "touchstart", 150);
  expect(touch(surface, "touchmove", 151, 102)).toBe(false);
  expect(touch(surface, "touchmove", 250)).toBe(true);
  touch(surface, "touchcancel");
});

it("counts only the part of a continuous pull after the page scrolls to the top", async () => {
  const surface = await drawPhone();
  surface.style.height = "50px";
  surface.style.overflowY = "auto";
  surface.scrollTop = 25;
  expect(surface.scrollTop).toBe(25);
  touch(surface, "touchstart", 100);
  expect(touch(surface, "touchmove", 135)).toBe(false);
  surface.scrollTop = 0;
  touch(surface, "touchmove", 360);
  touch(surface, "touchmove", 400, 100, 1, false);
  await expect.poll(() => surface.querySelector("[data-tree]")).not.toBeNull();
  expect(surface.querySelector("[data-bud]")).toBeNull();
  touch(surface, "touchmove", 710, 100, 1, false);
  await expect.poll(() => surface.querySelectorAll("[data-bud]").length).toBeGreaterThan(6);
  touch(surface, "touchcancel");
});

it("accepts a pull a pixel from the top without taking touches from fields", async () => {
  const surface = await drawPhone();
  surface.style.height = "50px";
  surface.style.overflowY = "auto";
  surface.scrollTop = 1;
  const input = document.createElement("textarea");
  surface.append(input);
  touch(input, "touchstart", 100);
  expect(touch(input, "touchmove", 180)).toBe(false);
  touch(input, "touchend");
  expect(surface.scrollTop).toBe(1);
  touch(surface, "touchstart", 100);
  expect(touch(surface, "touchmove", 180)).toBe(true);
  expect(surface.scrollTop).toBe(0);
  touch(surface, "touchcancel");
});

it("leaves pulls alone on a wide screen", async () => {
  const container = await drawPhone(1024);
  touch(container, "touchstart", 100);
  expect(touch(container, "touchmove", 240)).toBe(false);
});

it("respects reduced motion on phones", async () => {
  const surface = await drawPhone(390, true);
  touch(surface, "touchstart", 100);
  expect(touch(surface, "touchmove", 240)).toBe(false);
});

const drawPhone = async (width = 390, reduced = false, onSnapBack = () => {}) => {
  await page.viewport(width, 844);
  const match = window.matchMedia.bind(window);
  vi.stubGlobal("matchMedia", (query: string) =>
    match(
      !reduced && query.includes("prefers-reduced-motion")
        ? "not all"
        : query.replace("(pointer: coarse)", "(min-width: 1px)"),
    ),
  );
  const { container } = renderInBrowser(<EstateWordmark onSnapBack={onSnapBack} />);
  if (width <= 640 && !reduced) {
    await expect.poll(() => container.querySelector("[data-pull-ready]")).not.toBeNull();
  }
  return container;
};

const touch = (
  target: HTMLElement,
  type: string,
  y = 0,
  x = 100,
  count: number = 1,
  cancelable = true,
) => {
  const touches = Array.from(
    { length: count },
    (_, identifier) => new Touch({ identifier, target, clientX: x, clientY: y }),
  );
  const event = new TouchEvent(type, { touches, cancelable, bubbles: true });
  target.dispatchEvent(event);
  return event.defaultPrevented;
};
