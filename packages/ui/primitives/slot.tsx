import { useMergedRef } from '@mantine/hooks';
import { Children, cloneElement, isValidElement } from 'react';
import type { HTMLAttributes, ReactNode, Ref, SyntheticEvent } from 'react';

type SlottedProps = HTMLAttributes<HTMLElement>;

export type SlotProps = SlottedProps & {
  children?: ReactNode;
  ref?: Ref<HTMLElement>;
};

type ChildProps = SlottedProps & {
  ref?: Ref<HTMLElement>;
};

type Handler = (event: SyntheticEvent<HTMLElement>) => void;

/**
 * Renders its one child with these props merged in, for `asChild`. Merges like Radix's Slot did, which callers
 * rely on: both event handlers run (the child's first), class names join, style objects merge with the
 * child's winning, and any other child prop overrides the slot's.
 */
export const Slot = ({ children, ref, ...slotProps }: SlotProps) => {
  const childRef = isValidElement<ChildProps>(children) ? children.props.ref : undefined;
  // Memoised like Radix's composed ref: a new callback ref each render makes React detach and reattach it, and
  // callers whose ref sets state (floating toolbars, popover anchors) then render again and again.
  const mergedRef = useMergedRef(ref, childRef);

  if (!isValidElement<ChildProps>(children)) {
    return Children.count(children) > 1 ? Children.only(null) : null;
  }

  return cloneElement(children, {
    ...mergeProps(slotProps, children.props),
    ref: ref ? mergedRef : childRef,
  });
};

export const mergeProps = (slotProps: SlottedProps, childProps: SlottedProps): SlottedProps => {
  const slotValues = new Map<string, unknown>(Object.entries(slotProps));
  const childEntries: Array<[string, unknown]> = Object.entries(childProps);
  const handlers = new Map<string, Handler>();

  for (const [name, childValue] of childEntries) {
    const slotValue = slotValues.get(name);

    if (!/^on[A-Z]/.test(name) || !isHandler(slotValue)) {
      continue;
    }

    if (isHandler(childValue)) {
      handlers.set(name, composeHandlers(childValue, slotValue));
    } else if (childValue === undefined) {
      handlers.set(name, slotValue);
    }
  }

  const className = [slotProps.className, childProps.className].filter(Boolean).join(' ');

  return {
    ...slotProps,
    ...childProps,
    ...Object.fromEntries(handlers),
    ...(className ? { className } : null),
    ...(slotProps.style || childProps.style
      ? {
          style: {
            ...slotProps.style,
            ...childProps.style,
          },
        }
      : null),
  };
};

export const composeHandlers =
  <E,>(childHandler: (event: E) => void, slotHandler: (event: E) => void) =>
  (event: E) => {
    childHandler(event);
    slotHandler(event);
  };

const isHandler = (value: unknown): value is Handler => typeof value === 'function';
