import { AppError } from "@graffiti/shared/errors/app-error.ts";

type UploadedFile = {
  type: string;
  arrayBuffer: () => Promise<ArrayBuffer>;
};

export const readPdfUpload = async (file: UploadedFile): Promise<Buffer> => {
  if (file.type !== "application/pdf") {
    throw new AppError("UNSUPPORTED_FILE_TYPE", {
      message: `Unsupported file type: ${file.type}`,
      userMessage: "This file type isn't supported. Please upload a PDF.",
      statusCode: 400,
    });
  }

  return Buffer.from(await file.arrayBuffer());
};
