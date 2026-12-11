# ADR-0001: One monorepo with a shared core

**Status:** accepted, 2026-12-11

**Context.** Twin ships on web, phone and desktop. The planner, session timing and parsers must behave the same on all three, and they must work offline.

**Decision.** One pnpm and Turborepo monorepo. Shared logic lives in `packages/core`: pure TypeScript with no runtime dependencies, tested once, and imported by every client and by the API.

**Consequences.** One CI pipeline and atomic changes across clients. Expo needs `node-linker=hoisted` in `.npmrc`. The desktop app is still CommonJS and has its own copy of the planner until it moves to TypeScript.
