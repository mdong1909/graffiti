// @vitest-environment happy-dom
import type { MomentRange } from "@graffiti/shared/time/momentRange.ts";
import { useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";

import { act, fireEvent, render, screen, within } from "./testing-library.ts";
import { TimeProvider } from "./TimeProvider.tsx";
import { TimeRangePicker } from "./TimeRangePicker.tsx";

const NOW = Date.UTC(2026, 11, 18, 15, 5);
const DAY = 24 * 60 * 60_000;

// Once drawn, times are in the machine's own zone, so days and typed times are expected in that.

/** A page's requests, kept for 30 days, over what its state says. */
function Requests({ start = "1d" }: { start?: "1h" | "1d" | "30d" | "90d" | MomentRange }) {
  const [range, setRange] = useState(start);
  return (
    <TimeProvider clock={{ timeZone: "UTC" }} renderedAt={NOW}>
      <TimeRangePicker
        presets={["1h", "1d", "30d", "90d"]}
        quick={["1h", "1d"]}
        initial="1d"
        exact="times"
        value={range}
        onChange={setRange}
        kept={{ days: 30 }}
        compare={{ on: true, onChange: () => {} }}
      />
      <output>
        {typeof range === "string"
          ? range
          : [range.from, range.before].map((at) => new Date(at).toISOString()).join(" ")}
      </output>
    </TimeProvider>
  );
}

const state = () => screen.getByRole("status").textContent;
const press = (name: string) => fireEvent.click(screen.getByRole("button", { name }));
const panel = () => within(screen.getByRole("dialog"));
const button = (name: string) => panel().getByRole<HTMLButtonElement>("button", { name });
const type = (field: string, value: string) =>
  fireEvent.change(panel().getByLabelText(field), { target: { value } });

beforeEach(() => {
  vi.useFakeTimers({ now: NOW });
});
afterEach(() => {
  vi.useRealTimers();
});

describe("TimeRangePicker", () => {
  it("applies a pasted start and a typed end together, and closes", () => {
    render(<Requests />);
    press("Pick an exact range");
    type("Start", "2026-12-14T09:12:31Z");
    type("End", "Dec 15, 10:04 AM");
    expect(state()).toBe("1d");
    fireEvent.click(button("Apply"));
    expect(state()).toBe(`2026-12-14T09:12:31.000Z ${new Date(2026, 11, 15, 10, 4).toISOString()}`);
    expect(screen.queryByRole("dialog")).toBeNull();
    press("Back to last day");
    expect(state()).toBe("1d");
  });

  it("keeps the start it opened with as the clock goes on", () => {
    render(<Requests start="1h" />);
    press("Pick an exact range");
    act(() => {
      vi.advanceTimersByTime(2 * 60_000);
    });
    type("End", "2026-12-18T15:06:00Z");
    fireEvent.click(button("Apply"));
    expect(state()).toBe("2026-12-18T14:05:00.000Z 2026-12-18T15:06:00.000Z");
  });

  it("says why a start can't be used, and applies nothing", () => {
    render(<Requests />);
    press("Pick an exact range");
    for (const [start, why] of [
      ["sometime", "Not a time"],
      ["Oct 2", "Only kept for 30 days"],
      ["now", "Starts after it ends"],
    ] as const) {
      type("Start", start);
      expect(panel().getByText(why)).toBeTruthy();
      expect(button("Apply").disabled).toBe(true);
    }
  });

  it("covers whole days picked in the month, to the end of the last one", () => {
    render(<Requests />);
    press("Pick an exact range");
    fireEvent.click(button("Dec 9"));
    fireEvent.click(button("Dec 3"));
    expect(state()).toBe(
      `${new Date(2026, 11, 3).toISOString()} ${new Date(2026, 11, 10).toISOString()}`,
    );
  });

  it("locks what's no longer kept", () => {
    render(<Requests />);
    press("Pick an exact range");
    expect(button("Last 90 days").disabled).toBe(true);
    expect(button("Last 30 days").disabled).toBe(false);
    fireEvent.click(button("Previous month"));
    expect(button("Nov 17").disabled).toBe(true);
    expect(button("Nov 18").disabled).toBe(false);
    expect(button("Previous month").disabled).toBe(true);
  });

  it("can't compare with a time before anything was kept, and says so", () => {
    render(<Requests start={{ from: NOW - 20 * DAY, before: NOW }} />);
    fireEvent.click(screen.getByRole("button", { name: /^Nov 28/ }));
    expect(
      panel().getByText("The 20 days before go back further than the 30 days kept."),
    ).toBeTruthy();
    expect(panel().getByRole<HTMLInputElement>("switch").disabled).toBe(true);
  });

  it.each([
    ["1d", 30, ["Dec 18"]],
    ["7d", 30, ["Dec 12", "Dec 13", "Dec 14", "Dec 15", "Dec 16", "Dec 17", "Dec 18"]],
    // Everything there is, the oldest day included, when that's less than was asked for.
    ["7d", 3, ["Dec 15", "Dec 16", "Dec 17", "Dec 18"]],
    ["7d", 0, ["Dec 18"]],
  ] as const)("lights the days of the last %s, with %i days kept", (value, days, lit) => {
    render(
      <TimeProvider clock={{ timeZone: "UTC" }} renderedAt={NOW}>
        <TimeRangePicker
          presets={["1d", "7d"]}
          initial="7d"
          exact="days"
          value={value}
          onChange={() => {}}
          kept={{ days }}
        />
      </TimeProvider>,
    );
    press("Pick an exact range");
    const pressed = panel()
      .getAllByRole("button", { name: /^Dec \d+$/, pressed: true })
      .map((day) => day.getAttribute("aria-label"));
    expect(pressed).toEqual(lit);
  });
});
