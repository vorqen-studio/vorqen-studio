const fs = require("fs");
const path = require("path");
const sharp = require("sharp");
const { spawnSync } = require("child_process");
const {
  generateFrame,
  generateStarField,
  getStarCharacter,
  getStarColor,
  SEED,
  WIDTH: GALAXY_WIDTH,
  HEIGHT: GALAXY_HEIGHT,
} = require("./generate-galaxy.js");

const WIDTH = 900;
const HEIGHT = 614;
const FRAMES = 160;
const FPS = 20;

const ASSETS = path.join(__dirname, "assets");
const FRAME_DIR = path.join(ASSETS, ".cosmic-frames");
const OUTPUT = path.join(ASSETS, "cosmic-hero.gif");

function randomGenerator(seed) {
  return () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
}

const rng = randomGenerator(SEED + 1);

function runFFmpeg(args) {
  const result = spawnSync("ffmpeg", args, {
    stdio: "inherit",
    windowsHide: true,
  });

  if (result.error) throw result.error;

  if (result.status !== 0) {
    throw new Error("FFmpeg failed with exit code " + result.status);
  }
}

async function main() {
  if (!fs.existsSync(FRAME_DIR)) {
    fs.mkdirSync(FRAME_DIR, { recursive: true });
  }

  console.log("Generating procedural ASCII galaxy animation...");
  console.log(`Frames: ${FRAMES}, FPS: ${FPS}, Duration: ${FRAMES / FPS}s`);

  const starField = generateStarField(GALAXY_WIDTH, GALAXY_HEIGHT, 380, rng);

  const totalFrames = FRAMES;
  const loopProgress = (i) => i / totalFrames;

  for (let i = 0; i < totalFrames; i++) {
    const progress = loopProgress(i);

    const spiralRotation = Math.sin(progress * Math.PI * 2) * 0.12;
    const corePulse = 0.985 + 0.015 * Math.sin(progress * Math.PI * 2);
    const dustFlow = Math.sin(progress * Math.PI * 2) * 0.02;
    const ambientBreath = 0.995 + 0.005 * Math.sin(progress * Math.PI * 4);

    const galaxyParams = {
      armCount: 4,
      pitch: 0.30,
      referenceRadius: 0.13,
      armWidth: 0.105,
      dustOffset: 0.095 + dustFlow,
      dustWidth: 0.035,
      diskFlattening: 0.43,
      radiusScaleX: 0.46,
      radiusScaleY: 0.46,
      radialFalloff: 1.65,
      coreRadius: 0.012,
      coreBoost: 1.8 * corePulse,
      armBoost: 1.05,
      baseDensity: 0.18,
      hazeCenter: 0.43,
      hazeWidth: 0.16,
      hazeStrength: 0.20 * ambientBreath,
      dustReductionMax: 0.82,
      dustReductionFactor: 0.78,
      intensityThreshold: 0.055,
      noiseMin: 0.78,
      noiseMax: 0.42,
      maxArmContribution: 1.8,
    };

    const frame = generateFrame(
      {
        width: GALAXY_WIDTH,
        height: GALAXY_HEIGHT,
        starCount: 380,
        galaxyParams,
      },
      spiralRotation,
      starField
    );

    const twinkledElements = frame.stars
      .filter((star) => star.brightness > 0.38)
      .map((star) => {
        const twinkle =
          0.15 +
          0.85 *
            (0.5 +
              0.5 *
                Math.sin(
                  progress * Math.PI * 2 * star.twinkleSpeed + star.twinklePhase
                ));

        const char = getStarCharacter(star.brightness);
        const color = getStarColor(rng);

        const x = star.x * 8;
        const y = star.y * 12;

        return `<text x="${x}" y="${y}" fill="${color}" opacity="${twinkle.toFixed(3)}">${char}</text>`;
      })
      .join("");

    let svg = frame.svg.replace("</g>", `${twinkledElements}</g>`);

    const filename = path.join(
      FRAME_DIR,
      `frame-${String(i).padStart(4, "0")}.png`
    );

    await sharp(Buffer.from(svg))
      .resize(WIDTH, HEIGHT, {
        fit: "fill",
        kernel: sharp.kernel.lanczos3,
      })
      .png({ compressionLevel: 6 })
      .toFile(filename);

    if ((i + 1) % 20 === 0 || i === totalFrames - 1) {
      console.log(`Rendered ${i + 1}/${totalFrames} frames`);
    }
  }

  console.log("Generating GIF colour palette...");

  const palette = path.join(FRAME_DIR, "palette.png");

  runFFmpeg([
    "-y",
    "-framerate", String(FPS),
    "-i", path.join(FRAME_DIR, "frame-%04d.png"),
    "-vf", "palettegen=max_colors=256:stats_mode=diff",
    palette,
  ]);

  console.log("Assembling animated galaxy...");

  runFFmpeg([
    "-y",
    "-framerate", String(FPS),
    "-i", path.join(FRAME_DIR, "frame-%04d.png"),
    "-i", palette,
    "-lavfi", "paletteuse=dither=bayer:bayer_scale=2:diff_mode=rectangle",
    "-loop", "0",
    OUTPUT,
  ]);

  fs.rmSync(FRAME_DIR, { recursive: true, force: true });

  const size = (fs.statSync(OUTPUT).size / 1024).toFixed(0);

  console.log("\nAnimated ASCII Galaxy generated successfully.");
  console.log(`Output: ${OUTPUT}`);
  console.log(`Duration: ${FRAMES / FPS} seconds`);
  console.log(`Frame rate: ${FPS} FPS`);
  console.log(`Frames: ${FRAMES}`);
  console.log(`GIF size: ${size} KB`);
}

main().catch((error) => {
  console.error("\nAnimation generation failed:", error);
  process.exitCode = 1;
});