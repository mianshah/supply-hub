<!--
Sync Impact Report
- Version change: (unversioned template) → 1.0.0
- Modified principles (template placeholder → new title):
  - [PRINCIPLE_1_NAME] → I. Secrets Stay Out of Code
  - [PRINCIPLE_2_NAME] → II. Supplier Data Isolation (Database-Enforced)
  - [PRINCIPLE_3_NAME] → III. Validate Every Input Against a Shared Schema
  - [PRINCIPLE_4_NAME] → IV. Every Feature Ships With Green Tests
  - [PRINCIPLE_5_NAME] → V. Stock Is an Append-Only Transactional Ledger
- Added sections: Security & Data Constraints; Development Workflow & Quality Gates; Governance
- Removed sections: none
- Templates (read the constitution at runtime; not modified by this command):
  - .specify/templates/plan-template.md: Constitution Check should cover I–V
  - .specify/templates/spec-template.md / tasks-template.md: test tasks required per IV
- Follow-up TODOs: none. RATIFICATION_DATE set to first adoption date (2026-12-14).
-->

# Supply Hub Constitution

## Core Principles

### I. Secrets Stay Out of Code

- Secrets (passwords, API keys, tokens, connection strings with credentials) MUST NOT appear
  in source code, configuration committed to Git, test fixtures, logs, or commit history.
- Secrets MUST be read from environment variables at runtime. Locally they are loaded from a
  `.env` file that is git-ignored; only `.env.example` with fake values is committed.
- A secret that is committed by mistake MUST be treated as leaked and rotated; deleting the
  commit is not sufficient.

**Rationale**: A leaked, cloned, or forked repository must never leak passwords.

### II. Supplier Data Isolation (Database-Enforced)

- A supplier MUST only be able to read or modify its own data. Supplier A MUST NEVER see
  Supplier B's prices, purchase orders, or volumes, directly or through aggregates, exports,
  error messages, or search results.
- Isolation MUST be enforced by the database itself (e.g., row-level security policies scoped
  to the authenticated supplier), not only by application-layer filters. A missing `WHERE`
  clause in application code MUST NOT be able to expose another supplier's rows.
- Every feature touching supplier-scoped data MUST include a test proving that one supplier
  cannot access another supplier's data.

**Rationale**: Suppliers are often competitors; a single cross-supplier leak destroys trust
and may carry legal consequences. Defense must not depend on every query being written
correctly.

### III. Validate Every Input Against a Shared Schema

- All input (HTTP requests, queue/worker messages, file imports, CLI arguments, webhooks)
  MUST be validated against a schema at every entry point before it reaches business logic
  or the database.
- Schemas MUST live in shared code (`packages/`) and be reused by every app that produces or
  consumes the same data, so that one definition governs each shape.
- Invalid input MUST be rejected with a clear, structured error that states which field
  failed and why, without leaking internal details or other suppliers' data.

**Rationale**: Bad or malicious data must never reach business logic or storage; a single
shared schema prevents apps from drifting apart.

### IV. Every Feature Ships With Green Tests

- Every feature MUST ship with its own automated tests covering its functional behaviour,
  including the isolation (II), validation (III), and ledger (V) rules it touches.
- The full test suite MUST pass before a change is merged or deployed. A red suite blocks
  the merge; tests MUST NOT be skipped, disabled, or deleted to make a build pass.

**Rationale**: Broken features must never be pushed into production.

### V. Stock Is an Append-Only Transactional Ledger

- Stock quantities MUST NEVER be overwritten or deleted in place. Every stock change MUST be
  recorded as a new row in a stock ledger (movement, quantity delta, reason, reference such
  as the PO, actor, timestamp).
- Current stock levels are derived from the ledger (or from projections rebuilt from it).
- All writes belonging to one business operation (e.g., receiving goods against a PO and
  updating its status) MUST occur inside a single database transaction, so that all succeed
  or all fail together.

**Rationale**: An append-only ledger gives a complete audit trail and makes every stock level
explainable; transactions prevent partial updates and inconsistent stock.

## Security & Data Constraints

- `.env` and `.env.*` (except `.env.example`) MUST remain in `.gitignore`.
- Database access roles used by the apps MUST NOT bypass the isolation policies of
  Principle II; any privileged role (e.g., for migrations) MUST be documented and limited.
- Schema migrations that touch supplier-scoped tables MUST keep isolation policies in place
  and MUST NOT introduce update/delete paths on the stock ledger.

## Development Workflow & Quality Gates

- Every plan (`/speckit-plan`) MUST include a Constitution Check against Principles I–V and
  justify any deviation explicitly.
- Every task list (`/speckit-tasks`) MUST include test tasks for the feature (Principle IV).
- Code review MUST verify: no secrets in the diff, database-enforced isolation for new
  supplier-scoped data, schema validation at new entry points, ledger-only stock changes
  inside transactions, and a green test suite.

## Governance

- This constitution supersedes all other practices and guidance in this repository. Where
  another document conflicts with it, the constitution wins.
- Amendments are made via `/speckit-constitution`, recorded in a commit that explains the
  change, and reviewed before merge.
- Versioning follows semantic versioning: MAJOR for removing or redefining a principle,
  MINOR for adding a principle or section or materially expanding guidance, PATCH for
  clarifications and wording fixes.
- Compliance is checked at plan time (Constitution Check), at task generation, and in every
  code review. Non-compliance blocks the merge unless an amendment is ratified first.

**Version**: 1.0.0 | **Ratified**: 2026-12-14 | **Last Amended**: 2026-12-14
