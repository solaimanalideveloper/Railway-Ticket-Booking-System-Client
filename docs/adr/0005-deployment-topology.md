# ADR-0005: Deployment topology remains unresolved

- **Status:** Open
- **Date:** 2026-12-11

## Context

PROJECT.md lists deployment topology for the Next.js web app and Express API, and MongoDB hosting, as unresolved decisions.

## Decision

No hosting platform, provider, or production topology is selected. The logical architecture has a Next.js runtime, an Express API runtime, and a MongoDB replica set. Cookie requirements need a shared parent domain or proxy.

## Consequences

- Treat this as a logical component view, not a deployment commitment.
- Resolve hosting, network boundaries, environments, monitoring, backups, and operational ownership before deployment.
- Do not infer cloud provider, container platform, or managed service.
