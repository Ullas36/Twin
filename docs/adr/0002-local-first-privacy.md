# ADR-0002: Local-first by default

**Status:** accepted, 2026-12-11

**Context.** Users and universities are wary of tools that watch students. Our differentiator is that we help without surveillance.

**Decision.** Drift detection runs only on the device and keeps no history. Private mode plans with rules on the device. The server stores counts and minutes, never window titles. Campus reports hide any group under 10 people (`K_ANON = 10` in core).

**Consequences.** Cloud AI quality is opt-in. Some analytics, such as "which apps distract people most", are impossible by design.
