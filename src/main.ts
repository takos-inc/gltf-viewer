import "./style.css";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { DRACOLoader } from "three/examples/jsm/loaders/DRACOLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { GLTFExporter } from "three/examples/jsm/exporters/GLTFExporter.js";
import { createSampleScene } from "./samples";

const app = document.getElementById("app")!;
app.innerHTML = `
  <div class="shell">
    <header class="topbar">
      <div class="brand">
        <img src="/favicon.svg" alt="glTF Viewer" />
        <span>glTF Viewer</span>
        <span class="brand-sub">3D glTF / GLB Inspector</span>
      </div>
      <div class="toolbar">
        <input id="file-input" type="file" accept=".glb,.gltf,.bin,.png,.jpg,.jpeg,.webp" multiple hidden />
        <button id="btn-open" type="button" class="primary">Open .glb / .gltf</button>
        <select id="sample-select" aria-label="Built-in sample model">
          <option value="orbital">Sample: Orbital Core</option>
          <option value="pbr-grid">Sample: PBR Material Grid</option>
          <option value="polyhedron">Sample: Architectural Polyhedron</option>
        </select>
        <button id="btn-reset-cam" type="button">Reset Camera</button>
        <button id="btn-screenshot" type="button">Screenshot PNG</button>
        <button id="btn-export-glb" type="button">Export GLB</button>
      </div>
    </header>

    <div class="workspace">
      <main id="viewport" class="viewport-wrap">
        <div id="model-badge" class="viewport-badge">Loading...</div>
        <div class="viewport-hint">Drag &amp; drop .glb / .gltf anywhere · Orbit: Left Drag · Pan: Right Drag · Zoom: Scroll</div>
        <div id="drop-overlay" class="drop-overlay">Drop .glb or .gltf files to inspect</div>
      </main>

      <aside class="inspector">
        <section class="panel-section">
          <h2 class="section-title">Scene Statistics</h2>
          <div class="stats-grid">
            <div class="stat-card"><div class="stat-label">Meshes</div><div id="stat-meshes" class="stat-value">0</div></div>
            <div class="stat-card"><div class="stat-label">Triangles</div><div id="stat-tris" class="stat-value">0</div></div>
            <div class="stat-card"><div class="stat-label">Vertices</div><div id="stat-verts" class="stat-value">0</div></div>
            <div class="stat-card"><div class="stat-label">Materials</div><div id="stat-mats" class="stat-value">0</div></div>
            <div class="stat-card"><div class="stat-label">Textures</div><div id="stat-tex" class="stat-value">0</div></div>
            <div class="stat-card"><div class="stat-label">Bounds (m)</div><div id="stat-bounds" class="stat-value">-</div></div>
          </div>
        </section>

        <section class="panel-section">
          <h2 class="section-title">Display &amp; Lighting</h2>
          <div class="toggle-list">
            <label class="toggle-row">
              <span>Wireframe</span>
              <input id="chk-wireframe" data-testid="toggle-wireframe" type="checkbox" />
            </label>
            <label class="toggle-row">
              <span>Floor Grid</span>
              <input id="chk-grid" type="checkbox" checked />
            </label>
            <label class="toggle-row">
              <span>Axes Helper</span>
              <input id="chk-axes" type="checkbox" />
            </label>
            <label class="toggle-row">
              <span>Auto-Rotate</span>
              <input id="chk-autorotate" type="checkbox" checked />
            </label>
            <label class="toggle-row">
              <span>Lighting Rig</span>
              <select id="sel-lighting">
                <option value="studio">Studio Neutral</option>
                <option value="warm">Warm Sunset Rim</option>
                <option value="cool">Cool Lab</option>
                <option value="dark">High Contrast Dark</option>
              </select>
            </label>
          </div>
          <div class="slider-row">
            <span>Exposure: <strong id="val-exposure">1.10</strong></span>
            <input id="rng-exposure" type="range" min="0.2" max="2.5" step="0.05" value="1.1" />
          </div>
        </section>

        <section class="panel-section">
          <h2 class="section-title">Animations</h2>
          <div class="anim-controls">
            <select id="sel-anim" disabled><option>No animations</option></select>
            <button id="btn-play" type="button" disabled>Pause</button>
          </div>
          <div class="slider-row">
            <span>Speed: <strong id="val-speed">1.0x</strong></span>
            <input id="rng-speed" type="range" min="0.1" max="3" step="0.1" value="1.0" />
          </div>
        </section>

        <section class="panel-section">
          <h2 class="section-title">Scene Graph</h2>
          <div id="scene-tree" class="tree-list"></div>
        </section>
      </aside>
    </div>
  </div>
  <div id="toast" class="toast" role="status" aria-live="polite"></div>
`;

const viewport = document.getElementById("viewport")!;
const modelBadge = document.getElementById("model-badge")!;
const dropOverlay = document.getElementById("drop-overlay")!;
const fileInput = document.getElementById("file-input") as HTMLInputElement;
const sampleSelect = document.getElementById("sample-select") as HTMLSelectElement;
const chkWireframe = document.getElementById("chk-wireframe") as HTMLInputElement;
const chkGrid = document.getElementById("chk-grid") as HTMLInputElement;
const chkAxes = document.getElementById("chk-axes") as HTMLInputElement;
const chkAutoRotate = document.getElementById("chk-autorotate") as HTMLInputElement;
const selLighting = document.getElementById("sel-lighting") as HTMLSelectElement;
const rngExposure = document.getElementById("rng-exposure") as HTMLInputElement;
const valExposure = document.getElementById("val-exposure")!;
const selAnim = document.getElementById("sel-anim") as HTMLSelectElement;
const btnPlay = document.getElementById("btn-play") as HTMLButtonElement;
const rngSpeed = document.getElementById("rng-speed") as HTMLInputElement;
const valSpeed = document.getElementById("val-speed")!;
const sceneTree = document.getElementById("scene-tree")!;
const toastEl = document.getElementById("toast")!;

let toastTimer: number | undefined;
function showToast(msg: string) {
  toastEl.textContent = msg;
  toastEl.classList.add("visible");
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => toastEl.classList.remove("visible"), 2200);
}

// Renderer & Scene setup (100% offline RoomEnvironment IBL)
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.1;
renderer.outputColorSpace = THREE.SRGBColorSpace;
viewport.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0b1120);

const pmrem = new THREE.PMREMGenerator(renderer);
const neutralEnv = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environment = neutralEnv;

const camera = new THREE.PerspectiveCamera(48, 1, 0.01, 1000);
camera.position.set(3.4, 2.4, 4.2);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.06;
controls.autoRotate = true;
controls.autoRotateSpeed = 1.4;

const hemiLight = new THREE.HemisphereLight(0xdbeafe, 0x1e293b, 0.8);
const keyLight = new THREE.DirectionalLight(0xffffff, 1.4);
keyLight.position.set(4, 6, 4);
const rimLight = new THREE.DirectionalLight(0x38bdf8, 0.6);
rimLight.position.set(-4, 3, -4);
scene.add(hemiLight, keyLight, rimLight);

const gridHelper = new THREE.GridHelper(12, 24, 0x334155, 0x1e293b);
scene.add(gridHelper);

const axesHelper = new THREE.AxesHelper(2.5);
axesHelper.visible = false;
scene.add(axesHelper);

// Offline Draco + Meshopt configured GLTFLoader
const dracoLoader = new DRACOLoader();
dracoLoader.setDecoderPath("/libs/draco/");
const gltfLoader = new GLTFLoader();
gltfLoader.setDRACOLoader(dracoLoader);
gltfLoader.setMeshoptDecoder(MeshoptDecoder);

let currentRoot: THREE.Object3D | null = null;
let mixer: THREE.AnimationMixer | null = null;
let currentClips: THREE.AnimationClip[] = [];
let activeAction: THREE.AnimationAction | null = null;
let isPlaying = true;
let playbackSpeed = 1.0;

function applyWireframe(enabled: boolean) {
  if (!currentRoot) return;
  currentRoot.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const m of mats) {
        if ("wireframe" in m) {
          (m as THREE.MeshStandardMaterial).wireframe = enabled;
        }
      }
    }
  });
}

function fitCameraToObject(obj: THREE.Object3D) {
  const box = new THREE.Box3().setFromObject(obj);
  const size = box.getSize(new THREE.Vector3());
  const center = box.getCenter(new THREE.Vector3());
  const maxDim = Math.max(size.x, size.y, size.z, 0.5);
  const dist = (maxDim / (2 * Math.tan((camera.fov * Math.PI) / 360))) * 1.75;

  camera.position.set(center.x + dist * 0.72, center.y + dist * 0.48, center.z + dist * 0.85);
  camera.near = Math.max(maxDim / 500, 0.01);
  camera.far = Math.max(maxDim * 100, 500);
  camera.updateProjectionMatrix();
  controls.target.copy(center);
  controls.update();
}

function inspectScene(obj: THREE.Object3D) {
  let meshes = 0;
  let tris = 0;
  let verts = 0;
  const materials = new Set<THREE.Material>();
  const textures = new Set<THREE.Texture>();
  const treeLines: { depth: number; type: string; name: string }[] = [];

  function walk(node: THREE.Object3D, depth: number) {
    treeLines.push({ depth, type: node.type, name: node.name || "(unnamed)" });
    if (node instanceof THREE.Mesh) {
      meshes++;
      const geom = node.geometry as THREE.BufferGeometry;
      const pos = geom.getAttribute("position");
      if (pos) verts += pos.count;
      if (geom.index) {
        tris += Math.round(geom.index.count / 3);
      } else if (pos) {
        tris += Math.round(pos.count / 3);
      }
      const mats = Array.isArray(node.material) ? node.material : [node.material];
      for (const m of mats) {
        materials.add(m);
        for (const val of Object.values(m)) {
          if (val instanceof THREE.Texture) textures.add(val);
        }
      }
    }
    for (const child of node.children) {
      walk(child, depth + 1);
    }
  }
  walk(obj, 0);

  const box = new THREE.Box3().setFromObject(obj);
  const size = box.getSize(new THREE.Vector3());

  document.getElementById("stat-meshes")!.textContent = meshes.toLocaleString();
  document.getElementById("stat-tris")!.textContent = tris.toLocaleString();
  document.getElementById("stat-verts")!.textContent = verts.toLocaleString();
  document.getElementById("stat-mats")!.textContent = materials.size.toLocaleString();
  document.getElementById("stat-tex")!.textContent = textures.size.toLocaleString();
  document.getElementById("stat-bounds")!.textContent = `${size.x.toFixed(1)}×${size.y.toFixed(1)}×${size.z.toFixed(1)}`;

  sceneTree.innerHTML = treeLines
    .slice(0, 120)
    .map(
      (n) =>
        `<div class="tree-node" style="padding-left:${6 + Math.min(n.depth, 6) * 12}px"><span class="kind">${n.type}</span>${n.name}</div>`,
    )
    .join("");
}

function mountModel(name: string, obj: THREE.Object3D, animations: THREE.AnimationClip[]) {
  if (currentRoot) {
    scene.remove(currentRoot);
  }
  if (mixer) {
    mixer.stopAllAction();
    mixer = null;
  }

  currentRoot = obj;
  scene.add(obj);
  modelBadge.textContent = name;
  applyWireframe(chkWireframe.checked);
  fitCameraToObject(obj);
  inspectScene(obj);

  currentClips = animations;
  selAnim.innerHTML = "";
  if (animations.length > 0) {
    mixer = new THREE.AnimationMixer(obj);
    animations.forEach((clip, idx) => {
      const opt = document.createElement("option");
      opt.value = String(idx);
      opt.textContent = clip.name || `Clip ${idx + 1} (${clip.duration.toFixed(1)}s)`;
      selAnim.appendChild(opt);
    });
    selAnim.disabled = false;
    btnPlay.disabled = false;
    isPlaying = true;
    btnPlay.textContent = "Pause";
    playClip(0);
  } else {
    const opt = document.createElement("option");
    opt.textContent = "No animations";
    selAnim.appendChild(opt);
    selAnim.disabled = true;
    btnPlay.disabled = true;
    activeAction = null;
  }
}

function playClip(idx: number) {
  if (!mixer || !currentClips[idx]) return;
  mixer.stopAllAction();
  activeAction = mixer.clipAction(currentClips[idx]);
  activeAction.timeScale = playbackSpeed;
  activeAction.play();
  activeAction.paused = !isPlaying;
}

function loadSample(kind: "orbital" | "pbr-grid" | "polyhedron") {
  const sample = createSampleScene(kind);
  mountModel(sample.name, sample.scene, sample.animations);
}

async function loadDroppedFiles(fileList: FileList | File[]) {
  const files = Array.from(fileList);
  const mainFile = files.find((f) => /\.(glb|gltf)$/i.test(f.name));
  if (!mainFile) {
    showToast("Please select a .glb or .gltf file");
    return;
  }

  const blobMap = new Map<string, string>();
  for (const f of files) {
    blobMap.set(f.name, URL.createObjectURL(f));
  }

  const manager = new THREE.LoadingManager();
  manager.setURLModifier((url) => {
    const base = url.split("/").pop() || url;
    return blobMap.get(base) || url;
  });

  const loader = new GLTFLoader(manager);
  loader.setDRACOLoader(dracoLoader);
  loader.setMeshoptDecoder(MeshoptDecoder);

  try {
    const mainUrl = blobMap.get(mainFile.name)!;
    const gltf = await loader.loadAsync(mainUrl);
    mountModel(mainFile.name, gltf.scene, gltf.animations);
    showToast(`Loaded ${mainFile.name}`);
  } catch (err) {
    showToast(`Failed to load model: ${err instanceof Error ? err.message : String(err)}`);
  } finally {
    for (const url of blobMap.values()) {
      URL.revokeObjectURL(url);
    }
  }
}

// UI event wiring
document.getElementById("btn-open")!.addEventListener("click", () => fileInput.click());
fileInput.addEventListener("change", () => {
  if (fileInput.files && fileInput.files.length > 0) {
    void loadDroppedFiles(fileInput.files);
    fileInput.value = "";
  }
});

sampleSelect.addEventListener("change", () => {
  loadSample(sampleSelect.value as "orbital" | "pbr-grid" | "polyhedron");
});

document.getElementById("btn-reset-cam")!.addEventListener("click", () => {
  if (currentRoot) fitCameraToObject(currentRoot);
});

document.getElementById("btn-screenshot")!.addEventListener("click", () => {
  renderer.render(scene, camera);
  const url = renderer.domElement.toDataURL("image/png");
  const a = document.createElement("a");
  a.href = url;
  a.download = "gltf-viewer-screenshot.png";
  a.click();
  showToast("Saved screenshot PNG");
});

document.getElementById("btn-export-glb")!.addEventListener("click", () => {
  if (!currentRoot) return;
  const exporter = new GLTFExporter();
  exporter.parse(
    currentRoot,
    (res) => {
      if (res instanceof ArrayBuffer) {
        const blob = new Blob([res], { type: "model/gltf-binary" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = "scene-export.glb";
        a.click();
        URL.revokeObjectURL(url);
        showToast("Exported scene-export.glb");
      }
    },
    (err) => showToast(`Export error: ${String(err)}`),
    { binary: true, animations: currentClips },
  );
});

chkWireframe.addEventListener("change", () => applyWireframe(chkWireframe.checked));
chkGrid.addEventListener("change", () => {
  gridHelper.visible = chkGrid.checked;
});
chkAxes.addEventListener("change", () => {
  axesHelper.visible = chkAxes.checked;
});
chkAutoRotate.addEventListener("change", () => {
  controls.autoRotate = chkAutoRotate.checked;
});

selLighting.addEventListener("change", () => {
  const mode = selLighting.value;
  if (mode === "warm") {
    scene.background = new THREE.Color(0x16111c);
    keyLight.color.setHex(0xffedd5);
    keyLight.intensity = 1.7;
    rimLight.color.setHex(0xfb923c);
    rimLight.intensity = 1.1;
  } else if (mode === "cool") {
    scene.background = new THREE.Color(0x091524);
    keyLight.color.setHex(0xe0f2fe);
    keyLight.intensity = 1.6;
    rimLight.color.setHex(0x22d3ee);
    rimLight.intensity = 1.0;
  } else if (mode === "dark") {
    scene.background = new THREE.Color(0x05070d);
    keyLight.color.setHex(0xffffff);
    keyLight.intensity = 2.0;
    rimLight.color.setHex(0x818cf8);
    rimLight.intensity = 0.9;
  } else {
    scene.background = new THREE.Color(0x0b1120);
    keyLight.color.setHex(0xffffff);
    keyLight.intensity = 1.4;
    rimLight.color.setHex(0x38bdf8);
    rimLight.intensity = 0.6;
  }
});

rngExposure.addEventListener("input", () => {
  const v = Number(rngExposure.value);
  renderer.toneMappingExposure = v;
  valExposure.textContent = v.toFixed(2);
});

selAnim.addEventListener("change", () => playClip(Number(selAnim.value)));
btnPlay.addEventListener("click", () => {
  isPlaying = !isPlaying;
  btnPlay.textContent = isPlaying ? "Pause" : "Play";
  if (activeAction) activeAction.paused = !isPlaying;
});

rngSpeed.addEventListener("input", () => {
  playbackSpeed = Number(rngSpeed.value);
  valSpeed.textContent = `${playbackSpeed.toFixed(1)}x`;
  if (activeAction) activeAction.timeScale = playbackSpeed;
});

// Drag & Drop support
viewport.addEventListener("dragover", (e) => {
  e.preventDefault();
  dropOverlay.classList.add("active");
});
viewport.addEventListener("dragleave", () => dropOverlay.classList.remove("active"));
viewport.addEventListener("drop", (e) => {
  e.preventDefault();
  dropOverlay.classList.remove("active");
  if (e.dataTransfer?.files && e.dataTransfer.files.length > 0) {
    void loadDroppedFiles(e.dataTransfer.files);
  }
});

function handleResize() {
  const rect = viewport.getBoundingClientRect();
  const w = Math.max(1, rect.width);
  const h = Math.max(1, rect.height);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h, false);
}

const clock = new THREE.Clock();
function animate() {
  requestAnimationFrame(animate);
  const dt = clock.getDelta();
  if (mixer && isPlaying) {
    mixer.update(dt);
  }
  controls.update();
  renderer.render(scene, camera);
}

handleResize();
window.addEventListener("resize", handleResize);
loadSample("orbital");
animate();
