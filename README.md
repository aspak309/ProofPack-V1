# ProofPack — Final V1 foundation

## Main files
- `extension/index.html` — application shell
- `extension/app.js` — main application controller and core workflow
- `extension/style.css` — complete UI
- `extension/manifest.json` — Chrome MV3 manifest
- `extension/service-worker.js` — screenshot capture bridge
- `extension/content.js` — webpage metadata reader
- `extension/settings.html` — privacy/data settings
- `site/index.html` + `site/site.css` — public landing page

## Install
1. Open Chrome desktop.
2. Visit `chrome://extensions`.
3. Enable Developer mode.
4. Click Load unpacked.
5. Select the `extension` folder.
6. Pin ProofPack.
7. Open an HTTP/HTTPS webpage and press Capture.

## Included V1 functionality
Cases, active case, evidence capture, screenshots, metadata, notes, tags, timeline, search, evidence viewer, editing, deleting, backup/restore, report preview and print-to-PDF, settings and local-first storage.

## Important
This is a production-oriented foundation, not a claim of legal evidentiary certification. A future release should add integrity hashes, optional encrypted sync, authentication, stronger export metadata, automated tests and Chrome Web Store privacy disclosures before public launch.
