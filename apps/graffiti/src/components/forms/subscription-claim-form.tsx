import type { SubscriptionClaim } from "@graffiti/db/types";
import { ZSubscriptionClaimDataSchema } from "@graffiti/lib/types/admin/subscription-claim";
import { SUBSCRIPTION_CLAIM_FEATURE_FLAGS } from "@graffiti/lib/types/subscription";
import { Checkbox } from "@graffiti/ui/primitives/checkbox";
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
import { zodResolver } from "@hookform/resolvers/zod";
import { Fieldset, Group, Paper, Stack, Text } from "@mantine/core";
import { useForm } from "react-hook-form";
import type { z } from "zod";

import { ClaimLimitFields } from "../general/claim-limit-fields";

import classes from "./form.module.css";

export type SubscriptionClaimFormValues = z.infer<typeof ZSubscriptionClaimDataSchema>;

type SubscriptionClaimFormProps = {
  subscriptionClaim: Omit<SubscriptionClaim, "id" | "createdAt" | "updatedAt">;
  onFormSubmit: (data: SubscriptionClaimFormValues) => Promise<void>;
  formSubmitTrigger?: React.ReactNode;
};

export const SubscriptionClaimForm = ({
  subscriptionClaim,
  onFormSubmit,
  formSubmitTrigger,
}: SubscriptionClaimFormProps) => {
  const form = useForm<SubscriptionClaimFormValues>({
    resolver: zodResolver(ZSubscriptionClaimDataSchema),
    defaultValues: {
      name: subscriptionClaim.name,
      memberCount: subscriptionClaim.memberCount,
      envelopeItemCount: subscriptionClaim.envelopeItemCount,
      recipientCount: subscriptionClaim.recipientCount,
      envelopeContentCount: subscriptionClaim.envelopeContentCount,
      envelopeContentImageCount: subscriptionClaim.envelopeContentImageCount,
      flags: subscriptionClaim.flags,
      documentRateLimits: subscriptionClaim.documentRateLimits,
      documentQuota: subscriptionClaim.documentQuota,
      emailRateLimits: subscriptionClaim.emailRateLimits,
      emailQuota: subscriptionClaim.emailQuota,
      apiRateLimits: subscriptionClaim.apiRateLimits,
      apiQuota: subscriptionClaim.apiQuota,
    },
  });

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onFormSubmit)}>
        <Fieldset
          variant="unstyled"
          disabled={form.formState.isSubmitting}
          className={classes.stack}
        >
          <FormField
            control={form.control}
            name="name"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Name</FormLabel>
                <FormControl>
                  <Input placeholder="Enter claim name" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="memberCount"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Member Count</FormLabel>
                <FormControl>
                  <Input
                    type="number"
                    min={0}
                    {...field}
                    onChange={(e) => field.onChange(Number.parseInt(e.target.value, 10) || 0)}
                  />
                </FormControl>
                <FormDescription>Number of members allowed. 0 = Unlimited</FormDescription>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="envelopeItemCount"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Envelope Item Count</FormLabel>
                <FormControl>
                  <Input
                    type="number"
                    min={1}
                    {...field}
                    onChange={(e) => field.onChange(Number.parseInt(e.target.value, 10) || 0)}
                  />
                </FormControl>
                <FormDescription>
                  Maximum number of uploaded files per envelope allowed
                </FormDescription>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="recipientCount"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Recipient Count</FormLabel>
                <FormControl>
                  <Input
                    type="number"
                    min={0}
                    {...field}
                    onChange={(e) => field.onChange(Number.parseInt(e.target.value, 10) || 0)}
                  />
                </FormControl>
                <FormDescription>
                  Maximum number of recipients per document allowed. 0 = Unlimited
                </FormDescription>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="envelopeContentCount"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Envelope Content Count</FormLabel>
                <FormControl>
                  <Input
                    type="number"
                    min={0}
                    {...field}
                    onChange={(e) => field.onChange(Number.parseInt(e.target.value, 10) || 0)}
                  />
                </FormControl>
                <FormDescription>
                  Maximum number of contents per envelope allowed. 0 = Unlimited
                </FormDescription>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="envelopeContentImageCount"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Envelope Content Image Count</FormLabel>
                <FormControl>
                  <Input
                    type="number"
                    min={0}
                    {...field}
                    onChange={(e) => field.onChange(Number.parseInt(e.target.value, 10) || 0)}
                  />
                </FormControl>
                <FormDescription>
                  Maximum number of image contents per envelope allowed. 0 = Unlimited
                </FormDescription>
                <FormMessage />
              </FormItem>
            )}
          />

          <Stack gap="xs">
            <FormLabel>Feature Flags</FormLabel>

            <Paper withBorder radius="md" p="md" className={classes.stackSm}>
              {Object.values(SUBSCRIPTION_CLAIM_FEATURE_FLAGS).map(({ key, label }) => {
                return (
                  <FormField
                    key={key}
                    control={form.control}
                    name={`flags.${key}`}
                    render={({ field }) => (
                      <FormItem>
                        <FormControl>
                          <Group gap="xs">
                            <Checkbox
                              id={`flag-${key}`}
                              checked={field.value}
                              onCheckedChange={field.onChange}
                            />

                            <Text component="label" size="sm" c="dimmed" htmlFor={`flag-${key}`}>
                              {label}
                            </Text>
                          </Group>
                        </FormControl>
                      </FormItem>
                    )}
                  />
                );
              })}
            </Paper>
          </Stack>

          <ClaimLimitFields control={form.control} disabled={form.formState.isSubmitting} />

          {formSubmitTrigger}
        </Fieldset>
      </form>
    </Form>
  );
};
