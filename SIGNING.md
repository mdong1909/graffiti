# Signing Certificate

Graffiti needs a signing certificate to digitally sign documents. For how to generate and convert one, see the inherited Documenso docs in `apps/docs`, which still apply:

- [Signing Certificate](apps/docs/content/docs/self-hosting/configuration/signing-certificate/index.mdx): Overview and all certificate options
- [Local Certificate](apps/docs/content/docs/self-hosting/configuration/signing-certificate/local.mdx): Generate a self-signed `.p12` certificate with OpenSSL

Graffiti reads the certificate from env, not from a file (see `apps/graffiti/env.ts`):

- `SIGNING_TRANSPORT=local` signs with a P12 certificate: put it base64-encoded in `SIGNING_P12_BASE64` and its passphrase in `SIGNING_PASSPHRASE`. In `vp dev`, an unset certificate falls back to the example one in `packages/signing/transports/dev-certificate.ts`; a deployed app refuses to sign without one.
- `SIGNING_TRANSPORT=csc` signs through a remote CSC provider (`SIGNING_CSC_PROVIDER_BASE_URL` and its OAuth client).

On a deployed app these are Void secrets, which only the owner sets.
