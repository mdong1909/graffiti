// This is separate from the pdf-viewer.ts constant file due to parsing issues during testing.
export const PDF_VIEWER_ERROR_MESSAGES = {
  editor: {
    title: "Configuration Error",
    description:
      "There was an issue rendering some fields, please review the fields and try again.",
  },
  preview: {
    title: "Configuration Error",
    description:
      "Something went wrong while rendering the document, some fields may be missing or corrupted.",
  },
  signing: {
    title: "Configuration Error",
    description:
      "Something went wrong while rendering the document, some fields may be missing or corrupted.",
  },
  default: {
    title: "Configuration Error",
    description:
      "Something went wrong while rendering the document, please try again or contact our support.",
  },
} satisfies Record<string, { title: string; description: string }>;
