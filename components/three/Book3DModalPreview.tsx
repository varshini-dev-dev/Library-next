'use client';

import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import type { Book } from '@/lib/types';
import {
  createBookCoverTexture,
  createPageEdgeTexture,
  createSpineTexture,
} from './proceduralTextures';

interface Book3DModalPreviewProps {
  book: Book;
}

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

export default function Book3DModalPreview({ book }: Book3DModalPreviewProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareWebGL();
    const disposables: Array<{ dispose: () => void }> = [];

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#F1F5F9');

    const width = container.clientWidth || 260;
    const height = container.clientHeight || 260;

    const camera = new THREE.PerspectiveCamera(36, width / height, 0.1, 20);
    camera.position.set(1.15, 0.65, 2.25);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    container.appendChild(renderer.domElement);

    const maxAnisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy() || 1);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmrem.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    roomEnv.dispose();
    pmrem.dispose();
    disposables.push(envTarget);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableZoom = false;
    controls.enablePan = false;
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.08;
    controls.target.set(0, 0, 0);

    // 3-point lighting
    scene.add(new THREE.HemisphereLight('#E2E8F0', '#475569', 0.9));
    const key = new THREE.DirectionalLight('#FFF7ED', 1.8);
    key.position.set(2.5, 3.5, 3);
    scene.add(key);
    const rim = new THREE.DirectionalLight('#CBD5E1', 0.75);
    rim.position.set(-2.5, 1.5, -2.5);
    scene.add(rim);

    // Composite 5-part 3D Book Specimen
    const bookGroup = new THREE.Group();
    const w = 0.92;
    const h = 1.32;
    const d = 0.22;

    const coverTex = createBookCoverTexture(
      book.title,
      book.author,
      book.category,
      book.isbn,
      book.spine_color || '#1E3A5F',
      maxAnisotropy
    );
    const spineTex = createSpineTexture(
      book.title,
      book.author,
      book.shelf_code,
      book.spine_color || '#1E3A5F',
      maxAnisotropy
    );
    const pageTex = createPageEdgeTexture(maxAnisotropy);
    disposables.push(coverTex, spineTex, pageTex);

    const clothMat = new THREE.MeshStandardMaterial({
      color: book.spine_color || '#1E3A5F',
      roughness: 0.65,
      metalness: 0.06,
    });
    const frontCoverMat = new THREE.MeshStandardMaterial({
      map: coverTex,
      roughness: 0.55,
      metalness: 0.1,
    });
    const spineMat = new THREE.MeshStandardMaterial({
      map: spineTex,
      roughness: 0.55,
      metalness: 0.1,
    });
    const pageMat = new THREE.MeshStandardMaterial({
      map: pageTex,
      roughness: 0.9,
      metalness: 0,
    });
    const ribbonMat = new THREE.MeshStandardMaterial({
      color: '#D4AF37',
      roughness: 0.3,
      metalness: 0.75,
    });

    // 1. Front hardcover board
    const boardGeo = new THREE.BoxGeometry(w, h, 0.022);
    const frontBoard = new THREE.Mesh(boardGeo, [
      clothMat,
      clothMat,
      clothMat,
      clothMat,
      frontCoverMat,
      clothMat,
    ]);
    frontBoard.position.set(0.01, 0, d / 2 - 0.011);

    // 2. Back hardcover board
    const backBoard = new THREE.Mesh(boardGeo, clothMat);
    backBoard.position.set(0.01, 0, -d / 2 + 0.011);

    // 3. Spine board
    const spineGeo = new THREE.BoxGeometry(0.024, h, d);
    const spineBoard = new THREE.Mesh(spineGeo, [
      clothMat,
      spineMat,
      clothMat,
      clothMat,
      clothMat,
      clothMat,
    ]);
    spineBoard.position.set(-w / 2 + 0.002, 0, 0);

    // 4. Page block
    const pagesGeo = new THREE.BoxGeometry(w - 0.04, h - 0.05, d - 0.045);
    const pagesMesh = new THREE.Mesh(pagesGeo, pageMat);
    pagesMesh.position.set(0.015, 0, 0);

    // 5. Silk bookmark ribbon tail
    const ribbonGeo = new THREE.BoxGeometry(0.035, 0.18, 0.006);
    const ribbonMesh = new THREE.Mesh(ribbonGeo, ribbonMat);
    ribbonMesh.position.set(0.18, -h / 2 - 0.05, 0);
    ribbonMesh.rotation.z = -0.08;

    bookGroup.add(frontBoard, backBoard, spineBoard, pagesMesh, ribbonMesh);
    bookGroup.rotation.y = -0.35;
    scene.add(bookGroup);

    disposables.push(
      boardGeo,
      spineGeo,
      pagesGeo,
      ribbonGeo,
      clothMat,
      frontCoverMat,
      spineMat,
      pageMat,
      ribbonMat
    );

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
      const elapsed = clock.elapsedTime;
      bookGroup.rotation.y += dt * 0.35;
      bookGroup.position.y = Math.sin(elapsed * 1.6) * 0.025;
      controls.update();
      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    }

    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      controls.dispose();
      disposables.forEach((d) => d.dispose());
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [book]);

  return (
    <div className="relative h-56 w-full overflow-hidden rounded-lg border border-slate-200 bg-slate-100">
      <div ref={containerRef} className="h-full w-full cursor-grab active:cursor-grabbing" />
      <span className="pointer-events-none absolute right-2.5 bottom-2 text-[11px] font-medium text-slate-500">
        Drag to rotate specimen
      </span>
    </div>
  );
}
