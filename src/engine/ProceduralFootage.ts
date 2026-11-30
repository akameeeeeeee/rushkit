export type ProceduralSceneId = 'neon-drive' | 'cinema-portrait' | 'kinetic-grid';

interface BuildingSpec {
  x: number;
  width: number;
  height: number;
  hue: string;
  windowSeed: number;
  hasSpire: boolean;
}

interface StarSpec {
  x: number;
  y: number;
  size: number;
  phase: number;
}

interface BokehSpec {
  x: number;
  y: number;
  radius: number;
  speedX: number;
  speedY: number;
  color: string;
  alpha: number;
}

function seededRand(seed: number): number {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function formatTimecode(timeSec: number): string {
  const safe = Math.max(0, timeSec);
  const totalFrames = Math.floor(safe * 60);
  const frames = totalFrames % 60;
  const totalSec = Math.floor(totalFrames / 60);
  const secs = totalSec % 60;
  const mins = Math.floor(totalSec / 60) % 60;
  const hrs = Math.floor(totalSec / 3600) % 24;
  const pad = (n: number) => n.toString().padStart(2, '0');
  return `${pad(hrs)}:${pad(mins)}:${pad(secs)}:${pad(frames)}`;
}

export class ProceduralFootage {
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly width: number;
  private readonly height: number;
  private source: ProceduralSceneId = 'neon-drive';

  private readonly buildings: BuildingSpec[] = [];
  private readonly stars: StarSpec[] = [];
  private readonly bokeh: BokehSpec[] = [];

  constructor(width = 1280, height = 720) {
    this.width = Math.max(64, Math.round(width));
    this.height = Math.max(64, Math.round(height));
    this.canvas = document.createElement('canvas');
    this.canvas.width = this.width;
    this.canvas.height = this.height;

    const ctx = this.canvas.getContext('2d', { alpha: false });
    if (!ctx) {
      throw new Error('ProceduralFootage: Unable to initialize 2D canvas context.');
    }
    this.ctx = ctx;

    this.initSceneData();
  }

  private initSceneData(): void {
    // Pre-generate deterministic skyline buildings for neon-drive
    const buildingColors = ['#22d3ee', '#f43f5e', '#d946ef', '#f59e0b', '#38bdf8'];
    let cursorX = -0.02;
    let idx = 0;
    while (cursorX < 1.04) {
      const w = 0.028 + seededRand(idx * 3.1 + 1) * 0.048;
      const distFromCenter = Math.abs(cursorX + w * 0.5 - 0.5);
      // Slightly lower near center road vanishing point for strong composition
      const valleyFactor = 0.55 + clamp01(distFromCenter * 2.1) * 0.65;
      const h = (0.08 + seededRand(idx * 7.3 + 2) * 0.22) * valleyFactor;
      this.buildings.push({
        x: cursorX,
        width: w,
        height: h,
        hue: buildingColors[idx % buildingColors.length],
        windowSeed: idx * 19.7 + 4.3,
        hasSpire: seededRand(idx * 11.9) > 0.62,
      });
      cursorX += w * 0.88;
      idx += 1;
    }

    // Pre-generate subtle sky stars
    for (let i = 0; i < 65; i += 1) {
      this.stars.push({
        x: seededRand(i * 13.7 + 0.5),
        y: seededRand(i * 29.3 + 1.1) * 0.44,
        size: 0.7 + seededRand(i * 5.9 + 2.2) * 1.8,
        phase: seededRand(i * 17.1 + 3.4) * Math.PI * 2,
      });
    }

    // Pre-generate golden-hour bokeh particles for cinema-portrait
    const bokehPalette = ['#ffd584', '#ff9b54', '#ffe8b6', '#67e8f9', '#fb7185'];
    for (let i = 0; i < 26; i += 1) {
      this.bokeh.push({
        x: seededRand(i * 41.2 + 1.3),
        y: 0.08 + seededRand(i * 23.8 + 4.1) * 0.76,
        radius: 10 + seededRand(i * 9.7 + 0.2) * 44,
        speedX: (seededRand(i * 15.1) - 0.5) * 0.014,
        speedY: -0.004 - seededRand(i * 19.3) * 0.012,
        color: bokehPalette[i % bokehPalette.length],
        alpha: 0.07 + seededRand(i * 31.4) * 0.16,
      });
    }
  }

  public setSource(id: ProceduralSceneId): void {
    this.source = id;
  }

  public render(timeSec: number): HTMLCanvasElement {
    switch (this.source) {
      case 'neon-drive':
        this.renderNeonDrive(timeSec);
        break;
      case 'cinema-portrait':
        this.renderCinemaPortrait(timeSec);
        break;
      case 'kinetic-grid':
        this.renderKineticGrid(timeSec);
        break;
    }
    return this.canvas;
  }

  // =========================================================================
  // SCENE 1: NEON DRIVE — Rain-slicked cyberpunk highway with bright speculars
  // =========================================================================
  private renderNeonDrive(t: number): void {
    const ctx = this.ctx;
    const w = this.width;
    const h = this.height;
    const horizonY = h * 0.52;
    const vanishX = w * 0.5 + Math.sin(t * 0.45) * w * 0.018;

    // 1. Night sky gradient
    const skyGrad = ctx.createLinearGradient(0, 0, 0, horizonY);
    skyGrad.addColorStop(0, '#040511');
    skyGrad.addColorStop(0.45, '#0d0b29');
    skyGrad.addColorStop(0.82, '#281145');
    skyGrad.addColorStop(1, '#581952');
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, w, horizonY + 2);

    // 2. Stars
    for (let i = 0; i < this.stars.length; i += 1) {
      const s = this.stars[i];
      const twinkle = 0.45 + 0.55 * Math.sin(t * 2.1 + s.phase);
      ctx.fillStyle = `rgba(226, 232, 255, ${(twinkle * 0.72).toFixed(3)})`;
      ctx.fillRect(s.x * w, s.y * h, s.size, s.size);
    }

    // 3. Atmospheric horizon glow orb behind skyline
    const horizonGlow = ctx.createRadialGradient(
      vanishX,
      horizonY * 0.96,
      w * 0.02,
      vanishX,
      horizonY * 0.96,
      w * 0.46
    );
    horizonGlow.addColorStop(0, 'rgba(255, 72, 165, 0.55)');
    horizonGlow.addColorStop(0.32, 'rgba(236, 72, 153, 0.25)');
    horizonGlow.addColorStop(0.65, 'rgba(34, 211, 238, 0.12)');
    horizonGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = horizonGlow;
    ctx.fillRect(0, 0, w, horizonY + 10);

    // 4. Distant glowing cyber city skyline
    for (let i = 0; i < this.buildings.length; i += 1) {
      const b = this.buildings[i];
      const bx = b.x * w;
      const bw = b.width * w;
      const bh = b.height * h;
      const by = horizonY - bh;

      ctx.fillStyle = '#09091a';
      ctx.fillRect(bx, by, bw, bh + 2);

      // Edge neon rim
      ctx.fillStyle = b.hue;
      ctx.globalAlpha = 0.35;
      ctx.fillRect(bx, by, 1.5, bh);
      ctx.fillRect(bx, by, bw, 1.5);
      ctx.globalAlpha = 1;

      // Rooftop beacon
      if (b.hasSpire) {
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(bx + bw * 0.5, by);
        ctx.lineTo(bx + bw * 0.5, by - 18);
        ctx.stroke();

        const blink = 0.5 + 0.5 * Math.sin(t * 3.8 + b.windowSeed);
        ctx.fillStyle = `rgba(255, 64, 96, ${(0.35 + blink * 0.65).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(bx + bw * 0.5, by - 19, 2.3, 0, Math.PI * 2);
        ctx.fill();
      }

      // Lit window bands
      const rows = Math.floor(bh / 9);
      const cols = Math.max(2, Math.floor(bw / 9));
      for (let r = 1; r < rows; r += 2) {
        for (let c = 0; c < cols; c += 1) {
          const rnd = seededRand(b.windowSeed + r * 13.1 + c * 5.7);
          if (rnd > 0.58) {
            ctx.fillStyle = rnd > 0.86 ? b.hue : 'rgba(255, 224, 178, 0.65)';
            ctx.fillRect(bx + 4 + c * 8, by + r * 9, 4.5, 3.5);
          }
        }
      }
    }

    // 5. Wet asphalt ground base
    const roadGrad = ctx.createLinearGradient(0, horizonY, 0, h);
    roadGrad.addColorStop(0, '#110d24');
    roadGrad.addColorStop(0.22, '#0b0c18');
    roadGrad.addColorStop(1, '#05060c');
    ctx.fillStyle = roadGrad;
    ctx.fillRect(0, horizonY, w, h - horizonY);

    // Horizon specular mist reflection across wet ground
    const wetHorizon = ctx.createLinearGradient(0, horizonY, 0, horizonY + h * 0.2);
    wetHorizon.addColorStop(0, 'rgba(255, 64, 160, 0.32)');
    wetHorizon.addColorStop(0.4, 'rgba(34, 211, 238, 0.14)');
    wetHorizon.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = wetHorizon;
    ctx.fillRect(0, horizonY, w, h * 0.2);

    // 6. Perspective highway deck
    const roadHalfBottom = w * 0.54;
    const roadHalfTop = w * 0.032;

    ctx.fillStyle = '#0d0f1d';
    ctx.beginPath();
    ctx.moveTo(vanishX - roadHalfTop, horizonY);
    ctx.lineTo(vanishX + roadHalfTop, horizonY);
    ctx.lineTo(vanishX + roadHalfBottom, h);
    ctx.lineTo(vanishX - roadHalfBottom, h);
    ctx.closePath();
    ctx.fill();

    // Glowing highway edge rails (cyan left, magenta right)
    const drawRoadLine = (offsetNorm: number, color: string, widthBottom: number, alpha = 1) => {
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = color;
      ctx.lineWidth = widthBottom;
      ctx.beginPath();
      ctx.moveTo(vanishX + roadHalfTop * offsetNorm, horizonY);
      ctx.lineTo(vanishX + roadHalfBottom * offsetNorm, h);
      ctx.stroke();
      ctx.restore();
    };

    drawRoadLine(-1.0, '#22d3ee', 4.5, 0.9);
    drawRoadLine(-1.0, '#ffffff', 1.4, 0.85);
    drawRoadLine(1.0, '#f43f5e', 4.5, 0.9);
    drawRoadLine(1.0, '#ffffff', 1.4, 0.85);

    // Subtle secondary shoulder lane lines
    drawRoadLine(-0.5, 'rgba(56, 189, 248, 0.28)', 2.0, 1);
    drawRoadLine(0.5, 'rgba(244, 63, 94, 0.28)', 2.0, 1);

    // 7. Rushing dashed center lane dividers
    const dashCount = 12;
    const speed = 1.65;
    for (let i = 0; i < dashCount; i += 1) {
      const z0 = ((i / dashCount) + ((t * speed) % 1) / dashCount) % 1;
      const z1 = Math.min(1, z0 + 0.042);
      const p0 = z0 * z0 * z0;
      const p1 = z1 * z1 * z1;
      const y0 = horizonY + p0 * (h - horizonY);
      const y1 = horizonY + p1 * (h - horizonY);
      const halfW0 = 1.2 + p0 * 9.0;
      const halfW1 = 1.2 + p1 * 10.5;

      ctx.fillStyle = `rgba(255, 214, 102, ${(0.25 + p0 * 0.75).toFixed(3)})`;
      ctx.beginPath();
      ctx.moveTo(vanishX - halfW0, y0);
      ctx.lineTo(vanishX + halfW0, y0);
      ctx.lineTo(vanishX + halfW1, y1);
      ctx.lineTo(vanishX - halfW1, y1);
      ctx.closePath();
      ctx.fill();
    }

    // 8. Rushing 3D neon pylons, overhead arches & billboards (back-to-front)
    const pylonCount = 9;
    const billboardLabels = ['SYNTH // 2383', 'NEO-TOKYO 09', 'RUSHKIT', 'NIGHT RUN'];
    const pylonOrder: number[] = [];
    for (let i = 0; i < pylonCount; i += 1) {
      const rawZ = (i / pylonCount + (t * 0.58) % 1) % 1;
      pylonOrder.push(rawZ);
    }
    pylonOrder.sort((a, b) => a - b);

    for (let idx = 0; idx < pylonOrder.length; idx += 1) {
      const z = pylonOrder[idx];
      if (z < 0.03) continue;
      const depth = z * z * z; // Exponential perspective foreshortening
      const yBase = horizonY + depth * (h - horizonY);
      const roadSpan = roadHalfTop + depth * (roadHalfBottom - roadHalfTop);
      const leftX = vanishX - roadSpan * 1.12;
      const rightX = vanishX + roadSpan * 1.12;
      const poleH = 18 + depth * h * 0.62;
      const strokeW = Math.max(1.2, depth * 7.5);
      const alpha = clamp01(z * 1.6);

      // Wet road vertical light reflection smears under pylons
      const reflH = 10 + depth * 110;
      const leftRefl = ctx.createLinearGradient(leftX, yBase, leftX, yBase + reflH);
      leftRefl.addColorStop(0, `rgba(34, 211, 238, ${(0.42 * alpha).toFixed(3)})`);
      leftRefl.addColorStop(1, 'rgba(34, 211, 238, 0)');
      ctx.fillStyle = leftRefl;
      ctx.fillRect(leftX - strokeW * 2.5, yBase, strokeW * 5, reflH);

      const rightRefl = ctx.createLinearGradient(rightX, yBase, rightX, yBase + reflH);
      rightRefl.addColorStop(0, `rgba(244, 63, 94, ${(0.42 * alpha).toFixed(3)})`);
      rightRefl.addColorStop(1, 'rgba(244, 63, 94, 0)');
      ctx.fillStyle = rightRefl;
      ctx.fillRect(rightX - strokeW * 2.5, yBase, strokeW * 5, reflH);

      // Left cyan pylon
      ctx.strokeStyle = `rgba(34, 211, 238, ${alpha.toFixed(3)})`;
      ctx.lineWidth = strokeW;
      ctx.beginPath();
      ctx.moveTo(leftX, yBase);
      ctx.lineTo(leftX, yBase - poleH);
      ctx.stroke();

      // Specular white core on pylon
      ctx.strokeStyle = `rgba(235, 254, 255, ${(alpha * 0.9).toFixed(3)})`;
      ctx.lineWidth = Math.max(0.8, strokeW * 0.35);
      ctx.beginPath();
      ctx.moveTo(leftX, yBase - poleH * 0.15);
      ctx.lineTo(leftX, yBase - poleH * 0.95);
      ctx.stroke();

      // Right magenta pylon
      ctx.strokeStyle = `rgba(244, 63, 94, ${alpha.toFixed(3)})`;
      ctx.lineWidth = strokeW;
      ctx.beginPath();
      ctx.moveTo(rightX, yBase);
      ctx.lineTo(rightX, yBase - poleH);
      ctx.stroke();

      ctx.strokeStyle = `rgba(255, 235, 244, ${(alpha * 0.9).toFixed(3)})`;
      ctx.lineWidth = Math.max(0.8, strokeW * 0.35);
      ctx.beginPath();
      ctx.moveTo(rightX, yBase - poleH * 0.15);
      ctx.lineTo(rightX, yBase - poleH * 0.95);
      ctx.stroke();

      // Overhead gantry bar every 3rd pylon
      if (idx % 3 === 0) {
        const archGrad = ctx.createLinearGradient(leftX, 0, rightX, 0);
        archGrad.addColorStop(0, `rgba(34, 211, 238, ${(alpha * 0.85).toFixed(3)})`);
        archGrad.addColorStop(0.5, `rgba(255, 255, 255, ${(alpha * 0.95).toFixed(3)})`);
        archGrad.addColorStop(1, `rgba(244, 63, 94, ${(alpha * 0.85).toFixed(3)})`);
        ctx.strokeStyle = archGrad;
        ctx.lineWidth = Math.max(1.2, strokeW * 0.8);
        ctx.beginPath();
        ctx.moveTo(leftX, yBase - poleH);
        ctx.lineTo(rightX, yBase - poleH);
        ctx.stroke();
      }

      // Holographic roadside billboard on alternating pylons
      if (idx % 2 === 1 && depth > 0.04 && depth < 0.78) {
        const isLeft = idx % 4 === 1;
        const bw = (70 + depth * 220);
        const bh = bw * 0.34;
        const bx = isLeft ? leftX - bw * 1.06 : rightX + bw * 0.06;
        const by = yBase - poleH * 0.84;
        const accent = isLeft ? '#22d3ee' : '#ff2e93';

        ctx.save();
        ctx.globalAlpha = clamp01(alpha * 0.92);
        ctx.fillStyle = isLeft ? 'rgba(6, 26, 40, 0.82)' : 'rgba(42, 8, 28, 0.82)';
        ctx.fillRect(bx, by, bw, bh);
        ctx.strokeStyle = accent;
        ctx.lineWidth = Math.max(1.2, depth * 3.5);
        ctx.strokeRect(bx, by, bw, bh);

        ctx.fillStyle = '#ffffff';
        ctx.font = `700 ${Math.max(8, Math.round(bh * 0.42))}px ui-monospace, SFMono-Regular, Menlo, monospace`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(billboardLabels[idx % billboardLabels.length], bx + bw * 0.5, by + bh * 0.52);
        ctx.restore();
      }
    }

    // 9. Oncoming left-lane cool white headlight streak
    const oncomingZ = (t * 0.92 + 0.35) % 1;
    const onD = oncomingZ * oncomingZ * oncomingZ;
    const onY = horizonY + onD * (h - horizonY) * 0.95;
    const onX = vanishX - (roadHalfTop + onD * (roadHalfBottom - roadHalfTop)) * 0.55;
    const onR = 4 + onD * 38;
    const headGlow = ctx.createRadialGradient(onX, onY, 1, onX, onY, onR * 2.4);
    headGlow.addColorStop(0, 'rgba(255, 255, 255, 0.98)');
    headGlow.addColorStop(0.25, 'rgba(186, 230, 253, 0.78)');
    headGlow.addColorStop(1, 'rgba(56, 189, 248, 0)');
    ctx.fillStyle = headGlow;
    ctx.beginPath();
    ctx.arc(onX, onY, onR * 2.4, 0, Math.PI * 2);
    ctx.fill();

    // 10. Hero sports car silhouette with intense red LED tail-lights & wet road reflection
    const carBob = Math.sin(t * 7.5) * 1.8 + Math.sin(t * 2.3) * 2.4;
    const carSway = Math.sin(t * 0.9) * w * 0.015;
    const carCx = vanishX + w * 0.085 + carSway;
    const carBaseY = h * 0.805 + carBob;
    const carW = w * 0.27;
    const carH = h * 0.175;

    // Intense crimson reflection puddle under car
    const underGlow = ctx.createRadialGradient(
      carCx,
      carBaseY + carH * 0.22,
      carW * 0.08,
      carCx,
      carBaseY + carH * 0.34,
      carW * 0.85
    );
    underGlow.addColorStop(0, 'rgba(255, 22, 42, 0.72)');
    underGlow.addColorStop(0.45, 'rgba(220, 20, 60, 0.28)');
    underGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = underGlow;
    ctx.fillRect(carCx - carW, carBaseY - 10, carW * 2, carH * 1.15);

    // Long streaky vertical wet reflections from both taillights
    const drawTailRefl = (tx: number) => {
      const g = ctx.createLinearGradient(tx, carBaseY, tx, h);
      g.addColorStop(0, 'rgba(255, 45, 55, 0.75)');
      g.addColorStop(0.35, 'rgba(255, 20, 45, 0.32)');
      g.addColorStop(1, 'rgba(255, 0, 30, 0)');
      ctx.fillStyle = g;
      ctx.fillRect(tx - 24, carBaseY, 48, h - carBaseY);
    };
    drawTailRefl(carCx - carW * 0.34);
    drawTailRefl(carCx + carW * 0.34);

    // Tires
    ctx.fillStyle = '#030308';
    ctx.fillRect(carCx - carW * 0.46, carBaseY - carH * 0.14, carW * 0.14, carH * 0.26);
    ctx.fillRect(carCx + carW * 0.32, carBaseY - carH * 0.14, carW * 0.14, carH * 0.26);

    // Widebody chassis silhouette
    const bodyGrad = ctx.createLinearGradient(carCx, carBaseY - carH, carCx, carBaseY);
    bodyGrad.addColorStop(0, '#1e2238');
    bodyGrad.addColorStop(0.42, '#0d1020');
    bodyGrad.addColorStop(1, '#060711');
    ctx.fillStyle = bodyGrad;
    ctx.beginPath();
    ctx.moveTo(carCx - carW * 0.49, carBaseY - carH * 0.04);
    ctx.lineTo(carCx - carW * 0.47, carBaseY - carH * 0.46);
    ctx.lineTo(carCx - carW * 0.33, carBaseY - carH * 0.54);
    ctx.lineTo(carCx - carW * 0.24, carBaseY - carH * 0.92);
    ctx.lineTo(carCx + carW * 0.24, carBaseY - carH * 0.92);
    ctx.lineTo(carCx + carW * 0.33, carBaseY - carH * 0.54);
    ctx.lineTo(carCx + carW * 0.47, carBaseY - carH * 0.46);
    ctx.lineTo(carCx + carW * 0.49, carBaseY - carH * 0.04);
    ctx.closePath();
    ctx.fill();

    // Rear glass reflection
    const glassGrad = ctx.createLinearGradient(
      carCx - carW * 0.2,
      carBaseY - carH * 0.86,
      carCx + carW * 0.2,
      carBaseY - carH * 0.56
    );
    glassGrad.addColorStop(0, 'rgba(34, 211, 238, 0.35)');
    glassGrad.addColorStop(0.5, 'rgba(15, 23, 42, 0.85)');
    glassGrad.addColorStop(1, 'rgba(244, 63, 94, 0.38)');
    ctx.fillStyle = glassGrad;
    ctx.beginPath();
    ctx.moveTo(carCx - carW * 0.2, carBaseY - carH * 0.86);
    ctx.lineTo(carCx + carW * 0.2, carBaseY - carH * 0.86);
    ctx.lineTo(carCx + carW * 0.28, carBaseY - carH * 0.56);
    ctx.lineTo(carCx - carW * 0.28, carBaseY - carH * 0.56);
    ctx.closePath();
    ctx.fill();

    // Rim highlight on roofline & rear fender
    ctx.strokeStyle = 'rgba(148, 215, 255, 0.5)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(carCx - carW * 0.24, carBaseY - carH * 0.92);
    ctx.lineTo(carCx + carW * 0.24, carBaseY - carH * 0.92);
    ctx.stroke();

    // Intense continuous cyber-car LED taillight bar + blazing specular brake cores
    const barY = carBaseY - carH * 0.38;
    const brakePulse = 0.82 + 0.18 * Math.sin(t * 2.6);

    // Wide red halo around light bar
    const barHalo = ctx.createRadialGradient(
      carCx,
      barY,
      carW * 0.05,
      carCx,
      barY,
      carW * 0.58
    );
    barHalo.addColorStop(0, `rgba(255, 36, 48, ${(0.55 * brakePulse).toFixed(3)})`);
    barHalo.addColorStop(0.5, `rgba(255, 16, 44, ${(0.22 * brakePulse).toFixed(3)})`);
    barHalo.addColorStop(1, 'rgba(255, 0, 32, 0)');
    ctx.fillStyle = barHalo;
    ctx.fillRect(carCx - carW * 0.65, barY - carH * 0.45, carW * 1.3, carH * 0.9);

    // Crisp red LED strip
    ctx.fillStyle = '#ff1733';
    ctx.fillRect(carCx - carW * 0.43, barY - 4, carW * 0.86, 8);

    // Blazing white-hot specular cores at left/right brake clusters (triggers Halation + Bloom!)
    const drawTailCluster = (cx: number) => {
      const flare = ctx.createRadialGradient(cx, barY, 2, cx, barY, 44);
      flare.addColorStop(0, '#ffffff');
      flare.addColorStop(0.22, '#ff9aa2');
      flare.addColorStop(0.5, 'rgba(255, 24, 48, 0.85)');
      flare.addColorStop(1, 'rgba(255, 0, 32, 0)');
      ctx.fillStyle = flare;
      ctx.beginPath();
      ctx.arc(cx, barY, 44, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#ffffff';
      ctx.fillRect(cx - 24, barY - 3, 48, 6);
    };
    drawTailCluster(carCx - carW * 0.34);
    drawTailCluster(carCx + carW * 0.34);

    // Glowing cyan license plate micro-accent
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(carCx - 22, carBaseY - carH * 0.21, 44, 12);
    ctx.fillStyle = '#082f49';
    ctx.font = '700 8px ui-monospace, SFMono-Regular, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('FF-01', carCx, carBaseY - carH * 0.21 + 6.5);

    // 11. Subtle diagonal rain streaks
    ctx.strokeStyle = 'rgba(186, 230, 253, 0.18)';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    for (let i = 0; i < 42; i += 1) {
      const rx = ((seededRand(i * 17.3) * w + t * 140) % (w + 80)) - 40;
      const ry = ((seededRand(i * 43.1) * h + t * 620) % (h + 80)) - 40;
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx - 7, ry + 26);
    }
    ctx.stroke();
  }

  // =========================================================================
  // SCENE 2: CINEMA PORTRAIT — Golden-hour editorial silhouette + SMPTE chart
  // =========================================================================
  private renderCinemaPortrait(t: number): void {
    const ctx = this.ctx;
    const w = this.width;
    const h = this.height;

    // 1. Rich cinematic golden-hour sky gradient
    const sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#0f1c38');
    sky.addColorStop(0.28, '#28365c');
    sky.addColorStop(0.54, '#8b4649');
    sky.addColorStop(0.76, '#df7a42');
    sky.addColorStop(0.92, '#f6b868');
    sky.addColorStop(1, '#2a181c');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);

    // 2. Luminous setting sun orb + wide atmospheric golden bloom
    const sunX = w * 0.63 + Math.sin(t * 0.22) * w * 0.015;
    const sunY = h * 0.46 + Math.cos(t * 0.18) * h * 0.012;
    const sunRadius = Math.min(w, h) * 0.14;

    const sunAtmos = ctx.createRadialGradient(sunX, sunY, sunRadius * 0.3, sunX, sunY, w * 0.62);
    sunAtmos.addColorStop(0, 'rgba(255, 250, 232, 0.96)');
    sunAtmos.addColorStop(0.18, 'rgba(255, 210, 130, 0.72)');
    sunAtmos.addColorStop(0.45, 'rgba(242, 128, 66, 0.28)');
    sunAtmos.addColorStop(0.75, 'rgba(139, 70, 73, 0.08)');
    sunAtmos.addColorStop(1, 'rgba(15, 28, 56, 0)');
    ctx.fillStyle = sunAtmos;
    ctx.fillRect(0, 0, w, h);

    // Crisp sun disc
    const sunCore = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, sunRadius);
    sunCore.addColorStop(0, '#ffffff');
    sunCore.addColorStop(0.72, '#fff0c2');
    sunCore.addColorStop(1, 'rgba(255, 196, 102, 0)');
    ctx.fillStyle = sunCore;
    ctx.beginPath();
    ctx.arc(sunX, sunY, sunRadius, 0, Math.PI * 2);
    ctx.fill();

    // 3. Soft drifting volumetric haze / clouds
    for (let i = 0; i < 4; i += 1) {
      const cx = ((w * (0.2 + i * 0.26) + t * (8 + i * 3)) % (w + 460)) - 230;
      const cy = h * (0.2 + i * 0.08);
      const cw = 260 + i * 70;
      const ch = 26 + i * 8;
      const cg = ctx.createRadialGradient(cx, cy, 10, cx, cy, cw);
      cg.addColorStop(0, 'rgba(255, 210, 158, 0.22)');
      cg.addColorStop(0.55, 'rgba(218, 122, 86, 0.1)');
      cg.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = cg;
      ctx.beginPath();
      ctx.ellipse(cx, cy, cw, ch, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // 4. Layered rolling hills / desert ridge silhouettes
    const drawRidge = (baseY: number, amp: number, freq: number, phase: number, fill: string) => {
      ctx.fillStyle = fill;
      ctx.beginPath();
      ctx.moveTo(0, h);
      const steps = 64;
      for (let i = 0; i <= steps; i += 1) {
        const u = i / steps;
        const x = u * w;
        const y =
          baseY +
          Math.sin(u * Math.PI * freq + phase) * amp +
          Math.cos(u * Math.PI * (freq * 1.7) - phase * 0.6) * (amp * 0.42);
        ctx.lineTo(x, y);
      }
      ctx.lineTo(w, h);
      ctx.closePath();
      ctx.fill();
    };

    drawRidge(h * 0.67, 34, 2.2, 0.8 + t * 0.03, '#57333e');
    drawRidge(h * 0.76, 26, 2.8, 2.4 - t * 0.04, '#321f2d');
    drawRidge(h * 0.85, 22, 1.9, 4.1 + t * 0.02, '#1a121c');

    // 5. Floating golden-hour bokeh orbs
    for (let i = 0; i < this.bokeh.length; i += 1) {
      const b = this.bokeh[i];
      const bx = ((b.x + t * b.speedX) % 1 + 1) % 1 * w;
      const by = ((b.y + t * b.speedY) % 1 + 1) % 1 * h;
      const pulse = 0.75 + 0.25 * Math.sin(t * 1.4 + i);

      ctx.save();
      ctx.globalAlpha = b.alpha * pulse;
      const bg = ctx.createRadialGradient(bx, by, b.radius * 0.15, bx, by, b.radius);
      bg.addColorStop(0, b.color);
      bg.addColorStop(0.75, b.color);
      bg.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = bg;
      ctx.beginPath();
      ctx.arc(bx, by, b.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 6. Stylized editorial portrait bust with warm key light + cool cyan rim light
    const breath = Math.sin(t * 1.3) * 3.5;
    const headTurn = Math.sin(t * 0.55) * 6.0;
    const cx = w * 0.36;
    const baseY = h * 0.99;
    const headCx = cx + headTurn * 0.5;
    const headCy = h * 0.42 + breath;
    const headRx = w * 0.088;
    const headRy = h * 0.165;

    // Subtle cool cyan studio rim backlight glow on the left side of the subject
    const rimBack = ctx.createRadialGradient(
      headCx - headRx * 1.35,
      headCy,
      10,
      headCx - headRx * 0.9,
      headCy + 40,
      w * 0.24
    );
    rimBack.addColorStop(0, 'rgba(56, 219, 248, 0.34)');
    rimBack.addColorStop(0.5, 'rgba(14, 165, 233, 0.12)');
    rimBack.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = rimBack;
    ctx.fillRect(0, 0, w * 0.65, h);

    // Helper to trace the editorial bust silhouette
    const traceBustPath = () => {
      ctx.beginPath();
      // Left shoulder up to neck
      ctx.moveTo(cx - w * 0.24, baseY + 12);
      ctx.bezierCurveTo(
        cx - w * 0.22,
        h * 0.72 + breath,
        cx - w * 0.11,
        h * 0.67 + breath,
        headCx - headRx * 0.52,
        h * 0.62 + breath
      );
      // Left neck & jaw
      ctx.lineTo(headCx - headRx * 0.56, headCy + headRy * 0.76);
      ctx.bezierCurveTo(
        headCx - headRx * 1.05,
        headCy + headRy * 0.45,
        headCx - headRx * 1.04,
        headCy - headRy * 0.65,
        headCx - headRx * 0.12,
        headCy - headRy * 1.02
      );
      // Crown of head to forehead (facing right toward golden sun)
      ctx.bezierCurveTo(
        headCx + headRx * 0.82,
        headCy - headRy * 1.05,
        headCx + headRx * 0.96,
        headCy - headRy * 0.36,
        headCx + headRx * 0.94,
        headCy - headRy * 0.08
      );
      // Editorial profile: brow, nose bridge, lips, chin
      ctx.lineTo(headCx + headRx * 1.12, headCy + headRy * 0.14); // nose tip
      ctx.lineTo(headCx + headRx * 0.94, headCy + headRy * 0.22); // philtrum
      ctx.lineTo(headCx + headRx * 0.99, headCy + headRy * 0.34); // upper lip
      ctx.lineTo(headCx + headRx * 0.93, headCy + headRy * 0.46); // lower lip
      ctx.bezierCurveTo(
        headCx + headRx * 0.96,
        headCy + headRy * 0.68,
        headCx + headRx * 0.75,
        headCy + headRy * 0.85,
        headCx + headRx * 0.44,
        headCy + headRy * 0.86
      );
      // Front neck & right shoulder
      ctx.lineTo(headCx + headRx * 0.5, h * 0.64 + breath);
      ctx.bezierCurveTo(
        cx + w * 0.12,
        h * 0.68 + breath,
        cx + w * 0.23,
        h * 0.74 + breath,
        cx + w * 0.25,
        baseY + 12
      );
      ctx.closePath();
    };

    // Fill bust with sculpted warm skin-tone to cool-shadow studio gradient
    ctx.save();
    traceBustPath();
    ctx.clip();

    const skinGrad = ctx.createLinearGradient(
      headCx - headRx * 1.2,
      headCy - headRy * 0.3,
      headCx + headRx * 1.15,
      headCy + headRy * 0.2
    );
    skinGrad.addColorStop(0, '#102436'); // Deep cool cyan shadow side
    skinGrad.addColorStop(0.28, '#282131'); // Shadow core
    skinGrad.addColorStop(0.56, '#7a453b'); // Midtone terracotta skin
    skinGrad.addColorStop(0.82, '#d48b5f'); // Warm lit cheek / skin tone
    skinGrad.addColorStop(0.95, '#ffcf92'); // Golden-hour key highlight
    skinGrad.addColorStop(1, '#fff4dc'); // Rim specular
    ctx.fillStyle = skinGrad;
    ctx.fillRect(cx - w * 0.28, headCy - headRy * 1.2, w * 0.56, h);

    // Sculpted collar / coat dark shadow in lower bust for realistic skin-vs-wardrobe separation
    const coatGrad = ctx.createLinearGradient(cx - w * 0.2, h * 0.66, cx + w * 0.2, h);
    coatGrad.addColorStop(0, '#0c1522');
    coatGrad.addColorStop(0.65, '#19131c');
    coatGrad.addColorStop(1, '#2b1b1e');
    ctx.fillStyle = coatGrad;
    ctx.beginPath();
    ctx.moveTo(cx - w * 0.26, h + 10);
    ctx.lineTo(cx - w * 0.22, h * 0.7 + breath);
    ctx.quadraticCurveTo(headCx, h * 0.77 + breath, cx + w * 0.22, h * 0.71 + breath);
    ctx.lineTo(cx + w * 0.27, h + 10);
    ctx.closePath();
    ctx.fill();

    // Soft warm cheek specular highlight
    const cheekSpec = ctx.createRadialGradient(
      headCx + headRx * 0.52,
      headCy + headRy * 0.08,
      4,
      headCx + headRx * 0.52,
      headCy + headRy * 0.08,
      headRx * 0.65
    );
    cheekSpec.addColorStop(0, 'rgba(255, 224, 176, 0.42)');
    cheekSpec.addColorStop(1, 'rgba(255, 190, 130, 0)');
    ctx.fillStyle = cheekSpec;
    ctx.fillRect(headCx - headRx, headCy - headRy, headRx * 2.4, headRy * 2.2);
    ctx.restore();

    // Crisp dual rim strokes along silhouette: cool cyan left edge, golden sun right edge
    ctx.save();
    traceBustPath();
    const rimGrad = ctx.createLinearGradient(
      headCx - headRx * 1.15,
      headCy,
      headCx + headRx * 1.15,
      headCy
    );
    rimGrad.addColorStop(0, 'rgba(56, 232, 255, 0.92)');
    rimGrad.addColorStop(0.32, 'rgba(56, 232, 255, 0.08)');
    rimGrad.addColorStop(0.68, 'rgba(255, 200, 120, 0.12)');
    rimGrad.addColorStop(1, 'rgba(255, 240, 200, 0.96)');
    ctx.strokeStyle = rimGrad;
    ctx.lineWidth = 3.2;
    ctx.stroke();
    ctx.restore();

    // 7. Subtle SMPTE / ColorChecker reference swatch strip in lower-right corner
    const cardW = Math.round(w * 0.245);
    const cardH = Math.round(h * 0.135);
    const cardX = w - cardW - 28;
    const cardY = h - cardH - 24;

    ctx.save();
    ctx.fillStyle = 'rgba(10, 12, 16, 0.86)';
    ctx.fillRect(cardX, cardY, cardW, cardH);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
    ctx.lineWidth = 1;
    ctx.strokeRect(cardX + 0.5, cardY + 0.5, cardW - 1, cardH - 1);

    // Header label
    ctx.fillStyle = 'rgba(226, 232, 240, 0.72)';
    ctx.font = '600 9px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText('COLOR REF // REC.709', cardX + 9, cardY + 7);
    ctx.textAlign = 'right';
    ctx.fillStyle = 'rgba(251, 191, 36, 0.85)';
    ctx.fillText('D65', cardX + cardW - 9, cardY + 7);

    // Row 1: 8 ColorChecker swatches (skin tones + primaries + film hues)
    const colorSwatches = [
      '#735244', // Dark skin
      '#c29682', // Light skin
      '#627a9d', // Sky blue
      '#576c43', // Foliage
      '#00a8c6', // Cyan
      '#d65c8a', // Magenta
      '#e7c71f', // Yellow
      '#b8332a', // Crimson
    ];
    // Row 2: 8-step neutral grayscale ramp from black to specular white
    const graySwatches = [
      '#050505',
      '#1e1e1e',
      '#3c3c3c',
      '#626262',
      '#8b8b8b',
      '#b4b4b4',
      '#dcdcdc',
      '#ffffff',
    ];

    const padX = 9;
    const gap = 4;
    const cols = 8;
    const swW = (cardW - padX * 2 - gap * (cols - 1)) / cols;
    const swH = (cardH - 32 - gap) / 2;

    for (let i = 0; i < cols; i += 1) {
      const sx = cardX + padX + i * (swW + gap);
      ctx.fillStyle = colorSwatches[i];
      ctx.fillRect(sx, cardY + 22, swW, swH);
      ctx.fillStyle = graySwatches[i];
      ctx.fillRect(sx, cardY + 22 + swH + gap, swW, swH);
    }
    ctx.restore();
  }

  // =========================================================================
  // SCENE 3: KINETIC GRID — Swiss brutalist motion-design graphics & HUD
  // =========================================================================
  private renderKineticGrid(t: number): void {
    const ctx = this.ctx;
    const w = this.width;
    const h = this.height;

    // 1. Deep brutalist obsidian canvas
    ctx.fillStyle = '#090a0e';
    ctx.fillRect(0, 0, w, h);

    // 2. Sweeping orthographic vector grid lines
    const gridStep = 64;
    const scrollX = (t * 36) % gridStep;
    const scrollY = (t * 22) % gridStep;

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = -gridStep + scrollX; x <= w + gridStep; x += gridStep) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
    }
    for (let y = -gridStep + scrollY; y <= h + gridStep; y += gridStep) {
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
    }
    ctx.stroke();

    // Subtle glowing scan sweep beam moving vertically
    const sweepY = ((t * 0.28) % 1) * h;
    const sweepGrad = ctx.createLinearGradient(0, sweepY - 70, 0, sweepY + 70);
    sweepGrad.addColorStop(0, 'rgba(34, 211, 238, 0)');
    sweepGrad.addColorStop(0.5, 'rgba(34, 211, 238, 0.14)');
    sweepGrad.addColorStop(1, 'rgba(34, 211, 238, 0)');
    ctx.fillStyle = sweepGrad;
    ctx.fillRect(0, sweepY - 70, w, 140);

    // 3. Rotating geometric HUD rings (right side focal geometry)
    const ringCx = w * 0.74;
    const ringCy = h * 0.48;
    const beat = Math.pow(0.5 + 0.5 * Math.sin(t * Math.PI * 2.5), 3);
    const outerR = Math.min(w, h) * (0.27 + beat * 0.015);

    ctx.save();
    ctx.translate(ringCx, ringCy);

    // Outer dashed ring
    ctx.save();
    ctx.rotate(t * 0.35);
    ctx.strokeStyle = 'rgba(244, 244, 245, 0.32)';
    ctx.lineWidth = 2;
    ctx.setLineDash([14, 10]);
    ctx.beginPath();
    ctx.arc(0, 0, outerR, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();

    // Signal-orange thick kinetic arc
    ctx.save();
    ctx.rotate(-t * 0.72);
    ctx.strokeStyle = '#ff4d00';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.arc(0, 0, outerR * 0.82, -0.4, Math.PI * 0.78);
    ctx.stroke();

    ctx.strokeStyle = '#22d3ee';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, 0, outerR * 0.68, Math.PI * 0.9, Math.PI * 1.85);
    ctx.stroke();
    ctx.restore();

    // Radial tick marks
    ctx.save();
    ctx.rotate(t * 0.18);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 36; i += 1) {
      const a = (i / 36) * Math.PI * 2;
      const r0 = outerR * (i % 3 === 0 ? 0.44 : 0.49);
      const r1 = outerR * 0.56;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * r0, Math.sin(a) * r0);
      ctx.lineTo(Math.cos(a) * r1, Math.sin(a) * r1);
      ctx.stroke();
    }
    ctx.restore();

    // Bright center core diamond (high specular contrast for bloom/halation)
    ctx.save();
    ctx.rotate(t * 1.1);
    const coreS = 22 + beat * 9;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(-coreS * 0.5, -coreS * 0.5, coreS, coreS);
    ctx.strokeStyle = '#ff4d00';
    ctx.lineWidth = 3;
    ctx.strokeRect(-coreS * 0.9, -coreS * 0.9, coreS * 1.8, coreS * 1.8);
    ctx.restore();

    ctx.restore();

    // 4. Bold Swiss brutalist typography blocks (left / center-left)
    const padX = w * 0.065;
    const slide1 = Math.sin(t * 1.25) * 16;
    const slide2 = Math.cos(t * 1.25) * 14;

    // Top-left Swiss badge + live timecode
    ctx.fillStyle = '#ff4d00';
    ctx.fillRect(padX, h * 0.11, 124, 30);
    ctx.fillStyle = '#090a0e';
    ctx.font = '800 15px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('LIVE // 60FPS', padX + 62, h * 0.11 + 16);

    ctx.fillStyle = '#e4e4e7';
    ctx.font = '600 16px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.textAlign = 'left';
    ctx.fillText(`TC ${formatTimecode(t)}`, padX + 142, h * 0.11 + 16);

    // Hero kinetic headlines
    ctx.save();
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';

    // Block 1: RUSHKIT
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 94px "Inter", system-ui, -apple-system, sans-serif';
    ctx.fillText('FRAME', padX + slide1, h * 0.36);

    // Outlined kinetic FORGE
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#22d3ee';
    ctx.strokeText('FORGE', padX + 26 + slide2, h * 0.49);
    ctx.fillStyle = 'rgba(34, 211, 238, 0.14)';
    ctx.fillText('FORGE', padX + 26 + slide2, h * 0.49);

    // Block 2: High-contrast inverted Swiss bar ("NLE COMPILER")
    const barY = h * 0.56;
    const barW = 430;
    const barH = 54;
    ctx.fillStyle = '#f4f4f5';
    ctx.fillRect(padX, barY, barW, barH);
    ctx.fillStyle = '#090a0e';
    ctx.font = '900 30px "Inter", system-ui, -apple-system, sans-serif';
    ctx.textBaseline = 'middle';
    ctx.fillText('NLE COMPILER', padX + 18, barY + barH * 0.52);

    // Signal orange square tag right next to bar
    ctx.fillStyle = '#ff4d00';
    ctx.fillRect(padX + barW + 10, barY, 96, barH);
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 24px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.textAlign = 'center';
    ctx.fillText('60FPS', padX + barW + 58, barY + barH * 0.52);
    ctx.restore();

    // 5. Rhythmic pulsing equalizer / motion accent bars at bottom-left
    const eqX = padX;
    const eqY = h * 0.85;
    const eqCount = 24;
    const eqBarW = 14;
    const eqGap = 7;

    for (let i = 0; i < eqCount; i += 1) {
      const wave =
        0.25 +
        0.45 * (0.5 + 0.5 * Math.sin(t * 5.2 - i * 0.42)) +
        0.3 * (0.5 + 0.5 * Math.cos(t * 3.1 + i * 0.78));
      const bh = 14 + wave * 82;
      const bx = eqX + i * (eqBarW + eqGap);
      ctx.fillStyle = i % 6 === 0 ? '#ff4d00' : i % 3 === 0 ? '#22d3ee' : '#f4f4f5';
      ctx.fillRect(bx, eqY - bh, eqBarW, bh);
    }

    // 6. Scrolling high-contrast Swiss ticker strip at bottom
    const stripH = 34;
    const stripY = h - stripH - 18;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
    ctx.fillRect(0, stripY, w, stripH);

    ctx.save();
    ctx.beginPath();
    ctx.rect(0, stripY, w, stripH);
    ctx.clip();
    const tickerText =
      '  RUSHKIT // PREMIERE .PRFSET // AFTER EFFECTS .JSX // RESOLVE .DCTL // FUSION .SETTING // 3D LUT .CUBE // 60FPS WEBGL2  ';
    ctx.font = '700 13px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillStyle = '#e4e4e7';
    ctx.textBaseline = 'middle';
    const textW = ctx.measureText(tickerText).width;
    const offset = -((t * 95) % textW);
    for (let x = offset; x < w + textW; x += textW) {
      ctx.fillText(tickerText, x, stripY + stripH * 0.52);
    }
    ctx.restore();

    // 7. Crisp corner registration crosshairs & framing brackets
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
    ctx.lineWidth = 2;
    const m = 24;
    const len = 22;
    const drawCorner = (cx: number, cy: number, dx: number, dy: number) => {
      ctx.beginPath();
      ctx.moveTo(cx + dx * len, cy);
      ctx.lineTo(cx, cy);
      ctx.lineTo(cx, cy + dy * len);
      ctx.stroke();
    };
    drawCorner(m, m, 1, 1);
    drawCorner(w - m, m, -1, 1);
    drawCorner(m, h - m, 1, -1);
    drawCorner(w - m, h - m, -1, -1);

    // Center crosshair
    ctx.strokeStyle = 'rgba(255, 77, 0, 0.7)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(w * 0.5 - 12, h * 0.5);
    ctx.lineTo(w * 0.5 + 12, h * 0.5);
    ctx.moveTo(w * 0.5, h * 0.5 - 12);
    ctx.lineTo(w * 0.5, h * 0.5 + 12);
    ctx.stroke();
  }
}
