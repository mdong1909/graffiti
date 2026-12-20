import { SigningStatus } from '@graffiti/db/enums';
import type { DocumentMeta, Field } from '@graffiti/db/types';
import { PDF_VIEWER_PAGE_SELECTOR } from '@graffiti/lib/constants/pdf-viewer';
import { isTemplateRecipientEmailPlaceholder } from '@graffiti/lib/constants/template';
import type { TRecipientLite } from '@graffiti/lib/types/recipient';
import { extractInitials } from '@graffiti/lib/utils/recipient-formatter';
import { FieldRootContainer } from '@graffiti/ui/components/field/field';
import { SignatureIcon } from '@graffiti/ui/icons/signature';
import { Avatar, AvatarFallback } from '@graffiti/ui/primitives/avatar';
import { Badge } from '@graffiti/ui/primitives/badge';
import { FRIENDLY_FIELD_TYPE } from '@graffiti/ui/primitives/document-flow/types';
import { ElementVisible } from '@graffiti/ui/primitives/element-visible';
import { PopoverHover } from '@graffiti/ui/primitives/popover';
import { Clock, EyeOffIcon } from 'lucide-react';
import { useState } from 'react';

import { getRecipientColorStyles } from '../../lib/recipient-colors';
import { FieldContent } from '../../primitives/document-flow/field-content';

const getRecipientDisplayText = (recipient: { name: string; email: string }) => {
  if (recipient.name && !isTemplateRecipientEmailPlaceholder(recipient.email)) {
    return `${recipient.name} (${recipient.email})`;
  }

  if (recipient.name && isTemplateRecipientEmailPlaceholder(recipient.email)) {
    return recipient.name;
  }

  return recipient.email;
};

export type DocumentField = Field & {
  recipient: Pick<TRecipientLite, 'name' | 'email' | 'signingStatus'>;
};

export type DocumentReadOnlyFieldsProps = {
  fields: Array<DocumentField>;
  documentMeta?: Pick<DocumentMeta, 'dateFormat' | 'timezone'>;

  showFieldStatus?: boolean;

  /**
   * Required if you want to show colors.
   *
   * Can't derive this from the fields because sometimes recipients don't have fields
   * yet.
   */
  recipientIds?: Array<number>;

  /**
   * Whether to show the recipient tooltip.
   *
   * @default false
   */
  showRecipientTooltip?: boolean;

  /**
   * Whether to color code the recipient fields.
   *
   * @default false
   */
  showRecipientColors?: boolean;
};

export const mapFieldsWithRecipients = (
  fields: Array<Field>,
  recipients: Array<TRecipientLite>,
): Array<DocumentField> => {
  return fields.map((field) => {
    const recipient = recipients.find((recipient) => recipient.id === field.recipientId) || {
      id: field.recipientId,
      name: 'Unknown',
      email: 'Unknown',
      signingStatus: SigningStatus.NOT_SIGNED,
    };

    return { ...field, recipient, signature: null };
  });
};

export const DocumentReadOnlyFields = ({
  documentMeta,
  fields,
  recipientIds = [],
  showFieldStatus = true,
  showRecipientTooltip = false,
  showRecipientColors = false,
}: DocumentReadOnlyFieldsProps) => {
  const [hiddenFieldIds, setHiddenFieldIds] = useState<Record<string, boolean>>({});

  const handleHideField = (fieldId: string) => {
    setHiddenFieldIds((prev) => ({ ...prev, [fieldId]: true }));
  };

  return (
    <ElementVisible target={PDF_VIEWER_PAGE_SELECTOR}>
      {fields.map(
        (field) =>
          !hiddenFieldIds[field.secondaryId] && (
            <FieldRootContainer
              field={field}
              key={field.id}
              readonly={true}
              color={showRecipientColors ? getRecipientColorStyles(recipientIds.indexOf(field.recipientId)) : undefined}
            >
              {showRecipientTooltip && (
                <div className="absolute -top-3 -right-3">
                  <PopoverHover
                    trigger={
                      <Avatar className="h-6 w-6 border-2 border-gray-200/50 border-solid transition-colors hover:border-gray-200">
                        <AvatarFallback className="bg-neutral-50 text-gray-400 text-xs">
                          {extractInitials(field.recipient.name || field.recipient.email)}
                        </AvatarFallback>
                      </Avatar>
                    }
                    contentProps={{
                      className: 'relative flex w-fit flex-col p-4 text-sm',
                    }}
                  >
                    {showFieldStatus && (
                      <Badge
                        className="mx-auto mb-1 py-0.5"
                        variant={field.recipient.signingStatus === SigningStatus.SIGNED ? 'default' : 'secondary'}
                      >
                        {field.recipient.signingStatus === SigningStatus.SIGNED ? (
                          <>
                            <SignatureIcon className="mr-1 h-3 w-3" />
                            Signed
                          </>
                        ) : (
                          <>
                            <Clock className="mr-1 h-3 w-3" />
                            Pending
                          </>
                        )}
                      </Badge>
                    )}

                    <p className="text-center font-semibold">
                      <span>{FRIENDLY_FIELD_TYPE[field.type]} field</span>
                    </p>

                    <p className="mt-1 text-center text-muted-foreground text-xs">
                      {getRecipientDisplayText(field.recipient)}
                    </p>

                    <button
                      type="button"
                      className="absolute top-0 right-0 my-1 p-2 focus:outline-none focus-visible:ring-0"
                      onClick={() => handleHideField(field.secondaryId)}
                      title="Hide field"
                    >
                      <EyeOffIcon className="h-3 w-3" />
                    </button>
                  </PopoverHover>
                </div>
              )}

              <FieldContent field={field} documentMeta={documentMeta} />
            </FieldRootContainer>
          ),
      )}
    </ElementVisible>
  );
};
