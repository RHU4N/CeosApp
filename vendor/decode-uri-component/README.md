# CommonJS compatibility backport

This directory contains the official MIT-licensed `decode-uri-component` 0.5.1 implementation, verified against the npm tarball integrity recorded in `UPSTREAM.json`.

Its linear malformed-input decoder includes the fixes for [GHSA-vcc3-ghjq-m6fr](https://github.com/advisories/GHSA-vcc3-ghjq-m6fr) and [GHSA-qr28-fpjm-wq7f](https://github.com/advisories/GHSA-qr28-fpjm-wq7f). The upstream function body is unchanged. Only the `export default` declaration is removed and a synchronous CommonJS export is appended, preserving the 0.2 API's `+` to space normalization. This lets the existing CommonJS `query-string` 7 consumer used by Expo Router 57 receive the actual security fix without an incompatible ESM override or SDK migration.

The root dependency and override must resolve the Router consumer to this local package. Tests exercise that real consumer, valid UTF-8, malformed data, flags, repeated keys and request links. The malicious-input regression runs in an isolated worker with a deadline. A provenance test reconstructs the unmodified upstream source and verifies its SHA-256.

Do not change the version to suppress an audit result without changing and verifying the implementation. On future SDK upgrades, remove this backport once the installed Router dependency chain already uses an upstream fixed decoder, then rerun security, compatibility and native QA. The MIT license and upstream types are retained.
