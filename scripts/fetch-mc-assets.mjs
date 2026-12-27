import fs from 'node:fs/promises';
import path from 'node:path';
import { PNG } from 'pngjs';

const OUT_DIR = path.resolve('public/items');
const BASE_URL = 'https://assets.mcasset.cloud/1.21.11/assets/minecraft/textures';
const FALLBACK_URL = 'https://assets.mcasset.cloud/1.21.4/assets/minecraft/textures';

async function fetchBuffer(relPath) {
  for (const base of [BASE_URL, FALLBACK_URL]) {
    const url = `${base}/${relPath}`;
    const res = await fetch(url);
    if (res.ok) {
      return Buffer.from(await res.arrayBuffer());
    }
  }
  throw new Error(`Failed to fetch texture: ${relPath}`);
}

function decodePng(buf) {
  return PNG.sync.read(buf);
}

function encodePng(png) {
  return PNG.sync.write(png);
}

function hexToRgb(hex) {
  const clean = hex.replace('#', '');
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ];
}

/**
 * Composites Minecraft's tinted potion_overlay.png beneath bottle.png
 */
function buildTintedPotion(overlayPng, bottlePng, hexColor) {
  const [tr, tg, tb] = hexToRgb(hexColor);
  const w = bottlePng.width;
  const h = bottlePng.height;
  const out = new PNG({ width: w, height: h });

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = (y * w + x) * 4;

      // Bottom layer: tinted overlay
      const or = (overlayPng.data[idx] * tr) / 255;
      const og = (overlayPng.data[idx + 1] * tg) / 255;
      const ob = (overlayPng.data[idx + 2] * tb) / 255;
      const oa = overlayPng.data[idx + 3] / 255;

      // Top layer: bottle glass/cork
      const br = bottlePng.data[idx];
      const bg = bottlePng.data[idx + 1];
      const bb = bottlePng.data[idx + 2];
      const ba = bottlePng.data[idx + 3] / 255;

      const outA = ba + oa * (1 - ba);
      if (outA <= 0) {
        out.data[idx] = 0;
        out.data[idx + 1] = 0;
        out.data[idx + 2] = 0;
        out.data[idx + 3] = 0;
      } else {
        out.data[idx] = Math.round((br * ba + or * oa * (1 - ba)) / outA);
        out.data[idx + 1] = Math.round((bg * ba + og * oa * (1 - ba)) / outA);
        out.data[idx + 2] = Math.round((bb * ba + ob * oa * (1 - ba)) / outA);
        out.data[idx + 3] = Math.round(outA * 255);
      }
    }
  }
  return out;
}

/**
 * Renders a crisp 32x32 Minecraft-style isometric 3D block icon from 16x16 top/left/right textures
 */
function buildIsometricBlock(topPng, leftPng, rightPng) {
  const size = 32;
  const out = new PNG({ width: size, height: size });

  // Clear transparent
  out.data.fill(0);

  function sample(png, u, v, shade) {
    const px = Math.min(png.width - 1, Math.max(0, Math.floor(u * png.width)));
    const py = Math.min(png.height - 1, Math.max(0, Math.floor(v * Math.min(png.width, png.height))));
    const idx = (py * png.width + px) * 4;
    return [
      Math.round(png.data[idx] * shade),
      Math.round(png.data[idx + 1] * shade),
      Math.round(png.data[idx + 2] * shade),
      png.data[idx + 3],
    ];
  }

  function setPixel(x, y, rgba) {
    if (x < 0 || x >= size || y < 0 || y >= size || rgba[3] === 0) return;
    const idx = (y * size + x) * 4;
    out.data[idx] = rgba[0];
    out.data[idx + 1] = rgba[1];
    out.data[idx + 2] = rgba[2];
    out.data[idx + 3] = rgba[3];
  }

  // Isometric cube geometry centered in 32x32:
  // Top diamond: center (16, 8), half-width 13, half-height 6.5
  // Left face: x from 3..15, vertical height 14
  // Right face: x from 16..28, vertical height 14
  const cx = 16;
  const topY = 2;
  const halfW = 13;
  const halfH = 6.5;
  const sideH = 14;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = x + 0.5 - cx;
      const dyTop = y + 0.5 - (topY + halfH);

      // Check top face diamond: |dx|/halfW + |dyTop|/halfH <= 1
      const uTop = 0.5 * (dx / halfW + dyTop / halfH) + 0.5;
      const vTop = 0.5 * (dyTop / halfH - dx / halfW) + 0.5;
      if (uTop >= 0 && uTop < 1 && vTop >= 0 && vTop < 1) {
        setPixel(x, y, sample(topPng, uTop, vTop, 1.0));
        continue;
      }

      // Check left face: dx in [-halfW, 0)
      if (dx >= -halfW && dx < 0) {
        const uLeft = (dx + halfW) / halfW; // 0 at far left, 1 at center seam
        const topEdgeY = topY + halfH + uLeft * halfH;
        const vLeft = (y + 0.5 - topEdgeY) / sideH;
        if (vLeft >= 0 && vLeft < 1) {
          setPixel(x, y, sample(leftPng, uLeft, vLeft, 0.78));
          continue;
        }
      }

      // Check right face: dx in [0, halfW]
      if (dx >= 0 && dx <= halfW) {
        const uRight = dx / halfW; // 0 at center seam, 1 at far right
        const topEdgeY = topY + 2 * halfH - uRight * halfH;
        const vRight = (y + 0.5 - topEdgeY) / sideH;
        if (vRight >= 0 && vRight < 1) {
          setPixel(x, y, sample(rightPng, uRight, vRight, 0.6));
          continue;
        }
      }
    }
  }

  return out;
}

/**
 * Builds a crisp 24x24 Minecraft shield icon cropped directly from vanilla entity/shield_base_nopattern.png
 */
function buildShieldIcon(entityPng) {
  // In vanilla 64x64 shield_base_nopattern.png, the front face is at x=1..12 (12px wide), y=1..22 (22px tall)
  const out = new PNG({ width: 24, height: 24 });
  out.data.fill(0);

  const srcX = 1;
  const srcY = 1;
  const srcW = 12;
  const srcH = 22;
  const dstX = Math.floor((24 - srcW) / 2);
  const dstY = Math.floor((24 - srcH) / 2);

  for (let y = 0; y < srcH; y++) {
    for (let x = 0; x < srcW; x++) {
      const sIdx = ((srcY + y) * entityPng.width + (srcX + x)) * 4;
      const dIdx = ((dstY + y) * 24 + (dstX + x)) * 4;
      out.data[dIdx] = entityPng.data[sIdx];
      out.data[dIdx + 1] = entityPng.data[sIdx + 1];
      out.data[dIdx + 2] = entityPng.data[sIdx + 2];
      out.data[dIdx + 3] = entityPng.data[sIdx + 3];
    }
  }
  return out;
}

const DIRECT_ITEMS = {
  diamond_sword: 'item/diamond_sword.png',
  netherite_sword: 'item/netherite_sword.png',
  diamond_axe: 'item/diamond_axe.png',
  netherite_axe: 'item/netherite_axe.png',
  diamond_pickaxe: 'item/diamond_pickaxe.png',
  netherite_pickaxe: 'item/netherite_pickaxe.png',
  mace: 'item/mace.png',
  netherite_spear: 'item/netherite_spear.png',
  wind_charge: 'item/wind_charge.png',
  ender_pearl: 'item/ender_pearl.png',
  golden_apple: 'item/golden_apple.png',
  totem_of_undying: 'item/totem_of_undying.png',
  bow: 'item/bow.png',
  crossbow: 'item/crossbow_arrow.png',
  arrow: 'item/arrow.png',
  water_bucket: 'item/water_bucket.png',
  lava_bucket: 'item/lava_bucket.png',
  cobweb: 'block/cobweb.png',
  end_crystal: 'item/end_crystal.png',
  tnt_minecart: 'item/tnt_minecart.png',
  rail: 'block/rail.png',
  elytra: 'item/elytra.png',
  experience_bottle: 'item/experience_bottle.png',
  cooked_beef: 'item/cooked_beef.png',
};

async function main() {
  await fs.mkdir(OUT_DIR, { recursive: true });

  // 1. Download direct 2D vanilla textures
  console.log('Fetching direct vanilla item textures...');
  await Promise.all(
    Object.entries(DIRECT_ITEMS).map(async ([name, relPath]) => {
      const buf = await fetchBuffer(relPath);
      await fs.writeFile(path.join(OUT_DIR, `${name}.png`), buf);
    }),
  );

  // 2. Build tinted potions
  console.log('Compositing tinted vanilla potions...');
  const [overlayBuf, potionBuf, splashBuf] = await Promise.all([
    fetchBuffer('item/potion_overlay.png'),
    fetchBuffer('item/potion.png'),
    fetchBuffer('item/splash_potion.png'),
  ]);
  const overlayPng = decodePng(overlayBuf);
  const potionPng = decodePng(potionBuf);
  const splashPng = decodePng(splashBuf);

  const potions = [
    { name: 'splash_healing', bottle: splashPng, color: '#F82423' },
    { name: 'splash_strength', bottle: splashPng, color: '#FFC700' },
    { name: 'splash_speed', bottle: splashPng, color: '#33EBFF' },
    { name: 'splash_fire_res', bottle: splashPng, color: '#FF9900' },
    { name: 'potion_strength', bottle: potionPng, color: '#FFC700' },
    { name: 'potion_speed', bottle: potionPng, color: '#33EBFF' },
    { name: 'potion_fire_res', bottle: potionPng, color: '#FF9900' },
  ];
  for (const p of potions) {
    const out = buildTintedPotion(overlayPng, p.bottle, p.color);
    await fs.writeFile(path.join(OUT_DIR, `${p.name}.png`), encodePng(out));
  }

  // 3. Build isometric 3D block icons
  console.log('Rendering isometric 3D block icons...');
  const [
    obsidianBuf,
    glowstoneBuf,
    cobbleBuf,
    anchorTopBuf,
    anchorSideBuf,
    oakPlanksBuf,
    oakLogTopBuf,
    oakLogSideBuf,
    goldBlockBuf,
  ] = await Promise.all([
    fetchBuffer('block/obsidian.png'),
    fetchBuffer('block/glowstone.png'),
    fetchBuffer('block/cobblestone.png'),
    fetchBuffer('block/respawn_anchor_top.png'),
    fetchBuffer('block/respawn_anchor_side4.png'),
    fetchBuffer('block/oak_planks.png'),
    fetchBuffer('block/oak_log_top.png'),
    fetchBuffer('block/oak_log.png'),
    fetchBuffer('block/gold_block.png'),
  ]);

  const obsidianPng = decodePng(obsidianBuf);
  const glowstonePng = decodePng(glowstoneBuf);
  const cobblePng = decodePng(cobbleBuf);
  const anchorTopPng = decodePng(anchorTopBuf);
  const anchorSidePng = decodePng(anchorSideBuf);
  const oakPlanksPng = decodePng(oakPlanksBuf);
  const oakLogTopPng = decodePng(oakLogTopBuf);
  const oakLogSidePng = decodePng(oakLogSideBuf);
  const goldBlockPng = decodePng(goldBlockBuf);

  await fs.writeFile(
    path.join(OUT_DIR, 'obsidian.png'),
    encodePng(buildIsometricBlock(obsidianPng, obsidianPng, obsidianPng)),
  );
  await fs.writeFile(
    path.join(OUT_DIR, 'glowstone.png'),
    encodePng(buildIsometricBlock(glowstonePng, glowstonePng, glowstonePng)),
  );
  await fs.writeFile(
    path.join(OUT_DIR, 'cobblestone.png'),
    encodePng(buildIsometricBlock(cobblePng, cobblePng, cobblePng)),
  );
  await fs.writeFile(
    path.join(OUT_DIR, 'respawn_anchor.png'),
    encodePng(buildIsometricBlock(anchorTopPng, anchorSidePng, anchorSidePng)),
  );
  await fs.writeFile(
    path.join(OUT_DIR, 'oak_planks.png'),
    encodePng(buildIsometricBlock(oakPlanksPng, oakPlanksPng, oakPlanksPng)),
  );
  await fs.writeFile(
    path.join(OUT_DIR, 'oak_log.png'),
    encodePng(buildIsometricBlock(oakLogTopPng, oakLogSidePng, oakLogSidePng)),
  );

  // Build glowing UHC Golden Head cube (slightly smaller player-head proportions with warm gold gradient)
  const goldenHead = new PNG({ width: 32, height: 32 });
  goldenHead.data.fill(0);
  const fullGoldCube = buildIsometricBlock(goldBlockPng, goldBlockPng, goldBlockPng);
  // Warm amber-gold tint & centered player-head scale (26x26 inside 32x32)
  for (let y = 0; y < 26; y++) {
    for (let x = 0; x < 26; x++) {
      const sx = Math.min(31, Math.floor((x / 26) * 32));
      const sy = Math.min(31, Math.floor((y / 26) * 32));
      const sIdx = (sy * 32 + sx) * 4;
      const dIdx = ((y + 3) * 32 + (x + 3)) * 4;
      if (fullGoldCube.data[sIdx + 3] === 0) continue;
      goldenHead.data[dIdx] = Math.min(255, Math.round(fullGoldCube.data[sIdx] * 1.06));
      goldenHead.data[dIdx + 1] = Math.min(255, Math.round(fullGoldCube.data[sIdx + 1] * 0.86));
      goldenHead.data[dIdx + 2] = Math.round(fullGoldCube.data[sIdx + 2] * 0.35);
      goldenHead.data[dIdx + 3] = fullGoldCube.data[sIdx + 3];
    }
  }
  await fs.writeFile(path.join(OUT_DIR, 'golden_head.png'), encodePng(goldenHead));

  // 4. Build shield icon from vanilla shield entity texture
  console.log('Extracting vanilla shield icon...');
  const shieldEntityBuf = await fetchBuffer('entity/shield_base_nopattern.png');
  const shieldOut = buildShieldIcon(decodePng(shieldEntityBuf));
  await fs.writeFile(path.join(OUT_DIR, 'shield.png'), encodePng(shieldOut));

  const files = await fs.readdir(OUT_DIR);
  console.log(`Done! Generated ${files.length} item textures in ${OUT_DIR}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
