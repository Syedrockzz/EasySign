# Public self signing plan

## Goal

Anyone can open EasySign, choose their own PDF, place their own signature, and download the signed file without creating an account. This is a separate flow from sending documents to other people.

## Recommended first release

Process the PDF in the visitor's browser. Keep the file and signature in memory for the current session; do not upload them to the workspace or create signing links. Closing or refreshing the page loses the session. Use the existing PDF.js viewer and pdf-lib dependency as the basis for the editor and export.

## Visitor journey

1. Open the public `/sign-pdf` page from a prominent **Sign your own PDF** button on the landing and login pages.
2. Choose or drop a PDF. Show the file name, size, page count, and a clear message for invalid, encrypted, or unsupported files.
3. Preview pages and move between them. Choose **Add signature**, then type or draw a signature. Offer a clear and replace action.
4. Click the page to place the signature; drag, resize, or remove it. Add initials, date, and text as optional tools. Allow multiple placements on different pages.
5. Review the placements and confirm the intent to sign. Export a new PDF and download it with a clear filename such as `contract-signed.pdf`.
6. Offer **Sign another PDF** to clear the session. Explain that the visitor should save the download before leaving.

## Development stages

### 1. Public entry and file handling

- Add the public page outside the authenticated workspace and link to it from public entry points.
- Read files locally with the browser File API. Validate the PDF header, enforce an initial 15 MB limit, and cap pages at 500. Handle corrupt files and PDFs requiring a password with a useful message.
- Avoid uploading document bytes or signature data. Do not put filenames, signatures, or document content into analytics, URLs, or logs.

### 2. Self signing editor

- Extract reusable parts of the PDF viewer and movable field controls without requiring a document ID, recipient, or server route.
- Store page number and normalized position and size for every placement. Account for page rotation and page dimensions when converting screen coordinates to PDF coordinates.
- Reuse typed signature styles and the drawing pad. Support touch, keyboard placement and adjustment, and accessible controls.
- Keep edits in browser memory; warn before discarding a session with changes.

### 3. PDF export

- Use pdf-lib in the browser to load the original PDF and draw the visitor's signature, initials, date, and text onto the selected pages.
- Render typed signatures to an image when needed for fonts or characters unsupported by the PDF standard fonts. Preserve the original file and download a new file using a temporary object URL, then release that URL.
- Show export progress and recoverable errors. Warn that editing a PDF can invalidate existing digital signatures. This feature adds a visible electronic signature; it does not issue a certificate or independent identity proof.

### 4. Quality and release

- Verify one and multiple pages, rotation, different page sizes, dragging and resizing, drawn and typed signatures, Unicode names, and correct placement in the downloaded PDF.
- Verify invalid, oversized, encrypted, and corrupt PDFs; export failure; mobile touch; keyboard access; and refresh or reset behavior.
- Verify a signed-out visitor can complete the entire flow and that no document or signature data leaves the browser.
- Add a concise privacy explanation and review the wording of consent before release.

## Acceptance criteria

- A signed-out visitor can sign and download their own PDF without an account, email, invitation, or server upload.
- The downloaded PDF contains the visible signatures at the selected positions and preserves the original pages.
- The visitor can correct or remove placements before downloading and can clear all session data afterward.
- Existing workspace sending and template workflows continue to use their current authenticated process.

## Later options

- Optional account sign-in to save a signed copy to a workspace, with explicit consent and tenant access controls.
- A separate hosted workflow for requesting other people's signatures, with invitations, identity checks, retention rules, and an audit trail.
- Additional tools such as annotations, saved personal signatures, and document history after privacy and storage decisions are made.
