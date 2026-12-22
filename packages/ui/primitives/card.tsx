import { Card as MantineCard, Text, Title } from "@mantine/core";
import * as React from "react";

import { cn } from "../lib/utils";

import classes from "./card.module.css";

type CardProps = React.HTMLAttributes<HTMLDivElement> & {
  /** Draws the edge as a gradient from the accent, for a card that invites an action. */
  gradient?: boolean;
  degrees?: number;

  /**
   * Blurs what is behind the card. Defaults to true; set it false for drag and drop inside the card, which the
   * blur's stacking context breaks.
   */
  backdropBlur?: boolean;
};

const Card = React.forwardRef<HTMLDivElement, CardProps>(
  ({ className, style, gradient = false, degrees = 120, backdropBlur = true, ...props }, ref) => (
    <MantineCard
      ref={ref}
      padding={0}
      className={cn(
        classes.card,
        gradient && classes.gradient,
        backdropBlur && classes.blur,
        className,
      )}
      style={{ "--card-gradient-degrees": `${degrees}deg`, ...style }}
      {...props}
    />
  ),
);

Card.displayName = "Card";

const CardHeader = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  ({ className, ...props }, ref) => (
    <div ref={ref} className={cn(classes.header, className)} {...props} />
  ),
);

CardHeader.displayName = "CardHeader";

const CardTitle = React.forwardRef<HTMLHeadingElement, React.HTMLAttributes<HTMLHeadingElement>>(
  (props, ref) => <Title ref={ref} order={3} size="h4" {...props} />,
);

CardTitle.displayName = "CardTitle";

const CardDescription = React.forwardRef<
  HTMLParagraphElement,
  React.HTMLAttributes<HTMLParagraphElement>
>((props, ref) => <Text ref={ref} size="sm" c="dimmed" {...props} />);

CardDescription.displayName = "CardDescription";

const CardContent = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  ({ className, ...props }, ref) => (
    <div ref={ref} className={cn(classes.content, className)} {...props} />
  ),
);

CardContent.displayName = "CardContent";

export { Card, CardContent, CardDescription, CardHeader, CardTitle };
