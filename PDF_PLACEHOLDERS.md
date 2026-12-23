# PDF Placeholders

Type `{{signature, r1}}` into a document in Word, Google Docs or any other editor, export it as a PDF, and Graffiti turns it into a signature field for the first recipient on upload. The text is covered with a white rectangle and the field takes its place. The code is in `packages/server/src/pdf/auto-place-fields.ts` and `helpers.ts` beside it.

## Format

```
{{FIELD_TYPE, RECIPIENT, option1=value1, option2=value2}}
```

```
{{name, r1, fontSize=14}}
{{text, r1, required=true, label=Company Name}}
{{number, r1, minValue=0, maxValue=100, value=50}}
{{initials, r2, fontFamily=handwriting}}
{{text, r2, readOnly=true, text=Contract #12345}}
```

- The field type and recipient can be in any case. Option names and values must be written exactly as shown.
- A value can't contain a comma, `=` or `}`.
- A placeholder with an unknown field type or no recipient is ignored, and its text stays in the PDF.

## Field types

`signature`, `free_signature`, `initials`, `name`, `email`, `date`, `text`, `number`, `radio`, `checkbox` and `dropdown`.

A placeholder can't list the choices of a `radio`, `checkbox` or `dropdown` field. Add those in the editor after uploading.

## Recipients

`r1`, `r2`, `r3` and so on say whose field it is.

- **Uploading a new document** creates a recipient for each number, called "Recipient 1" with the address `recipient.1@example.com`. Replace them with real people before sending.
- **Adding or replacing a file in a draft that has recipients** uses those: `r1` is the first in signing order. The upload fails if a number is higher than the number of recipients.
- **Adding or replacing a file in a draft with no recipients** removes the placeholder text but creates no fields.

## Options

Signature fields take no options.

| Option           | Fields                                    | Values                                              |
| ---------------- | ----------------------------------------- | --------------------------------------------------- |
| `required`       | All                                       | `true` or `false`                                   |
| `readOnly`       | All                                       | `true` or `false`                                   |
| `label`          | All                                       | Text                                                |
| `placeholder`    | All                                       | Text shown before the field is filled               |
| `fontSize`       | All                                       | 8 to 96                                             |
| `textAlign`      | Initials, name, email, date, text, number | `left`, `center` or `right`                         |
| `text`           | Text                                      | Text to fill in beforehand                          |
| `characterLimit` | Text                                      | Number                                              |
| `value`          | Number                                    | Number to fill in beforehand                        |
| `minValue`       | Number                                    | Number                                              |
| `maxValue`       | Number                                    | Number                                              |
| `numberFormat`   | Number                                    | Number format                                       |
| `fontFamily`     | Initials                                  | `sans-serif` or `handwriting` (18 point by default) |
| `direction`      | Radio, checkbox                           | `vertical` (the default) or `horizontal`            |

An option the field doesn't have is ignored. A value it doesn't allow, such as `fontSize=6`, makes the upload fail.

## Tips

- Keep each placeholder on one line, in a common font such as Arial or Times New Roman.
- The field is as wide and tall as the placeholder text. Make the text longer or larger for a bigger field.
- Placeholders are covered in white, so put them on a white background.
- Check the fields in the editor before sending.
