/**
 * Pastel Town — 60fps HiDPI Isometric Pastel Rainbow Canvas Renderer & Audio
 */
(function (root) {
    'use strict';

    const TILE_W = 84;
    const TILE_H = 42;

    class PastelAudio {
        constructor() {
            this.ctx = null;
            this.muted = localStorage.getItem('pastel_town_muted') === 'true';
        }
        _ctx() {
            if (this.muted) return null;
            if (!this.ctx) {
                const AC = window.AudioContext || window.webkitAudioContext;
                if (AC) this.ctx = new AC();
            }
            if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
            return this.ctx;
        }
        toggleMute() {
            this.muted = !this.muted;
            localStorage.setItem('pastel_town_muted', String(this.muted));
            return this.muted;
        }
        playTone(freq, dur, type, vol, delay) {
            const ctx = this._ctx();
            if (!ctx) return;
            const t = ctx.currentTime + (delay || 0);
            const osc = ctx.createOscillator();
            const g = ctx.createGain();
            osc.type = type || 'sine';
            osc.frequency.setValueAtTime(freq, t);
            g.gain.setValueAtTime(vol || 0.12, t);
            g.gain.exponentialRampToValueAtTime(0.001, t + (dur || 0.18));
            osc.connect(g);
            g.connect(ctx.destination);
            osc.start(t);
            osc.stop(t + (dur || 0.18) + 0.02);
        }
        playPlace() {
            this.playTone(523.25, 0.11, 'triangle', 0.15, 0);
            this.playTone(659.25, 0.16, 'sine', 0.13, 0.055);
        }
        playUpgrade() {
            [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => this.playTone(f, 0.22, 'triangle', 0.13, i * 0.06));
        }
        playCoin() {
            this.playTone(880, 0.09, 'sine', 0.12, 0);
            this.playTone(1318.5, 0.18, 'sine', 0.11, 0.05);
        }
        playSirenChime() {
            this.playTone(740, 0.09, 'triangle', 0.11, 0);
            this.playTone(987.77, 0.14, 'triangle', 0.12, 0.08);
            this.playTone(1174.66, 0.2, 'sine', 0.11, 0.16);
        }
        playQuest() {
            [587.33, 739.99, 880, 1174.66].forEach((f, i) => this.playTone(f, 0.28, 'sine', 0.14, i * 0.075));
        }
        playBulldoze() {
            this.playTone(220, 0.14, 'sawtooth', 0.08, 0);
            this.playTone(150, 0.16, 'triangle', 0.09, 0.06);
        }
    }

    class PastelRenderer {
        constructor(canvas) {
            this.canvas = canvas;
            this.ctx = canvas.getContext('2d');
            this.camX = 0;
            this.camY = 0;
            this.zoom = 1.0;
            this.width = 800;
            this.height = 600;
            this.dpr = 1;
            this.clouds = Array.from({ length: 6 }, (_, i) => ({
                x: i * 240 - 200,
                y: 40 + (i % 3) * 75,
                scale: 0.75 + (i % 3) * 0.28,
                speed: 8 + (i % 4) * 3.5
            }));
            this.resize();
        }

        resize() {
            const rect = this.canvas.getBoundingClientRect();
            this.dpr = Math.min(window.devicePixelRatio || 1, 2);
            this.width = Math.max(300, rect.width);
            this.height = Math.max(300, rect.height);
            this.canvas.width = Math.round(this.width * this.dpr);
            this.canvas.height = Math.round(this.height * this.dpr);
        }

        centerCamera(gridSize) {
            const spanW = gridSize * TILE_W;
            const spanH = gridSize * TILE_H + 160;
            const fitZoom = Math.min((this.width * 0.92) / spanW, (this.height * 0.78) / spanH);
            this.zoom = Math.max(0.55, Math.min(1.22, fitZoom));
            this.camX = this.width / 2;
            this.camY = this.height * 0.5 - (gridSize * TILE_H * this.zoom) * 0.45 + 14;
        }

        gridToScreen(gx, gy) {
            const sx = (gx - gy) * (TILE_W / 2) * this.zoom + this.camX;
            const sy = (gx + gy) * (TILE_H / 2) * this.zoom + this.camY;
            return { x: sx, y: sy };
        }

        screenToGrid(sx, sy) {
            const rx = (sx - this.camX) / this.zoom;
            const ry = (sy - this.camY) / this.zoom;
            const gx = (rx / (TILE_W / 2) + ry / (TILE_H / 2)) / 2;
            const gy = (ry / (TILE_H / 2) - rx / (TILE_W / 2)) / 2;
            return { x: Math.floor(gx), y: Math.floor(gy), fx: gx, fy: gy };
        }

        // ─── ISOMETRIC GEOMETRY PRIMITIVES ──────────────────────────────────
        drawDiamond(ctx, cx, cy, w, h, fill, stroke) {
            ctx.beginPath();
            ctx.moveTo(cx, cy);
            ctx.lineTo(cx + w / 2, cy + h / 2);
            ctx.lineTo(cx, cy + h);
            ctx.lineTo(cx - w / 2, cy + h / 2);
            ctx.closePath();
            if (fill) { ctx.fillStyle = fill; ctx.fill(); }
            if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 1; ctx.stroke(); }
        }

        drawIsoBox(ctx, cx, cy, bw, bd, bh, topCol, leftCol, rightCol) {
            // Draws an isometric prism centered on tile diamond bottom-center (cx, cy + TILE_H/2)
            const hw = bw / 2;
            const hh = bd / 2;
            const baseY = cy;

            // Left face
            ctx.beginPath();
            ctx.moveTo(cx - hw, baseY);
            ctx.lineTo(cx, baseY + hh);
            ctx.lineTo(cx, baseY + hh - bh);
            ctx.lineTo(cx - hw, baseY - bh);
            ctx.closePath();
            ctx.fillStyle = leftCol;
            ctx.fill();

            // Right face
            ctx.beginPath();
            ctx.moveTo(cx + hw, baseY);
            ctx.lineTo(cx, baseY + hh);
            ctx.lineTo(cx, baseY + hh - bh);
            ctx.lineTo(cx + hw, baseY - bh);
            ctx.closePath();
            ctx.fillStyle = rightCol;
            ctx.fill();

            // Top face
            ctx.beginPath();
            ctx.moveTo(cx, baseY - hh - bh);
            ctx.lineTo(cx + hw, baseY - bh);
            ctx.lineTo(cx, baseY + hh - bh);
            ctx.lineTo(cx - hw, baseY - bh);
            ctx.closePath();
            ctx.fillStyle = topCol;
            ctx.fill();
        }

        drawPitchedRoof(ctx, cx, cy, bw, bd, baseH, ridgeH, leftCol, rightCol) {
            const hw = bw / 2;
            const hh = bd / 2;
            const y0 = cy - baseH;
            // Left slope
            ctx.beginPath();
            ctx.moveTo(cx - hw, y0);
            ctx.lineTo(cx, y0 + hh);
            ctx.lineTo(cx, y0 - ridgeH);
            ctx.closePath();
            ctx.fillStyle = leftCol;
            ctx.fill();
            // Right slope
            ctx.beginPath();
            ctx.moveTo(cx + hw, y0);
            ctx.lineTo(cx, y0 + hh);
            ctx.lineTo(cx, y0 - ridgeH);
            ctx.closePath();
            ctx.fillStyle = rightCol;
            ctx.fill();
            // Back left/right top cap
            ctx.beginPath();
            ctx.moveTo(cx - hw, y0);
            ctx.lineTo(cx, y0 - hh);
            ctx.lineTo(cx, y0 - ridgeH);
            ctx.closePath();
            ctx.fillStyle = leftCol;
            ctx.fill();
            ctx.beginPath();
            ctx.moveTo(cx + hw, y0);
            ctx.lineTo(cx, y0 - hh);
            ctx.lineTo(cx, y0 - ridgeH);
            ctx.closePath();
            ctx.fillStyle = rightCol;
            ctx.fill();
        }

        // ─── ROAD TILE (Auto-Connected Sidewalks + Dashed Markings) ─────────
        drawRoadTile(ctx, sim, x, y, sx, sy) {
            const w = TILE_W * this.zoom;
            const h = TILE_H * this.zoom;
            const cx = sx;
            const cy = sy + h / 2;

            // Warm cream sidewalk base
            this.drawDiamond(ctx, sx, sy, w, h, '#f3ece0', 'rgba(134,141,168,0.22)');

            // Inner pastel slate tarmac diamond
            this.drawDiamond(ctx, sx, sy + h * 0.14, w * 0.72, h * 0.72, '#8b93b0');

            // Connect road arms to adjacent road tiles seamlessly
            const hasRoad = (nx, ny) => sim.inBounds(nx, ny) && sim.grid[ny][nx] && sim.grid[ny][nx].type === 'road';
            const nE = hasRoad(x + 1, y);
            const nW = hasRoad(x - 1, y);
            const nS = hasRoad(x, y + 1);
            const nN = hasRoad(x, y - 1);

            ctx.strokeStyle = '#8b93b0';
            ctx.lineCap = 'butt';
            ctx.lineWidth = Math.max(8, 20 * this.zoom);

            const drawArm = (tx, ty) => {
                ctx.beginPath();
                ctx.moveTo(cx, cy);
                ctx.lineTo(tx, ty);
                ctx.stroke();
            };

            if (nE) drawArm(sx + w * 0.26, sy + h * 0.76);
            if (nW) drawArm(sx - w * 0.26, sy + h * 0.24);
            if (nS) drawArm(sx - w * 0.26, sy + h * 0.76);
            if (nN) drawArm(sx + w * 0.26, sy + h * 0.24);

            // Crisp cream dashed lane stripes
            ctx.strokeStyle = '#fff9e6';
            ctx.lineWidth = Math.max(1.2, 2 * this.zoom);
            ctx.setLineDash([4 * this.zoom, 4 * this.zoom]);
            if (nE || nW) {
                ctx.beginPath();
                ctx.moveTo(nW ? sx - w * 0.25 : cx, nW ? sy + h * 0.25 : cy);
                ctx.lineTo(nE ? sx + w * 0.25 : cx, nE ? sy + h * 0.75 : cy);
                ctx.stroke();
            }
            if (nN || nS) {
                ctx.beginPath();
                ctx.moveTo(nN ? sx + w * 0.25 : cx, nN ? sy + h * 0.25 : cy);
                ctx.lineTo(nS ? sx - w * 0.25 : cx, nS ? sy + h * 0.75 : cy);
                ctx.stroke();
            }
            ctx.setLineDash([]);
        }

        // ─── PASTEL RAINBOW 3D BUILDINGS ────────────────────────────────────
        drawBuilding(ctx, sim, tile, x, y, sx, sy, alpha) {
            const z = this.zoom;
            const bounce = tile.popAnim > 0 ? Math.sin(tile.popAnim * Math.PI) * 14 * z : 0;
            const cx = sx;
            const cy = sy + (TILE_H * z) / 2 - bounce;
            const lvl = tile.level || 1;
            const hBoost = (lvl - 1) * 5 * z;

            ctx.save();
            if (alpha !== undefined && alpha < 1) ctx.globalAlpha = alpha;

            // Soft ground shadow
            ctx.fillStyle = 'rgba(71, 61, 108, 0.14)';
            ctx.beginPath();
            ctx.ellipse(sx, sy + (TILE_H * z) * 0.56, 26 * z, 12 * z, 0, 0, Math.PI * 2);
            ctx.fill();

            switch (tile.type) {
                case 'cottage': {
                    this.drawIsoBox(ctx, cx, cy, 44 * z, 22 * z, 22 * z + hBoost, '#fff5f8', '#fbcfe8', '#f9a8d4');
                    this.drawPitchedRoof(ctx, cx, cy, 50 * z, 26 * z, 22 * z + hBoost, 18 * z, '#fdba74', '#fb923c');
                    // Cozy cream door + sunlit window
                    ctx.fillStyle = '#fffbeb';
                    ctx.fillRect(cx + 5 * z, cy - 11 * z, 6 * z, 11 * z);
                    ctx.fillStyle = '#fde68a';
                    ctx.fillRect(cx - 14 * z, cy - 15 * z - hBoost * 0.4, 7 * z, 7 * z);
                    break;
                }
                case 'townhouse': {
                    this.drawIsoBox(ctx, cx, cy, 48 * z, 24 * z, 36 * z + hBoost, '#ecfdf5', '#a7f3d0', '#6ee7b7');
                    this.drawPitchedRoof(ctx, cx, cy, 52 * z, 26 * z, 36 * z + hBoost, 14 * z, '#93c5fd', '#60a5fa');
                    // 2 floors of glowing lemon windows
                    ctx.fillStyle = '#fef08a';
                    for (let f = 0; f < 2; f++) {
                        ctx.fillRect(cx - 15 * z, cy - (14 + f * 13) * z, 6 * z, 7 * z);
                        ctx.fillRect(cx + 8 * z, cy - (14 + f * 13) * z, 6 * z, 7 * z);
                    }
                    break;
                }
                case 'apartments': {
                    const totalH = 54 * z + hBoost * 1.4;
                    this.drawIsoBox(ctx, cx, cy, 52 * z, 26 * z, totalH, '#f5f3ff', '#ddd6fe', '#c4b5fd');
                    // Rooftop mint terrace cap
                    this.drawIsoBox(ctx, cx, cy - totalH, 36 * z, 18 * z, 7 * z, '#bbf7d0', '#86efac', '#4ade80');
                    // Grid of glowing windows
                    ctx.fillStyle = '#fffbeb';
                    for (let f = 0; f < 3 + Math.min(2, lvl - 1); f++) {
                        const wy = cy - (12 + f * 11) * z;
                        if (wy > cy - totalH + 6 * z) {
                            ctx.fillRect(cx - 17 * z, wy, 5 * z, 6 * z);
                            ctx.fillRect(cx - 8 * z, wy + 2 * z, 5 * z, 6 * z);
                            ctx.fillRect(cx + 5 * z, wy + 2 * z, 5 * z, 6 * z);
                            ctx.fillRect(cx + 14 * z, wy, 5 * z, 6 * z);
                        }
                    }
                    break;
                }
                case 'bakery': {
                    this.drawIsoBox(ctx, cx, cy, 48 * z, 24 * z, 26 * z + hBoost, '#fffbeb', '#fef3c7', '#fde68a');
                    // Striped rose awning
                    this.drawIsoBox(ctx, cx, cy - (16 * z), 54 * z, 27 * z, 5 * z, '#f9a8d4', '#f472b6', '#ec4899');
                    // Giant pastel macaron rooftop sign!
                    const my = cy - 33 * z - hBoost;
                    ctx.fillStyle = '#f9a8d4';
                    ctx.beginPath(); ctx.ellipse(cx, my - 3 * z, 11 * z, 4.5 * z, 0, 0, Math.PI * 2); ctx.fill();
                    ctx.fillStyle = '#fffdf9';
                    ctx.fillRect(cx - 10 * z, my - 2 * z, 20 * z, 3.2 * z);
                    ctx.fillStyle = '#f472b6';
                    ctx.beginPath(); ctx.ellipse(cx, my + 2 * z, 11 * z, 4.5 * z, 0, 0, Math.PI * 2); ctx.fill();
                    break;
                }
                case 'cafe': {
                    this.drawIsoBox(ctx, cx, cy, 46 * z, 23 * z, 25 * z + hBoost, '#f0f9ff', '#bae6fd', '#93c5fd');
                    // Striped patio umbrella on rooftop/side
                    const uy = cy - 28 * z - hBoost;
                    ctx.strokeStyle = '#64748b';
                    ctx.lineWidth = 2 * z;
                    ctx.beginPath(); ctx.moveTo(cx + 4 * z, uy + 8 * z); ctx.lineTo(cx + 4 * z, uy - 7 * z); ctx.stroke();
                    ctx.fillStyle = '#f9a8d4';
                    ctx.beginPath(); ctx.arc(cx + 4 * z, uy - 5 * z, 11 * z, Math.PI, 0); ctx.fill();
                    ctx.fillStyle = '#fde68a';
                    ctx.beginPath(); ctx.arc(cx + 4 * z, uy - 5 * z, 5.5 * z, Math.PI, 0); ctx.fill();
                    break;
                }
                case 'arcade': {
                    this.drawIsoBox(ctx, cx, cy, 52 * z, 26 * z, 36 * z + hBoost, '#faf5ff', '#c4b5fd', '#a78bfa');
                    // Glowing pastel rainbow marquee stripe across front!
                    const cols = ['#f9a8d4', '#fdba74', '#fde68a', '#86efac', '#93c5fd'];
                    cols.forEach((c, i) => {
                        ctx.fillStyle = c;
                        ctx.fillRect(cx - 16 * z + i * 6.5 * z, cy - 26 * z - hBoost * 0.5, 6 * z, 5 * z);
                    });
                    // Rooftop star sign
                    ctx.fillStyle = '#fde047';
                    ctx.beginPath(); ctx.arc(cx, cy - 42 * z - hBoost, 6.5 * z, 0, Math.PI * 2); ctx.fill();
                    break;
                }
                case 'park': {
                    // Lush mint grass diamond + sparkling pastel pond + cherry blossom trees!
                    this.drawDiamond(ctx, sx, sy, TILE_W * z, TILE_H * z, '#9ef0c1', '#6ee7b7');
                    ctx.fillStyle = '#93c5fd';
                    ctx.beginPath(); ctx.ellipse(cx + 8 * z, cy + 2 * z, 12 * z, 6 * z, 0, 0, Math.PI * 2); ctx.fill();
                    const sway = Math.sin(sim.time * 2 + x + y) * 1.5 * z;
                    // Tree 1 (Cherry Blossom Rose)
                    ctx.fillStyle = '#9a6b4c';
                    ctx.fillRect(cx - 14 * z, cy - 12 * z, 4 * z, 12 * z);
                    ctx.fillStyle = '#f9a8d4';
                    ctx.beginPath(); ctx.arc(cx - 12 * z + sway, cy - 16 * z, 10 * z, 0, Math.PI * 2); ctx.fill();
                    ctx.fillStyle = '#fbcfe8';
                    ctx.beginPath(); ctx.arc(cx - 8 * z + sway, cy - 20 * z, 6.5 * z, 0, Math.PI * 2); ctx.fill();
                    // Tree 2 (Mint)
                    ctx.fillStyle = '#9a6b4c';
                    ctx.fillRect(cx + 1 * z, cy - 17 * z, 3.5 * z, 11 * z);
                    ctx.fillStyle = '#4ade80';
                    ctx.beginPath(); ctx.arc(cx + 3 * z - sway, cy - 21 * z, 8.5 * z, 0, Math.PI * 2); ctx.fill();
                    break;
                }
                case 'police': {
                    this.drawIsoBox(ctx, cx, cy, 52 * z, 26 * z, 34 * z + hBoost, '#eff6ff', '#bfdbfe', '#60a5fa');
                    // Trim stripe
                    this.drawIsoBox(ctx, cx, cy - 24 * z - hBoost, 53 * z, 26.5 * z, 5 * z, '#6366f1', '#4f46e5', '#3b82f6');
                    // Rooftop police beacon blinking pastel red/blue!
                    const blink = Math.floor(sim.time * 5) % 2 === 0;
                    const by = cy - 41 * z - hBoost;
                    ctx.fillStyle = blink ? '#3b82f6' : '#f43f5e';
                    ctx.beginPath(); ctx.arc(cx, by, 5.5 * z, 0, Math.PI * 2); ctx.fill();
                    ctx.fillStyle = blink ? 'rgba(59,130,246,0.28)' : 'rgba(244,63,94,0.28)';
                    ctx.beginPath(); ctx.arc(cx, by, 11 * z, 0, Math.PI * 2); ctx.fill();
                    // Crisp "P" emblem
                    ctx.fillStyle = '#ffffff';
                    ctx.font = `900 ${Math.round(11 * z)}px system-ui, sans-serif`;
                    ctx.textAlign = 'center';
                    ctx.fillText('P', cx + 11 * z, cy - 9 * z);
                    break;
                }
                case 'firehouse': {
                    this.drawIsoBox(ctx, cx, cy, 52 * z, 26 * z, 32 * z + hBoost, '#fff1f2', '#fecdd3', '#fb7185');
                    // White garage door bay
                    ctx.fillStyle = '#fffdf9';
                    ctx.fillRect(cx + 5 * z, cy - 14 * z, 12 * z, 14 * z);
                    // Bell cupola on roof
                    this.drawIsoBox(ctx, cx - 6 * z, cy - 32 * z - hBoost, 18 * z, 9 * z, 11 * z, '#fde68a', '#fb7185', '#f43f5e');
                    break;
                }
                case 'fountain': {
                    this.drawDiamond(ctx, sx, sy, TILE_W * z, TILE_H * z, '#f5f0ff', '#d8b4fe');
                    ctx.fillStyle = '#93c5fd';
                    ctx.beginPath(); ctx.ellipse(cx, cy, 22 * z, 11 * z, 0, 0, Math.PI * 2); ctx.fill();
                    ctx.strokeStyle = '#ffffff';
                    ctx.lineWidth = 2.5 * z;
                    ctx.stroke();
                    // Animated rainbow water jets!
                    const cols = ['#f9a8d4', '#fde68a', '#86efac', '#93c5fd', '#c4b5fd'];
                    for (let i = 0; i < 5; i++) {
                        const a = sim.time * 2.5 + i * 1.25;
                        const sprayH = 16 * z + Math.sin(a) * 5 * z;
                        ctx.strokeStyle = cols[i];
                        ctx.lineWidth = 2.2 * z;
                        ctx.beginPath();
                        ctx.moveTo(cx, cy - 2 * z);
                        ctx.quadraticCurveTo(cx + Math.cos(i * 1.3) * 8 * z, cy - sprayH - 8 * z, cx + Math.cos(i * 1.3) * 14 * z, cy - 1 * z);
                        ctx.stroke();
                    }
                    break;
                }
                case 'ferris': {
                    this.drawDiamond(ctx, sx, sy, TILE_W * z, TILE_H * z, '#fef9ff', '#e9d5ff');
                    const hubY = cy - 36 * z;
                    const R = 24 * z;
                    // Ivory A-frame legs
                    ctx.strokeStyle = '#f8fafc';
                    ctx.lineWidth = 3.5 * z;
                    ctx.beginPath();
                    ctx.moveTo(cx - 14 * z, cy + 4 * z); ctx.lineTo(cx, hubY); ctx.lineTo(cx + 14 * z, cy + 4 * z);
                    ctx.stroke();
                    // Spinning wheel rim
                    ctx.strokeStyle = '#c4b5fd';
                    ctx.lineWidth = 3 * z;
                    ctx.beginPath(); ctx.arc(cx, hubY, R, 0, Math.PI * 2); ctx.stroke();
                    // 8 Pastel Rainbow Gondolas!
                    const gCols = ['#f9a8d4', '#fdba74', '#fde68a', '#86efac', '#93c5fd', '#c4b5fd', '#f472b6', '#38bdf8'];
                    for (let i = 0; i < 8; i++) {
                        const ang = sim.time * 0.65 + (i * Math.PI * 2) / 8;
                        const gx = cx + Math.cos(ang) * R;
                        const gy = hubY + Math.sin(ang) * R;
                        ctx.strokeStyle = 'rgba(255,255,255,0.75)';
                        ctx.lineWidth = 1.2 * z;
                        ctx.beginPath(); ctx.moveTo(cx, hubY); ctx.lineTo(gx, gy); ctx.stroke();
                        ctx.fillStyle = gCols[i];
                        ctx.beginPath(); ctx.arc(gx, gy + 2 * z, 4.5 * z, 0, Math.PI * 2); ctx.fill();
                    }
                    ctx.fillStyle = '#fde047';
                    ctx.beginPath(); ctx.arc(cx, hubY, 4.5 * z, 0, Math.PI * 2); ctx.fill();
                    break;
                }
            }

            // Level badge pips (Lv 2+)
            if (lvl > 1 && tile.type !== 'road') {
                ctx.fillStyle = '#6366f1';
                ctx.beginPath();
                ctx.roundRect(cx - 13 * z, sy + (TILE_H * z) * 0.72, 26 * z, 11 * z, 5 * z);
                ctx.fill();
                ctx.fillStyle = '#fff';
                ctx.font = `800 ${Math.round(8.5 * z)}px system-ui, sans-serif`;
                ctx.textAlign = 'center';
                ctx.fillText(`Lv.${lvl}`, cx, sy + (TILE_H * z) * 0.72 + 8.5 * z);
            }

            ctx.restore();
        }

        // ─── LIVING VEHICLES: PASTEL CARS, COP CRUISERS, FIRE TRUCKS, SPEEDERS ───
        drawVehicle(ctx, v) {
            const z = this.zoom;
            // Subtle right-hand lane offset perpendicular to heading
            const laneOff = 0.14;
            const lx = v.x + (-v.dy) * laneOff;
            const ly = v.y + (v.dx) * laneOff;
            const p = this.gridToScreen(lx + 0.5, ly + 0.5);
            const cx = p.x;
            const cy = p.y;

            // Shadow
            ctx.fillStyle = 'rgba(30, 27, 75, 0.22)';
            ctx.beginPath();
            ctx.ellipse(cx, cy + 2 * z, 11 * z, 5.5 * z, 0, 0, Math.PI * 2);
            ctx.fill();

            // Car body
            const bodyCol = v.kind === 'cop' ? '#ffffff' : v.color;
            const roofCol = v.kind === 'cop' ? '#3b82f6' : '#fffdf9';
            ctx.fillStyle = bodyCol;
            ctx.strokeStyle = '#334155';
            ctx.lineWidth = 1.2 * z;
            ctx.beginPath();
            ctx.roundRect(cx - 9 * z, cy - 7 * z, 18 * z, 9 * z, 3.5 * z);
            ctx.fill();
            ctx.stroke();

            // Cabin roof
            ctx.fillStyle = roofCol;
            ctx.beginPath();
            ctx.roundRect(cx - 5.5 * z, cy - 11.5 * z, 11 * z, 5.5 * z, 2.5 * z);
            ctx.fill();

            // Wheels
            ctx.fillStyle = '#1e293b';
            ctx.beginPath(); ctx.arc(cx - 5 * z, cy + 1.5 * z, 2.2 * z, 0, Math.PI * 2); ctx.fill();
            ctx.beginPath(); ctx.arc(cx + 5 * z, cy + 1.5 * z, 2.2 * z, 0, Math.PI * 2); ctx.fill();

            // Cop Cruiser blinking red/blue siren bar!
            if (v.kind === 'cop') {
                const blueOn = Math.floor(v.sirenPhase) % 2 === 0;
                ctx.fillStyle = blueOn ? '#3b82f6' : '#f43f5e';
                ctx.beginPath(); ctx.arc(cx - 2 * z, cy - 13 * z, 2.4 * z, 0, Math.PI * 2); ctx.fill();
                ctx.fillStyle = blueOn ? '#f43f5e' : '#3b82f6';
                ctx.beginPath(); ctx.arc(cx + 2 * z, cy - 13 * z, 2.4 * z, 0, Math.PI * 2); ctx.fill();
                // Soft siren halo
                ctx.fillStyle = blueOn ? 'rgba(59,130,246,0.28)' : 'rgba(244,63,94,0.28)';
                ctx.beginPath(); ctx.arc(cx, cy - 13 * z, 8 * z, 0, Math.PI * 2); ctx.fill();
            }

            // Fire Truck tiny gold ladder stripe
            if (v.kind === 'fire') {
                ctx.strokeStyle = '#fde68a';
                ctx.lineWidth = 2 * z;
                ctx.beginPath(); ctx.moveTo(cx - 6 * z, cy - 11 * z); ctx.lineTo(cx + 6 * z, cy - 11 * z); ctx.stroke();
            }

            // Speeder mini-event clickable badge!
            if (v.kind === 'speeder') {
                ctx.fillStyle = '#f43f5e';
                ctx.beginPath();
                ctx.roundRect(cx - 18 * z, cy - 26 * z, 36 * z, 12 * z, 6 * z);
                ctx.fill();
                ctx.fillStyle = '#fff';
                ctx.font = `900 ${Math.round(8 * z)}px system-ui, sans-serif`;
                ctx.textAlign = 'center';
                ctx.fillText('⚡ TAP!', cx, cy - 17.5 * z);
            }

            // Cache screen hit rect for clicking Speeders
            v._sx = cx;
            v._sy = cy - 8 * z;
        }

        // ─── WALKING NPCS & FOOT-PATROL POLICE OFFICERS ─────────────────────
        drawNpc(ctx, npc) {
            const z = this.zoom;
            const p = this.gridToScreen(npc.x + 0.5 + npc.sideOffset, npc.y + 0.5 - npc.sideOffset * 0.5);
            const bob = npc.pauseTimer > 0 ? 0 : Math.abs(Math.sin(npc.walkPhase)) * 2.6 * z;
            const cx = p.x;
            const cy = p.y - bob;

            // Shadow
            ctx.fillStyle = 'rgba(30, 27, 75, 0.18)';
            ctx.beginPath(); ctx.ellipse(p.x, p.y + 1.5 * z, 3.8 * z, 2 * z, 0, 0, Math.PI * 2); ctx.fill();

            // Body (pastel tunic / blue officer uniform)
            ctx.fillStyle = npc.shirt;
            ctx.beginPath();
            ctx.roundRect(cx - 2.8 * z, cy - 7 * z, 5.6 * z, 7 * z, 2.5 * z);
            ctx.fill();

            // Head
            ctx.fillStyle = '#fde2c8';
            ctx.beginPath(); ctx.arc(cx, cy - 9.8 * z, 3.1 * z, 0, Math.PI * 2); ctx.fill();

            // Hair or Police Officer Cap
            if (npc.role === 'officer') {
                ctx.fillStyle = '#1e3a8a';
                ctx.fillRect(cx - 3.4 * z, cy - 13 * z, 6.8 * z, 2.5 * z);
                ctx.fillStyle = '#fde047';
                ctx.fillRect(cx - 1 * z, cy - 12.2 * z, 2 * z, 1.4 * z);
            } else {
                ctx.fillStyle = npc.hair;
                ctx.beginPath(); ctx.arc(cx, cy - 10.7 * z, 2.9 * z, Math.PI, 0); ctx.fill();
            }

            // Cute floating emote bubble
            if (npc.emoteTimer > 0 && npc.emote) {
                ctx.font = `${Math.round(10 * z)}px system-ui, sans-serif`;
                ctx.textAlign = 'center';
                ctx.fillText(npc.emote, cx, cy - 17 * z);
            }
        }

        // ─── FULL FRAME RENDER ──────────────────────────────────────────────
        render(sim, uiState) {
            const ctx = this.ctx;
            ctx.save();
            ctx.scale(this.dpr, this.dpr);

            // 1. Dreamy Pastel Rainbow Sky-to-Sea Background Gradient
            const bg = ctx.createLinearGradient(0, 0, 0, this.height);
            bg.addColorStop(0, '#e0e7ff');
            bg.addColorStop(0.35, '#dbeafe');
            bg.addColorStop(0.7, '#bae6fd');
            bg.addColorStop(1, '#c7d2fe');
            ctx.fillStyle = bg;
            ctx.fillRect(0, 0, this.width, this.height);

            // Subtle drifting clouds
            for (const cl of this.clouds) {
                cl.x += cl.speed * 0.016;
                if (cl.x > this.width + 160) cl.x = -160;
                ctx.fillStyle = 'rgba(255, 255, 255, 0.58)';
                ctx.beginPath();
                ctx.arc(cl.x, cl.y, 26 * cl.scale, 0, Math.PI * 2);
                ctx.arc(cl.x + 22 * cl.scale, cl.y - 8 * cl.scale, 20 * cl.scale, 0, Math.PI * 2);
                ctx.arc(cl.x + 42 * cl.scale, cl.y, 22 * cl.scale, 0, Math.PI * 2);
                ctx.fill();
            }

            // 2. Floating Island Earth Base Skirt (3D Pastel Island Platform!)
            const N = sim.gridSize;
            const z = this.zoom;
            const topP = this.gridToScreen(0, 0);
            const rightP = this.gridToScreen(N, 0);
            const botP = this.gridToScreen(N, N);
            const leftP = this.gridToScreen(0, N);
            const skirtH = 26 * z;

            // Water ripple aura around island
            const rip = Math.sin(sim.time * 1.8) * 3 * z;
            ctx.beginPath();
            ctx.moveTo(topP.x, topP.y - 8 * z - rip);
            ctx.lineTo(rightP.x + 14 * z + rip, rightP.y + skirtH * 0.4);
            ctx.lineTo(botP.x, botP.y + skirtH + 10 * z + rip);
            ctx.lineTo(leftP.x - 14 * z - rip, leftP.y + skirtH * 0.4);
            ctx.closePath();
            ctx.fillStyle = 'rgba(255, 255, 255, 0.36)';
            ctx.fill();

            // Left pastel sandstone skirt
            ctx.beginPath();
            ctx.moveTo(leftP.x, leftP.y);
            ctx.lineTo(botP.x, botP.y);
            ctx.lineTo(botP.x, botP.y + skirtH);
            ctx.lineTo(leftP.x, leftP.y + skirtH);
            ctx.closePath();
            ctx.fillStyle = '#e9d5c0';
            ctx.fill();

            // Right pastel sandstone skirt
            ctx.beginPath();
            ctx.moveTo(rightP.x, rightP.y);
            ctx.lineTo(botP.x, botP.y);
            ctx.lineTo(botP.x, botP.y + skirtH);
            ctx.lineTo(rightP.x, rightP.y + skirtH);
            ctx.closePath();
            ctx.fillStyle = '#d7bfa8';
            ctx.fill();

            // 3. Draw Grass & Road Ground Layer (painter's order)
            const w = TILE_W * z;
            const h = TILE_H * z;
            for (let y = 0; y < N; y++) {
                for (let x = 0; x < N; x++) {
                    const pos = this.gridToScreen(x, y);
                    const tile = sim.grid[y][x];
                    if (tile && tile.type === 'road') {
                        this.drawRoadTile(ctx, sim, x, y, pos.x, pos.y);
                    } else {
                        const grass = (x + y) % 2 === 0 ? '#c8f2da' : '#bcedd1';
                        this.drawDiamond(ctx, pos.x, pos.y, w, h, grass, 'rgba(255,255,255,0.45)');
                    }

                    // Selected or hovered highlight diamond
                    const isHover = uiState.hover && uiState.hover.x === x && uiState.hover.y === y;
                    const isSel = uiState.selected && uiState.selected.x === x && uiState.selected.y === y;
                    if (isSel) {
                        this.drawDiamond(ctx, pos.x, pos.y, w, h, 'rgba(253, 224, 71, 0.35)', '#f59e0b');
                    } else if (isHover && uiState.tool) {
                        const canPlace = uiState.tool === 'bulldoze' ? !!tile : !tile;
                        this.drawDiamond(ctx, pos.x, pos.y, w, h,
                            canPlace ? 'rgba(139, 92, 246, 0.25)' : 'rgba(244, 63, 94, 0.25)',
                            canPlace ? '#8b5cf6' : '#f43f5e');
                    }
                }
            }

            // 4. Depth-Sorted Draw Queue: Buildings + Cars + Cops + Walking NPCs
            const drawables = [];
            for (let y = 0; y < N; y++) {
                for (let x = 0; x < N; x++) {
                    const tile = sim.grid[y][x];
                    if (tile && tile.type !== 'road') {
                        drawables.push({ depth: x + y + 0.1, kind: 'building', x, y, tile });
                    }
                }
            }
            // Ghost preview when placing a building
            if (uiState.hover && uiState.tool && uiState.tool !== 'bulldoze' && uiState.tool !== 'road') {
                const { x, y } = uiState.hover;
                if (sim.inBounds(x, y) && !sim.grid[y][x]) {
                    drawables.push({ depth: x + y + 0.12, kind: 'ghost', x, y, tile: { type: uiState.tool, level: 1, popAnim: 0 } });
                }
            }
            for (const v of sim.cars) {
                drawables.push({ depth: v.x + v.y + 0.35, kind: 'vehicle', v });
            }
            for (const npc of sim.npcs) {
                drawables.push({ depth: npc.x + npc.y + 0.4, kind: 'npc', npc });
            }

            drawables.sort((a, b) => a.depth - b.depth);
            for (const item of drawables) {
                if (item.kind === 'building') {
                    const pos = this.gridToScreen(item.x, item.y);
                    this.drawBuilding(ctx, sim, item.tile, item.x, item.y, pos.x, pos.y, 1);
                } else if (item.kind === 'ghost') {
                    const pos = this.gridToScreen(item.x, item.y);
                    this.drawBuilding(ctx, sim, item.tile, item.x, item.y, pos.x, pos.y, 0.58);
                } else if (item.kind === 'vehicle') {
                    this.drawVehicle(ctx, item.v);
                } else if (item.kind === 'npc') {
                    this.drawNpc(ctx, item.npc);
                }
            }

            // 5. Tappable Golden Coin Bubbles over busy shops/landmarks
            for (const b of sim.coinBubbles) {
                const pos = this.gridToScreen(b.x, b.y);
                const bx = pos.x;
                const by = pos.y - 28 * z + Math.sin(b.bobPhase) * 4.5 * z;
                b._sx = bx;
                b._sy = by;
                ctx.fillStyle = '#fde047';
                ctx.strokeStyle = '#d97706';
                ctx.lineWidth = 2 * z;
                ctx.beginPath(); ctx.arc(bx, by, 13 * z, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
                ctx.fillStyle = '#78350f';
                ctx.font = `900 ${Math.round(12 * z)}px system-ui, sans-serif`;
                ctx.textAlign = 'center';
                ctx.fillText('$', bx, by + 4.5 * z);
            }

            // 6. Confetti Sparkles
            for (const sp of sim.sparkles) {
                const pos = this.gridToScreen(sp.gx + sp.ox, sp.gy + sp.oy);
                ctx.globalAlpha = Math.max(0, Math.min(1, sp.life * 1.4));
                ctx.fillStyle = sp.color;
                ctx.beginPath();
                ctx.arc(pos.x, pos.y + sp.oy * 14 * z, 3.8 * z, 0, Math.PI * 2);
                ctx.fill();
            }
            ctx.globalAlpha = 1;

            // 7. Floating Combo & Coin Popups
            for (const pop of sim.popups) {
                const pos = this.gridToScreen(pop.x, pop.y);
                const prog = 1 - pop.life / pop.maxLife;
                const py = pos.y - 26 * z - prog * 34 * z;
                ctx.globalAlpha = Math.min(1, pop.life * 1.4);
                ctx.font = `800 ${Math.round(13 * z)}px 'Plus Jakarta Sans', system-ui, sans-serif`;
                ctx.textAlign = 'center';
                ctx.strokeStyle = 'rgba(255,255,255,0.95)';
                ctx.lineWidth = 4;
                ctx.strokeText(pop.text, pos.x, py);
                ctx.fillStyle = pop.color;
                ctx.fillText(pop.text, pos.x, py);
            }
            ctx.globalAlpha = 1;

            ctx.restore();
        }
    }

    root.PastelRenderer = PastelRenderer;
    root.PastelAudio = new PastelAudio();
}(window));
