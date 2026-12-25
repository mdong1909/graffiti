// @vitest-environment happy-dom
import { createFileUploads } from "@graffiti/shared/upload/fileUploads.ts";
import type { SendFileUpload } from "@graffiti/shared/upload/fileUploads.ts";
import { describe, expect, it } from "vite-plus/test";

import { render, screen } from "./testing-library.ts";
import { UploadNotice } from "./UploadNotice.tsx";

const lease = new File(["lease"], "lease.pdf");
const notes = new File(["notes"], "notes.txt");

const sendPdfs: SendFileUpload = async (file) =>
  file.name.endsWith(".pdf") ? null : "Only PDFs can be uploaded";

describe("UploadNotice", () => {
  it("draws nothing until there is a file", () => {
    render(<UploadNotice uploads={createFileUploads({ send: sendPdfs })} />);

    expect(screen.queryByRole("status")).toBeNull();
  });

  it("can't be dismissed while a file is going, only canceled", () => {
    const uploads = createFileUploads({ send: () => new Promise(() => {}) });

    void uploads.add([lease]);
    render(<UploadNotice uploads={uploads} />);

    expect(screen.getByRole("status").textContent).toBe("Uploading 1 file");
    expect(screen.queryByRole("button", { name: "Dismiss" })).toBeNull();

    screen.getByRole("button", { name: "Cancel lease.pdf" }).click();

    expect(uploads.list).toEqual([]);
  });

  it("says why a file failed, and offers to send only that one again", async () => {
    const uploads = createFileUploads({ send: sendPdfs });

    await uploads.add([lease, notes]);
    render(<UploadNotice uploads={uploads} />);

    expect(screen.getByRole("status").textContent).toBe("Couldn’t upload 1 of 2 files");
    expect(screen.getByText("Only PDFs can be uploaded")).not.toBeNull();
    expect(screen.getByRole("button", { name: "Retry notes.txt" })).not.toBeNull();
    expect(screen.queryByRole("button", { name: "Retry lease.pdf" })).toBeNull();
  });
});
