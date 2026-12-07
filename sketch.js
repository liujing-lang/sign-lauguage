/* =====================================================================
   情绪森林 · INNER FOREST
   ---------------------------------------------------------------------
   PART 1  主题与常量（六种情绪配色 / 手势映射）
   PART 2  界面控制（封面、HUD、提示条）
   PART 3  手势识别（MediaPipe GestureRecognizer）
   PART 4  场景绘制（山脊、树线、水面、粒子、手部骨架）
   PART 5  声音与键盘
   ---------------------------------------------------------------------
   需要同目录下有 gesture_recognizer.task；没有时会走线上备份模型。
   ===================================================================== */
 
/* ============================================================
   INNER FOREST · 情绪森林
   PART 1  主题与常量
   PART 2  界面控制
   PART 3  手势识别
   PART 4  场景绘制
   PART 5  声音 / 键盘
   ============================================================ */
 
/* ---------------------- PART 1 · 主题 ---------------------- */
 
const MOODS = [
  {
    key: "calm", name: "平静", emoji: "🌿", tip: "浅浅地呼吸",
    sky: ["#f2f8e6", "#a9cb90", "rgba(255,255,255,.38)"],
    far: "#93b97e", mid: "#71a05b", near: "#3f6a37",
    ground: "#5b8a4c", deep: "#2e4a29",
    accent: "#ffffff", night: false, sun: true,
    pType: "none", chord: [60, 64, 67, 71]
  },
  {
    key: "anger", name: "生气", emoji: "😠", tip: "雷雨将至",
    sky: ["#46527a", "#151c2b", "rgba(150,175,255,.18)"],
    far: "#2c3552", mid: "#232c44", near: "#151c2e",
    ground: "#1b2438", deep: "#0b101a",
    accent: "#ffe9a8", night: false, sun: false,
    pType: "rain", chord: [55, 58, 62, 65]
  },
  {
    key: "joy", name: "高兴", emoji: "😄", tip: "春日暖阳",
    sky: ["#dff0bb", "#ffe0a0", "rgba(255,222,140,.85)"],
    far: "#b3cd83", mid: "#a6c477", near: "#6d9e4e",
    ground: "#86b566", deep: "#4c7040",
    accent: "#fff3bd", night: false, sun: true,
    pType: "pollen", chord: [64, 67, 71, 74]
  },
  {
    key: "fear", name: "害怕", emoji: "😨", tip: "幽暗夜林",
    sky: ["#182430", "#05090e", "rgba(150,175,235,.15)"],
    far: "#1a2a24", mid: "#12201a", near: "#08110c",
    ground: "#101c17", deep: "#050a08",
    accent: "#c6d6ff", night: true, sun: false,
    pType: "fog", chord: [57, 60, 63, 66]
  },
  {
    key: "sad", name: "难过", emoji: "😢", tip: "秋日落叶",
    sky: ["#f0c79b", "#b8654c", "rgba(255,190,130,.5)"],
    far: "#b5815a", mid: "#a06a44", near: "#7a452a",
    ground: "#8f5335", deep: "#57301f",
    accent: "#ffd39a", night: false, sun: true,
    pType: "leaves", chord: [58, 61, 64, 67]
  },
  {
    key: "love", name: "幸福", emoji: "😊", tip: "萤火花海",
    sky: ["#20304f", "#060d1a", "rgba(255,250,190,.22)"],
    far: "#243b3a", mid: "#1a2f2c", near: "#0d1c1a",
    ground: "#14302e", deep: "#06120f",
    accent: "#fffbc8", night: true, sun: false,
    pType: "fireflies", chord: [65, 69, 72, 76]
  }
];
 
const GESTURE_MOOD = {
  Closed_Fist: 1,
  Pointing_Up: 2,
  Open_Palm: 3,
  Victory: 4,
  ILoveYou: 5
};
 
const GESTURE_LABEL = {
  Closed_Fist: "握拳 ✊",
  Open_Palm: "张开手掌 🖐",
  Pointing_Up: "食指向上 ☝️",
  Thumb_Down: "拇指向下 👎",
  Thumb_Up: "拇指向上 👍",
  Victory: "剪刀手 ✌️",
  ILoveYou: "我爱你 🤟"
};
 
const HAND_LINKS = [
  [0,1],[1,2],[2,3],[3,4],
  [0,5],[5,6],[6,7],[7,8],
  [5,9],[9,10],[10,11],[11,12],
  [9,13],[13,14],[14,15],[15,16],
  [13,17],[17,18],[18,19],[19,20],[0,17]
];
 
/* 场景布局（相对画布高度的比例） */
const HORIZON = 0.665;    // 远树线基线
const SHORE = 0.72;       // 岸线 / 水面起点
const FOREGROUND = 0.955; // 前景草线
 
/* ---------------------- 运行时状态 ---------------------- */
 
let video = null;
let recognizer = null;
let hands = [];
let lastVideoTime = -1;
let started = false;
let showCamera = true;
let showInfo = true;
 
let moodIndex = 0;
let targetMood = 0;
let blend = 1;
let lastSwitchTime = 0;
 
const gestureTrack = {};
let treeline = [];
let ridges = [];
let stars = [];
let particles = [];
let paletteCache = { key: "", value: null };
let skyActive = 0;
 
const $ = (s, r = document) => r.querySelector(s);
 
/* ---------------------- PART 2 · 界面控制 ---------------------- */
 
function toast(msg, ms = 2600) {
  const el = $("#toast");
  if (!el) return;
  el.textContent = msg;
  el.classList.add("on");
  clearTimeout(toast._t);
  toast._t = setTimeout(() => el.classList.remove("on"), ms);
}
 
function setBoot(text) {
  const t = $("#bootText");
  if (t && text) t.textContent = text;
}
 
function hideBoot() {
  const el = $("#boot");
  if (el) el.classList.add("done");
}
 
function skyGradient(m) {
  return `radial-gradient(88% 62% at 76% 6%, ${m.sky[2]} 0%, rgba(0,0,0,0) 62%),` +
         `linear-gradient(180deg, ${m.sky[0]} 0%, ${m.sky[1]} 100%)`;
}
 
/* 双层天空交叉淡入：天空由 CSS 铺满全屏，画布只负责景物，不会露白 */
function paintSky(i, instant) {
  const layers = [$("#skyA"), $("#skyB")];
  const next = layers[i];
  const prev = layers[1 - i];
  if (!next) return;
  next.style.background = skyGradient(MOODS[targetMood]);
  if (instant) {
    next.style.transition = "none";
    next.style.opacity = "1";
    prev.style.opacity = "0";
    requestAnimationFrame(() => { next.style.transition = ""; });
  } else {
    next.style.opacity = "1";
    prev.style.opacity = "0";
  }
  skyActive = i;
}
 
function setHUD(m) {
  const emo = $("#moodEmoji");
  const name = $("#moodName");
  const tip = $("#moodTip");
  if (emo && emo.textContent !== m.emoji) emo.textContent = m.emoji;
  if (name && name.textContent !== m.name) name.textContent = m.name;
  if (tip && tip.textContent !== m.tip) tip.textContent = m.tip;
}
 
function updateHUD() { setHUD(MOODS[moodIndex]); }
 
function enterForest() {
  if (started) return;
  started = true;
 
  $("#intro").classList.add("hidden");
  $("#forest").classList.remove("hidden");
 
  paintSky(skyActive, true);
  startAudio();
  startCamera();
 
  setBoot("正在加载手势模型…");
  loadRecognizer();
 
  toast("把手伸到镜头前，试试握拳 ✊", 4200);
}
 
function exitForest() {
  started = false;
  $("#forest").classList.add("hidden");
  $("#intro").classList.remove("hidden");
  hands = [];
  if (video) { video.remove(); video = null; }
}
 
$("#enter").addEventListener("click", enterForest);
 
/* ---------------------- PART 3 · 手势识别 ---------------------- */
 
async function loadRecognizer() {
  const MP_VERSION = "0.10.21";
  const CDN = [
    `https://fastly.jsdelivr.net/npm/@mediapipe/tasks-vision@${MP_VERSION}`,
    `https://registry.npmmirror.com/@mediapipe/tasks-vision/${MP_VERSION}/files`
  ];
  // 先找同目录下的模型文件（本地开发最快），再退回官方 CDN
  const MODELS = [
    "gesture_recognizer.task",                                                    // 同目录下的模型文件（推荐）
    "https://sign-lauguage.pages.dev/gesture_recognizer.task",                    // 线上备份，可删
    "https://storage.googleapis.com/mediapipe-models/gesture_recognizer/gesture_recognizer/float16/1/gesture_recognizer.task"
  ];
 
  for (const base of CDN) {
    let vision, fileset;
    try {
      vision = await import(`${base}/vision_bundle.mjs`);
      fileset = await vision.FilesetResolver.forVisionTasks(`${base}/wasm`);
    } catch (e) { continue; }
 
    for (const model of MODELS) {
      for (const delegate of ["GPU", "CPU"]) {
        try {
          recognizer = await vision.GestureRecognizer.createFromOptions(fileset, {
            baseOptions: { modelAssetPath: model, delegate },
            runningMode: "VIDEO",
            numHands: 2
          });
          hideBoot();
          setStatusHint();
          return;
        } catch (e) { /* 换下一个组合 */ }
      }
    }
  }
 
  setBoot("手势模型加载失败。请检查网络，或把 gesture_recognizer.task 放到同一文件夹后刷新页面。");
  const ring = document.querySelector(".boot__ring");
  if (ring) ring.style.borderTopColor = "#e08a6a";
  const boot = document.getElementById("boot");
  if (boot) {
    boot.style.cursor = "pointer";
    boot.addEventListener("click", hideBoot, { once: true });
  }
}
 
function setStatusHint() {
  if (!video) return;
  const ok = video.elt && video.elt.readyState >= 2;
  toast(ok ? "把手伸到镜头前，做一个手势 ✋" : "等待摄像头…请允许浏览器访问摄像头", 3400);
}
 
function updateHands() {
  if (!recognizer || !video || !video.elt) return;
  if (video.elt.readyState < 2) return;
  if (video.elt.currentTime === lastVideoTime) return;
  lastVideoTime = video.elt.currentTime;
 
  let result;
  try {
    result = recognizer.recognizeForVideo(video.elt, performance.now());
  } catch (e) { return; }
 
  const sides = result.handedness || result.handednesses || [];
  hands = (result.landmarks || []).map((lm, i) => {
    const best = (result.gestures[i] && result.gestures[i][0]) || { categoryName: "None", score: 0 };
    return {
      gesture: best.categoryName || "None",
      score: best.score || 0,
      side: (sides[i] && sides[i][0] && sides[i][0].categoryName) || `h${i}`,
      points: lm.map(p => ({ x: (1 - p.x) * width, y: p.y * height }))
    };
  });
}
 
/* 手势连续稳定若干帧才触发，避免抖动误判 */
function readGestures() {
  if (!started || !recognizer) return;
 
  for (const hand of hands) {
    const g = hand.score >= 0.55 ? hand.gesture : "None";
    const key = hand.side || "h0";
    const t = gestureTrack[key] || { g: "None", n: 0, fired: false };
 
    if (t.g === g) t.n++;
    else { t.g = g; t.n = 1; t.fired = false; }
    gestureTrack[key] = t;
 
    if (t.n >= 5 && !t.fired && g !== "None" && GESTURE_MOOD[g] !== undefined) {
      t.fired = true;
      switchMood(GESTURE_MOOD[g]);
    }
  }
 
  const alive = new Set(hands.map(h => h.side || "h0"));
  for (const k of Object.keys(gestureTrack)) if (!alive.has(k)) delete gestureTrack[k];
}
 
function switchMood(next) {
  const now = millis();
  if (now - lastSwitchTime < 900) return;
  if (next === targetMood) return;
 
  targetMood = next;
  blend = 0;
  lastSwitchTime = now;
 
  paintSky(1 - skyActive, false);
  playChord(next);
  playChime();
  setHUD(MOODS[next]);
  toast(`${MOODS[next].emoji} ${MOODS[next].name} · ${MOODS[next].tip}`, 2400);
}
 
/* ---------------------- PART 4 · 场景绘制 ---------------------- */
 
function setup() {
  const c = createCanvas(windowWidth, windowHeight);
  c.parent($("#stage"));
  pixelDensity(Math.min(2, window.devicePixelRatio || 1));
  buildScenery();
  makeSoftSprite();
  paintSky(0, true);
}
 
function windowResized() {
  resizeCanvas(windowWidth, windowHeight);
  buildScenery();
}
 
/* 生成山脊、树线、星空（用归一化坐标，随窗口缩放） */
let softSprite = null;
 
function makeSoftSprite() {
  softSprite = createGraphics(160, 160);
  const ctx = softSprite.drawingContext;
  const g = ctx.createRadialGradient(80, 80, 0, 80, 80, 80);
  g.addColorStop(0, "rgba(255,255,255,1)");
  g.addColorStop(0.55, "rgba(255,255,255,0.45)");
  g.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 160, 160);
}
 
function buildScenery() {
  ridges = [];
  for (let l = 0; l < 2; l++) {
    const pts = [];
    const n = 6;
    for (let i = 0; i <= n; i++) {
      pts.push({ x: i / n, y: 0.50 + l * 0.072 + random(-0.035, 0.045) });
    }
    ridges.push(pts);
  }
 
  treeline = [];
  for (let layer = 0; layer < 2; layer++) {
    const count = layer === 0 ? Math.round(width / 36) : Math.round(width / 52);
    for (let i = 0; i < count; i++) {
      const far = layer === 0;
      treeline.push({
        layer,
        nx: (i + random(0.1, 0.9)) / count,
        nh: far ? random(0.032, 0.062) : random(0.055, 0.13),
        nw: far ? random(0.018, 0.03) : random(0.026, 0.046),
        ny: random(-0.006, 0.01),
        pine: random() < 0.5,
        tone: random(-0.1, 0.1),
        sway: random(TWO_PI)
      });
    }
  }
 
  stars = [];
  const starCount = Math.round((width * height) / 13000);
  for (let i = 0; i < starCount; i++) {
    stars.push({ x: random(), y: random(0, 0.6), r: random(0.6, 1.6), ph: random(TWO_PI) });
  }
}
 
function startCamera() {
  video = createCapture(
    { video: { width: 640, height: 480, facingMode: "user" }, audio: false },
    () => setStatusHint()
  );
  video.size(640, 480);
  video.hide();
}
 
/* 调色板：仅在 blend 变化时重算 */
function palette() {
  const key = moodIndex + "|" + targetMood + "|" + blend.toFixed(2);
  if (paletteCache.key === key) return paletteCache.value;
 
  const a = MOODS[moodIndex], b = MOODS[targetMood];
  const A = k => color(a[k]), B = k => color(b[k]);
 
  const ground = lerpColor(A("ground"), B("ground"), blend);
  const deep = lerpColor(A("deep"), B("deep"), blend);
 
  const p = {
    far: lerpColor(A("far"), B("far"), blend),
    mid: lerpColor(A("mid"), B("mid"), blend),
    near: lerpColor(A("near"), B("near"), blend),
    ground, deep,
    water: lerpColor(ground, deep, 0.6),
    accent: lerpColor(A("accent"), B("accent"), blend),
    nightA: blend,
    sunA: blend
  };
  paletteCache = { key, value: p };
  return p;
}
 
/* 亮度微调：amount 约 -0.2 ~ 0.2，用来区分同一层树木的明暗 */
function shade(c, amount) {
  if (!amount) return c;
  const k = 1 + amount;
  return color(
    constrain(red(c) * k, 0, 255),
    constrain(green(c) * k, 0, 255),
    constrain(blue(c) * k, 0, 255)
  );
}
 
/* 夜间 / 日光强度，随情绪插值 */
function nightLevel() {
  const a = MOODS[moodIndex].night ? 1 : 0;
  const b = MOODS[targetMood].night ? 1 : 0;
  return a + (b - a) * blend;
}
function sunLevel() {
  const a = MOODS[moodIndex].sun ? 1 : 0;
  const b = MOODS[targetMood].sun ? 1 : 0;
  return a + (b - a) * blend;
}
 
function draw() {
  clear();
  // 停留在封面时不做任何绘制，省电
  if (document.getElementById("intro") &&
      !document.getElementById("intro").classList.contains("hidden")) return;
 
  const P = palette();
 
  if (blend < 1) blend = Math.min(1, blend + 0.012);
  if (blend >= 1 && moodIndex !== targetMood) { moodIndex = targetMood; updateHUD(); }
 
  if (started) { updateHands(); readGestures(); }
 
  drawStars(P);
  drawSun(P);
  drawBirds(P);
  drawRidges(P);
  drawDepthHaze(P);
  drawTreeline(P, 0);
  drawMist(P);
  drawTreeline(P, 1);
  drawWaterBase(P);
  drawBank(P);
  drawTreelineReflection(P);
  drawEdgeTrees(P);
  drawLightColumn(P);
  drawWaterRipple(P);
  drawWaterlineSoft(P);
  drawForeground(P);
  drawParticles(P);
  if (started) drawHands(P);
  drawCameraPiP();
}
 
/* 竖向渐变填充（直接走 canvas 渐变，平滑且几乎不耗性能） */
function vGradient(y0, y1, stops) {
  const ctx = drawingContext;
  const g = ctx.createLinearGradient(0, y0, 0, y1);
  for (const [t, c] of stops) g.addColorStop(t, `rgba(${c[0]},${c[1]},${c[2]},${c[3] / 255})`);
  ctx.fillStyle = g;
  ctx.fillRect(0, y0, width, y1 - y0);
}
 
/* ---- 星空 ---- */
function drawStars(P) {
  const n = nightLevel();
  if (n < 0.02) return;
  noStroke();
  for (const s of stars) {
    const tw = 0.55 + Math.sin(frameCount * 0.02 + s.ph) * 0.45;
    fill(255, 255, 255, 150 * n * tw);
    circle(s.x * width, s.y * height, s.r * 2);
  }
}
 
/* ---- 日 / 月 ---- */
function drawSun(P) {
  const a = sunLevel();
  if (a < 0.02) return;
  const cx = width * 0.74, cy = height * 0.18;
  const r = Math.min(width, height) * 0.032;
  noStroke();
  for (let i = 4; i >= 1; i--) {
    fill(red(P.accent), green(P.accent), blue(P.accent), 9 * a);
    circle(cx, cy, r * (1.6 + i * 1.1));
  }
  fill(255, 250, 235, 230 * a);
  circle(cx, cy, r * 2.2);
}
 
/* ---- 远山 ---- */
/* 远山前的薄雾：空气透视 */
function drawDepthHaze(P) {
  const c = P.far;
  vGradient(height * 0.38, HORIZON * height, [
    [0, [red(c), green(c), blue(c), 0]],
    [1, [red(c), green(c), blue(c), 62]]
  ]);
}
 
function drawBirds(P) {
  const day = 1 - nightLevel();
  if (day < 0.2) return;
  noFill();
  stroke(60, 70, 55, 120 * day);
  strokeWeight(1.4);
  for (let i = 0; i < 3; i++) {
    const t = frameCount * 0.004 + i * 2.2;
    const x = width * (0.2 + i * 0.11) + Math.sin(t * 0.6) * width * 0.05;
    const y = height * (0.22 + i * 0.035) + Math.cos(t) * 8;
    const s2 = 5 + (i % 2) * 2;
    const flap = Math.sin(frameCount * 0.16 + i) * 2.2;
    beginShape();
    vertex(x - s2, y + flap);
    vertex(x, y);
    vertex(x + s2, y + flap);
    endShape();
  }
  noStroke();
}
 
function drawRidges(P) {
  noStroke();
  for (let l = 0; l < 2; l++) {
    const pts = ridges[l];
    fill(l === 0 ? P.far : P.mid);
    beginShape();
    vertex(-40, height);
    curveVertex(-40, pts[0].y * height);
    for (const p of pts) curveVertex(p.x * (width + 80) - 40, p.y * height);
    curveVertex(width + 40, pts[pts.length - 1].y * height);
    vertex(width + 40, height);
    endShape(CLOSE);
  }
}
 
/* ---- 树线 ---- */
function drawTreeline(P, layer) {
  const baseY = (layer === 0 ? HORIZON : SHORE - 0.004) * height;
  const col = layer === 0 ? P.far : P.near;
 
  for (const t of treeline) {
    if (t.layer !== layer) continue;
    const sway = Math.sin(frameCount * 0.006 + t.sway) * (layer ? 2 : 1);
    const x = t.nx * width + sway;
    const h = t.nh * height;
    const w = t.nw * width;
 
    const c = shade(col, t.tone);
    fill(red(c), green(c), blue(c), 255);
    drawOneTree(x, baseY + t.ny * height, w, h, t.pine);
  }
  noStroke();
}
 
function drawOneTree(x, baseY, w, h, isPine) {
  if (isPine) {
    // 四层塔形，越往上越窄
    for (let i = 0; i < 4; i++) {
      const k = i / 4;
      const y = baseY - h * 0.2 * i;
      const ww = w * (1 - k * 0.42);
      triangle(x - ww, y, x + ww, y, x, y - h * 0.52);
    }
  } else {
    // 圆冠：细干 + 三簇
    rect(x - w * 0.045, baseY - h * 0.5, w * 0.09, h * 0.52);
    ellipse(x, baseY - h * 0.68, w * 1.5, h * 0.62);
    ellipse(x - w * 0.4, baseY - h * 0.55, w * 0.95, h * 0.44);
    ellipse(x + w * 0.42, baseY - h * 0.6, w * 0.9, h * 0.4);
  }
}
 
/* ---- 雾带 ---- */
function drawMist(P) {
  noStroke();
  const r = red(P.mid), g = green(P.mid), b = blue(P.mid);
  imageMode(CORNER);
  for (let i = 0; i < 5; i++) {
    const t = frameCount * 0.004 + i * 1.9;
    const cx = width * (0.05 + i * 0.22) + Math.sin(t) * width * 0.05;
    const cy = height * (SHORE - 0.09 + (i % 2) * 0.03);
    const w = width * 0.46;
    const h = height * 0.16;
    tint(r, g, b, 42);
    image(softSprite, cx - w / 2, cy - h / 2, w, h);
  }
  noTint();
}
 
/* ---- 水面底色 ---- */
function drawWaterBase(P) {
  const top = SHORE * height;
  const c = P.water;
  vGradient(top, height, [
    [0, [red(c), green(c), blue(c), 255]],
    [1, [red(P.deep), green(P.deep), blue(P.deep), 255]]
  ]);
}
 
/* ---- 岸线：一条起伏的窄边，收住水与树林的交界 ---- */
function drawBank(P) {
  const y0 = SHORE * height;
  const c = shade(P.near, -0.15);
  noStroke();
  fill(red(c), green(c), blue(c), 255);
  beginShape();
  vertex(-10, y0 + height * 0.008);
  for (let x = -10; x <= width + 10; x += 24) {
    vertex(x, y0 + Math.sin(x * 0.012) * 2.5 - 1.5);
  }
  vertex(width + 10, y0 + height * 0.008);
  endShape(CLOSE);
}
 
/* ---- 月光 / 日光在水面的倒影柱 ---- */
function drawLightColumn(P) {
  const a = nightLevel() * 0.55 + sunLevel() * 0.22;
  if (a < 0.05 || !softSprite) return;
  const cx = width * 0.74;
  const top = SHORE * height;
  imageMode(CORNER);
  tint(red(P.accent), green(P.accent), blue(P.accent), 55 * a);
  image(softSprite, cx - width * 0.1, top, width * 0.2, height * 0.42);
  noTint();
}
 
/* ---- 水线柔化：用渐变抹平水面与岸线的硬边 ---- */
function drawWaterlineSoft(P) {
  const y = SHORE * height;
  const c = P.water;
  vGradient(y - height * 0.05, y + height * 0.05, [
    [0, [red(c), green(c), blue(c), 0]],
    [0.5, [red(c), green(c), blue(c), 130]],
    [1, [red(c), green(c), blue(c), 30]]
  ]);
}
 
/* ---- 倒影：水面上的镜像，向下渐隐 ---- */
function drawTreelineReflection(P) {
  const baseY = (SHORE - 0.004) * height;
  const light = shade(P.near, 0.5);
 
  push();
  translate(0, baseY * 2);
  scale(1, -0.8);
  noStroke();
  for (const t of treeline) {
    if (t.layer !== 1) continue;
    const c = shade(light, t.tone);
    fill(red(c), green(c), blue(c), 115);
    drawOneTree(t.nx * width, baseY, t.nw * width, t.nh * height, t.pine);
  }
  for (const t of [{ nx: 0.012, nh: 0.50, nw: 0.042, pine: true },
                   { nx: 0.988, nh: 0.46, nw: 0.040, pine: true }]) {
    const c = shade(light, -0.1);
    fill(red(c), green(c), blue(c), 90);
    drawOneTree(t.nx * width, baseY, t.nw * width, t.nh * height, t.pine);
  }
  pop();
 
  const top = SHORE * height;
  const c = P.water;
  vGradient(top, height, [
    [0, [red(c), green(c), blue(c), 10]],
    [1, [red(c), green(c), blue(c), 130]]
  ]);
}
 
/* ---- 水面涟漪 ---- */
function drawWaterRipple(P) {
  const top = SHORE * height;
 
  stroke(255, 255, 255, 30);
  strokeWeight(1);
  line(0, top, width, top);
 
  noFill();
  for (let i = 0; i < 22; i++) {
    const y = top + 6 + Math.pow(i / 22, 1.6) * (height - top);
    const a = 5 + (Math.sin(frameCount * 0.02 + i * 0.8) * 0.5 + 0.5) * 14;
    stroke(255, 255, 255, a);
    const len = width * (0.10 + (i % 6) * 0.09);
    const x0 = (Math.sin(frameCount * 0.008 + i * 1.3) * 0.5 + 0.5) * (width - len);
    line(x0, y, x0 + len, y);
  }
  noStroke();
}
 
/* ---- 边缘大树：贴近镜头，拉开纵深 ---- */
function drawEdgeTrees(P) {
  const baseY = (SHORE - 0.004) * height;
  const list = [
    { nx: 0.012, nh: 0.50, nw: 0.040, pine: true },
    { nx: 0.062, nh: 0.30, nw: 0.026, pine: true },
    { nx: 0.952, nh: 0.26, nw: 0.024, pine: true },
    { nx: 0.988, nh: 0.46, nw: 0.038, pine: true }
  ];
  noStroke();
  for (const t of list) {
    const c = shade(P.deep, -0.06);
    fill(red(c), green(c), blue(c), 255);
    drawOneTree(t.nx * width, baseY, t.nw * width, t.nh * height, t.pine);
  }
}
 
/* ---- 前景草丛剪影 ---- */
function drawForeground(P) {
  noStroke();
  const top = FOREGROUND * height;
  const c = shade(P.deep, -0.1);
  fill(red(c), green(c), blue(c), 245);
  rect(0, top, width, height - top);
 
  const n = Math.round(width / 8);
  for (let i = 0; i < n; i++) {
    const x = (i / n) * width + random(-2, 2);
    const hh = random(8, 30) + (i % 3) * 5;
    const bend = random(-9, 9);
    const gc = shade(P.deep, 0.12);
    fill(red(gc), green(gc), blue(gc), 240);
    triangle(x - 2.4, height, x + 2.4, height, x + bend, height - hh);
  }
}
 
/* ---- 粒子 ---- */
function drawParticles(P) {
  const type = MOODS[targetMood].pType;
  const target = type === "none" ? 0 : (type === "rain" ? 160 : (type === "fog" ? 26 : (type === "fireflies" ? 46 : 64)));
 
  if (particles.type !== type) { particles.length = 0; particles.type = type; }
  while (particles.length < target) particles.push(spawnParticle(type));
  if (particles.length > target) particles.length = target;
 
  const A = P.accent;
  const ar = red(A), ag = green(A), ab = blue(A);
 
  for (const p of particles) {
    p.life--;
    p.x += p.vx;
    p.y += p.vy;
    p.vy += p.g;
    p.rot = (p.rot || 0) + (p.spin || 0);
 
    const gone = p.life <= 0 || p.y > height + 20 || p.x < -40 || p.x > width + 40;
    if (gone) { Object.assign(p, spawnParticle(type)); continue; }
 
    if (type === "rain") {
      stroke(ar, ag, ab, 105);
      strokeWeight(1);
      line(p.x, p.y, p.x - p.vx * 2.8, p.y - p.vy * 2.8);
    } else if (type === "fireflies") {
      const a = map(p.life, 0, p.maxLife, 0, 1) * p.bright * 255;
      noStroke();
      blendMode(ADD);
      imageMode(CORNER);
      tint(255, 226, 140, a * 0.5);
      image(softSprite, p.x - p.r * 5, p.y - p.r * 5, p.r * 10, p.r * 10);
      noTint();
      fill(255, 240, 180, a);
      circle(p.x, p.y, p.r * 0.9);
      blendMode(BLEND);
    } else if (type === "pollen") {
      const a = map(p.life, 0, p.maxLife, 0, 1);
      noStroke();
      fill(255, 246, 205, a * 170);
      circle(p.x, p.y, p.r);
    } else if (type === "leaves") {
      push();
      translate(p.x, p.y);
      rotate(p.rot);
      noStroke();
      fill(p.cr, p.cg, p.cb, map(p.life, 0, p.maxLife, 0, 1) * 225);
      ellipse(0, 0, p.r * 1.7, p.r * 0.85);
      pop();
    } else if (type === "fog") {
      noStroke();
      tint(190, 205, 235, 26);
      imageMode(CORNER);
      image(softSprite, p.x - p.r * 2.2, p.y - p.r, p.r * 4.4, p.r * 2);
      noTint();
    }
  }
  noStroke();
}
 
function spawnParticle(type) {
  const p = { x: random(width), y: random(height), life: 0, maxLife: 200, vx: 0, vy: 0, g: 0, rot: 0, spin: 0 };
 
  if (type === "rain") {
    p.x = random(-50, width + 50);
    p.y = random(-height * 0.5, height * 0.3);
    p.vx = -1.6; p.vy = random(13, 20); p.g = 0.4; p.life = 999;
  } else if (type === "fireflies") {
    p.x = random(width); p.y = random(height * 0.4, height * 0.95);
    p.vx = random(-0.35, 0.35); p.vy = random(-0.4, 0.25); p.g = 0;
    p.r = random(3, 6); p.life = random(120, 320); p.maxLife = p.life;
    p.bright = random(0.45, 1);
  } else if (type === "pollen") {
    p.x = random(width); p.y = random(height);
    p.vx = random(-0.25, 0.25); p.vy = random(-0.5, -0.08); p.g = 0.002;
    p.r = random(2, 5); p.life = random(160, 320); p.maxLife = p.life;
  } else if (type === "leaves") {
    p.x = random(width); p.y = random(-60, height * 0.45);
    p.vx = random(-0.9, 0.9); p.vy = random(0.6, 1.6); p.g = 0.008;
    p.r = random(5, 11); p.life = random(220, 380); p.maxLife = p.life;
    p.rot = random(TWO_PI); p.spin = random(-0.02, 0.02);
    p.cr = random(180, 230); p.cg = random(95, 150); p.cb = random(40, 80);
  } else if (type === "fog") {
    p.x = random(width); p.y = random(height * 0.45, height * 0.95);
    p.vx = random(-0.18, 0.18); p.vy = 0; p.g = 0;
    p.r = random(70, 130); p.life = 999;
  }
  return p;
}
 
/* ---- 手 ---- */
function drawHands(P) {
  const A = P.accent;
  for (const hand of hands) {
    const pts = hand.points;
 
    noFill();
    stroke(0, 0, 0, 55);
    strokeWeight(3.2);
    for (const [i, j] of HAND_LINKS) {
      if (pts[i] && pts[j]) line(pts[i].x, pts[i].y, pts[j].x, pts[j].y);
    }
    stroke(255, 255, 255, 215);
    strokeWeight(1.4);
    for (const [i, j] of HAND_LINKS) {
      if (pts[i] && pts[j]) line(pts[i].x, pts[i].y, pts[j].x, pts[j].y);
    }
 
    noStroke();
    for (const p of pts) { fill(255, 200); circle(p.x, p.y, 3.5); }
 
    const tip = pts[8];
    if (tip) {
      const pulse = 1 + Math.sin(frameCount * 0.12) * 0.12;
      fill(red(A), green(A), blue(A), 45);
      circle(tip.x, tip.y, 34 * pulse);
      fill(255, 240);
      circle(tip.x, tip.y, 7);
    }
 
    if (showInfo) drawHandLabel(hand);
  }
}
 
function drawHandLabel(hand) {
  const p = hand.points[0];
  if (!p) return;
 
  const g = hand.score >= 0.55 ? hand.gesture : "None";
  const label = g === "None" ? "— 未识别 —" : `${GESTURE_LABEL[g] || g}  ${Math.round(hand.score * 100)}%`;
 
  push();
  textFont('"Noto Sans SC","PingFang SC",sans-serif');
  textSize(13);
  textAlign(CENTER, CENTER);
  const w = textWidth(label) + 26;
  const h = 28;
  const x = constrain(p.x, w / 2 + 10, width - w / 2 - 10);
  const y = constrain(p.y - 46, 60, height - 60);
 
  noStroke();
  fill(12, 18, 12, 178);
  rect(x - w / 2, y - h / 2, w, h, h / 2);
  noFill();
  stroke(255, 60);
  strokeWeight(1);
  rect(x - w / 2, y - h / 2, w, h, h / 2);
  noStroke();
  fill(255, 240);
  text(label, x, y + 1);
  pop();
}
 
/* ---- 摄像头画中画：四角取景框 ---- */
function drawCameraPiP() {
  if (!showCamera || !video || !video.elt || video.elt.readyState < 2) return;
 
  const w = Math.min(240, width * 0.26);
  const h = w * 0.72;
  const x = 24;
  const y = height - h - 26;
  const ctx = drawingContext;
 
  ctx.save();
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(x, y, w, h, 12); else ctx.rect(x, y, w, h);
  ctx.clip();
  ctx.translate(x + w, y);
  ctx.scale(-1, 1);
  try { ctx.drawImage(video.elt, 0, 0, w, h); } catch (e) {}
  ctx.restore();
 
  const L = 14;
  noFill();
  stroke(255, 190);
  strokeWeight(1.6);
  beginShape(LINES);
  vertex(x, y + L); vertex(x, y); vertex(x + L, y);
  vertex(x + w - L, y); vertex(x + w, y); vertex(x + w, y + L);
  vertex(x + w, y + h - L); vertex(x + w, y + h); vertex(x + w - L, y + h);
  vertex(x + L, y + h); vertex(x, y + h); vertex(x, y + h - L);
  endShape();
 
  noStroke();
  fill(255, 200);
  textFont('"Noto Sans SC",sans-serif');
  textSize(10);
  textAlign(LEFT, CENTER);
  text("CAM", x + 2, y - 9);
}
 
/* ---------------------- PART 5 · 声音 / 键盘 ---------------------- */
 
let droneOsc = [];
let chordVoices = [];
let chimeOsc = null;
let chimeEnv = null;
let audioReady = false;
 
function startAudio() {
  if (audioReady) return;
  if (typeof userStartAudio === "function") userStartAudio();
  if (typeof p5 === "undefined" || !p5.Oscillator) return;
  audioReady = true;
 
  for (let i = 0; i < 3; i++) {
    const o = new p5.Oscillator("sine");
    o.freq(midiToFreq([36, 43, 48][i]));
    o.amp(0.013, 3);
    o.start();
    droneOsc.push(o);
  }
 
  for (let i = 0; i < 4; i++) {
    const o = new p5.Oscillator("sine");
    o.amp(0);
    o.start();
    const e = new p5.Envelope();
    e.setADSR(0.6, 1.0, 0.25, 1.6);
    e.setRange(0.05, 0);
    chordVoices.push({ osc: o, env: e });
  }
 
  chimeOsc = new p5.Oscillator("triangle");
  chimeOsc.amp(0);
  chimeOsc.start();
  chimeEnv = new p5.Envelope();
  chimeEnv.setADSR(0.005, 0.55, 0, 0.35);
  chimeEnv.setRange(0.15, 0);
}
 
function playChord(i) {
  if (!chordVoices.length) return;
  MOODS[i].chord.forEach((m, k) => {
    const v = chordVoices[k];
    if (!v) return;
    v.osc.freq(midiToFreq(m), 0.3);
    v.env.play(v.osc);
  });
}
 
function playChime() {
  if (!chimeOsc) return;
  chimeOsc.freq(midiToFreq(random([72, 76, 79, 83, 84])), 0.05);
  chimeEnv.play(chimeOsc);
}
 
function keyPressed() {
  if (!started) return;
  if (key === "v" || key === "V") {
    showCamera = !showCamera;
    toast(showCamera ? "镜头预览：开" : "镜头预览：关", 1400);
  }
  if (key === "i" || key === "I") {
    showInfo = !showInfo;
    toast(showInfo ? "手势标注：开" : "手势标注：关", 1400);
  }
  if (key === "c" || key === "C") { particles = []; toast("已清空粒子", 1200); }
  if (key === "s" || key === "S") saveShot();
  if (keyCode === ESCAPE) exitForest();
}
 
/* 画布透明，保存前先铺一层天空 */
function saveShot() {
  const m = MOODS[moodIndex];
  noStroke();
  for (let y = 0; y < height; y += 4) {
    fill(lerpColor(color(m.sky[0]), color(m.sky[1]), y / height));
    rect(0, y, width, 4);
  }
  saveCanvas(`inner-forest-${m.key}`, "png");
  toast("已保存当前画面", 1600);
}