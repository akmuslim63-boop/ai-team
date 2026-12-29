import type { AnimationScene, CharacterMood, SrtCue } from '../types';

export interface SceneTiming {
  scene: AnimationScene;
  startSec: number;
  endSec: number;
  durationSec: number;
}

export function computeSceneTimings(
  scenes: AnimationScene[],
  totalDurationOverride?: number
): { timings: SceneTiming[]; totalDurationSec: number } {
  if (!scenes.length) {
    return { timings: [], totalDurationSec: 0 };
  }
  const rawTotal = scenes.reduce((sum, s) => sum + Math.max(2, Number(s.durationSec) || 6), 0);
  const totalDurationSec =
    totalDurationOverride && totalDurationOverride > 2 ? totalDurationOverride : rawTotal;
  const scale = totalDurationSec / rawTotal;

  let cursor = 0;
  const timings: SceneTiming[] = scenes.map((scene) => {
    const durationSec = Math.max(2, (Number(scene.durationSec) || 6) * scale);
    const startSec = cursor;
    const endSec = cursor + durationSec;
    cursor = endSec;
    return { scene, startSec, endSec, durationSec };
  });

  if (timings.length > 0) {
    timings[timings.length - 1].endSec = totalDurationSec;
  }
  return { timings, totalDurationSec };
}

function validHex(input: string | undefined, fallback: string): string {
  if (!input) return fallback;
  return /^#[0-9a-fA-F]{6}$/.test(input.trim()) ? input.trim() : fallback;
}

function isLightColor(hex: string): boolean {
  const c = hex.replace('#', '');
  const r = parseInt(c.slice(0, 2), 16);
  const g = parseInt(c.slice(2, 4), 16);
  const b = parseInt(c.slice(4, 6), 16);
  return (r * 299 + g * 587 + b * 114) / 1000 > 165;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  const lines: string[] = [];
  let line = words[0];
  for (let i = 1; i < words.length; i++) {
    const candidate = `${line} ${words[i]}`;
    if (ctx.measureText(candidate).width <= maxWidth) {
      line = candidate;
    } else {
      lines.push(line);
      line = words[i];
    }
  }
  lines.push(line);
  return lines;
}

function drawSceneBackgroundArt(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  scene: AnimationScene,
  localTime: number,
  progress: number,
  accent: string,
  isLight: boolean
) {
  ctx.save();
  const subtleStroke = isLight ? 'rgba(15,23,42,0.08)' : 'rgba(255,255,255,0.10)';
  const subtleFill = isLight ? 'rgba(15,23,42,0.06)' : 'rgba(255,255,255,0.08)';

  switch (scene.sceneType) {
    case 'intro_burst': {
      // Rotating editorial sun-rays from right-center focal point
      const cx = w * 0.72;
      const cy = h * 0.44;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(localTime * 0.14);
      for (let i = 0; i < 14; i++) {
        ctx.rotate((Math.PI * 2) / 14);
        ctx.fillStyle = i % 2 === 0 ? `${accent}18` : subtleFill;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(w, -58);
        ctx.lineTo(w, 58);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();

      // Orbiting rings
      ctx.strokeStyle = `${accent}55`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(cx, cy, 140 + Math.sin(localTime * 2) * 8, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cx, cy, 220 + Math.cos(localTime * 1.6) * 10, 0, Math.PI * 2);
      ctx.stroke();
      break;
    }

    case 'city_night': {
      // Moon
      ctx.fillStyle = '#fef3c7';
      ctx.beginPath();
      ctx.arc(w * 0.16, h * 0.2, 42, 0, Math.PI * 2);
      ctx.fill();

      // Twinkling stars
      for (let i = 0; i < 28; i++) {
        const sx = ((i * 173) % w);
        const sy = ((i * 89) % (h * 0.42)) + 20;
        const alpha = 0.25 + 0.65 * Math.abs(Math.sin(localTime * 1.5 + i));
        ctx.fillStyle = `rgba(255,255,255,${alpha.toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(sx, sy, (i % 3) + 1.2, 0, Math.PI * 2);
        ctx.fill();
      }

      // Layered buildings
      const shift = Math.sin(progress * Math.PI) * -28;
      ctx.fillStyle = isLight ? 'rgba(30,41,59,0.16)' : 'rgba(2,6,23,0.55)';
      const widths = [110, 90, 130, 85, 140, 100, 120, 95, 135, 110, 145];
      let bx = -40 + shift;
      widths.forEach((bw, idx) => {
        const bh = 160 + ((idx * 67) % 190);
        ctx.fillRect(bx, h - bh - 70, bw - 8, bh + 90);
        // Windows
        ctx.fillStyle = `${accent}66`;
        for (let wy = h - bh - 46; wy < h - 100; wy += 28) {
          for (let wx = bx + 12; wx < bx + bw - 28; wx += 22) {
            if ((Math.floor(wx + wy) + idx) % 3 !== 0) {
              ctx.fillRect(wx, wy, 10, 14);
            }
          }
        }
        ctx.fillStyle = isLight ? 'rgba(30,41,59,0.16)' : 'rgba(2,6,23,0.55)';
        bx += bw;
      });
      break;
    }

    case 'chart_growth': {
      // Clean grid lines
      const gx = w * 0.44;
      const gy = h * 0.16;
      const gw = w * 0.48;
      const gh = h * 0.56;

      ctx.strokeStyle = subtleStroke;
      ctx.lineWidth = 1.5;
      for (let i = 0; i <= 4; i++) {
        const ly = gy + (gh / 4) * i;
        ctx.beginPath();
        ctx.moveTo(gx, ly);
        ctx.lineTo(gx + gw, ly);
        ctx.stroke();
      }

      // Animated rising bars
      const bars = [0.24, 0.36, 0.49, 0.62, 0.78, 0.94];
      const barGap = 20;
      const barW = (gw - barGap * (bars.length + 1)) / bars.length;
      bars.forEach((ratio, idx) => {
        const localEase = Math.max(0, Math.min(1, progress * 1.45 - idx * 0.12));
        const bh = gh * ratio * localEase;
        const bx = gx + barGap + idx * (barW + barGap);
        const by = gy + gh - bh;
        ctx.fillStyle = idx === bars.length - 1 ? accent : `${accent}88`;
        drawRoundedRect(ctx, bx, by, barW, Math.max(4, bh), 8);
        ctx.fill();
      });

      // Trend curve overlay
      ctx.strokeStyle = isLight ? '#0f172a' : '#f8fafc';
      ctx.lineWidth = 4;
      ctx.beginPath();
      bars.forEach((ratio, idx) => {
        const localEase = Math.max(0, Math.min(1, progress * 1.45 - idx * 0.12));
        const px = gx + barGap + idx * (barW + barGap) + barW / 2;
        const py = gy + gh - gh * ratio * localEase - 14;
        if (idx === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.stroke();
      break;
    }

    case 'space_cosmos': {
      // Twinkling stars
      for (let i = 0; i < 42; i++) {
        const sx = ((i * 211) % w);
        const sy = ((i * 97) % h);
        const twinkle = 0.2 + 0.8 * Math.abs(Math.sin(localTime * 2 + i * 0.7));
        ctx.fillStyle = `rgba(255,255,255,${twinkle.toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(sx, sy, i % 4 === 0 ? 2.6 : 1.5, 0, Math.PI * 2);
        ctx.fill();
      }
      // Planet with ring
      const px = w * 0.76;
      const py = h * 0.34;
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.arc(px, py, 82, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(0,0,0,0.22)';
      ctx.beginPath();
      ctx.arc(px + 20, py + 14, 72, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = isLight ? 'rgba(15,23,42,0.35)' : 'rgba(255,255,255,0.55)';
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.ellipse(px, py, 145, 32, -0.25, 0, Math.PI * 2);
      ctx.stroke();

      // Gliding simple rocket
      const rx = w * 0.45 + progress * 260;
      const ry = h * 0.56 - progress * 150;
      ctx.save();
      ctx.translate(rx, ry);
      ctx.rotate(-0.55);
      // Flame
      ctx.fillStyle = '#f59e0b';
      ctx.beginPath();
      ctx.moveTo(-26, -7);
      ctx.lineTo(-50 - Math.sin(localTime * 24) * 10, 0);
      ctx.lineTo(-26, 7);
      ctx.closePath();
      ctx.fill();
      // Body
      ctx.fillStyle = '#f8fafc';
      drawRoundedRect(ctx, -26, -12, 52, 24, 12);
      ctx.fill();
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.moveTo(20, -11);
      ctx.lineTo(42, 0);
      ctx.lineTo(20, 11);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
      break;
    }

    case 'nature_sunrise': {
      // Rising sun
      const sunY = h * 0.58 - progress * 75;
      const sunGrad = ctx.createRadialGradient(w * 0.68, sunY, 12, w * 0.68, sunY, 180);
      sunGrad.addColorStop(0, '#fef08a');
      sunGrad.addColorStop(0.45, `${accent}cc`);
      sunGrad.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = sunGrad;
      ctx.beginPath();
      ctx.arc(w * 0.68, sunY, 180, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.arc(w * 0.68, sunY, 58, 0, Math.PI * 2);
      ctx.fill();

      // Drifting clouds
      ctx.fillStyle = isLight ? 'rgba(255,255,255,0.65)' : 'rgba(255,255,255,0.2)';
      const drawCloud = (cx: number, cy: number, s: number) => {
        ctx.beginPath();
        ctx.arc(cx, cy, 24 * s, 0, Math.PI * 2);
        ctx.arc(cx + 24 * s, cy - 8 * s, 28 * s, 0, Math.PI * 2);
        ctx.arc(cx + 50 * s, cy, 22 * s, 0, Math.PI * 2);
        ctx.fill();
      };
      drawCloud(((w * 0.2 + localTime * 16) % (w + 180)) - 90, h * 0.22, 1.1);
      drawCloud(((w * 0.6 + localTime * 10) % (w + 180)) - 90, h * 0.3, 0.85);

      // Hills
      ctx.fillStyle = isLight ? 'rgba(15,23,42,0.12)' : 'rgba(15,23,42,0.45)';
      ctx.beginPath();
      ctx.moveTo(0, h);
      ctx.quadraticCurveTo(w * 0.3, h * 0.56, w * 0.62, h * 0.72);
      ctx.quadraticCurveTo(w * 0.85, h * 0.58, w, h * 0.7);
      ctx.lineTo(w, h);
      ctx.closePath();
      ctx.fill();
      break;
    }

    case 'workspace_desk': {
      // Modern studio window + monitor frame on right
      const mx = w * 0.52;
      const my = h * 0.22;
      ctx.fillStyle = isLight ? 'rgba(255,255,255,0.78)' : 'rgba(255,255,255,0.08)';
      ctx.strokeStyle = subtleStroke;
      ctx.lineWidth = 2;
      drawRoundedRect(ctx, mx, my, 460, 280, 18);
      ctx.fill();
      ctx.stroke();

      // UI bars inside monitor
      ctx.fillStyle = `${accent}cc`;
      drawRoundedRect(ctx, mx + 26, my + 30, 180, 18, 9);
      ctx.fill();
      ctx.fillStyle = subtleFill;
      drawRoundedRect(ctx, mx + 26, my + 66, 390, 12, 6);
      ctx.fill();
      drawRoundedRect(ctx, mx + 26, my + 90, 310, 12, 6);
      ctx.fill();
      drawRoundedRect(ctx, mx + 26, my + 126, 120, 110, 12);
      ctx.fill();
      ctx.fillStyle = `${accent}44`;
      drawRoundedRect(ctx, mx + 162, my + 126, 260, 110, 12);
      ctx.fill();
      // Animated cursor bar
      const pulseW = 80 + Math.sin(localTime * 3) * 40;
      ctx.fillStyle = accent;
      drawRoundedRect(ctx, mx + 184, my + 168, pulseW, 14, 7);
      ctx.fill();
      // Monitor stand
      ctx.fillStyle = subtleFill;
      ctx.fillRect(mx + 210, my + 280, 40, 46);
      drawRoundedRect(ctx, mx + 150, my + 324, 160, 14, 7);
      ctx.fill();
      break;
    }

    case 'split_compare': {
      ctx.fillStyle = `${accent}24`;
      ctx.fillRect(w * 0.5, 0, w * 0.5, h);
      ctx.strokeStyle = accent;
      ctx.lineWidth = 3;
      ctx.setLineDash([12, 10]);
      ctx.beginPath();
      ctx.moveTo(w * 0.5, 40);
      ctx.lineTo(w * 0.5, h - 140);
      ctx.stroke();
      ctx.setLineDash([]);

      // Two balanced geometric cards
      ctx.fillStyle = subtleFill;
      drawRoundedRect(ctx, w * 0.56, h * 0.24, 210, 260, 18);
      ctx.fill();
      ctx.fillStyle = `${accent}35`;
      drawRoundedRect(ctx, w * 0.76, h * 0.24, 210, 260, 18);
      ctx.fill();
      break;
    }

    case 'finale_cta':
    default: {
      // Concentric celebratory pulse rings
      const cx = w * 0.72;
      const cy = h * 0.44;
      for (let i = 0; i < 4; i++) {
        const r = 70 + ((localTime * 55 + i * 55) % 240);
        const alpha = Math.max(0, 1 - r / 310);
        ctx.strokeStyle = `${accent}${Math.floor(alpha * 110)
          .toString(16)
          .padStart(2, '0')}`;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.stroke();
      }
      // Play badge button
      ctx.fillStyle = accent;
      drawRoundedRect(ctx, cx - 72, cy - 50, 144, 100, 22);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(cx - 18, cy - 26);
      ctx.lineTo(cx + 30, cy);
      ctx.lineTo(cx - 18, cy + 26);
      ctx.closePath();
      ctx.fill();
      break;
    }
  }

  // Gentle ambient floating dust particles
  for (let i = 0; i < 12; i++) {
    const px = (i * 118 + localTime * (12 + (i % 4) * 5)) % w;
    const py = (i * 63 + Math.sin(localTime + i) * 26 + h) % (h - 100);
    ctx.fillStyle = subtleFill;
    ctx.beginPath();
    ctx.arc(px, py, 3 + (i % 3), 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

function drawCharacter(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  t: number,
  mood: CharacterMood,
  accent: string,
  isSpeaking: boolean
) {
  ctx.save();
  const bob = Math.sin(t * 2.6) * 5;
  ctx.translate(x, y + bob);
  ctx.scale(scale, scale);

  // Soft ground shadow
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.beginPath();
  ctx.ellipse(0, 152, 68, 12, 0, 0, Math.PI * 2);
  ctx.fill();

  // Torso (jacket)
  ctx.fillStyle = '#1e293b';
  drawRoundedRect(ctx, -56, 36, 112, 112, 34);
  ctx.fill();

  // Shirt + accent tie/scarf
  ctx.fillStyle = '#f8fafc';
  ctx.beginPath();
  ctx.moveTo(-22, 36);
  ctx.lineTo(22, 36);
  ctx.lineTo(0, 102);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = accent;
  ctx.beginPath();
  ctx.moveTo(-10, 44);
  ctx.lineTo(10, 44);
  ctx.lineTo(6, 92);
  ctx.lineTo(0, 102);
  ctx.lineTo(-6, 92);
  ctx.closePath();
  ctx.fill();

  // Gesture arms based on mood
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 22;
  ctx.lineCap = 'round';
  const wave = Math.sin(t * 4.2) * 14;
  if (mood === 'excited' || mood === 'celebrating') {
    // Both arms raised energetically
    ctx.beginPath();
    ctx.moveTo(-48, 56);
    ctx.lineTo(-86, 4 + wave * 0.5);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(48, 56);
    ctx.lineTo(86, 4 - wave * 0.5);
    ctx.stroke();
  } else if (mood === 'thinking') {
    // Right hand near chin
    ctx.beginPath();
    ctx.moveTo(-48, 60);
    ctx.lineTo(-68, 118);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(48, 60);
    ctx.lineTo(36, 16);
    ctx.stroke();
  } else {
    // Explaining hand raised toward the right board
    ctx.beginPath();
    ctx.moveTo(-48, 60);
    ctx.lineTo(-68, 114);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(48, 58);
    ctx.lineTo(96, 36 + wave * 0.45);
    ctx.stroke();
  }

  // Hands
  ctx.fillStyle = '#f2c6a0';
  if (mood === 'excited' || mood === 'celebrating') {
    ctx.beginPath();
    ctx.arc(-86, 4 + wave * 0.5, 13, 0, Math.PI * 2);
    ctx.arc(86, 4 - wave * 0.5, 13, 0, Math.PI * 2);
    ctx.fill();
  } else if (mood === 'thinking') {
    ctx.beginPath();
    ctx.arc(-68, 118, 12, 0, Math.PI * 2);
    ctx.arc(36, 16, 12, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.beginPath();
    ctx.arc(-68, 114, 12, 0, Math.PI * 2);
    ctx.arc(96, 36 + wave * 0.45, 13, 0, Math.PI * 2);
    ctx.fill();
  }

  // Neck
  ctx.fillStyle = '#e5b38a';
  ctx.fillRect(-13, 18, 26, 26);

  // Head
  ctx.fillStyle = '#f2c6a0';
  ctx.beginPath();
  ctx.arc(0, -24, 52, 0, Math.PI * 2);
  ctx.fill();

  // Hair cap
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.arc(0, -34, 52, Math.PI, Math.PI * 2);
  ctx.quadraticCurveTo(54, -22, 46, -12);
  ctx.quadraticCurveTo(22, -46, -46, -14);
  ctx.closePath();
  ctx.fill();

  // Ears
  ctx.fillStyle = '#e5b38a';
  ctx.beginPath();
  ctx.arc(-50, -20, 10, 0, Math.PI * 2);
  ctx.arc(50, -20, 10, 0, Math.PI * 2);
  ctx.fill();

  // Eyes (with blink)
  const isBlinking = Math.sin(t * 0.9) > 0.975;
  ctx.fillStyle = '#0f172a';
  if (isBlinking) {
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#0f172a';
    ctx.beginPath();
    ctx.moveTo(-25, -26);
    ctx.lineTo(-11, -26);
    ctx.moveTo(11, -26);
    ctx.lineTo(25, -26);
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.arc(-18, -26, 5.5, 0, Math.PI * 2);
    ctx.arc(18, -26, 5.5, 0, Math.PI * 2);
    ctx.fill();
    // Eye highlights
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(-16, -28, 2, 0, Math.PI * 2);
    ctx.arc(20, -28, 2, 0, Math.PI * 2);
    ctx.fill();
  }

  // Eyebrows per mood
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 3.5;
  ctx.lineCap = 'round';
  const browLift = mood === 'excited' || mood === 'warning' ? -6 : 0;
  ctx.beginPath();
  if (mood === 'warning') {
    ctx.moveTo(-28, -44);
    ctx.lineTo(-10, -37);
    ctx.moveTo(28, -44);
    ctx.lineTo(10, -37);
  } else {
    ctx.moveTo(-27, -40 + browLift);
    ctx.lineTo(-10, -40 + browLift);
    ctx.moveTo(10, -40 + browLift);
    ctx.lineTo(27, -40 + browLift);
  }
  ctx.stroke();

  // Mouth (animated lip sync when speaking!)
  const mouthOpen = isSpeaking ? 4 + Math.abs(Math.sin(t * 14)) * 9 : 0;
  ctx.fillStyle = '#7f1d1d';
  if (mouthOpen > 2.5) {
    ctx.beginPath();
    ctx.ellipse(0, -2, 11, mouthOpen, 0, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.strokeStyle = '#7f1d1d';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    if (mood === 'warning') {
      ctx.arc(0, 6, 10, Math.PI * 1.15, Math.PI * 1.85);
    } else {
      ctx.arc(0, -7, 13, 0.2, Math.PI - 0.2);
    }
    ctx.stroke();
  }

  ctx.restore();
}

export function renderAnimationFrame(options: {
  ctx: CanvasRenderingContext2D;
  width: number;
  height: number;
  timings: SceneTiming[];
  totalDurationSec: number;
  currentTimeSec: number;
  cues: SrtCue[];
  showSubtitles: boolean;
  isSpeaking: boolean;
}) {
  const {
    ctx,
    width,
    height,
    timings,
    totalDurationSec,
    currentTimeSec,
    cues,
    showSubtitles,
    isSpeaking,
  } = options;

  ctx.clearRect(0, 0, width, height);

  if (!timings.length) {
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, width, height);
    ctx.fillStyle = '#94a3b8';
    ctx.font = '600 28px "Hind Siliguri", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('প্রথমে প্রোডাকশন স্টুডিও থেকে স্ক্রিপ্ট তৈরি করুন', width / 2, height / 2);
    return;
  }

  const clampedTime = Math.max(0, Math.min(totalDurationSec, currentTimeSec));
  const activeIdx = Math.max(
    0,
    timings.findIndex((t) => clampedTime >= t.startSec && clampedTime <= t.endSec)
  );
  const current = timings[activeIdx] || timings[timings.length - 1];
  const scene = current.scene;
  const localTime = Math.max(0, clampedTime - current.startSec);
  const progress = Math.max(0, Math.min(1, localTime / Math.max(0.01, current.durationSec)));

  const bgPrimary = validHex(scene.bgPrimary, '#0f172a');
  const bgSecondary = validHex(scene.bgSecondary, '#1e293b');
  const accent = validHex(scene.accentColor, '#3b82f6');
  const isLight = isLightColor(bgPrimary);
  const textPrimary = isLight ? '#0f172a' : '#f8fafc';
  const textMuted = isLight ? 'rgba(15,23,42,0.72)' : 'rgba(248,250,252,0.78)';

  // Camera zoom/pan transform
  ctx.save();
  let zoom = 1;
  let panX = 0;
  if (scene.cameraMotion === 'zoom_in') zoom = 1 + progress * 0.05;
  else if (scene.cameraMotion === 'zoom_out') zoom = 1.05 - progress * 0.05;
  else if (scene.cameraMotion === 'pan_right') panX = -16 + progress * 32;
  else if (scene.cameraMotion === 'pan_left') panX = 16 - progress * 32;

  ctx.translate(width / 2 + panX, height / 2);
  ctx.scale(zoom, zoom);
  ctx.translate(-width / 2, -height / 2);

  // Gradient sky/studio background
  const bgGrad = ctx.createLinearGradient(0, 0, width, height);
  bgGrad.addColorStop(0, bgPrimary);
  bgGrad.addColorStop(1, bgSecondary);
  ctx.fillStyle = bgGrad;
  ctx.fillRect(-40, -40, width + 80, height + 80);

  // Scene procedural vector art
  drawSceneBackgroundArt(ctx, width, height, scene, localTime, progress, accent, isLight);
  ctx.restore();

  // Animated 2D Character on left-center
  drawCharacter(
    ctx,
    width * 0.21,
    height * 0.56,
    1.18,
    clampedTime,
    scene.characterMood || 'explaining',
    accent,
    isSpeaking
  );

  // Kinetic scene title & callout on upper center-right (fades smoothly in)
  const enterEase = Math.min(1, localTime / 0.45);
  const slideY = (1 - enterEase) * 20;
  ctx.save();
  ctx.globalAlpha = enterEase;

  // Scene kicker
  ctx.fillStyle = accent;
  ctx.font = '600 18px "JetBrains Mono", "Hind Siliguri", monospace';
  ctx.textAlign = 'left';
  ctx.fillText(
    `SCENE ${String(scene.sceneNumber).padStart(2, '0')} / ${String(timings.length).padStart(2, '0')}`,
    width * 0.42,
    height * 0.22 + slideY
  );

  // Main kinetic on-screen headline
  ctx.fillStyle = textPrimary;
  ctx.font = '700 46px "Hind Siliguri", "Bricolage Grotesque", sans-serif';
  const headlineLines = wrapText(
    ctx,
    scene.onScreenText || scene.visualTitle,
    width * 0.52
  ).slice(0, 2);
  headlineLines.forEach((line, i) => {
    ctx.fillText(line, width * 0.42, height * 0.31 + i * 56 + slideY);
  });

  // Short supporting visual title line
  ctx.fillStyle = textMuted;
  ctx.font = '500 22px "Hind Siliguri", sans-serif';
  const subLines = wrapText(ctx, scene.visualTitle, width * 0.5).slice(0, 2);
  subLines.forEach((line, i) => {
    ctx.fillText(
      line,
      width * 0.42,
      height * 0.31 + headlineLines.length * 56 + 18 + i * 32 + slideY
    );
  });
  ctx.restore();

  // Burned-in subtitle scrim & active SRT cue
  if (showSubtitles) {
    const activeCue =
      cues.find((c) => clampedTime >= c.startSec && clampedTime <= c.endSec) || null;
    const subText = activeCue?.text || scene.narration;

    if (subText) {
      const scrim = ctx.createLinearGradient(0, height - 150, 0, height);
      scrim.addColorStop(0, 'rgba(0,0,0,0)');
      scrim.addColorStop(0.5, 'rgba(2,6,23,0.68)');
      scrim.addColorStop(1, 'rgba(2,6,23,0.88)');
      ctx.fillStyle = scrim;
      ctx.fillRect(0, height - 150, width, 150);

      ctx.font = '600 28px "Hind Siliguri", sans-serif';
      ctx.textAlign = 'center';
      const lines = wrapText(ctx, subText, width * 0.84).slice(-2);
      const startY = height - (lines.length === 2 ? 70 : 42);
      lines.forEach((line, i) => {
        ctx.fillStyle = 'rgba(0,0,0,0.65)';
        ctx.fillText(line, width / 2 + 2, startY + i * 36 + 2);
        ctx.fillStyle = '#ffffff';
        ctx.fillText(line, width / 2, startY + i * 36);
      });
    }
  }

  // Smooth fade-in on very start of each scene
  if (localTime < 0.28) {
    ctx.fillStyle = `rgba(15,23,42,${((1 - localTime / 0.28) * 0.32).toFixed(3)})`;
    ctx.fillRect(0, 0, width, height);
  }

  // Crisp timeline progress bar along bottom edge
  const totalPct = totalDurationSec > 0 ? clampedTime / totalDurationSec : 0;
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  ctx.fillRect(0, height - 6, width, 6);
  ctx.fillStyle = accent;
  ctx.fillRect(0, height - 6, width * Math.max(0, Math.min(1, totalPct)), 6);
}
