import {
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@graffiti/ui/primitives/form/form";
import { Input } from "@graffiti/ui/primitives/input";
import { Stack, Text, Title } from "@mantine/core";
import type { ReactNode } from "react";
import type { Control, FieldValues, Path } from "react-hook-form";

import { RateLimitArrayInput } from "./rate-limit-array-input";

import classes from "./claim-limit-fields.module.css";

/**
 * The rate-limit editor renders its own per-row inline errors, but a submit
 * attempt can still surface array-level Zod issues (e.g. a committed duplicate
 * window). Rendering the field's message here guarantees the form never fails
 * silently when those errors are not tied to a row the editor is showing.
 */

type ClaimLimitFieldsProps<T extends FieldValues> = {
  control: Control<T>;
  /** e.g. '' for the claim form, 'claims.' for the admin team form. */
  prefix?: string;
  disabled?: boolean;
};

type LimitGroup = {
  title: ReactNode;
  quotaKey: string;
  rateLimitKey: string;
};

export const ClaimLimitFields = <T extends FieldValues>({
  control,
  prefix = "",
  disabled,
}: ClaimLimitFieldsProps<T>) => {
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- The prefix points at a claim limits object inside T; react-hook-form cannot resolve paths through a generic.
  const name = (key: string) => `${prefix}${key}` as Path<T>;

  const limitGroups: Array<LimitGroup> = [
    {
      title: <>Documents</>,
      quotaKey: "documentQuota",
      rateLimitKey: "documentRateLimits",
    },
    {
      title: <>Emails</>,
      quotaKey: "emailQuota",
      rateLimitKey: "emailRateLimits",
    },
    {
      title: <>API</>,
      quotaKey: "apiQuota",
      rateLimitKey: "apiRateLimits",
    },
  ];

  const renderQuotaField = (group: LimitGroup) => (
    <FormField
      control={control}
      name={name(group.quotaKey)}
      render={({ field }) => (
        <FormItem>
          <FormLabel className={classes.quotaLabel}>Monthly quota</FormLabel>
          <FormControl>
            <Input
              type="number"
              min={0}
              disabled={disabled}
              value={field.value === null || field.value === undefined ? "" : field.value}
              placeholder="Unlimited"
              onChange={(e) =>
                field.onChange(e.target.value === "" ? null : Number.parseInt(e.target.value, 10))
              }
            />
          </FormControl>
          <FormMessage />
        </FormItem>
      )}
    />
  );

  const renderRateLimitField = (group: LimitGroup) => (
    <FormField
      control={control}
      name={name(group.rateLimitKey)}
      render={({ field }) => (
        <FormItem>
          <FormControl>
            <RateLimitArrayInput
              value={field.value ?? []}
              onChange={field.onChange}
              disabled={disabled}
            />
          </FormControl>
          <FormMessage />
        </FormItem>
      )}
    />
  );

  return (
    <Stack gap="sm">
      <div>
        <Title order={3} size="h5">
          Limits
        </Title>
        <Text mt={4} size="sm" c="dimmed">
          Empty quota means unlimited, 0 blocks the resource. Rate limit windows accept values like
          5m, 1h or 24h.
        </Text>
      </div>

      <div className={classes.table}>
        <div className={classes.grid}>
          {limitGroups.map((group) => (
            <Stack key={group.quotaKey} gap="md" className={classes.group}>
              <Title order={4} size="h6">
                {group.title}
              </Title>

              {renderQuotaField(group)}
              {renderRateLimitField(group)}
            </Stack>
          ))}
        </div>
      </div>
    </Stack>
  );
};
