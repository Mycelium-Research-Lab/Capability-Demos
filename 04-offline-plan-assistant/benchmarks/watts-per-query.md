# Offline Plan Assistant - Latency & Energy Methodology

> Capability demo.

- **Execution Mode:** 100% local CPU-only deterministic retrieval & template synthesis (zero cloud API calls, zero GPU required).
- **Measured Cold Draft Time (`draftOfflinePlanSection`):** Typically `< 15 ms` on desktop CPU (parsing local JSON seed + markdown corpus).
- **Power Estimation Formula:**
  `Energy (Wh) = (CPU Package Power W * Latency s) / 3600`  
  At ~`25 W` active CPU package draw over `0.015 s`, one local draft consumes roughly `0.00010 Wh` (~`0.375 J`), illustrating why deterministic + small local retrieval pipelines keep air-gapped NCEM deployments responsive and low-power.
