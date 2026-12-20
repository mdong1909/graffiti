import { stripe } from '@documenso/lib/server-only/stripe';

export const isPriceSeatsBased = async (priceId: string) => {
  const foundStripePrice = await stripe.prices.retrieve(priceId, {
    expand: ['product'],
  });

  const product = foundStripePrice.product;

  if (typeof product !== 'object' || product.deleted) {
    return false;
  }

  return product.metadata.isSeatBased === 'true';
};
