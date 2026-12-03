/**
 * Pastel Town — Client Controller (Touch/Mouse Pan & Zoom, Building, Quests, Auto-Save)
 */
(function () {
    'use strict';

    const S = window.PastelSim;
    const Renderer = window.PastelRenderer;
    const Audio = window.PastelAudio;
    const SAVE_KEY = 'pastel_town_save_v1';

    class PastelTownApp {
        constructor() {
            this.canvas = document.getElementById('townCanvas');
            this.renderer = new Renderer(this.canvas);
            this.sim = null;

            this.activeCat = 'inspect';
            this.activeTool = null; // building type string or 'bulldoze' or null
            this.hoverTile = null;
            this.selectedTile = null;
            this.pendingAfk = 0;

            this.drag = null;
            this.lastFrame = performance.now();
            this.lastHudUpdate = 0;

            this.init();
        }

        init() {
            let saved = null;
            try {
                const raw = localStorage.getItem(SAVE_KEY);
                if (raw) saved = JSON.parse(raw);
            } catch (e) {}

            this.sim = new S.PastelTownSim(saved);
            this.renderer.centerCamera(this.sim.gridSize);

            // Check Offline AFK Earnings
            if (saved) {
                const afk = this.sim.computeOfflineEarnings(Date.now());
                if (afk && afk.earned > 0) {
                    this.pendingAfk = afk.earned;
                    const mins = Math.max(1, Math.round(afk.elapsedSec / 60));
                    document.getElementById('afkSubtitle').textContent =
                        `Your town bustled for ${mins} minute${mins === 1 ? '' : 's'} while you were away!`;
                    document.getElementById('afkAmount').textContent = `+$${afk.earned.toLocaleString()}`;
                    document.getElementById('afkModal').classList.remove('hidden');
                }
            }

            this.bindEvents();
            this.updateMuteBtn();
            this.renderPalette();
            this.refreshHUD();

            // Auto-save every 5 seconds & on page hide
            setInterval(() => this.saveGame(), 5000);
            window.addEventListener('beforeunload', () => this.saveGame());
            window.addEventListener('resize', () => {
                this.renderer.resize();
            });

            requestAnimationFrame((t) => this.loop(t));
        }

        saveGame() {
            if (!this.sim) return;
            try {
                localStorage.setItem(SAVE_KEY, JSON.stringify(this.sim.serialize()));
            } catch (e) {}
        }

        showToast(msg) {
            const el = document.getElementById('toast');
            el.textContent = msg;
            el.classList.remove('hidden');
            clearTimeout(this._toastTimer);
            this._toastTimer = setTimeout(() => el.classList.add('hidden'), 2600);
        }

        updateMuteBtn() {
            document.getElementById('btnMute').textContent = Audio.muted ? '🔇' : '🔊';
        }

        bindEvents() {
            // Top bar controls
            document.getElementById('btnCenterCam').onclick = () => this.renderer.centerCamera(this.sim.gridSize);
            document.getElementById('btnZoomIn').onclick = () => {
                this.renderer.zoom = Math.min(1.65, this.renderer.zoom * 1.16);
            };
            document.getElementById('btnZoomOut').onclick = () => {
                this.renderer.zoom = Math.max(0.5, this.renderer.zoom / 1.16);
            };
            document.getElementById('btnMute').onclick = () => {
                Audio.toggleMute();
                this.updateMuteBtn();
            };
            document.getElementById('btnExpandTown').onclick = () => this.handleExpandTown();
            document.getElementById('btnResetTown').onclick = () => {
                if (confirm('Start a brand-new Pastel Town from scratch?')) {
                    localStorage.removeItem(SAVE_KEY);
                    this.sim.initStarterTown();
                    this.selectedTile = null;
                    this.activeTool = null;
                    this.activeCat = 'inspect';
                    this.renderer.centerCamera(this.sim.gridSize);
                    this.renderPalette();
                    this.refreshHUD();
                    this.hideInspector();
                    this.saveGame();
                    this.showToast('Fresh Pastel Town founded!');
                }
            };

            // AFK collect
            document.getElementById('btnCollectAfk').onclick = () => {
                if (this.pendingAfk > 0) {
                    this.sim.coins += this.pendingAfk;
                    this.sim.totalEarned += this.pendingAfk;
                    this.pendingAfk = 0;
                    Audio.playQuest();
                    this.saveGame();
                    this.refreshHUD();
                }
                document.getElementById('afkModal').classList.add('hidden');
            };

            // Cancel build tool
            document.getElementById('btnCancelTool').onclick = () => this.selectCategory('inspect');

            // Inspector controls
            document.getElementById('btnCloseInspector').onclick = () => this.hideInspector();
            document.getElementById('btnUpgradeBld').onclick = () => {
                if (!this.selectedTile) return;
                const res = this.sim.upgradeBuilding(this.selectedTile.x, this.selectedTile.y);
                if (!res.ok) { this.showToast(res.error); return; }
                Audio.playUpgrade();
                this.handleQuestResult(res.questReward);
                this.openInspector(this.selectedTile.x, this.selectedTile.y);
                this.refreshHUD();
                this.saveGame();
            };
            document.getElementById('btnBulldozeBld').onclick = () => {
                if (!this.selectedTile) return;
                const res = this.sim.bulldozeTile(this.selectedTile.x, this.selectedTile.y);
                if (res.ok) {
                    Audio.playBulldoze();
                    this.hideInspector();
                    this.refreshHUD();
                    this.saveGame();
                }
            };

            // Category tabs
            document.querySelectorAll('#catTabs .cat-tab').forEach(btn => {
                btn.onclick = () => this.selectCategory(btn.dataset.cat);
            });

            // Canvas pointer pan + tap + hover + wheel zoom
            this.canvas.addEventListener('pointerdown', (e) => {
                if (e.button !== undefined && e.button !== 0) return;
                this.canvas.setPointerCapture(e.pointerId);
                const rect = this.canvas.getBoundingClientRect();
                const sx = e.clientX - rect.left;
                const sy = e.clientY - rect.top;
                this.drag = {
                    pointerId: e.pointerId,
                    startX: sx, startY: sy,
                    camStartX: this.renderer.camX,
                    camStartY: this.renderer.camY,
                    moved: false
                };
            });

            this.canvas.addEventListener('pointermove', (e) => {
                const rect = this.canvas.getBoundingClientRect();
                const sx = e.clientX - rect.left;
                const sy = e.clientY - rect.top;

                if (this.drag && this.drag.pointerId === e.pointerId) {
                    const dx = sx - this.drag.startX;
                    const dy = sy - this.drag.startY;
                    if (Math.hypot(dx, dy) > 8) this.drag.moved = true;
                    if (this.drag.moved) {
                        this.renderer.camX = this.drag.camStartX + dx;
                        this.renderer.camY = this.drag.camStartY + dy;
                    }
                    return;
                }

                const g = this.renderer.screenToGrid(sx, sy);
                this.hoverTile = this.sim.inBounds(g.x, g.y) ? { x: g.x, y: g.y } : null;
            });

            const endDrag = (e) => {
                if (!this.drag || this.drag.pointerId !== e.pointerId) return;
                const wasDrag = this.drag.moved;
                this.drag = null;
                try { this.canvas.releasePointerCapture(e.pointerId); } catch (_) {}
                if (!wasDrag) {
                    const rect = this.canvas.getBoundingClientRect();
                    this.handleCanvasTap(e.clientX - rect.left, e.clientY - rect.top);
                }
            };
            this.canvas.addEventListener('pointerup', endDrag);
            this.canvas.addEventListener('pointercancel', endDrag);

            this.canvas.addEventListener('wheel', (e) => {
                e.preventDefault();
                const factor = e.deltaY < 0 ? 1.1 : 0.91;
                this.renderer.zoom = Math.max(0.5, Math.min(1.7, this.renderer.zoom * factor));
            }, { passive: false });
        }

        selectCategory(cat) {
            this.activeCat = cat;
            document.querySelectorAll('#catTabs .cat-tab').forEach(b => {
                b.classList.toggle('active', b.dataset.cat === cat);
            });
            if (cat === 'inspect') {
                this.activeTool = null;
            } else if (cat === 'bulldoze') {
                this.activeTool = 'bulldoze';
                this.hideInspector();
            } else {
                // Auto-select first building in category for snappy 1-tap building
                const list = Object.values(S.BUILDINGS).filter(b => b.category === cat);
                this.activeTool = list[0] ? list[0].id : null;
                this.hideInspector();
            }
            this.renderPalette();
            this.updateToolBanner();
        }

        renderPalette() {
            const pal = document.getElementById('buildPalette');
            if (this.activeCat === 'inspect' || this.activeCat === 'bulldoze') {
                pal.classList.add('hidden');
                pal.innerHTML = '';
                return;
            }
            pal.classList.remove('hidden');
            const items = Object.values(S.BUILDINGS).filter(b => b.category === this.activeCat);
            pal.innerHTML = items.map(b => {
                const isSel = this.activeTool === b.id;
                const cant = this.sim.coins < b.cost;
                const meta = b.id === 'road'
                    ? 'Cars & Cops path'
                    : (b.pop > 0 ? `+${b.pop} pop • $${b.income}/s` : `$${b.income}/s • +${b.happiness}% 💖`);
                return `
                    <button class="bld-card ${isSel ? 'selected' : ''} ${cant ? 'cant-afford' : ''}" data-bld="${b.id}">
                        <div class="bld-card-top">
                            <span class="bld-name">${b.name}</span>
                            <span class="bld-cost">$${b.cost}</span>
                        </div>
                        <div class="bld-meta">${meta}</div>
                        <div class="bld-combo">${b.comboText || b.desc}</div>
                    </button>
                `;
            }).join('');

            pal.querySelectorAll('.bld-card').forEach(btn => {
                btn.onclick = () => {
                    this.activeTool = btn.dataset.bld;
                    this.renderPalette();
                    this.updateToolBanner();
                };
            });
        }

        updateToolBanner() {
            const banner = document.getElementById('toolBanner');
            const text = document.getElementById('toolBannerText');
            if (!this.activeTool) {
                banner.classList.add('hidden');
                return;
            }
            banner.classList.remove('hidden');
            if (this.activeTool === 'bulldoze') {
                text.textContent = '🧹 Tap any road or building to clear (+50% refund)';
            } else {
                const def = S.BUILDINGS[this.activeTool];
                text.textContent = `Tap any grass tile to place ${def.name} ($${def.cost})`;
            }
        }

        handleCanvasTap(sx, sy) {
            // 1. Check tappable Speeder cars first!
            for (const v of this.sim.cars) {
                if (v.kind === 'speeder' && v._sx !== undefined && Math.hypot(sx - v._sx, sy - v._sy) < 30) {
                    const res = this.sim.catchSpeeder(v.id);
                    if (res) {
                        Audio.playSirenChime();
                        this.handleQuestResult(res.questReward);
                        this.refreshHUD();
                        this.saveGame();
                    }
                    return;
                }
            }

            // 2. Check tappable Golden Coin Bubbles!
            for (const b of this.sim.coinBubbles) {
                if (b._sx !== undefined && Math.hypot(sx - b._sx, sy - b._sy) < 26) {
                    const res = this.sim.tapCoinBubble(b.id);
                    if (res) {
                        Audio.playCoin();
                        this.handleQuestResult(res.questReward);
                        this.refreshHUD();
                        this.saveGame();
                    }
                    return;
                }
            }

            // 3. Map tap to isometric grid coordinate
            const g = this.renderer.screenToGrid(sx, sy);
            if (!this.sim.inBounds(g.x, g.y)) {
                this.hideInspector();
                return;
            }

            const existing = this.sim.getTile(g.x, g.y);

            if (this.activeTool === 'bulldoze') {
                if (existing) {
                    const res = this.sim.bulldozeTile(g.x, g.y);
                    if (res.ok) {
                        Audio.playBulldoze();
                        this.refreshHUD();
                        this.saveGame();
                    }
                }
                return;
            }

            if (this.activeTool) {
                if (!existing) {
                    const res = this.sim.placeBuilding(g.x, g.y, this.activeTool);
                    if (!res.ok) {
                        this.showToast(res.error);
                    } else {
                        Audio.playPlace();
                        this.handleQuestResult(res.questReward);
                        this.refreshHUD();
                        this.renderPalette();
                        this.saveGame();
                    }
                } else {
                    // Tapping an existing building opens inspector cleanly!
                    this.openInspector(g.x, g.y);
                }
                return;
            }

            // Inspect mode
            if (existing) {
                this.openInspector(g.x, g.y);
            } else {
                this.hideInspector();
            }
        }

        openInspector(x, y) {
            const tile = this.sim.getTile(x, y);
            if (!tile) { this.hideInspector(); return; }
            this.selectedTile = { x, y };
            const def = S.BUILDINGS[tile.type];
            const inc = this.sim.getTileIncome(x, y);
            const combo = this.sim.computeTileBonus(x, y, tile);

            document.getElementById('inspName').textContent = def.name;
            document.getElementById('inspLevel').textContent = `Lv.${tile.level}/${def.maxLevel}`;

            const stats = [];
            if (inc > 0) stats.push(`🪙 $${inc.toFixed(1)}/s`);
            if (def.pop > 0) stats.push(`🧑‍🤝‍🧑 +${Math.round(def.pop * (1 + (tile.level - 1) * 0.6))} pop`);
            if (def.happiness > 0) stats.push(`💖 +${def.happiness}%`);
            if (def.safety > 0) stats.push(`🚓 +${def.safety}% safety`);
            if (tile.type === 'road') stats.push('🛣️ Connects cars, cops & NPCs');
            document.getElementById('inspStats').textContent = stats.join('  •  ');

            const combosEl = document.getElementById('inspCombos');
            combosEl.innerHTML = combo.reasons.length > 0
                ? combo.reasons.map(r => `<span class="combo-chip">${r}</span>`).join('')
                : `<span style="font-size:0.74rem;color:var(--ink-muted)">${def.comboText || def.desc}</span>`;

            const upBtn = document.getElementById('btnUpgradeBld');
            if (tile.level >= def.maxLevel) {
                upBtn.textContent = 'Max Level ★';
                upBtn.disabled = true;
            } else {
                const cost = S.upgradeCost(tile.type, tile.level);
                upBtn.textContent = `Upgrade → Lv.${tile.level + 1} ($${cost})`;
                upBtn.disabled = this.sim.coins < cost;
            }

            document.getElementById('inspectorCard').classList.remove('hidden');
        }

        hideInspector() {
            this.selectedTile = null;
            document.getElementById('inspectorCard').classList.add('hidden');
        }

        handleExpandTown() {
            const res = this.sim.expandTown();
            if (!res.ok) {
                this.showToast(res.error);
                return;
            }
            Audio.playQuest();
            this.renderer.centerCamera(this.sim.gridSize);
            this.handleQuestResult(res.questReward);
            this.refreshHUD();
            this.saveGame();
            this.showToast(`Town expanded to ${res.newSize}×${res.newSize}!`);
        }

        handleQuestResult(questReward) {
            if (!questReward) return;
            Audio.playQuest();
            const names = questReward.completed.map(q => q.title).join(', ');
            this.showToast(`🎉 Quest Complete: ${names} (+$${questReward.totalReward}!)`);
        }

        refreshHUD() {
            const st = this.sim.stats;
            document.getElementById('hudCoins').textContent = '$' + Math.floor(this.sim.coins).toLocaleString();
            document.getElementById('hudRate').textContent = `+$${st.incomePerSec.toFixed(1)}/s`;
            document.getElementById('hudPop').textContent = st.population.toLocaleString();
            document.getElementById('hudHappy').textContent = st.happiness + '%';
            document.getElementById('hudSafe').textContent = st.safety + '%';

            // Expand button
            const expBtn = document.getElementById('btnExpandTown');
            const nextExp = this.sim.getNextExpansion();
            if (!nextExp) {
                expBtn.classList.add('hidden');
            } else {
                expBtn.classList.remove('hidden');
                expBtn.textContent = `${nextExp.label} ($${nextExp.cost.toLocaleString()})`;
                expBtn.classList.toggle('locked', this.sim.coins < nextExp.cost);
            }

            // Quest bar
            const q = this.sim.getActiveQuest();
            if (q) {
                document.getElementById('questTitle').textContent = q.title;
                document.getElementById('questReward').textContent = `+$${q.reward}`;
            } else {
                document.getElementById('questTitle').textContent = 'All Town Milestones Complete! Keep growing your pastel utopia!';
                document.getElementById('questReward').textContent = '★ MAYOR';
            }

            // Refresh palette affordability softly
            if (this.activeCat !== 'inspect' && this.activeCat !== 'bulldoze') {
                document.querySelectorAll('#buildPalette .bld-card').forEach(el => {
                    const def = S.BUILDINGS[el.dataset.bld];
                    if (def) el.classList.toggle('cant-afford', this.sim.coins < def.cost);
                });
            }

            // Refresh open inspector upgrade button affordability
            if (this.selectedTile) {
                const t = this.sim.getTile(this.selectedTile.x, this.selectedTile.y);
                if (t) {
                    const def = S.BUILDINGS[t.type];
                    const upBtn = document.getElementById('btnUpgradeBld');
                    if (t.level < def.maxLevel) {
                        upBtn.disabled = this.sim.coins < S.upgradeCost(t.type, t.level);
                    }
                }
            }
        }

        loop(now) {
            const dt = (now - this.lastFrame) / 1000;
            this.lastFrame = now;

            this.sim.tick(dt);
            this.renderer.render(this.sim, {
                tool: this.activeTool,
                hover: this.hoverTile,
                selected: this.selectedTile
            });

            if (now - this.lastHudUpdate > 200) {
                this.lastHudUpdate = now;
                const qRes = this.sim.checkQuestProgress();
                if (qRes) this.handleQuestResult(qRes);
                this.refreshHUD();
            }

            requestAnimationFrame((t) => this.loop(t));
        }
    }

    window.addEventListener('DOMContentLoaded', () => {
        window.pastelTownApp = new PastelTownApp();
    });
}());
