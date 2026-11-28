# ALLY Handover merge
- [x] Port ALLY frontend and isolate its styles/API.
- [x] Add Handover page, patient/reason prefill, and dashboard links.
- [x] Test navigation, private-link handling, and Teman regressions (live provider operations require a private ALLY demo link; full UI flow checked with a synthetic external API fixture).

# Unified Teman demo
- [x] Shared workflow header and unified family-plan styling.
- [x] Evidence card, appointment defaults, dashboard plan status, and focused QR layout.
- [x] Existing tests and projector/phone checks (real evidence read; ALLY request/acceptance return flow checked against a simulated external service, not live providers).

# Same-origin ALLY API
- [x] Forward ALLY requests and uploads through Teman with a 30-second timeout.
- [x] Switch the default browser API path, preserving the environment override.
- [x] Verify health (200) and dummy-token rejection (401) through the dev server; run tests.

# Caregiver questions
- [x] Add elder-specific, evidence-grounded AI Gateway answers to the dashboard.
- [x] Test context isolation and answer handling; verify a real question in the app (real Gateway answer with check-in evidence, no-data elder, projector/phone layouts; 48 tests pass).
