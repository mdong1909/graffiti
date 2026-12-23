# Signing Certificate

Graffiti needs a signing certificate to digitally sign documents. It reads the certificate from env, not from a file (see `apps/graffiti/env.ts`):

- `SIGNING_TRANSPORT=local` (the default) signs with a P12 certificate: put it base64-encoded in `SIGNING_P12_BASE64` and its passphrase in `SIGNING_PASSPHRASE`. In `vp dev`, an unset certificate falls back to the example one in `packages/signing/transports/dev-certificate.ts`; a deployed app refuses to sign without one.
- `SIGNING_TRANSPORT=csc` signs through a remote CSC provider. See [Remote signing](#remote-signing-csc).

On a deployed app these are Void secrets, which only the owner sets.

## Choosing a certificate

A self-signed certificate is free and still shows whether a document changed after signing, but PDF readers such as Adobe Acrobat warn that they can't verify who signed. For a signature Acrobat trusts, buy a certificate from a vendor on the [Adobe Approved Trust List](https://helpx.adobe.com/acrobat/kb/approved-trust-list1.html).

## Generating a self-signed certificate

Run these in a folder outside the repository, so the key can't be committed.

1. Create a private key:

   ```bash
   openssl genrsa -out private.key 2048
   ```

2. Create a certificate valid for one year. OpenSSL asks for the organization's details, which readers of the signed PDF can see:

   ```bash
   openssl req -new -x509 -key private.key -out certificate.crt -days 365
   ```

3. Combine them into a P12 file, and set a strong passphrase when asked:

   ```bash
   openssl pkcs12 -export -out certificate.p12 -inkey private.key -in certificate.crt
   ```

4. Delete the unencrypted key and keep `certificate.p12` and its passphrase somewhere safe:

   ```bash
   rm private.key certificate.crt
   ```

## Using a certificate you bought

A `.pfx` file is already a P12 file. Combine separate PEM files into one, leaving out `-certfile` if the vendor sent no intermediate certificates:

```bash
openssl pkcs12 -export -out certificate.p12 -inkey private.key -in certificate.crt -certfile chain.crt
```

Convert DER files to PEM first:

```bash
openssl x509 -inform DER -in certificate.der -out certificate.crt
```

```bash
openssl rsa -inform DER -in private.der -out private.key
```

## Encoding it for `SIGNING_P12_BASE64`

The value must be on one line. On macOS:

```bash
base64 -i certificate.p12 | tr -d '\n'
```

On Linux:

```bash
base64 -w 0 certificate.p12
```

## Checking a certificate

Check the passphrase:

```bash
openssl pkcs12 -in certificate.p12 -noout
```

Check when it expires, and replace it before then:

```bash
openssl pkcs12 -in certificate.p12 -nokeys | openssl x509 -noout -dates
```

## Timestamps

Set `SIGNING_TIMESTAMP_AUTHORITY` to add a trusted timestamp to each signature, so it can still be validated after the certificate expires. It takes RFC 3161 server URLs, such as `http://timestamp.digicert.com`, separated by commas with no spaces. The local transport picks one at random for each signature.

`SIGNING_REASON` and `SIGNING_CONTACT_INFO` set the reason and contact embedded in each signature. They default to "Signed by Graffiti" and `APP_URL`.

## Remote signing (CSC)

With `SIGNING_TRANSPORT=csc`, each recipient signs through a trust service provider that supports the Cloud Signature Consortium API, for advanced (AES) or qualified (QES) signatures. It applies to the whole app.

1. Register Graffiti with the provider as an OAuth client, with the callback URL `<APP_URL>/api/csc/oauth/callback`.
2. Set `SIGNING_CSC_PROVIDER_BASE_URL`, `SIGNING_CSC_OAUTH_CLIENT_ID` and `SIGNING_CSC_OAUTH_CLIENT_SECRET`.
3. Set `SIGNING_TIMESTAMP_AUTHORITY`, which CSC signing requires. It uses the first URL.
4. Optionally set `SIGNING_CSC_SIGNATURE_LEVEL` to `AES` (the default) or `QES`, for envelopes whose sender picks neither.

An envelope keeps the signature level it was created with, so finish the ones in progress before switching transport.
