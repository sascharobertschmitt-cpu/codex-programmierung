# AFTERHOURS — OWN THE NIGHT. | Venue asset pilot
**Status: real asset integration, not the finished city.** Base: Claude's 3D lab commit c50f5e64b7a323d60772432c083ba329387ef986. Isolated entry point: `aal-you-ready/play/labs/afterhours-asset-lab.html`. The existing lab and multiplayer game remain untouched.

![Blender render of the exported models (not a browser screenshot)](venues-preview.jpg)

## What is here
- Two original authored industrial venues, with bevelled architecture, masonry arches, mullions, illuminated entrances and roof equipment. GLB files carry baked-in PBR material textures (color/normal/roughness). No external texture URLs at runtime. Front marker `AFTERHOURS_FRONT`, metres, Y-up glTF.
- Bar: 1,916,872 bytes, 20,120 triangles, 8 meshes. Club: 2,333,140 bytes, 29,032 triangles, 10 meshes. Shared materials per stage; geometry grouped by material.
- Asset adapter loads each GLB once and clones it into the three existing parcel anchors; preserves collider, plot stage, equipment, avatar and camera code. Original procedural stage remains a fallback on missing/invalid GLB. The lab reports fallback as a failed test, not a visual success.
- This is a visual prototype, not a playable production board or finished interiors. The other street, buildings, old avatar models, lighting, equipment and gameplay are inherited. Existing equipment may need repositioning to fit the new architecture.

## Preview and tests
Serve repository root with `python -m http.server 8080`; open `http://localhost:8080/aal-you-ready/play/labs/afterhours-asset-lab.html?q=high&cam=street`. Also check `?q=low&cam=overview` (use a supported tier from the page).
Test all stages, equipment levels, camera presets and avatars. Inspect `window.TEST_RESULT` in DevTools. Requires pinned Babylon.js 7.54.3 CDN + local GLBs.

Executed: Blender 4.3.2 exported both GLBs, reimported them and rendered the preview; actual Babylon 7.54.3 NullEngine loaded and cloned six models, checked orientation, stage visibility, collider identity and simulated missing club fallback. JavaScript syntax checked. **Not executed:** actual WebGL browser or mobile FPS/interaction tests (browser unavailable in build environment). NullEngine does not test texture rendering, GPU frame time or lighting. Do not merge to release until screenshot quality and real phones have passed.

## Reproduce the models
With Blender 4.3+, Python 3, curl, Pillow:
```sh
cd aal-you-ready/tools/visual
python fetch_textures.py
blender -b -t 6 --python build_venues.py -- textures out
```
Copy `out/venue-bar.glb` and `out/venue-club.glb` to `../../play/labs/assets/venues/` after reviewing. The source script also reimports both GLBs and produces `out/venues-preview.png` and a preview .blend. The large intermediate texture/source render files are intentionally not committed. `texture-provenance.json` pins source URL and checksum for every map.

## Licenses
Original venue geometry is authored for this project. The texture maps are Poly Haven CC0 assets: [dark brick](https://polyhaven.com/a/dark_brick_wall), [concrete](https://polyhaven.com/a/rough_concrete), [corrugated iron](https://polyhaven.com/a/rusty_corrugated_iron), [asphalt](https://polyhaven.com/a/asphalt_05). [Poly Haven license](https://polyhaven.com/en/license). Asphalt is used in the offline preview, not yet in the runtime city. No proprietary game art copied.

## Next large work package for Claude (one branch, no production deployment)
1. Run the new asset lab on real WebGL, produce screenshots from street, overview and close camera at high + low quality. Test missing asset fallback and stage/equipment/avatars. Fix orientation, clipping, equipment positions, exposure and glow before expanding the city. Measure actual FPS on at least one iPhone/Android and desktop. Target 30 FPS mobile, 60 FPS desktop; report raw measurements and device. 
2. Replace surrounding procedural façades and street surfaces with a coherent modular industrial district. Keep original board and authoritative game state separate. Design 4–6 distinct original building modules (brick factory, warehouse, corner bar, industrial hall, shutter workshop, alley) and street props. Reuse PBR material sets and meshes. No random blocks/colored placeholders as final visuals. Implement visual LODs, material reuse, stable parcel IDs, shadow/reflection budgets. Design a complete 3D board district with readable plot boundaries and visible upgrade progression.
3. Build actual avatar assets from user-approved references and existing rig/animation workflow, rather than inventing unrelated characters. Use separate low/high GLBs, consistent scale, rigs and clips, test loading/camera readability. Personal reference images stay private unless expressly approved for repository publication.
4. Keep code, assets, source recipe, licensing, previews and tests together. Add a large quality report/hand-off to repo referencing exact screenshots, commit, test devices, unresolved issues, and how to reproduce. No release merge or production database changes until explicit acceptance.
5. For Silvester, prioritize one polished, complete block with working property states and reliable 2D fallback over a sprawling untested city.

**No full-city quality approval yet.** The visual lead reviews a real screenshot of a representative street before other blocks are copied.
