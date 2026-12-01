const fs = require("fs");
const path = require("path");

// ==========================================
// PROCEDURAL ASCII GALAXY ENGINE
// ==========================================

const WIDTH = 220;
const HEIGHT = 100;
const SEED = 48291;

const OUTPUT = path.join(__dirname, "assets");

const CHAR_RAMP = " .,:-~=+*xX#%@";
const CHAR_RAMP_LENGTH = CHAR_RAMP.length - 1;

const PALETTE = {
  core: ["#fff1d2", "#ffe0a3", "#f4c58a", "#f0d090", "#e8c478"],
  warm: ["#e9b58b", "#d69a8a", "#bd8490", "#c99680", "#d4a574"],
  violet: ["#a98dbb", "#897cae", "#706d9e", "#9585b8", "#7d6fa8"],
  blue: ["#819fbd", "#7194b4", "#9bb5ca", "#6a8ab0", "#a8c0d4"],
  star: ["#ffffff", "#d9e5ed", "#f5d9b7", "#e8eef5", "#f0e8d8"],
  dust: ["#0a0b0f", "#0d0e13", "#08090c"],
};

const GALAXY_PARAMS = {
  armCount: 4,
  pitch: 0.30,
  referenceRadius: 0.13,
  armWidth: 0.105,
  dustOffset: 0.095,
  dustWidth: 0.035,
  diskFlattening: 0.43,
  radiusScaleX: 0.46,
  radiusScaleY: 0.46,
  radialFalloff: 1.65,
  coreRadius: 0.012,
  coreBoost: 1.8,
  armBoost: 1.05,
  baseDensity: 0.18,
  hazeCenter: 0.43,
  hazeWidth: 0.16,
  hazeStrength: 0.20,
  dustReductionMax: 0.82,
  dustReductionFactor: 0.78,
  intensityThreshold: 0.055,
  noiseMin: 0.78,
  noiseMax: 0.42,
  maxArmContribution: 1.8,
};

let seed = SEED;

function random() {
  seed = (seed * 16807) % 2147483647;
  return (seed - 1) / 2147483646;
}

function setSeed(newSeed) {
  seed = newSeed;
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function smoothstep(a, b, x) {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
}

function wrapAngle(angle) {
  while (angle > Math.PI) angle -= Math.PI * 2;
  while (angle < -Math.PI) angle += Math.PI * 2;
  return angle;
}

function choose(array, rng = random) {
  return array[Math.floor(rng() * array.length)];
}

function gaussian(x, sigma) {
  return Math.exp(-(x * x) / (2 * sigma * sigma));
}

// ==========================================
// STAR FIELD GENERATION (deterministic)
// ==========================================

function generateStarField(width, height, count, rng = random) {
  const stars = [];
  for (let i = 0; i < count; i++) {
    stars.push({
      x: rng() * width,
      y: rng() * height,
      brightness: rng(),
      twinklePhase: rng() * Math.PI * 2,
      twinkleSpeed: 0.5 + rng() * 2.5,
    });
  }
  return stars;
}

// ==========================================
// GALAXY DENSITY FIELD (core mathematical model)
// ==========================================

function computeGalaxyField(x, y, params, time = 0, rng = random) {
  const {
    armCount,
    pitch,
    referenceRadius,
    armWidth,
    dustOffset,
    dustWidth,
    diskFlattening,
    radiusScaleX,
    radiusScaleY,
    radialFalloff,
    coreRadius,
    coreBoost,
    armBoost,
    baseDensity,
    hazeCenter,
    hazeWidth,
    hazeStrength,
    dustReductionMax,
    dustReductionFactor,
    intensityThreshold,
    noiseMin,
    noiseMax,
    maxArmContribution,
  } = params;

  const cx = WIDTH * 0.5;
  const cy = HEIGHT * 0.5;

  const dx = (x - cx) / (WIDTH * radiusScaleX);
  const dy = (y - cy) / (HEIGHT * radiusScaleY);

  const diskY = dy / diskFlattening;

  const radius = Math.sqrt(dx * dx + diskY * diskY);
  const angle = Math.atan2(diskY, dx);

  if (radius > 1.12) return null;

  // Radial falloff
  const radialDensity =
    Math.exp(-radius * radialFalloff) *
    smoothstep(1.12, 0.08, radius);

  // Central bulge
  const core = Math.exp(-(radius * radius) / coreRadius);

  // Spiral arms with time-based rotation
  const rotationSpeed = 0.008; // Very slow rotation
  const timeAngle = time * rotationSpeed;

  let arms = 0;
  let dust = 0;

  for (let i = 0; i < armCount; i++) {
    const armOffset = (Math.PI * 2 * i) / armCount;

    const spiralAngle =
      angle -
      timeAngle -
      (Math.log(Math.max(radius, 0.025) / referenceRadius) / Math.tan(pitch)) -
      armOffset;

    const difference = wrapAngle(spiralAngle);

    const arm = gaussian(difference, armWidth);
    arms += arm;

    // Dark dust lane slightly offset from the arm
    const dustLane = gaussian(difference - dustOffset, dustWidth);
    dust += dustLane * arm;
  }

  arms = Math.min(arms, maxArmContribution);

  // Subtle inter-arm haze
  const haze =
    Math.exp(-Math.pow(radius - hazeCenter, 2) / hazeWidth) * hazeStrength;

  // Dust lanes reduce local brightness
  const dustReduction = clamp(dust * dustReductionFactor, 0, dustReductionMax);

  const density =
    (radialDensity * (baseDensity + arms * armBoost + haze) + core * coreBoost) *
    (1 - dustReduction);

  // Organic noise variation
  const noise = noiseMin + rng() * noiseMax;

  const intensity = clamp(density * noise, 0, 1);

  if (intensity < intensityThreshold) return null;

  return {
    intensity,
    radius,
    core,
    arms,
    angle,
    dust,
  };
}

// ==========================================
// COLOUR MODEL
// ==========================================

function getColor(field, rng = random) {
  if (field.core > 0.38) {
    return choose(PALETTE.core, rng);
  }

  if (field.arms > 0.65) {
    return choose(PALETTE.warm, rng);
  }

  if (field.angle > 0) {
    return choose(PALETTE.violet, rng);
  }

  return choose(PALETTE.blue, rng);
}

function getStarColor(rng = random) {
  return choose(PALETTE.star, rng);
}

// ==========================================
// CHARACTER MODEL
// ==========================================

function getCharacter(intensity) {
  const index = Math.floor(clamp(intensity, 0, 1) * CHAR_RAMP_LENGTH);
  return CHAR_RAMP[index];
}

function getStarCharacter(brightness) {
  return brightness > 0.85 ? "+" : ".";
}

// ==========================================
// RENDER: Generate a single frame (static or animated)
// ==========================================

function generateFrame(params = {}, time = 0, starField = null) {
  let frameSeed = params.seed || SEED;
  const frameRng = () => {
    frameSeed = (frameSeed * 16807) % 2147483647;
    return (frameSeed - 1) / 2147483646;
  };

  const width = params.width || WIDTH;
  const height = params.height || HEIGHT;
  const starCount = params.starCount || 380;

  const galaxyParams = { ...GALAXY_PARAMS, ...params.galaxyParams };

  const stars = starField || generateStarField(width, height, starCount, frameRng);

  const rows = [];
  const svgElements = [];

  for (let y = 0; y < height; y++) {
    let row = "";

    for (let x = 0; x < width; x++) {
      const field = computeGalaxyField(x, y, galaxyParams, time, frameRng);

      // Background stars
      if (!field) {
        let star = null;
        for (const candidate of stars) {
          if (Math.floor(candidate.x) === x && Math.floor(candidate.y) === y) {
            star = candidate;
            break;
          }
        }

        if (star && star.brightness > 0.38) {
          const char = getStarCharacter(star.brightness);
          const color = getStarColor(frameRng);

          row += char;
          svgElements.push(
            `<text x="${x * 8}" y="${y * 12}" fill="${color}">${char}</text>`
          );
        } else {
          row += " ";
        }
        continue;
      }

      const intensity = field.intensity;
      const char = getCharacter(intensity);
      const color = getColor(field, frameRng);

      row += char;

      if (char !== " ") {
        svgElements.push(
          `<text x="${x * 8}" y="${y * 12}" fill="${color}">${char}</text>`
        );
      }
    }

    rows.push(row);
  }

  return {
    text: rows.join("\n"),
    svg: `
<svg xmlns="http://www.w3.org/2000/svg"
     viewBox="0 0 ${width * 8} ${height * 12}"
     width="100%"
     role="img"
     aria-label="Procedurally generated ASCII spiral galaxy">

  <rect width="100%" height="100%" fill="#050609"/>

  <g font-family="Consolas, 'Courier New', monospace"
     font-size="10"
     font-weight="400"
     xml:space="preserve">

    ${svgElements.join("\n")}

  </g>
</svg>
`,
    stars,
  };
}

// ==========================================
// WRITE FILES
// ==========================================

function main() {
  if (!fs.existsSync(OUTPUT)) {
    fs.mkdirSync(OUTPUT, { recursive: true });
  }

  const galaxy = generateFrame();

  fs.writeFileSync(
    path.join(OUTPUT, "cosmic-hero.txt"),
    galaxy.text,
    "utf8"
  );

  fs.writeFileSync(
    path.join(OUTPUT, "cosmic-hero.svg"),
    galaxy.svg,
    "utf8"
  );

  console.log("ASCII Galaxy generated successfully.");
  console.log("ASCII:", path.join(OUTPUT, "cosmic-hero.txt"));
  console.log("SVG:  ", path.join(OUTPUT, "cosmic-hero.svg"));
}

main();

module.exports = {
  generateFrame,
  generateStarField,
  getStarCharacter,
  getStarColor,
  SEED,
  WIDTH,
  HEIGHT,
  CHAR_RAMP,
  PALETTE,
  GALAXY_PARAMS,
};