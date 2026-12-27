# Third-party source intake

This is an inventory template, not a claim that external code is already included. See SOURCES.lock.json for repository, observed license metadata, exact commit and intended use. Verify actual license/NOTICE at pinned commit and separately verify assets before copying, especially fonts, artwork, 3D models and sounds. Keep appropriate license text alongside any redistributed code. No new dependencies installed in this checkpoint.

For each accepted import record: source ID, exact commit/tag, original file(s), destination(s), modifications, SPDX license, license/NOTICE paths, asset provenance, tests and acceptance date. Preserve existing third-party notices and credits. References alone are not runtime dependencies.

| Source | Destination | License / NOTICE | Status |
|---|---|---|---|
| New external modules | TBD | verify per source | Research only |
| Quaternius Downtown City MegaKit, free Standard subset (111 modules + 3 prefab buildings; one prefab `Building_Medium_2_001` is packed) via mirror `tilakpatell/tilakverse-assets` @ `85064399bbdacc0e8cc50807179490314bc4ff1c` | `tools/visual/district-v2/modules.manifest.json` (pinned, per-file Git blob SHA verified by `fetch_modules.py`); packed to `play/labs/assets/district-v3/kit.json`, `kit.bin`, `textures/` by `pack_kit.py` | CC0 1.0 (`tools/visual/district-v2/LICENSE-QUATERNIUS.txt`, from the pack's `License_Standard.txt`) | Used in the isolated District V3 lab only. Modifications: handedness flip, JPEG re-encode, textures downscaled to 512 px, prefab trimmed at runtime |
| Kenney City Kit Roads (`construction-barrier`, `construction-cone`) and Quaternius Stylized Nature MegaKit (`Fern`) via `petroulacl/fps-buildings-env-kit` @ `1dd8e932402deb82422920df2e7fd079391e55d3` | same manifest (`extras`), SHA verified | Kenney: CC0 (`License.txt` in the mirror). Fern: CC0 as stated by the mirror README; upstream pack not independently verified | District V3 lab only; three Kenney props are low-poly and visually inconsistent with the Quaternius PBR style (see README) |
| Repo-own GLBs `club_speaker_pa212.glb`, `club_sub_118.glb`, `sofa_02.glb` | `play/assets/`; packed by the same manifest (`extras.local`), speakers decimated to ~2.4k / ~1.8k triangles | project-owned (earlier authored/sourced assets; original provenance as recorded for those files) | District V3 lab only |

## Generated architecture kit (Kesselhaus V4) — original work
`tools/visual/district-v2/gen/*.py` produce the `Gen_*` modules and all `GEN_*` textures (brick, stone, roof, slabs, asphalt, concrete, corrugated metal, interior and crowd atlases, light decals, foliage) procedurally with numpy and Pillow from fixed seeds. No external model, texture or photograph is used; no third-party licence applies to these outputs. Dependencies: numpy (BSD-3-Clause), Pillow (HPND). The 116 packed Quaternius Downtown City MegaKit modules (CC0) are unchanged.

## Generated street kit additions (Kesselhaus V4.1) — original work
`gen/genpeople.py`, tree/tuft/tree-pit/stanchion/rope/carpet/wash generators in `gen/genarch.py` and the palette atlas `GEN_Folk.png` are original, deterministic code written for this project (no external meshes, textures or likenesses). Same terms as the rest of the generated kit.
| Ara 3D Gen export (`ara-avatar-generator` @1e647c9) | `play/assets/avatars/*.glb` (4 Looks, Mesh/Texturen/Skeleton, Emotes Cheer/Wave/Laugh) | Code MIT; MakeHuman base/skins/hair/clothes CC0 1.0 (`scripts/ASSETS_LICENSE.txt`); CMU-derived clips NOT used | Test integration, Provenienz-Rückfrage offen (README nennt anderes Repo) |
| Quaternius Universal Animation Library Free (`universal-animation` @e24c23c) | retargeted clips Idle/Walk/Run/Dance/Punch/Hit_reaction/Sit_idle/Talk/Interact inside the avatar GLBs | CC0 1.0 | Test integration |
| glTF-Transform, meshoptimizer, sharp | `tools/avatar` (offline only, not shipped) | MIT / MIT / Apache-2.0 | Tool |
| Hartwich tap-race / air-hockey / light-trails | none (evaluated, not imported; originals written) | Apache-2.0 | Not used |
| `@fontsource/bebas-neue` 6.0.0, `@fontsource/inter` 6.0.1 (npm) | `play/victory/fonts/*.woff2` (latin subset, unmodified) | SIL OFL 1.1 (`play/victory/fonts/LICENSE-*.txt`) | Used by the isolated victory ceremony; fonts are provisional (design system V1) |
| Theatre.js, tween.js, canvas-confetti, party.js | none (evaluated, not imported) | `@theatre/core` Apache-2.0, `@theatre/studio` AGPL-3.0-only, MIT, ISC, MIT | Not used, see `play/victory/ABNAHMEBERICHT.md` |
