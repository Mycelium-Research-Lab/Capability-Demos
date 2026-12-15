# Demo 4: Recovery Roadmap and Offline Assistant

> Capability demo.

This demonstration shows Deliverable 3 of NCDIT RFP Lite 41-900311: each technical gap gets a closure action, a business-owner role, and a milestone. Questions are answered only from files on this machine. `npm run draft` still drafts a county hazard section for the NCEM Risk Management Tool Rewrite, with zero outbound network calls.

Sample systems and sample county excerpts are fictional or public. This demo is not affiliated with or endorsed by NCDIT or NCEM, and it doesn't use NCDIT or NCEM systems or data.

## Run

```bash
npm run roadmap
npm run draft -- --fips 37183 --hazard "Riverine Flooding"
npm start
npm test
```

`npm start` serves http://127.0.0.1:4174.

These are independent capability demonstrations. They are not affiliated with or endorsed by NCDIT or NCEM, and they don't use NCDIT or NCEM systems or data.
