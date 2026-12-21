import { DocumentDistributionMethod, DocumentStatus, EnvelopeType } from '@graffiti/db/enums';
import { useCurrentEnvelopeEditor } from '@graffiti/lib/client-only/providers/envelope-editor-provider';
import { useCurrentOrganisation } from '@graffiti/lib/client-only/providers/organisation';
import { AppError } from '@graffiti/lib/errors/app-error';
import { extractDocumentAuthMethods } from '@graffiti/lib/utils/document-auth';
import { getContentsMissingImages, resolveEnvelopeContentLimits } from '@graffiti/lib/utils/envelope-content';
import { hasOverlappingFields } from '@graffiti/lib/utils/fields-overlap';
import { logger } from '@graffiti/lib/utils/logger';
import { parseOneOf } from '@graffiti/lib/utils/one-of';
import { getRecipientsWithMissingFields } from '@graffiti/lib/utils/recipients';
import { zEmail } from '@graffiti/lib/utils/zod';
import { DocumentSendEmailMessageHelper } from '@graffiti/ui/components/document/document-send-email-message-helper';
import { Alert, AlertDescription, AlertTitle } from '@graffiti/ui/primitives/alert';
import { Button } from '@graffiti/ui/primitives/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@graffiti/ui/primitives/dialog';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@graffiti/ui/primitives/form/form';
import { Input } from '@graffiti/ui/primitives/input';
import { SpinnerBox } from '@graffiti/ui/primitives/spinner';
import { Tabs, TabsList, TabsTrigger } from '@graffiti/ui/primitives/tabs';
import { Textarea } from '@graffiti/ui/primitives/textarea';
import { Tooltip, TooltipContent, TooltipTrigger } from '@graffiti/ui/primitives/tooltip';
import { useToast } from '@graffiti/ui/primitives/use-toast';
import { useRouter } from '@void/react';
import { AnimatePresence, motion } from 'framer-motion';
import { AlertTriangleIcon, InfoIcon } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useFateClient } from 'react-fate';
import { useForm } from 'react-hook-form';
import { match } from 'ts-pattern';
import * as z from 'zod';

import { EnvelopeIdView } from '~/client/envelope/views';
import { unwrapMutation } from '~/client/fate/unwrap-mutation';
import { toHref } from '~/client/href';
import { useCurrentTeam } from '~/providers/team';
import { getDistributeErrorMessage } from '~/utils/toast-error-messages';
import { zodFormResolver } from '~/utils/zod-form-resolver';

export type EnvelopeDistributeDialogProps = {
  onDistribute?: () => Promise<void>;
  documentRootPath: string;
  trigger?: React.ReactNode;
};

const ZEnvelopeDistributeFormSchema = z.object({
  meta: z.object({
    emailReplyTo: z.preprocess((val) => (val === '' ? undefined : val), zEmail().optional()),
    subject: z.string(),
    message: z.string(),
    distributionMethod: z.nativeEnum(DocumentDistributionMethod).optional().default(DocumentDistributionMethod.EMAIL),
  }),
});

export type TEnvelopeDistributeFormSchema = z.infer<typeof ZEnvelopeDistributeFormSchema>;

export const EnvelopeDistributeDialog = ({
  trigger,
  documentRootPath,
  onDistribute,
}: EnvelopeDistributeDialogProps) => {
  const organisation = useCurrentOrganisation();

  const { envelope, syncEnvelope, isAutosaving, autosaveError } = useCurrentEnvelopeEditor();

  const { toast } = useToast();
  const router = useRouter();
  const [isOpen, setIsOpen] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);

  const fate = useFateClient();
  const team = useCurrentTeam();

  const form = useForm<TEnvelopeDistributeFormSchema>({
    defaultValues: {
      meta: {
        emailReplyTo: envelope.documentMeta?.emailReplyTo || undefined,
        subject: envelope.documentMeta?.subject ?? '',
        message: envelope.documentMeta?.message ?? '',
        distributionMethod: envelope.documentMeta?.distributionMethod || DocumentDistributionMethod.EMAIL,
      },
    },
    resolver: zodFormResolver<TEnvelopeDistributeFormSchema>(ZEnvelopeDistributeFormSchema),
  });

  const {
    handleSubmit,
    setValue,
    watch,
    formState: { isSubmitting },
  } = form;

  const distributionMethod = watch('meta.distributionMethod');

  const recipientsWithIndex = useMemo(
    () =>
      envelope.recipients.map((recipient, index) => ({
        ...recipient,
        index,
      })),
    [envelope.recipients],
  );

  const recipientsMissingSignatureFields = useMemo(
    () => getRecipientsWithMissingFields(recipientsWithIndex, envelope.fields),
    [recipientsWithIndex, envelope.fields],
  );

  /**
   * List of recipients who must have an email due to having auth enabled.
   */
  const recipientsMissingRequiredEmail = useMemo(() => {
    return recipientsWithIndex.filter((recipient) => {
      const auth = extractDocumentAuthMethods({
        documentAuth: envelope.authOptions,
        recipientAuth: recipient.authOptions,
      });

      return (auth.recipientAccessAuthRequired || auth.recipientActionAuthRequired) && !recipient.email;
    });
  }, [recipientsWithIndex, envelope.authOptions]);

  /**
   * Whether any fields significantly overlap each other. This is surfaced as a
   * non-blocking warning since overlapping fields still allow sending, but can
   * complicate the signing process or cause fields to behave unexpectedly.
   */
  const hasOverlappingEnvelopeFields = useMemo(
    () =>
      hasOverlappingFields(
        envelope.fields.map((field) => ({
          id: field.id,
          envelopeItemId: field.envelopeItemId,
          page: field.page,
          positionX: Number(field.positionX),
          positionY: Number(field.positionY),
          width: Number(field.width),
          height: Number(field.height),
        })),
      ),
    [envelope.fields],
  );

  const contentsMissingImages = useMemo(() => getContentsMissingImages(envelope.contents), [envelope.contents]);

  // An envelope can exceed the plan's content limit without being edited, e.g.
  // after the plan was lowered, so it is reported here rather than failing the send.
  const contentLimits = useMemo(
    () =>
      resolveEnvelopeContentLimits(
        envelope.contents.map((content) => content.contentMeta.type),
        organisation.organisationClaim,
      ),
    [envelope.contents, organisation.organisationClaim],
  );

  const invalidEnvelopeCode = useMemo(() => {
    if (recipientsMissingSignatureFields.length > 0) {
      return 'MISSING_SIGNATURES';
    }

    if (envelope.recipients.length === 0) {
      return 'MISSING_RECIPIENTS';
    }

    if (recipientsMissingRequiredEmail.length > 0) {
      return 'MISSING_REQUIRED_EMAIL';
    }

    if (contentsMissingImages.length > 0) {
      return 'MISSING_CONTENT_IMAGES';
    }

    if (contentLimits.isContentLimitExceeded) {
      return 'ENVELOPE_CONTENT_LIMIT_EXCEEDED';
    }

    if (contentLimits.isImageLimitExceeded) {
      return 'ENVELOPE_CONTENT_IMAGE_LIMIT_EXCEEDED';
    }

    return null;
  }, [
    envelope.recipients,
    recipientsMissingRequiredEmail,
    recipientsMissingSignatureFields,
    contentsMissingImages,
    contentLimits,
  ]);

  const onFormSubmit = async ({ meta }: TEnvelopeDistributeFormSchema) => {
    try {
      await unwrapMutation(
        fate.mutations.envelope.distribute({
          input: {
            teamId: team.id,
            envelopeId: envelope.id,
            meta,
          },
          view: EnvelopeIdView,
        }),
      );

      await onDistribute?.();

      let redirectPath = `${documentRootPath}/${envelope.id}`;

      if (meta.distributionMethod === DocumentDistributionMethod.NONE) {
        redirectPath += '?action=copy-links';
      }

      await router.visit(toHref(redirectPath));

      toast({
        title: 'Envelope distributed',
        description: 'Your envelope has been distributed successfully.',
        duration: 5000,
      });

      setIsOpen(false);
    } catch (error_) {
      const error = AppError.parseError(error_);

      const errorMessage = getDistributeErrorMessage(error.code);

      toast({
        title: errorMessage.title,
        description: errorMessage.description,
        variant: 'destructive',
        duration: 7500,
      });
    }
  };

  const handleSync = async () => {
    if (isSyncing) {
      return;
    }

    setIsSyncing(true);

    try {
      await syncEnvelope();
    } catch (error) {
      logger.error(error);
    }

    setIsSyncing(false);
  };

  useEffect(() => {
    // Default the distribution method tab to the envelope's configured setting.
    if (isOpen && envelope.documentMeta) {
      setValue('meta.distributionMethod', envelope.documentMeta.distributionMethod);
    }

    // Resync the whole envelope if the envelope is mid saving.
    if (isOpen && (isAutosaving || autosaveError)) {
      void handleSync();
    }
  }, [isOpen]);

  if (envelope.status !== DocumentStatus.DRAFT || envelope.type !== EnvelopeType.DOCUMENT) {
    return null;
  }

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>

      <DialogContent className="max-w-md" hideClose>
        <DialogHeader>
          <DialogTitle>Send Document</DialogTitle>

          <DialogDescription>Recipients will be able to sign the document once sent</DialogDescription>
        </DialogHeader>

        {!invalidEnvelopeCode || isSyncing ? (
          <Form {...form}>
            <form onSubmit={handleSubmit(onFormSubmit)}>
              <fieldset disabled={isSubmitting}>
                {hasOverlappingEnvelopeFields && (
                  <Alert variant="warning" className="mb-4 flex flex-row items-start gap-3">
                    <AlertTriangleIcon className="mt-0.5 h-5 w-5 flex-shrink-0" />

                    <div className="flex flex-col gap-1">
                      <AlertTitle>Overlapping fields detected</AlertTitle>
                      <AlertDescription>
                        Some fields are placed on top of each other. This may complicate the signing process or cause
                        fields to not work as expected.
                      </AlertDescription>
                    </div>
                  </Alert>
                )}

                <Tabs
                  onValueChange={(value) =>
                    setValue('meta.distributionMethod', parseOneOf(Object.values(DocumentDistributionMethod), value))
                  }
                  value={distributionMethod}
                  className="mb-2"
                >
                  <TabsList className="w-full">
                    <TabsTrigger className="w-full" value={DocumentDistributionMethod.EMAIL}>
                      Email
                    </TabsTrigger>
                    <TabsTrigger className="w-full" value={DocumentDistributionMethod.NONE}>
                      None
                    </TabsTrigger>
                  </TabsList>
                </Tabs>

                <div className="min-h-72">
                  <AnimatePresence initial={false} mode="wait">
                    {isSyncing ? (
                      <motion.div
                        key="Flushing"
                        initial={{ opacity: 0, y: 5 }}
                        animate={{ opacity: 1, y: 0, transition: { duration: 0.3 } }}
                        exit={{ opacity: 0, transition: { duration: 0.15 } }}
                      >
                        <SpinnerBox spinnerProps={{ size: 'sm' }} className="h-72" />
                      </motion.div>
                    ) : distributionMethod === DocumentDistributionMethod.EMAIL ? (
                      <motion.div
                        key="Emails"
                        initial={{ opacity: 0, y: 5 }}
                        animate={{ opacity: 1, y: 0, transition: { duration: 0.3 } }}
                        exit={{ opacity: 0, transition: { duration: 0.15 } }}
                      >
                        <Form {...form}>
                          <fieldset
                            className="mt-2 flex flex-col gap-y-4 rounded-lg"
                            disabled={form.formState.isSubmitting}
                          >
                            <FormField
                              control={form.control}
                              name="meta.emailReplyTo"
                              render={({ field }) => (
                                <FormItem>
                                  <FormLabel>
                                    Reply To Email <span className="text-muted-foreground">(Optional)</span>
                                  </FormLabel>

                                  <FormControl>
                                    <Input {...field} maxLength={254} />
                                  </FormControl>

                                  <FormMessage />
                                </FormItem>
                              )}
                            />

                            <FormField
                              control={form.control}
                              name="meta.subject"
                              render={({ field }) => (
                                <FormItem>
                                  <FormLabel>
                                    Subject <span className="text-muted-foreground">(Optional)</span>
                                  </FormLabel>

                                  <FormControl>
                                    <Input {...field} maxLength={255} />
                                  </FormControl>
                                  <FormMessage />
                                </FormItem>
                              )}
                            />

                            <FormField
                              control={form.control}
                              name="meta.message"
                              render={({ field }) => (
                                <FormItem>
                                  <FormLabel className="flex flex-row items-center">
                                    Message <span className="text-muted-foreground">(Optional)</span>
                                    <Tooltip>
                                      <TooltipTrigger type="button">
                                        <InfoIcon className="mx-2 h-4 w-4" />
                                      </TooltipTrigger>
                                      <TooltipContent className="p-4 text-muted-foreground">
                                        <DocumentSendEmailMessageHelper />
                                      </TooltipContent>
                                    </Tooltip>
                                  </FormLabel>

                                  <FormControl>
                                    <Textarea
                                      className="mt-2 h-16 resize-none bg-background"
                                      {...field}
                                      maxLength={5000}
                                    />
                                  </FormControl>
                                  <FormMessage />
                                </FormItem>
                              )}
                            />
                          </fieldset>
                        </Form>
                      </motion.div>
                    ) : distributionMethod === DocumentDistributionMethod.NONE ? (
                      <motion.div
                        key="Links"
                        initial={{ opacity: 0, y: 5 }}
                        animate={{ opacity: 1, y: 0, transition: { duration: 0.3 } }}
                        exit={{ opacity: 0, transition: { duration: 0.15 } }}
                        className="min-h-60 rounded-lg border"
                      >
                        <div className="py-24 text-center text-muted-foreground text-sm">
                          <p>We won't send anything to notify recipients.</p>

                          <p className="mt-2">
                            We will generate signing links for you, which you can send to the recipients through your
                            method of choice.
                          </p>
                        </div>
                      </motion.div>
                    ) : null}
                  </AnimatePresence>
                </div>

                <DialogFooter>
                  <DialogClose asChild>
                    <Button type="button" variant="secondary" disabled={isSubmitting}>
                      Cancel
                    </Button>
                  </DialogClose>

                  <Button loading={isSubmitting} disabled={isSyncing} type="submit">
                    {distributionMethod === DocumentDistributionMethod.EMAIL ? <>Send</> : <>Generate Links</>}
                  </Button>
                </DialogFooter>
              </fieldset>
            </form>
          </Form>
        ) : (
          <>
            <Alert variant="warning">
              {match(invalidEnvelopeCode)
                .with('MISSING_RECIPIENTS', () => (
                  <AlertDescription>You need at least one recipient to send a document</AlertDescription>
                ))
                .with('MISSING_SIGNATURES', () => (
                  <AlertDescription>
                    The following signers are missing signature fields:
                    <ul className="mt-1 ml-2 list-inside list-disc">
                      {recipientsMissingSignatureFields.map((recipient) => (
                        <li key={recipient.id}>
                          {recipient.email || recipient.name || `Recipient ${recipient.index + 1}`}
                        </li>
                      ))}
                    </ul>
                  </AlertDescription>
                ))
                .with('MISSING_REQUIRED_EMAIL', () => (
                  <AlertDescription>
                    The following recipients require an email address:
                    <ul className="mt-1 ml-2 list-inside list-disc">
                      {recipientsMissingRequiredEmail.map((recipient) => (
                        <li key={recipient.id}>
                          {recipient.email || recipient.name || `Recipient ${recipient.index + 1}`}
                        </li>
                      ))}
                    </ul>
                  </AlertDescription>
                ))
                .with('MISSING_CONTENT_IMAGES', () => (
                  <AlertDescription>
                    {contentsMissingImages.length === 1
                      ? 'An image content has no image. Upload an image for it, or remove it.'
                      : `${contentsMissingImages.length} image contents have no image. Upload an image for each, or remove them.`}
                  </AlertDescription>
                ))
                .with('ENVELOPE_CONTENT_LIMIT_EXCEEDED', () => (
                  <AlertDescription>
                    {contentLimits.contentLimit === 1
                      ? `This envelope cannot have more than ${contentLimits.contentLimit} content item. Remove some, or contact support if you need more.`
                      : `This envelope cannot have more than ${contentLimits.contentLimit} content items. Remove some, or contact support if you need more.`}
                  </AlertDescription>
                ))
                .with('ENVELOPE_CONTENT_IMAGE_LIMIT_EXCEEDED', () => (
                  <AlertDescription>
                    {contentLimits.imageLimit === 1
                      ? `This envelope cannot have more than ${contentLimits.imageLimit} image content item. Remove some, or contact support if you need more.`
                      : `This envelope cannot have more than ${contentLimits.imageLimit} image content items. Remove some, or contact support if you need more.`}
                  </AlertDescription>
                ))
                .exhaustive()}
            </Alert>

            <DialogFooter>
              <DialogClose asChild>
                <Button type="button" variant="secondary">
                  Close
                </Button>
              </DialogClose>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
};
