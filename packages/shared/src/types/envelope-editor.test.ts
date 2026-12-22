import { describe, expect, it } from "vite-plus/test";

import { DocumentStatus } from "../records/enums.ts";
import { DEFAULT_EDITOR_CONFIG, getEditorConfigForStatus } from "./envelope-editor.ts";

describe("getEditorConfigForStatus", () => {
  it("leaves a sent document with a preview and, while it is out for signing, its settings", () => {
    const pending = getEditorConfigForStatus(DEFAULT_EDITOR_CONFIG, DocumentStatus.PENDING);
    const completed = getEditorConfigForStatus(DEFAULT_EDITOR_CONFIG, DocumentStatus.COMPLETED);

    for (const config of [pending, completed]) {
      expect(config).toMatchObject({
        general: {
          allowConfigureEnvelopeTitle: false,
          allowUploadAndRecipientStep: false,
          allowAddFieldsStep: false,
          allowPreviewStep: true,
        },
        actions: {
          allowContents: false,
          allowDeletion: false,
        },
        envelopeItems: null,
        recipients: null,
      });
    }

    expect(pending.settings).not.toBeNull();
    expect(completed.settings).toBeNull();
  });
});
