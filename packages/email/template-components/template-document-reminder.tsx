import { RecipientRole } from '@graffiti/db/enums';
import { RECIPIENT_ROLES_DESCRIPTION } from '@graffiti/lib/constants/recipient-roles';
import { match } from 'ts-pattern';

import { Button, Section, Text } from '../components';
import { TemplateDocumentImage } from './template-document-image';

export interface TemplateDocumentReminderProps {
  recipientName: string;
  documentName: string;
  signDocumentLink: string;
  assetBaseUrl: string;
  role: RecipientRole;
}

export const TemplateDocumentReminder = ({
  recipientName,
  documentName,
  signDocumentLink,
  assetBaseUrl,
  role,
}: TemplateDocumentReminderProps) => {
  const { actionVerb } = RECIPIENT_ROLES_DESCRIPTION[role];

  return (
    <>
      <TemplateDocumentImage className="mt-6" assetBaseUrl={assetBaseUrl} />

      <Section>
        <Text className="mx-auto mb-0 max-w-[80%] text-center font-semibold text-foreground text-lg">
          Reminder: Please {actionVerb.toLowerCase()} your document
          <br />"{documentName}"
        </Text>

        <Text className="my-1 text-center text-base text-muted-foreground">Hi {recipientName},</Text>

        <Text className="my-1 text-center text-base text-muted-foreground">
          {match(role)
            .with(RecipientRole.SIGNER, () => <>Continue by signing the document.</>)
            .with(RecipientRole.VIEWER, () => <>Continue by viewing the document.</>)
            .with(RecipientRole.APPROVER, () => <>Continue by approving the document.</>)
            .with(RecipientRole.CC, () => '')
            .with(RecipientRole.ASSISTANT, () => <>Continue by assisting with the document.</>)
            .exhaustive()}
        </Text>

        <Section className="mt-8 mb-6 text-center">
          <Button
            className="inline-flex items-center justify-center rounded-lg bg-primary px-6 py-3 text-center font-medium text-primary-foreground text-sm no-underline"
            href={signDocumentLink}
          >
            {match(role)
              .with(RecipientRole.SIGNER, () => <>Sign Document</>)
              .with(RecipientRole.VIEWER, () => <>View Document</>)
              .with(RecipientRole.APPROVER, () => <>Approve Document</>)
              .with(RecipientRole.CC, () => '')
              .with(RecipientRole.ASSISTANT, () => <>Assist Document</>)
              .exhaustive()}
          </Button>
        </Section>
      </Section>
    </>
  );
};

export default TemplateDocumentReminder;
