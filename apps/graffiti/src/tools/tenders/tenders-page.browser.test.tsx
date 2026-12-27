import { EstateMemberRole } from "@graffiti/shared/records/enums.ts";
import { renderPageInBrowser } from "@graffiti/ui/browser-testing";
import { TimeProvider } from "@graffiti/ui/TimeProvider";
import { Box } from "@mantine/core";
import { unzipSync } from "fflate";
import { describe, expect, it, vi } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser";

import { createAnsweredFate } from "../../client/fate/answer-fate";
import { TeamProvider } from "../../client/team/team-provider";
import { loadExamplePdf, PageWithoutServer } from "../esignature/testing/browser-page";
import { TEAM } from "../esignature/testing/draw-editor";
import { TenderList } from "./tender-list";
import type { TenderRow } from "./views";

type Vendor = TenderRow["vendors"][number];

const makeVendor = (vendor: Pick<Vendor, "id" | "name"> & Partial<Vendor>): Vendor => ({
  vendorId: null,
  email: `${vendor.id}@example.com`,
  isInviteSent: true,
  hasDeclined: false,
  hasBid: false,
  bid: null,
  ...vendor,
});

const LIFTS: TenderRow = {
  id: "lifts",
  title: "Lift maintenance",
  description: "",
  closesAt: "2099-01-31T09:00:00.000Z",
  isClosed: false,
  createdBy: "Ann",
  bidCount: 1,
  activity: [
    { id: "1", kind: "tenders.opened", text: "Ann opened a tender", at: 0 },
    { id: "2", kind: "tenders.declined", text: "Down Example declined to bid", at: 1 },
  ],
  vendors: [
    makeVendor({ id: "up", name: "Up Example", hasBid: true }),
    makeVendor({ id: "down", name: "Down Example", hasDeclined: true }),
    makeVendor({ id: "level", name: "Level Example" }),
  ],
};

const GARDEN: TenderRow = {
  ...LIFTS,
  id: "garden",
  title: "Garden upkeep",
  bidCount: 2,
  closesAt: "2026-01-01T09:00:00.000Z",
  isClosed: true,
  vendors: [
    makeVendor({
      id: "leafy",
      name: "Leafy Example",
      hasBid: true,
      bid: {
        id: "bid_1",
        fileName: "price.pdf",
        size: 1,
        sha256: null,
        uen: "201912345K",
        acraName: "UP EXAMPLE PTE. LTD.",
        acraStatus: "registered",
        submittedAt: "2025-12-31T09:00:00.000Z",
      },
    }),
    makeVendor({
      id: "shady",
      name: "Shady Example",
      hasBid: true,
      bid: {
        id: "bid_2",
        fileName: "price.pdf",
        size: 1,
        sha256: null,
        uen: null,
        acraName: null,
        acraStatus: null,
        submittedAt: "2025-12-31T10:00:00.000Z",
      },
    }),
  ],
};

const drawTenders = async (tenders = [LIFTS, GARDEN]) => {
  const pdf = await loadExamplePdf();

  vi.stubGlobal("fetch", async () => new Response(pdf));

  await renderPageInBrowser(
    <PageWithoutServer
      fate={createAnsweredFate({
        recordTags: () => ({
          id: "tags",
          canEdit: true,
          choices: [{ id: "lift", name: "Lifts", source: "Tender scope", decision: null }],
        }),
        "recordTags.change": ({ applied }) => ({
          id: "tags",
          canEdit: true,
          choices: [{ id: "lift", name: "Lifts", source: "Tender scope", decision: applied }],
        }),
      })}
      address="/tenders"
    >
      <TeamProvider
        team={{
          ...TEAM,
          access: {
            role: EstateMemberRole.AGENT,
            isAdmin: false,
          },
        }}
      >
        <TimeProvider clock={{ timeZone: "UTC" }} renderedAt={0}>
          <Box component="main" p="md">
            <TenderList
              tenders={tenders}
              vendorChoices={[
                { id: "up", name: "Up Example", email: "up@example.com" },
                { id: "down", name: "Down Example", email: "down@example.com" },
                { id: "level", name: "Level Example", email: null },
              ]}
              onChanged={async () => {}}
            />
          </Box>
        </TimeProvider>
      </TeamProvider>
    </PageWithoutServer>,
  );
};

const tileOf = (name: string) => page.getByRole("article", { name });
const panelOf = (name: string) => page.getByRole("dialog", { name });

describe("the tenders page", () => {
  it("shows who has bid and who declined before the deadline, with nothing to open", async () => {
    await drawTenders();
    await tileOf(LIFTS.title).click();

    const rows = panelOf(LIFTS.title).getByRole("listitem");

    await expect.element(rows.filter({ hasText: "Up Example" })).toMatchTextContent(/Bid sent/);
    await expect.element(rows.filter({ hasText: "Down Example" })).toMatchTextContent(/Declined/);
    await expect.element(rows.filter({ hasText: "Level Example" })).toMatchTextContent(/Invited/);
    expect(
      panelOf(LIFTS.title).getByRole("button", { name: "Up Example", exact: true }).query(),
    ).toBeNull();
  });

  it("flags a failed replacement email even when the vendor already bid", async () => {
    await drawTenders([
      {
        ...LIFTS,
        vendors: LIFTS.vendors.map((vendor) => ({ ...vendor, isInviteSent: !vendor.hasBid })),
      },
    ]);
    await tileOf(LIFTS.title).click();
    const panel = panelOf(LIFTS.title);
    await expect.element(panel.getByText(/Email not sent/)).toBeVisible();
    await expect.element(panel.getByText("Up Example")).toBeVisible();
    await expect.element(panel.getByText("Bid sent", { exact: true })).toBeVisible();
  });

  it("lets the creator back out before invalidating a link", async () => {
    await drawTenders();
    await tileOf(LIFTS.title).click();
    const panel = panelOf(LIFTS.title);
    expect(panel.getByRole("button", { name: /Resend Up Example/ }).query()).toBeNull();
    await expect.element(panel.getByText(/1 of 3 vendors have bid/)).toBeVisible();
    expect(panel.getByText(/Awaiting reply/).query()).toBeNull();
    await panel.getByRole("button", { name: "Resend Level Example their invite" }).click();
    const confirm = panelOf("Send a new link?");
    await expect.element(confirm.getByText(/level@example.com/)).toBeVisible();
    await confirm.getByRole("button", { name: "Cancel" }).click();
    await expect.element(panel.getByText("Level Example")).toBeVisible();
  });

  it("opens a closed tender's bid in the panel, and goes back to them all", async () => {
    await drawTenders();
    await tileOf(GARDEN.title).click();

    const panel = panelOf(GARDEN.title);

    await panel.getByText("Leafy Example").click();
    await expect
      .element(panel.getByRole("link", { name: "Download" }))
      .toHaveAttribute("href", "/api/tenders/bids/bid_1");
    await panel.getByRole("button", { name: "All bids" }).click();
    await expect.element(panel.getByText(/price\.pdf/).first()).toBeVisible();
  });

  it("says under Details what has happened to it", async () => {
    await drawTenders();
    await tileOf(LIFTS.title).click();

    const panel = panelOf(LIFTS.title);

    await panel.getByText("Details", { exact: true }).click();
    await expect.element(panel.getByText("Down Example declined to bid")).toBeVisible();
    await panel.getByRole("button", { name: "Edit tags" }).click();
    const tag = panel.getByRole("checkbox", { name: "Lifts" });
    await expect.element(tag).toBeChecked();
    await tag.click();
    await expect.element(tag).not.toBeChecked();
    await panel.getByRole("button", { name: "Reset Lifts" }).click();
    await expect.element(tag).toBeChecked();
  });

  it("saves every bid in one zip, each under its vendor's name", async () => {
    const createObjectURL = vi.spyOn(URL, "createObjectURL");

    await drawTenders();
    await tileOf(GARDEN.title).click();
    await panelOf(GARDEN.title).getByRole("button", { name: "Download all bids" }).click();

    const zip = await vi.waitFor(() => {
      const saved = createObjectURL.mock.calls.find(
        ([data]) => data instanceof Blob && data.type === "application/zip",
      )?.[0];

      if (!(saved instanceof Blob)) {
        throw new Error("Nothing was saved yet");
      }

      return saved;
    });
    const files = unzipSync(new Uint8Array(await zip.arrayBuffer()));

    expect(Object.keys(files)).toEqual(["Leafy Example - price.pdf", "Shady Example - price.pdf"]);
    expect(new TextDecoder().decode(files["Leafy Example - price.pdf"].slice(0, 5))).toBe("%PDF-");
  });

  it("adds vendors from a CSV, and leaves the list alone when a row is wrong", async () => {
    await drawTenders();
    await page.getByRole("button", { name: "New tender" }).click();

    const form = panelOf("New tender");
    const upload = async (text: string) =>
      await userEvent.upload(
        form.element().querySelector<HTMLInputElement>('input[type="file"]')!,
        new File([text], "vendors.csv", { type: "text/csv" }),
      );
    const emails = form.getByRole("textbox", { name: "Vendor email" });

    await upload("Company,Email\nUp Example,up@example.com\nLeafy Example,leafy@example.com\n");
    await expect.element(emails.nth(1)).toHaveValue("leafy@example.com");
    await upload("Down Example,\n");
    await expect.element(form.getByText(/check row 1/)).toBeVisible();
    expect(emails.all()).toHaveLength(2);
  });

  it("changes a vendor's email with the vendor, and keeps one that was typed", async () => {
    await drawTenders();
    await page.getByRole("button", { name: "New tender" }).click();

    const form = page.getByRole("dialog", { name: "New tender" });
    const name = form.getByRole("combobox", { name: "Vendor name" });
    const email = form.getByRole("textbox", { name: "Vendor email" });

    await name.fill("Up Example");
    await expect.element(email).toHaveValue("up@example.com");
    await name.fill("Down Example");
    await expect.element(email).toHaveValue("down@example.com");
    await name.fill("Level Example");
    await expect.element(email).toHaveValue("");

    await email.fill("sales@example.com");
    await name.fill("Up Example");
    await expect.element(email).toHaveValue("sales@example.com");
  });

  it("says which vendor's email is wrong when the browser would take it", async () => {
    await drawTenders();
    await page.getByRole("button", { name: "New tender" }).click();

    const form = panelOf("New tender");

    await form.getByRole("textbox", { name: "Title" }).fill("Roof repair");
    await form.getByLabelText(/^Deadline/).fill("2099-01-31T09:00");
    await form.getByRole("combobox", { name: "Vendor name" }).fill("Up Example");
    await form.getByRole("textbox", { name: "Vendor email" }).fill("up@example.c");
    await form.getByRole("button", { name: "Review tender" }).click();
    await expect.element(form.getByText(/Check Up Example’s email/)).toBeVisible();
  });

  it("closes a new tender on Esc and has what was typed when it's opened again, until it's cancelled", async () => {
    await drawTenders();

    const form = panelOf("New tender");

    await page.getByRole("button", { name: "New tender" }).click();
    await expect.element(form).toBeVisible();
    await userEvent.keyboard("{Escape}");
    await expect.element(form).not.toBeInTheDocument();

    await page.getByRole("button", { name: "New tender" }).click();
    await form.getByRole("textbox", { name: "Title" }).fill("Roof repair");
    await form.getByRole("combobox", { name: "Vendor name" }).fill("Up Example");
    await userEvent.click(document.body, { position: { x: 8, y: 300 }, force: true });
    await expect.element(form).toBeVisible();
    await userEvent.keyboard("{Escape}");
    await expect.element(form).not.toBeInTheDocument();

    await userEvent.keyboard("c");
    await expect.element(form.getByRole("textbox", { name: "Title" })).toHaveValue("Roof repair");
    await expect
      .element(form.getByRole("combobox", { name: "Vendor name" }))
      .toHaveValue("Up Example");
    await form.getByRole("button", { name: "Cancel" }).click();
    await expect.element(form).not.toBeInTheDocument();

    await userEvent.keyboard("c");
    await expect.element(form.getByRole("textbox", { name: "Title" })).toHaveValue("");
  });
});
