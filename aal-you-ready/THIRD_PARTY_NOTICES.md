# Third-party source intake

This is an inventory template, not a claim that external code is already included. See SOURCES.lock.json for repository, observed license metadata, exact commit and intended use. Verify actual license/NOTICE at pinned commit and separately verify assets before copying, especially fonts, artwork, 3D models and sounds. Keep appropriate license text alongside any redistributed code. No new dependencies installed in this checkpoint.

For each accepted import record: source ID, exact commit/tag, original file(s), destination(s), modifications, SPDX license, license/NOTICE paths, asset provenance, tests and acceptance date. Preserve existing third-party notices and credits. References alone are not runtime dependencies.

| Source | Destination | License / NOTICE | Status |
|---|---|---|---|
| Ara 3D Gen export (`ara-avatar-generator` @1e647c9) | `play/assets/avatars/*.glb` (4 Looks, Mesh/Texturen/Skeleton, Emotes Cheer/Wave/Laugh) | Code MIT; MakeHuman base/skins/hair/clothes CC0 1.0 (`scripts/ASSETS_LICENSE.txt`); CMU-derived clips NOT used | Test integration, Provenienz-Rückfrage offen (README nennt anderes Repo) |
| Quaternius Universal Animation Library Free (`universal-animation` @e24c23c) | retargeted clips Idle/Walk/Run/Dance/Punch/Hit_reaction/Sit_idle/Talk/Interact inside the avatar GLBs | CC0 1.0 | Test integration |
| glTF-Transform, meshoptimizer, sharp | `tools/avatar` (offline only, not shipped) | MIT / MIT / Apache-2.0 | Tool |
| Hartwich tap-race / air-hockey / light-trails | none (evaluated, not imported; originals written) | Apache-2.0 | Not used |
