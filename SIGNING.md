# Signing Certificate

Graffiti needs a signing certificate to digitally sign documents. For how to generate and convert one, see the Documenso documentation, which still applies:

- [Signing Certificate](https://docs.documenso.com/docs/self-hosting/configuration/signing-certificate): Overview and all certificate options
- [Local Certificate](https://docs.documenso.com/docs/self-hosting/configuration/signing-certificate/local): Generate a self-signed `.p12` certificate with OpenSSL

Graffiti reads the certificate from env, not from a file (see `apps/graffiti/env.ts`):

- `SIGNING_TRANSPORT=local` signs with a P12 certificate: put it base64-encoded in `SIGNING_P12_BASE64` and its passphrase in `SIGNING_PASSPHRASE`. In `vp dev`, an unset certificate falls back to the example one in `packages/signing/transports/dev-certificate.ts`; a deployed app refuses to sign without one.
- `SIGNING_TRANSPORT=csc` signs through a remote CSC provider (`SIGNING_CSC_PROVIDER_BASE_URL` and its OAuth client).

On a deployed app these are Void secrets, which only the owner sets.
