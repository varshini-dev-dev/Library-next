import * as THREE from 'three';

export function createOakWoodTexture(maxAnisotropy = 4): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#6E4F35';
    ctx.fillRect(0, 0, 512, 512);

    // Subtle timber grain streaks
    for (let i = 0; i < 160; i++) {
      const y = (i / 160) * 512;
      const alpha = 0.04 + (Math.sin(i * 1.7) * 0.5 + 0.5) * 0.08;
      ctx.fillStyle = i % 2 === 0 ? `rgba(42, 26, 14, ${alpha})` : `rgba(148, 108, 72, ${alpha * 0.7})`;
      ctx.fillRect(0, y, 512, 2 + (i % 4));
    }

    // Fine vertical pores
    ctx.strokeStyle = 'rgba(30, 18, 8, 0.07)';
    ctx.lineWidth = 1;
    for (let i = 0; i < 45; i++) {
      const y = (i * 11.3) % 512;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.bezierCurveTo(170, y + (i % 3) - 1, 340, y - (i % 3) + 1, 512, y);
      ctx.stroke();
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = maxAnisotropy;
  return texture;
}

export function createFloorTileTexture(maxAnisotropy = 4): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#E6E8EC';
    ctx.fillRect(0, 0, 512, 512);

    // Architectural stone tile grid
    ctx.strokeStyle = 'rgba(100, 116, 139, 0.22)';
    ctx.lineWidth = 2;
    const step = 128;
    for (let x = 0; x <= 512; x += step) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, 512);
      ctx.stroke();
    }
    for (let y = 0; y <= 512; y += step) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(512, y);
      ctx.stroke();
    }

    // Subtle terrazzo flecks
    for (let i = 0; i < 240; i++) {
      const fx = (Math.sin(i * 12.9898) * 43758.5453) % 1;
      const fy = (Math.sin(i * 78.233) * 43758.5453) % 1;
      const x = Math.abs(fx) * 512;
      const y = Math.abs(fy) * 512;
      ctx.fillStyle = i % 3 === 0 ? 'rgba(148, 163, 184, 0.25)' : 'rgba(203, 213, 225, 0.35)';
      ctx.fillRect(x, y, 2, 2);
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(8, 8);
  texture.anisotropy = maxAnisotropy;
  return texture;
}

export function createPageEdgeTexture(maxAnisotropy = 4): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#F3EFE6';
    ctx.fillRect(0, 0, 128, 256);

    for (let x = 0; x < 128; x += 3) {
      ctx.fillStyle = x % 6 === 0 ? 'rgba(180, 168, 145, 0.28)' : 'rgba(255, 252, 245, 0.45)';
      ctx.fillRect(x, 0, 1.5, 256);
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;
  return texture;
}

export function createSpineTexture(
  title: string,
  author: string,
  shelfCode: string,
  spineColor: string,
  maxAnisotropy = 4
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = spineColor;
    ctx.fillRect(0, 0, 128, 512);

    // Subtle bookcloth grain
    for (let y = 0; y < 512; y += 3) {
      ctx.fillStyle = y % 6 === 0 ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.06)';
      ctx.fillRect(0, y, 128, 1);
    }

    // Edge shading
    const grad = ctx.createLinearGradient(0, 0, 128, 0);
    grad.addColorStop(0, 'rgba(0,0,0,0.28)');
    grad.addColorStop(0.2, 'rgba(255,255,255,0.08)');
    grad.addColorStop(0.8, 'rgba(255,255,255,0.02)');
    grad.addColorStop(1, 'rgba(0,0,0,0.32)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 512);

    // Gold decorative bands
    ctx.fillStyle = '#D4AF37';
    ctx.fillRect(10, 48, 108, 4);
    ctx.fillRect(10, 420, 108, 4);

    // Call number label at bottom
    ctx.fillStyle = '#F8FAFC';
    ctx.fillRect(18, 436, 92, 46);
    ctx.strokeStyle = '#94A3B8';
    ctx.lineWidth = 2;
    ctx.strokeRect(18, 436, 92, 46);

    ctx.fillStyle = '#0F172A';
    ctx.font = 'bold 20px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(shelfCode, 64, 459);

    // Vertical spine title
    ctx.save();
    ctx.translate(64, 232);
    ctx.rotate(-Math.PI / 2);
    ctx.fillStyle = '#F3E5AB';
    ctx.font = '600 22px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const truncated = title.length > 22 ? `${title.slice(0, 20)}…` : title;
    ctx.fillText(truncated, 0, -6);

    const lastName = author.split(' ').slice(-1)[0] || author;
    ctx.fillStyle = 'rgba(248, 250, 252, 0.8)';
    ctx.font = '500 14px sans-serif';
    ctx.fillText(lastName.toUpperCase(), 0, 20);
    ctx.restore();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;
  return texture;
}

export function createBookCoverTexture(
  title: string,
  author: string,
  category: string,
  isbn: string,
  spineColor: string,
  maxAnisotropy = 4
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 720;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = spineColor;
    ctx.fillRect(0, 0, 512, 720);

    // Linen texture overlay
    for (let y = 0; y < 720; y += 4) {
      ctx.fillStyle = y % 8 === 0 ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.05)';
      ctx.fillRect(0, y, 512, 1);
    }

    // Spine crease
    const spineShadow = ctx.createLinearGradient(0, 0, 48, 0);
    spineShadow.addColorStop(0, 'rgba(0,0,0,0.35)');
    spineShadow.addColorStop(0.6, 'rgba(255,255,255,0.08)');
    spineShadow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = spineShadow;
    ctx.fillRect(0, 0, 48, 720);

    // Gold debossed architectural frame
    ctx.strokeStyle = '#D4AF37';
    ctx.lineWidth = 3;
    ctx.strokeRect(48, 44, 420, 632);
    ctx.lineWidth = 1;
    ctx.strokeRect(58, 54, 400, 612);

    // Category header
    ctx.fillStyle = '#E2D098';
    ctx.font = '600 16px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(category.toUpperCase(), 258, 108);

    // Decorative rule
    ctx.fillStyle = '#D4AF37';
    ctx.fillRect(198, 128, 120, 2);

    // Wrapped title
    ctx.fillStyle = '#F8F5EC';
    ctx.font = 'bold 34px Georgia, serif';
    const words = title.split(' ');
    const lines: string[] = [];
    let currentLine = '';
    for (const word of words) {
      const test = currentLine ? `${currentLine} ${word}` : word;
      if (ctx.measureText(test).width > 340 && currentLine) {
        lines.push(currentLine);
        currentLine = word;
      } else {
        currentLine = test;
      }
    }
    if (currentLine) lines.push(currentLine);

    const startY = 250;
    lines.slice(0, 5).forEach((line, idx) => {
      ctx.fillText(line, 258, startY + idx * 46);
    });

    // Author
    ctx.fillStyle = '#E2E8F0';
    ctx.font = '500 20px sans-serif';
    ctx.fillText(author, 258, 535);

    // ISBN footer
    ctx.fillStyle = 'rgba(226, 208, 152, 0.85)';
    ctx.font = '14px monospace';
    ctx.fillText(`ISBN ${isbn}`, 258, 625);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;
  return texture;
}

export function createBrassPlateTexture(label: string, maxAnisotropy = 4): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 256, 64);
    grad.addColorStop(0, '#B8933B');
    grad.addColorStop(0.5, '#E2C26B');
    grad.addColorStop(1, '#9E7B2B');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 64);

    ctx.strokeStyle = '#4A3610';
    ctx.lineWidth = 4;
    ctx.strokeRect(4, 4, 248, 56);

    ctx.fillStyle = '#1E1607';
    ctx.font = 'bold 26px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, 128, 33);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;
  return texture;
}
