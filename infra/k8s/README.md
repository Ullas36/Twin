# Kubernetes

Not needed on day one. Launch on a managed platform (Cloud Run, Fly.io or Render) with
the same Docker images, and move here once traffic or campus contracts need it
(see `docs/SCALING.md`, stage 3).

Secrets (`twin-api-env`) come from the cloud secret manager via External Secrets,
never from git.
