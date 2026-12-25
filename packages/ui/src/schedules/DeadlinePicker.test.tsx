// @vitest-environment happy-dom
import { deadlinePresets, momentOn } from "@graffiti/shared/schedules/deadline.ts";
import { deviceTimeZone, wallClock } from "@graffiti/shared/time/time.ts";
import { describe, expect, it, vi } from "vite-plus/test";

import { fireEvent, render, screen } from "../testing-library.ts";
import { DeadlinePerson, DeadlinePicker } from "./DeadlinePicker.tsx";

const ZONE = deviceTimeZone();
/** A Wednesday afternoon. */
const NOW = momentOn("2026-12-16", "14:00", ZONE);

describe("DeadlinePicker", () => {
  it("picks a usual time, or another day at the same time", () => {
    vi.useFakeTimers({ toFake: ["Date"], now: NOW });
    const picked: Array<number> = [];
    const friday = deadlinePresets(NOW, ZONE).at(-1) ?? 0;
    render(<DeadlinePicker label="Closes" value={friday} onChange={(at) => picked.push(at)} />);
    expect(screen.getByRole("button", { name: /^Friday, 5/, pressed: true })).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: /^End of day, / }));
    fireEvent.click(screen.getByRole("button", { name: /December 22/ }));
    expect(picked.map((at) => wallClock(at, ZONE)).map(({ date, time }) => [date, time])).toEqual([
      ["2026-12-16", "18:00"],
      ["2026-12-22", "17:00"],
    ]);
    // Yesterday is no time to be done by.
    expect(screen.getByRole("button", { name: /December 15/ }).hasAttribute("disabled")).toBe(true);
  });
});

describe("DeadlinePerson", () => {
  it("says when it is where they are, outside their working hours", () => {
    vi.useFakeTimers({ toFake: ["Date"], now: Date.UTC(2026, 11, 16, 20) });
    const at = Date.UTC(2026, 11, 18, 23);
    const person = { at, face: null, name: "Ada" };
    render(
      <>
        <DeadlinePerson {...person} place="Austin" timeZone="America/Los_Angeles" />
        <DeadlinePerson {...person} place="Berlin" timeZone="Europe/Berlin" />
      </>,
    );
    expect(screen.getByText("Ada, Austin")).toBeTruthy();
    expect(screen.getAllByText("During working hours")).toHaveLength(1);
    expect(screen.getByText(/^Sat /)).toBeTruthy();
  });
});
