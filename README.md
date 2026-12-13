# RailwayX

Railway ticket booking system monorepo using npm workspaces and MongoDB/Mongoose.

## Workspace layout

- `apps/api/` - Express API
- `apps/web/` - web application workspace
- `packages/shared/` - shared types, schemas, and utilities
- `docs/` - project requirements and architecture documentation

Mongoose models and development seed data belong under `apps/api/db/`. The API
owns database access; no separate database workspace is used.

## Commands

- `npm run dev` - start the API
- `npm run lint` - lint the repository
- `npm run typecheck` - type-check workspaces
- `npm test` - run workspace tests
