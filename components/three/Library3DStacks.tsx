'use client';

import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { Eye, EyeOff, RotateCcw, Sun, Moon, BookOpen } from 'lucide-react';
import type { Book } from '@/lib/types';
import {
  createBrassPlateTexture,
  createFloorTileTexture,
  createOakWoodTexture,
  createPageEdgeTexture,
  createSpineTexture,
} from './proceduralTextures';

interface Library3DStacksProps {
  books: Book[];
  highlightedIds: Set<number>;
  selectedBookId: number | null;
  onSelectBook: (book: Book) => void;
  compact?: boolean;
}

type CameraPreset = 'overview' | 'bayA' | 'bayB' | 'bayC';
type LightingMood = 'daylight' | 'evening';

const CAMERA_PRESETS: Record<
  CameraPreset,
  { pos: [number, number, number]; target: [number, number, number]; label: string }
> = {
  overview: { pos: [0, 2.35, 6.2], target: [0, 1.55, 0], label: 'Overview' },
  bayA: { pos: [-2.6, 1.75, 3.3], target: [-2.45, 1.55, 0.2], label: 'Bay A · Design & CS' },
  bayB: { pos: [0, 1.75, 3.15], target: [0, 1.55, 0], label: 'Bay B · Lit & Phil' },
  bayC: { pos: [2.6, 1.75, 3.3], target: [2.45, 1.55, 0.2], label: 'Bay C · Hist & Sci' },
};

// Reusable math vectors outside render loop (zero GC)
const _mouse = new THREE.Vector2();
const _targetPos = new THREE.Vector3();
const _targetLook = new THREE.Vector3();

function detectSoftwareWebGL(): boolean {
  if (typeof document === 'undefined') return false;
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export default function Library3DStacks({
  books,
  highlightedIds,
  selectedBookId,
  onSelectBook,
  compact = false,
}: Library3DStacksProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [hoveredBook, setHoveredBook] = useState<Book | null>(null);
  const [activePreset, setActivePreset] = useState<CameraPreset>('overview');
  const [lightingMood, setLightingMood] = useState<LightingMood>('daylight');
  const [autoRotate, setAutoRotate] = useState<boolean>(false);
  const [controlsCollapsed, setControlsCollapsed] = useState<boolean>(false);
  const [contextLost, setContextLost] = useState<boolean>(false);

  // Refs to avoid tearing down WebGL on React state updates
  const booksRef = useRef<Book[]>(books);
  const highlightedRef = useRef<Set<number>>(highlightedIds);
  const selectedIdRef = useRef<number | null>(selectedBookId);
  const onSelectRef = useRef(onSelectBook);
  const moodRef = useRef<LightingMood>(lightingMood);
  const autoRotateRef = useRef<boolean>(autoRotate);
  const cameraGoalRef = useRef<{
    active: boolean;
    pos: THREE.Vector3;
    target: THREE.Vector3;
  }>({
    active: false,
    pos: new THREE.Vector3(...CAMERA_PRESETS.overview.pos),
    target: new THREE.Vector3(...CAMERA_PRESETS.overview.target),
  });

  const sceneControllerRef = useRef<{
    rebuildBooks: () => void;
    applyMood: (mood: LightingMood) => void;
    requestTick: () => void;
  } | null>(null);

  useEffect(() => {
    booksRef.current = books;
    sceneControllerRef.current?.rebuildBooks();
  }, [books]);

  useEffect(() => {
    highlightedRef.current = highlightedIds;
  }, [highlightedIds]);

  useEffect(() => {
    selectedIdRef.current = selectedBookId;
  }, [selectedBookId]);

  useEffect(() => {
    onSelectRef.current = onSelectBook;
  }, [onSelectBook]);

  useEffect(() => {
    moodRef.current = lightingMood;
    sceneControllerRef.current?.applyMood(lightingMood);
  }, [lightingMood]);

  useEffect(() => {
    autoRotateRef.current = autoRotate;
  }, [autoRotate]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareWebGL();
    const disposables: Array<{ dispose: () => void }> = [];
    const bookDisposables: Array<{ dispose: () => void }> = [];

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#EBF0F5');
    scene.fog = new THREE.FogExp2('#EBF0F5', 0.045);

    const width = container.clientWidth || 960;
    const height = container.clientHeight || 520;

    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 60);
    camera.position.set(...CAMERA_PRESETS.overview.pos);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(renderer.domElement);

    const maxAnisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy() || 1);

    // Mandatory studio environment reflection
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmremGenerator.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    roomEnv.dispose();
    pmremGenerator.dispose();
    disposables.push(envTarget);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(...CAMERA_PRESETS.overview.target);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.07;
    controls.minDistance = 1.8;
    controls.maxDistance = 10.5;
    controls.maxPolarAngle = Math.PI / 2 - 0.04;
    controls.minPolarAngle = 0.28;
    controls.enablePan = true;
    controls.autoRotate = false;
    controls.autoRotateSpeed = 0.45;
    controls.update();

    const handleControlsStart = () => {
      cameraGoalRef.current.active = false;
    };
    controls.addEventListener('start', handleControlsStart);

    // 3-Point Studio Lighting Rig
    const hemiLight = new THREE.HemisphereLight('#DCEBFF', '#6B5644', 0.95);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight('#FFF3E0', 2.0);
    keyLight.position.set(4.5, 7.5, 5.5);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.width = 1024;
    keyLight.shadow.mapSize.height = 1024;
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 22;
    keyLight.shadow.camera.left = -6;
    keyLight.shadow.camera.right = 6;
    keyLight.shadow.camera.top = 5;
    keyLight.shadow.camera.bottom = -2;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight('#BFD8FF', 0.75);
    rimLight.position.set(-4, 4, -5);
    scene.add(rimLight);

    const sconceLights: THREE.PointLight[] = [];

    // Architectural Reading Room Floor
    const floorTex = createFloorTileTexture(maxAnisotropy);
    disposables.push(floorTex);
    const floorGeo = new THREE.PlaneGeometry(36, 36);
    const floorMat = new THREE.MeshStandardMaterial({
      map: floorTex,
      roughness: 0.72,
      metalness: 0.04,
    });
    const floorMesh = new THREE.Mesh(floorGeo, floorMat);
    floorMesh.rotation.x = -Math.PI / 2;
    floorMesh.receiveShadow = true;
    scene.add(floorMesh);
    disposables.push(floorGeo, floorMat);

    // Contact shadow grounding plane
    const shadowCanvas = document.createElement('canvas');
    shadowCanvas.width = 256;
    shadowCanvas.height = 256;
    const sCtx = shadowCanvas.getContext('2d');
    if (sCtx) {
      const grad = sCtx.createRadialGradient(128, 128, 12, 128, 128, 128);
      grad.addColorStop(0, 'rgba(15, 23, 42, 0.36)');
      grad.addColorStop(0.65, 'rgba(15, 23, 42, 0.12)');
      grad.addColorStop(1, 'rgba(15, 23, 42, 0)');
      sCtx.fillStyle = grad;
      sCtx.fillRect(0, 0, 256, 256);
    }
    const contactTex = new THREE.CanvasTexture(shadowCanvas);
    const contactGeo = new THREE.PlaneGeometry(8.8, 3.2);
    const contactMat = new THREE.MeshBasicMaterial({
      map: contactTex,
      transparent: true,
      depthWrite: false,
    });
    const contactMesh = new THREE.Mesh(contactGeo, contactMat);
    contactMesh.rotation.x = -Math.PI / 2;
    contactMesh.position.set(0, 0.015, 0.1);
    scene.add(contactMesh);
    disposables.push(contactTex, contactGeo, contactMat);

    // Shared wood & brass materials
    const oakTex = createOakWoodTexture(maxAnisotropy);
    const pageTex = createPageEdgeTexture(maxAnisotropy);
    disposables.push(oakTex, pageTex);

    const oakMat = new THREE.MeshStandardMaterial({
      map: oakTex,
      roughness: 0.62,
      metalness: 0.04,
    });
    const darkOakMat = new THREE.MeshStandardMaterial({
      map: oakTex,
      color: '#4B3624',
      roughness: 0.55,
      metalness: 0.06,
    });
    const brassMat = new THREE.MeshStandardMaterial({
      color: '#D4AF37',
      roughness: 0.24,
      metalness: 0.88,
    });
    const bulbMat = new THREE.MeshStandardMaterial({
      color: '#FFFBEB',
      emissive: new THREE.Color('#FDE68A'),
      emissiveIntensity: 0.9,
      roughness: 0.2,
    });
    const pageMat = new THREE.MeshStandardMaterial({
      map: pageTex,
      roughness: 0.9,
      metalness: 0.0,
    });
    disposables.push(oakMat, darkOakMat, brassMat, bulbMat, pageMat);

    // Build 3-bay architectural bookcases
    const bayConfigs = [
      { id: 'A', label: 'BAY A · DESIGN & CS', x: -2.42, z: 0.22, rotY: 0.22, shelves: ['A-1', 'A-2'] },
      { id: 'B', label: 'BAY B · LIT & PHIL', x: 0, z: 0, rotY: 0, shelves: ['B-1', 'B-2'] },
      { id: 'C', label: 'BAY C · HIST & SCI', x: 2.42, z: 0.22, rotY: -0.22, shelves: ['C-1', 'C-2'] },
    ];

    const shelfAnchors = new Map<string, THREE.Group>();

    bayConfigs.forEach((bay) => {
      const bayGroup = new THREE.Group();
      bayGroup.position.set(bay.x, 0, bay.z);
      bayGroup.rotation.y = bay.rotY;

      const bayW = 2.15;
      const bayH = 2.85;
      const bayD = 0.56;

      // 1. Plinth base (bottom-center grounded at y=0)
      const plinthGeo = new THREE.BoxGeometry(bayW + 0.08, 0.22, bayD + 0.06);
      const plinth = new THREE.Mesh(plinthGeo, darkOakMat);
      plinth.position.set(0, 0.11, 0.02);
      plinth.castShadow = true;
      plinth.receiveShadow = true;
      bayGroup.add(plinth);
      disposables.push(plinthGeo);

      // 2. Left & right oak stiles
      const stileGeo = new THREE.BoxGeometry(0.08, bayH, bayD);
      const leftStile = new THREE.Mesh(stileGeo, oakMat);
      leftStile.position.set(-bayW / 2 + 0.04, bayH / 2, 0);
      leftStile.castShadow = true;
      leftStile.receiveShadow = true;
      const rightStile = new THREE.Mesh(stileGeo, oakMat);
      rightStile.position.set(bayW / 2 - 0.04, bayH / 2, 0);
      rightStile.castShadow = true;
      rightStile.receiveShadow = true;
      bayGroup.add(leftStile, rightStile);
      disposables.push(stileGeo);

      // 3. Backboard
      const backGeo = new THREE.BoxGeometry(bayW - 0.08, bayH - 0.2, 0.04);
      const backMesh = new THREE.Mesh(backGeo, darkOakMat);
      backMesh.position.set(0, bayH / 2 + 0.04, -bayD / 2 + 0.02);
      backMesh.receiveShadow = true;
      bayGroup.add(backMesh);
      disposables.push(backGeo);

      // 4. Cornice crown & brass bay header plaque
      const crownGeo = new THREE.BoxGeometry(bayW + 0.14, 0.14, bayD + 0.08);
      const crown = new THREE.Mesh(crownGeo, darkOakMat);
      crown.position.set(0, bayH + 0.05, 0.02);
      crown.castShadow = true;
      bayGroup.add(crown);
      disposables.push(crownGeo);

      const plaqueTex = createBrassPlateTexture(bay.label, maxAnisotropy);
      const plaqueGeo = new THREE.BoxGeometry(1.18, 0.16, 0.025);
      const plaqueMat = new THREE.MeshStandardMaterial({
        map: plaqueTex,
        roughness: 0.28,
        metalness: 0.82,
      });
      const plaque = new THREE.Mesh(plaqueGeo, plaqueMat);
      plaque.position.set(0, bayH + 0.05, bayD / 2 + 0.065);
      bayGroup.add(plaque);
      disposables.push(plaqueTex, plaqueGeo, plaqueMat);

      // 5. Overhead brass reading sconce (TubeGeometry arm + flared shade + light)
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, bayH + 0.08, bayD / 2 + 0.04),
        new THREE.Vector3(0, bayH + 0.22, bayD / 2 + 0.28),
        new THREE.Vector3(0, bayH + 0.16, bayD / 2 + 0.44),
      ]);
      const armGeo = new THREE.TubeGeometry(curve, 14, 0.014, 8, false);
      const armMesh = new THREE.Mesh(armGeo, brassMat);
      bayGroup.add(armMesh);

      const shadeGeo = new THREE.CylinderGeometry(0.05, 0.14, 0.09, 16, 1, false);
      const shadeMesh = new THREE.Mesh(shadeGeo, brassMat);
      shadeMesh.position.set(0, bayH + 0.12, bayD / 2 + 0.44);
      bayGroup.add(shadeMesh);

      const bulbGeo = new THREE.SphereGeometry(0.036, 12, 12);
      const bulbMesh = new THREE.Mesh(bulbGeo, bulbMat);
      bulbMesh.position.set(0, bayH + 0.08, bayD / 2 + 0.44);
      bayGroup.add(bulbMesh);

      const sconceLight = new THREE.PointLight('#FDE68A', 0.45, 5.5, 2);
      sconceLight.position.set(0, bayH + 0.02, bayD / 2 + 0.42);
      bayGroup.add(sconceLight);
      sconceLights.push(sconceLight);

      disposables.push(armGeo, shadeGeo, bulbGeo);

      // 6. Shelf planks (Top shelf index 0, Bottom shelf index 1, plus intermediate divider)
      const shelfYs = [1.56, 0.62];
      const plankGeo = new THREE.BoxGeometry(bayW - 0.12, 0.055, bayD - 0.04);
      const trimGeo = new THREE.BoxGeometry(0.32, 0.038, 0.012);
      disposables.push(plankGeo, trimGeo);

      shelfYs.forEach((sy, sIdx) => {
        const plank = new THREE.Mesh(plankGeo, oakMat);
        plank.position.set(0, sy, 0);
        plank.castShadow = true;
        plank.receiveShadow = true;
        bayGroup.add(plank);

        const code = bay.shelves[sIdx];
        const codeTex = createBrassPlateTexture(`SHELF ${code}`, maxAnisotropy);
        const codeMat = new THREE.MeshStandardMaterial({
          map: codeTex,
          roughness: 0.3,
          metalness: 0.8,
        });
        const labelPlate = new THREE.Mesh(trimGeo, codeMat);
        labelPlate.position.set(0, sy, bayD / 2 - 0.01);
        bayGroup.add(labelPlate);
        disposables.push(codeTex, codeMat);

        const anchor = new THREE.Group();
        anchor.position.set(0, sy + 0.028, 0.02);
        bayGroup.add(anchor);
        shelfAnchors.set(code, anchor);
      });

      scene.add(bayGroup);
    });

    // Interactive book groups map
    interface BookNode {
      book: Book;
      group: THREE.Group;
      hitMesh: THREE.Mesh;
      baseZ: number;
      currentZ: number;
      currentRotX: number;
    }

    let bookNodes: BookNode[] = [];
    const hitMeshes: THREE.Mesh[] = [];
    let hoveredNode: BookNode | null = null;

    const clearBooks = () => {
      bookNodes.forEach((node) => {
        node.group.parent?.remove(node.group);
      });
      bookNodes = [];
      hitMeshes.length = 0;
      bookDisposables.forEach((d) => d.dispose());
      bookDisposables.length = 0;
    };

    const rebuildBooks = () => {
      clearBooks();
      const allBooks = booksRef.current;

      // Group books by shelf_code
      const byShelf = new Map<string, Book[]>();
      shelfAnchors.forEach((_anchor, code) => byShelf.set(code, []));

      allBooks.forEach((b) => {
        const targetCode = byShelf.has(b.shelf_code) ? b.shelf_code : 'B-1';
        byShelf.get(targetCode)?.push(b);
      });

      byShelf.forEach((shelfBooks, shelfCode) => {
        const anchor = shelfAnchors.get(shelfCode);
        if (!anchor) return;

        // Deterministic layout across shelf width (-0.84 to +0.84)
        const maxPerShelf = Math.min(shelfBooks.length, 10);
        const spacing = 0.165;
        const totalSpan = (maxPerShelf - 1) * spacing;
        const startX = -totalSpan / 2;

        shelfBooks.slice(0, maxPerShelf).forEach((book, idx) => {
          const isAvailable = book.available_copies > 0;
          const bookHeight = 0.56 + ((book.pages % 120) / 120) * 0.14;
          const bookWidth = 0.085 + ((book.pages % 90) / 90) * 0.032;
          const bookDepth = 0.36;

          const bookGroup = new THREE.Group();
          const xPos = startX + idx * spacing;
          bookGroup.position.set(xPos, 0, 0);

          const spineTex = createSpineTexture(
            book.title,
            book.author,
            book.shelf_code,
            book.spine_color || '#1E3A5F',
            maxAnisotropy
          );
          bookDisposables.push(spineTex);

          // Part 1: Cover & Spine Body
          const coverMat = new THREE.MeshStandardMaterial({
            color: book.spine_color || '#1E3A5F',
            roughness: 0.68,
            metalness: 0.06,
            transparent: !isAvailable,
            opacity: isAvailable ? 1 : 0.36,
          });
          const spineFrontMat = new THREE.MeshStandardMaterial({
            map: spineTex,
            roughness: 0.58,
            metalness: 0.08,
            transparent: !isAvailable,
            opacity: isAvailable ? 1 : 0.42,
          });

          const coverGeo = new THREE.BoxGeometry(bookWidth, bookHeight, bookDepth);
          const bodyMesh = new THREE.Mesh(coverGeo, [
            coverMat,
            coverMat,
            coverMat,
            coverMat,
            spineFrontMat, // +Z facing viewer!
            coverMat,
          ]);
          bodyMesh.position.y = bookHeight / 2;
          bodyMesh.castShadow = isAvailable;
          bodyMesh.receiveShadow = true;
          bookGroup.add(bodyMesh);

          // Part 2: Page Block inset
          const pagesGeo = new THREE.BoxGeometry(bookWidth * 0.72, bookHeight - 0.025, bookDepth - 0.02);
          const pageEdgeMat = isAvailable
            ? pageMat
            : new THREE.MeshStandardMaterial({
                color: '#CBD5E1',
                roughness: 0.9,
                transparent: true,
                opacity: 0.28,
              });
          const pagesMesh = new THREE.Mesh(pagesGeo, pageEdgeMat);
          pagesMesh.position.set(0, bookHeight / 2, -0.015);
          bookGroup.add(pagesMesh);
          if (!isAvailable) {
            bookDisposables.push(pageEdgeMat);
          }

          // Part 3: Gold foil top & bottom spine crown bands
          const bandGeo = new THREE.BoxGeometry(bookWidth + 0.004, 0.014, 0.015);
          const bandMat = new THREE.MeshStandardMaterial({
            color: '#D4AF37',
            metalness: 0.85,
            roughness: 0.22,
            transparent: !isAvailable,
            opacity: isAvailable ? 1 : 0.35,
          });
          const topBand = new THREE.Mesh(bandGeo, bandMat);
          topBand.position.set(0, bookHeight - 0.045, bookDepth / 2 + 0.002);
          bookGroup.add(topBand);

          // Part 4: Invisible simplified proxy hit box for fast raycasting
          const hitGeo = new THREE.BoxGeometry(bookWidth + 0.03, bookHeight + 0.04, bookDepth + 0.08);
          const hitMat = new THREE.MeshBasicMaterial({ visible: false });
          const hitMesh = new THREE.Mesh(hitGeo, hitMat);
          hitMesh.position.y = bookHeight / 2;
          hitMesh.layers.set(1);
          hitMesh.userData.bookId = book.id;
          bookGroup.add(hitMesh);

          bookDisposables.push(coverGeo, pagesGeo, bandGeo, hitGeo, coverMat, spineFrontMat, bandMat, hitMat);

          anchor.add(bookGroup);
          hitMeshes.push(hitMesh);
          bookNodes.push({
            book,
            group: bookGroup,
            hitMesh,
            baseZ: isAvailable ? 0.02 : -0.06,
            currentZ: isAvailable ? 0.02 : -0.06,
            currentRotX: 0,
          });
        });
      });
    };

    const applyMood = (mood: LightingMood) => {
      if (mood === 'daylight') {
        scene.background = new THREE.Color('#EBF0F5');
        if (scene.fog instanceof THREE.FogExp2) {
          scene.fog.color.set('#EBF0F5');
        }
        hemiLight.intensity = 0.95;
        keyLight.intensity = 2.0;
        keyLight.color.set('#FFF3E0');
        rimLight.intensity = 0.75;
        sconceLights.forEach((l) => (l.intensity = 0.45));
        bulbMat.emissiveIntensity = 0.8;
      } else {
        scene.background = new THREE.Color('#111827');
        if (scene.fog instanceof THREE.FogExp2) {
          scene.fog.color.set('#111827');
        }
        hemiLight.intensity = 0.38;
        keyLight.intensity = 0.75;
        keyLight.color.set('#FDE68A');
        rimLight.intensity = 0.65;
        sconceLights.forEach((l) => (l.intensity = 2.1));
        bulbMat.emissiveIntensity = 2.4;
      }
    };

    rebuildBooks();
    applyMood(moodRef.current);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // Raycasting Setup (Layer 1 hit proxies only)
    const raycaster = new THREE.Raycaster();
    raycaster.layers.set(1);
    let lastRaycast = 0;

    const updateMouseFromEvent = (e: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      _mouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      _mouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    };

    const handlePointerMove = (e: PointerEvent) => {
      const now = performance.now();
      if (now - lastRaycast < 45) return;
      lastRaycast = now;

      updateMouseFromEvent(e);
      raycaster.setFromCamera(_mouse, camera);
      const intersects = raycaster.intersectObjects(hitMeshes, false);

      if (intersects.length > 0) {
        const hitId = intersects[0].object.userData.bookId as number;
        const found = bookNodes.find((n) => n.book.id === hitId) || null;
        if (found !== hoveredNode) {
          hoveredNode = found;
          setHoveredBook(found ? found.book : null);
          renderer.domElement.style.cursor = found ? 'pointer' : 'grab';
        }
      } else if (hoveredNode !== null) {
        hoveredNode = null;
        setHoveredBook(null);
        renderer.domElement.style.cursor = 'grab';
      }
    };

    let pointerDownPos = { x: 0, y: 0 };
    const handlePointerDown = (e: PointerEvent) => {
      pointerDownPos = { x: e.clientX, y: e.clientY };
    };

    const handlePointerUp = (e: PointerEvent) => {
      const dist = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
      if (dist > 6) return; // Dragged orbit, not a click

      updateMouseFromEvent(e);
      raycaster.setFromCamera(_mouse, camera);
      const intersects = raycaster.intersectObjects(hitMeshes, false);
      if (intersects.length > 0) {
        const hitId = intersects[0].object.userData.bookId as number;
        const found = bookNodes.find((n) => n.book.id === hitId);
        if (found) {
          onSelectRef.current(found.book);
          // Smoothly frame the clicked shelf bay
          const code = found.book.shelf_code;
          const presetKey: CameraPreset = code.startsWith('A')
            ? 'bayA'
            : code.startsWith('C')
              ? 'bayC'
              : 'bayB';
          const preset = CAMERA_PRESETS[presetKey];
          cameraGoalRef.current.pos.set(...preset.pos);
          cameraGoalRef.current.target.set(...preset.target);
          cameraGoalRef.current.active = true;
          setActivePreset(presetKey);
        }
      }
    };

    renderer.domElement.style.cursor = 'grab';
    renderer.domElement.addEventListener('pointermove', handlePointerMove);
    renderer.domElement.addEventListener('pointerdown', handlePointerDown);
    renderer.domElement.addEventListener('pointerup', handlePointerUp);

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const handleContextRestored = () => {
      setContextLost(false);
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', handleContextRestored);

    const handleResize = () => {
      if (!container) return;
      const w = container.clientWidth || 960;
      const h = container.clientHeight || 520;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    const resizeObserver = new ResizeObserver(handleResize);
    resizeObserver.observe(container);

    // Paced Animation Loop (afterDraw on software WebGL, rAF on hardware GPU)
    const clock = new THREE.Clock();
    let frameId = 0;
    let disposed = false;

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (typeof gl.fenceSync === 'function') {
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          if (disposed) return;
          const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
          if (state === gl.UNSIGNALED) {
            frameId = window.setTimeout(poll, 5);
          } else {
            if (sync) gl.deleteSync(sync);
            frameId = window.setTimeout(cb, 80);
          }
        };
        frameId = window.setTimeout(poll, 5);
      } else {
        frameId = window.setTimeout(cb, 80);
      }
    }

    function tick() {
      if (disposed) return;
      const dt = Math.min(clock.getDelta(), 0.1);

      controls.autoRotate = !isSoftwareGl && autoRotateRef.current;

      // Smooth damped camera preset glide
      if (cameraGoalRef.current.active) {
        _targetPos.copy(cameraGoalRef.current.pos);
        _targetLook.copy(cameraGoalRef.current.target);
        const factor = 1 - Math.exp(-5.5 * dt);
        camera.position.lerp(_targetPos, factor);
        controls.target.lerp(_targetLook, factor);

        if (
          camera.position.distanceTo(_targetPos) < 0.02 &&
          controls.target.distanceTo(_targetLook) < 0.02
        ) {
          camera.position.copy(_targetPos);
          controls.target.copy(_targetLook);
          cameraGoalRef.current.active = false;
        }
      }

      // Smooth damped book slide-out for hover, search highlight, or selection
      const hiSet = highlightedRef.current;
      const selId = selectedIdRef.current;
      for (let i = 0; i < bookNodes.length; i++) {
        const node = bookNodes[i];
        const isHovered = hoveredNode === node;
        const isSelected = selId === node.book.id;
        const isHighlighted = hiSet.has(node.book.id);

        let desiredZ = node.baseZ;
        let desiredRotX = 0;
        if (isSelected) {
          desiredZ = 0.26;
          desiredRotX = 0.08;
        } else if (isHovered) {
          desiredZ = 0.22;
          desiredRotX = 0.06;
        } else if (isHighlighted && hiSet.size < booksRef.current.length) {
          desiredZ = 0.14;
          desiredRotX = 0.03;
        }

        node.currentZ = THREE.MathUtils.damp(node.currentZ, desiredZ, 10, dt);
        node.currentRotX = THREE.MathUtils.damp(node.currentRotX, desiredRotX, 10, dt);
        node.group.position.z = node.currentZ;
        node.group.rotation.x = node.currentRotX;
      }

      controls.update();
      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    }

    sceneControllerRef.current = {
      rebuildBooks,
      applyMood,
      requestTick: () => {},
    };

    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObserver.disconnect();
      controls.removeEventListener('start', handleControlsStart);
      controls.dispose();
      renderer.domElement.removeEventListener('pointermove', handlePointerMove);
      renderer.domElement.removeEventListener('pointerdown', handlePointerDown);
      renderer.domElement.removeEventListener('pointerup', handlePointerUp);
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', handleContextRestored);

      clearBooks();
      disposables.forEach((d) => d.dispose());
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
      sceneControllerRef.current = null;
    };
  }, []);

  const handleSelectPreset = (preset: CameraPreset) => {
    setActivePreset(preset);
    const target = CAMERA_PRESETS[preset];
    cameraGoalRef.current.pos.set(...target.pos);
    cameraGoalRef.current.target.set(...target.target);
    cameraGoalRef.current.active = true;
  };

  return (
    <div
      className={`relative w-full overflow-hidden rounded-xl border border-slate-200 bg-slate-100 ${
        compact ? 'h-[420px] lg:h-[480px]' : 'h-[560px] lg:h-[640px]'
      }`}
    >
      {/* Dedicated WebGL Mount Container */}
      <div ref={mountRef} className="h-full w-full" aria-label="Interactive 3D Library Stacks" />

      {/* Top-Left Clean Header Overlay (No backdrop-blur over WebGL) */}
      <div className="pointer-events-none absolute top-4 left-4 z-10 flex flex-col gap-1">
        <div className="pointer-events-auto inline-flex items-center gap-2 rounded-lg border border-slate-200/90 bg-white/95 px-3 py-1.5 shadow-sm">
          <BookOpen className="h-3.5 w-3.5 text-emerald-700" />
          <span className="text-xs font-semibold text-slate-900">
            Interactive 3D Stacks
          </span>
          <span className="text-xs text-slate-400">·</span>
          <span className="text-xs text-slate-600">Click any volume to inspect or issue</span>
        </div>
      </div>

      {/* Top-Right Hover Inspector Card (Solid white, zero backdrop-blur) */}
      {hoveredBook && (
        <div className="pointer-events-none absolute top-4 right-4 z-10 max-w-xs rounded-lg border border-slate-200 bg-white/95 px-3.5 py-2.5 shadow-md">
          <div className="flex items-center justify-between gap-3">
            <span className="font-mono-tabular text-[11px] font-medium text-slate-500">
              Shelf {hoveredBook.shelf_code}
            </span>
            <span
              className={`text-[11px] font-semibold tabular-nums ${
                hoveredBook.available_copies > 0 ? 'text-emerald-700' : 'text-red-700'
              }`}
            >
              {hoveredBook.available_copies > 0
                ? `${hoveredBook.available_copies}/${hoveredBook.total_copies} Available`
                : 'Checked Out'}
            </span>
          </div>
          <p className="mt-1 text-sm font-semibold leading-snug text-slate-900">
            {hoveredBook.title}
          </p>
          <p className="text-xs text-slate-600">{hoveredBook.author}</p>
        </div>
      )}

      {/* WebGL Context Loss Fallback */}
      {contextLost && (
        <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-slate-100 p-6 text-center">
          <p className="text-sm font-semibold text-slate-900">3D viewport paused</p>
          <p className="mt-1 text-xs text-slate-600">
            Graphics context is recovering. Use the searchable catalogue below at any time.
          </p>
        </div>
      )}

      {/* Collapsible Bottom Control Dock (Zero Viewport Occlusion) */}
      <div className="pointer-events-none absolute right-4 bottom-4 left-4 z-10 flex flex-col items-center">
        <button
          type="button"
          onClick={() => setControlsCollapsed((prev) => !prev)}
          className="pointer-events-auto mb-1.5 inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white/95 px-2.5 py-1 text-[11px] font-medium text-slate-700 shadow-sm transition-colors hover:bg-slate-50"
        >
          {controlsCollapsed ? (
            <>
              <Eye className="h-3 w-3" />
              <span>Show Controls</span>
            </>
          ) : (
            <>
              <EyeOff className="h-3 w-3" />
              <span>Hide Controls</span>
            </>
          )}
        </button>

        {!controlsCollapsed && (
          <div className="pointer-events-auto flex max-w-full flex-wrap items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white/95 px-3 py-2 shadow-lg">
            {/* Camera Presets */}
            <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
              {(Object.keys(CAMERA_PRESETS) as CameraPreset[]).map((key) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => handleSelectPreset(key)}
                  className={`whitespace-nowrap shrink-0 rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                    activePreset === key
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {CAMERA_PRESETS[key].label}
                </button>
              ))}
            </div>

            <div className="hidden h-5 w-px bg-slate-200 sm:block" />

            {/* Lighting Mood */}
            <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => setLightingMood('daylight')}
                className={`inline-flex items-center gap-1 whitespace-nowrap shrink-0 rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                  lightingMood === 'daylight'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Sun className="h-3.5 w-3.5" />
                <span>Daylight</span>
              </button>
              <button
                type="button"
                onClick={() => setLightingMood('evening')}
                className={`inline-flex items-center gap-1 whitespace-nowrap shrink-0 rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                  lightingMood === 'evening'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Moon className="h-3.5 w-3.5" />
                <span>Evening</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => setAutoRotate((r) => !r)}
              className={`inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                autoRotate
                  ? 'border-emerald-700 bg-emerald-700 text-white'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Orbit</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
