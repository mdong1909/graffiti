import type { TeamGlobalSettings } from "@graffiti/db/types";
import { useIsMounted } from "@graffiti/lib/client-only/hooks/use-is-mounted";
import { getAppUrl } from "@graffiti/lib/constants/app";
import {
  BRANDING_LOGO_ALLOWED_TYPES,
  BRANDING_LOGO_MAX_SIZE_BYTES,
  BRANDING_LOGO_MAX_SIZE_MB,
} from "@graffiti/lib/constants/branding";
import { DEFAULT_BRAND_COLORS, DEFAULT_BRAND_RADIUS } from "@graffiti/lib/constants/theme";
import { ZCssVarsSchema } from "@graffiti/lib/types/css-vars";
import { normalizeBrandingColors } from "@graffiti/lib/utils/normalize-branding-colors";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@graffiti/ui/primitives/accordion";
import { Button } from "@graffiti/ui/primitives/button";
import { ColorPicker } from "@graffiti/ui/primitives/color-picker";
import { FormRow } from "@graffiti/ui/primitives/form-row";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@graffiti/ui/primitives/form/form";
import { Input } from "@graffiti/ui/primitives/input";
import { Section, Sections } from "@graffiti/ui/primitives/section";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@graffiti/ui/primitives/select";
import { SkeletonBlock } from "@graffiti/ui/primitives/skeletons";
import { Textarea } from "@graffiti/ui/primitives/textarea";
import { zodResolver } from "@hookform/resolvers/zod";
import { Fieldset, SimpleGrid, Stack } from "@mantine/core";
import { useEffect, useState } from "react";
import { useForm, useFormState, useWatch } from "react-hook-form";
import type { Control, FieldValues } from "react-hook-form";
import { z } from "zod";

import { BrandingPreferencesResetDialog } from "~/components/dialogs/branding-preferences-reset-dialog";
import { useCurrentTeam } from "~/providers/team";
import { useCspNonce } from "~/utils/nonce";

import { FormStickySaveBar } from "./form-sticky-save-bar";

import classes from "./branding-preferences-form.module.css";
import formClasses from "./form.module.css";
import preferencesClasses from "./preferences-form.module.css";

const ZBrandingPreferencesFormSchema = z.object({
  brandingEnabled: z.boolean(),
  brandingLogo: z
    .instanceof(File)
    .refine(
      (file) => file.size <= BRANDING_LOGO_MAX_SIZE_BYTES,
      `File size must be less than ${BRANDING_LOGO_MAX_SIZE_MB}MB`,
    )
    .refine(
      (file) => BRANDING_LOGO_ALLOWED_TYPES.includes(file.type),
      "Only .jpg, .png, and .webp files are accepted",
    )
    .nullish(),
  brandingUrl: z.string().url("Please enter a valid URL").optional().or(z.literal("")),
  brandingCompanyDetails: z
    .string()
    .max(500, "Brand details must be less than 500 characters")
    .optional(),
  brandingColors: ZCssVarsSchema.default({}),
  brandingCss: z.string().max(10_000, "Custom CSS must be less than 10,000 characters").default(""),
});

export type TBrandingPreferencesFormSchema = z.infer<typeof ZBrandingPreferencesFormSchema>;

type SettingsSubset = Pick<
  TeamGlobalSettings,
  | "brandingEnabled"
  | "brandingLogo"
  | "brandingUrl"
  | "brandingCompanyDetails"
  | "brandingColors"
  | "brandingCss"
>;

export type BrandingPreferencesFormProps = {
  hasAdvancedBranding: boolean;
  settings: SettingsSubset;
  onFormSubmit: (data: TBrandingPreferencesFormSchema) => Promise<void>;
};

export function BrandingPreferencesForm({
  hasAdvancedBranding,
  settings,
  onFormSubmit,
}: BrandingPreferencesFormProps) {
  const nonce = useCspNonce();

  const team = useCurrentTeam();

  const isMounted = useIsMounted();
  // null shows the saved logo; a string is a picked file's blob URL, or "" once removed.
  const [previewOverride, setPreviewOverride] = useState<string | null>(null);
  // Busts the browser's cache of the logo URL; bumped whenever the saved logo changes.
  const [logoVersion, setLogoVersion] = useState(() => Date.now());
  const [savedLogo, setSavedLogo] = useState(settings.brandingLogo);

  if (savedLogo !== settings.brandingLogo) {
    setSavedLogo(settings.brandingLogo);
    setLogoVersion((version) => version + 1);
    setPreviewOverride(null);
  }

  const savedLogoPreviewUrl =
    isMounted && settings.brandingLogo
      ? `${getAppUrl()}/api/branding/logo/team/${team.id}?v=${logoVersion}`
      : "";
  const previewUrl = previewOverride ?? savedLogoPreviewUrl;
  const [colorPickerKey, setColorPickerKey] = useState(0);

  const parsedColors = ZCssVarsSchema.safeParse(settings.brandingColors);
  const initialColors = parsedColors.success ? parsedColors.data : {};

  // The saved state the form maps to. Used both as the reactive `values` source and as
  // the explicit target for a Reset (see handleReset).
  const savedValues: TBrandingPreferencesFormSchema = {
    brandingEnabled: settings.brandingEnabled,
    brandingUrl: settings.brandingUrl ?? "",
    brandingLogo: undefined,
    brandingCompanyDetails: settings.brandingCompanyDetails ?? "",
    brandingColors: initialColors,
    brandingCss: settings.brandingCss ?? "",
  };

  const form = useForm<
    z.input<typeof ZBrandingPreferencesFormSchema>,
    unknown,
    TBrandingPreferencesFormSchema
  >({
    values: savedValues,
    resolver: zodResolver(ZBrandingPreferencesFormSchema),
  });

  const isBrandingEnabled = useWatch({
    control: form.control,
    name: "brandingEnabled",
  });

  const hasResetBrandingColors =
    settings.brandingColors === null ||
    settings.brandingColors === undefined ||
    (parsedColors.success && normalizeBrandingColors(parsedColors.data) === null);

  // Only show the reset action when the saved settings actually differ from the
  // defaults, so it never renders as a pointless disabled button.
  const isResetToDefaultsVisible =
    settings.brandingEnabled ||
    !!settings.brandingLogo ||
    !!settings.brandingUrl ||
    !!settings.brandingCompanyDetails ||
    !!settings.brandingCss ||
    !hasResetBrandingColors;

  const handleResetToDefaults = async () => {
    const data: TBrandingPreferencesFormSchema = {
      brandingEnabled: false,
      brandingLogo: null,
      brandingUrl: "",
      brandingCompanyDetails: "",
      brandingColors: {},
      brandingCss: "",
    };

    await onFormSubmit(data);

    if (previewUrl.startsWith("blob:")) {
      URL.revokeObjectURL(previewUrl);
    }

    setPreviewOverride("");
    setColorPickerKey((key) => key + 1);
    form.reset(data);
  };

  // Reset the form to the saved values. The form is driven by the `values` prop (no
  // `defaultValues`), so `reset()` with no argument doesn't re-baseline the dirty check;
  // passing the saved values clears the per-field dirty tracking (dirtyFields).
  const handleReset = () => {
    setPreviewOverride(null);
    form.reset(savedValues);
  };

  // `formState.isDirty` is unreliable for a `values`-driven form: after a reset (or a
  // save + refetch) it can stay true even though every field already matches its saved
  // value and `dirtyFields` is empty. Derive the flag from `dirtyFields` instead so the
  // sticky save bar reliably disappears.
  const hasUnsavedChanges = useHasDirtyFields(form.control);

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
      if (previewUrl.startsWith("blob:")) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [previewUrl]);

  return (
    <Form {...form}>
      <form onSubmit={handleFormSubmit}>
        <Fieldset
          variant="unstyled"
          className={formClasses.stack}
          disabled={form.formState.isSubmitting}
        >
          <Sections>
            <Section title="Branding" card>
              <FormField
                control={form.control}
                name="brandingEnabled"
                render={({ field, fieldState }) => (
                  <FormRow
                    label="Enable Custom Branding"
                    description="Enable custom branding for all documents in this team"
                    error={fieldState.error?.message}
                  >
                    {({ labelId, descriptionId }) => (
                      <FormItem>
                        <FormControl>
                          <Select
                            {...field}
                            aria-describedby={descriptionId}
                            value={field.value.toString()}
                            onValueChange={(value) => field.onChange(value === "true")}
                          >
                            <SelectTrigger
                              aria-labelledby={labelId}
                              className={preferencesClasses.select}
                              data-testid="enable-branding"
                            >
                              <SelectValue />
                            </SelectTrigger>

                            <SelectContent>
                              <SelectItem value="true">Yes</SelectItem>

                              <SelectItem value="false">No</SelectItem>
                            </SelectContent>
                          </Select>
                        </FormControl>
                      </FormItem>
                    )}
                  </FormRow>
                )}
              />
            </Section>

            <Section title="Logo and details">
              <div className={classes.section}>
                {!isBrandingEnabled && <div className={classes.disabledVeil} />}

                <FormField
                  control={form.control}
                  name="brandingLogo"
                  render={({ field: { value: _value, onChange, ...field } }) => (
                    <FormItem>
                      <FormLabel>Branding Logo</FormLabel>
                      <Stack gap="md">
                        <div className={classes.logoPreview}>
                          {previewUrl ? (
                            <img
                              src={previewUrl}
                              alt="Logo preview"
                              className={classes.logoImage}
                            />
                          ) : isMounted ? (
                            <div className={classes.logoEmpty}>Please upload a logo</div>
                          ) : (
                            <SkeletonBlock height="100%" />
                          )}
                        </div>

                        <div className={classes.fileField}>
                          <FormControl>
                            <Input
                              type="file"
                              accept={BRANDING_LOGO_ALLOWED_TYPES.join(",")}
                              disabled={!isBrandingEnabled}
                              onChange={(e) => {
                                const file = e.target.files?.[0];

                                if (file) {
                                  if (previewUrl.startsWith("blob:")) {
                                    URL.revokeObjectURL(previewUrl);
                                  }

                                  const objectUrl = URL.createObjectURL(file);

                                  setPreviewOverride(objectUrl);

                                  onChange(file);
                                }
                              }}
                              className={classes.fileInput}
                              {...field}
                            />
                          </FormControl>

                          <div className={classes.fileRemove}>
                            <Button
                              type="button"
                              variant="link"
                              size="sm"
                              className={classes.fileRemoveButton}
                              onClick={() => {
                                setPreviewOverride("");
                                onChange(null);
                              }}
                            >
                              Remove
                            </Button>
                          </div>
                        </div>

                        <FormDescription>
                          Upload your brand logo (max 5MB, JPG, PNG, or WebP)
                        </FormDescription>

                        <FormMessage />
                      </Stack>
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="brandingUrl"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Brand Website</FormLabel>
                      <FormControl>
                        <Input
                          type="url"
                          placeholder="https://example.com"
                          disabled={!isBrandingEnabled}
                          {...field}
                        />
                      </FormControl>

                      <FormDescription>Your brand website URL</FormDescription>

                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="brandingCompanyDetails"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Brand Details</FormLabel>
                      <FormControl>
                        <Textarea
                          placeholder="Enter your brand details"
                          className={classes.detailsTextarea}
                          disabled={!isBrandingEnabled}
                          {...field}
                        />
                      </FormControl>

                      <FormDescription>
                        Additional brand information to display at the bottom of emails
                      </FormDescription>

                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
            </Section>

            {hasAdvancedBranding && (
              <Section
                title="Colours"
                description="Customise the colours used on your signing pages."
              >
                <div className={classes.section}>
                  {!isBrandingEnabled && <div className={classes.disabledVeil} />}

                  <SimpleGrid cols={2} spacing="md">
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
                              value={field.value ?? ""}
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
                              value={field.value ?? ""}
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
                              value={field.value ?? ""}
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
                              value={field.value ?? ""}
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
                              value={field.value ?? ""}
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
                              value={field.value ?? ""}
                              defaultValue={DEFAULT_BRAND_COLORS.ring}
                              onChange={(color) => field.onChange(color)}
                            />
                          </FormControl>
                        </FormItem>
                      )}
                    />
                  </SimpleGrid>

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
                            value={field.value ?? ""}
                            onChange={(e) => field.onChange(e.target.value)}
                          />
                        </FormControl>
                        <FormDescription>
                          Border radius size in REM units (e.g. 0.5rem).
                        </FormDescription>

                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
              </Section>
            )}

            {hasAdvancedBranding && (
              <Section title="Advanced">
                <div className={classes.section}>
                  {!isBrandingEnabled && <div className={classes.disabledVeil} />}

                  <Accordion type="single" collapsible>
                    <AccordionItem value="custom-css" className={classes.cssItem}>
                      <AccordionTrigger className={classes.cssTrigger}>
                        Advanced — Custom CSS
                      </AccordionTrigger>

                      <AccordionContent className={classes.cssContent}>
                        <FormField
                          control={form.control}
                          name="brandingCss"
                          render={({ field }) => (
                            <FormItem>
                              <FormControl>
                                <Textarea
                                  placeholder={`/* Write CSS targeting your signing pages. Selectors are scoped automatically. */
.my-button {
  background: red;
}`}
                                  className={classes.cssTextarea}
                                  {...field}
                                  value={field.value ?? ""}
                                />
                              </FormControl>

                              <FormDescription>
                                Custom CSS is sanitised on save. Layout-breaking properties, remote
                                URLs, and pseudo-elements are stripped automatically. Any rules
                                dropped during sanitisation will be shown after you save.
                              </FormDescription>

                              <FormMessage />
                            </FormItem>
                          )}
                        />
                      </AccordionContent>
                    </AccordionItem>
                  </Accordion>
                </div>
              </Section>
            )}
          </Sections>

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
        </Fieldset>
      </form>
    </Form>
  );
}

const useHasDirtyFields = <TFieldValues extends FieldValues, TContext, TOutput>(
  control: Control<TFieldValues, TContext, TOutput>,
) => {
  // react-hook-form adds keys to one `dirtyFields` object, so memoizing on it would miss every edit.
  "use no memo";

  const { dirtyFields } = useFormState({
    control,
  });

  return Object.keys(dirtyFields).length > 0;
};
