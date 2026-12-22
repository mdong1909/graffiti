---
title: Signing Certificate
description: Configure the X.509 signing certificate used for digital signatures in self-hosted Documenso.
---

# Signing Certificate

Configure the X.509 signing certificate used for digital signatures in self-hosted Documenso.

When a document is completed in Documenso, it is digitally signed using an X.509 certificate. This cryptographic signature provides:

- Proof of document authenticity
- Verification that the document has not been modified since signing
- Identity information about the signing entity

Self-hosted Documenso instances require a signing certificate. You can generate a self-signed certificate or purchase one from a Certificate Authority (CA).

- [Local Certificate](/docs/self-hosting/configuration/signing-certificate/local): Configure a local .p12 certificate file or base64-encoded contents.
- [Google Cloud HSM](/docs/self-hosting/configuration/signing-certificate/google-cloud-hsm): Hardware-based key protection with Google Cloud KMS.
- [CSC (AES / QES)](/docs/self-hosting/configuration/signing-certificate/csc-qes): Route signing through a third-party Trust Service Provider for Advanced and Qualified Electronic Signatures.
- [Timestamp Server](/docs/self-hosting/configuration/signing-certificate/timestamp-server): Add trusted timestamps and customise signature appearance.
- [Troubleshooting](/docs/self-hosting/configuration/signing-certificate/troubleshooting): Common certificate errors and solutions.

## Certificate Options

**Self-Signed**

A self-signed certificate is sufficient for most use cases where your industry has no special signing regulations.

**Advantages:**

- Free to create
- Full control over certificate details
- Works for internal and business documents

**Limitations:**

- PDF readers like Adobe Acrobat will not show a green checkmark
- Not recognized by Adobe's trust list
- Recipients see a warning that the signature cannot be verified

The certificate still includes your company details and guarantees document integrity.

**CA-Issued**

Purchase a certificate from a Certificate Authority if you need:

- Green checkmark in Adobe PDF readers
- Industry-specific compliance requirements
- Third-party signature validation

For Adobe recognition, choose a vendor from the [Adobe Approved Trust List](https://helpx.adobe.com/acrobat/kb/approved-trust-list1.html).

**Google Cloud HSM**

For deployments requiring hardware-based key protection, Documenso supports Google Cloud HSM. This provides:

- FIPS 140-2 Level 3 certified key storage
- Keys never leave the HSM
- Audit logging of all cryptographic operations

See [Google Cloud HSM](/docs/self-hosting/configuration/signing-certificate/google-cloud-hsm) for setup instructions.

**CSC (AES / QES)**

For Advanced and Qualified Electronic Signatures under eIDAS, Documenso integrates with third-party Trust Service Providers via the Cloud Signature Consortium API. Each recipient authenticates directly with the TSP, which holds the private key and issues the signature.

- Per-recipient identity verification by an accredited TSP
- Legally equivalent to a handwritten signature within the EU (QES)
- Instance-wide setting; one CSC provider per Documenso install

See [CSC (AES / QES)](/docs/self-hosting/configuration/signing-certificate/csc-qes) for setup instructions.
