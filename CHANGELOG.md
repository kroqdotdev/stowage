# Changelog

All notable changes to this project will be documented in this file.

The release process follows semantic versioning once the project reaches `1.0.0`.
Until then, version numbers still communicate upgrade risk:

- patch = fixes and low-risk operational changes
- minor = new features and notable improvements
- major = intentional breaking changes

## [Unreleased]

## [0.4.0] - 2026-12-07

### Added

- `AUTH_COOKIE_SECURE=false` to allow sign-in over plain HTTP on a trusted
  network. The cookie stays `Secure` by default. Installs updated in place
  keep their old compose file, so add
  `AUTH_COOKIE_SECURE: ${AUTH_COOKIE_SECURE:-}` under the `app` service's
  `environment` (or download the new `docker-compose.release.yml`) before
  setting it in `.env`.

### Fixed

- Signing in over plain HTTP on a LAN address no longer loops between
  `/login` and `/dashboard`. The sign-in and setup forms now confirm the
  session after signing in and explain the problem when the browser drops the
  cookie, and the server refuses sign-in from a plain-HTTP origin while the
  cookie is `Secure` ([#10](https://github.com/kroqdotdev/stowage/issues/10)).
- Wrapped bullets in release notes now render as one item in
  Settings > Updates, and the notes come before the image list.

## [0.3.0] - 2026-11-09

### Added

- Settings > Updates for admins: the installed version and build, newer
  releases with their notes, and a one-click update when the optional
  `updater` sidecar runs (`--profile updater`), with the compose commands shown
  otherwise.
- Published `stowage-updater` release image.
- `/api/health` now reports the running version.

### Changed

- Rebuilt the UI in the Workshop design: concrete background, charcoal
  sidebar, one amber primary, cards for objects and sheets for lists, a
  phone layout with bottom navigation, and an asset scan flow.
- Release images are built natively per platform (amd64 on the self-hosted
  runner, arm64 on GitHub's arm runner) and merged into multi-arch manifests,
  with layer caches kept in GHCR.

## [0.2.0] - 2026-04-21

### Added

- Deployable release bundle via `docker-compose.release.yml` using published GHCR images.
- Published `stowage-caddy` release image for the optional built-in TLS proxy.
- Release deployment modes for app-only, app plus PocketBase, or full stack.

### Changed

- Updated the in-app logo, favicon, and app icons to the new branding asset set.

## [0.1.0] - 2026-04-21

### Added

- Initial self-hosted Stowage release.
- Next.js app for asset management, labels, schedules, attachments, and admin flows.
- PocketBase-backed auth, storage, migrations, and Docker deployment support.
- Configurable Docker app and host ports via env vars.
- Optional built-in TLS termination with Caddy for public-domain deployments.
- Tag-driven release automation for GitHub Releases and GHCR Docker images.
