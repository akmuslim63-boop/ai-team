import type { ThumbnailSpec } from '../types';

function validHex(input: string | undefined, fallback: string): string {
  if (!input) return fallback;
  return /^#[0-9a-fA-F]{6}$/.test(input.trim()) ? input.trim() : fallback;
}

function drawMotif(
  ctx: CanvasRenderingContext2D,
  motif: ThumbnailSpec['motif'],
  cx: number,
  cy: number,
  accent: string
) {
  ctx.save();
  ctx.translate(cx, cy);

  // Clean outer glow ring (restrained, geometric)
  ctx.strokeStyle = `${accent}55`;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(0, 0, 155, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = `${accent}26`;
  ctx.beginPath();
  ctx.arc(0, 0, 128, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = accent;
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 8;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  switch (motif) {
    case 'bolt':
      ctx.beginPath();
      ctx.moveTo(14, -84);
      ctx.lineTo(-42, 8);
      ctx.lineTo(4, 8);
      ctx.lineTo(-14, 84);
      ctx.lineTo(46, -12);
      ctx.lineTo(-2, -12);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    case 'chart':
      ctx.fillRect(-68, 12, 30, 56);
      ctx.fillRect(-16, -24, 30, 92);
      ctx.fillRect(36, -64, 30, 132);
      ctx.beginPath();
      ctx.moveTo(-64, 2);
      ctx.lineTo(-4, -36);
      ctx.lineTo(54, -76);
      ctx.stroke();
      break;
    case 'bulb':
      ctx.beginPath();
      ctx.arc(0, -18, 52, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-20, 36, 40, 20);
      ctx.fillRect(-14, 62, 28, 12);
      break;
    case 'shield':
      ctx.beginPath();
      ctx.moveTo(0, -78);
      ctx.lineTo(62, -48);
      ctx.lineTo(52, 26);
      ctx.quadraticCurveTo(0, 82, 0, 82);
      ctx.quadraticCurveTo(0, 82, -52, 26);
      ctx.lineTo(-62, -48);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    case 'star':
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const r = i % 2 === 0 ? 78 : 34;
        const a = (i * Math.PI) / 5 - Math.PI / 2;
        if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
        else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    case 'compass':
      ctx.beginPath();
      ctx.arc(0, 0, 68, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(0, -48);
      ctx.lineTo(18, 0);
      ctx.lineTo(0, 48);
      ctx.lineTo(-18, 0);
      ctx.closePath();
      ctx.fill();
      break;
    case 'rocket':
    default:
      ctx.rotate(-0.5);
      ctx.beginPath();
      ctx.ellipse(0, 0, 34, 72, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#f59e0b';
      ctx.beginPath();
      ctx.moveTo(-18, 72);
      ctx.lineTo(0, 112);
      ctx.lineTo(18, 72);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(0, -16, 14, 0, Math.PI * 2);
      ctx.fill();
      break;
  }

  ctx.restore();
}

export function drawThumbnailCanvas(canvas: HTMLCanvasElement, spec: ThumbnailSpec) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const w = 1280;
  const h = 720;
  canvas.width = w;
  canvas.height = h;

  const bg1 = validHex(spec.bgPrimary, '#0f172a');
  const bg2 = validHex(spec.bgSecondary, '#1e293b');
  const accent = validHex(spec.accentColor, '#f59e0b');
  const textColor = validHex(spec.textColor, '#ffffff');

  const grad = ctx.createLinearGradient(0, 0, w, h);
  grad.addColorStop(0, bg1);
  grad.addColorStop(1, bg2);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Subtle architectural grid lines
  ctx.strokeStyle = 'rgba(255,255,255,0.06)';
  ctx.lineWidth = 1.5;
  for (let x = 80; x < w; x += 80) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, h);
    ctx.stroke();
  }
  for (let y = 80; y < h; y += 80) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }

  // Right motif artwork
  drawMotif(ctx, spec.motif, w * 0.78, h * 0.5, accent);

  // Accent framing strip bottom
  ctx.fillStyle = accent;
  ctx.fillRect(0, h - 14, w, 14);

  // Kicker text
  ctx.fillStyle = accent;
  ctx.font = '700 30px "Hind Siliguri", "Bricolage Grotesque", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(spec.kicker || 'নতুন ভিডিও', 76, 170);

  // Big bold headline (max 3 wrapped lines)
  ctx.fillStyle = textColor;
  ctx.font = '700 94px "Hind Siliguri", "Bricolage Grotesque", sans-serif';
  const words = (spec.headline || 'ভিডিও থাম্বনেইল').trim().split(/\s+/);
  const lines: string[] = [];
  let line = words[0] || '';
  for (let i = 1; i < words.length; i++) {
    const candidate = `${line} ${words[i]}`;
    if (ctx.measureText(candidate).width <= 680) {
      line = candidate;
    } else {
      lines.push(line);
      line = words[i];
    }
  }
  lines.push(line);
  lines.slice(0, 3).forEach((ln, idx) => {
    ctx.fillStyle = 'rgba(0,0,0,0.42)';
    ctx.fillText(ln, 80, 294 + idx * 108 + 4);
    ctx.fillStyle = textColor;
    ctx.fillText(ln, 76, 294 + idx * 108);
  });

  // Subline
  if (spec.subline) {
    ctx.fillStyle = 'rgba(248,250,252,0.85)';
    ctx.font = '600 34px "Hind Siliguri", sans-serif';
    ctx.fillText(spec.subline, 76, 294 + Math.min(3, lines.length) * 108 + 20, 680);
  }
}
