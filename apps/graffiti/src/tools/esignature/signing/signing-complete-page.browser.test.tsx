import type { TSigningStatus } from "@graffiti/shared/types/signing/recipient-signing.ts";
import { renderInBrowser } from "@graffiti/ui/browser-testing";
import { act } from "react";
import { beforeEach, describe, expect, it, onTestFinished, vi } from "vite-plus/test";
import { page } from "vite-plus/test/browser";

import CompletedSigningPage from "../../../../pages/(recipient)/sign/[token]/complete";
import { SessionProvider } from "../../../client/auth/session";
import { PageWithoutServer } from "../testing/browser-page";

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["setInterval", "clearInterval", "Date"] });
  onTestFinished(() => void vi.useRealTimers());
});

/** The page someone lands on once they have signed, over a server whose status the test sets. */
const drawSignedPage = (signingStatus: TSigningStatus) => {
  const server = { status: signingStatus, checks: 0 };
  let visibility: DocumentVisibilityState = "visible";

  const spy = vi.spyOn(document, "visibilityState", "get").mockImplementation(() => visibility);
  onTestFinished(() => spy.mockRestore());

  vi.stubGlobal("fetch", async () => {
    server.checks += 1;

    return Response.json({ status: server.status });
  });

  renderInBrowser(
    <PageWithoutServer>
      <SessionProvider
        initialSession={null}
        loadSession={async () => null}
        loadTeam={async () => null}
        pathname="/sign/token_1/complete"
      >
        <CompletedSigningPage
          isDocumentAccessValid
          token="token_1"
          title="Lease"
          envelopeItem={{ id: "item_1", envelopeId: "envelope_1", title: "Lease" }}
          signingStatus={signingStatus}
        />
      </SessionProvider>
    </PageWithoutServer>,
  );

  return {
    server,
    wait: async (seconds: number) =>
      await act(async () => await vi.advanceTimersByTimeAsync(seconds * 1000)),
    show: async (next: DocumentVisibilityState) => {
      visibility = next;
      await act(async () => document.dispatchEvent(new Event("visibilitychange")));
    },
  };
};

const download = page.getByRole("button", { name: "Download PDF" });

describe("the page after signing", () => {
  it("asks every 30 seconds while others still have to sign", async () => {
    const { server, wait } = drawSignedPage("PENDING");

    await wait(29);
    expect(server.checks).toBe(0);

    await wait(1);
    expect(server.checks).toBe(1);
  });

  it("asks nothing in a hidden tab, and at once when someone comes back to it", async () => {
    const { server, wait, show } = drawSignedPage("PENDING");

    await show("hidden");
    await wait(3600);
    expect(server.checks).toBe(0);

    server.status = "COMPLETED";
    await show("visible");
    expect(server.checks).toBe(1);
    await expect.element(download).toBeEnabled();
  });

  it("offers the download within a second of the PDF being sealed, then stops asking", async () => {
    const { server, wait } = drawSignedPage("PENDING");

    server.status = "PROCESSING";
    await wait(30);
    await expect.element(download).toBeDisabled();

    server.status = "COMPLETED";
    await wait(1);
    await expect.element(download).toBeEnabled();

    const { checks } = server;

    await wait(3600);
    expect(server.checks).toBe(checks);
  });

  it("stops waiting when a different signer declines", async () => {
    const { server, wait } = drawSignedPage("PENDING");
    server.status = "REJECTED";
    await wait(30);
    await expect.element(page.getByText("A signer declined")).toBeVisible();
    await expect.element(page.getByText("Waiting for others to sign")).not.toBeInTheDocument();
    await expect.element(download).not.toBeInTheDocument();
    await wait(60);
    expect(server.checks).toBe(1);
  });

  it("says a document was cancelled while it was open, then stops asking", async () => {
    const { server, wait, show } = drawSignedPage("PENDING");

    server.status = "CANCELLED";
    await wait(30);
    await expect.element(page.getByText("Document no longer available to sign")).toBeVisible();

    await wait(3600);
    await show("hidden");
    await show("visible");
    expect(server.checks).toBe(1);
  });
});
