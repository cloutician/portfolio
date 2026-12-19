import { createWormLensWebGLRenderer } from "./worm-lens-webgl.js";
import { lensDragGain, resistLensDrag, unresistLensDrag, advanceLensReturn } from "./worm-lens-drag.js";
import { PreviewAssetQueue, yieldPreviewWork, enqueuePreviewPreparation, createPreviewThumbnail } from "./preview-assets.js";
import { InteractionHaptics } from "./interaction-haptics.js";
import { heroes, scheduledHeroIndex, heroFrame, heroPixelRatio } from "./hero-rotation.js";

const previewAssets = new PreviewAssetQueue();
const switchCompletion = 90;

const projects = [
  {
    slug: "worm-profiler",
    title: "WormProfiler",
    repositoryUrl: "https://github.com/cloutician/WormProfiler",
    type: "ilastik",
    year: "2026",
    demo: "",
    scene: 0,
    interactive: "worm",
    desc: "Measures how donor tissue changes over time in chimeric flatworms.",
    tags: ["Bioimaging", "Segmentation", "Microscopy"],
    evidence: {
      eyebrow: "01 / Chimeric planarian analysis / ilastik",
      title: "Tracking donor tissue in living planarians.",
      summary: "After a transplant between two strains of Schmidtea polychroa, differences in pigmentation help distinguish donor tissue from its host. WormProfiler crops each image, classifies pixels with ilastik and measures the graft’s size, shape and position over time. I checked the predicted masks against hand-drawn outlines.",
      metrics: [
        ["266", "Source images"],
        ["26 MP", "Per image"],
        [
          "4",
          "Segmentation classes",
          "Four active classes. Pharynx was originally the fifth, but it was difficult to annotate consistently and was removed from the current model. It may return in a future iteration.",
        ],
        ["20", "Evaluation images"],
      ],
      pipeline: [
        ["Crop", "Worm ROI from 6240 × 4160 captures"],
        ["Classify", "Donor / host / eyes / background"],
        ["Validate", "Dice / IoU / precision / recall"],
        ["Measure", "Area / centroid / morphology / time"],
      ],
      status: [
        ["Research question", "How donor stem-cell populations expand, regress, or move along the anterior-posterior axis after cross-strain transplantation."],
        ["Project output", "Two trained ilastik models, donor ground-truth masks, probability and uncertainty analysis, threshold sweeps, morphometrics, and a reproducible evaluation notebook."],
      ],
    },
  },
  {
    slug: "touchline",
    title: "Touchline",
    previewTitle: "Touchline (Demo)",
    type: "Vision system",
    year: "2026",
    demo: "",
    scene: 1,
    interactive: "touchline",
    desc: "Tracks players in broadcast footage and maps their positions onto a football pitch.",
    tags: ["Computer vision", "Tracking", "Homography"],
    evidence: {
      eyebrow: "02 / Football vision / Active development",
      title: "Where is each player on the pitch?",
      summary: "A broadcast camera pans and zooms while the players move. Touchline tracks each player and calibrates the camera to map their position onto a 105 × 68 metre pitch. Scrub through the 30-second SoccerNet clip to see the annotations matched to each frame.",
      metrics: [
        ["750", "Labelled frames"],
        ["25", "Track IDs"],
        ["12,678", "Labelled observations"],
        ["150", "Interactive frames"],
      ],
      pipeline: [
        ["Detect", "YOLO11m"],
        ["Track", "OC-SORT"],
        ["Calibrate", "SoccerNet NBJW"],
        ["Project", "105 × 68 m"],
      ],
      status: [
        ["Current", "Automatic pitch calibration, persistent player tracks, camera parameters, and pitch coordinates."],
        ["Next", "Football-specific ball tracking, event inference, and 3D reconstruction."],
      ],
    },
  },
  {
    slug: "switch",
    title: "Switch (Remake)",
    previewTitle: "Switch (Remake)",
    type: "Game remake",
    year: "2026",
    demo: "",
    scene: 2,
    interactive: "model",
    model: "rocket-player",
    models: ["rocket-player", "rocket-enemy"],
    desc: "Recreating Atomicom’s arcade runner for web and Android.",
    tags: ["Web + Android", "Three.js", "Game remake"],
    evidence: {
      eyebrow: "03 / Switch / Reverse engineering + remake",
      title: "Rebuilding Switch from recovered assets.",
      summary: [
        "Using ",
        { label: "REA", href: "https://github.com/morluto/rea" },
        " and the ",
        { label: "NSA’s Ghidra", href: "https://github.com/NationalSecurityAgency/ghidra/tree/master" },
        ", I recovered 373 assets from the original Android build and traced its native gameplay and camera logic. That work now informs my Switch remake for web and Android.",
      ],
      metrics: [],
      media: {
        src: "/assets/switch/original-game.webp",
        alt: "The original Switch game: a white and red ship racing along orange and yellow lanes, with blue barriers against a starfield.",
        caption: "Original Switch / Atomicom. Reference screenshot, not footage of my remake.",
      },
      pipelineLabel: "Switch project overview",
      pipeline: [
        ["Recover", "373 original assets"],
        ["Trace", "Native gameplay + camera logic"],
        [`~${switchCompletion}%`, "Full-game completion (estimate)"],
        ["Web + Android", "Target platforms"],
      ],
      status: [
        ["Breakthrough", "Recovered models, textures, shaders and audio now guide the remake, alongside native-code findings for track generation, movement and spawning. Unverified details remain documented."],
        ["Current build", `The full game is roughly ${switchCompletion}% complete for web and Android. A shared weekly leaderboard is planned across platforms; the current focus is finishing and testing the remake.`],
      ],
    },
  },
  {
    slug: "placeholder-04",
    title: "More projects soon",
    previewTitle: "More projects soon",
    type: "Upload queue",
    year: "Soon",
    demo: "",
    scene: 3,
    interactive: "model",
    queued: true,
    model: "cat",
    desc: "A new case study is being prepared. The cat is holding this slot for now.",
    tags: ["In progress"],
  },
];

const switchRocketSettings = {
  swapGroup: "switch-rockets",
  animation: "Thruster_Cycle",
  fitAnimation: true,
  defaultZoom: 3,
  expandViewport: true,
  autoRotateSpeed: 0.5,
  fieldOfView: 32,
  cameraDirection: [1.5, 1.55, -1.4],
  presentationPitch: -7,
  lighting: "switch-rockets",
  exposure: 1.18,
  reducedTime: 0,
  heading: "Switch.",
  status: "Independent remake",
  description: `My recreation of Atomicom’s arcade runner for web and Android. The full game is roughly ${switchCompletion}% complete.`,
};

const modelConfigs = {
  "rocket-player": {
    ...switchRocketSettings,
    key: "rocket-player",
    variantLabel: "Player",
    url: "/assets/switch/switch-player-rocket-2026-11-11-3f4d8bf9.glb",
    orbitAnchor: "Recovered_shell_and_refined_propulsion_assembly",
    effects: { type: "player-panels", strength: 0.085, redScale: 0.8, panelMeshes: ["Recovered_red_markings"] },
    label: "Interactive 3D Switch player rocket with an ignition, thrust, shutdown and engine-off cycle. Drag to orbit. Magnification is fixed.",
    loading: "Loading player rocket…",
    error: "The player rocket could not be loaded.",
    resetLabel: "Reset player rocket camera angle",
  },
  "rocket-enemy": {
    ...switchRocketSettings,
    key: "rocket-enemy",
    variantLabel: "Enemy",
    url: "/assets/switch/switch-enemy-rocket-2026-11-11-1c6204a4.glb",
    orbitAnchor: "ENEMY_AIRCRAFT_BODY_SHADER",
    effects: { type: "enemy-trim", strength: 0.055, radius: 0, threshold: 0.9 },
    label: "Interactive 3D Switch enemy rocket with an ignition, thrust, shutdown and engine-off cycle. Drag to orbit. Magnification is fixed.",
    loading: "Loading enemy rocket…",
    error: "The enemy rocket could not be loaded.",
    resetLabel: "Reset enemy rocket camera angle",
  },
  cat: {
    key: "cat",
    url: "/assets/placeholders/oiia-cat.glb",
    defaultZoom: 1.1,
    cameraOrbit: {
      direction: [0.72, 0.4, 1.95],
      radiusScale: 0.68,
      azimuthDegrees: -42,
      polarDegrees: 7,
    },
    entryHold: 1000,
    label: "Interactive 3D model of the OIIAIOOO spinning cat. Drag to orbit. Magnification is fixed.",
    loading: "Loading 3D cat…",
    error: "3D cat could not be loaded.",
    heading: "More projects soon.",
    status: "Upload queue",
    description: "Another project is on the way. Rotate the cat while you wait.",
    resetLabel: "Reset 3D model camera angle",
  },
};

const header = document.querySelector("[data-header]");
const projectIndex = document.querySelector("#project-index");
const stageNumber = document.querySelector("#stage-number");
const stageTitle = document.querySelector("#stage-title");
const stageType = document.querySelector("#stage-type");
const stageCaption = document.querySelector(".stage-caption");
const stageVideo = document.querySelector("#project-video");
const projectEvidence = document.querySelector("#project-evidence");
const aboutSection = document.querySelector("#about");
const evidenceMetrics = document.querySelector("#evidence-metrics");
let evidenceSizingKey = "";
let wormStage = document.querySelector("#worm-stage");
let wormMedia = document.querySelector("#worm-media");
let wormRevealViewport = wormStage.querySelector(".worm-reveal-viewport");
let wormZoomTrigger = document.querySelector("#worm-zoom-trigger");
const wormCompare = document.querySelector("#worm-compare");
const wormComparisonRange = document.querySelector("#worm-comparison-range");
const wormComparisonControl = document.querySelector(".comparison-control");
const wormComparisonLens = document.querySelector("#worm-comparison-lens");
const wormComparisonLensWebGL = document.querySelector("#worm-comparison-lens-webgl");
const wormReset = document.querySelector("#worm-reset");
let wormSource = document.querySelector(".worm-source");
let wormSegmentation = document.querySelector(".worm-segmentation");
let wormLoading = document.querySelector(".worm-loading");
const wormPrevious = document.querySelector("#worm-previous");
const wormNext = document.querySelector("#worm-next");
const wormSequenceCount = document.querySelector("#worm-sequence-count");
const wormSequenceNav = document.querySelector(".worm-sequence-nav");
let roiDimensions = document.querySelector("#roi-dimensions");
let wormKey = document.querySelector(".worm-key");
const hero = document.querySelector(".hero");
let heroCanvas = document.querySelector("#hero-canvas");
const heroField = hero.querySelector(".hero-field");
const heroCopy = hero.querySelector(".hero-copy");
const projectStage = document.querySelector(".project-stage");
const projectCanvas = document.querySelector("#project-canvas");
const projectModelStage = document.querySelector("#project-model-stage");
const modelSlotNumber = document.querySelector(".model-slot-number");
const modelCanvas = document.querySelector("#project-model-canvas");
const modelLoading = document.querySelector("#model-loading");
const modelReset = document.querySelector("#model-camera-reset");
const modelDescription = document.querySelector("#model-description");
const modelHeading = document.querySelector("#model-heading");
const modelStatus = document.querySelector("#model-status-label");
const modelSwitch = document.querySelector("#model-switch");
const selectedModelVariants = new Map();
const touchlineStage = document.querySelector("#touchline-stage-lite");
const touchlineViewport = document.querySelector(".tl-lite-viewport");
const touchlineMedia = document.querySelector(".tl-lite-media");
const touchlineFrameLayers = [...document.querySelectorAll("[data-touchline-frame-layer]")];
const touchlineFrameLabel = document.querySelector("#touchline-frame-label");
const touchlineClock = document.querySelector("#touchline-clock");
const touchlineTimeline = document.querySelector(".tl-lite-timeline");
const touchlineSequence = document.querySelector("#touchline-sequence");
const touchlineFilmstrip = document.querySelector("#touchline-filmstrip");
const touchlineSampleLabel = document.querySelector("#touchline-sample-label");
const touchlinePlayhead = document.querySelector("#touchline-playhead");
const touchlinePlay = document.querySelector("#touchline-play");
const touchlinePrevious = document.querySelector("#touchline-previous");
const touchlineNext = document.querySelector("#touchline-next");
const replayStage = document.querySelector("#replay-stage");
const replayCanvas = document.querySelector("#replay-canvas");
const replayModeButtons = [...document.querySelectorAll("[data-replay-mode]")];
const replayRange = document.querySelector("#replay-range");
const replayTime = document.querySelector("#replay-time");
const replayEvent = document.querySelector("#replay-event");
const replayFrame = document.querySelector("#replay-frame");
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const interactionHaptics = new InteractionHaptics({ enabled: !reducedMotion });
const wormLensFilters = [...document.querySelectorAll("[data-worm-lens-filter]")]
  .map((filter) => ({
    mode: filter.dataset.wormLensFilter,
    magnificationNode: filter.querySelector("[data-worm-lens-magnification]"),
    refractionNode: filter.querySelector("[data-worm-lens-refraction]"),
    magnification: {
      value: Number(filter.querySelector("[data-worm-lens-magnification]")?.getAttribute("scale")) || 0,
      velocity: 0,
      target: 0,
    },
    refraction: {
      value: Number(filter.querySelector("[data-worm-lens-refraction]")?.getAttribute("scale")) || 0,
      velocity: 0,
      target: 0,
    },
  }));
const wormLensOpticalTargets = {
  desktop: {
    rest: { magnification: 7.68, refraction: 31.44 },
    active: { magnification: 16.5888, refraction: 42.4524 },
    pressed: { magnification: 16.128, refraction: 41.264 },
  },
  handset: {
    rest: { magnification: 3.84, refraction: 15.72 },
    active: { magnification: 8.2944, refraction: 21.2262 },
    pressed: { magnification: 8.064, refraction: 20.632 },
  },
};
// Use display-sized overview rasters on every device. The original 26 MP
// captures remain offline source material, while a dedicated high-quality
// crop supplies the pixel-level detail once the worm is zoomed.
const wormLargeOverview = window.matchMedia("(min-width: 600px)").matches;
const suspendWormLensDuringScroll = document.documentElement.classList.contains("is-handset")
  || window.matchMedia("(hover: none) and (pointer: coarse)").matches;

let activeProject = -1;
let heroPointer = { x: 0.74, y: 0.38 };
let heroPointerSmooth = { x: 0.74, y: 0.38 };
let lastHeroFrame = 0;
let heroPointerInside = false;
let heroPointerPresence = 0;
let heroPrecisionPointer = false;
let heroIsVisible = true;
let heroFieldInView = true;
let projectIsVisible = true;
let ambientAnimationFrame = 0;
let viewportUpdateFrame = 0;
let viewportUpdateFlags = 0;
let activeNavLinks = [];
let activeNavSections = [];
let wormLensLayoutVersion = 0;
let wormLensGeometryDynamicUntil = 0;
const wormLensStageGeometry = new WeakMap();
let stagePointer = { x: 0.5, y: 0.5 };
let wormReadyTimer = 0;
let wormRasterTimer = 0;
let wormResetTimer = 0;
let wormFadeTimer = 0;
let wormAnimationFrame = 0;
let wormLensOpticsAnimationFrame = 0;
let wormLensOpticsPreviousTime = 0;
let wormLensRenderAnimationFrame = 0;
let wormLensRenderUntil = 0;
let wormLensScrollTimer = 0;
let wormLensScrollSuspended = false;
let wormLensWebGLRenderer = null;
let wormLensWebGLAttempted = false;
let wormLensWebGLPreparePromise = null;
let wormLensTexturePrewarm = { index: -1, promise: null };
let wormLensSize = { rest: 48, extent: 52 };
let wormComparisonGeometry = { cropLeft: 0, cropWidth: 1, stageWidth: 0 };
let wormComparisonLineX = 0;
const wormLensVerticalMotion = { offset: 0, velocity: 0, frame: 0, time: 0, height: 0, drag: null };
let wormSliderMotion = {
  value: 0,
  time: 0,
  velocity: 0,
  startValue: 0,
  startTime: 0,
};
let activeWormImage = 0;
let isWormSwitching = false;
let wormSliderPointerId = null;
let replayMode = "camera";
let replayProgress = 0.525;
let touchlinePreview = null;
let touchlineRequestedFrameIndex = 79;
let touchlineSeekDirection = 1;
let touchlineActiveLayerIndex = 0;
let touchlineRenderRequest = 0;
let touchlinePlaybackFrame = 0;
let touchlinePlaybackPending = false;
let touchlinePlaybackStartedAt = 0;
let touchlinePlaybackStartedOnFrame = 1;
let touchlinePlaybackRunning = false;
let touchlinePlaybackElapsed = 0;
let touchlineScrubPointerId = null;
let touchlineScrubFrame = 0;
let touchlineScrubClientX = 0;
let touchlineDataPromise = null;
let touchlineDemoPromise = null;
let modelViewerPromise = null;
let modelViewer = null;
let modelSelection = 0;
let previewWarmStarted = false;
let previewApproached = false;
let touchlineWarmPromise = null;
let touchlineBulkPromise = null;
const modelWarmJobs = new Map();
const touchlineFrameImageCache = new Map();
const touchlineThumbnailCache = new Map();
const wormAssetCache = new Map();
const wormSourceCache = new Map();
const wormZoomSourceCache = new Map();
const wormFrameCache = new Map();
const wormDecodedFrames = new Set();
const wormZoomOpacityCache = new WeakMap();
let wormInteractionWarm = Promise.resolve();
let wormReadyPromise = null;
let wormPreparedZoom = { index: -1, promise: null };

// Downsampled metric coordinates from Touchline's verified 50-frame SNGS-021
// calibration run. Values are metres from pitch centre; no team labels are inferred.
const touchlineTracks = [
  { id: 1, points: [[0.49, 19.18], [0.49, 19.31], [0.48, 19.41], [0.49, 19.48], [0.47, 19.43], [0.46, 19.39], [0.45, 19.50]] },
  { id: 2, points: [[-9.90, 18.98], [-9.84, 19.12], [-9.82, 18.97], [-9.76, 19.15], [-9.79, 19.14], [-9.74, 19.22], [-10.01, 19.38]] },
  { id: 3, points: [[0.11, 25.83], [0.12, 25.95], [0.11, 26.19], [0.14, 26.31], [0.16, 26.24], [0.17, 26.17], [0.19, 26.42]] },
  { id: 4, points: [[-3.06, 9.19], [-2.96, 9.22], [-2.91, 9.18], [-2.78, 9.15], [-2.81, 9.16], [-2.86, 9.20], [-2.98, 9.22]] },
  { id: 5, points: [[-8.38, -2.22], [-8.39, -2.19], [-8.37, -2.33], [-8.33, -2.20], [-8.32, -2.20], [-8.29, -2.24], [-8.31, -2.28]] },
  { id: 6, points: [[9.83, -4.48], [9.79, -4.42], [9.82, -4.56], [9.78, -4.74], [9.79, -4.62], [9.81, -4.76], [9.76, -4.74]] },
  { id: 7, points: [[9.85, 2.17], [9.55, 2.55], [9.38, 2.80], [9.17, 2.69], [9.05, 2.74], [8.89, 3.05], [8.92, 2.85]] },
  { id: 8, points: [[-11.46, 5.43], [-11.29, 5.59], [-11.12, 5.75], [-10.99, 5.90], [-10.83, 5.89], [-10.64, 5.89], [-10.46, 5.97]] },
];

const wormImages = [
  { id: "3746", overviewSource: "/assets/demos/worm-profiler-stage.webp", overviewSourceLarge: "/assets/demos/worm-profiler-stage-3200.webp", zoomSource: "/assets/demos/worm-3746-zoom.webp", segmentation: "/assets/demos/worm-profiler-segmentation-tiff.webp", crop: [3396, 1341, 837, 942], zoomCrop: [2747, 1012, 2135, 1601] },
  { id: "9539", overviewSource: "/assets/demos/worm-9539-stage.webp", overviewSourceLarge: "/assets/demos/worm-9539-stage-3200.webp", zoomSource: "/assets/demos/worm-9539-zoom.webp", segmentation: "/assets/demos/worm-9539-segmentation.webp", crop: [1726, 1112, 1044, 1122], zoomCrop: [977, 720, 2543, 1907] },
  { id: "0175", overviewSource: "/assets/demos/worm-0175-stage.webp", overviewSourceLarge: "/assets/demos/worm-0175-stage-3200.webp", zoomSource: "/assets/demos/worm-0175-zoom.webp", segmentation: "/assets/demos/worm-0175-segmentation.webp", crop: [1227, 918, 1153, 1040], zoomCrop: [625, 554, 2357, 1768] },
  { id: "0191", overviewSource: "/assets/demos/worm-0191-stage.webp", overviewSourceLarge: "/assets/demos/worm-0191-stage-3200.webp", zoomSource: "/assets/demos/worm-0191-zoom.webp", segmentation: "/assets/demos/worm-0191-segmentation.webp", crop: [3457, 2068, 978, 1092], zoomCrop: [2709, 1686, 2475, 1856] },
  { id: "2852", overviewSource: "/assets/demos/worm-2852-stage.webp", overviewSourceLarge: "/assets/demos/worm-2852-stage-3200.webp", zoomSource: "/assets/demos/worm-2852-zoom.webp", segmentation: "/assets/demos/worm-2852-segmentation.webp", crop: [3126, 1618, 1302, 1201], zoomCrop: [2416, 1198, 2723, 2042] },
  { id: "1201", overviewSource: "/assets/demos/worm-1201-stage.webp", overviewSourceLarge: "/assets/demos/worm-1201-stage-3200.webp", zoomSource: "/assets/demos/worm-1201-zoom.webp", segmentation: "/assets/demos/worm-1201-segmentation.webp", crop: [3835, 935, 447, 1153], zoomCrop: [2752, 532, 2613, 1960] },
].map((image) => ({
  ...image,
  dimensions: [image.crop[2], image.crop[3]],
  crop: {
    x: image.crop[0] / 6240,
    y: image.crop[1] / 4160,
    width: image.crop[2] / 6240,
    height: image.crop[3] / 4160,
  },
  zoomCrop: {
    x: image.zoomCrop[0] / 6240,
    y: image.zoomCrop[1] / 4160,
    width: image.zoomCrop[2] / 6240,
    height: image.zoomCrop[3] / 4160,
  },
}));

const wormCueAssets = [
  "/assets/demos/region-of-interest.svg",
  "/assets/demos/key-donor.svg",
  "/assets/demos/key-background.svg",
  "/assets/demos/key-host.svg",
  "/assets/demos/key-eyes.svg",
  "/assets/demos/worm-slider-lens-magnify.png?v=20260930-01",
  "/assets/demos/worm-slider-lens-bezel.png?v=20260930-01",
  "/assets/demos/worm-slider-lens-specular.png?v=20260930-01",
];

const STREAMLINE_CACHE_PREFIX = "george-portfolio-streamline-";
let streamlineRegistrationPromise = null;

function settleWithin(promise, timeout) {
  return Promise.race([
    Promise.resolve(promise),
    new Promise((resolve) => window.setTimeout(resolve, timeout)),
  ]);
}

function registerStreamlineWorker() {
  return streamlineRegistrationPromise ||= setupStreamlineWorker().catch(error => {
    streamlineRegistrationPromise = null;
    throw error;
  });
}

async function setupStreamlineWorker() {
  if (!("serviceWorker" in navigator)) return;

  const isLocalDevelopment = import.meta.env.DEV;

  if (isLocalDevelopment) {
    const registrations = await navigator.serviceWorker.getRegistrations();
    await Promise.all(registrations
      .filter((registration) => new URL(registration.scope).origin === location.origin)
      .map((registration) => registration.unregister()));

    if ("caches" in window) {
      const keys = await caches.keys();
      await Promise.all(keys
        .filter((key) => key.startsWith(STREAMLINE_CACHE_PREFIX))
        .map((key) => caches.delete(key)));
    }
    return;
  }

  const registration = await navigator.serviceWorker.register(
    "/streamline-sw.js",
    { scope: "/", updateViaCache: "none" },
  );
  await settleWithin(navigator.serviceWorker.ready, 4000);
  if (navigator.serviceWorker.controller || !registration.active) return;

  await settleWithin(new Promise((resolve) => {
    navigator.serviceWorker.addEventListener("controllerchange", resolve, { once: true });
  }), 2500);
}

function loadDecodedWormAsset(url) {
  const cached = wormAssetCache.get(url);
  if (cached) return cached;

  const pendingImage = new Promise((resolve, reject) => {
    const image = new Image();
    image.decoding = "async";
    image.fetchPriority = "high";
    image.onload = async () => {
      try {
        await image.decode();
      } catch {
        // A completed image can still be retained when explicit decoding is unavailable.
      }
      resolve(image);
    };
    image.onerror = () => reject(new Error(`Could not load WormProfiler asset ${url}.`));
    image.src = url;
  });

  wormAssetCache.set(url, pendingImage);
  pendingImage.catch(() => wormAssetCache.delete(url));
  return pendingImage;
}

function wormSourceUrl(index) {
  const image = wormImages[index];
  return wormLargeOverview ? image.overviewSourceLarge : image.overviewSource;
}

function wormZoomSourceUrl(index) {
  return wormImages[index].zoomSource;
}

function cacheWormSource(index) {
  const cached = wormSourceCache.get(index);
  if (cached) return cached;

  const url = wormSourceUrl(index);
  const pendingSource = fetch(url, { cache: "force-cache" })
    .then(async (response) => {
      if (!response.ok) throw new Error(`Could not cache WormProfiler source ${url}.`);
      await response.blob();
      return url;
    });

  wormSourceCache.set(index, pendingSource);
  pendingSource.catch(() => wormSourceCache.delete(index));
  return pendingSource;
}

function cacheWormZoomSource(index) {
  const cached = wormZoomSourceCache.get(index);
  if (cached) return cached;

  const url = wormZoomSourceUrl(index);
  const pendingSource = fetch(url, { cache: "force-cache" })
    .then(async (response) => {
      if (!response.ok) throw new Error(`Could not cache WormProfiler zoom source ${url}.`);
      await response.blob();
      return url;
    });

  wormZoomSourceCache.set(index, pendingSource);
  pendingSource.catch(() => wormZoomSourceCache.delete(index));
  return pendingSource;
}

async function loadWormZoomImage(index) {
  const image = wormImages[index];
  const sourceUrl = await cacheWormZoomSource(index);
  const source = new Image();
  source.className = "worm-zoom-source";
  source.alt = "";
  source.decoding = "sync";
  source.fetchPriority = "high";
  source.loading = "eager";
  source.setAttribute("aria-hidden", "true");

  await new Promise((resolve, reject) => {
    source.onload = async () => {
      try {
        await source.decode();
      } catch {
        // A completed crop is still safe to display when explicit decoding is unavailable.
      }
      resolve();
    };
    source.onerror = reject;
    source.src = sourceUrl;
  });

  source.dataset.wormId = image.id;
  return source;
}

function prepareWormZoomImage(index) {
  if (wormPreparedZoom.index === index && wormPreparedZoom.promise) {
    return wormPreparedZoom.promise;
  }

  const promise = loadWormZoomImage(index);
  wormPreparedZoom = { index, promise };
  promise.catch(() => {
    if (wormPreparedZoom.promise === promise) {
      wormPreparedZoom = { index: -1, promise: null };
    }
  });
  return promise;
}

function loadWormImage(index) {
  const cached = wormFrameCache.get(index);
  if (cached) return cached;

  const image = wormImages[index];
  const pendingFrame = Promise.all([
    cacheWormSource(index),
    loadDecodedWormAsset(image.segmentation),
  ]).then(async ([sourceUrl, segmentation]) => {
    const source = new Image();
    source.decoding = "sync";
    source.fetchPriority = "high";
    source.loading = "eager";
    await new Promise((resolve, reject) => {
      source.onload = async () => {
        try {
          await source.decode();
        } catch {
          // The load event still guarantees a complete source when decode is unavailable.
        }
        resolve();
      };
      source.onerror = reject;
      source.src = sourceUrl;
    });
    source.className = "worm-source";
    source.alt = `Camera image ${image.id} containing a planarian worm`;
    segmentation.className = "worm-segmentation";
    segmentation.alt = "";
    wormDecodedFrames.add(index);
    wormLoading.textContent = `Preparing camera-image set · ${wormDecodedFrames.size} / ${wormImages.length}`;
    return { source, segmentation };
  });

  wormFrameCache.set(index, pendingFrame);
  pendingFrame.catch(() => wormFrameCache.delete(index));
  return pendingFrame;
}

function prewarmWormNeighbors(index) {
  const keep = new Set([
    index,
    (index - 1 + wormImages.length) % wormImages.length,
    (index + 1) % wormImages.length,
  ]);

  // Keep lightweight overviews ready in both navigation directions. The
  // current lossless zoom crop is decoded separately; neighbouring crops are
  // fetched only after the user enters the zoomed view.
  const pendingSources = Promise.allSettled([...keep].map(cacheWormSource));
  wormFrameCache.forEach((_, cachedIndex) => {
    if (cachedIndex !== index) wormFrameCache.delete(cachedIndex);
  });
  return pendingSources;
}

function prewarmWormZoomNeighbors(index) {
  return Promise.allSettled([
    cacheWormZoomSource((index - 1 + wormImages.length) % wormImages.length),
    cacheWormZoomSource((index + 1) % wormImages.length),
  ]);
}

function prepareWormTransitionLayers(...layers) {
  const imageDecodes = layers.flatMap((layer) =>
    [...layer.querySelectorAll("img")].map((image) => {
      if (typeof image.decode !== "function") return Promise.resolve();
      return image.decode().catch(() => {});
    }),
  );

  return Promise.all(imageDecodes).then(
    () => new Promise((resolve) => {
      layers.forEach((layer) => layer.getBoundingClientRect());
      requestAnimationFrame(() => {
        layers.forEach((layer) => getComputedStyle(layer).transform);
        requestAnimationFrame(resolve);
      });
    }),
  );
}

const wormRoiMotions = new WeakMap();
const portraitRoi = window.matchMedia(
  "(any-pointer: coarse) and (orientation: portrait) and (min-width: 681px) and (max-width: 1100px)",
);
const roiTiming = {
  duration: 750,
  direction: "alternate",
  easing: "cubic-bezier(0.16, 0.04, 0.84, 0.96)",
  iterations: Infinity,
};

const roiTransforms = [
  { transform: "translate(0, 0)", opacity: 0.72 },
  { transform: "translate(var(--lock-x, 0px), var(--lock-y, 0px))", opacity: 1 },
];
// Animate a style input in portrait so WebKit keeps updating the corners
// after the swipe layer disappears. Transforms still give sub-pixel motion.
const roiPulse = [{ "--roi-pulse": "0" }, { "--roi-pulse": "1" }];
let roiFrames = roiTransforms;

function updateRoiLayout() {
  const directPaint = !reducedMotion && portraitRoi.matches && !!window.CSS?.registerProperty;
  projectStage.classList.toggle("roi-direct-paint", directPaint);
  roiFrames = directPaint ? roiPulse : roiTransforms;
  // Keep both the outgoing and incoming corners on the same timeline.
  for (const corner of projectStage.querySelectorAll(".roi-target > i")) {
    wormRoiMotions.get(corner)?.effect.setKeyframes(roiFrames);
  }
}

updateRoiLayout();
portraitRoi.addEventListener("change", updateRoiLayout);

function syncWormRoiMotion() {
  if (reducedMotion) return;
  const visible = projectIsVisible && !document.hidden && !wormStage.hidden;
  for (const corner of projectStage.querySelectorAll(".roi-target > i")) {
    let motion = wormRoiMotions.get(corner);
    if (!visible) {
      if (motion?.playState === "running") motion.pause();
      continue;
    }
    if (!corner.animate || motion?.playState === "running") continue;
    if (!motion || motion.playState === "idle") {
      motion = corner.animate(roiFrames, roiTiming);
      motion.id = "worm-roi-motion";
      wormRoiMotions.set(corner, motion);
    }
    // A common document time keeps both stages in phase, even when the
    // incoming stage is first painted a frame later or the tab was hidden.
    motion.startTime = 0;
  }
}

function waitForWormTrack(track) {
  if (reducedMotion) return Promise.resolve();

  return new Promise((resolve) => {
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      track.removeEventListener("animationend", handleAnimationEnd);
      window.clearTimeout(fallback);
      resolve();
    };
    const handleAnimationEnd = (event) => {
      if (event.target.classList?.contains("is-swipe-incoming")) finish();
    };
    const fallback = window.setTimeout(finish, 840);

    track.addEventListener("animationend", handleAnimationEnd);
  });
}

function applyWormFrameToStage(stage, index, assets) {
  wormLensStageGeometry.delete(stage);
  const image = wormImages[index];
  const { crop, zoomCrop } = image;
  const media = stage.querySelector(".worm-media");
  const currentSegmentation = stage.querySelector(".worm-segmentation");

  media.replaceChildren(assets.source);
  if (assets.zoomSource) media.append(assets.zoomSource);
  stage.classList.toggle("is-zoom-raster-ready", Boolean(assets.zoomSource));
  if (assets.zoomSource) wormZoomOpacityCache.set(stage, 1);
  else wormZoomOpacityCache.delete(stage);
  currentSegmentation.replaceWith(assets.segmentation);
  stage.dataset.wormId = image.id;
  stage.style.setProperty("--crop-left", `${crop.x * 100}%`);
  stage.style.setProperty("--crop-top", `${crop.y * 100}%`);
  stage.style.setProperty("--crop-width", `${crop.width * 100}%`);
  stage.style.setProperty("--crop-height", `${crop.height * 100}%`);
  stage.style.setProperty("--roi-left", `${(-0.0625 + 1.125 * crop.x) * 100}%`);
  stage.style.setProperty("--roi-top", `${crop.y * 100}%`);
  stage.style.setProperty("--roi-width", `${1.125 * crop.width * 100}%`);
  stage.style.setProperty("--roi-height", `${crop.height * 100}%`);
  stage.style.setProperty("--zoom-source-left", `${zoomCrop.x * 100}%`);
  stage.style.setProperty("--zoom-source-top", `${zoomCrop.y * 100}%`);
  stage.style.setProperty("--zoom-source-width", `${zoomCrop.width * 100}%`);
  stage.style.setProperty("--zoom-source-height", `${zoomCrop.height * 100}%`);
  stage.querySelector(".roi-dimensions").textContent = `${image.dimensions[0]} × ${image.dimensions[1]} px`;
}

function commitWormZoomSource(source, stage, media, index) {
  if (!source
    || wormStage !== stage
    || wormMedia !== media
    || activeWormImage !== index
    || stage.dataset.wormId !== wormImages[index].id
    || !stage.classList.contains("is-zoomed")) return;

  const existing = media.querySelector(".worm-zoom-source");
  if (existing !== source) {
    if (existing) existing.replaceWith(source);
    else media.append(source);
  }
  wormZoomOpacityCache.delete(stage);
  stage.classList.add("is-zoom-raster-ready");
  invalidateWormLensGeometry(600);
  void prepareWormLensStagesForWebGL([stage], { allowHidden: true });
  requestWormLensRender(180);
}

function prepareIncomingWormStage(stage, index) {
  if (!stage.classList.contains("is-zoomed")) return;

  const crop = wormImages[index].crop;
  const stageWidth = stage.clientWidth;
  const stageHeight = stage.clientHeight;
  const usableHeight = Math.max(1, stageHeight - stageCaption.getBoundingClientRect().height);
  const planeWidth = stageWidth * 1.125;
  const planeHeight = stageHeight;
  const planeLeft = stageWidth * -0.0625;
  const targetHeight = usableHeight * 0.88;
  const scale = targetHeight / (planeHeight * crop.height);
  const cropCentreX = planeWidth * (crop.x + crop.width / 2);
  const cropCentreY = planeHeight * (crop.y + crop.height / 2);
  const targetCentreX = stageWidth / 2;
  const targetCentreY = usableHeight / 2;
  const translateX = targetCentreX - planeLeft - scale * cropCentreX;
  const translateY = targetCentreY - scale * cropCentreY;
  const comparisonValue = Number(wormComparisonRange.value);
  const lineX = stageWidth * (comparisonValue / 100);

  stage.style.setProperty(
    "--zoom-transform",
    `translate(${translateX}px, ${translateY}px) scale(${scale})`,
  );
  stage.querySelector(".worm-reveal-viewport").style.clipPath = `inset(0 calc(100% - ${lineX}px) 0 0)`;
}

function adoptWormStage(stage) {
  wormStage = stage;
  wormStage.id = "worm-stage";
  wormMedia = stage.querySelector(".worm-media");
  wormMedia.id = "worm-media";
  wormRevealViewport = stage.querySelector(".worm-reveal-viewport");
  wormZoomTrigger = stage.querySelector(".worm-zoom-trigger");
  wormZoomTrigger.id = "worm-zoom-trigger";
  wormSource = stage.querySelector(".worm-source");
  wormSegmentation = stage.querySelector(".worm-segmentation");
  wormLoading = stage.querySelector(".worm-loading");
  roiDimensions = stage.querySelector(".roi-dimensions");
  roiDimensions.id = "roi-dimensions";
  wormKey = stage.querySelector(".worm-key");
  wormZoomTrigger.addEventListener("click", zoomWormView);
}

function setWormNavigationBusy(isBusy) {
  wormSequenceNav.classList.toggle("is-loading", isBusy);
  wormSequenceNav.setAttribute("aria-busy", String(isBusy));
  wormPrevious.disabled = isBusy;
  wormNext.disabled = isBusy;
}

function commitWormImage(index, assets) {
  activeWormImage = index;
  applyWormFrameToStage(wormStage, index, assets);
  wormSource = assets.source;
  wormSegmentation = assets.segmentation;
  wormSequenceCount.textContent = `${String(index + 1).padStart(2, "0")} / ${String(wormImages.length).padStart(2, "0")}`;

  if (wormStage.classList.contains("is-zoomed")) computeWormGeometry();
  else updateWormComparison(Number(wormComparisonRange.value));
}

async function prepareWormImageSet(initialIndexes = [0]) {
  hydrateWormLensMaps();
  setWormNavigationBusy(true);
  wormStage.setAttribute("aria-busy", "true");

  try {
    const primaryIndex = initialIndexes[0] ?? 0;
    const primaryFrame = await loadWormImage(primaryIndex);
    await new Promise((resolve) => {
      requestAnimationFrame(() => {
        commitWormImage(primaryIndex, primaryFrame);
        wormStage.classList.add("is-assets-ready");
        wormStage.setAttribute("aria-busy", "false");
        resolve();
      });
    });
    wormInteractionWarm = Promise.allSettled([
      prewarmWormNeighbors(primaryIndex),
      prepareWormZoomImage(primaryIndex),
      Promise.allSettled(wormCueAssets.map(loadDecodedWormAsset)),
    ]);
    wormLoading.textContent = "Camera-image set ready";
  } catch (error) {
    console.warn(error);
    wormStage.classList.add("is-assets-ready");
    wormStage.setAttribute("aria-busy", "false");
  } finally {
    setWormNavigationBusy(false);
  }
}

function ensureWormReady() {
  if (!wormReadyPromise) {
    wormReadyPromise = prepareWormImageSet([activeWormImage]).catch((error) => {
      wormReadyPromise = null;
      throw error;
    });
  }
  return wormReadyPromise;
}

async function applyWormImage(index, direction) {
  if (isWormSwitching) return;

  const nextIndex = (index + wormImages.length) % wormImages.length;
  if (nextIndex === activeWormImage) return;

  isWormSwitching = true;
  setWormNavigationBusy(true);
  const outgoingStage = wormStage;
  let incomingStage = null;
  let track = null;
  let adopted = false;

  try {
    const isZoomed = outgoingStage.classList.contains("is-zoomed");
    const [frameAssets, zoomSource] = await Promise.all([
      loadWormImage(nextIndex),
      isZoomed ? prepareWormZoomImage(nextIndex) : Promise.resolve(null),
    ]);
    const assets = zoomSource ? { ...frameAssets, zoomSource } : frameAssets;
    cancelAnimationFrame(wormAnimationFrame);

    incomingStage = outgoingStage.cloneNode(true);
    incomingStage.removeAttribute("id");
    incomingStage.querySelectorAll("[id]").forEach((element) => element.removeAttribute("id"));
    incomingStage.setAttribute("aria-hidden", "true");
    incomingStage.classList.add("is-preparing-switch", "is-swipe-incoming");
    outgoingStage.classList.add("is-swipe-outgoing");
    applyWormFrameToStage(incomingStage, nextIndex, assets);

    track = document.createElement("div");
    const preparationClass = direction > 0 ? "is-preparing-next" : "is-preparing-previous";
    const switchingClass = direction > 0 ? "is-switching-next" : "is-switching-previous";
    track.className = `worm-swipe-track ${preparationClass}`;
    outgoingStage.parentElement.insertBefore(track, outgoingStage);
    track.append(outgoingStage, incomingStage);

    prepareIncomingWormStage(incomingStage, nextIndex);
    syncWormRoiMotion();
    const lensPreparation = prepareWormLensStagesForWebGL([outgoingStage, incomingStage]);
    await Promise.all([
      prepareWormTransitionLayers(outgoingStage, incomingStage),
      lensPreparation,
    ]);
    void track.offsetWidth;
    track.classList.remove(preparationClass);
    track.classList.add(switchingClass);
    requestWormLensRender(520);
    await waitForWormTrack(track);

    incomingStage.removeAttribute("aria-hidden");
    incomingStage.classList.remove("is-preparing-switch", "is-swipe-incoming");
    outgoingStage.classList.remove("is-swipe-outgoing");
    outgoingStage.removeAttribute("id");
    track.replaceWith(incomingStage);
    adoptWormStage(incomingStage);
    adopted = true;
    activeWormImage = nextIndex;
    void prewarmWormLensFrame(nextIndex);
    wormSequenceCount.textContent = `${String(nextIndex + 1).padStart(2, "0")} / ${String(wormImages.length).padStart(2, "0")}`;
    if (wormStage.classList.contains("is-zoomed")) computeWormGeometry();
    else updateWormComparison(Number(wormComparisonRange.value));
    requestWormLensRender(180);

    await new Promise((resolve) => {
      requestAnimationFrame(() => requestAnimationFrame(resolve));
    });
    prewarmWormNeighbors(nextIndex);
    if (wormStage.classList.contains("is-zoomed")) {
      prewarmWormZoomNeighbors(nextIndex);
    } else {
      prepareWormZoomImage(nextIndex).catch(() => {});
    }
  } catch (error) {
    console.warn(error);
  } finally {
    if (!adopted && track?.isConnected) {
      outgoingStage.classList.remove("is-swipe-outgoing");
      track.replaceWith(outgoingStage);
    }
    isWormSwitching = false;
    setWormNavigationBusy(false);
  }
}

function padNumber(value) {
  return String(value + 1).padStart(2, "0");
}

function touchlineSubjectLabel(player) {
  if (player.role === "referee") return "REF";
  if (player.role === "ball") return "BALL";
  return player.jersey || player.label || "?";
}

function fitTouchlineMedia() {
  const width = touchlineViewport.clientWidth;
  const height = touchlineViewport.clientHeight;
  if (!width || !height) return;
  const mediaRatio = 16 / 9;
  if (width / height > mediaRatio) {
    touchlineMedia.style.width = `${height * mediaRatio}px`;
    touchlineMedia.style.height = `${height}px`;
  } else {
    touchlineMedia.style.width = `${width}px`;
    touchlineMedia.style.height = `${width / mediaRatio}px`;
  }
}

new ResizeObserver(fitTouchlineMedia).observe(touchlineViewport);

function updateTouchlineTimeline(index) {
  const sample = touchlinePreview.frames[index];
  const previewNumber = String(index + 1).padStart(3, "0");
  const previewProgress = index / Math.max(1, touchlinePreview.frames.length - 1);
  touchlineSampleLabel.textContent = `${previewNumber} / ${touchlinePreview.frames.length}`;
  touchlineClock.textContent = formatTouchlineClock(sample.frame / touchlinePreview.media.frame_rate);
  touchlinePlayhead.style.left = `${previewProgress * 100}%`;
  touchlineSequence.setAttribute("aria-valuenow", String(index + 1));
  touchlineSequence.setAttribute("aria-valuetext", `Preview ${index + 1} of ${touchlinePreview.frames.length}`);
  const filmstripFrames = touchlineFilmstrip.querySelectorAll("span");
  const activeThumbnail = Math.min(filmstripFrames.length - 1, Math.floor(previewProgress * filmstripFrames.length));
  filmstripFrames.forEach((frame, frameIndex) => frame.classList.toggle("is-current", frameIndex === activeThumbnail));
}

function buildTouchlineMarkers(sample) {
  const { width, height } = touchlinePreview.media;
  return sample.players.map((player) => {
    const marker = document.createElement("span");
    marker.className = "tl-lite-player";
    if (player.team === "right") marker.classList.add("is-away");
    if (player.role === "referee") marker.classList.add("is-official");
    if (player.role === "ball") marker.classList.add("is-ball");
    marker.style.left = `${player.image.x / width * 100}%`;
    marker.style.top = `${player.image.y / height * 100}%`;
    marker.style.width = `${player.image.w / width * 100}%`;
    marker.style.height = `${player.image.h / height * 100}%`;
    const label = document.createElement("b");
    label.textContent = touchlineSubjectLabel(player);
    marker.append(label);
    return marker;
  });
}

function touchlineFrameUrl(sample) { return `/assets/demos/touchline/${sample.image}`; }

function loadTouchlineFrameImage(sample, { priority = "user" } = {}) {
  const cached = touchlineFrameImageCache.get(sample.image);
  if (cached) {
    previewAssets.promote(touchlineFrameUrl(sample), priority);
    if (priority === "user" || (priority === "near" && cached.priority === "background")) {
      cached.priority = priority;
      cached.resume?.();
    }
    return cached.promise;
  }
  const entry = { objectUrl: null, released: false, priority };
  const promoted = new Promise(resolve => { entry.resume = resolve; });
  entry.promise = previewAssets.blob(touchlineFrameUrl(sample), { priority }).then(async blob => {
    // Only speculative background work waits for input to stop. Neighbouring
    // seek frames must decode during a drag, and a requested frame can promote
    // an existing background decoder rather than waiting for its idle gate.
    if (entry.priority === "background") await Promise.race([yieldPreviewWork(), promoted]);
    if (entry.released) return null;
    entry.objectUrl = URL.createObjectURL(blob);
    const image = new Image();
    image.decoding = "async";
    image.src = entry.objectUrl;
    await image.decode();
    if (entry.released) { URL.revokeObjectURL(entry.objectUrl); return null; }
    return image;
  }).catch(error => {
    if (entry.objectUrl) URL.revokeObjectURL(entry.objectUrl);
    if (touchlineFrameImageCache.get(sample.image) === entry) touchlineFrameImageCache.delete(sample.image);
    throw error;
  });
  touchlineFrameImageCache.set(sample.image, entry);
  return entry.promise;
}

function touchlineCacheBounds(centreIndex) {
  const playing = touchlinePlaybackRunning || touchlinePlaybackPending;
  return {
    first: Math.max(0, centreIndex - (playing ? 4 : 8)),
    last: Math.min(touchlinePreview.frames.length - 1, centreIndex + (playing ? 12 : 8)),
  };
}

function touchlinePrefetchIndexes(centreIndex, count) {
  const { first, last } = touchlineCacheBounds(touchlineRequestedFrameIndex);
  const direction = touchlinePlaybackRunning || touchlinePlaybackPending ? 1 : touchlineSeekDirection;
  return Array.from({ length: last - first + 1 }, (_, offset) => first + offset)
    .sort((a, b) => Math.abs(a - centreIndex) - Math.abs(b - centreIndex) || (b - a) * direction)
    .slice(0, count);
}

function pruneTouchlineFrameCache(centreIndex) {
  if (!touchlinePreview?.frames?.length) return;
  const { first, last } = touchlineCacheBounds(centreIndex);
  const keep = new Set(
    touchlinePreview.frames.slice(first, last + 1).map((sample) => sample.image),
  );
  const displayed = new Set(touchlineFrameLayers.map(layer => layer.querySelector("img").src));
  touchlineFrameImageCache.forEach((entry, key) => {
    if (keep.has(key) || displayed.has(entry.objectUrl)) return;
    entry.released = true;
    entry.resume?.();
    // A pending decoder revokes its URL after it finishes, never mid-decode.
    entry.promise.then(() => {
      if (entry.objectUrl) URL.revokeObjectURL(entry.objectUrl);
    }).catch(() => {});
    touchlineFrameImageCache.delete(key);
  });
}

async function renderTouchlineFrame(index) {
  if (!touchlinePreview?.frames?.length) return false;
  const targetIndex = Math.max(0, Math.min(touchlinePreview.frames.length - 1, index));
  const request = ++touchlineRenderRequest;
  const sample = touchlinePreview.frames[targetIndex];
  if (targetIndex !== touchlineRequestedFrameIndex) touchlineSeekDirection = Math.sign(targetIndex - touchlineRequestedFrameIndex);
  touchlineRequestedFrameIndex = targetIndex;
  pruneTouchlineFrameCache(targetIndex);
  updateTouchlineTimeline(targetIndex);

  try {
    const pendingImage = loadTouchlineFrameImage(sample);
    // Start both sides before awaiting this frame, so a continuous drag does
    // not have to stop for neighbours to become ready. The current frame has
    // user priority and the same 17-entry window still bounds decoded images.
    void preloadTouchlineFrames(targetIndex);
    const decodedImage = await pendingImage;
    if (!decodedImage || request !== touchlineRenderRequest) return false;

    const nextLayerIndex = touchlineFrameLayers.length > 1 ? 1 - touchlineActiveLayerIndex : 0;
    const nextLayer = touchlineFrameLayers[nextLayerIndex];
    const nextImage = nextLayer.querySelector("img");
    const nextOverlay = nextLayer.querySelector(".tl-lite-tracks");
    nextImage.src = decodedImage.src;
    nextImage.alt = `SoccerNet SNGS-021 frame ${sample.frame} with Touchline player tracking overlay`;
    try {
      await nextImage.decode();
    } catch {
      // The cached image has already loaded; continue with an atomic layer swap.
    }
    if (request !== touchlineRenderRequest) return false;

    nextOverlay.replaceChildren(...buildTouchlineMarkers(sample));
    const currentLayer = touchlineFrameLayers[touchlineActiveLayerIndex];
    currentLayer.classList.remove("is-current");
    currentLayer.setAttribute("aria-hidden", "true");
    nextLayer.classList.add("is-current");
    nextLayer.removeAttribute("aria-hidden");
    touchlineActiveLayerIndex = nextLayerIndex;
    const previewNumber = String(targetIndex + 1).padStart(3, "0");
    touchlineFrameLabel.textContent = `Preview ${previewNumber} / ${touchlinePreview.frames.length}`;
    pruneTouchlineFrameCache(targetIndex);
    return true;
  } catch (error) {
    if (request === touchlineRenderRequest) console.error(error);
    return false;
  }
}

function preloadTouchlineFrames(centreIndex, count = 17, priority = "near") {
  if (!touchlinePreview?.frames) return Promise.resolve([]);
  const pendingFrames = touchlinePrefetchIndexes(centreIndex, count)
    .map(index => loadTouchlineFrameImage(touchlinePreview.frames[index], { priority }));
  return Promise.allSettled(pendingFrames);
}

function formatTouchlineClock(seconds) {
  const safeSeconds = Math.max(0, seconds);
  const minutes = Math.floor(safeSeconds / 60);
  const remaining = (safeSeconds % 60).toFixed(2).padStart(5, "0");
  return `${String(minutes).padStart(2, "0")}:${remaining}`;
}

function touchlineFilmstripSamples() {
  return Array.from({ length: 12 }, (_, index) => touchlinePreview.frames[
    Math.round(index / 11 * (touchlinePreview.frames.length - 1))
  ]);
}

function loadTouchlineThumbnail(sample, priority = "background") {
  previewAssets.promote(touchlineFrameUrl(sample), priority);
  if (!touchlineThumbnailCache.has(sample.image)) {
    const thumbnail = previewAssets.blob(touchlineFrameUrl(sample), { priority })
      .then(blob => enqueuePreviewPreparation(() => createPreviewThumbnail(blob)));
    touchlineThumbnailCache.set(sample.image, thumbnail);
    thumbnail.catch(() => touchlineThumbnailCache.delete(sample.image));
  }
  return touchlineThumbnailCache.get(sample.image);
}

function buildTouchlineFilmstrip() {
  if (!touchlinePreview?.frames?.length || touchlineFilmstrip.childElementCount) return;
  const thumbnails = touchlineFilmstripSamples().map(sample => {
    const frame = document.createElement("span");
    const image = document.createElement("img");
    const time = document.createElement("small");
    image.alt = "";
    image.loading = "lazy";
    loadTouchlineThumbnail(sample, "near").then(url => { image.src = url; }).catch(() => {});
    time.textContent = formatTouchlineClock(sample.frame / touchlinePreview.media.frame_rate).slice(0, 5);
    frame.append(image, time);
    return frame;
  });
  touchlineFilmstrip.replaceChildren(...thumbnails);
}

function ensureTouchlineData({ priority = "user" } = {}) {
  if (window.TOUCHLINE_PREVIEW) {
    touchlinePreview = window.TOUCHLINE_PREVIEW;
    return Promise.resolve(touchlinePreview);
  }
  if (touchlineDataPromise) {
    previewAssets.promote("touchline-data", priority);
    return touchlineDataPromise;
  }

  touchlineDataPromise = previewAssets.run("touchline-data", requestPriority => new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "/assets/demos/touchline/preview-data.js?v=20260819-1";
    script.async = true;
    script.fetchPriority = requestPriority === "user" ? "high" : "low";
    script.onload = () => {
      if (window.TOUCHLINE_PREVIEW) resolve(window.TOUCHLINE_PREVIEW);
      else reject(new Error("Touchline preview data loaded without a preview payload."));
    };
    script.onerror = () => reject(new Error("Touchline preview data is unavailable."));
    document.head.append(script);
  }), { priority }).then(data => {
    touchlinePreview = data;
    return data;
  }).catch((error) => {
    touchlineDataPromise = null;
    throw error;
  });

  return touchlineDataPromise;
}

function loadTouchlineDemo() {
  if (!touchlineDemoPromise) {
    touchlineDemoPromise = ensureTouchlineData().then(async () => {
      buildTouchlineFilmstrip();
      void preloadTouchlineFrames(touchlineRequestedFrameIndex, 10);
      await renderTouchlineFrame(touchlineRequestedFrameIndex);
      return touchlinePreview;
    }).catch(error => { touchlineDemoPromise = null; throw error; });
  }
  return touchlineDemoPromise;
}

function stopTouchlinePlayback() {
  cancelAnimationFrame(touchlinePlaybackFrame);
  touchlinePlaybackFrame = 0;
  touchlinePlaybackPending = false;
  touchlinePlaybackRunning = false;
  touchlinePlaybackElapsed = 0;
  touchlinePlay.dataset.state = "play";
  touchlinePlay.setAttribute("aria-label", "Play Touchline demo");
}

function suspendTouchlinePlayback() {
  if (!touchlinePlaybackFrame) return;
  touchlinePlaybackElapsed = performance.now() - touchlinePlaybackStartedAt;
  cancelAnimationFrame(touchlinePlaybackFrame);
  touchlinePlaybackFrame = 0;
}

function advanceTouchlinePlayback(now) {
  touchlinePlaybackFrame = 0;
  if (!touchlinePlaybackRunning || !projectIsVisible || document.hidden) {
    if (touchlinePlaybackRunning) touchlinePlaybackElapsed = now - touchlinePlaybackStartedAt;
    return;
  }
  const sourceFrame = touchlinePlaybackStartedOnFrame
    + ((now - touchlinePlaybackStartedAt) / 1000) * touchlinePreview.media.frame_rate;
  const targetIndex = Math.min(
    touchlinePreview.frames.length - 1,
    Math.floor((sourceFrame - 1) / touchlinePreview.media.sample_stride),
  );
  if (targetIndex !== touchlineRequestedFrameIndex) {
    renderTouchlineFrame(targetIndex);
  }
  if (sourceFrame >= touchlinePreview.media.frame_count) {
    renderTouchlineFrame(touchlinePreview.frames.length - 1);
    stopTouchlinePlayback();
    return;
  }
  touchlinePlaybackFrame = requestAnimationFrame(advanceTouchlinePlayback);
}

function resumeTouchlinePlayback() {
  if (!touchlinePlaybackRunning || touchlinePlaybackFrame
      || !projectIsVisible || document.hidden || touchlineStage.hidden) return;
  touchlinePlaybackStartedAt = performance.now() - touchlinePlaybackElapsed;
  touchlinePlaybackFrame = requestAnimationFrame(advanceTouchlinePlayback);
}

function scrubTouchlineFromPointer(clientX) {
  if (!touchlinePreview?.frames?.length) return;
  const bounds = touchlineSequence.getBoundingClientRect();
  const progress = Math.max(0, Math.min(1, (clientX - bounds.left) / bounds.width));
  const index = Math.round(progress * (touchlinePreview.frames.length - 1));
  if (touchlineScrubPointerId !== null) interactionHaptics.scrub(index);
  renderTouchlineFrame(index);
}

function queueTouchlineScrub(clientX) {
  touchlineScrubClientX = clientX;
  if (touchlineScrubFrame) return;
  touchlineScrubFrame = requestAnimationFrame(() => {
    touchlineScrubFrame = 0;
    scrubTouchlineFromPointer(touchlineScrubClientX);
  });
}

function toggleTouchlinePlayback() {
  if (touchlinePlaybackRunning || touchlinePlaybackPending) {
    stopTouchlinePlayback();
    return;
  }
  touchlinePlaybackPending = true;
  touchlinePlay.dataset.state = "loading";
  touchlinePlay.setAttribute("aria-label", "Buffering Touchline demo");
  loadTouchlineDemo().then(async () => {
    if (touchlineRequestedFrameIndex >= touchlinePreview.frames.length - 1) await renderTouchlineFrame(0);
    await preloadTouchlineFrames(touchlineRequestedFrameIndex, 10);
    if (!touchlinePlaybackPending) return;
    touchlinePlaybackPending = false;
    touchlinePlaybackStartedAt = performance.now();
    touchlinePlaybackStartedOnFrame = touchlinePreview.frames[touchlineRequestedFrameIndex].frame;
    touchlinePlaybackRunning = true;
    touchlinePlaybackElapsed = 0;
    touchlinePlay.dataset.state = "pause";
    touchlinePlay.setAttribute("aria-label", "Pause Touchline demo");
    resumeTouchlinePlayback();
  }).catch(() => stopTouchlinePlayback());
}

function loadModelViewer({ priority = "user" } = {}) {
  previewAssets.promote("model-viewer-module", priority);
  if (!modelViewerPromise) {
    modelViewerPromise = previewAssets.run("model-viewer-module", () => import("./model-viewer.js"), { priority }).then(({ ProjectModelViewer }) => {
      modelViewer = new ProjectModelViewer(modelCanvas, {
        reducedMotion,
        loadAsset: (url, background) => previewAssets.blob(url, { priority: background ? "background" : "user" }),
        yieldWork: yieldPreviewWork,
        onInteract: () => {
          if (!projectModelStage.hidden && modelViewer?.active) modelReset.hidden = false;
        },
      });
      return modelViewer;
    }).catch((error) => {
      modelViewerPromise = null;
      throw error;
    });
  }
  return modelViewerPromise;
}

async function startModelViewer(project, { preserveState = false } = {}) {
  const key = selectedModelVariants.get(project.slug) || project.model;
  const config = modelConfigs[key];
  const canSwitch = project.models?.length > 1;
  modelSwitch.hidden = !canSwitch;
  modelHeading.hidden = canSwitch;
  if (canSwitch) {
    const nextKey = project.models[(project.models.indexOf(key) + 1) % project.models.length];
    modelSwitch.textContent = config.heading;
    modelSwitch.setAttribute("aria-label", `Switch to ${modelConfigs[nextKey].variantLabel.toLowerCase()} rocket`);
    modelSwitch.setAttribute("aria-pressed", String(key !== project.model));
  }
  const keepCurrent = !!(preserveState && config.swapGroup && modelViewer?.active?.config.swapGroup === config.swapGroup);
  const selection = ++modelSelection;
  if (!keepCurrent) {
    modelViewer?.cancelSelection();
    modelCanvas.style.visibility = "hidden";
    modelReset.hidden = true;
    delete projectModelStage.dataset.loadedModel;
    projectModelStage.classList.remove("is-ready");
  }
  modelSwitch.setAttribute("aria-busy", String(keepCurrent && modelViewer.active.config.key !== key));
  modelDescription.textContent = config.description;
  modelHeading.textContent = config.heading;
  modelStatus.textContent = config.status;
  projectModelStage.dataset.model = config.key;
  projectModelStage.classList.remove("is-error");
  projectModelStage.classList.add("is-loading");
  modelLoading.hidden = keepCurrent;
  modelLoading.textContent = config.loading;
  try {
    const viewer = await loadModelViewer();
    if (selection !== modelSelection || projectModelStage.hidden) return;
    viewer.setVisible(projectIsVisible && !document.hidden);
    previewAssets.promote(config.url);
    const record = await viewer.select(config, { preserveState: keepCurrent });
    if (!record || selection !== modelSelection || projectModelStage.hidden) return;
    projectModelStage.dataset.loadedModel = config.key;
    modelCanvas.setAttribute("aria-label", config.label);
    modelReset.setAttribute("aria-label", config.resetLabel);
    modelSwitch.setAttribute("aria-busy", "false");
    projectModelStage.classList.remove("is-loading");
    projectModelStage.classList.add("is-ready");
    modelLoading.hidden = true;
  } catch (error) {
    if (selection !== modelSelection || projectModelStage.hidden) return;
    projectModelStage.classList.remove("is-loading");
    projectModelStage.classList.add("is-error");
    modelSwitch.setAttribute("aria-busy", "false");
    modelLoading.hidden = false;
    modelLoading.textContent = config.error;
    throw error;
  }
}

function stopModelViewer() {
  modelSelection++;
  modelViewer?.cancelSelection();
  modelViewer?.setVisible(false);
  delete projectModelStage.dataset.loadedModel;
}

function syncProjectActivity() {
  const visible = projectIsVisible && !document.hidden;
  modelViewer?.setVisible(visible && !projectModelStage.hidden);
  if (!visible) {
    if (wormSliderPointerId !== null) finishWormSliderDrag({ pointerId: wormSliderPointerId }, false);
    pauseWormLensVerticalReturn();
    suspendTouchlinePlayback();
    cancelAnimationFrame(wormLensRenderAnimationFrame);
    wormLensRenderAnimationFrame = 0;
    wormLensRenderUntil = 0;
  } else {
    startWormLensVerticalReturn();
    resumeTouchlinePlayback();
    if (!wormStage.hidden) {
      ensureWormReady().then(() => prewarmWormLensFrame(activeWormImage))
        .catch((error) => console.warn(error));
    }
    requestWormLensRender();
  }
  syncWormRoiMotion();
  requestAmbientRender();
}

function warmPreviewModel(key) {
  if (modelWarmJobs.has(key)) return modelWarmJobs.get(key);
  const config = modelConfigs[key];
  const pending = previewAssets.blob(config.url, { priority: "background" })
    .then(() => enqueuePreviewPreparation(async () => {
      const viewer = await loadModelViewer({ priority: "near" });
      return viewer.prepare(config);
    }));
  modelWarmJobs.set(key, pending);
  pending.catch(() => modelWarmJobs.delete(key));
  return pending;
}

function warmTouchlineOpening() {
  if (touchlineWarmPromise) return touchlineWarmPromise;
  touchlineWarmPromise = ensureTouchlineData({ priority: "background" }).then(async data => {
    // Probe one frame first: the public GitHub checkout deliberately omits
    // this footage. Do not fan out 150 failing requests in that checkout.
    const index = touchlineRequestedFrameIndex;
    await previewAssets.blob(touchlineFrameUrl(data.frames[index]), { priority: "background" });
    await preloadTouchlineFrames(touchlineRequestedFrameIndex, 10, "background");
    pruneTouchlineFrameCache(touchlineRequestedFrameIndex);
    return data;
  }).catch(error => { touchlineWarmPromise = null; throw error; });
  return touchlineWarmPromise;
}

function warmAllPreviewAssets() {
  if (!previewWarmStarted) return;
  const modelJobs = ["rocket-player", "cat", "rocket-enemy"].map(warmPreviewModel);
  if (!touchlineBulkPromise) {
    touchlineBulkPromise = warmTouchlineOpening().then(data => {
      const centre = touchlineRequestedFrameIndex;
      const ordered = data.frames.map((sample, index) => ({ sample, distance: Math.abs(index - centre) }))
        .sort((a, b) => a.distance - b.distance);
      return Promise.allSettled([
        ...ordered.map(({ sample }) => previewAssets.blob(touchlineFrameUrl(sample), { priority: "background" })),
        ...touchlineFilmstripSamples().map(sample => loadTouchlineThumbnail(sample)),
      ]);
    });
    touchlineBulkPromise.catch(() => { touchlineBulkPromise = null; });
    Promise.allSettled([...modelJobs, touchlineBulkPromise]).then(results => {
      if (results.every(result => result.status === "fulfilled")
        && results.at(-1).value.every(result => result.status === "fulfilled")) {
        performance.mark("portfolio-previews-ready");
      }
    });
  } else void Promise.allSettled(modelJobs);
}

function startPreviewPreloading() {
  if (previewWarmStarted) return;
  previewWarmStarted = true;
  performance.mark("portfolio-preview-preload-start");
  previewAssets.startBackground();
  if (!previewAssets.conserveData || previewApproached) warmAllPreviewAssets();
  else {
    // Honour explicit Data Saver/2G preferences until the visitor approaches
    // the demos; still prepare the first frame and the small player rocket.
    void Promise.allSettled([warmPreviewModel("rocket-player"), warmTouchlineOpening()]);
  }
}

modelReset.addEventListener("click", () => {
  modelViewer?.resetView({ animate: true });
  modelReset.hidden = true;
});

modelSwitch.addEventListener("click", () => {
  const project = projects[activeProject];
  if (!project.models?.length) return;
  const key = selectedModelVariants.get(project.slug) || project.model;
  const nextKey = project.models[(project.models.indexOf(key) + 1) % project.models.length];
  selectedModelVariants.set(project.slug, nextKey);
  startModelViewer(project, { preserveState: true }).catch(error => console.warn(error));
});

// Touch browsers can retain CSS :hover after a tap. Use real pointer events
// so fingers clear hover while mouse and pen hovering still works on hybrids.
function bindPreviewButtonFeedback(button) {
  for (const type of ["pointerenter", "pointermove", "pointerdown"]) {
    button.addEventListener(type, event => {
      button.classList.toggle("is-pointer-hover", event.pointerType === "mouse" || event.pointerType === "pen");
      if (type === "pointerdown" && event.pointerType === "touch") button.classList.add("is-touch-pressed");
    });
  }
  button.addEventListener("pointerleave", () => button.classList.remove("is-pointer-hover"));
  button.addEventListener("pointercancel", () => button.classList.remove("is-pointer-hover"));
  const clearPress = () => button.classList.remove("is-touch-pressed");
  window.addEventListener("pointerup", clearPress, true);
  window.addEventListener("pointercancel", clearPress, true);
  window.addEventListener("blur", clearPress);
  button.addEventListener("lostpointercapture", clearPress);
  for (const type of ["selectstart", "contextmenu"]) {
    button.addEventListener(type, event => event.preventDefault());
  }
}
bindPreviewButtonFeedback(modelSwitch);

function renderProjects() {
  // Every project URL has a native scroll target at the same preview, including
  // on a fresh load. pushState still lets the index switch demos in place.
  const heading = document.querySelector("#work-heading");
  for (const project of projects) {
    const anchor = document.createElement("span");
    anchor.id = "project-" + project.slug;
    anchor.className = "project-anchor";
    heading.append(anchor);
  }
  projectIndex.classList.toggle("has-two-projects", projects.length === 2);
  projectIndex.innerHTML = projects
    .map((project, index) => {
      // A repository link and preview button must be siblings, not nested controls.
      const rowTag = project.repositoryUrl ? "div" : "button";
      const previewAttributes = `type="button" aria-pressed="${index === 0}"
        aria-controls="${project.evidence ? "project-stage project-evidence" : "project-stage"}"`;
      const arrow = project.repositoryUrl
        ? `<a class="project-arrow project-repo-link" href="${project.repositoryUrl}" target="_blank"
             rel="noopener noreferrer" aria-label="${project.title} on GitHub (opens in a new tab)"
             title="View ${project.title} on GitHub">&#8599;</a>`
        : `<span class="project-arrow" aria-hidden="true">&#8599;</span>`;
      return `
        <${rowTag}
          class="project-row${index === 0 ? " is-active" : ""}${project.queued ? " is-queued" : ""}"
          data-project-index="${index}"
          data-project="${project.slug}"
          ${project.repositoryUrl ? "" : previewAttributes}
        >
          ${project.repositoryUrl ? `<button class="project-row-select" ${previewAttributes} aria-label="Show ${project.title} preview"></button>` : ""}
          <span class="project-number">${padNumber(index)}</span>
          <span class="project-headline">
            <h3 class="project-title">${project.title}</h3>
            <p class="project-desc">${project.desc}</p>
            <span class="project-tags">${project.tags.map((tag) => `<span>${tag}</span>`).join("")}</span>
          </span>
          <span class="project-meta">
            <span>${project.type}</span>
            <span>${project.year}</span>
          </span>
          ${project.interactive === "model" ? `
            <span class="project-model-badge" aria-hidden="true">
              <b>3D</b>
              <small>Model</small>
            </span>
          ` : ""}
          ${project.queued ? "" : arrow}
        </${rowTag}>
      `;
    })
    .join("");
  syncProjectDescriptionHeights();
}

function syncMetricNotePointers() {
  evidenceMetrics.querySelectorAll(".metric-note-tooltip").forEach((tooltip) => {
    const trigger = tooltip.previousElementSibling;
    const asterisk = trigger?.querySelector("sup");
    if (!asterisk) return;
    const tooltipRect = tooltip.getBoundingClientRect();
    const asteriskRect = asterisk.getBoundingClientRect();
    const pointerWidth = Number.parseFloat(getComputedStyle(tooltip, "::after").width) || 0;
    const rawLeft = asteriskRect.left + (asteriskRect.width / 2) - tooltipRect.left - (pointerWidth / 2);
    const pixelRatio = window.devicePixelRatio || 1;
    const alignedLeft = Math.round(rawLeft * pixelRatio) / pixelRatio;
    tooltip.style.setProperty("--metric-note-pointer-left", `${alignedLeft}px`);
  });
}

function renderProjectEvidence(project, panel = projectEvidence, measureOnly = false) {
  const evidence = project.evidence;
  panel.hidden = !evidence;
  if (!evidence) return;
  const evidenceEyebrow = panel.querySelector(".evidence-eyebrow");
  const evidenceTitle = panel.querySelector(".evidence-intro h3");
  const evidenceSummary = panel.querySelector(".evidence-intro > p:last-child");
  const evidenceMetrics = panel.querySelector(".evidence-metrics");
  const evidencePipeline = panel.querySelector(".evidence-pipeline");
  const evidenceStatus = panel.querySelector(".evidence-status");
  const evidenceMedia = panel.querySelector(".evidence-media");
  const evidenceImage = evidenceMedia.querySelector("img");
  const evidenceCaption = evidenceMedia.querySelector("figcaption");
  panel.dataset.project = project.slug;
  evidenceEyebrow.textContent = evidence.eyebrow;
  evidenceTitle.textContent = evidence.title;
  // Render linked copy as native text/link nodes, including in sizing probes.
  const summaryParts = Array.isArray(evidence.summary) ? evidence.summary : [evidence.summary];
  evidenceSummary.replaceChildren(...summaryParts.map((part) => {
    if (typeof part === "string") return document.createTextNode(part);
    const link = document.createElement("a");
    link.textContent = part.label;
    link.href = part.href;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.setAttribute("aria-label", `${part.label} (opens in a new tab)`);
    return link;
  }));
  evidenceMetrics.hidden = !evidence.metrics.length;
  evidenceMedia.hidden = !evidence.media;
  evidencePipeline.setAttribute("aria-label", evidence.pipelineLabel || "Project pipeline");
  if (evidence.media) {
    if (measureOnly) {
      // Reserve the supplied aspect ratio without fetching an inactive image.
      evidenceImage.removeAttribute("src");
      evidenceImage.alt = "";
      evidenceImage.style.aspectRatio = `${evidenceImage.getAttribute("width")} / ${evidenceImage.getAttribute("height")}`;
    } else {
      if (evidenceImage.getAttribute("src") !== evidence.media.src) evidenceImage.src = evidence.media.src;
      evidenceImage.alt = evidence.media.alt;
    }
    evidenceCaption.textContent = evidence.media.caption;
  } else {
    evidenceImage.removeAttribute("src");
    evidenceImage.alt = "";
    evidenceCaption.textContent = "";
  }
  evidenceMetrics.replaceChildren(...evidence.metrics.map(([value, label, note], index) => {
    const item = document.createElement("div");
    const term = document.createElement("dt");
    const detail = document.createElement("dd");
    if (note) {
      const noteId = `evidence-metric-note-${project.slug}-${index}`;
      const trigger = document.createElement("button");
      const asterisk = document.createElement("sup");
      const tooltip = document.createElement("span");
      trigger.className = "metric-note-trigger";
      trigger.type = "button";
      trigger.setAttribute("aria-label", `${value} ${label}. More information`);
      trigger.setAttribute("aria-describedby", noteId);
      trigger.setAttribute("aria-expanded", "false");
      trigger.append(document.createTextNode(value));
      asterisk.textContent = "*";
      trigger.append(asterisk);
      tooltip.className = "metric-note-tooltip";
      tooltip.id = noteId;
      tooltip.setAttribute("role", "tooltip");
      tooltip.textContent = note;
      term.append(trigger, tooltip);

      if (!measureOnly) {
        let closeTimer = 0;
        const setOpen = (open) => {
          window.clearTimeout(closeTimer);
          item.classList.toggle("is-note-open", open);
          trigger.setAttribute("aria-expanded", String(open));
          if (open) closeTimer = window.setTimeout(() => setOpen(false), 5000);
        };
        trigger.addEventListener("click", (event) => {
          event.stopPropagation();
          setOpen(!item.classList.contains("is-note-open"));
        });
        trigger.addEventListener("pointerenter", (event) => {
          if (event.pointerType === "pen") item.classList.add("is-pen-note-hover");
        });
        trigger.addEventListener("pointerleave", (event) => {
          if (event.pointerType === "pen") item.classList.remove("is-pen-note-hover");
        });
      }
    } else {
      term.textContent = value;
    }
    detail.textContent = label;
    item.append(term, detail);
    return item;
  }));
  evidencePipeline.replaceChildren(...evidence.pipeline.map(([label, detail], index) => {
    const item = document.createElement("li");
    const step = document.createElement("span");
    const title = document.createElement("strong");
    const copy = document.createElement("small");
    step.textContent = String(index + 1).padStart(2, "0");
    title.textContent = label;
    copy.textContent = detail;
    item.append(step, title, copy);
    return item;
  }));
  evidenceStatus.replaceChildren(...evidence.status.map(([label, text]) => {
    const item = document.createElement("div");
    const title = document.createElement("strong");
    const copy = document.createElement("p");
    title.textContent = label;
    copy.textContent = text;
    item.append(title, copy);
    return item;
  }));
  if (!measureOnly) {
    syncProjectEvidenceHeight();
    requestAnimationFrame(syncMetricNotePointers);
  }
}

function syncProjectEvidenceHeight() {
  if (projectEvidence.hidden) return;
  const width = projectEvidence.getBoundingClientRect().width;
  const fontSize = getComputedStyle(document.documentElement).fontSize;
  // Headings and padding also use vw, even after the panel hits its max width.
  const sizingKey = `${width}:${window.innerWidth}:${fontSize}`;
  if (!width || sizingKey === evidenceSizingKey) return;

  // Measure natural content only when the panel width (or loaded font) changes.
  // No permanent hidden panels, hover-time work, extra image loads or clipping.
  const probe = document.createElement("div");
  probe.className = "evidence-size-probe";
  probe.style.width = `${width}px`;
  probe.inert = true;
  probe.setAttribute("aria-hidden", "true");
  const panels = projects.filter(project => project.evidence).map(project => {
    const panel = projectEvidence.cloneNode(true);
    panel.removeAttribute("id");
    panel.removeAttribute("data-reveal");
    panel.removeAttribute("aria-live");
    renderProjectEvidence(project, panel, true);
    panel.querySelectorAll("[id], [aria-describedby]").forEach(element => {
      element.removeAttribute("id");
      element.removeAttribute("aria-describedby");
    });
    probe.append(panel);
    return panel;
  });
  document.body.append(probe);
  try {
    // Leave one pixel for intrinsic-image border rounding in the unloaded probe.
    const height = Math.ceil(Math.max(...panels.map(panel => panel.getBoundingClientRect().height))) + 1;
    projectEvidence.style.setProperty("--evidence-height", `${height}px`);
    evidenceSizingKey = sizingKey;
  } finally {
    probe.remove();
  }
}

document.addEventListener("click", (event) => {
  evidenceMetrics.querySelectorAll(".is-note-open").forEach((item) => {
    if (item.contains(event.target)) return;
    item.classList.remove("is-note-open", "is-pen-note-hover");
    const trigger = item.querySelector(".metric-note-trigger");
    trigger?.setAttribute("aria-expanded", "false");
    if (trigger === document.activeElement) trigger.blur();
  });
});

function initCopyEmail() {
  const button = document.querySelector("#copy-email");
  const email = document.querySelector(".contact-mail").textContent.trim();
  const label = button.querySelector("span");
  const initial = label.textContent;
  let reset;
  button.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(email);
    } catch {
      // Clipboard access can be unavailable on a local Wi-Fi preview.
      window.prompt(initial, email);
      return;
    }
    clearTimeout(reset);
    label.textContent = "Copied";
    reset = setTimeout(() => { label.textContent = initial; }, 1800);
  });
}

initCopyEmail();

const showLevels = document.querySelector("#show-levels");
const levelKey = document.querySelector("#toolkit-levels");
const levelNames = new Map(Array.from(levelKey.children, item =>
  [item.dataset.proficiency, item.textContent]));
function syncToolkitLevels() {
  levelKey.setAttribute("aria-hidden", String(!showLevels.checked));
  for (const item of document.querySelectorAll(".toolkit-tools li")) {
    if (showLevels.checked) {
      item.dataset.level = levelNames.get(item.dataset.proficiency);
    } else {
      delete item.dataset.level;
    }
  }
}
showLevels.addEventListener("change", syncToolkitLevels);
syncToolkitLevels();

function projectIndexFromHash() {
  const match = /^#project-(.+)$/.exec(window.location.hash);
  if (!match) return -1;
  const slug = match[1] === "placeholder-03" ? "switch" : match[1];
  return projects.findIndex((project) => project.slug === slug);
}

function focusProjectPreview() {
  if (!window.matchMedia("(max-width: 1100px)").matches
      && !document.documentElement.classList.contains("is-handset")) return;
  requestAnimationFrame(() => {
    projectStage.scrollIntoView({
      behavior: reducedMotion ? "auto" : "smooth",
      block: "start",
    });
  });
}

function syncProjectDescriptionHeights() {
  const rootFontSize = Number.parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
  const openPadding = rootFontSize * 0.38;

  const measurements = [...projectIndex.querySelectorAll(".project-desc")].map((description) => {
    const currentPadding = Number.parseFloat(getComputedStyle(description).paddingTop) || 0;
    const contentHeight = Math.max(0, description.scrollHeight - currentPadding);
    return { description, height: Math.ceil(contentHeight + openPadding) };
  });
  measurements.forEach(({ description, height }) => {
    description.style.setProperty(
      "--project-desc-height",
      `${height}px`,
    );
  });
}

function setActiveProject(index, { userInitiated = false, updateHistory = false } = {}) {
  const project = projects[index];
  if (!project) return;
  if (index === activeProject) {
    if (userInitiated) focusProjectPreview();
    return;
  }

  const previousProject = projects[activeProject];
  const isModelProject = project.interactive === "model";
  const isModelSwitch = isModelProject && previousProject?.interactive === "model";
  activeProject = index;
  projectIndex.querySelectorAll(".project-row").forEach((row, rowIndex) => {
    const isActive = rowIndex === index;
    row.classList.toggle("is-active", isActive);
    const selectButton = row.querySelector(".project-row-select") || row;
    selectButton.setAttribute("aria-pressed", String(isActive));
  });

  stageNumber.textContent = padNumber(index);
  if (isModelProject) modelSlotNumber.textContent = padNumber(index);
  stageTitle.textContent = project.previewTitle || project.title;
  projectStage.dataset.project = project.slug;
  if (project.evidence) aboutSection.dataset.project = project.slug;
  stageType.textContent = project.type;
  renderProjectEvidence(project);
  if (updateHistory) {
    const nextHash = `#project-${project.slug}`;
    if (window.location.hash !== nextHash) history.pushState(null, "", nextHash);
  }

  if (isModelSwitch) {
    startModelViewer(project).catch((error) => console.warn(error));
    if (userInitiated) focusProjectPreview();
    return;
  }

  const isTouchline = project.interactive === "touchline";
  touchlineStage.hidden = !isTouchline;
  projectModelStage.hidden = !isModelProject;
  projectStage.classList.toggle("is-touchline", isTouchline);
  projectStage.classList.toggle("is-model", isModelProject);
  if (!isTouchline) {
    stopTouchlinePlayback();
    interactionHaptics.endScrub();
  }
  if (!isModelProject) stopModelViewer();

  if (project.interactive === "worm") {
    projectCanvas.hidden = true;
    stageVideo.pause();
    stageVideo.hidden = true;
    wormStage.hidden = false;
    syncWormRoiMotion();
    wormSequenceNav.hidden = false;
    resetWormView();
    if (userInitiated) ensureWormReady().catch((error) => console.warn(error));
    if (userInitiated) focusProjectPreview();
    return;
  }

  resetWormView();
  wormStage.hidden = true;
  syncWormRoiMotion();
  wormSequenceNav.hidden = true;
  wormReset.hidden = true;

  if (isModelProject) {
    projectCanvas.hidden = true;
    stageVideo.pause();
    stageVideo.hidden = true;
    startModelViewer(project).catch((error) => console.warn(error));
    if (userInitiated) focusProjectPreview();
    return;
  }

  if (isTouchline) {
    projectCanvas.hidden = true;
    stageVideo.pause();
    stageVideo.hidden = true;
    fitTouchlineMedia();
    loadTouchlineDemo().catch((error) => console.warn(error));
    if (userInitiated) focusProjectPreview();
    return;
  }

  if (project.demo) {
    projectCanvas.hidden = true;
    stageVideo.hidden = false;
    if (stageVideo.getAttribute("src") !== project.demo) stageVideo.src = project.demo;
    if (!reducedMotion) stageVideo.play().catch(() => {});
    return;
  }

  stageVideo.pause();
  stageVideo.hidden = true;
  projectCanvas.hidden = false;
  if (userInitiated) focusProjectPreview();
}

function computeWormGeometry() {
  if (wormStage.hidden) return;
  invalidateWormLensGeometry();

  const wormCrop = wormImages[activeWormImage].crop;

  const stageWidth = wormStage.clientWidth;
  const stageHeight = wormStage.clientHeight;
  const usableHeight = Math.max(1, stageHeight - stageCaption.getBoundingClientRect().height);
  const planeWidth = stageWidth * 1.125;
  const planeHeight = stageHeight;
  const planeLeft = stageWidth * -0.0625;
  const targetHeight = usableHeight * 0.88;
  const scale = targetHeight / (planeHeight * wormCrop.height);
  const cropCentreX = planeWidth * (wormCrop.x + wormCrop.width / 2);
  const cropCentreY = planeHeight * (wormCrop.y + wormCrop.height / 2);
  const targetCentreX = stageWidth / 2;
  const targetCentreY = usableHeight / 2;
  const translateX = targetCentreX - planeLeft - scale * cropCentreX;
  const translateY = targetCentreY - scale * cropCentreY;
  const cropWidth = planeWidth * wormCrop.width * scale;
  const cropLeft = targetCentreX - cropWidth / 2;

  wormStage.style.setProperty(
    "--zoom-transform",
    `translate(${translateX}px, ${translateY}px) scale(${scale})`,
  );
  wormComparisonGeometry = { cropLeft, cropWidth, stageWidth };
  wormComparisonRange.style.left = "0";
  wormComparisonRange.style.width = `${stageWidth}px`;
  updateWormComparison(Number(wormComparisonRange.value));
  requestWormLensRender();
}

function wormLensRectIntersects(first, second) {
  return first.right > second.left
    && first.left < second.right
    && first.bottom > second.top
    && first.top < second.bottom;
}

function getWormLensImageLayer(image, sampleRect, opacity = 1, imageRect = null) {
  if (!image?.complete || !image.naturalWidth || !image.naturalHeight || opacity <= 0) return;

  const resolvedRect = imageRect || image.getBoundingClientRect();
  if (!resolvedRect.width || !resolvedRect.height || !wormLensRectIntersects(resolvedRect, sampleRect)) return;

  return { image, rect: resolvedRect, opacity };
}

function drawWormLensLayer(context, layer, sampleRect) {
  const { image, rect: imageRect, opacity } = layer;

  const left = Math.max(imageRect.left, sampleRect.left);
  const top = Math.max(imageRect.top, sampleRect.top);
  const right = Math.min(imageRect.right, sampleRect.right);
  const bottom = Math.min(imageRect.bottom, sampleRect.bottom);
  const sourceX = ((left - imageRect.left) / imageRect.width) * image.naturalWidth;
  const sourceY = ((top - imageRect.top) / imageRect.height) * image.naturalHeight;
  const sourceWidth = ((right - left) / imageRect.width) * image.naturalWidth;
  const sourceHeight = ((bottom - top) / imageRect.height) * image.naturalHeight;

  context.globalAlpha = opacity;
  context.drawImage(
    image,
    sourceX,
    sourceY,
    sourceWidth,
    sourceHeight,
    left - sampleRect.left,
    top - sampleRect.top,
    right - left,
    bottom - top,
  );
}

function getWormZoomOpacity(stage, zoomSource) {
  if (!zoomSource || !stage.classList.contains("is-zoom-raster-ready")) return 0;

  const cachedOpacity = wormZoomOpacityCache.get(stage);
  if (cachedOpacity === 1) return 1;

  const opacity = Number.parseFloat(getComputedStyle(zoomSource).opacity) || 0;
  if (opacity >= 0.995) wormZoomOpacityCache.set(stage, 1);
  return opacity;
}

function invalidateWormLensGeometry(dynamicFor = 0) {
  wormLensLayoutVersion += 1;
  wormLensGeometryDynamicUntil = Math.max(
    wormLensGeometryDynamicUntil,
    performance.now() + dynamicFor,
  );
}

function getWormLensStageGeometry(stage, stageRect) {
  let cached = wormLensStageGeometry.get(stage);
  const moving = isWormSwitching || stage.classList.contains("is-resetting")
    || performance.now() < wormLensGeometryDynamicUntil;
  if (!cached || cached.version !== wormLensLayoutVersion || moving || cached.moving
      || cached.width !== stageRect.width || cached.height !== stageRect.height) {
    const source = stage.querySelector(".worm-source");
    const zoomSource = stage.querySelector(".worm-zoom-source");
    const relativeRect = (image) => {
      if (!image) return null;
      const rect = image.getBoundingClientRect();
      return { left: rect.left - stageRect.left, top: rect.top - stageRect.top,
        width: rect.width, height: rect.height };
    };
    cached = {
      version: wormLensLayoutVersion, moving, width: stageRect.width, height: stageRect.height,
      source, zoomSource, sourceRect: relativeRect(source), zoomRect: relativeRect(zoomSource),
      zoomOpacity: getWormZoomOpacity(stage, zoomSource),
    };
    wormLensStageGeometry.set(stage, cached);
  }
  const viewportRect = (rect) => rect && ({
    left: stageRect.left + rect.left, top: stageRect.top + rect.top,
    width: rect.width, height: rect.height,
    right: stageRect.left + rect.left + rect.width,
    bottom: stageRect.top + rect.top + rect.height,
  });
  return { ...cached, sourceRect: viewportRect(cached.sourceRect), zoomRect: viewportRect(cached.zoomRect) };
}

function getWormStageLensLayers(stage, sampleRect) {
  const stageRect = stage.getBoundingClientRect();
  if (!stageRect.width || !stageRect.height || !wormLensRectIntersects(stageRect, sampleRect)) return [];

  // Stable image geometry is relative to the stage, so scrolling (including
  // a sticky stage) only needs the stage's current viewport position. During
  // zooms/swipes we keep measuring the actual interpolated image transforms.
  const { source, zoomSource, zoomOpacity, sourceRect, zoomRect } = getWormLensStageGeometry(stage, stageRect);
  const zoomCoversSample = zoomRect
    && zoomRect.left <= sampleRect.left
    && zoomRect.top <= sampleRect.top
    && zoomRect.right >= sampleRect.right
    && zoomRect.bottom >= sampleRect.bottom;

  const layers = [];
  if (!zoomCoversSample || zoomOpacity < 0.995) {
    const sourceLayer = getWormLensImageLayer(source, sampleRect, 1, sourceRect);
    if (sourceLayer) layers.push(sourceLayer);
  }
  if (zoomSource && zoomOpacity > 0) {
    const zoomLayer = getWormLensImageLayer(zoomSource, sampleRect, zoomOpacity, zoomRect);
    if (zoomLayer) layers.push(zoomLayer);
  }
  return layers;
}

function collectWormLensLayers(stages, sampleRect) {
  return stages.flatMap((stage) => getWormStageLensLayers(stage, sampleRect));
}

function collectWormLensTextureLayers(stages) {
  return stages.flatMap((stage) =>
    [...stage.querySelectorAll(".worm-source, .worm-zoom-source")]
      .filter((image) => image.complete && image.naturalWidth && image.naturalHeight)
      .map((image) => {
        const rect = image.getBoundingClientRect();
        return {
          image,
          rect: {
            left: rect.left,
            top: rect.top,
            width: Math.max(1, rect.width || image.naturalWidth),
            height: Math.max(1, rect.height || image.naturalHeight),
          },
          opacity: 1,
        };
      }),
  );
}

function createWormLensPrewarmLayer(image) {
  if (!image?.complete || !image.naturalWidth || !image.naturalHeight) return null;
  return {
    image,
    rect: {
      left: 0,
      top: 0,
      width: image.naturalWidth,
      height: image.naturalHeight,
    },
    opacity: 1,
  };
}

function drawWormLensLayers(context, layers, sampleRect) {
  context.globalCompositeOperation = "source-over";
  layers.forEach((layer) => drawWormLensLayer(context, layer, sampleRect));

  context.globalCompositeOperation = "source-over";
  context.globalAlpha = 1;
}

function hydrateWormLensMaps() {
  document.querySelectorAll("feImage[data-lens-src]:not([href])").forEach((image) => {
    image.setAttribute("href", image.dataset.lensSrc);
  });
}

function ensureWormLensWebGLRenderer() {
  hydrateWormLensMaps();
  if (wormLensWebGLAttempted) return wormLensWebGLRenderer;
  wormLensWebGLAttempted = true;
  try {
    wormLensWebGLRenderer = createWormLensWebGLRenderer(
      wormComparisonLensWebGL,
      (available) => {
        if (!available) wormCompare.classList.remove("is-webgl-lens");
        if (available) void prewarmWormLensFrame(activeWormImage);
        requestWormLensRender();
      },
    );
  } catch {
    wormLensWebGLRenderer = null;
    wormCompare.classList.remove("is-webgl-lens");
  }
  return wormLensWebGLRenderer;
}

function prewarmWormLensFrame(index = activeWormImage) {
  if (wormLensTexturePrewarm.index === index && wormLensTexturePrewarm.promise) {
    return wormLensTexturePrewarm.promise;
  }

  const renderer = ensureWormLensWebGLRenderer();
  if (!renderer) return Promise.resolve(false);

  const promise = Promise.all([
    loadWormImage(index),
    prepareWormZoomImage(index).catch(() => null),
  ])
    .then(([frame, zoomSource]) => {
      if (index !== activeWormImage) return false;
      const layers = [frame.source, zoomSource]
        .map(createWormLensPrewarmLayer)
        .filter(Boolean);
      if (!layers.length) return false;

      return renderer.prepare(layers).then((prepared) => {
        if (!prepared || index !== activeWormImage || !wormCompare.hidden) return prepared;

        const size = wormLensSize.rest;
        const sampleRect = { left: 0, top: 0, width: size, height: size };
        const primeLayers = layers.map((layer) => ({ ...layer, rect: sampleRect }));
        const pixelRatio = Math.min(window.devicePixelRatio || 1, 2.5);
        renderer.render(primeLayers, sampleRect, getWormLensOpticalState(pixelRatio));
        return true;
      });
    })
    .catch(() => false)
    .finally(() => {
      if (wormLensTexturePrewarm.promise === promise) {
        wormLensTexturePrewarm = { index: -1, promise: null };
      }
    });

  wormLensTexturePrewarm = { index, promise };
  return promise;
}

function queueWormLensTexturePreparation(layers) {
  const renderer = ensureWormLensWebGLRenderer();
  if (!renderer?.ready || !layers.length || wormLensWebGLPreparePromise) return;

  wormLensWebGLPreparePromise = renderer.prepare(layers)
    .then((prepared) => {
      if (prepared) requestWormLensRender();
    })
    .catch(() => {
      wormCompare.classList.remove("is-webgl-lens");
    })
    .finally(() => {
      wormLensWebGLPreparePromise = null;
    });
}

async function prepareWormLensStagesForWebGL(stages, { allowHidden = false } = {}) {
  if (!allowHidden && (wormCompare.hidden || !wormCompare.classList.contains("is-ready"))) return;
  const renderer = ensureWormLensWebGLRenderer();
  if (!renderer) return;

  const layers = collectWormLensTextureLayers(stages);
  if (!layers.length) return;
  try {
    await renderer.prepare(layers);
  } catch {
    wormCompare.classList.remove("is-webgl-lens");
  }
}

function getWormLensOpticalState(pixelRatio) {
  const mode = document.documentElement.classList.contains("is-handset")
    ? "handset"
    : "desktop";
  const filter = wormLensFilters.find((candidate) => candidate.mode === mode);
  const fallback = wormLensOpticalTargets[mode].rest;
  return {
    magnification: filter?.magnification.value ?? fallback.magnification,
    refraction: filter?.refraction.value ?? fallback.refraction,
    mapExtentCss: wormLensSize.extent,
    pixelRatio,
  };
}

function captureWormLensFrame(lineX = null, offsetY = null) {
  if (!wormComparisonLens || wormCompare.hidden || !wormCompare.classList.contains("is-ready")) return;

  const currentRect = wormComparisonLens.getBoundingClientRect();
  if (!currentRect.width || !currentRect.height) return;
  const deltaX = lineX === null ? 0 : lineX - wormComparisonLineX;
  const deltaY = offsetY === null ? 0 : offsetY - wormLensVerticalMotion.offset;
  const sampleRect = {
    left: currentRect.left + deltaX, right: currentRect.right + deltaX,
    top: currentRect.top + deltaY, bottom: currentRect.bottom + deltaY,
    width: currentRect.width, height: currentRect.height,
  };

  const transitionStages = [...projectStage.querySelectorAll(".worm-swipe-track .worm-stage")];
  const stages = transitionStages.length ? transitionStages : [wormStage];
  const layers = collectWormLensLayers(stages, sampleRect);
  return { sampleRect, layers };
}

function renderWormLensView(frame = null) {
  if (!wormComparisonLens || wormCompare.hidden || !wormCompare.classList.contains("is-ready")) return;
  const snapshot = frame || captureWormLensFrame();
  if (!snapshot) return;
  const { sampleRect, layers } = snapshot;
  const pixelRatio = Math.min(window.devicePixelRatio || 1, 2.5);
  const renderer = ensureWormLensWebGLRenderer();
  if (renderer?.ready) {
    const rendered = renderer.render(
      layers,
      sampleRect,
      getWormLensOpticalState(pixelRatio),
    );
    if (rendered) wormCompare.classList.add("is-webgl-lens");
    // A cache miss is not a renderer failure. Keep the completed shader frame
    // on screen until its replacement is ready, without flashing the fallback.
    if (!rendered && renderer.ready) queueWormLensTexturePreparation(layers);
    if (rendered || (renderer.ready && renderer.hasFrame && wormCompare.classList.contains("is-webgl-lens"))) return;
  } else {
    wormCompare.classList.remove("is-webgl-lens");
  }

  const pixelWidth = Math.max(1, Math.round(sampleRect.width * pixelRatio));
  const pixelHeight = Math.max(1, Math.round(sampleRect.height * pixelRatio));
  if (wormComparisonLens.width !== pixelWidth || wormComparisonLens.height !== pixelHeight) {
    wormComparisonLens.width = pixelWidth;
    wormComparisonLens.height = pixelHeight;
  }

  const context = wormComparisonLens.getContext("2d", { alpha: false });
  context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
  context.globalAlpha = 1;
  context.globalCompositeOperation = "source-over";
  context.fillStyle = "#020303";
  context.fillRect(0, 0, sampleRect.width, sampleRect.height);
  drawWormLensLayers(context, layers, sampleRect);
}

function runWormLensRender(time) {
  wormLensRenderAnimationFrame = 0;
  if (wormLensScrollSuspended || !projectIsVisible || document.hidden) return;
  renderWormLensView();
  if (time < wormLensRenderUntil) {
    wormLensRenderAnimationFrame = requestAnimationFrame(runWormLensRender);
  }
}

function requestWormLensRender(duration = 0) {
  if (wormLensScrollSuspended || !projectIsVisible || document.hidden) return;
  wormLensRenderUntil = Math.max(wormLensRenderUntil, performance.now() + duration);
  if (!wormLensRenderAnimationFrame) {
    wormLensRenderAnimationFrame = requestAnimationFrame(runWormLensRender);
  }
}

function setWormLensScrollSuspended(suspended) {
  if (wormLensScrollSuspended === suspended) return;
  wormLensScrollSuspended = suspended;
  wormCompare.classList.toggle("is-page-scrolling", suspended);

  if (suspended) {
    pauseWormLensVerticalReturn();
    wormLensRenderUntil = 0;
    if (wormLensRenderAnimationFrame) {
      cancelAnimationFrame(wormLensRenderAnimationFrame);
      wormLensRenderAnimationFrame = 0;
    }
    if (wormLensOpticsAnimationFrame) {
      cancelAnimationFrame(wormLensOpticsAnimationFrame);
      wormLensOpticsAnimationFrame = 0;
      wormLensOpticsPreviousTime = 0;
      wormLensFilters.forEach((filter) => {
        filter.magnification.value = filter.magnification.target;
        filter.magnification.velocity = 0;
        filter.refraction.value = filter.refraction.target;
        filter.refraction.velocity = 0;
        writeWormLensScale(filter.magnificationNode, filter.magnification.value);
        writeWormLensScale(filter.refractionNode, filter.refraction.value);
      });
    }
    return;
  }
}

function resumeWormLensAfterScroll() {
  clearTimeout(wormLensScrollTimer);
  wormLensScrollTimer = 0;
  setWormLensScrollSuspended(false);
  startWormLensVerticalReturn();
  requestWormLensRender();
}

function suspendWormLensForScroll() {
  if (!suspendWormLensDuringScroll
      || wormCompare.hidden
      || !wormCompare.classList.contains("is-ready")) return;

  setWormLensScrollSuspended(true);
  clearTimeout(wormLensScrollTimer);
  wormLensScrollTimer = window.setTimeout(resumeWormLensAfterScroll, 100);
}

function updateWormComparison(value, { renderLensNow = false } = {}) {
  const clampedValue = Math.max(0, Math.min(100, value));
  const stageWidth = wormComparisonGeometry.stageWidth || wormStage.clientWidth;
  const lineX = stageWidth * (clampedValue / 100);
  // Read the moving image/lens geometry before changing the clip and transform.
  // The snapshot targets this step's new position without a write/read reflow.
  const lensFrame = renderLensNow && !wormLensScrollSuspended && projectIsVisible && !document.hidden
    ? captureWormLensFrame(lineX) : null;
  wormComparisonRange.value = String(clampedValue);
  wormRevealViewport.style.clipPath = `inset(0 calc(100% - ${lineX}px) 0 0)`;
  wormComparisonControl.style.transform = `translate3d(${lineX}px, 0, 0)`;
  wormComparisonLineX = lineX;
  const isComplete = clampedValue >= 99.5;
  if (clampedValue > 0 && wormKey.hidden) {
    wormKey.hidden = false;
  }
  wormStage.classList.toggle("is-complete", isComplete);
  if (renderLensNow) {
    // An automatic step already runs inside requestAnimationFrame. Paint the
    // lens after this step's position writes, not in a second, later frame.
    cancelAnimationFrame(wormLensRenderAnimationFrame);
    wormLensRenderAnimationFrame = 0;
    if (!wormLensScrollSuspended && projectIsVisible && !document.hidden) renderWormLensView(lensFrame);
  } else {
    requestWormLensRender();
  }
}

function animateWormComparison(target, duration = 1350) {
  cancelAnimationFrame(wormAnimationFrame);
  const startValue = Number(wormComparisonRange.value);
  const startTime = performance.now();

  function step(time) {
    const progress = Math.min(1, (time - startTime) / duration);
    const eased = 1 - (1 - progress) ** 3;
    updateWormComparison(startValue + (target - startValue) * eased, { renderLensNow: true });
    if (progress < 1) wormAnimationFrame = requestAnimationFrame(step);
  }

  wormAnimationFrame = requestAnimationFrame(step);
}

function settleWormComparison() {
  const value = Number(wormComparisonRange.value);
  const velocity = wormSliderMotion.velocity;
  const releaseVelocity = velocity * Math.max(
    0,
    1 - (performance.now() - wormSliderMotion.time) / 200,
  );
  const travel = value - (wormSliderMotion.startValue ?? value);
  const isDirectionalThrow = Math.abs(travel) >= 8
    && Math.abs(releaseVelocity) >= 35
    && Math.sign(travel) === Math.sign(releaseVelocity);
  const target = isDirectionalThrow
    ? travel > 0 ? 100 : 0
    : value <= 25 || (value <= 35 && velocity < -30)
      ? 0
      : value >= 75 || (value >= 65 && velocity > 30)
        ? 100
        : null;

  if (target === null || reducedMotion) {
    if (target !== null) updateWormComparison(target);
    return;
  }

  cancelAnimationFrame(wormAnimationFrame);
  let position = value;
  const initialVelocity = isDirectionalThrow ? releaseVelocity : velocity;
  let springVelocity = Math.max(-180, Math.min(180, initialVelocity));
  let previousTime = performance.now();

  function step(time) {
    const delta = Math.min(0.032, (time - previousTime) / 1000);
    previousTime = time;
    const acceleration = (target - position) * 150 - springVelocity * 20;
    springVelocity += acceleration * delta;
    position += springVelocity * delta;

    if (target === 0) position = Math.max(0, position);
    else position = Math.min(100, position);

    updateWormComparison(position);
    if (Math.abs(target - position) < 0.04 && Math.abs(springVelocity) < 0.35) {
      updateWormComparison(target);
      return;
    }
    wormAnimationFrame = requestAnimationFrame(step);
  }

  wormAnimationFrame = requestAnimationFrame(step);
}

function zoomWormView() {
  if (wormStage.classList.contains("is-zoomed")) return;
  invalidateWormLensGeometry(1600);
  ensureWormReady().catch((error) => console.warn(error));

  const zoomStage = wormStage;
  const zoomMedia = wormMedia;
  const zoomIndex = activeWormImage;
  const existingZoomSource = zoomMedia.querySelector(
    `.worm-zoom-source[data-worm-id="${wormImages[zoomIndex].id}"]`,
  );
  const zoomSource = existingZoomSource
    ? Promise.resolve(existingZoomSource)
    : prepareWormZoomImage(zoomIndex).catch(() => null);
  ensureWormLensWebGLRenderer();
  void prewarmWormLensFrame(zoomIndex);
  computeWormGeometry();
  wormStage.classList.add("is-zoomed");
  prewarmWormZoomNeighbors(zoomIndex);
  zoomSource.then((source) => {
    commitWormZoomSource(source, zoomStage, zoomMedia, zoomIndex);
  });
  wormReset.hidden = false;
  wormZoomTrigger.disabled = true;
  clearTimeout(wormReadyTimer);
  wormReadyTimer = window.setTimeout(() => {
    wormCompare.hidden = false;
    wormCompare.classList.add("is-ready");
    wormStage.classList.add("is-ready");
    requestWormLensRender(280);
    if (!reducedMotion) animateWormComparison(58);
    else updateWormComparison(58);
  }, reducedMotion ? 0 : 900);
  clearTimeout(wormRasterTimer);
}

function resetWormView({ waitForZoom = false } = {}) {
  resetWormLensVertical();
  invalidateWormLensGeometry(1200);
  clearTimeout(wormReadyTimer);
  clearTimeout(wormRasterTimer);
  clearTimeout(wormResetTimer);
  clearTimeout(wormFadeTimer);
  cancelAnimationFrame(wormAnimationFrame);

  if (waitForZoom && wormStage.classList.contains("is-zoomed")) {
    wormKey.hidden = true;
    wormCompare.classList.remove("is-ready");
    wormStage.classList.remove("is-ready", "is-complete");
    wormStage.classList.remove("is-zoom-raster-ready");
    wormStage.classList.add("is-resetting");
    wormZoomTrigger.disabled = true;
    wormStage.classList.remove("is-zoomed");
    wormFadeTimer = window.setTimeout(() => {
      wormCompare.hidden = true;
      wormCompare.classList.remove("is-webgl-lens");
      updateWormComparison(0);
    }, reducedMotion ? 0 : 220);
    wormResetTimer = window.setTimeout(() => {
      wormStage.classList.remove("is-resetting");
      wormZoomTrigger.disabled = false;
      wormReset.hidden = true;
    }, reducedMotion ? 0 : 1050);
    return;
  }

  wormStage.classList.remove("is-ready", "is-resetting", "is-zoomed", "is-zoom-raster-ready");
  wormCompare.classList.remove("is-ready");
  wormCompare.hidden = true;
  wormCompare.classList.remove("is-webgl-lens");
  updateWormComparison(0);
  wormZoomTrigger.disabled = false;
  wormReset.hidden = true;
}

function attachProjectInteractions() {
  projectIndex.querySelectorAll(".project-row").forEach((row) => {
    const index = Number(row.dataset.projectIndex);
    row.addEventListener("click", (event) => {
      if (event.target.closest(".project-repo-link")) return;
      setActiveProject(index, { userInitiated: true, updateHistory: true });
    });
    row.addEventListener("pointerenter", (event) => {
      if (event.pointerType === "pen") row.classList.add("is-pen-hover");
    });
    row.addEventListener("pointerleave", (event) => {
      if (event.pointerType === "pen") row.classList.remove("is-pen-hover");
    });
  });
}

function fitCanvas(canvas) {
  const rect = canvas.getBoundingClientRect();
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const width = Math.max(1, Math.round(rect.width * dpr));
  const height = Math.max(1, Math.round(rect.height * dpr));

  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width;
    canvas.height = height;
  }

  return { width, height, dpr };
}

let heroReticle;

function positionReticle(x, y, dpr) {
  const opacity = heroPrecisionPointer && heroPointerPresence >= 0.025 ? heroPointerPresence : 0;
  if (!opacity) {
    if (heroReticle && !heroReticle.hidden) heroReticle.hidden = true;
    return;
  }
  if (!heroReticle) {
    heroReticle = document.createElement("canvas");
    heroReticle.className = "hero-canvas";
    heroReticle.setAttribute("aria-hidden", "true");
    heroReticle.style.cssText = "width:300px;height:300px;will-change:transform,opacity";
    heroCanvas.after(heroReticle);
  }
  const pixels = Math.round(300 * dpr);
  if (heroReticle.height !== pixels || heroReticle.width !== pixels) {
    heroReticle.width = heroReticle.height = pixels;
    drawHeroSampler(heroReticle.getContext("2d"), pixels / 2, pixels / 2, pixels / 300);
  }
  if (heroReticle.hidden) heroReticle.hidden = false;
  heroReticle.style.transform = `translate3d(${x - 150}px,${y - 150}px,0)`;
  heroReticle.style.opacity = opacity;
}

function drawHeroSampler(ctx, pointerX, pointerY, dpr) {
  const glowRadius = 150 * dpr;
  const glow = ctx.createRadialGradient(pointerX, pointerY, 0, pointerX, pointerY, glowRadius);
  glow.addColorStop(0, "rgba(200,255,55,0.055)");
  glow.addColorStop(0.35, "rgba(78,126,255,0.032)");
  glow.addColorStop(1, "rgba(10,10,10,0)");

  ctx.save();
  ctx.globalCompositeOperation = "screen";
  ctx.fillStyle = glow;
  ctx.fillRect(pointerX - glowRadius, pointerY - glowRadius, glowRadius * 2, glowRadius * 2);
  ctx.lineWidth = 0.75 * dpr;
  ctx.strokeStyle = "rgba(200,255,55,0.6)";
  ctx.beginPath();
  ctx.arc(pointerX, pointerY, 34 * dpr, -0.82, 0.72);
  ctx.moveTo(
    pointerX + Math.cos(2.32) * 34 * dpr,
    pointerY + Math.sin(2.32) * 34 * dpr,
  );
  ctx.arc(pointerX, pointerY, 34 * dpr, 2.32, 3.86);
  ctx.stroke();

  // Encode the gaps in the path instead of relying on native dashed arc strokes.
  const radius = 52 * dpr;
  const circumference = Math.PI * 2 * radius;
  const path = new Path2D();
  for (let distance = 0; distance < circumference; distance += 9 * dpr) {
    const startAngle = distance / radius;
    const endAngle = Math.min(distance + 2 * dpr, circumference) / radius;
    path.moveTo(radius * Math.cos(startAngle), radius * Math.sin(startAngle));
    path.arc(0, 0, radius, startAngle, endAngle);
  }

  ctx.save();
  ctx.translate(pointerX, pointerY);
  ctx.strokeStyle = "rgba(244,243,238,0.4)";
  ctx.stroke(path);
  ctx.restore();

  const tickInner = 40 * dpr;
  const tickOuter = 47 * dpr;
  ctx.strokeStyle = "rgba(200,255,55,0.72)";
  ctx.beginPath();
  ctx.moveTo(pointerX - tickOuter, pointerY);
  ctx.lineTo(pointerX - tickInner, pointerY);
  ctx.moveTo(pointerX + tickInner, pointerY);
  ctx.lineTo(pointerX + tickOuter, pointerY);
  ctx.moveTo(pointerX, pointerY - tickOuter);
  ctx.lineTo(pointerX, pointerY - tickInner);
  ctx.moveTo(pointerX, pointerY + tickInner);
  ctx.lineTo(pointerX, pointerY + tickOuter);
  ctx.stroke();
  ctx.restore();
}

const heroBrand = document.querySelector(".brand");
const homeLabel = heroBrand.getAttribute("aria-label");
const previewHero = import.meta.env.DEV ? new URLSearchParams(location.search).get("hero") : null;
let heroIndex = heroes.findIndex(scene => scene.id === previewHero);
if (heroIndex < 0) heroIndex = scheduledHeroIndex();
let currentHero;
let pendingHero = 0;
let finishFade;

function removeHeroCanvas(canvas, gpu) {
  canvas.remove();
  if (gpu) canvas.getContext("webgl2")?.getExtension("WEBGL_lose_context")?.loseContext();
}

async function selectHero(index) {
  const request = ++pendingHero;
  const { id, load } = heroes[index];
  if (currentHero?.id === id) return;
  let scene;
  try {
    scene = await load();
  } catch (error) {
    if (request !== pendingHero) return;
    console.warn("Could not load hero:", id, error);
    if (currentHero) heroIndex = currentHero.index;
    return;
  }
  if (request !== pendingHero) return;

  finishFade?.();
  const previous = currentHero;
  const outgoing = heroCanvas;
  if (previous) {
    // Each canvas can have only one context type. Leave the outgoing frame
    // in place until the next scene has drawn, without running two loops.
    heroCanvas = outgoing.cloneNode(false);
    outgoing.removeAttribute("id");
    outgoing.after(heroCanvas);
  }
  currentHero = { index, id, scene, elapsed: 0 };
  heroCanvas.dataset.hero = id;
  drawHero(performance.now());
  requestAmbientRender();

  if (!previous) return;
  if (reducedMotion) {
    removeHeroCanvas(outgoing, previous.gpu);
    return;
  }
  const timing = { duration: 260, easing: "ease-in-out" };
  const fadeOut = outgoing.animate({ opacity: [1, 0] }, timing);
  const fadeIn = heroCanvas.animate({ opacity: [0, 1] }, timing);
  finishFade = () => {
    fadeOut.onfinish = null;
    fadeOut.cancel();
    fadeIn.cancel();
    removeHeroCanvas(outgoing, previous.gpu);
    finishFade = null;
  };
  fadeOut.onfinish = finishFade;
}

heroBrand.addEventListener("click", event => {
  if (window.scrollY > 1 || event.button || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
  event.preventDefault();
  heroIndex = (heroIndex + 1) % heroes.length;
  selectHero(heroIndex);
});

function fallbackToCanvas(event) {
  if (event && event.target !== heroCanvas) return;
  const replacement = heroCanvas.cloneNode(false);
  heroCanvas.replaceWith(replacement);
  heroCanvas = replacement;
  currentHero.gpu = null;
  requestAmbientRender();
}

function drawHero(time) {
  if (!currentHero) return;
  const { scene, id } = currentHero;
  const width = hero.clientWidth;
  const height = hero.clientHeight;
  const { offsetWidth: w, offsetHeight: h, offsetLeft: x, offsetTop: y } = heroField;
  const spaceAboveCopy = w > width * 0.6 ? heroCopy.offsetTop - y : h;
  const frame = heroFrame(id, w, h, width, spaceAboveCopy);
  const centreX = x + w * 0.5 + (frame.offsetX ?? 0);
  const centreY = y + h * 0.5 + (frame.offsetY ?? 0);
  const { size } = frame;
  if (!size || !h) return;
  const left = Math.max(0, Math.floor(centreX - frame.left));
  const right = Math.min(width, Math.ceil(centreX + frame.right));
  const top = Math.max(0, Math.floor(centreY - frame.top));
  const bottom = Math.min(height, Math.ceil(centreY + frame.bottom));
  const dpr = heroPixelRatio(id, window.devicePixelRatio || 1, right - left, bottom - top);
  const pixelsX = Math.round((right - left) * dpr);
  const pixelsY = Math.round((bottom - top) * dpr);
  if (heroCanvas.width !== pixelsX || heroCanvas.height !== pixelsY) {
    heroCanvas.width = pixelsX;
    heroCanvas.height = pixelsY;
  }
  const bounds = `inset:${top}px auto auto ${left}px;width:${right - left}px;height:${bottom - top}px`;
  if (currentHero.bounds !== bounds) {
    heroCanvas.style.cssText = bounds;
    currentHero.bounds = bounds;
  }
  if (scene.createGPU && currentHero.gpu === undefined) {
    try {
      currentHero.gpu = scene.createGPU(heroCanvas);
      if (currentHero.gpu) heroCanvas.addEventListener("webglcontextlost", fallbackToCanvas, { once: true });
    } catch (error) {
      console.warn(id, "is using Canvas 2D", error);
      fallbackToCanvas();
    }
  }
  // The reticle fades where the pointer left.
  const dt = Math.max(0, Math.min(50, time - lastHeroFrame));
  lastHeroFrame = time;
  const smoothing = reducedMotion || heroPointerPresence < 0.025 ? 1 : 1 - Math.exp(-dt / 76);
  heroPointerSmooth.x += (heroPointer.x - heroPointerSmooth.x) * smoothing;
  heroPointerSmooth.y += (heroPointer.y - heroPointerSmooth.y) * smoothing;
  const pointerTarget = heroPointerInside ? 1 : 0;
  heroPointerPresence += (pointerTarget - heroPointerPresence) * (reducedMotion ? 1 : 1 - Math.exp(-dt / 125));
  const pointerX = heroPointerSmooth.x * width;
  const pointerY = heroPointerSmooth.y * height;
  const seconds = reducedMotion ? 0 : dt / 1000;
  const originX = centreX - left, originY = centreY - top;
  if (scene.createGPU) {
    const dx = pointerX - centreX, dy = pointerY - centreY;
    if (id === "flow-gpu") {
      scene.drawField(heroCanvas, size, frame.height, dx, dy, heroPointerInside, seconds,
        originX, originY, dpr, currentHero.gpu);
    } else {
      scene.drawField(heroCanvas, size, dx, dy, heroPointerInside, seconds,
        originX, originY, dpr, currentHero.gpu, frame.spread);
    }
  } else {
    // These scenes smooth their own pointer in normalised scene coordinates.
    const dx = (heroPointer.x * width - centreX) / size;
    const dy = (heroPointer.y * height - centreY) / size;
    const ctx = heroCanvas.getContext("2d");
    ctx.clearRect(0, 0, heroCanvas.width, heroCanvas.height);
    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.translate(originX, originY);
    currentHero.elapsed += seconds;
    scene.drawField(ctx, size, currentHero.elapsed, dx, dy, dpr, heroPointerInside, seconds);
    ctx.restore();
  }
  positionReticle(pointerX, pointerY, Math.min(dpr, 2));
}

function drawProjectScene(time) {
  if (projectCanvas.hidden) return;

  const ctx = projectCanvas.getContext("2d");
  const { width, height, dpr } = fitCanvas(projectCanvas);
  const scene = projects[activeProject]?.scene ?? 0;
  const t = reducedMotion ? 0 : time * 0.001;
  const px = stagePointer.x * width;
  const py = stagePointer.y * height;

  ctx.clearRect(0, 0, width, height);

  if (scene === 0) {
    ctx.fillStyle = "#0a0a0a";
    ctx.fillRect(0, 0, width, height);
    ctx.strokeStyle = "#c8ff37";
    ctx.lineWidth = 2 * dpr;
    const size = Math.min(width, height) * 0.7;
    for (let i = 0; i < 8; i += 1) {
      const inset = i * size * 0.065 + Math.sin(t + i) * 8 * dpr;
      const offsetX = (px - width / 2) * (i / 8) * 0.05;
      const offsetY = (py - height / 2) * (i / 8) * 0.05;
      ctx.strokeRect((width - size) / 2 + inset + offsetX, (height - size) / 2 + inset + offsetY, size - inset * 2, size - inset * 2);
    }
  } else if (scene === 1) {
    ctx.fillStyle = "#08130f";
    ctx.fillRect(0, 0, width, height);

    const projectPitch = (x, y) => {
      const left = width * (0.16 - y * 0.24);
      const right = width * (0.84 + y * 0.24);
      return {
        x: left + x * (right - left),
        y: height * (0.12 + y * 0.76),
        scale: 0.58 + y * 0.72,
      };
    };
    const pitchCorners = [projectPitch(0, 0), projectPitch(1, 0), projectPitch(1, 1), projectPitch(0, 1)];
    ctx.beginPath();
    pitchCorners.forEach((point, index) => index ? ctx.lineTo(point.x, point.y) : ctx.moveTo(point.x, point.y));
    ctx.closePath();
    ctx.fillStyle = "#163e2d";
    ctx.fill();
    ctx.strokeStyle = "rgba(244,243,238,.72)";
    ctx.lineWidth = dpr;
    ctx.stroke();

    const halfwayTop = projectPitch(0.5, 0);
    const halfwayBottom = projectPitch(0.5, 1);
    ctx.beginPath();
    ctx.moveTo(halfwayTop.x, halfwayTop.y);
    ctx.lineTo(halfwayBottom.x, halfwayBottom.y);
    ctx.strokeStyle = "rgba(244,243,238,.45)";
    ctx.stroke();

    const progress = reducedMotion ? 0.525 : (Math.sin(t * 0.42) + 1) / 2;
    const pitchToNormal = ([x, y]) => [(x + 52.5) / 105, (y + 34) / 68];
    touchlineTracks.forEach((track) => {
      const cursor = progress * (track.points.length - 1);
      const start = Math.floor(cursor);
      const end = Math.min(track.points.length - 1, start + 1);
      const blend = cursor - start;
      const position = pitchToNormal([
        track.points[start][0] + (track.points[end][0] - track.points[start][0]) * blend,
        track.points[start][1] + (track.points[end][1] - track.points[start][1]) * blend,
      ]);
      const point = projectPitch(...position);
      const markerWidth = 12 * dpr * point.scale;
      const markerHeight = 18 * dpr * point.scale;

      ctx.fillStyle = "rgba(8,19,15,.78)";
      ctx.fillRect(point.x - markerWidth / 2, point.y - markerHeight, markerWidth, markerHeight);
      ctx.strokeStyle = "#f4f3ee";
      ctx.strokeRect(point.x - markerWidth / 2, point.y - markerHeight, markerWidth, markerHeight);
      ctx.fillStyle = "#c8ff37";
      ctx.font = `${Math.max(7, 7 * dpr)}px Consolas, monospace`;
      ctx.textAlign = "center";
      ctx.fillText(String(track.id).padStart(2, "0"), point.x, point.y - markerHeight - 3 * dpr);
    });

    ctx.fillStyle = "rgba(8,19,15,.82)";
    ctx.fillRect(14 * dpr, 14 * dpr, 230 * dpr, 28 * dpr);
    ctx.fillStyle = "#c8ff37";
    ctx.font = `${10 * dpr}px Consolas, monospace`;
    ctx.textAlign = "left";
    ctx.fillText("TOUCHLINE / METRIC PROJECTION", 24 * dpr, 33 * dpr);
  } else if (scene === 2) {
    ctx.fillStyle = "#f04438";
    ctx.fillRect(0, 0, width, height);
    ctx.strokeStyle = "#0a0a0a";
    ctx.lineWidth = 5 * dpr;
    ctx.beginPath();
    for (let x = 0; x <= width; x += 6 * dpr) {
      const y = height / 2 + Math.sin(x * 0.012 / dpr + t * 2.1) * height * 0.18 + (py - height / 2) * 0.14;
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
    ctx.fillStyle = "#f4f3ee";
    for (let i = 0; i < 6; i += 1) {
      const x = width * (0.12 + i * 0.15);
      const y = height / 2 + Math.sin(x * 0.012 / dpr + t * 2.1) * height * 0.18 + (py - height / 2) * 0.14;
      ctx.beginPath();
      ctx.arc(x, y, 12 * dpr, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    ctx.fillStyle = "#ffd522";
    ctx.fillRect(0, 0, width, height);
    const columns = 6;
    const rows = 5;
    const cellW = width / columns;
    const cellH = height / rows;
    for (let row = 0; row < rows; row += 1) {
      for (let column = 0; column < columns; column += 1) {
        const phase = Math.sin(t * 1.4 + row * 0.8 + column * 0.6);
        const scale = 0.2 + (phase + 1) * 0.32;
        const w = cellW * scale;
        const h = cellH * scale;
        ctx.fillStyle = (row + column) % 3 === 0 ? "#1847d7" : "#0a0a0a";
        ctx.fillRect(column * cellW + (cellW - w) / 2, row * cellH + (cellH - h) / 2, w, h);
      }
    }
  }
}

function drawReplay() {
  if (!replayStage || replayStage.closest("[hidden]")) return;
  const ctx = replayCanvas.getContext("2d");
  const { width, height, dpr } = fitCanvas(replayCanvas);
  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = "#08130f";
  ctx.fillRect(0, 0, width, height);

  const project = (x, y) => {
    if (replayMode === "overhead") {
      return { x: width * (0.08 + x * 0.84), y: height * (0.1 + y * 0.76), scale: 1 };
    }
    const left = width * (0.16 - y * 0.24);
    const right = width * (0.84 + y * 0.24);
    return {
      x: left + x * (right - left),
      y: height * (0.13 + y * 0.73),
      scale: 0.58 + y * 0.72,
    };
  };

  const pitchCorners = [project(0, 0), project(1, 0), project(1, 1), project(0, 1)];
  ctx.beginPath();
  pitchCorners.forEach((point, index) => index ? ctx.lineTo(point.x, point.y) : ctx.moveTo(point.x, point.y));
  ctx.closePath();
  ctx.fillStyle = "#163e2d";
  ctx.fill();
  ctx.strokeStyle = "rgba(244,243,238,.7)";
  ctx.lineWidth = dpr;
  ctx.stroke();

  const pitchLine = (points, close = false) => {
    ctx.beginPath();
    points.map(([x, y]) => project(x, y)).forEach((point, index) => index ? ctx.lineTo(point.x, point.y) : ctx.moveTo(point.x, point.y));
    if (close) ctx.closePath();
    ctx.stroke();
  };
  ctx.strokeStyle = "rgba(244,243,238,.44)";
  pitchLine([[0.5, 0], [0.5, 1]]);
  pitchLine([[0.78, 0.22], [1, 0.22], [1, 0.78], [0.78, 0.78]], true);
  pitchLine([[0.9, 0.38], [1, 0.38], [1, 0.62], [0.9, 0.62]], true);
  const centre = project(0.5, 0.5);
  ctx.beginPath();
  ctx.ellipse(centre.x, centre.y, 0.075 * width, 0.075 * height * (replayMode === "overhead" ? 1 : 0.52), 0, 0, Math.PI * 2);
  ctx.stroke();

  const pitchToNormal = ([x, y]) => [(x + 52.5) / 105, (y + 34) / 68];
  const positionAt = (track, amount) => {
    const cursor = amount * (track.points.length - 1);
    const start = Math.floor(cursor);
    const end = Math.min(track.points.length - 1, start + 1);
    const blend = cursor - start;
    return pitchToNormal([
      track.points[start][0] + (track.points[end][0] - track.points[start][0]) * blend,
      track.points[start][1] + (track.points[end][1] - track.points[start][1]) * blend,
    ]);
  };

  touchlineTracks.forEach((track) => {
    const currentCursor = replayProgress * (track.points.length - 1);
    ctx.beginPath();
    for (let step = 0; step <= Math.ceil(currentCursor); step += 1) {
      const amount = Math.min(replayProgress, step / (track.points.length - 1));
      const point = project(...positionAt(track, amount));
      if (step === 0) ctx.moveTo(point.x, point.y); else ctx.lineTo(point.x, point.y);
    }
    const current = project(...positionAt(track, replayProgress));
    ctx.lineTo(current.x, current.y);
    ctx.strokeStyle = "rgba(240,68,56,.48)";
    ctx.lineWidth = 1.2 * dpr;
    ctx.stroke();

    const markerWidth = 13 * dpr * current.scale;
    const markerHeight = 19 * dpr * current.scale;
    ctx.fillStyle = "rgba(8,19,15,.72)";
    ctx.fillRect(current.x - markerWidth / 2, current.y - markerHeight, markerWidth, markerHeight);
    ctx.strokeStyle = "#f4f3ee";
    ctx.lineWidth = dpr;
    ctx.strokeRect(current.x - markerWidth / 2, current.y - markerHeight, markerWidth, markerHeight);
    ctx.fillStyle = "#c8ff37";
    ctx.font = `${Math.max(7, 7 * dpr)}px Consolas, monospace`;
    ctx.textAlign = "center";
    ctx.fillText(String(track.id).padStart(2, "0"), current.x, current.y - markerHeight - 3 * dpr);
  });
}

function animate(time) {
  ambientAnimationFrame = 0;
  if (document.hidden) return;
  // In portrait the footer of the intro can remain visible long after its
  // artwork has left the screen. Keep the pointer usable over that footer.
  const drawIntro = heroIsVisible && (heroFieldInView ||
    (heroPrecisionPointer && (heroPointerInside || heroPointerPresence >= 0.025)));
  if (drawIntro || reducedMotion) drawHero(time);
  if (projectIsVisible) {
    drawProjectScene(time);
    drawReplay();
  }
  if (!reducedMotion && (drawIntro
      || (projectIsVisible && (!projectCanvas.hidden || (replayStage && !replayStage.closest("[hidden]")))))) {
    requestAmbientRender();
  }
}

function requestAmbientRender() {
  if (!ambientAnimationFrame && !document.hidden
      && (heroIsVisible || projectIsVisible)) {
    ambientAnimationFrame = requestAnimationFrame(animate);
  }
}

function pointerPosition(event, element) {
  const rect = element.getBoundingClientRect();
  return {
    x: Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width)),
    y: Math.max(0, Math.min(1, (event.clientY - rect.top) / rect.height)),
  };
}

const londonTime = document.querySelector("#london-time");
const londonClock = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Europe/London", hour: "2-digit", minute: "2-digit",
});
let clockTimer;
function updateClock() {
  clearTimeout(clockTimer);
  if (document.hidden) return;
  const now = new Date();
  londonTime.dateTime = now.toISOString();
  londonTime.textContent = londonClock.format(now);
  clockTimer = setTimeout(updateClock, 60000 - now.getTime() % 60000);
}
updateClock();
document.addEventListener("visibilitychange", updateClock);

const scrollProgress = document.querySelector("#scroll-progress");

function updateHeader(scrollY = window.scrollY, scrollable = document.documentElement.scrollHeight - window.innerHeight) {
  header.classList.toggle("is-scrolled", scrollY > 24);
  const label = scrollY <= 1 ? "Show next hero" : homeLabel;
  if (heroBrand.getAttribute("aria-label") !== label) {
    heroBrand.setAttribute("aria-label", label);
    heroBrand.title = label;
  }

  if (scrollProgress) {
    const ratio = scrollable > 0 ? scrollY / scrollable : 0;
    scrollProgress.style.transform = `scaleX(${Math.max(0, Math.min(1, ratio))})`;
  }
}

function queueViewportUpdate(flags = 1) {
  viewportUpdateFlags |= flags;
  if (viewportUpdateFrame) return;
  viewportUpdateFrame = requestAnimationFrame(() => {
    viewportUpdateFrame = 0;
    const pending = viewportUpdateFlags;
    viewportUpdateFlags = 0;
    const scrollY = window.scrollY;
    const scrollable = document.documentElement.scrollHeight - window.innerHeight;
    const marker = Math.min(180, Math.max(96, window.innerHeight * 0.22));
    // A short final section can't reach the usual marker, even at full scroll.
    const atEnd = scrollable > 0 && scrollY >= scrollable - 2;
    const activeSection = atEnd ? activeNavSections.at(-1) : activeNavSections.find((section) => {
      const bounds = section.getBoundingClientRect();
      return bounds.top <= marker && bounds.bottom > marker;
    });

    // Read section geometry before changing the header or active link styles.
    updateHeader(scrollY, scrollable);
    activeNavLinks.forEach((link) => {
      const active = link.dataset.nav === activeSection?.id;
      if (link.classList.contains("is-active") === active) return;
      link.classList.toggle("is-active", active);
      if (active) link.setAttribute("aria-current", "location");
      else link.removeAttribute("aria-current");
    });
    if (pending & 1) suspendWormLensForScroll();
    if (pending & 2) {
      invalidateWormLensGeometry(80);
      syncProjectDescriptionHeights();
      syncProjectEvidenceHeight();
      syncMetricNotePointers();
      if (wormStage.classList.contains("is-zoomed")) computeWormGeometry();
      else requestWormLensRender();
      if (reducedMotion) requestAmbientRender();
    }
  });
}

function initScrollReveal() {
  const revealItems = [...document.querySelectorAll("[data-reveal]")];
  if (reducedMotion || !("IntersectionObserver" in window)) {
    revealItems.forEach((item) => item.classList.add("is-visible"));
    return;
  }

  document.documentElement.classList.add("reveal-ready");

  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-visible");
          observer.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.16, rootMargin: "0px 0px -8% 0px" },
  );

  revealItems.forEach((item) => observer.observe(item));

  // Safety net: never let content stay stuck hidden if the observer
  // fails to fire for any reason.
  window.setTimeout(() => {
    revealItems.forEach((item) => item.classList.add("is-visible"));
  }, 2600);
}

function initActiveNav() {
  activeNavLinks = [...document.querySelectorAll("[data-nav]")];
  activeNavSections = activeNavLinks
    .map((link) => document.querySelector(`#${link.dataset.nav}`))
    .filter(Boolean);
  queueViewportUpdate(0);
}

function initMagnetic() {
  if (reducedMotion) return;
  document.querySelectorAll("[data-magnetic]").forEach((element) => {
    const isBrand = element.classList.contains("brand");
    const isContactMail = element.classList.contains("contact-mail");
    const strength = Number(element.dataset.magnetic) || (isBrand ? 0.25 : 0.34);
    const horizontalStrength = isContactMail ? 0.08 : strength;
    const verticalStrength = isContactMail ? 0.22 : strength;
    let origin = null;
    element.addEventListener("pointerenter", (event) => {
      if (event.pointerType === "touch") return;
      const rect = element.getBoundingClientRect();
      origin = {
        x: rect.left + rect.width / 2,
        y: rect.top + rect.height / 2,
      };
    });
    element.addEventListener("pointermove", (event) => {
      if (event.pointerType === "touch") return;
      if (!origin) {
        const rect = element.getBoundingClientRect();
        origin = {
          x: rect.left + rect.width / 2,
          y: rect.top + rect.height / 2,
        };
      }
      const moveX = (event.clientX - origin.x) * horizontalStrength;
      const moveY = (event.clientY - origin.y) * verticalStrength;
      element.style.transform = `translate(${moveX}px, ${moveY}px)`;
    });
    element.addEventListener("pointerleave", () => {
      origin = null;
      element.style.transform = "";
    });
    element.addEventListener("pointercancel", () => {
      origin = null;
      element.style.transform = "";
    });
  });
}

function initScramble() {
  const elements = [...document.querySelectorAll("[data-scramble]")];
  if (!elements.length || reducedMotion || !("IntersectionObserver" in window)) return;

  const glyphs = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789/#*<>";
  let previousScrollY = window.scrollY;
  let scrollDirection = 1;

  window.addEventListener("scroll", () => {
    const currentScrollY = window.scrollY;
    if (Math.abs(currentScrollY - previousScrollY) > 1) {
      scrollDirection = currentScrollY > previousScrollY ? 1 : -1;
      previousScrollY = currentScrollY;
    }
  }, { passive: true });

  const run = (element, direction) => {
    const finalText = element.textContent;
    const wordParts = finalText.match(/\s*\S+/g) || [finalText];
    const resolvesFromEnd = direction < 0;
    const final = document.createElement("span");
    const live = document.createElement("span");
    final.className = "scramble-final";
    live.className = "scramble-live";
    live.setAttribute("aria-hidden", "true");

    const createWords = (container) =>
      wordParts.map((part) => {
        const word = document.createElement("span");
        word.className = "scramble-word";
        word.textContent = part;
        container.append(word);
        return word;
      });

    createWords(final);
    const liveWords = createWords(live);
    element.setAttribute("aria-label", finalText);
    element.replaceChildren(final, live);

    let progress = 0;
    const id = window.setInterval(() => {
      progress += 1;
      let offset = 0;
      liveWords.forEach((word, wordIndex) => {
        const part = wordParts[wordIndex];
        let output = "";
        for (let i = 0; i < part.length; i += 1) {
          const character = part[i];
          if (/\s/.test(character)) {
            output += character;
          } else if (
            resolvesFromEnd
              ? offset + i >= finalText.length - progress
              : offset + i < progress
          ) {
            output += character;
          } else {
            output += glyphs[Math.floor(Math.random() * glyphs.length)];
          }
        }
        word.textContent = output;
        offset += part.length;
      });
      if (progress >= finalText.length) {
        window.clearInterval(id);
        final.classList.add("is-visible");
        live.remove();
      }
    }, 28);
  };

  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        run(entry.target, scrollDirection);
        observer.unobserve(entry.target);
      });
    },
    { threshold: 0.6 },
  );
  elements.forEach((element) => observer.observe(element));
}

renderProjects();
attachProjectInteractions();
const initialProjectIndex = projectIndexFromHash();
setActiveProject(initialProjectIndex >= 0 ? initialProjectIndex : 0);
updateHeader();
initScrollReveal();
initActiveNav();
initMagnetic();
initScramble();

const heroPainted = new Promise((resolve) => {
  const afterPaint = () => requestAnimationFrame(() => requestAnimationFrame(resolve));
  if (document.body.classList.contains("is-loaded")) afterPaint();
  else window.addEventListener("portfolio:hero-ready", afterPaint, { once: true });
});
selectHero(heroIndex);
heroPainted.then(requestAmbientRender);
// Do not let the dynamically loaded annotation script extend the initial
// document's load event. Neither model bytes nor demo data gate the hero.
const openingLoaded = document.readyState === "complete" ? Promise.resolve()
  : new Promise(resolve => window.addEventListener("load", resolve, { once: true }));
Promise.all([heroPainted, document.fonts?.ready, openingLoaded]).then(async () => {
  // Let the revision-aware cache take control first when it can do so quickly.
  // This is background-only and bounded; it never holds the opening screen.
  if (!import.meta.env.DEV) await settleWithin(registerStreamlineWorker().catch(() => {}), 750);
  startPreviewPreloading();
});

if ("IntersectionObserver" in window) {
  const previewApproachObserver = new IntersectionObserver(([entry], observer) => {
    if (!entry.isIntersecting) return;
    previewApproached = true;
    if (previewAssets.conserveData) warmAllPreviewAssets();
    observer.disconnect();
  }, { rootMargin: previewAssets.conserveData ? "0px" : "300px 0px" });
  previewApproachObserver.observe(projectStage);
}

const warmWormWhenApproached = () => {
  const warm = () => {
    ensureWormReady()
      .then(() => projectIsVisible ? prewarmWormLensFrame(activeWormImage) : undefined)
      .catch((error) => console.warn(error));
  };

  // The first project can be prepared ahead of scrolling without competing
  // with the opening font and first hero paint. Clicking a demo bypasses this.
  heroPainted.then(() => document.fonts?.ready).then(() => {
    if ("requestIdleCallback" in window) {
      window.requestIdleCallback(warm, { timeout: 1200 });
    } else {
      window.setTimeout(warm, 0);
    }
  });
};
if ("IntersectionObserver" in window) {
  const wormWarmObserver = new IntersectionObserver(
    ([entry], observer) => {
      if (!entry.isIntersecting) return;
      warmWormWhenApproached();
      observer.disconnect();
    },
    { rootMargin: "250px 0px" },
  );
  wormWarmObserver.observe(projectStage);
} else {
  window.setTimeout(warmWormWhenApproached, 1200);
}

const registerWorkerWhenIdle = () => registerStreamlineWorker().catch((error) => console.warn(error));
heroPainted.then(() => {
  if ("requestIdleCallback" in window) {
    window.requestIdleCallback(registerWorkerWhenIdle, { timeout: 3000 });
  } else {
    window.setTimeout(registerWorkerWhenIdle, 1200);
  }
});

if ("IntersectionObserver" in window) {
  const heroVisibilityObserver = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (entry.target === hero) heroIsVisible = entry.isIntersecting;
        if (entry.target === heroField) heroFieldInView = entry.isIntersecting;
      }
      if (heroIsVisible) requestAmbientRender();
    },
    // Allow for traces and glow that extend below the interaction field.
    { rootMargin: "96px 0px 0px" },
  );
  heroVisibilityObserver.observe(hero);
  heroVisibilityObserver.observe(heroField);

  const projectVisibilityObserver = new IntersectionObserver((entries) => {
    // A fast scroll can queue both an exit and re-entry before delivery.
    projectIsVisible = entries[entries.length - 1].isIntersecting;
    syncProjectActivity();
  });
  projectVisibilityObserver.observe(projectStage);
}

window.addEventListener("scroll", () => queueViewportUpdate(1), { passive: true });
if ("onscrollend" in window) {
  window.addEventListener("scrollend", resumeWormLensAfterScroll, { passive: true });
}
window.addEventListener("popstate", () => {
  const index = projectIndexFromHash();
  if (index >= 0) setActiveProject(index);
});
window.addEventListener("resize", () => queueViewportUpdate(2));
window.addEventListener("pageshow", () => {
  queueViewportUpdate(0);
  syncProjectActivity();
});
document.addEventListener("visibilitychange", () => {
  if (document.hidden) {
    interactionHaptics.endScrub();
    cancelAnimationFrame(ambientAnimationFrame);
    ambientAnimationFrame = 0;
  }
  syncProjectActivity();
});

new ResizeObserver(() => queueViewportUpdate(0)).observe(document.body);
new ResizeObserver(syncWormLensSize).observe(projectStage);
document.fonts?.ready.then(() => {
  evidenceSizingKey = "";
  queueViewportUpdate(2);
});

function trackHeroPointer(event) {
  if (!event.isPrimary || reducedMotion) return;
  // Allow horizontal touch exploration only over the artwork. Vertical
  // scrolling and pinch zoom are handled natively and cancel this gesture.
  const touch = event.pointerType === "touch";
  if (touch && event.target !== heroField) return;
  heroPrecisionPointer = !touch;
  heroPointerInside = true;
  heroPointer = pointerPosition(event, hero);
  if (!heroFieldInView && heroPrecisionPointer) requestAmbientRender();
}
hero.addEventListener("pointerdown", trackHeroPointer);
hero.addEventListener("pointermove", trackHeroPointer);
function releaseHeroPointer(event) {
  if (!event.isPrimary) return;
  if (event.type === "pointerup" && event.pointerType !== "touch") return;
  heroPointerInside = false;
}
hero.addEventListener("pointerup", releaseHeroPointer);
hero.addEventListener("pointercancel", releaseHeroPointer);
hero.addEventListener("pointerleave", releaseHeroPointer);

projectCanvas.addEventListener("pointermove", (event) => {
  stagePointer = pointerPosition(event, projectCanvas);
});

touchlineSequence.addEventListener("pointerdown", (event) => {
  event.preventDefault();
  stopTouchlinePlayback();
  touchlineScrubPointerId = event.pointerId;
  interactionHaptics.beginScrub(touchlineRequestedFrameIndex, event);
  touchlineSequence.focus({ preventScroll: true });
  touchlineSequence.setPointerCapture(event.pointerId);
  touchlineTimeline.classList.add("is-scrubbing");
  loadTouchlineDemo().then(() => queueTouchlineScrub(event.clientX));
});
touchlineSequence.addEventListener("pointermove", (event) => {
  if (event.pointerId === touchlineScrubPointerId) queueTouchlineScrub(event.clientX);
});
function finishTouchlineScrub(event) {
  if (event.pointerId !== touchlineScrubPointerId) return;
  if (touchlineSequence.hasPointerCapture(event.pointerId)) touchlineSequence.releasePointerCapture(event.pointerId);
  touchlineScrubPointerId = null;
  interactionHaptics.endScrub();
  touchlineTimeline.classList.remove("is-scrubbing");
}
touchlineSequence.addEventListener("pointerup", finishTouchlineScrub);
touchlineSequence.addEventListener("pointercancel", finishTouchlineScrub);
touchlineSequence.addEventListener("lostpointercapture", finishTouchlineScrub);
window.addEventListener("blur", () => interactionHaptics.endScrub());
touchlineSequence.addEventListener("keydown", (event) => {
  const keyActions = {
    ArrowLeft: touchlineRequestedFrameIndex - 1,
    ArrowRight: touchlineRequestedFrameIndex + 1,
    PageUp: touchlineRequestedFrameIndex + 5,
    PageDown: touchlineRequestedFrameIndex - 5,
    Home: 0,
    End: touchlinePreview ? touchlinePreview.frames.length - 1 : 149,
  };
  if (!(event.key in keyActions)) return;
  event.preventDefault();
  stopTouchlinePlayback();
  loadTouchlineDemo().then(() => renderTouchlineFrame(keyActions[event.key]));
});
touchlinePlay.addEventListener("click", toggleTouchlinePlayback);
touchlinePrevious.addEventListener("click", () => {
  stopTouchlinePlayback();
  loadTouchlineDemo().then(() => renderTouchlineFrame(touchlineRequestedFrameIndex - 1));
});
touchlineNext.addEventListener("click", () => {
  stopTouchlinePlayback();
  loadTouchlineDemo().then(() => renderTouchlineFrame(touchlineRequestedFrameIndex + 1));
});

function updateReplay(value) {
  replayProgress = Math.max(0, Math.min(1, value));
  const frame = 1 + Math.round(replayProgress * 49);
  replayFrame.textContent = `${String(frame).padStart(3, "0")} / 050`;
  replayTime.textContent = `T + ${(replayProgress * 2).toFixed(1)} s`;
  replayEvent.textContent = replayProgress < 0.25
    ? "YOLO11m detections"
    : replayProgress < 0.5
      ? "OC-SORT identities"
      : replayProgress < 0.75
        ? "NBJW camera solve"
        : "Metric projection";
  if (reducedMotion) drawReplay();
}

replayModeButtons.forEach((button) => button.addEventListener("click", () => {
  replayMode = button.dataset.replayMode;
  replayModeButtons.forEach((item) => {
    const active = item === button;
    item.classList.toggle("is-active", active);
    item.setAttribute("aria-pressed", String(active));
  });
  if (reducedMotion) drawReplay();
}));
if (replayRange) {
  replayRange.addEventListener("input", () => updateReplay(Number(replayRange.value) / 1000));
  updateReplay(replayProgress);
}

wormZoomTrigger.addEventListener("click", zoomWormView);
wormReset.addEventListener("click", () => resetWormView({ waitForZoom: true }));
wormPrevious.addEventListener("click", event => {
  if (!isWormSwitching) interactionHaptics.tap(event);
  applyWormImage(activeWormImage - 1, -1);
});
wormNext.addEventListener("click", event => {
  if (!isWormSwitching) interactionHaptics.tap(event);
  applyWormImage(activeWormImage + 1, 1);
});
[wormPrevious, wormNext].forEach(bindPreviewButtonFeedback);

function writeWormLensScale(node, value) {
  if (!node) return;
  node.setAttribute("scale", value.toFixed(4));
}

function syncWormLensSize() {
  if (wormLensVerticalMotion.height && (wormLensVerticalMotion.offset || wormLensVerticalMotion.drag)
      && Math.abs(wormComparisonRange.getBoundingClientRect().height - wormLensVerticalMotion.height) > 1) {
    resetWormLensVertical();
  }
  // Use the actual preview width, not a phone/desktop 24px/48px jump. This also
  // accommodates narrow desktop panels and tablet split-screen without a UA rule.
  const rest = Math.min(48, Math.max(28, 14.2222 + projectStage.clientWidth / 22.5));
  if (Math.abs(rest - wormLensSize.rest) < 0.01 && wormCompare.style.getPropertyValue("--worm-lens-size")) return;
  wormLensSize = { rest, extent: rest * 52 / 48 };
  wormCompare.style.setProperty("--worm-lens-size", `${rest.toFixed(3)}px`);
  wormLensFilters.forEach(filter => {
    filter.magnificationNode.closest("filter").querySelectorAll("feImage").forEach(map => {
      map.setAttribute("width", wormLensSize.extent.toFixed(3));
      map.setAttribute("height", wormLensSize.extent.toFixed(3));
    });
  });
  syncWormLensOptics();
  requestWormLensRender(200);
}

function stepWormLensSpring(channel, elapsed) {
  const steps = Math.max(1, Math.ceil(elapsed / (1 / 120)));
  const step = elapsed / steps;

  for (let index = 0; index < steps; index += 1) {
    const acceleration = (channel.target - channel.value) * 250 - channel.velocity * 14;
    channel.velocity += acceleration * step;
    channel.value += channel.velocity * step;
  }
}

function animateWormLensOptics(time) {
  const elapsed = wormLensOpticsPreviousTime
    ? Math.min(0.032, (time - wormLensOpticsPreviousTime) / 1000)
    : 1 / 120;
  wormLensOpticsPreviousTime = time;
  let unsettled = false;

  wormLensFilters.forEach((filter) => {
    stepWormLensSpring(filter.magnification, elapsed);
    stepWormLensSpring(filter.refraction, elapsed);

    [filter.magnification, filter.refraction].forEach((channel) => {
      if (Math.abs(channel.target - channel.value) < 0.001
        && Math.abs(channel.velocity) < 0.001) {
        channel.value = channel.target;
        channel.velocity = 0;
      } else {
        unsettled = true;
      }
    });

    writeWormLensScale(filter.magnificationNode, filter.magnification.value);
    writeWormLensScale(filter.refractionNode, filter.refraction.value);
  });
  requestWormLensRender();

  if (unsettled) {
    wormLensOpticsAnimationFrame = requestAnimationFrame(animateWormLensOptics);
  } else {
    wormLensOpticsAnimationFrame = 0;
    wormLensOpticsPreviousTime = 0;
  }
}

function syncWormLensOptics() {
  const focused = wormComparisonRange.matches(":focus-visible");
  const state = wormCompare.classList.contains("is-dragging")
    ? "pressed"
    : wormCompare.classList.contains("is-near") || focused
      ? "active"
      : "rest";

  wormLensFilters.forEach((filter) => {
    const targets = wormLensOpticalTargets[filter.mode]?.[state];
    if (!targets) return;
    const sizeScale = wormLensSize.rest / (filter.mode === "handset" ? 24 : 48);
    const magnification = targets.magnification * sizeScale;
    const refraction = targets.refraction * sizeScale;
    filter.magnification.target = magnification;
    filter.refraction.target = refraction;

    if (reducedMotion) {
      filter.magnification.value = magnification;
      filter.magnification.velocity = 0;
      filter.refraction.value = refraction;
      filter.refraction.velocity = 0;
      writeWormLensScale(filter.magnificationNode, magnification);
      writeWormLensScale(filter.refractionNode, refraction);
    }
  });

  if (!reducedMotion && !wormLensOpticsAnimationFrame) {
    wormLensOpticsAnimationFrame = requestAnimationFrame(animateWormLensOptics);
  } else if (reducedMotion) {
    requestWormLensRender();
  }
}

function updateWormLensVerticalOffset(offset, renderNow = false) {
  const canRender = !wormLensScrollSuspended && projectIsVisible && !document.hidden;
  const snapshot = renderNow && canRender ? captureWormLensFrame(null, offset) : null;
  wormLensVerticalMotion.offset = offset;
  wormComparisonControl.style.setProperty("--lens-offset-y", `${offset}px`);
  if (renderNow) {
    cancelAnimationFrame(wormLensRenderAnimationFrame);
    wormLensRenderAnimationFrame = 0;
    if (canRender) renderWormLensView(snapshot);
  } else requestWormLensRender();
}

function pauseWormLensVerticalReturn() {
  cancelAnimationFrame(wormLensVerticalMotion.frame);
  wormLensVerticalMotion.frame = 0;
  wormLensVerticalMotion.time = 0;
}

function resetWormLensVertical() {
  pauseWormLensVerticalReturn();
  wormLensVerticalMotion.drag = null;
  wormLensVerticalMotion.velocity = 0;
  if (wormLensVerticalMotion.offset) updateWormLensVerticalOffset(0);
}

function animateWormLensVerticalReturn(time) {
  const motion = wormLensVerticalMotion;
  motion.frame = 0;
  if (motion.drag || wormCompare.hidden || wormLensScrollSuspended || !projectIsVisible || document.hidden) {
    motion.time = 0;
    return;
  }
  const elapsed = motion.time ? Math.min(0.032, (time - motion.time) / 1000) : 1 / 120;
  motion.time = time;
  const next = advanceLensReturn(motion.offset, motion.velocity, elapsed);
  motion.velocity = next.velocity;
  updateWormLensVerticalOffset(next.offset, true);
  if (!next.settled) motion.frame = requestAnimationFrame(animateWormLensVerticalReturn);
  else motion.time = 0;
}

function startWormLensVerticalReturn() {
  const motion = wormLensVerticalMotion;
  if (motion.drag || !motion.offset || motion.frame) return;
  if (reducedMotion) {
    motion.velocity = 0;
    updateWormLensVerticalOffset(0);
    return;
  }
  if (!wormCompare.hidden && !wormLensScrollSuspended && projectIsVisible && !document.hidden) {
    motion.frame = requestAnimationFrame(animateWormLensVerticalReturn);
  }
}

function beginWormLensVerticalDrag(event, bounds) {
  // Capture proximity once, so the lens chasing the pointer cannot change the gain mid-drag.
  const lens = wormComparisonLens.getBoundingClientRect();
  const distance = Math.hypot(event.clientX - lens.left - lens.width / 2,
    event.clientY - lens.top - lens.height / 2);
  const motion = wormLensVerticalMotion;
  pauseWormLensVerticalReturn();
  motion.velocity = 0;
  motion.height = bounds.height;
  const limit = Math.max(0, bounds.height / 2 - wormLensSize.rest * 1.08 / 2 - 4);
  motion.drag = { pointerY: event.clientY, origin: unresistLensDrag(motion.offset, limit), limit, gain: lensDragGain(distance, lens.width) };
}

function updateWormLensVerticalFromPointer(event) {
  const drag = wormLensVerticalMotion.drag;
  if (!drag) return;
  const offset = resistLensDrag(drag.origin + (event.clientY - drag.pointerY) * drag.gain, drag.limit);
  if (offset !== wormLensVerticalMotion.offset) updateWormLensVerticalOffset(offset);
}

function updateSliderProximity(event, bounds = wormComparisonRange.getBoundingClientRect(), force = false) {
  const lineX = bounds.left + bounds.width * (Number(wormComparisonRange.value) / 100);
  const handleY = bounds.top + bounds.height / 2 + wormLensVerticalMotion.offset;
  const horizontalDistance = Math.abs(event.clientX - lineX);
  const handleDistance = Math.hypot(event.clientX - lineX, event.clientY - handleY);
  const inside = event.clientY >= bounds.top && event.clientY <= bounds.bottom;

  const isNear = (inside && horizontalDistance <= 28) || handleDistance <= 28;
  const wasNear = wormCompare.classList.contains("is-near");
  wormCompare.classList.toggle("is-near", isNear);
  if (force || wasNear !== isNear) syncWormLensOptics();
}

function wormSliderValueFromPointer(event, bounds = wormComparisonRange.getBoundingClientRect()) {
  return Math.max(0, Math.min(100, ((event.clientX - bounds.left) / bounds.width) * 100));
}

function updateWormSliderFromPointer(event) {
  const bounds = wormComparisonRange.getBoundingClientRect();
  const value = wormSliderValueFromPointer(event, bounds);
  const time = performance.now();
  const elapsed = Math.max(8, time - wormSliderMotion.time);
  const instantaneousVelocity = ((value - wormSliderMotion.value) / elapsed) * 1000;
  const velocity = wormSliderMotion.velocity * 0.25 + instantaneousVelocity * 0.75;

  wormSliderMotion = {
    ...wormSliderMotion,
    value,
    time,
    velocity,
  };
  updateWormLensVerticalFromPointer(event);
  updateWormComparison(value);
  updateSliderProximity(event, bounds);
}

function penCanStartSliderDrag(event) {
  if (event.pointerType !== "pen") return true;
  // Samsung Chrome can report pressure=0 and buttons=0 on the S Pen's initial
  // contact event. `button === 0` still distinguishes that real pointerdown
  // from hover movement, whose button value is -1.
  return event.button === 0 || event.pressure > 0 || (event.buttons & 1) === 1;
}

wormComparisonRange.addEventListener("pointerdown", (event) => {
  if (wormSliderPointerId !== null) {
    event.preventDefault();
    return;
  }
  if (!penCanStartSliderDrag(event)) {
    event.preventDefault();
    updateSliderProximity(event);
    return;
  }
  event.preventDefault();
  const bounds = wormComparisonRange.getBoundingClientRect();
  beginWormLensVerticalDrag(event, bounds);
  cancelAnimationFrame(wormAnimationFrame);
  wormSliderPointerId = event.pointerId;
  wormComparisonRange.setPointerCapture(event.pointerId);
  wormCompare.classList.add("is-dragging");
  syncWormLensOptics();
  const value = wormSliderValueFromPointer(event, bounds);
  const time = performance.now();
  wormSliderMotion = {
    value,
    time,
    velocity: 0,
    startValue: value,
    startTime: time,
  };
  updateWormComparison(value);
  updateSliderProximity(event, bounds);
});
wormComparisonRange.addEventListener("pointermove", (event) => {
  if (event.pointerId === wormSliderPointerId) {
    // Once contact begins, retain the drag until pointerup/pointercancel.
    // Pressure and `buttons` can momentarily drop to zero on Samsung pens.
    updateWormSliderFromPointer(event);
    return;
  }
  updateSliderProximity(event);
});
wormCompare.addEventListener("pointerleave", () => {
  if (!wormCompare.classList.contains("is-dragging")
      && wormCompare.classList.contains("is-near")) {
    wormCompare.classList.remove("is-near");
    syncWormLensOptics();
  }
});

function finishWormSliderDrag(event, shouldSettle) {
  if (event.pointerId !== wormSliderPointerId) return;
  wormSliderPointerId = null;
  if (wormComparisonRange.hasPointerCapture(event.pointerId)) {
    wormComparisonRange.releasePointerCapture(event.pointerId);
  }
  wormCompare.classList.remove("is-dragging");
  if (Number.isFinite(event.clientX)) updateSliderProximity(event, undefined, true);
  else {
    wormCompare.classList.remove("is-near");
    syncWormLensOptics();
  }
  if (wormLensVerticalMotion.drag) {
    wormLensVerticalMotion.drag = null;
    wormLensVerticalMotion.velocity = 0;
    startWormLensVerticalReturn();
  }
  if (shouldSettle) settleWormComparison();
}

wormComparisonRange.addEventListener("pointerup", (event) => finishWormSliderDrag(event, true));
wormComparisonRange.addEventListener("pointercancel", (event) => finishWormSliderDrag(event, false));
wormComparisonRange.addEventListener("lostpointercapture", (event) => finishWormSliderDrag(event, false));
wormComparisonRange.addEventListener("input", () => {
  if (wormSliderPointerId !== null) return;
  cancelAnimationFrame(wormAnimationFrame);
  const value = Number(wormComparisonRange.value);
  const time = performance.now();
  const elapsed = Math.max(8, time - wormSliderMotion.time);
  const velocity = ((value - wormSliderMotion.value) / elapsed) * 1000;
  wormSliderMotion = {
    value,
    time,
    velocity,
    startValue: value,
    startTime: time,
  };
  updateWormComparison(value);
});
wormComparisonRange.addEventListener("change", () => {
  if (wormSliderPointerId === null) settleWormComparison();
});
wormComparisonRange.addEventListener("focus", syncWormLensOptics);
wormComparisonRange.addEventListener("blur", syncWormLensOptics);
syncWormLensOptics();
