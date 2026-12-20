import { APP_DOCUMENT_UPLOAD_SIZE_LIMIT } from '@documenso/lib/constants/app';
import { ErrorCode } from 'react-dropzone';
import type { FileRejection } from 'react-dropzone';
import { match } from 'ts-pattern';

export const buildDropzoneRejectionDescription = (fileRejections: Array<FileRejection>) => {
  const errorCode = fileRejections[0]?.errors[0]?.code;

  return match(errorCode)
    .with(ErrorCode.FileTooLarge, () => `File is larger than ${APP_DOCUMENT_UPLOAD_SIZE_LIMIT}MB`)
    .with(ErrorCode.FileInvalidType, () => 'Only PDF files are allowed')
    .with(ErrorCode.FileTooSmall, () => 'File is too small')
    .with(ErrorCode.TooManyFiles, () => 'Only one file can be uploaded at a time')
    .otherwise(() => 'Unknown error');
};
