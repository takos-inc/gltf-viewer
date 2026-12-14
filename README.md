# glTF Viewer (Takosumi / Takoform Edge)

Interactive 3D glTF 2.0 and GLB model viewer and inspector powered by Three.js with offline Draco & Meshopt decoding, PBR studio lighting, wireframe & bounds inspection, animation controls, and scene graph statistics.

This repository packages an offline-first static web application inspired by [donmccurdy/three-gltf-viewer](https://github.com/donmccurdy/three-gltf-viewer) and powered by [mrdoob/three.js](https://github.com/mrdoob/three.js) for one-click deployment on **Takosumi** and **Takoform Edge** using a **static-only `WorkerVersion`** (`handlers = []`, zero Worker code bundles, zero runtime CDN calls).

## Upstream Attribution & License

- **Upstream projects**:
  - [donmccurdy/three-gltf-viewer](https://github.com/donmccurdy/three-gltf-viewer) — Copyright (c) 2023 Don McCurdy (`MIT`)
  - [mrdoob/three.js](https://github.com/mrdoob/three.js) — Copyright © 2010-2026 three.js authors (`MIT`)
  - Bundled Draco glTF WASM decoder — Copyright The Draco Authors (`Apache-2.0`)
- **License**: `MIT` (see the `LICENSE` file in this repository)

## Features

- Drag-and-drop `.glb` and `.gltf` (+ linked `.bin` and textures) model loading directly in the browser
- Bundled local Draco WASM and Meshopt decoders (zero external CDN calls)
- Procedural IBL studio lighting (`RoomEnvironment` + custom lighting rigs) with exposure and background controls
- Live wireframe, floor grid, axis gizmo, auto-rotate, and animation playback controls
- Scene statistics (meshes, triangles, vertices, materials, textures, bounding box) and scene graph explorer
- Built-in interactive sample 3D scenes plus PNG screenshot and `.glb` export

## Deployment Architecture

The OpenTofu module under [`deploy/takoform-edge-v1/`](deploy/takoform-edge-v1/) provisions a pure static-asset Edge Worker using `registry.opentofu.org/takos-inc/edge` (`v1.0.1`):

- `edge_module_worker.app`
- `edge_static_asset_bundle.assets` (immutable `StaticAssetBundle/1.0.0` pinned by Git commit SHA and SHA-256 digest)
- `edge_worker_version.app` (`handlers = []`, `run_worker_first = false`, `not_found_handling = "single_page_application"`, zero Worker scripts)
- `edge_worker_deployment.app` (`weight = 10000`)
- `edge_worker_endpoint.app`

## Validation

```sh
cd deploy/takoform-edge-v1
tofu init -backend=false
tofu validate
```
