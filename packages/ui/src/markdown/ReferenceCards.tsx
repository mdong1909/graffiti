import type { DirectiveData } from "@graffiti/shared/markdown/markdownDirectives.ts";

import { ReferenceEmbed } from "../ReferenceEmbed.tsx";
import type { Island } from "./islands.ts";

import classes from "./ReferenceCards.module.css";

/**
 * A paragraph of references standing alone, drawn as a row of cards (`markReferenceCards`): each
 * its island's card in a `ReferenceEmbed`, side by side where there's room.
 */
export function ReferenceCards({
  islands,
  cards,
}: {
  islands: ReadonlyArray<Island>;
  cards: ReadonlyArray<DirectiveData>;
}) {
  return (
    <div className={classes.cards}>
      {cards.map((card, index) => {
        const island = islands.find((each) => each.name === card.name);
        const data = { ...card.attributes, label: card.label };
        const drawn = island?.drawCard(data);
        return drawn ? (
          <ReferenceEmbed key={index} href={island?.href(data) ?? undefined}>
            {drawn}
          </ReferenceEmbed>
        ) : null;
      })}
    </div>
  );
}
