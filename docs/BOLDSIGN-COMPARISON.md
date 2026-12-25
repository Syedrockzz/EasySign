# BoldSign comparison

This is a feature comparison for the current local EasySign implementation. BoldSign is a separate commercial product; its capabilities vary by plan and change over time.

| Area | EasySign status | Next work |
| --- | --- | --- |
| PDF and signing fields | Partial: signature, initials, date, text, checkbox; move and resize | Dropdown, radio, name, field properties, optional fields, validation |
| Templates | Create from PDF or document, roles, recipient assignment, edit, duplicate, delete, search, merge and field editing restrictions | Shared access controls, default recipient details management, import/export, tags |
| Signing | Partial: private links, typed and drawn signatures, completed PDF | Reviewer role, signing order, decline and reassignment |
| Delivery | Manual links; CC roles stored | Email invitations, CC delivery, reminders and expiration |
| Audit | Local event timestamps and completed PDF | Downloadable completion certificate, authentication evidence and tamper protection |
| Identity | Workspace login and private signing links | Signer authentication options, stronger verification and policy controls |
| Platform | Local workspace and organization membership | API keys, webhooks, integrations, bulk sending and operational hardening |

## Template workflow

1. Open Templates and choose Create template.
2. Upload a PDF and define signer or CC roles.
3. Place and save fields, then save the template.
4. Use Edit details to control whether senders can change fields. Locking requires a signature field for every signer.
5. Use template to assign real recipients. Select multiple templates and choose Merge selected to create a combined draft.

Editing a layout opens a working document. Save changes to the draft details first, save the fields, then update the template.

## References

- [Create a template](https://support.boldsign.com/kb/article/31/create-template)
- [Use a template](https://support.boldsign.com/kb/article/46/send-signature-request-using-template)
- [Template field configuration](https://support.boldsign.com/kb/article/21643/use-template-field-configuration)
- [Duplicate a template](https://support.boldsign.com/kb/article/45/copy-or-duplicate-template)
- [Merge templates](https://support.boldsign.com/kb/article/48/merge-multiple-templates)
- [Form fields](https://support.boldsign.com/kb/article/12635/available-form-fields-in-boldsign)
- [Reviewer role](https://support.boldsign.com/kb/article/18986/is-it-possible-to-have-a-reviewer-role-in-template)
- [Signing order](https://support.boldsign.com/kb/article/13927/allow-signers-sign-in-particular-order)
- [Audit trail](https://support.boldsign.com/kb/article/25861/what-is-the-audit-trail-certificate-of-completion)
