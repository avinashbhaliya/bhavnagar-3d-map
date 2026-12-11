import * as THREE from 'three';

function makeCanvasTex(w, h, drawFn, repeatX = 1, repeatY = 1) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  drawFn(canvas.getContext('2d'), w, h);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = 4;
  return tex;
}

/**
 * Multi-story Indian city building facade (windows, balconies, ground-floor doorway)
 * + matching night emissive map so windows glow at Night.
 */
export function createCityBuildingTextures() {
  const map = makeCanvasTex(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#f8f5ef';
    ctx.fillRect(0, 0, w, h);

    // Subtle horizontal floor ledges
    const floors = 4;
    const fh = h / floors;
    for (let f = 0; f < floors; f++) {
      const y0 = f * fh;
      ctx.fillStyle = 'rgba(0,0,0,0.08)';
      ctx.fillRect(0, y0 + fh - 5, w, 5);

      // Windows per floor
      const cols = 3;
      const cw = w / cols;
      for (let c = 0; c < cols; c++) {
        const x0 = c * cw + 16;
        if (f === floors - 1 && c === 1) {
          // Ground floor main entrance door
          ctx.fillStyle = '#5c3a21';
          ctx.fillRect(x0 + 6, y0 + 14, cw - 44, fh - 16);
          ctx.strokeStyle = '#d6c7b2';
          ctx.lineWidth = 3;
          ctx.strokeRect(x0 + 6, y0 + 14, cw - 44, fh - 16);
        } else {
          // Glass window + frame + sill
          ctx.fillStyle = '#25394d';
          ctx.fillRect(x0, y0 + 14, cw - 32, fh - 26);
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 3;
          ctx.strokeRect(x0, y0 + 14, cw - 32, fh - 26);
          // Center mullion
          ctx.fillStyle = '#cbd5e1';
          ctx.fillRect(x0 + (cw - 32) / 2 - 1, y0 + 14, 2, fh - 26);
        }
      }
    }
  });

  const emissiveMap = makeCanvasTex(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, w, h);
    const floors = 4;
    const fh = h / floors;
    const cols = 3;
    const cw = w / cols;
    for (let f = 0; f < floors; f++) {
      for (let c = 0; c < cols; c++) {
        if (f === floors - 1 && c === 1) continue;
        if ((f + c) % 3 === 0) continue; // some windows dark for realism
        ctx.fillStyle = '#ffd57e';
        ctx.fillRect(c * cw + 18, f * fh + 16, cw - 36, fh - 30);
      }
    }
  });

  return { map, emissiveMap };
}

/**
 * Residential house (makan) facade: front wooden door, windows with shutters, plaster detail.
 */
export function createHouseTextures() {
  const wallMap = makeCanvasTex(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, w, h);

    // Lower stone/cement plinth band
    ctx.fillStyle = 'rgba(0,0,0,0.12)';
    ctx.fillRect(0, h - 26, w, 26);

    // Front wooden door (center-left)
    ctx.fillStyle = '#6b3e26';
    ctx.fillRect(42, 110, 56, 120);
    ctx.strokeStyle = '#e5d5be';
    ctx.lineWidth = 4;
    ctx.strokeRect(42, 110, 56, 120);

    // Window 1 (right of door)
    ctx.fillStyle = '#294054';
    ctx.fillRect(142, 108, 68, 64);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 4;
    ctx.strokeRect(142, 108, 68, 64);
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(174, 108, 4, 64);
    ctx.fillRect(142, 138, 68, 4);

    // Upper small ventilator / balcony window
    ctx.fillStyle = '#294054';
    ctx.fillRect(94, 34, 68, 42);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3;
    ctx.strokeRect(94, 34, 68, 42);
  });

  const roofMap = makeCanvasTex(128, 128, (ctx, w, h) => {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(0,0,0,0.16)';
    for (let y = 0; y < h; y += 16) {
      ctx.fillRect(0, y, w, 3);
    }
    ctx.fillStyle = 'rgba(0,0,0,0.10)';
    for (let x = 0; x < w; x += 16) {
      ctx.fillRect(x, 0, 2, h);
    }
  });

  const wallEmissive = makeCanvasTex(256, 256, (ctx) => {
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, 256, 256);
    ctx.fillStyle = '#ffcf70';
    ctx.fillRect(146, 112, 60, 56);
    ctx.fillRect(98, 38, 60, 34);
  });

  return { wallMap, roofMap, wallEmissive };
}
