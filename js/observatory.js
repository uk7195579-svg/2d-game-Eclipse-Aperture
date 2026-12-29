import { clamp, lerp, randomRange } from './utils.js';

/**
 * Reusable 2D Canvas renderer for the Observatory Tutorial Room:
 * - Sky background with stars, distant mountains, and sun/eclipse
 * - Tall arched panoramic windows with brass mullions
 * - Curved left/right balconies with railings and a brass telescope
 * - Dynamic volumetric solar lighting shafts & floor light pools
 * - Subtle floating dust motes illuminated by the sunlight
 */
export class ObservatoryRenderer {
  constructor(config) {
    this.config = config;
    this.stars = Array.from({ length: 110 }, () => ({
      x: Math.random(),
      y: Math.random() * 0.62,
      r: randomRange(0.6, 1.9),
      a: randomRange(0.25, 0.9),
      twinkleOffset: randomRange(0, Math.PI * 2),
    }));

    this.motes = Array.from({ length: 36 }, () => ({
      x: Math.random(),
      y: randomRange(0.2, 0.9),
      vx: randomRange(-0.008, 0.008),
      vy: randomRange(-0.012, -0.003),
      r: randomRange(1, 2.4),
      a: randomRange(0.2, 0.7),
    }));
  }

  render(ctx, width, height, state) {
    const t = state.elapsed || 0;
    const aperture = clamp(state.aperture, 0, 1); // 0 = dim/eclipsed, 1 = bright solar light
    const lightPower = lerp(0.28, 1.0, aperture);

    this._drawSky(ctx, width, height, lightPower, t);
    this._drawMountains(ctx, width, height, lightPower);
    this._drawSunEclipse(ctx, width, height, aperture, lightPower);

    // Interior framing
    this._drawFloor(ctx, width, height, lightPower);
    this._drawWindowFrame(ctx, width, height, lightPower);
    this._drawSolarRays(ctx, width, height, lightPower, t);
    this._drawBalconies(ctx, width, height, lightPower);
    this._drawTelescope(ctx, width, height);
    this._drawAstrolabe(ctx, width, height, t, lightPower);
    this._drawDustMotes(ctx, width, height, lightPower, t);
    this._drawVignette(ctx, width, height);
  }

  _drawSky(ctx, w, h, lightPower, t) {
    const sky = ctx.createLinearGradient(0, 0, 0, h * 0.72);
    sky.addColorStop(0, `rgb(${Math.round(lerp(6, 18, lightPower))}, ${Math.round(lerp(10, 28, lightPower))}, ${Math.round(lerp(24, 58, lightPower))})`);
    sky.addColorStop(0.55, `rgb(${Math.round(lerp(18, 62, lightPower))}, ${Math.round(lerp(24, 48, lightPower))}, ${Math.round(lerp(48, 86, lightPower))})`);
    sky.addColorStop(1, `rgb(${Math.round(lerp(52, 235, lightPower))}, ${Math.round(lerp(36, 148, lightPower))}, ${Math.round(lerp(48, 84, lightPower))})`);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);

    // Twinkling stars (fade slightly in bright sunlight)
    const starFade = lerp(1, 0.35, lightPower);
    for (const s of this.stars) {
      const twinkle = 0.7 + 0.3 * Math.sin(t * 2 + s.twinkleOffset);
      ctx.fillStyle = `rgba(255, 248, 230, ${s.a * twinkle * starFade})`;
      ctx.beginPath();
      ctx.arc(s.x * w, s.y * h, s.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  _drawMountains(ctx, w, h, lightPower) {
    const horizonY = h * 0.68;

    // Far ridge
    ctx.fillStyle = `rgba(${Math.round(lerp(14, 42, lightPower))}, ${Math.round(lerp(16, 36, lightPower))}, ${Math.round(lerp(32, 60, lightPower))}, 0.95)`;
    ctx.beginPath();
    ctx.moveTo(0, horizonY);
    ctx.lineTo(w * 0.12, horizonY - h * 0.08);
    ctx.lineTo(w * 0.28, horizonY - h * 0.03);
    ctx.lineTo(w * 0.44, horizonY - h * 0.11);
    ctx.lineTo(w * 0.62, horizonY - h * 0.05);
    ctx.lineTo(w * 0.78, horizonY - h * 0.13);
    ctx.lineTo(w * 0.92, horizonY - h * 0.06);
    ctx.lineTo(w, horizonY - h * 0.09);
    ctx.lineTo(w, h);
    ctx.lineTo(0, h);
    ctx.closePath();
    ctx.fill();
  }

  _drawSunEclipse(ctx, w, h, aperture, lightPower) {
    const cx = w * 0.5;
    const cy = h * 0.36;
    const r = clamp(Math.min(w, h) * 0.11, 44, 110);

    // Outer solar corona
    const corona = ctx.createRadialGradient(cx, cy, r * 0.8, cx, cy, r * 3.1);
    corona.addColorStop(0, `rgba(255, 200, 105, ${lerp(0.35, 0.72, lightPower)})`);
    corona.addColorStop(0.5, `rgba(255, 145, 55, ${lerp(0.12, 0.28, lightPower)})`);
    corona.addColorStop(1, 'rgba(255, 120, 30, 0)');
    ctx.fillStyle = corona;
    ctx.beginPath();
    ctx.arc(cx, cy, r * 3.1, 0, Math.PI * 2);
    ctx.fill();

    // Sun disc
    const sunGrad = ctx.createRadialGradient(cx, cy, r * 0.15, cx, cy, r);
    sunGrad.addColorStop(0, '#fff9e0');
    sunGrad.addColorStop(1, '#ff9d2e');
    ctx.fillStyle = sunGrad;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();

    // Moon silhouette shifting based on aperture
    const offset = aperture * r * 1.95;
    ctx.fillStyle = '#090b14';
    ctx.beginPath();
    ctx.arc(cx + offset, cy, r * 0.96, 0, Math.PI * 2);
    ctx.fill();
  }

  _drawFloor(ctx, w, h, lightPower) {
    const floorTop = h * 0.69;

    const floorGrad = ctx.createLinearGradient(0, floorTop, 0, h);
    floorGrad.addColorStop(0, '#1e2030');
    floorGrad.addColorStop(1, '#0d0f18');
    ctx.fillStyle = floorGrad;
    ctx.fillRect(0, floorTop, w, h - floorTop);

    // Perspective stone tiles
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 220, 165, 0.08)';
    ctx.lineWidth = 1;
    const vanishX = w * 0.5;
    const vanishY = h * 0.42;
    for (let i = -8; i <= 8; i++) {
      ctx.beginPath();
      ctx.moveTo(vanishX + i * w * 0.03, floorTop);
      ctx.lineTo(vanishX + i * w * 0.16, h);
      ctx.stroke();
    }
    for (let j = 1; j <= 6; j++) {
      const y = floorTop + Math.pow(j / 6, 1.5) * (h - floorTop);
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }

    // Warm sunlit pool on the floor
    const pool = ctx.createRadialGradient(w * 0.5, h * 0.82, 10, w * 0.5, h * 0.82, w * 0.34);
    pool.addColorStop(0, `rgba(255, 198, 105, ${lerp(0.12, 0.42, lightPower)})`);
    pool.addColorStop(1, 'rgba(255, 165, 65, 0)');
    ctx.fillStyle = pool;
    ctx.fillRect(0, floorTop, w, h - floorTop);
    ctx.restore();
  }

  _drawWindowFrame(ctx, w, h, lightPower) {
    const cx = w * 0.5;
    const archW = w * 0.62;
    const archLeft = cx - archW / 2;
    const archRight = cx + archW / 2;
    const baseY = h * 0.69;
    const springY = h * 0.38;

    // Dark observatory interior walls around the panoramic arched window
    ctx.save();
    ctx.fillStyle = '#111420';
    ctx.beginPath();
    ctx.rect(0, 0, w, baseY);
    ctx.moveTo(archLeft, baseY);
    ctx.lineTo(archLeft, springY);
    ctx.quadraticCurveTo(archLeft, h * 0.06, cx, h * 0.06);
    ctx.quadraticCurveTo(archRight, h * 0.06, archRight, springY);
    ctx.lineTo(archRight, baseY);
    ctx.closePath();
    ctx.fill('evenodd');

    // Brass rim highlight along the arch
    ctx.strokeStyle = `rgba(222, 178, 108, ${lerp(0.45, 0.9, lightPower)})`;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(archLeft, baseY);
    ctx.lineTo(archLeft, springY);
    ctx.quadraticCurveTo(archLeft, h * 0.06, cx, h * 0.06);
    ctx.quadraticCurveTo(archRight, h * 0.06, archRight, springY);
    ctx.lineTo(archRight, baseY);
    ctx.stroke();

    // Vertical & horizontal brass window mullions
    ctx.strokeStyle = 'rgba(28, 30, 44, 0.95)';
    ctx.lineWidth = 5;
    for (const frac of [0.28, 0.72]) {
      const mx = archLeft + archW * frac;
      ctx.beginPath();
      ctx.moveTo(mx, h * 0.14);
      ctx.lineTo(mx, baseY);
      ctx.stroke();
    }
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(archLeft, h * 0.48);
    ctx.lineTo(archRight, h * 0.48);
    ctx.stroke();
    ctx.restore();
  }

  _drawSolarRays(ctx, w, h, lightPower, t) {
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    const shimmer = 0.92 + 0.08 * Math.sin(t * 1.4);
    const alpha = lerp(0.05, 0.22, lightPower) * shimmer;

    const rays = [
      { topL: 0.36, topR: 0.44, botL: 0.18, botR: 0.42 },
      { topL: 0.45, topR: 0.55, botL: 0.38, botR: 0.62 },
      { topL: 0.56, topR: 0.64, botL: 0.58, botR: 0.82 },
    ];

    for (const ray of rays) {
      const grad = ctx.createLinearGradient(w * 0.5, h * 0.22, w * 0.5, h * 0.95);
      grad.addColorStop(0, `rgba(255, 224, 150, ${alpha})`);
      grad.addColorStop(0.7, `rgba(255, 180, 90, ${alpha * 0.45})`);
      grad.addColorStop(1, 'rgba(255, 150, 60, 0)');

      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(w * ray.topL, h * 0.22);
      ctx.lineTo(w * ray.topR, h * 0.22);
      ctx.lineTo(w * ray.botR, h * 0.95);
      ctx.lineTo(w * ray.botL, h * 0.95);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  _drawBalconies(ctx, w, h, lightPower) {
    const deckY = h * 0.56;
    const railY = deckY - h * 0.065;
    const edgeColor = `rgba(218, 174, 102, ${lerp(0.35, 0.78, lightPower)})`;

    const drawSideBalcony = (isLeft) => {
      const outerX = isLeft ? 0 : w;
      const innerX = isLeft ? w * 0.25 : w * 0.75;
      const step = isLeft ? 1 : -1;

      // Balcony deck
      ctx.fillStyle = '#191d2e';
      ctx.fillRect(Math.min(outerX, innerX), deckY, Math.abs(innerX - outerX), 14);
      ctx.fillStyle = edgeColor;
      ctx.fillRect(Math.min(outerX, innerX), deckY, Math.abs(innerX - outerX), 2);

      // Top handrail
      ctx.strokeStyle = edgeColor;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(outerX, railY);
      ctx.lineTo(innerX, railY);
      ctx.stroke();

      // Balusters
      ctx.strokeStyle = 'rgba(200, 165, 110, 0.42)';
      ctx.lineWidth = 1.5;
      for (let i = 1; i <= 7; i++) {
        const bx = outerX + step * (w * 0.25) * (i / 7);
        ctx.beginPath();
        ctx.moveTo(bx, railY);
        ctx.lineTo(bx, deckY);
        ctx.stroke();
      }
    };

    drawSideBalcony(true);
    drawSideBalcony(false);
  }

  _drawTelescope(ctx, w, h) {
    // Positioned on the left balcony
    const baseX = w * 0.14;
    const deckY = h * 0.56;

    ctx.save();
    // Tripod legs
    ctx.strokeStyle = '#3a342c';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(baseX, deckY - 34);
    ctx.lineTo(baseX - 18, deckY);
    ctx.moveTo(baseX, deckY - 34);
    ctx.lineTo(baseX + 18, deckY);
    ctx.moveTo(baseX, deckY - 34);
    ctx.lineTo(baseX, deckY + 2);
    ctx.stroke();

    // Brass telescope tube aimed at the eclipse
    ctx.translate(baseX, deckY - 36);
    ctx.rotate(-0.42);
    const tubeGrad = ctx.createLinearGradient(0, -6, 0, 6);
    tubeGrad.addColorStop(0, '#f2ca7e');
    tubeGrad.addColorStop(1, '#7a5624');
    ctx.fillStyle = tubeGrad;
    ctx.fillRect(-16, -6, 62, 12);
    ctx.fillStyle = '#c99748';
    ctx.fillRect(42, -8, 10, 16);
    ctx.restore();
  }

  _drawAstrolabe(ctx, w, h, t, lightPower) {
    const cx = w * 0.5;
    const cy = h * 0.16;
    const r = clamp(Math.min(w, h) * 0.045, 20, 38);

    ctx.save();
    ctx.strokeStyle = `rgba(232, 190, 118, ${lerp(0.4, 0.9, lightPower)})`;
    ctx.lineWidth = 2;
    // Hanging rod
    ctx.beginPath();
    ctx.moveTo(cx, 0);
    ctx.lineTo(cx, cy - r);
    ctx.stroke();

    // Outer & inner rings
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(t * 0.35);
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 0.92, r * 0.36, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    ctx.fillStyle = '#ffd584';
    ctx.beginPath();
    ctx.arc(cx, cy, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  _drawDustMotes(ctx, w, h, lightPower, t) {
    const brightness = lerp(0.25, 0.9, lightPower);
    for (const m of this.motes) {
      const mx = ((m.x + m.vx * t) % 1 + 1) % 1;
      const my = ((m.y + m.vy * t) % 1 + 1) % 1;
      ctx.fillStyle = `rgba(255, 232, 178, ${m.a * brightness})`;
      ctx.beginPath();
      ctx.arc(mx * w, my * h, m.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  _drawVignette(ctx, w, h) {
    const vig = ctx.createRadialGradient(w * 0.5, h * 0.48, Math.min(w, h) * 0.25, w * 0.5, h * 0.5, Math.max(w, h) * 0.72);
    vig.addColorStop(0, 'rgba(0, 0, 0, 0)');
    vig.addColorStop(1, 'rgba(4, 6, 12, 0.62)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, w, h);
  }
}
