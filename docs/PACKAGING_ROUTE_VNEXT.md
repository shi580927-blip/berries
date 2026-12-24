# SDK-free public ZIP: vNext

This is a build-only transformation. Source index remains usable in a private preview (on a separate origin, explicit BERRIES_PREVIEW / BERRIES_REWARDED_MOCK flags). Do not use the generated public ZIP as a private review build; test flags and query-driven map editor/preview are disabled in release scripts, even when globals/query params are injected manually.

The selected root index determines whether route-map.js is needed. Its new route-v1 images, button sprites, chest state sprites, atlas WebP/JSON and reward frame are explicit, not a directory glob. All old loader references still present use their existing optimized image mappings. The build rejects unlisted or missing runtime URLs, new unexpected gate syntax, external script dependency, archive duplicates, or oversized ZIP (existing 20MB guard). It checks scripts via Node and executes actual SDK-free platform/campaign plus route preload against a mock loader to verify filenames, while real browser QA remains separate. It does NOT connect SDKs, accounts, provider console, release or deployments. In-game CC BY source and license attribution remain present; no new music/sounds added. Existing runtime source audio and optimization are kept as before.

Preserve previous output. Choose a new release directory, zip path and manifest path if rerunning. Example from repo root in a clean checkout:

```bash
BERRIES_RELEASE_DIR=/tmp/berries-vnext-release \\
BERRIES_RELEASE_NAME=/tmp/berries-vnext.zip \\
BERRIES_RELEASE_MANIFEST=/tmp/berries-vnext.json \\
python scripts/build_release.py
```

Fresh CI can keep the existing defaults. If a previous build failed partway, keep that directory for diagnosis and choose new paths. Do not copy any staging/review files into production. SDK-free archive still has no real ad or purchase capability; a platform-specific adapter and genuine provider callback QA are a separate step. This change does not constitute store moderation or release authorization.
