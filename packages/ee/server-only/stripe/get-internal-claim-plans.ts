import { stripe } from '@documenso/lib/server-only/stripe';
import { INTERNAL_CLAIM_ID, internalClaims } from '@documenso/lib/types/subscription';
import type { InternalClaim } from '@documenso/lib/types/subscription';
import { toHumanPrice } from '@documenso/lib/universal/stripe/to-human-price';
import { isOneOf } from '@documenso/lib/utils/one-of';
import { clone } from 'remeda';
import type Stripe from 'stripe';

export type InternalClaimPlans = {
  [key in INTERNAL_CLAIM_ID]: InternalClaim & {
    monthlyPrice?: Stripe.Price & {
      product: Stripe.Product;
      isVisibleInApp: boolean;
      friendlyPrice: string;
    };
    yearlyPrice?: Stripe.Price & {
      product: Stripe.Product;
      isVisibleInApp: boolean;
      friendlyPrice: string;
    };
  };
};

/**
 * Returns the main Documenso plans from Stripe.
 */
export const getInternalClaimPlans = async (): Promise<InternalClaimPlans> => {
  const { data: prices } = await stripe.prices.search({
    query: `active:'true' type:'recurring'`,
    expand: ['data.product'],
    limit: 100,
  });

  const plans: InternalClaimPlans = clone(internalClaims);

  prices.forEach((price) => {
    // The product is expanded by the list call; a string or deleted product has no claim.
    const product = price.product;

    if (typeof product !== 'object' || product.deleted) {
      return;
    }

    const { claimId } = product.metadata;
    const productClaimId = isOneOf(Object.values(INTERNAL_CLAIM_ID), claimId) ? claimId : undefined;
    const isVisibleInApp = price.metadata.visibleInApp === 'true';

    if (!productClaimId || !Object.values(INTERNAL_CLAIM_ID).includes(productClaimId)) {
      return;
    }

    let usdPrice = toHumanPrice(price.unit_amount ?? 0);

    if (price.recurring?.interval === 'month') {
      if (product.metadata['isSeatBased'] === 'true') {
        usdPrice = '50';
      }

      plans[productClaimId].monthlyPrice = {
        ...price,
        isVisibleInApp,
        product,
        friendlyPrice: `$${usdPrice} ${price.currency.toUpperCase()}`.replace('.00', ''),
      };
    }

    if (price.recurring?.interval === 'year') {
      if (product.metadata['isSeatBased'] === 'true') {
        usdPrice = '480';
      }

      plans[productClaimId].yearlyPrice = {
        ...price,
        isVisibleInApp,
        product,
        friendlyPrice: `$${usdPrice} ${price.currency.toUpperCase()}`.replace('.00', ''),
      };
    }
  });

  return plans;
};
