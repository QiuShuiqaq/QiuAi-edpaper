# Spec: Remaining MVP Release Slice

## Context

The core MVP flow is already implemented:

- upload PDF or DOCX
- parse and chunk documents
- build retrieval-ready evidence
- generate outline and section drafts
- keep citations traceable
- edit and export the draft

The remaining gap is release quality, not feature breadth.

## Objective

Make the current MVP easier to deploy, verify, and diagnose without changing the product workflow.

This slice focuses on:

- runtime health visibility
- deployment composition
- explicit degraded-mode reporting
- release documentation

## Non Goals

- no new writing features
- no background worker system
- no multi-agent orchestration
- no provider-specific business logic
- no replacement of local storage fallbacks

## Requirements

### 1. System Health Endpoint

Add a server route that reports the status of:

- application runtime
- PostgreSQL connectivity
- parser runtime availability
- model provider configuration
- storage directories

The endpoint must distinguish:

- `ready`
- `degraded`
- `unavailable`

### 2. Parser Runtime Detection

The system must check whether the Docling parser runtime is callable before the user hits a processing failure.

It should report:

- configured Python binary
- parser script presence
- artifacts directory presence
- whether the parser runtime can be invoked

### 3. Database Detection

The system must report:

- whether `DATABASE_URL` is configured
- whether PostgreSQL is reachable
- whether schema initialization has succeeded

If the database is unavailable, the app can still remain usable through the existing local fallback path, but health must be marked as degraded.

### 4. Deployment Composition

Add an application service to `compose.yaml` so local deployment can be started through Docker Compose instead of only a standalone database container.

The compose setup must:

- keep PostgreSQL as the default dependency
- expose the app on port `3000`
- support health checks
- keep environment-driven provider configuration

### 5. Documentation

Update the README and release checklist so a developer can:

1. start dependencies
2. start the app
3. verify runtime health
4. understand parser limitations inside containers

## Acceptance Criteria

- `/api/system/health` returns structured runtime status
- Docker Compose can start PostgreSQL and the app service
- health status clearly shows when parser runtime is missing
- release docs explain the difference between ready and degraded states
- existing build verification still passes
