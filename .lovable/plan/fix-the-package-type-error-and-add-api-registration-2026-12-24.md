# Fix the package type error and add API registration

## Goal

Fix the type mismatch reported after the TanStack package update, then let administrators register external APIs and use a real built-in sample endpoint with the existing monitoring pipeline.

## Verified context

- The installed direct TanStack versions are `@tanstack/react-router` 1.170.41, `@tanstack/react-start` 1.168.60, and `@tanstack/router-plugin` 1.168.42.
- The root route currently assigns its `ErrorComponent` function directly to `errorComponent`, while preserving error reporting and a retry action.
- `/api/public/ingest` already validates event payloads, authenticates with an ingest key, and sends accepted events through `processEvent()`.
- Admin-only actions already retrieve and rotate the ingest key. API documentation currently includes illustrative endpoints; no API registry table or API-registration screen was found.
- No current build-errors log is available in this workspace, so the exact type failure must be reproduced before changing the routing code.

## Plan

1. Reproduce the reported type failure with the project's build/typecheck flow. Match the root error component to the installed TanStack contract while keeping its current recovery and error-reporting behavior; change package versions only if the reproduced failure shows incompatible declarations.
2. Add a Lovable Cloud table for registered APIs, with a display name, validated base URL, optional description, active state, creator, and timestamps. Add an optional API reference to request events so events can be attributed without breaking existing clients. Regenerate the project database types and apply role-appropriate read and admin-write policies.
3. Add admin-guarded actions and an API management screen to register, view, activate/deactivate, and remove APIs. Show each API's request count and last event, plus copyable integration instructions that use the existing ingestion contract and do not store third-party credentials.
4. Extend ingestion to accept an optional registered API ID, validate that it refers to an active API, and persist the association. Preserve existing payload compatibility for events that omit the ID.
5. Add a small, validated built-in sample API endpoint that records its requests through the same server-side `processEvent()` pipeline. Document the real endpoint and provide a copyable cURL example using the configured ingest key.
6. Verify API validation and event attribution, exercise the new screen and sample endpoint, and confirm the newest build/typecheck result is clean.

## Technical details

- Keep monitoring writes server-side; do not allow clients to bypass ingestion or call detection directly.
- Treat API registration as linking/labeling and event attribution, not automatic scanning or proxying of the external API. The external service must forward request telemetry to Sentinel's ingest URL.
- Keep API records within the project's existing shared monitoring model; do not add tenant isolation without a separate requirement.
- Use the existing authentication and role checks. Limit API administration to admins, and keep public sample responses free of private monitoring data.