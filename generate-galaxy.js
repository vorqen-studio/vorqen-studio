const fs = require("fs");
const path = require("path");

const WIDTH = 180;
const HEIGHT = 76;

const CHARACTERS = "  ..,,::;;++**xxXX%%##@@";
const OUTPUT = path.join(__dirname, "assets");

const palette = [
  "#657bba",
  "#8796c5",
  "#b0a0bd",
  "#d0a18e",
  "#e9b77c",
  "#f2d8b0",
  "#dce4ef",
];

const grid = Array.from(
  { length: HEIGHT },
  () => Array.from({ length: WIDTH }, () => null)
);

const random = (min, max) =>
  Math.random() * (max - min) + min;

const clamp = (v, min, max) =>
  Math.max(min, Math.min(max, v));

function setPixel(x, y, brightness, color) {
  const ix = Math.floor(x);
  const iy = Math.floor(y);

  if (ix < 0 || ix >= WIDTH || iy < 0 || iy >= HEIGHT) return;

  brightness = clamp(brightness, 0, 1);

  const index = Math.floor(
    brightness * (CHARACTERS.length - 1)
  );

  grid[iy][ix] = {
    char: CHARACTERS[index],
    color,
    brightness,
  };
}

const cx = WIDTH / 2;
const cy = HEIGHT / 2;
const aspect = 0.49;

// Background stars
for (let i = 0; i < 900; i++) {
  const x = random(0, WIDTH);
  const y = random(0, HEIGHT);

  const brightness = random(0.15, 0.75);

  const char = ["·", ".", "*", "+"][Math.floor(random(0, 4))];

  setPixel(x, y, brightness, "#b5c1d8");

  const ix = Math.floor(x);
  const iy = Math.floor(y);

  if (grid[iy][ix]) {
    grid[iy][ix].char = char;
  }
}

// Spiral galaxy
const arms = 4;
const rotations = 8 * Math.PI;

for (let i = 0; i < 42000; i++) {
  const radius = Math.sqrt(Math.random()) * 1.0;
  const arm = Math.floor(random(0, arms));

  const angle =
    arm * (Math.PI * 2 / arms) +
    radius * rotations +
    random(-0.24, 0.24);

  const spread = random(-0.035, 0.035);
  const r = radius + spread;

  const x = cx + Math.cos(angle) * r * 76;
  const y = cy + Math.sin(angle) * r * 76 * aspect;

  const core = Math.exp(-radius * 8);
  const armDensity = Math.exp(-Math.abs(spread) * 35);

  const brightness = clamp(
    random(0.2, 0.8) * armDensity + core * 0.8,
    0,
    1
  );

  const colorIndex = Math.floor(
    clamp(
      2 + (1 - radius) * 4 + random(-1, 1),
      0,
      palette.length - 1
    )
  );

  setPixel(x, y, brightness, palette[colorIndex]);
}

// Dense galactic core
for (let i = 0; i < 11000; i++) {
  const angle = random(0, Math.PI * 2);
  const radius = Math.sqrt(Math.random()) * 0.15;

  const x = cx + Math.cos(angle) * radius * 76;
  const y = cy + Math.sin(angle) * radius * 76 * aspect;

  setPixel(
    x,
    y,
    random(0.55, 1),
    palette[Math.floor(random(3, 7))]
  );
}

// Dark dust lanes
for (let i = 0; i < 5000; i++) {
  const radius = random(0.12, 0.92);
  const arm = Math.floor(random(0, arms));

  const angle =
    arm * (Math.PI * 2 / arms) +
    radius * rotations +
    random(-0.13, 0.13);

  const x = cx + Math.cos(angle) * radius * 76;
  const y = cy + Math.sin(angle) * radius * 76 * aspect;

  const ix = Math.floor(x);
  const iy = Math.floor(y);

  if (
    ix >= 0 && ix < WIDTH &&
    iy >= 0 && iy < HEIGHT &&
    Math.random() > 0.7
  ) {
    grid[iy][ix] = null;
  }
}

// Generate raw ASCII
const ascii = grid
  .map(row =>
    row.map(pixel => pixel?.char || " ").join("")
  )
  .join("\n");

// Generate coloured SVG containing actual text characters
const svgCharacters = [];

for (let y = 0; y < HEIGHT; y++) {
  for (let x = 0; x < WIDTH; x++) {
    const pixel = grid[y][x];

    if (!pixel || pixel.char === " ") continue;

    const escaped = pixel.char
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");

    svgCharacters.push(
      `<text x="${x * 7}" y="${y * 11}" fill="${pixel.color}">${escaped}</text>`
    );
  }
}

const svg = `
<svg xmlns="http://www.w3.org/2000/svg"
     viewBox="0 0 ${WIDTH * 7} ${HEIGHT * 11}"
     width="100%"
     role="img"
     aria-labelledby="title description">

  <title id="title">Procedural ASCII Spiral Galaxy</title>
  <desc id="description">
    A spiral galaxy generated using mathematical geometry
    and individually coloured text characters.
  </desc>

  <rect width="100%" height="100%" fill="#050608"/>

  <g font-family="monospace"
     font-size="10"
     xml:space="preserve">
    ${svgCharacters.join("\n")}
  </g>
</svg>
`;

fs.mkdirSync(OUTPUT, { recursive: true });

fs.writeFileSync(
  path.join(OUTPUT, "cosmic-hero.txt"),
  ascii
);

fs.writeFileSync(
  path.join(OUTPUT, "cosmic-hero.svg"),
  svg.trim()
);

console.log("Galaxy generated successfully.");
console.log("Created:");
console.log(" - assets/cosmic-hero.txt");
console.log(" - assets/cosmic-hero.svg");
