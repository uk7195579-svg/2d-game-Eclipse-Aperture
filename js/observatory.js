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
    const angle = state.apertureAngle || 0;
    const focus = clamp(state.focus ?? 0.5, 0, 1);
    const apertures = state.apertures || [
      { id: 1, xFrac: 0.39, angle, opening: aperture, focus },
    ];
    const activeIndex = state.activeApertureIndex ?? 0;
    const sunFade = clamp(state.sunFade ?? 1, 0.18, 1);
    const pulseFade = 0.8 + 0.2 * Math.sin(t * 2.4);
    const lightPower = lerp(0.22, 1.0, aperture) * sunFade * pulseFade;

    this._drawSky(ctx, width, height, lightPower, t);
    this._drawMountains(ctx, width, height, lightPower);
    this._drawCelestialSystem(ctx, width, height, aperture, lightPower, t, angle, focus, apertures, activeIndex);

    // Interior framing
    this._drawFloor(ctx, width, height, lightPower);
    this._drawWindowFrame(ctx, width, height, lightPower);
    this._drawSideWindows(ctx, width, height, lightPower);
    this._drawSolarRays(ctx, width, height, lightPower, t);
    this._drawBalconies(ctx, width, height, lightPower);
    this._drawAperturePlatform(ctx, width, height, lightPower, t);
    this._drawObstacles(ctx, width, height, t, lightPower);
    this._drawSentries(ctx, width, height, lightPower, t, state.soundLevel || 0);
    this._drawTelescope(ctx, width, height);
    this._drawAstrolabe(ctx, width, height, t, lightPower);
    this._drawDustMotes(ctx, width, height, lightPower, t);
    this._drawShadowSweep(ctx, width, height, t, sunFade);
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

    // Cosmic nebula & soft aurora glow in the upper observatory sky
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    const nebX = w * (0.35 + 0.3 * ((Math.sin(t * 0.18) + 1) / 2));
    const nebula = ctx.createRadialGradient(nebX, h * 0.22, 10, nebX, h * 0.22, w * 0.42);
    nebula.addColorStop(0, `rgba(110, 82, 210, ${lerp(0.24, 0.08, lightPower)})`);
    nebula.addColorStop(0.5, `rgba(45, 165, 210, ${lerp(0.14, 0.05, lightPower)})`);
    nebula.addColorStop(1, 'rgba(20, 30, 60, 0)');
    ctx.fillStyle = nebula;
    ctx.fillRect(0, 0, w, h * 0.72);
    ctx.restore();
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

  _drawCelestialSystem(ctx, w, h, aperture, lightPower, t, angle = 0, focus = 0.5, apertures = [], activeIndex = 0) {
    // Positioned horizontally inside the arched panoramic window
    const cy = h * 0.37;
    const scale = clamp(Math.min(w, h) / 720, 0.55, 1.35);

    const sunX = w * 0.29;
    const sunR = 34 * scale;

    const list = apertures.length
      ? apertures
      : [{ id: 1, xFrac: 0.42, angle, opening: aperture, focus }];

    const moonX = w * 0.58;
    // Continuous lunar motion + subtle secondary sweep requiring real-time aperture tracking
    const moonY = cy + (Math.sin(t * 0.75) * 44 + Math.sin(t * 1.95) * 16) * scale;
    const moonR = 16 * scale;
    const penumbraDrift = Math.sin(t * 1.85) * 24 * scale;

    const earthX = w * 0.70;
    const earthR = 32 * scale;

    // 1. Connected interactive light paths: Sun -> A1 -> A2 -> ... -> Moon -> Earth
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    let prevX = sunX;
    let prevY = cy;
    let prevHalf = sunR * 0.85;
    let currentAngle = list[0].angle;
    let currentFocus = list[0].focus;

    for (let i = 0; i < list.length; i++) {
      const ap = list[i];
      const ax = w * ap.xFrac;
      const slitHalf = lerp(7 * scale, 40 * scale, clamp(ap.opening, 0, 1));
      const ay = cy + (i === 0 ? 0 : Math.tan(list[i - 1].angle) * (ax - w * list[i - 1].xFrac));
      const grad = ctx.createLinearGradient(prevX, prevY, ax, ay);
      grad.addColorStop(0, `rgba(255, 224, 140, ${lerp(0.18, 0.46, lightPower)})`);
      grad.addColorStop(1, `rgba(255, 192, 95, ${lerp(0.12, 0.34, lightPower)})`);
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(prevX, prevY - prevHalf);
      ctx.lineTo(ax, ay - slitHalf);
      ctx.lineTo(ax, ay + slitHalf);
      ctx.lineTo(prevX, prevY + prevHalf);
      ctx.closePath();
      ctx.fill();

      prevX = ax;
      prevY = ay;
      prevHalf = slitHalf;
      currentAngle = ap.angle;
      currentFocus = ap.focus;
    }

    // Final beam from last aperture toward Moon & Earth
    const apertureX = prevX;
    const lastBeamY = prevY;
    const slitHalf = prevHalf;
    const beamDist = earthX + earthR * 1.4 - apertureX;
    const beamSpread = lerp(2.2, 0.55, currentFocus);
    const beamEndY = lastBeamY + Math.tan(currentAngle) * beamDist;
    const beamEndHalf = slitHalf * beamSpread;

    const beamGrad = ctx.createLinearGradient(apertureX, lastBeamY, earthX + earthR, beamEndY);
    beamGrad.addColorStop(0, `rgba(255, 224, 140, ${lerp(0.18, 0.48, lightPower) * lerp(0.85, 1.2, currentFocus)})`);
    beamGrad.addColorStop(0.5, `rgba(255, 192, 95, ${lerp(0.1, 0.3, lightPower)})`);
    beamGrad.addColorStop(1, 'rgba(255, 165, 65, 0)');
    ctx.fillStyle = beamGrad;
    ctx.beginPath();
    ctx.moveTo(apertureX, lastBeamY - slitHalf);
    ctx.lineTo(earthX + earthR * 1.4, beamEndY - beamEndHalf);
    ctx.lineTo(earthX + earthR * 1.4, beamEndY + beamEndHalf);
    ctx.lineTo(apertureX, lastBeamY + slitHalf);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    const apertureHalfHeight = 52 * scale;
    angle = currentAngle;
    focus = currentFocus;

    // 2. Sun (with corona glow)
    const corona = ctx.createRadialGradient(sunX, cy, sunR * 0.6, sunX, cy, sunR * 3.2);
    corona.addColorStop(0, `rgba(255, 210, 120, ${lerp(0.45, 0.85, lightPower)})`);
    corona.addColorStop(0.5, `rgba(255, 145, 45, ${lerp(0.14, 0.32, lightPower)})`);
    corona.addColorStop(1, 'rgba(255, 120, 30, 0)');
    ctx.fillStyle = corona;
    ctx.beginPath();
    ctx.arc(sunX, cy, sunR * 3.2, 0, Math.PI * 2);
    ctx.fill();

    const sunGrad = ctx.createRadialGradient(sunX, cy, sunR * 0.15, sunX, cy, sunR);
    sunGrad.addColorStop(0, '#fffbe6');
    sunGrad.addColorStop(0.7, '#ffb838');
    sunGrad.addColorStop(1, '#ff7b00');
    ctx.fillStyle = sunGrad;
    ctx.beginPath();
    ctx.arc(sunX, cy, sunR, 0, Math.PI * 2);
    ctx.fill();

    // Dynamic diamond-ring flare around the Sun's upper limb
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    const flareA = (0.35 + 0.25 * Math.sin(t * 2.2)) * lightPower;
    const flare = ctx.createRadialGradient(sunX + sunR * 0.72, cy - sunR * 0.45, 1, sunX + sunR * 0.72, cy - sunR * 0.45, sunR * 1.4);
    flare.addColorStop(0, `rgba(255, 252, 230, ${flareA})`);
    flare.addColorStop(0.35, `rgba(255, 195, 110, ${flareA * 0.45})`);
    flare.addColorStop(1, 'rgba(255, 140, 45, 0)');
    ctx.fillStyle = flare;
    ctx.beginPath();
    ctx.arc(sunX + sunR * 0.72, cy - sunR * 0.45, sunR * 1.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // 3. Synchronized Umbra & Penumbra mechanics requiring all apertures to align
    const beamYAtMoon = lastBeamY + Math.tan(angle) * (moonX - apertureX);
    const beamYAtEarth = lastBeamY + Math.tan(angle) * (earthX - apertureX);
    const moonMiss = Math.abs(beamYAtMoon - moonY);
    const moonAlignment = clamp(1 - moonMiss / (moonR * 3.4), 0, 1);

    // Measure how cleanly the ray chain stays synchronized through A1 -> A2 -> A3
    let syncSum = 0;
    for (let i = 0; i < list.length; i++) {
      const ap = list[i];
      const nextAngle = i < list.length - 1 ? list[i + 1].angle : ap.angle;
      const angleDiff = Math.abs(ap.angle - nextAngle);
      syncSum += clamp(1 - angleDiff / 0.55, 0, 1);
    }
    const chainSync = list.length ? syncSum / list.length : 1;

    const alignment = clamp(moonAlignment * (0.35 + 0.65 * chainSync), 0, 1);
    const sharpness = clamp(alignment * (0.45 + 0.55 * focus), 0, 1);
    this.lastAlignment = alignment;
    this.lastSharpness = sharpness;

    // Project the shadow center along the light direction onto Earth
    const shadowSlope = Math.tan(angle);
    const dxToEarth = earthX - moonX;
    const shadowAtEarthY = moonY + shadowSlope * dxToEarth;
    const umbraPulse = 0.84 + 0.24 * Math.sin(t * 3.1);
    const umbraHalfEnd = lerp(moonR * 0.9, moonR * 0.42, sharpness) * umbraPulse;
    const penumbraHalfEnd = lerp(moonR * 2.8, moonR * 1.45, sharpness) * (0.9 + 0.18 * Math.cos(t * 2.3));

    ctx.save();
    // Penumbra (continuously sweeping soft outer shadow cone)
    const penGrad = ctx.createLinearGradient(moonX, moonY, earthX + earthR * 0.7, shadowAtEarthY + penumbraDrift);
    penGrad.addColorStop(0, `rgba(4, 6, 14, ${lerp(0.16, 0.38, lightPower) * (0.4 + 0.6 * alignment)})`);
    penGrad.addColorStop(1, `rgba(4, 6, 14, ${lerp(0.06, 0.24, lightPower) * alignment})`);
    ctx.fillStyle = penGrad;
    ctx.beginPath();
    ctx.moveTo(moonX, moonY - moonR * 0.98);
    ctx.lineTo(earthX + earthR * 0.7, shadowAtEarthY + penumbraDrift - penumbraHalfEnd);
    ctx.lineTo(earthX + earthR * 0.7, shadowAtEarthY + penumbraDrift + penumbraHalfEnd);
    ctx.lineTo(moonX, moonY + moonR * 0.98);
    ctx.closePath();
    ctx.fill();

    // Umbra (crisp inner shadow cone — sharpest when aligned & focused)
    ctx.fillStyle = `rgba(2, 4, 10, ${lerp(0.25, 0.88, sharpness) * lightPower})`;
    ctx.beginPath();
    ctx.moveTo(moonX, moonY - moonR * 0.95);
    ctx.lineTo(earthX + earthR * 0.45, shadowAtEarthY - umbraHalfEnd);
    ctx.lineTo(earthX + earthR * 0.45, shadowAtEarthY + umbraHalfEnd);
    ctx.lineTo(moonX, moonY + moonR * 0.95);
    ctx.closePath();
    ctx.fill();

    // Subtle tangent guide rays for sharp silhouette alignment feedback
    if (alignment > 0.25) {
      ctx.strokeStyle = `rgba(255, 224, 150, ${alignment * 0.28})`;
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(moonX, moonY - moonR);
      ctx.lineTo(earthX + earthR * 0.4, shadowAtEarthY - umbraHalfEnd);
      ctx.moveTo(moonX, moonY + moonR);
      ctx.lineTo(earthX + earthR * 0.4, shadowAtEarthY + umbraHalfEnd);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.restore();

    // 4. Aperture Objects (independently rotatable brass blades framing the light path)
    const bladeW = 10 * scale;
    for (let i = 0; i < list.length; i++) {
      const ap = list[i];
      const ax = w * ap.xFrac;
      const apSlit = lerp(7 * scale, 40 * scale, clamp(ap.opening, 0, 1));
      const isSelected = i === activeIndex;

      ctx.save();
      ctx.translate(ax, cy);
      ctx.rotate(ap.angle);
      const drawBlade = (yStart, yEnd) => {
        const grad = ctx.createLinearGradient(-bladeW / 2, 0, bladeW / 2, 0);
        grad.addColorStop(0, '#5e4320');
        grad.addColorStop(0.5, isSelected ? '#ffe099' : '#d4a65a');
        grad.addColorStop(1, '#4a3316');
        ctx.fillStyle = grad;
        ctx.fillRect(-bladeW / 2, yStart, bladeW, yEnd - yStart);
        ctx.strokeStyle = isSelected ? 'rgba(255, 240, 185, 0.95)' : 'rgba(255, 224, 150, 0.55)';
        ctx.lineWidth = isSelected ? 1.8 : 1.1;
        ctx.strokeRect(-bladeW / 2, yStart, bladeW, yEnd - yStart);
      };
      drawBlade(-apertureHalfHeight, -apSlit);
      drawBlade(apSlit, apertureHalfHeight);
      ctx.restore();

    // Label above each aperture + coordinated link status node
      ctx.save();
      ctx.fillStyle = isSelected ? '#ffe099' : 'rgba(200, 185, 155, 0.7)';
      ctx.font = '700 10px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`A${ap.id}`, ax, cy - apertureHalfHeight - 10);

      const nodeSynced = i === list.length - 1 || Math.abs(ap.angle - list[i + 1].angle) < 0.16;
      ctx.fillStyle = nodeSynced ? '#ffd97d' : '#ff6b6b';
      ctx.beginPath();
      ctx.arc(ax, cy, isSelected ? 4.2 : 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 5. Moon (lit side facing Sun, dark side facing Earth)
    ctx.save();
    ctx.beginPath();
    ctx.arc(moonX, moonY, moonR, 0, Math.PI * 2);
    ctx.clip();
    const moonGrad = ctx.createRadialGradient(
      moonX - moonR * 0.55,
      moonY - moonR * 0.2,
      moonR * 0.1,
      moonX,
      moonY,
      moonR * 1.1
    );
    moonGrad.addColorStop(0, '#e6e8f0');
    moonGrad.addColorStop(0.55, '#686e82');
    moonGrad.addColorStop(1, '#090b12');
    ctx.fillStyle = moonGrad;
    ctx.fillRect(moonX - moonR, moonY - moonR, moonR * 2, moonR * 2);
    ctx.restore();

    // 6. Earth (atmosphere glow, day/night shading, and eclipse shadow spot)
    ctx.save();
    // Atmospheric rim glow
    const atmo = ctx.createRadialGradient(earthX, cy, earthR * 0.85, earthX, cy, earthR * 1.38);
    atmo.addColorStop(0, `rgba(90, 175, 255, ${lerp(0.28, 0.55, lightPower)})`);
    atmo.addColorStop(1, 'rgba(50, 120, 255, 0)');
    ctx.fillStyle = atmo;
    ctx.beginPath();
    ctx.arc(earthX, cy, earthR * 1.38, 0, Math.PI * 2);
    ctx.fill();

    ctx.beginPath();
    ctx.arc(earthX, cy, earthR, 0, Math.PI * 2);
    ctx.clip();

    // Ocean base
    const earthGrad = ctx.createRadialGradient(
      earthX - earthR * 0.5,
      cy - earthR * 0.25,
      earthR * 0.15,
      earthX,
      cy,
      earthR * 1.15
    );
    earthGrad.addColorStop(0, '#4bb8ff');
    earthGrad.addColorStop(0.55, '#19549c');
    earthGrad.addColorStop(1, '#070b18');
    ctx.fillStyle = earthGrad;
    ctx.fillRect(earthX - earthR, cy - earthR, earthR * 2, earthR * 2);

    // Subtle continents
    ctx.fillStyle = 'rgba(72, 168, 98, 0.65)';
    ctx.beginPath();
    ctx.ellipse(earthX - earthR * 0.25, cy - earthR * 0.2, earthR * 0.3, earthR * 0.18, -0.3, 0, Math.PI * 2);
    ctx.ellipse(earthX + earthR * 0.18, cy + earthR * 0.25, earthR * 0.26, earthR * 0.2, 0.4, 0, Math.PI * 2);
    ctx.fill();

    // Umbra/Penumbra eclipse silhouette cast onto Earth's day side
    const spotY = lerp(shadowAtEarthY, beamYAtEarth, 0.15);
    const spotOuterR = lerp(moonR * 1.45, moonR * 0.82, sharpness);
    const spotInnerR = lerp(moonR * 0.35, moonR * 0.12, sharpness);
    const spot = ctx.createRadialGradient(
      earthX - earthR * 0.36,
      spotY,
      spotInnerR,
      earthX - earthR * 0.36,
      spotY,
      spotOuterR
    );
    spot.addColorStop(0, `rgba(2, 4, 10, ${lerp(0.35, 0.95, sharpness)})`);
    spot.addColorStop(lerp(0.45, 0.72, sharpness), `rgba(2, 4, 10, ${lerp(0.18, 0.65, sharpness)})`);
    spot.addColorStop(1, 'rgba(2, 4, 10, 0)');
    ctx.fillStyle = spot;
    ctx.fillRect(earthX - earthR, cy - earthR, earthR * 2, earthR * 2);
    ctx.restore();

    // 7. Multiple Silhouette Capture Targets on Earth with distinct alignment requirements & glow effects
    const targets = [
      { id: 'T1', dy: 0, req: 0.70, color: '100, 220, 255' },
      { id: 'T2', dy: -earthR * 0.48, req: 0.80, color: '255, 195, 85' },
      { id: 'T3', dy: earthR * 0.48, req: 0.88, color: '195, 130, 255' },
    ];
    for (const tgt of targets) {
      const tx = earthX - earthR * 0.36;
      const ty = cy + tgt.dy;
      const dist = Math.abs(spotY - ty);
      const locked = dist < earthR * 0.35 && alignment >= tgt.req;
      const pulse = locked ? 0.75 + 0.25 * Math.sin(t * 6) : 0.45;

      ctx.save();
      if (locked) {
        const glow = ctx.createRadialGradient(tx, ty, 2, tx, ty, 16 * scale);
        glow.addColorStop(0, `rgba(${tgt.color}, 0.85)`);
        glow.addColorStop(1, `rgba(${tgt.color}, 0)`);
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(tx, ty, 16 * scale, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.strokeStyle = `rgba(${tgt.color}, ${pulse})`;
      ctx.lineWidth = locked ? 2.2 : 1.2;
      ctx.beginPath();
      ctx.arc(tx, ty, (locked ? 9 : 7) * scale, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = `rgba(${tgt.color}, ${locked ? 1 : 0.72})`;
      ctx.font = '700 8px system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(`${tgt.id} (${Math.round(tgt.req * 100)}%)`, earthX + earthR + 8, ty + 3);
      ctx.restore();
    }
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
    const edgeColor = `rgba(218, 174, 102, ${lerp(0.35, 0.8, lightPower)})`;

    // Grand upper observatory dome ribs
    ctx.save();
    ctx.strokeStyle = `rgba(218, 174, 102, ${lerp(0.18, 0.38, lightPower)})`;
    ctx.lineWidth = 2;
    for (const frac of [0.22, 0.36, 0.5, 0.64, 0.78]) {
      ctx.beginPath();
      ctx.moveTo(w * 0.5, -h * 0.04);
      ctx.quadraticCurveTo(w * frac, h * 0.08, w * frac, h * 0.24);
      ctx.stroke();
    }
    ctx.restore();

    const drawSideBalcony = (isLeft, deckY, widthFrac) => {
      const railY = deckY - h * 0.055;
      const outerX = isLeft ? 0 : w;
      const innerX = isLeft ? w * widthFrac : w * (1 - widthFrac);
      const step = isLeft ? 1 : -1;

      ctx.fillStyle = '#191d2e';
      ctx.fillRect(Math.min(outerX, innerX), deckY, Math.abs(innerX - outerX), 12);
      ctx.fillStyle = edgeColor;
      ctx.fillRect(Math.min(outerX, innerX), deckY, Math.abs(innerX - outerX), 2);

      ctx.strokeStyle = edgeColor;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(outerX, railY);
      ctx.lineTo(innerX, railY);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(200, 165, 110, 0.42)';
      ctx.lineWidth = 1.4;
      for (let i = 1; i <= 6; i++) {
        const bx = outerX + step * (w * widthFrac) * (i / 6);
        ctx.beginPath();
        ctx.moveTo(bx, railY);
        ctx.lineTo(bx, deckY);
        ctx.stroke();
      }
    };

    // Multi-tier balconies: upper gallery + lower mezzanine
    drawSideBalcony(true, h * 0.38, 0.17);
    drawSideBalcony(false, h * 0.38, 0.17);
    drawSideBalcony(true, h * 0.56, 0.25);
    drawSideBalcony(false, h * 0.56, 0.25);
  }

  _drawSideWindows(ctx, w, h, lightPower) {
    const drawSideWindow = (x, width) => {
      const topY = h * 0.24;
      const winH = h * 0.26;
      const winR = width / 2;

      ctx.save();
      // Sky peek inside side balcony window
      const grad = ctx.createLinearGradient(x, topY, x, topY + winH);
      grad.addColorStop(0, `rgb(${Math.round(lerp(8, 22, lightPower))}, ${Math.round(lerp(14, 34, lightPower))}, ${Math.round(lerp(32, 68, lightPower))})`);
      grad.addColorStop(1, `rgb(${Math.round(lerp(28, 120, lightPower))}, ${Math.round(lerp(24, 84, lightPower))}, ${Math.round(lerp(42, 66, lightPower))})`);
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(x, topY + winH);
      ctx.lineTo(x, topY + winR);
      ctx.arc(x + winR, topY + winR, winR, Math.PI, 0, false);
      ctx.lineTo(x + width, topY + winH);
      ctx.closePath();
      ctx.fill();

      // Brass frame & cross mullions
      ctx.strokeStyle = `rgba(222, 178, 108, ${lerp(0.35, 0.78, lightPower)})`;
      ctx.lineWidth = 2.5;
      ctx.stroke();

      ctx.strokeStyle = 'rgba(22, 24, 38, 0.9)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x + winR, topY);
      ctx.lineTo(x + winR, topY + winH);
      ctx.moveTo(x, topY + winH * 0.52);
      ctx.lineTo(x + width, topY + winH * 0.52);
      ctx.stroke();
      ctx.restore();
    };

    const winW = clamp(w * 0.065, 36, 78);
    drawSideWindow(w * 0.06, winW);
    drawSideWindow(w * 0.94 - winW, winW);
  }

  _drawAperturePlatform(ctx, w, h, lightPower, t) {
    const baseY = h * 0.69;
    const pedestalTopY = h * 0.37 + clamp(Math.min(w, h) / 720, 0.55, 1.35) * 52;
    const xFracs = [0.36, 0.44, 0.52];
    const leftX = w * xFracs[0];
    const rightX = w * xFracs[2];
    const platW = rightX - leftX + 96;
    const centerX = (leftX + rightX) / 2;

    ctx.save();
    // Shared raised stone/brass platform connecting all three aperture locations
    ctx.fillStyle = '#181c2c';
    ctx.fillRect(centerX - platW / 2, baseY - 12, platW, 18);
    ctx.fillStyle = `rgba(222, 178, 108, ${lerp(0.4, 0.85, lightPower)})`;
    ctx.fillRect(centerX - platW / 2, baseY - 12, platW, 3);

    // Lower step
    ctx.fillStyle = '#121524';
    ctx.fillRect(centerX - platW * 0.56, baseY + 6, platW * 1.12, 10);

    // Connected brass floor conduit rail linking A1 -> A2 -> A3
    ctx.strokeStyle = `rgba(255, 206, 118, ${lerp(0.45, 0.88, lightPower)})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(leftX, baseY - 6);
    ctx.lineTo(rightX, baseY - 6);
    ctx.stroke();

    // Individual pedestal columns & glowing mount rings for A1, A2, A3
    const pulse = 0.72 + 0.28 * Math.sin(t * 2.4);
    xFracs.forEach((xf, i) => {
      const ax = w * xf;
      const colW = 10;
      const colGrad = ctx.createLinearGradient(ax - colW / 2, 0, ax + colW / 2, 0);
      colGrad.addColorStop(0, '#4f381b');
      colGrad.addColorStop(0.5, '#d9ad62');
      colGrad.addColorStop(1, '#3d2a12');
      ctx.fillStyle = colGrad;
      ctx.fillRect(ax - colW / 2, pedestalTopY, colW, baseY - 12 - pedestalTopY);

      ctx.strokeStyle = `rgba(255, 206, 118, ${lerp(0.35, 0.85, lightPower) * pulse})`;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.ellipse(ax, baseY - 12, 22, 6, 0, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = `rgba(255, 224, 150, ${lerp(0.6, 0.95, lightPower)})`;
      ctx.font = '700 9px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`A${i + 1}`, ax, baseY + 26);
    });
    ctx.restore();
  }

  _drawObstacles(ctx, w, h, t, lightPower) {
    const cy = h * 0.37;
    const scale = clamp(Math.min(w, h) / 720, 0.55, 1.35);
    const obstacles = [
      { xFrac: 0.40, speed: 0.9, phase: 0, amp: 58, height: 34 },
      { xFrac: 0.48, speed: 1.25, phase: 1.8, amp: 52, height: 28 },
      { xFrac: 0.55, speed: 1.55, phase: 3.1, amp: 46, height: 24 },
    ];

    ctx.save();
    for (const obs of obstacles) {
      const ox = w * obs.xFrac;
      const oy = cy + Math.sin(t * obs.speed + obs.phase) * obs.amp * scale;
      const ow = 8 * scale;
      const oh = obs.height * scale;

      ctx.fillStyle = '#24293d';
      ctx.fillRect(ox - ow / 2, oy - oh / 2, ow, oh);
      ctx.strokeStyle = `rgba(255, 180, 75, ${lerp(0.45, 0.85, lightPower)})`;
      ctx.lineWidth = 1.4;
      ctx.strokeRect(ox - ow / 2, oy - oh / 2, ow, oh);
    }
    ctx.restore();
  }

  _drawSentries(ctx, w, h, lightPower, t, soundLevel = 0) {
    const walkwayY = h * 0.79;
    const routeLeft = w * 0.22;
    const routeRight = w * 0.78;
    const routeSpan = routeRight - routeLeft;

    ctx.save();
    // 1. Visible dashed patrol route along the central walkway
    ctx.strokeStyle = `rgba(222, 178, 108, ${lerp(0.28, 0.55, lightPower)})`;
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 8]);
    ctx.beginPath();
    ctx.moveTo(routeLeft, walkwayY);
    ctx.lineTo(routeRight, walkwayY);
    ctx.stroke();
    ctx.setLineDash([]);

    // Patrol endpoint markers
    for (const ex of [routeLeft, routeRight]) {
      ctx.fillStyle = 'rgba(255, 200, 110, 0.55)';
      ctx.beginPath();
      ctx.arc(ex, walkwayY, 4, 0, Math.PI * 2);
      ctx.fill();
    }

    // 2. Three patrolling sentries with distinct patrol patterns & sound sensitivities
    const sentries = [
      { id: 'S1', phase: 0, speed: 0.42, pattern: 'sine', sensitivity: 0.85 },
      { id: 'S2', phase: Math.PI, speed: 0.34, pattern: 'triangle', sensitivity: 1.2 },
      { id: 'S3', phase: Math.PI * 0.5, speed: 0.62, pattern: 'sweep', sensitivity: 1.45 },
    ];

    for (const s of sentries) {
      let norm;
      if (s.pattern === 'triangle') {
        const raw = ((t * s.speed * 0.35 + s.phase) % 2 + 2) % 2;
        norm = raw <= 1 ? raw : 2 - raw;
      } else if (s.pattern === 'sweep') {
        norm = 0.5 + 0.32 * Math.sin(t * s.speed + s.phase);
      } else {
        norm = (Math.sin(t * s.speed + s.phase) + 1) / 2;
      }
      const sx = routeLeft + norm * routeSpan;
      const effectiveSound = clamp(soundLevel * s.sensitivity, 0, 1);
      const alertState = effectiveSound > 0.65 ? 'alert' : effectiveSound > 0.28 ? 'hearing' : 'calm';
      const ringColor =
        alertState === 'alert'
          ? 'rgba(255, 85, 85, 0.78)'
          : alertState === 'hearing'
          ? 'rgba(255, 196, 70, 0.62)'
          : 'rgba(110, 225, 145, 0.38)';

      // Outer acoustic warning zone (expands with soundLevel)
      const outerR = lerp(30, 72, clamp(soundLevel, 0, 1));
      ctx.strokeStyle = ringColor;
      ctx.lineWidth = 1.3;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.ellipse(sx, walkwayY, outerR, outerR * 0.26, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      // Inner danger detection zone
      const innerR = lerp(16, 36, clamp(effectiveSound, 0, 1));
      ctx.strokeStyle = alertState === 'alert' ? 'rgba(255, 70, 70, 0.95)' : ringColor;
      ctx.lineWidth = alertState === 'alert' ? 2.4 : 1.6;
      ctx.beginPath();
      ctx.ellipse(sx, walkwayY, innerR, innerR * 0.26, 0, 0, Math.PI * 2);
      ctx.stroke();

      // Core proximity zone
      const coreR = lerp(8, 16, clamp(effectiveSound, 0, 1));
      ctx.fillStyle = alertState === 'alert' ? 'rgba(255, 65, 65, 0.28)' : 'rgba(110, 225, 145, 0.14)';
      ctx.beginPath();
      ctx.ellipse(sx, walkwayY, coreR, coreR * 0.26, 0, 0, Math.PI * 2);
      ctx.fill();

      // Sentry brass/obsidian body
      ctx.fillStyle = '#1d2236';
      ctx.beginPath();
      ctx.moveTo(sx - 10, walkwayY);
      ctx.lineTo(sx - 7, walkwayY - 26);
      ctx.lineTo(sx + 7, walkwayY - 26);
      ctx.lineTo(sx + 10, walkwayY);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(222, 178, 108, 0.65)';
      ctx.lineWidth = 1.2;
      ctx.stroke();

      // Glowing optic head / detection indicator
      ctx.fillStyle = ringColor;
      ctx.beginPath();
      ctx.arc(sx, walkwayY - 31, 6, 0, Math.PI * 2);
      ctx.fill();

      // Status badge above sentry
      ctx.fillStyle = ringColor;
      ctx.font = '700 9px system-ui, sans-serif';
      ctx.textAlign = 'center';
      const label = alertState === 'alert' ? 'ALERT!' : alertState === 'hearing' ? 'HEARING' : s.id;
      ctx.fillText(label, sx, walkwayY - 42);
    }
    ctx.restore();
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

  _drawShadowSweep(ctx, w, h, t, sunFade) {
    // Continuously changing solar shadow zone sweeping across the observatory
    const sweepX = w * (0.2 + 0.6 * ((Math.sin(t * 0.38) + 1) / 2));
    const zoneW = w * 0.28;
    const grad = ctx.createLinearGradient(sweepX - zoneW, 0, sweepX + zoneW, 0);
    const alpha = lerp(0.42, 0.14, sunFade);
    grad.addColorStop(0, 'rgba(3, 5, 14, 0)');
    grad.addColorStop(0.5, `rgba(3, 5, 14, ${alpha})`);
    grad.addColorStop(1, 'rgba(3, 5, 14, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
  }

  _drawVignette(ctx, w, h) {
    const vig = ctx.createRadialGradient(w * 0.5, h * 0.48, Math.min(w, h) * 0.25, w * 0.5, h * 0.5, Math.max(w, h) * 0.72);
    vig.addColorStop(0, 'rgba(0, 0, 0, 0)');
    vig.addColorStop(1, 'rgba(4, 6, 12, 0.62)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, w, h);
  }
}
