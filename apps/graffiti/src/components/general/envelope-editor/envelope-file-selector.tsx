import { useCurrentEnvelopeRender } from '@graffiti/lib/client-only/providers/envelope-render-provider';
import { cn } from '@graffiti/ui/lib/utils';
import { ScrollArea } from '@graffiti/ui/primitives/scroll-area';

import classes from './envelope-file-selector.module.css';

type EnvelopeItemSelectorProps = {
  number: number;
  primaryText: React.ReactNode;
  secondaryText: React.ReactNode;
  isSelected: boolean;
  buttonProps: React.ButtonHTMLAttributes<HTMLButtonElement>;
  actionSlot?: React.ReactNode;
};

const EnvelopeItemSelector = ({
  number,
  primaryText,
  secondaryText,
  isSelected,
  buttonProps,
  actionSlot,
}: EnvelopeItemSelectorProps) => {
  return (
    <button
      type="button"
      title={typeof primaryText === 'string' ? primaryText : undefined}
      data-selected={isSelected || undefined}
      className={classes.item}
      {...buttonProps}
    >
      <div className={classes.number}>{number}</div>
      <div className={classes.text}>
        <div className={classes.primary}>{primaryText}</div>
        <div className={classes.secondary}>{secondaryText}</div>
      </div>
      {actionSlot ?? <div className={classes.dot} />}
    </button>
  );
};

type EnvelopeRendererFileSelectorProps = {
  fields: Array<{ envelopeItemId: string }>;
  className?: string;
  secondaryOverride?: React.ReactNode;
  renderItemAction?: (item: { id: string; title: string }) => React.ReactNode;
};

export const EnvelopeRendererFileSelector = ({
  fields,
  className,
  secondaryOverride,
  renderItemAction,
}: EnvelopeRendererFileSelectorProps) => {
  const { envelopeItems, currentEnvelopeItem, setCurrentEnvelopeItem } = useCurrentEnvelopeRender();

  return (
    <ScrollArea className={cn(classes.scrollArea, className)}>
      <div className={classes.list}>
        {envelopeItems.map((doc, i) => (
          <EnvelopeItemSelector
            key={doc.id}
            number={i + 1}
            primaryText={doc.title}
            secondaryText={
              secondaryOverride ??
              (fields.filter((field) => field.envelopeItemId === doc.id).length === 1
                ? '1 Field'
                : `${fields.filter((field) => field.envelopeItemId === doc.id).length} Fields`)
            }
            isSelected={currentEnvelopeItem?.id === doc.id}
            buttonProps={{
              onClick: () => setCurrentEnvelopeItem(doc.id),
            }}
            actionSlot={renderItemAction?.(doc)}
          />
        ))}
      </div>
    </ScrollArea>
  );
};
