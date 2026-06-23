/**
 * Proctor engine using face-api.js loaded models from CDN.
 * Provides: load(), detect(video) -> { faces, descriptor, expression, yaw, pitch, offCenter }
 */
import * as faceapi from "face-api.js";

const MODEL_URL = "https://cdn.jsdelivr.net/gh/justadudewhohacks/face-api.js@master/weights";

let loading = null;
let loaded = false;

export async function loadModels() {
  if (loaded) return;
  if (loading) return loading;
  loading = (async () => {
    await Promise.all([
      faceapi.nets.tinyFaceDetector.loadFromUri(MODEL_URL),
      faceapi.nets.faceLandmark68Net.loadFromUri(MODEL_URL),
      faceapi.nets.faceRecognitionNet.loadFromUri(MODEL_URL),
      faceapi.nets.faceExpressionNet.loadFromUri(MODEL_URL),
    ]);
    loaded = true;
  })();
  return loading;
}

export function isLoaded() { return loaded; }

const detectorOpts = new faceapi.TinyFaceDetectorOptions({ inputSize: 320, scoreThreshold: 0.5 });

export async function detectFull(input) {
  return await faceapi
    .detectAllFaces(input, detectorOpts)
    .withFaceLandmarks()
    .withFaceExpressions()
    .withFaceDescriptors();
}

// cosine similarity / euclidean distance from face-api descriptors
export function euclideanDistance(a, b) {
  return faceapi.euclideanDistance(a, b);
}

// estimate head yaw (left/right) using nose vs eye midpoint
export function estimateYaw(landmarks) {
  const left = landmarks.getLeftEye()[0];
  const right = landmarks.getRightEye()[3];
  const nose = landmarks.getNose()[3];
  const eyeMidX = (left.x + right.x) / 2;
  const eyeWidth = Math.max(1, right.x - left.x);
  const delta = (nose.x - eyeMidX) / eyeWidth; // -1..1
  return delta;
}

// estimate head pitch (looking up/down) using nose vs eye-mouth line
export function estimatePitch(landmarks) {
  const leftEye  = landmarks.getLeftEye();
  const rightEye = landmarks.getRightEye();
  const mouth    = landmarks.getMouth();
  const nose     = landmarks.getNose();
  const eyeY = (leftEye[0].y + rightEye[3].y) / 2;
  const mouthY = (mouth[3].y + mouth[9].y) / 2;
  const noseY = nose[3].y;
  const faceH = Math.max(1, mouthY - eyeY);
  const ratio = (noseY - eyeY) / faceH; // neutral ~0.45
  return (ratio - 0.45) * 4; // -1 (up) .. +1 (down), amplified
}

// check if face has drifted off-center (leaning out of frame)
export function faceOffCenter(detection, videoW, videoH) {
  const box = detection.detection.box;
  const cx = box.x + box.width / 2;
  const cy = box.y + box.height / 2;
  const dx = Math.abs(cx - videoW / 2) / (videoW / 2);
  const dy = Math.abs(cy - videoH / 2) / (videoH / 2);
  return Math.max(dx, dy); // 0 (center) .. 1+ (edge)
}

export function topExpression(expr) {
  if (!expr) return ["neutral", 0];
  let best = "neutral", bv = 0;
  for (const k of Object.keys(expr)) {
    if (expr[k] > bv) { bv = expr[k]; best = k; }
  }
  return [best, bv];
}

export async function captureSnapshot(video, maxW = 480) {
  const c = document.createElement("canvas");
  const ratio = video.videoWidth ? maxW / video.videoWidth : 1;
  c.width = Math.round(video.videoWidth * ratio);
  c.height = Math.round(video.videoHeight * ratio);
  const ctx = c.getContext("2d");
  ctx.drawImage(video, 0, 0, c.width, c.height);
  return c.toDataURL("image/jpeg", 0.65);
}

/** Web Audio sustained-loudness anomaly detector */
export class AudioMonitor {
  constructor(stream, { threshold = 0.08, sustainMs = 1500, cooldownMs = 8000, onAnomaly } = {}) {
    this.threshold = threshold;
    this.sustainMs = sustainMs;
    this.cooldownMs = cooldownMs;
    this.onAnomaly = onAnomaly;
    this.ctx = null;
    this.analyser = null;
    this.raf = null;
    this.start(stream);
  }
  start(stream) {
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AC();
      const src = this.ctx.createMediaStreamSource(stream);
      this.analyser = this.ctx.createAnalyser();
      this.analyser.fftSize = 1024;
      src.connect(this.analyser);
      this.buf = new Uint8Array(this.analyser.fftSize);
      this.loudSince = null;
      this.lastFire = 0;
      this.tick();
    } catch (err) {
      console.warn("[AudioMonitor] failed to initialise audio context:", err);
    }
  }
  tick = () => {
    if (!this.analyser) return;
    this.analyser.getByteTimeDomainData(this.buf);
    let sum = 0;
    for (let i = 0; i < this.buf.length; i++) {
      const v = (this.buf[i] - 128) / 128;
      sum += v * v;
    }
    const rms = Math.sqrt(sum / this.buf.length);
    const now = Date.now();
    if (rms > this.threshold) {
      if (!this.loudSince) this.loudSince = now;
      else if (now - this.loudSince > this.sustainMs && now - this.lastFire > this.cooldownMs) {
        this.lastFire = now;
        this.loudSince = null;
        if (this.onAnomaly) this.onAnomaly({ rms });
      }
    } else {
      this.loudSince = null;
    }
    this.raf = requestAnimationFrame(this.tick);
  };
  stop() {
    if (this.raf) cancelAnimationFrame(this.raf);
    if (this.ctx) {
      try { this.ctx.close(); } catch (err) { console.warn("[AudioMonitor] close failed:", err); }
    }
    this.analyser = null;
    this.ctx = null;
  }
}
/* ===== Phone / object detection via TF.js COCO-SSD ===== */
import * as cocoSsd from "@tensorflow-models/coco-ssd";
import "@tensorflow/tfjs-backend-webgl";

let _objModel = null;
let _objLoading = null;
export async function loadPhoneModel() {
  if (_objModel) return _objModel;
  if (_objLoading) return _objLoading;
  _objLoading = cocoSsd.load({ base: "lite_mobilenet_v2" }).then((m) => {
    _objModel = m; return m;
  });
  return _objLoading;
}
export async function detectObjects(video) {
  if (!_objModel || !video) return [];
  try { return await _objModel.detect(video, 6); } catch { return []; }
}

/* Mouth openness (for talking / lipsync detection) */
export function mouthOpenness(landmarks) {
  const m = landmarks.getMouth();
  let minY = Infinity, maxY = -Infinity, minX = Infinity, maxX = -Infinity;
  m.forEach((p) => {
    if (p.y < minY) minY = p.y; if (p.y > maxY) maxY = p.y;
    if (p.x < minX) minX = p.x; if (p.x > maxX) maxX = p.x;
  });
  const h = maxY - minY, w = maxX - minX;
  return h / Math.max(1, w);
}