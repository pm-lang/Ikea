import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

// Shared easing helper
function easeOutBack(t) {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
}

function easeInOutCubic(t) {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function createWoodTexture(baseHex = "#d8ab78", grainHex = "#bc8852") {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = grainHex;
  ctx.globalAlpha = 0.24;
  for (let i = 0; i < 42; i++) {
    ctx.lineWidth = 1 + (i % 3);
    ctx.beginPath();
    const y = (i / 42) * 256;
    ctx.moveTo(0, y);
    ctx.bezierCurveTo(85, y + Math.sin(i) * 6, 170, y - Math.cos(i) * 6, 256, y);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createCardboardTexture(labelText = "IKEA FLAT-PACK") {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#c99b68";
  ctx.fillRect(0, 0, 512, 256);

  // Subtle corrugated lines
  ctx.fillStyle = "rgba(90, 55, 20, 0.08)";
  for (let y = 0; y < 256; y += 6) {
    ctx.fillRect(0, y, 512, 2);
  }

  // Blue & Yellow IKEA-inspired label strip
  ctx.fillStyle = "#0051ba";
  ctx.fillRect(28, 34, 210, 56);
  ctx.fillStyle = "#ffda1a";
  ctx.font = "bold 28px sans-serif";
  ctx.fillText(labelText, 42, 72);

  // Handling icons
  ctx.strokeStyle = "#3a2815";
  ctx.lineWidth = 4;
  ctx.strokeRect(380, 40, 88, 60);
  ctx.font = "bold 18px monospace";
  ctx.fillStyle = "#3a2815";
  ctx.fillText("THIS SIDE UP", 358, 128);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeRendererAndScene(container, camPos = [4, 3.2, 5]) {
  const width = Math.max(container.clientWidth, 320);
  const height = Math.max(container.clientHeight, 360);

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(width, height);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  container.innerHTML = "";
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();

  const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 100);
  camera.position.set(...camPos);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.07;
  controls.maxPolarAngle = Math.PI / 2 - 0.03;

  // Lighting
  const hemi = new THREE.HemisphereLight(0xffffff, 0xd8cfc2, 0.95);
  scene.add(hemi);

  const dir = new THREE.DirectionalLight(0xfffaf0, 1.35);
  dir.position.set(5, 8, 5);
  dir.castShadow = true;
  dir.shadow.mapSize.set(1024, 1024);
  dir.shadow.camera.near = 1;
  dir.shadow.camera.far = 25;
  const d = 6;
  dir.shadow.camera.left = -d;
  dir.shadow.camera.right = d;
  dir.shadow.camera.top = d;
  dir.shadow.camera.bottom = -d;
  scene.add(dir);

  const fill = new THREE.DirectionalLight(0xcbe2ff, 0.45);
  fill.position.set(-5, 3, -4);
  scene.add(fill);

  // Studio Shadow Floor
  const floorGeo = new THREE.CircleGeometry(7.5, 48);
  const floorMat = new THREE.MeshStandardMaterial({
    color: 0xf4f1ea,
    roughness: 0.92,
    metalness: 0.0
  });
  const floor = new THREE.Mesh(floorGeo, floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);

  const grid = new THREE.GridHelper(12, 24, 0xc7d2e4, 0xe4e8f0);
  grid.position.y = 0.005;
  scene.add(grid);

  const resizeObserver = new ResizeObserver(() => {
    const w = container.clientWidth;
    const h = container.clientHeight;
    if (w > 0 && h > 0) {
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    }
  });
  resizeObserver.observe(container);

  return { renderer, scene, camera, controls, floor, grid };
}

function createAllenKeyMesh() {
  const group = new THREE.Group();
  const metal = new THREE.MeshStandardMaterial({
    color: 0xd0d7e2,
    metalness: 0.85,
    roughness: 0.22
  });
  const longArm = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.72, 6), metal);
  longArm.rotation.z = Math.PI / 2;
  longArm.position.x = 0.36;
  const shortArm = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.24, 6), metal);
  shortArm.position.y = -0.12;
  group.add(longArm, shortArm);
  group.traverse((c) => {
    if (c.isMesh) c.castShadow = true;
  });
  return group;
}

function createLeafTableShape(scale = 1) {
  const shape = new THREE.Shape();
  shape.moveTo(0, -0.85 * scale);
  shape.bezierCurveTo(0.85 * scale, -0.85 * scale, 1.0 * scale, 0.2 * scale, 0, 1.05 * scale);
  shape.bezierCurveTo(-1.0 * scale, 0.2 * scale, -0.85 * scale, -0.85 * scale, 0, -0.85 * scale);
  return shape;
}

// =========================================================================
// 1. HERO 3D UNBOXING SCENE (LÖVET 1956 Table)
// =========================================================================
export function createHeroScene(container, onStateChange) {
  const { renderer, scene, camera, controls } = makeRendererAndScene(container, [3.4, 2.5, 4.1]);
  controls.enableZoom = false;
  controls.autoRotate = true;
  controls.autoRotateSpeed = 1.1;

  const cardboardTex = createCardboardTexture("LOVET 1956");
  const boxMat = new THREE.MeshStandardMaterial({ map: cardboardTex, roughness: 0.85 });
  const boxInnerMat = new THREE.MeshStandardMaterial({ color: 0xb0804f, roughness: 0.9 });

  // Flat-pack carton base + articulated flaps
  const boxGroup = new THREE.Group();
  const boxBase = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.22, 1.5), boxMat);
  boxBase.position.y = 0.11;
  boxBase.castShadow = true;
  boxBase.receiveShadow = true;
  boxGroup.add(boxBase);

  const flapLeftPivot = new THREE.Group();
  flapLeftPivot.position.set(-1.15, 0.22, 0);
  const flapLeft = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.03, 1.48), boxInnerMat);
  flapLeft.position.x = 0.575;
  flapLeft.castShadow = true;
  flapLeftPivot.add(flapLeft);

  const flapRightPivot = new THREE.Group();
  flapRightPivot.position.set(1.15, 0.22, 0);
  const flapRight = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.03, 1.48), boxInnerMat);
  flapRight.position.x = -0.575;
  flapRight.castShadow = true;
  flapRightPivot.add(flapRight);

  boxGroup.add(flapLeftPivot, flapRightPivot);
  scene.add(boxGroup);

  // LÖVET Leaf Table parts
  const woodTex = createWoodTexture("#8d5232", "#592b15");
  const leafTopGeo = new THREE.ExtrudeGeometry(createLeafTableShape(0.85), {
    depth: 0.08,
    bevelEnabled: true,
    bevelThickness: 0.02,
    bevelSize: 0.02,
    bevelSegments: 3
  });
  leafTopGeo.rotateX(Math.PI / 2);
  leafTopGeo.center();

  const leafTop = new THREE.Mesh(
    leafTopGeo,
    new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.42, metalness: 0.05 })
  );
  leafTop.castShadow = true;
  scene.add(leafTop);

  const birchTex = createWoodTexture("#e7c496", "#c99f6b");
  const legMat = new THREE.MeshStandardMaterial({ map: birchTex, roughness: 0.55 });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xe6b843, metalness: 0.85, roughness: 0.25 });

  const legOffsets = [
    [0, 0.55],
    [-0.48, -0.35],
    [0.48, -0.35]
  ];
  const legs = legOffsets.map(([lx, lz]) => {
    const g = new THREE.Group();
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.032, 0.92, 16), legMat);
    shaft.castShadow = true;
    const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.026, 0.14, 16), brassMat);
    tip.position.y = -0.45;
    g.add(shaft, tip);
    g.userData = { lx, lz };
    scene.add(g);
    return g;
  });

  const allenKey = createAllenKeyMesh();
  allenKey.visible = false;
  scene.add(allenKey);

  let targetProgress = 0; // 0 = packed in box, 1 = assembled LÖVET table
  let progress = 0;

  function applyPose(p) {
    const flapT = Math.min(1, p / 0.35);
    const flapAngle = easeOutBack(flapT) * (Math.PI * 0.78);
    flapLeftPivot.rotation.z = flapAngle;
    flapRightPivot.rotation.z = -flapAngle;

    const riseT = Math.max(0, Math.min(1, (p - 0.2) / 0.5));
    const lockT = Math.max(0, Math.min(1, (p - 0.65) / 0.35));

    // Box fades down slightly once built
    boxGroup.position.y = -0.05 * lockT;
    boxGroup.position.z = -1.35 * easeInOutCubic(lockT);

    // Leaf top rises from flat box to table height (0.98)
    const topY = THREE.MathUtils.lerp(0.28, 0.98, easeOutBack(riseT));
    leafTop.position.set(0, topY, 0);
    leafTop.rotation.y = THREE.MathUtils.lerp(0.6, 0, easeInOutCubic(riseT));

    // Legs start lying flat inside box, then swing upright into sockets
    legs.forEach((leg, i) => {
      const { lx, lz } = leg.userData;
      const startX = -0.55 + i * 0.55;
      const startY = 0.25;
      const startZ = 0.25;

      const midX = lx * 1.15;
      const midY = 0.52;
      const midZ = lz * 1.15;

      const endX = lx;
      const endY = 0.48;
      const endZ = lz;

      if (p < 0.55) {
        const t = easeInOutCubic(Math.min(1, Math.max(0, (p - 0.15) / 0.4)));
        leg.position.set(
          THREE.MathUtils.lerp(startX, midX, t),
          THREE.MathUtils.lerp(startY, midY, t),
          THREE.MathUtils.lerp(startZ, midZ, t)
        );
        leg.rotation.x = THREE.MathUtils.lerp(Math.PI / 2, 0.2, t);
        leg.rotation.z = THREE.MathUtils.lerp(0.3, 0, t);
      } else {
        const t = easeOutBack(Math.min(1, (p - 0.55) / 0.45));
        leg.position.set(
          THREE.MathUtils.lerp(midX, endX, t),
          THREE.MathUtils.lerp(midY, endY, t),
          THREE.MathUtils.lerp(midZ, endZ, t)
        );
        leg.rotation.x = THREE.MathUtils.lerp(0.2, lz > 0 ? 0.12 : -0.1, t);
        leg.rotation.z = THREE.MathUtils.lerp(0, -lx * 0.14, t);
      }
    });

    if (p > 0.45 && p < 0.94) {
      allenKey.visible = true;
      allenKey.position.set(0.45, 0.96, 0.3);
      allenKey.rotation.y = p * 22;
    } else {
      allenKey.visible = false;
    }
  }

  applyPose(0);

  let rafId = 0;
  function animate() {
    rafId = requestAnimationFrame(animate);
    if (Math.abs(targetProgress - progress) > 0.002) {
      progress += (targetProgress - progress) * 0.06;
      applyPose(progress);
    }
    controls.update();
    renderer.render(scene, camera);
  }
  animate();

  return {
    toggle() {
      targetProgress = targetProgress > 0.5 ? 0 : 1;
      if (onStateChange) onStateChange(targetProgress > 0.5);
      return targetProgress > 0.5;
    },
    setBuilt(built) {
      targetProgress = built ? 1 : 0;
      if (onStateChange) onStateChange(built);
    },
    dispose() {
      cancelAnimationFrame(rafId);
      renderer.dispose();
    }
  };
}

// =========================================================================
// 2. INTERACTIVE 3D FLAT-PACK ASSEMBLY WORKSHOP
// =========================================================================
export const WORKSHOP_KITS = {
  lovet: {
    id: "lovet",
    name: "LÖVET 1956 Table",
    code: "ART. 195.600.01",
    price: "$49",
    timeLabel: "3 Steps",
    steps: [
      {
        title: "Unbox the Leaf Tabletop",
        hint: "Lay out the signature leaf-shaped jacaranda veneer top upside-down on soft cardboard.",
        svg: `<svg viewBox="0 0 240 120" width="220" height="110">
          <rect x="20" y="70" width="200" height="32" rx="4" fill="#e8c39e" stroke="#18191b" stroke-width="2.5"/>
          <path d="M120 18 C165 30 165 62 120 68 C75 62 75 30 120 18 Z" fill="#a8653c" stroke="#18191b" stroke-width="2.5"/>
          <path d="M120 55 L120 75" stroke="#0051ba" stroke-width="3" stroke-dasharray="4 3"/>
          <polygon points="120,80 114,70 126,70" fill="#0051ba"/>
        </svg>`
      },
      {
        title: "Twist In 3 Birch Legs",
        hint: "Insert the 3 tapered birch legs with brass feet into the threaded sockets.",
        svg: `<svg viewBox="0 0 240 120" width="220" height="110">
          <ellipse cx="120" cy="36" rx="74" ry="16" fill="#a8653c" stroke="#18191b" stroke-width="2.5"/>
          <line x1="72" y1="44" x2="62" y2="104" stroke="#18191b" stroke-width="8" stroke-linecap="round"/>
          <line x1="120" y1="48" x2="120" y2="108" stroke="#18191b" stroke-width="8" stroke-linecap="round"/>
          <line x1="168" y1="44" x2="178" y2="104" stroke="#18191b" stroke-width="8" stroke-linecap="round"/>
          <circle cx="62" cy="104" r="4" fill="#ffda1a"/>
          <circle cx="120" cy="108" r="4" fill="#ffda1a"/>
          <circle cx="178" cy="104" r="4" fill="#ffda1a"/>
          <path d="M104 70 A18 10 0 1 1 136 70" fill="none" stroke="#0051ba" stroke-width="3"/>
        </svg>`
      },
      {
        title: "Tighten & Flip Upright!",
        hint: "Give a final quarter-turn with the Allen key, flip upright, and admire your work!",
        svg: `<svg viewBox="0 0 240 120" width="220" height="110">
          <path d="M60 40 L180 40" stroke="#18191b" stroke-width="8" stroke-linecap="round"/>
          <line x1="80" y1="42" x2="72" y2="102" stroke="#18191b" stroke-width="7" stroke-linecap="round"/>
          <line x1="160" y1="42" x2="168" y2="102" stroke="#18191b" stroke-width="7" stroke-linecap="round"/>
          <path d="M196 28 L215 28 L215 48" fill="none" stroke="#0051ba" stroke-width="5" stroke-linecap="round"/>
          <circle cx="46" cy="28" r="14" fill="#168053"/>
          <path d="M40 28 L44 33 L53 23" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round"/>
        </svg>`
      }
    ]
  },
  billy: {
    id: "billy",
    name: "BILLY Bookcase",
    code: "ART. 002.638.50",
    price: "$69",
    timeLabel: "4 Steps",
    steps: [
      {
        title: "Align Side Panels & Base",
        hint: "Stand the two tall birch side panels and lock the bottom plinth rail.",
        svg: `<svg viewBox="0 0 240 120" width="220" height="110">
          <rect x="64" y="16" width="12" height="90" fill="#e8c39e" stroke="#18191b" stroke-width="2.5"/>
          <rect x="164" y="16" width="12" height="90" fill="#e8c39e" stroke="#18191b" stroke-width="2.5"/>
          <rect x="76" y="92" width="88" height="12" fill="#d8ab78" stroke="#18191b" stroke-width="2.5"/>
          <path d="M90 80 L150 80" stroke="#0051ba" stroke-width="3" stroke-dasharray="5 3"/>
        </svg>`
      },
      {
        title: "Lock Top & Middle Fixed Shelf",
        hint: "Tighten cam-lock screws with your Allen key to form a rigid frame.",
        svg: `<svg viewBox="0 0 240 120" width="220" height="110">
          <rect x="64" y="16" width="112" height="90" fill="none" stroke="#18191b" stroke-width="5"/>
          <line x1="68" y1="60" x2="172" y2="60" stroke="#18191b" stroke-width="5"/>
          <circle cx="72" cy="22" r="5" fill="#ffda1a" stroke="#18191b" stroke-width="1.5"/>
          <circle cx="168" cy="22" r="5" fill="#ffda1a" stroke="#18191b" stroke-width="1.5"/>
        </svg>`
      },
      {
        title: "Slide In Rear Backing Board",
        hint: "Keep the frame square by fastening the crisp white back panel.",
        svg: `<svg viewBox="0 0 240 120" width="220" height="110">
          <rect x="68" y="18" width="104" height="86" fill="#f1f5f9" stroke="#18191b" stroke-width="2.5"/>
          <path d="M120 10 L120 34" stroke="#0051ba" stroke-width="4"/>
          <polygon points="120,40 113,30 127,30" fill="#0051ba"/>
        </svg>`
      },
      {
        title: "Drop In Adjustable Shelves & Books",
        hint: "Snap shelf pins at your preferred heights and load your favorite books!",
        svg: `<svg viewBox="0 0 240 120" width="220" height="110">
          <rect x="64" y="14" width="112" height="94" fill="#fff" stroke="#18191b" stroke-width="3"/>
          <line x1="66" y1="38" x2="174" y2="38" stroke="#18191b" stroke-width="3"/>
          <line x1="66" y1="62" x2="174" y2="62" stroke="#18191b" stroke-width="3"/>
          <line x1="66" y1="86" x2="174" y2="86" stroke="#18191b" stroke-width="3"/>
          <rect x="78" y="19" width="10" height="17" fill="#0051ba"/>
          <rect x="90" y="21" width="9" height="15" fill="#ffda1a"/>
          <rect x="101" y="18" width="11" height="18" fill="#168053"/>
        </svg>`
      }
    ]
  },
  kallax: {
    id: "kallax",
    name: "KALLAX 4-Cube Shelf",
    code: "ART. 202.758.14",
    price: "$54",
    timeLabel: "4 Steps",
    steps: [
      {
        title: "Join Base & Side Frames",
        hint: "Use wooden dowels to align the thick outer honeycomb panels.",
        svg: `<svg viewBox="0 0 240 120" width="220" height="110">
          <rect x="70" y="24" width="14" height="80" fill="#ffffff" stroke="#18191b" stroke-width="3"/>
          <rect x="156" y="24" width="14" height="80" fill="#ffffff" stroke="#18191b" stroke-width="3"/>
          <rect x="70" y="90" width="100" height="14" fill="#ffffff" stroke="#18191b" stroke-width="3"/>
        </svg>`
      },
      {
        title: "Insert Cross Dividers",
        hint: "Interlock the vertical and horizontal center dividers to create 4 cubes.",
        svg: `<svg viewBox="0 0 240 120" width="220" height="110">
          <rect x="70" y="24" width="100" height="80" fill="none" stroke="#18191b" stroke-width="4"/>
          <line x1="120" y1="24" x2="120" y2="104" stroke="#0051ba" stroke-width="4"/>
          <line x1="70" y1="64" x2="170" y2="64" stroke="#0051ba" stroke-width="4"/>
        </svg>`
      },
      {
        title: "Lock Top Frame with Allen Key",
        hint: "Secure the top panel flush with corner bolts — square and sturdy!",
        svg: `<svg viewBox="0 0 240 120" width="220" height="110">
          <rect x="70" y="20" width="100" height="84" fill="#f8fafc" stroke="#18191b" stroke-width="5"/>
          <line x1="120" y1="20" x2="120" y2="104" stroke="#18191b" stroke-width="3"/>
          <line x1="70" y1="62" x2="170" y2="62" stroke="#18191b" stroke-width="3"/>
          <path d="M185 32 L205 32 L205 52" fill="none" stroke="#0051ba" stroke-width="5" stroke-linecap="round"/>
        </svg>`
      },
      {
        title: "Personalise with Storage Cubes!",
        hint: "Slide in bright Swedish blue & yellow DRÖNA bins — customise your style!",
        svg: `<svg viewBox="0 0 240 120" width="220" height="110">
          <rect x="70" y="20" width="100" height="84" fill="#fff" stroke="#18191b" stroke-width="4"/>
          <rect x="75" y="25" width="42" height="34" fill="#0051ba"/>
          <rect x="123" y="65" width="42" height="34" fill="#ffda1a"/>
          <line x1="120" y1="20" x2="120" y2="104" stroke="#18191b" stroke-width="3"/>
          <line x1="70" y1="62" x2="170" y2="62" stroke="#18191b" stroke-width="3"/>
        </svg>`
      }
    ]
  }
};

export function createWorkshopScene(container, onPartClick) {
  const { renderer, scene, camera, controls } = makeRendererAndScene(container, [3.8, 2.7, 4.4]);

  const birchMat = new THREE.MeshStandardMaterial({
    map: createWoodTexture("#e8c39e", "#c99a69"),
    roughness: 0.55
  });
  const walnutMat = new THREE.MeshStandardMaterial({
    map: createWoodTexture("#8d5232", "#592b15"),
    roughness: 0.45
  });
  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xfbfbfa, roughness: 0.42 });
  const backMat = new THREE.MeshStandardMaterial({ color: 0xeff2f6, roughness: 0.7 });
  const blueMat = new THREE.MeshStandardMaterial({ color: 0x0051ba, roughness: 0.65 });
  const yellowMat = new THREE.MeshStandardMaterial({ color: 0xffda1a, roughness: 0.65 });
  const greenMat = new THREE.MeshStandardMaterial({ color: 0x168053, roughness: 0.6 });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xe6b843, metalness: 0.85, roughness: 0.25 });

  const modelRoot = new THREE.Group();
  scene.add(modelRoot);

  const allenKey = createAllenKeyMesh();
  allenKey.visible = false;
  scene.add(allenKey);

  let currentKitId = "lovet";
  let currentStep = 0; // 0 .. maxSteps
  let partGroups = []; // Array of { group, targetPos, startPos, targetRot, startRot, stepIndex, progress }
  let allenSpinTimer = 0;

  function addPart(meshOrGroup, startPos, targetPos, stepIndex, startRot = [0, 0, 0], targetRot = [0, 0, 0]) {
    meshOrGroup.traverse((c) => {
      if (c.isMesh) {
        c.castShadow = true;
        c.receiveShadow = true;
      }
    });
    meshOrGroup.position.set(...startPos);
    meshOrGroup.rotation.set(...startRot);
    modelRoot.add(meshOrGroup);
    partGroups.push({
      group: meshOrGroup,
      startPos: new THREE.Vector3(...startPos),
      targetPos: new THREE.Vector3(...targetPos),
      startRot: new THREE.Euler(...startRot),
      targetRot: new THREE.Euler(...targetRot),
      stepIndex,
      animProgress: 0
    });
  }

  function buildKitGeometry(kitId) {
    modelRoot.clear();
    partGroups = [];
    currentKitId = kitId;
    currentStep = 0;

    if (kitId === "lovet") {
      // Step 1: Leaf tabletop lying flat on studio mat
      const leafGeo = new THREE.ExtrudeGeometry(createLeafTableShape(0.95), {
        depth: 0.09,
        bevelEnabled: true,
        bevelThickness: 0.02,
        bevelSize: 0.02,
        bevelSegments: 3
      });
      leafGeo.rotateX(Math.PI / 2);
      leafGeo.center();
      const topMesh = new THREE.Mesh(leafGeo, walnutMat);
      addPart(topMesh, [-1.5, 0.14, -0.4], [0, 1.02, 0], 1, [0, 0.4, 0], [0, 0, 0]);

      // Step 2: 3 Tapered Legs + Brass Tips
      const legCoords = [
        [0, 0.62, 0.12, 0],
        [-0.52, -0.4, -0.1, 0.14],
        [0.52, -0.4, -0.1, -0.14]
      ];
      legCoords.forEach(([lx, lz, rx, rz], idx) => {
        const legG = new THREE.Group();
        const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.032, 0.96, 16), birchMat);
        const brass = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.026, 0.15, 16), brassMat);
        brass.position.y = -0.46;
        legG.add(shaft, brass);
        addPart(legG, [1.2 + idx * 0.28, 0.08, 0.4], [lx, 0.5, lz], 2, [Math.PI / 2, 0.2, 0], [rx, 0, rz]);
      });

      // Step 3: Center decorative dowel / brass collar ring & flip lock
      const collar = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.025, 12, 24), brassMat);
      collar.rotation.x = Math.PI / 2;
      addPart(collar, [0, 0.05, 1.4], [0, 0.94, 0], 3, [0, 0, 0], [Math.PI / 2, 0, 0]);
    } else if (kitId === "billy") {
      // Step 1: Left & Right side panels + base plinth
      const leftPanel = new THREE.Mesh(new THREE.BoxGeometry(0.07, 2.2, 0.65), birchMat);
      addPart(leftPanel, [-1.7, 0.05, -0.5], [-0.72, 1.1, 0], 1, [0, 0, Math.PI / 2], [0, 0, 0]);

      const rightPanel = new THREE.Mesh(new THREE.BoxGeometry(0.07, 2.2, 0.65), birchMat);
      addPart(rightPanel, [1.7, 0.05, -0.5], [0.72, 1.1, 0], 1, [0, 0, -Math.PI / 2], [0, 0, 0]);

      const baseShelf = new THREE.Mesh(new THREE.BoxGeometry(1.37, 0.12, 0.64), birchMat);
      addPart(baseShelf, [0, 0.07, 1.4], [0, 0.06, 0], 1);

      // Step 2: Top cap + Fixed center shelf
      const topPanel = new THREE.Mesh(new THREE.BoxGeometry(1.51, 0.07, 0.65), birchMat);
      addPart(topPanel, [-1.3, 0.05, 1.1], [0, 2.2, 0], 2);

      const midFixed = new THREE.Mesh(new THREE.BoxGeometry(1.37, 0.06, 0.62), birchMat);
      addPart(midFixed, [1.3, 0.05, 1.1], [0, 1.12, 0], 2);

      // Step 3: White Rear Backboard
      const backBoard = new THREE.Mesh(new THREE.BoxGeometry(1.42, 2.1, 0.03), backMat);
      addPart(backBoard, [0, 0.04, -1.6], [0, 1.12, -0.32], 3, [Math.PI / 2, 0, 0], [0, 0, 0]);

      // Step 4: 2 Adjustable Shelves + Colorful Books!
      const shelf1 = new THREE.Mesh(new THREE.BoxGeometry(1.37, 0.055, 0.6), birchMat);
      addPart(shelf1, [-1.2, 0.05, 1.6], [0, 0.6, 0], 4);

      const shelf2 = new THREE.Mesh(new THREE.BoxGeometry(1.37, 0.055, 0.6), birchMat);
      addPart(shelf2, [1.2, 0.05, 1.6], [0, 1.66, 0], 4);

      const bookColors = [blueMat, yellowMat, greenMat, walnutMat];
      for (let b = 0; b < 4; b++) {
        const book = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.34, 0.24), bookColors[b]);
        addPart(book, [-0.5 + b * 0.2, 0.17, 1.75], [-0.4 + b * 0.14, 1.32, 0.05], 4);
      }
    } else if (kitId === "kallax") {
      // Step 1: Base + Left/Right thick outer frames
      const base = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.11, 0.72), whiteMat);
      addPart(base, [0, 0.06, 1.4], [0, 0.06, 0], 1);

      const sideL = new THREE.Mesh(new THREE.BoxGeometry(0.11, 1.64, 0.72), whiteMat);
      addPart(sideL, [-1.5, 0.06, 0.2], [-0.82, 0.88, 0], 1, [0, 0, Math.PI / 2], [0, 0, 0]);

      const sideR = new THREE.Mesh(new THREE.BoxGeometry(0.11, 1.64, 0.72), whiteMat);
      addPart(sideR, [1.5, 0.06, 0.2], [0.82, 0.88, 0], 1, [0, 0, -Math.PI / 2], [0, 0, 0]);

      // Step 2: Cross Dividers
      const horizDiv = new THREE.Mesh(new THREE.BoxGeometry(1.53, 0.07, 0.7), whiteMat);
      addPart(horizDiv, [0, 0.06, -1.4], [0, 0.88, 0], 2);

      const vertDiv = new THREE.Mesh(new THREE.BoxGeometry(0.07, 1.53, 0.7), whiteMat);
      addPart(vertDiv, [1.5, 0.06, -1.1], [0, 0.88, 0], 2, [0, 0, Math.PI / 2], [0, 0, 0]);

      // Step 3: Top Frame Cap
      const topCap = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.11, 0.72), whiteMat);
      addPart(topCap, [-1.4, 0.06, -1.2], [0, 1.72, 0], 3);

      // Step 4: Two DRÖNA Fabric Cube Inserts (Blue & Yellow!)
      const binBlue = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.64, 0.64), blueMat);
      addPart(binBlue, [-1.1, 0.34, 1.3], [-0.41, 1.28, 0.02], 4);

      const binYellow = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.64, 0.64), yellowMat);
      addPart(binYellow, [1.1, 0.34, 1.3], [0.41, 0.46, 0.02], 4);
    }
  }

  buildKitGeometry("lovet");

  // Click raycasting on parts
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  let pointerDownPos = { x: 0, y: 0 };

  renderer.domElement.addEventListener("pointerdown", (e) => {
    pointerDownPos = { x: e.clientX, y: e.clientY };
  });
  renderer.domElement.addEventListener("pointerup", (e) => {
    const dist = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
    if (dist > 6) return; // Was a drag, not a click
    const rect = renderer.domElement.getBoundingClientRect();
    pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointer, camera);
    const hits = raycaster.intersectObjects(modelRoot.children, true);
    if (hits.length > 0 && onPartClick) {
      onPartClick();
    }
  });

  let rafId = 0;
  function animate() {
    rafId = requestAnimationFrame(animate);

    partGroups.forEach((p) => {
      const shouldBeBuilt = currentStep >= p.stepIndex;
      const target = shouldBeBuilt ? 1 : 0;
      if (Math.abs(target - p.animProgress) > 0.002) {
        p.animProgress += (target - p.animProgress) * 0.09;
        const eased = shouldBeBuilt ? easeOutBack(p.animProgress) : easeInOutCubic(p.animProgress);
        p.group.position.lerpVectors(p.startPos, p.targetPos, Math.min(1.15, Math.max(0, eased)));
        const tRot = Math.min(1, Math.max(0, p.animProgress));
        p.group.rotation.set(
          THREE.MathUtils.lerp(p.startRot.x, p.targetRot.x, tRot),
          THREE.MathUtils.lerp(p.startRot.y, p.targetRot.y, tRot),
          THREE.MathUtils.lerp(p.startRot.z, p.targetRot.z, tRot)
        );
      }
    });

    if (allenSpinTimer > 0) {
      allenSpinTimer -= 1;
      allenKey.visible = true;
      allenKey.position.set(0.65, 1.25, 0.45);
      allenKey.rotation.y += 0.25;
      allenKey.rotation.z = Math.sin(allenSpinTimer * 0.2) * 0.2;
    } else {
      allenKey.visible = false;
    }

    controls.update();
    renderer.render(scene, camera);
  }
  animate();

  return {
    selectKit(kitId) {
      buildKitGeometry(kitId);
    },
    setStep(step) {
      if (step > currentStep) {
        allenSpinTimer = 38;
      }
      currentStep = step;
    },
    getKitId() {
      return currentKitId;
    },
    dispose() {
      cancelAnimationFrame(rafId);
      renderer.dispose();
    }
  };
}

// =========================================================================
// 3. 3D TRUCK LOGISTICS COMPARISON SCENE
// =========================================================================
export function createTruckLogisticsScene(container) {
  const { renderer, scene, camera, controls } = makeRendererAndScene(container, [0, 4.4, 7.2]);
  controls.target.set(0, 0.9, 0);

  const cardboardMat = new THREE.MeshStandardMaterial({
    map: createCardboardTexture("FLAT-PACK"),
    roughness: 0.85
  });
  const woodMat = new THREE.MeshStandardMaterial({
    map: createWoodTexture("#c48b5a", "#9c6738"),
    roughness: 0.55
  });
  const truckBlueMat = new THREE.MeshStandardMaterial({ color: 0x0051ba, roughness: 0.45 });
  const truckYellowMat = new THREE.MeshStandardMaterial({ color: 0xffda1a, roughness: 0.45 });
  const glassBayMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.14,
    roughness: 0.1,
    side: THREE.DoubleSide
  });
  const wheelMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.8 });

  function makeTruck(xOffset, labelColor) {
    const g = new THREE.Group();
    g.position.x = xOffset;

    // Chassis & Cab
    const chassis = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.14, 3.8), wheelMat);
    chassis.position.set(0, 0.28, 0);
    chassis.castShadow = true;

    const cab = new THREE.Mesh(new THREE.BoxGeometry(2.1, 1.35, 0.95), labelColor);
    cab.position.set(0, 0.96, 1.45);
    cab.castShadow = true;

    const windshield = new THREE.Mesh(
      new THREE.BoxGeometry(1.8, 0.55, 0.1),
      new THREE.MeshStandardMaterial({ color: 0x93c5fd, roughness: 0.1 })
    );
    windshield.position.set(0, 1.2, 1.9);

    // Translucent Cargo Box (Width 2.3, Height 1.65, Depth 2.75)
    const cargoFloor = new THREE.Mesh(new THREE.BoxGeometry(2.34, 0.08, 2.75), wheelMat);
    cargoFloor.position.set(0, 0.39, -0.45);

    const cargoEdges = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.BoxGeometry(2.34, 1.65, 2.75)),
      new THREE.LineBasicMaterial({ color: 0x1e293b })
    );
    cargoEdges.position.set(0, 1.25, -0.45);

    const cargoShell = new THREE.Mesh(new THREE.BoxGeometry(2.34, 1.65, 2.75), glassBayMat);
    cargoShell.position.set(0, 1.25, -0.45);

    // Wheels
    [
      [-1.08, 1.25],
      [1.08, 1.25],
      [-1.08, -1.2],
      [1.08, -1.2]
    ].forEach(([wx, wz]) => {
      const w = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.2, 18), wheelMat);
      w.rotation.z = Math.PI / 2;
      w.position.set(wx, 0.28, wz);
      w.castShadow = true;
      g.add(w);
    });

    const cargoItems = new THREE.Group();
    cargoItems.position.set(0, 0.44, -0.45);

    g.add(chassis, cab, windshield, cargoFloor, cargoEdges, cargoShell, cargoItems);
    scene.add(g);
    return cargoItems;
  }

  const leftCargo = makeTruck(-1.85, truckYellowMat); // Pre-assembled truck
  const rightCargo = makeTruck(1.85, truckBlueMat);  // Flat-pack truck

  function makeMiniAssembledTable() {
    const t = new THREE.Group();
    const top = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.08, 0.95), woodMat);
    top.position.y = 0.72;
    t.add(top);
    [
      [-0.4, -0.4],
      [0.4, -0.4],
      [-0.4, 0.4],
      [0.4, 0.4]
    ].forEach(([lx, lz]) => {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.72, 0.08), woodMat);
      leg.position.set(lx, 0.36, lz);
      t.add(leg);
    });
    t.traverse((c) => { if (c.isMesh) c.castShadow = true; });
    return t;
  }

  function updateCount(count) {
    leftCargo.clear();
    rightCargo.clear();

    // Left truck fits max 4 assembled tables inside (2x2x1), any more stack outside/overflow!
    for (let i = 0; i < count; i++) {
      const table = makeMiniAssembledTable();
      if (i < 4) {
        const col = i % 2;
        const row = Math.floor(i / 2);
        table.position.set(-0.55 + col * 1.1, 0, -0.65 + row * 1.15);
        leftCargo.add(table);
      } else if (i < 8) {
        // Second layer poking above roof!
        const j = i - 4;
        const col = j % 2;
        const row = Math.floor(j / 2);
        table.position.set(-0.55 + col * 1.1, 0.82, -0.65 + row * 1.15);
        leftCargo.add(table);
      }
    }

    // Right truck fits up to 24 flat-pack boxes neatly! (2 cols x 2 depth x 6 high)
    for (let i = 0; i < count; i++) {
      const box = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.16, 1.12), cardboardMat);
      box.castShadow = true;
      const col = i % 2;
      const depth = Math.floor(i / 2) % 2;
      const stack = Math.floor(i / 4);
      box.position.set(-0.54 + col * 1.08, 0.09 + stack * 0.18, -0.62 + depth * 1.2);
      rightCargo.add(box);
    }
  }

  updateCount(6);

  let rafId = 0;
  function animate() {
    rafId = requestAnimationFrame(animate);
    controls.update();
    renderer.render(scene, camera);
  }
  animate();

  return {
    updateCount,
    dispose() {
      cancelAnimationFrame(rafId);
      renderer.dispose();
    }
  };
}

// =========================================================================
// 4. 3D SHOWROOM & LIVE INTERNET GLB EXPLORER
// =========================================================================
export function createShowroomScene(container, onLoadStatus) {
  const { renderer, scene, camera, controls, floor, grid } = makeRendererAndScene(container, [2.7, 1.9, 3.2]);
  controls.target.set(0, 0.55, 0);

  // Subtle room backdrop walls (corner)
  const wallMat = new THREE.MeshStandardMaterial({ color: 0xf4f0e8, roughness: 0.9 });
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(6.5, 3.2, 0.12), wallMat);
  backWall.position.set(0, 1.6, -2.2);
  backWall.receiveShadow = true;
  scene.add(backWall);

  const rugMat = new THREE.MeshStandardMaterial({ color: 0xdbeafe, roughness: 0.95 });
  const rug = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.03, 2.4), rugMat);
  rug.position.set(0, 0.016, 0);
  rug.receiveShadow = true;
  scene.add(rug);

  const modelSlot = new THREE.Group();
  scene.add(modelSlot);

  const loader = new GLTFLoader();
  let autoSpin = true;

  function makeFallbackChair() {
    const g = new THREE.Group();
    const cushionMat = new THREE.MeshStandardMaterial({ color: 0x0051ba, roughness: 0.7 });
    const frameMat = new THREE.MeshStandardMaterial({
      map: createWoodTexture("#e8c39e", "#c99a69"),
      roughness: 0.5
    });
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.16, 0.85), cushionMat);
    seat.position.y = 0.48;
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.75, 0.16), cushionMat);
    back.position.set(0, 0.86, -0.34);
    back.rotation.x = -0.14;
    g.add(seat, back);
    [
      [-0.4, -0.35],
      [0.4, -0.35],
      [-0.4, 0.35],
      [0.4, 0.35]
    ].forEach(([lx, lz]) => {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.03, 0.48, 12), frameMat);
      leg.position.set(lx, 0.24, lz);
      g.add(leg);
    });
    g.traverse((c) => { if (c.isMesh) c.castShadow = true; });
    return g;
  }

  function loadGLB(url) {
    modelSlot.clear();
    if (onLoadStatus) onLoadStatus("loading", "Streaming 3D GLB model from Khronos Internet Repository...");

    loader.load(
      url,
      (gltf) => {
        modelSlot.clear();
        const root = gltf.scene;
        const box = new THREE.Box3().setFromObject(root);
        const size = new THREE.Vector3();
        const center = new THREE.Vector3();
        box.getSize(size);
        box.getCenter(center);

        const maxDim = Math.max(size.x, size.y, size.z) || 1;
        const scale = 1.65 / maxDim;
        root.scale.setScalar(scale);

        // Recompute bounding box after scaling so it sits flush on the rug
        const scaledBox = new THREE.Box3().setFromObject(root);
        const scaledCenter = new THREE.Vector3();
        scaledBox.getCenter(scaledCenter);
        root.position.x -= scaledCenter.x;
        root.position.z -= scaledCenter.z;
        root.position.y -= scaledBox.min.y - 0.03;

        root.traverse((c) => {
          if (c.isMesh) {
            c.castShadow = true;
            c.receiveShadow = true;
          }
        });
        modelSlot.add(root);
        if (onLoadStatus) onLoadStatus("ready", "Live 3D GLB loaded! Drag to rotate 360°");
      },
      undefined,
      () => {
        modelSlot.clear();
        modelSlot.add(makeFallbackChair());
        if (onLoadStatus) onLoadStatus("fallback", "Loaded offline Scandinavian 3D fallback model");
      }
    );
  }

  let rafId = 0;
  function animate() {
    rafId = requestAnimationFrame(animate);
    if (autoSpin) {
      modelSlot.rotation.y += 0.0045;
    }
    controls.update();
    renderer.render(scene, camera);
  }
  animate();

  return {
    loadGLB,
    setTheme(theme) {
      if (theme === "nordic") {
        wallMat.color.setHex(0xf4f0e8);
        rugMat.color.setHex(0xdbeafe);
        floor.material.color.setHex(0xf4f1ea);
      } else if (theme === "stockholm") {
        wallMat.color.setHex(0xdce8fa);
        rugMat.color.setHex(0xfef08a);
        floor.material.color.setHex(0xe8eef7);
      } else if (theme === "warm") {
        wallMat.color.setHex(0xfce7dc);
        rugMat.color.setHex(0xd1fae5);
        floor.material.color.setHex(0xf5ebe2);
      }
    },
    toggleGrid(show) {
      grid.visible = show;
    },
    toggleSpin() {
      autoSpin = !autoSpin;
      return autoSpin;
    },
    dispose() {
      cancelAnimationFrame(rafId);
      renderer.dispose();
    }
  };
}
