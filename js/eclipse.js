import { clamp, randomRange } from './utils.js';

/**
 * Reusable renderer for the Eclipse Aperture scene.
 */
export class EclipseRenderer {
  constructor(config) {
    this.config = config;
    this.stars = this._createStars(config.background.starCount);
  }

  _createStars(count) {
    return Array.from({ length: count }, () => ({
      x: Math.random(),
      y: Math.random(),
      radius: randomRange(0.5, 1.8),
      alpha: randomRange(0.2, 0.85),
    }));
  }

  render(ctx, width, height, state) {
    const cx = width / 2;
    const cy = height / 2;
    const { eclipse } = this.config;
    const radius = clamp(
      Math.min(width, height) * eclipse.baseRadiusRatio,
      eclipse.minRadius,
      eclipse.maxRadius
    );
    const aperture = clamp(state.aperture, 0, 1);

    this._drawStars(ctx, width, height);
    this._drawCorona(ctx, cx, cy, radius, eclipse);
    this._drawSun(ctx, cx, cy, radius, eclipse);
    this._drawMoon(ctx, cx, cy, radius, aperture, eclipse);
    this._drawApertureRing(ctx, cx, cy, radius, eclipse);
  }

  _drawStars(ctx, width, height) {
    ctx.save();
    for (const star of this.stars) {
      ctx.fillStyle = `rgba(255, 255, 255, ${star.alpha})`;
      ctx.beginPath();
      ctx.arc(star.x * width, star.y * height, star.radius, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  _drawCorona(ctx, cx, cy, radius, eclipse) {
    const outerRadius = radius * eclipse.coronaMultiplier;
    const gradient = ctx.createRadialGradient(cx, cy, radius * 0.85, cx, cy, outerRadius);
    gradient.addColorStop(0, eclipse.colors.coronaInner);
    gradient.addColorStop(1, eclipse.colors.coronaOuter);

    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.arc(cx, cy, outerRadius, 0, Math.PI * 2);
    ctx.fill();
  }

  _drawSun(ctx, cx, cy, radius, eclipse) {
    const gradient = ctx.createRadialGradient(cx, cy, radius * 0.2, cx, cy, radius);
    gradient.addColorStop(0, eclipse.colors.sunCore);
    gradient.addColorStop(1, eclipse.colors.sunRim);

    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.fill();
  }

  _drawMoon(ctx, cx, cy, radius, aperture, eclipse) {
    // Aperture 0 = full eclipse, 1 = moon shifted away
    const offset = aperture * radius * 2.1;
    ctx.fillStyle = eclipse.colors.moon;
    ctx.beginPath();
    ctx.arc(cx + offset, cy, radius * 0.98, 0, Math.PI * 2);
    ctx.fill();
  }

  _drawApertureRing(ctx, cx, cy, radius, eclipse) {
    ctx.save();
    ctx.strokeStyle = eclipse.colors.apertureRing;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(cx, cy, radius * 1.18, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
}
