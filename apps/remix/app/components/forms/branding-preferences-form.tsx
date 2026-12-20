import { useCurrentOrganisation } from '@documenso/lib/client-only/providers/organisation';
import { NEXT_PUBLIC_WEBAPP_URL } from '@documenso/lib/constants/app';
import {
  BRANDING_LOGO_ALLOWED_TYPES,
  BRANDING_LOGO_MAX_SIZE_BYTES,
  BRANDING_LOGO_MAX_SIZE_MB,
} from '@documenso/lib/constants/branding';
import { DEFAULT_BRAND_COLORS, DEFAULT_BRAND_RADIUS } from '@documenso/lib/constants/theme';
import { ZCssVarsSchema } from '@documenso/lib/types/css-vars';
import { normalizeBrandingColors } from '@documenso/lib/utils/normalize-branding-colors';
import { cn } from '@documenso/ui/lib/utils';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@documenso/ui/primitives/accordion';
import { Button } from '@documenso/ui/primitives/button';
import { ColorPicker } from '@documenso/ui/primitives/color-picker';
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@documenso/ui/primitives/form/form';
import { Input } from '@documenso/ui/primitives/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@documenso/ui/primitives/select';
import { Textarea } from '@documenso/ui/primitives/textarea';
import { zodResolver } from '@hookform/resolvers/zod';
import type { TeamGlobalSettings } from '@prisma/client';
import { Loader } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';

import { BrandingPreferencesResetDialog } from '~/components/dialogs/branding-preferences-reset-dialog';
import { useOptionalCurrentTeam } from '~/providers/team';
import { useCspNonce } from '~/utils/nonce';

import { FormStickySaveBar } from './form-sticky-save-bar';
import { InheritableField } from './inheritable-field';

const ZBrandingPreferencesFormSchema = z.object({
  brandingEnabled: z.boolean().nullable(),
  brandingLogo: z
    .instanceof(File)
    .refine(
      (file) => file.size <= BRANDING_LOGO_MAX_SIZE_BYTES,
      `File size must be less than ${BRANDING_LOGO_MAX_SIZE_MB}MB`,
    )
    .refine((file) => BRANDING_LOGO_ALLOWED_TYPES.includes(file.type), 'Only .jpg, .png, and .webp files are accepted')
    .nullish(),
  brandingUrl: z.string().url('Please enter a valid URL').optional().or(z.literal('')),
  brandingCompanyDetails: z.string().max(500, 'Brand details must be less than 500 characters').optional(),
  brandingColors: ZCssVarsSchema.default({}),
  brandingCss: z.string().max(10_000, 'Custom CSS must be less than 10,000 characters').default(''),
});

export type TBrandingPreferencesFormSchema = z.infer<typeof ZBrandingPreferencesFormSchema>;

type SettingsSubset = Pick<
  TeamGlobalSettings,
  'brandingEnabled' | 'brandingLogo' | 'brandingUrl' | 'brandingCompanyDetails' | 'brandingColors' | 'brandingCss'
>;

export type BrandingPreferencesFormProps = {
  canInherit?: boolean;
  hasAdvancedBranding: boolean;
  settings: SettingsSubset;
  onFormSubmit: (data: TBrandingPreferencesFormSchema) => Promise<void>;
  context: 'Team' | 'Organisation';
};

export function BrandingPreferencesForm({
  canInherit = false,
  hasAdvancedBranding,
  settings,
  onFormSubmit,
  context,
}: BrandingPreferencesFormProps) {
  const nonce = useCspNonce();

  const team = useOptionalCurrentTeam();
  const organisation = useCurrentOrganisation();

  const [previewUrl, setPreviewUrl] = useState<string>('');
  const [hasLoadedPreview, setHasLoadedPreview] = useState(false);
  const [colorPickerKey, setColorPickerKey] = useState(0);

  const parsedColors = ZCssVarsSchema.safeParse(settings.brandingColors);
  const initialColors = parsedColors.success ? parsedColors.data : {};

  // The saved state the form maps to. Used both as the reactive `values` source and as
  // the explicit target for a Reset (see handleReset).
  const savedValues: TBrandingPreferencesFormSchema = {
    brandingEnabled: settings.brandingEnabled ?? null,
    brandingUrl: settings.brandingUrl ?? '',
    brandingLogo: undefined,
    brandingCompanyDetails: settings.brandingCompanyDetails ?? '',
    brandingColors: initialColors,
    brandingCss: settings.brandingCss ?? '',
  };

  const form = useForm<TBrandingPreferencesFormSchema>({
    values: savedValues,
    resolver: zodResolver(ZBrandingPreferencesFormSchema),
  });

  const isBrandingEnabled = form.watch('brandingEnabled');

  const hasResetBrandingColors =
    settings.brandingColors === null ||
    settings.brandingColors === undefined ||
    (parsedColors.success && normalizeBrandingColors(parsedColors.data) === null);

  // Only show the reset action when the saved settings actually differ from the
  // defaults, so it never renders as a pointless disabled button.
  const isResetToDefaultsVisible =
    settings.brandingEnabled !== (canInherit ? null : false) ||
    !!settings.brandingLogo ||
    !!settings.brandingUrl ||
    !!settings.brandingCompanyDetails ||
    !!settings.brandingCss ||
    !hasResetBrandingColors;

  const handleResetToDefaults = async () => {
    const data: TBrandingPreferencesFormSchema = {
      brandingEnabled: canInherit ? null : false,
      brandingLogo: null,
      brandingUrl: '',
      brandingCompanyDetails: '',
      brandingColors: {},
      brandingCss: '',
    };

    await onFormSubmit(data);

    if (previewUrl.startsWith('blob:')) {
      URL.revokeObjectURL(previewUrl);
    }

    setPreviewUrl('');
    setColorPickerKey((key) => key + 1);
    form.reset(data);
  };

  const getSavedLogoPreviewUrl = () => {
    if (!settings.brandingLogo) {
      return '';
    }

    const file: unknown = JSON.parse(settings.brandingLogo);

    if (typeof file !== 'object' || file === null || !('type' in file) || !('data' in file)) {
      return '';
    }

    const logoUrl =
      context === 'Team'
        ? `${NEXT_PUBLIC_WEBAPP_URL()}/api/branding/logo/team/${team?.id}`
        : `${NEXT_PUBLIC_WEBAPP_URL()}/api/branding/logo/organisation/${organisation?.id}`;

    return `${logoUrl}?v=${Date.now()}`;
  };

  useEffect(() => {
    const savedLogoPreviewUrl = getSavedLogoPreviewUrl();

    if (savedLogoPreviewUrl) {
      setPreviewUrl(savedLogoPreviewUrl);
    }

    setHasLoadedPreview(true);
  }, [settings.brandingLogo]);

  // Reset the form to the saved values. The form is driven by the `values` prop (no
  // `defaultValues`), so `reset()` with no argument doesn't re-baseline the dirty check;
  // passing the saved values clears the per-field dirty tracking (dirtyFields).
  const handleReset = () => {
    setPreviewUrl(getSavedLogoPreviewUrl());
    form.reset(savedValues);
  };

  // `formState.isDirty` is unreliable for a `values`-driven form: after a reset (or a
  // save + refetch) it can stay true even though every field already matches its saved
  // value and `dirtyFields` is empty. Derive the flag from `dirtyFields` instead so the
  // sticky save bar reliably disappears.
  const hasUnsavedChanges = Object.keys(form.formState.dirtyFields).length > 0;

  // Re-baseline the form to the just-saved state after a successful submit. The `values`
  // prop re-syncs most fields once the route refetches, but write-only fields (the logo
  // is a File that isn't reflected back into `values`) would otherwise stay dirty and
  // keep the save bar visible. Relies on the page handler rethrowing on error so we only
  // re-baseline on success.
  const handleFormSubmit = form.handleSubmit(async (data) => {
    try {
      await onFormSubmit(data);
    } catch {
      return;
    }

    form.reset(form.getValues());
  });

  // Cleanup ObjectURL on unmount or when previewUrl changes
  useEffect(() => {
    return () => {
      if (previewUrl.startsWith('blob:')) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [previewUrl]);

  return (
    <Form {...form}>
      <form onSubmit={handleFormSubmit}>
        <fieldset className="flex h-full flex-col gap-y-4" disabled={form.formState.isSubmitting}>
          <FormField
            control={form.control}
            name="brandingEnabled"
            render={({ field }) => (
              <InheritableField
                className="flex-1"
                canInherit={canInherit}
                isInherited={field.value === null}
                label="Enable Custom Branding"
                testId="branding-enabled"
              >
                <FormControl>
                  <Select
                    {...field}
                    value={field.value === null ? '-1' : field.value.toString()}
                    onValueChange={(value) =>
                      field.onChange(value === 'true' ? true : value === 'false' ? false : null)
                    }
                  >
                    <SelectTrigger className="bg-background text-muted-foreground" data-testid="enable-branding">
                      <SelectValue />
                    </SelectTrigger>

                    <SelectContent className="z-[9999]">
                      <SelectItem value="true">Yes</SelectItem>

                      <SelectItem value="false">No</SelectItem>

                      {canInherit && <SelectItem value="-1">Inherit from organisation</SelectItem>}
                    </SelectContent>
                  </Select>
                </FormControl>

                <FormDescription>
                  {context === 'Team' ? (
                    <>Enable custom branding for all documents in this team</>
                  ) : (
                    <>Enable custom branding for all documents in this organisation</>
                  )}
                </FormDescription>
              </InheritableField>
            )}
          />

          <div className="relative flex w-full flex-col gap-y-4">
            {!isBrandingEnabled && <div className="absolute inset-0 z-30 bg-background/60" />}

            <FormField
              control={form.control}
              name="brandingLogo"
              render={({ field: { value: _value, onChange, ...field } }) => (
                <InheritableField
                  className="flex-1"
                  canInherit={canInherit}
                  isInherited={!previewUrl}
                  label="Branding Logo"
                  testId="branding-logo"
                >
                  <div className="flex flex-col gap-4">
                    <div className="relative h-48 w-full overflow-hidden rounded-lg border border-border bg-background">
                      {previewUrl ? (
                        <img src={previewUrl} alt="Logo preview" className="h-full w-full object-contain p-4" />
                      ) : (
                        <div className="relative flex h-full w-full items-center justify-center bg-muted/20 text-muted-foreground text-sm dark:bg-muted">
                          Please upload a logo
                          {!hasLoadedPreview && (
                            <div className="absolute inset-0 z-[999] flex items-center justify-center bg-muted dark:bg-muted">
                              <Loader className="h-8 w-8 animate-spin text-muted-foreground" />
                            </div>
                          )}
                        </div>
                      )}
                    </div>

                    <div className="relative">
                      <FormControl className="relative">
                        <Input
                          type="file"
                          accept={BRANDING_LOGO_ALLOWED_TYPES.join(',')}
                          disabled={!isBrandingEnabled}
                          onChange={(e) => {
                            const file = e.target.files?.[0];

                            if (file) {
                              if (previewUrl.startsWith('blob:')) {
                                URL.revokeObjectURL(previewUrl);
                              }

                              const objectUrl = URL.createObjectURL(file);

                              setPreviewUrl(objectUrl);

                              onChange(file);
                            }
                          }}
                          className={cn(
                            'h-auto p-2',
                            'file:text-primary hover:file:bg-primary/90',
                            'file:mr-4 file:cursor-pointer file:rounded-md file:border-0',
                            'file:p-2 file:py-2 file:font-medium',
                            'file:bg-primary file:text-primary-foreground',
                            !isBrandingEnabled && 'cursor-not-allowed',
                          )}
                          {...field}
                        />
                      </FormControl>

                      <div className="absolute top-0 right-2 inline-flex h-full items-center justify-center">
                        <Button
                          type="button"
                          variant="link"
                          size="sm"
                          className="text-destructive text-xs"
                          onClick={() => {
                            setPreviewUrl('');
                            onChange(null);
                          }}
                        >
                          Remove
                        </Button>
                      </div>
                    </div>

                    <FormDescription>
                      Upload your brand logo (max 5MB, JPG, PNG, or WebP)
                      {canInherit && (
                        <span>
                          {'. '}
                          Leave blank to inherit from the organisation.
                        </span>
                      )}
                    </FormDescription>

                    <FormMessage />
                  </div>
                </InheritableField>
              )}
            />

            <FormField
              control={form.control}
              name="brandingUrl"
              render={({ field }) => (
                <InheritableField
                  className="flex-1"
                  canInherit={canInherit}
                  isInherited={!field.value}
                  label="Brand Website"
                  testId="branding-url"
                >
                  <FormControl>
                    <Input type="url" placeholder="https://example.com" disabled={!isBrandingEnabled} {...field} />
                  </FormControl>

                  <FormDescription>
                    Your brand website URL
                    {canInherit && (
                      <span>
                        {'. '}
                        Leave blank to inherit from the organisation.
                      </span>
                    )}
                  </FormDescription>

                  <FormMessage />
                </InheritableField>
              )}
            />

            <FormField
              control={form.control}
              name="brandingCompanyDetails"
              render={({ field }) => (
                <InheritableField
                  className="flex-1"
                  canInherit={canInherit}
                  isInherited={!field.value}
                  label="Brand Details"
                  testId="branding-company-details"
                >
                  <FormControl>
                    <Textarea
                      placeholder="Enter your brand details"
                      className="min-h-[100px] resize-y"
                      disabled={!isBrandingEnabled}
                      {...field}
                    />
                  </FormControl>

                  <FormDescription>
                    Additional brand information to display at the bottom of emails
                    {canInherit && (
                      <span>
                        {'. '}
                        Leave blank to inherit from the organisation.
                      </span>
                    )}
                  </FormDescription>

                  <FormMessage />
                </InheritableField>
              )}
            />
          </div>

          {hasAdvancedBranding && (
            <div className="relative flex w-full flex-col gap-y-6">
              {!isBrandingEnabled && <div className="absolute inset-0 z-30 bg-background/60" />}

              <div>
                <FormLabel>Brand Colours</FormLabel>

                <FormDescription className="mt-1 mb-4">
                  Customise the colours used on your signing pages.
                </FormDescription>

                <div className="grid grid-cols-2 gap-4">
                  <FormField
                    control={form.control}
                    name="brandingColors.background"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Background</FormLabel>
                        <FormDescription>Base background colour.</FormDescription>
                        <FormControl>
                          <ColorPicker
                            key={`background-${colorPickerKey}`}
                            nonce={nonce}
                            value={field.value ?? ''}
                            defaultValue={DEFAULT_BRAND_COLORS.background}
                            onChange={(color) => field.onChange(color)}
                          />
                        </FormControl>
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="brandingColors.foreground"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Foreground</FormLabel>
                        <FormDescription>Base text colour.</FormDescription>
                        <FormControl>
                          <ColorPicker
                            key={`foreground-${colorPickerKey}`}
                            nonce={nonce}
                            value={field.value ?? ''}
                            defaultValue={DEFAULT_BRAND_COLORS.foreground}
                            onChange={(color) => field.onChange(color)}
                          />
                        </FormControl>
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="brandingColors.primary"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Primary</FormLabel>
                        <FormDescription>Primary action colour.</FormDescription>
                        <FormControl>
                          <ColorPicker
                            key={`primary-${colorPickerKey}`}
                            nonce={nonce}
                            value={field.value ?? ''}
                            defaultValue={DEFAULT_BRAND_COLORS.primary}
                            onChange={(color) => field.onChange(color)}
                          />
                        </FormControl>
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="brandingColors.primaryForeground"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Primary Foreground</FormLabel>
                        <FormDescription>Text colour on primary buttons.</FormDescription>
                        <FormControl>
                          <ColorPicker
                            key={`primary-foreground-${colorPickerKey}`}
                            nonce={nonce}
                            value={field.value ?? ''}
                            defaultValue={DEFAULT_BRAND_COLORS.primaryForeground}
                            onChange={(color) => field.onChange(color)}
                          />
                        </FormControl>
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="brandingColors.border"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Border</FormLabel>
                        <FormDescription>Default border colour.</FormDescription>
                        <FormControl>
                          <ColorPicker
                            key={`border-${colorPickerKey}`}
                            nonce={nonce}
                            value={field.value ?? ''}
                            defaultValue={DEFAULT_BRAND_COLORS.border}
                            onChange={(color) => field.onChange(color)}
                          />
                        </FormControl>
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="brandingColors.ring"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Ring</FormLabel>
                        <FormDescription>Focus ring colour.</FormDescription>
                        <FormControl>
                          <ColorPicker
                            key={`ring-${colorPickerKey}`}
                            nonce={nonce}
                            value={field.value ?? ''}
                            defaultValue={DEFAULT_BRAND_COLORS.ring}
                            onChange={(color) => field.onChange(color)}
                          />
                        </FormControl>
                      </FormItem>
                    )}
                  />
                </div>

                <div className="mt-4">
                  <FormField
                    control={form.control}
                    name="brandingColors.radius"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Border Radius</FormLabel>
                        <FormControl>
                          <Input
                            type="text"
                            placeholder={DEFAULT_BRAND_RADIUS}
                            value={field.value ?? ''}
                            onChange={(e) => field.onChange(e.target.value)}
                          />
                        </FormControl>
                        <FormDescription>Border radius size in REM units (e.g. 0.5rem).</FormDescription>

                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
              </div>

              <Accordion type="single" collapsible>
                <AccordionItem value="custom-css" className="border-none">
                  <AccordionTrigger className="rounded border px-3 py-2 text-left text-foreground hover:bg-muted/40 hover:no-underline">
                    Advanced — Custom CSS
                  </AccordionTrigger>

                  <AccordionContent className="-mx-1 px-1 pt-4 text-muted-foreground text-sm leading-relaxed">
                    <FormField
                      control={form.control}
                      name="brandingCss"
                      render={({ field }) => (
                        <FormItem className="flex-1">
                          <FormControl>
                            <Textarea
                              placeholder={`/* Write CSS targeting your signing pages. Selectors are scoped automatically. */
.my-button {
  background: red;
}`}
                              className="min-h-[200px] font-mono text-xs"
                              {...field}
                              value={field.value ?? ''}
                            />
                          </FormControl>

                          <FormDescription>
                            Custom CSS is sanitised on save. Layout-breaking properties, remote URLs, and
                            pseudo-elements are stripped automatically. Any rules dropped during sanitisation will be
                            shown after you save.
                          </FormDescription>

                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </AccordionContent>
                </AccordionItem>
              </Accordion>
            </div>
          )}

          <FormStickySaveBar
            isDirty={hasUnsavedChanges}
            isSubmitting={form.formState.isSubmitting}
            onReset={handleReset}
            resetToDefaults={
              isResetToDefaultsVisible ? (
                <BrandingPreferencesResetDialog
                  hasAdvancedBranding={hasAdvancedBranding}
                  isSubmitting={form.formState.isSubmitting}
                  onReset={handleResetToDefaults}
                />
              ) : undefined
            }
          />
        </fieldset>
      </form>
    </Form>
  );
}
