import { expect, it } from "vite-plus/test";
import { page } from "vite-plus/test/browser";

import { Badge } from "./Badge.tsx";
import { renderInBrowser } from "./browser-testing.tsx";
import { ListRow } from "./ListRow.tsx";
import { RowList } from "./RowList.tsx";

it("keeps a status level with the row's button when there's no time, and under a time when there is", async () => {
  renderInBrowser(
    <RowList bordered>
      <ListRow
        title="Placeholder Pools"
        summary="pools@example.com"
        status={<Badge>Declined</Badge>}
        end={<button type="button">Resend</button>}
      />
      <ListRow title="Lift contract" summary="Signed" time="4m" status={<Badge>Completed</Badge>} />
    </RowList>,
  );
  await expect.element(page.getByText("Declined")).toBeVisible();

  expect(Math.abs(findMiddle("Declined") - findMiddle("Resend"))).toBeLessThan(2);
  expect(findMiddle("Completed") - findMiddle("4m")).toBeGreaterThan(10);
});

it("keeps the time at the row's end, and what's open under it at the title's edge, without a mark", async () => {
  renderInBrowser(
    <RowList bordered>
      <ListRow title="Sent" time="9:57 PM" />
      <ListRow title="Created" time="9:58 PM" detail={<div>SHA-256</div>} />
      <ListRow
        mark={<span style={{ width: 28, height: 28 }} />}
        title="Marked"
        time="9:59 PM"
        detail={<div>Under the mark</div>}
      />
    </RowList>,
  );
  await expect.element(page.getByText("Created")).toBeVisible();

  expect(findBox("9:58 PM").right).toBeCloseTo(findBox("9:57 PM").right, 0);
  expect(findBox("9:59 PM").right).toBeCloseTo(findBox("9:57 PM").right, 0);
  expect(findBox("Created").left).toBeCloseTo(findBox("Sent").left, 0);
  expect(findBox("SHA-256").left).toBeCloseTo(findBox("Created").left, 0);
  expect(findBox("Under the mark").left).toBeCloseTo(findBox("Marked").left, 0);
});

const findBox = (text: string) => page.getByText(text).element().getBoundingClientRect();

const findMiddle = (text: string) => {
  const { top, height } = findBox(text);

  return top + height / 2;
};
