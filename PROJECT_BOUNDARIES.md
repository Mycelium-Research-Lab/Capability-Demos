# Project boundaries

Capability demo. Sample and public data only. No CUI.

## UI overlay

Mycelium Research Lab **B3-A Tactical Graphic Realism** (`Mycelium_UI_Design_System_v1`). No USWDS or agency theme overlay is required by the NCEM RFI or NCDIT RFP Lite demonstration packet.

## Type pair

- UI and headings: **IBM Plex Sans** (self-hosted `.woff2`, SIL OFL, `shared/b3a/fonts/`)
- Technical values, IDs, timestamps, coordinates, metrics: **IBM Plex Mono** with `tabular-nums`
- Do not load type from Google Fonts, Adobe Fonts, jsDelivr, unpkg, or any other CDN at runtime

## Theme default

Published GitHub Pages and local demo servers default to **Daylight Technical** for agency-office and briefing-room review. Users can switch to **Command Dark**. Preference is stored in `localStorage` key `mycelium-b3a-theme` and is shared across the hub and demos 1 through 5.
