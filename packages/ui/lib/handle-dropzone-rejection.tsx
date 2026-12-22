import { getDocumentUploadSizeLimit } from "@graffiti/shared/constants/app.ts";
import { ErrorCode } from "react-dropzone";
import type { FileRejection } from "react-dropzone";
import { match } from "ts-pattern";

export const buildDropzoneRejectionDescription = (fileRejections: Array<FileRejection>) => {
  const errorCode = fileRejections[0]?.errors[0]?.code;

  return match(errorCode)
    .with(ErrorCode.FileTooLarge, () => `File is larger than ${getDocumentUploadSizeLimit()}MB`)
    .with(ErrorCode.FileInvalidType, () => "Only PDF files are allowed")
    .with(ErrorCode.FileTooSmall, () => "File is too small")
    .with(ErrorCode.TooManyFiles, () => "Only one file can be uploaded at a time")
    .otherwise(() => "Unknown error");
};
