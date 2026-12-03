/**
 * Pastel Town — Cozy Isometric City Builder Tycoon Engine (UMD: Node + Browser)
 *
 * Features:
 * - Pastel Rainbow themed town starting at 8x8, expandable to 10x10 and 12x12
 * - 12 buildings across Roads, Homes, Shops, Civic (Parks, Police, Fire), and Landmarks
 * - Adjacency Synergy Combos (+25% to +50% bonuses) + Town-wide Landmark multipliers
 * - Living Agents: Walking NPCs, Police Officers, Pastel Cars, Patrolling Cop Cruisers,
 *   Fire Trucks, and Speeder mini-events (intercepted by Cops or tapped by Mayor for bonus!)
 * - Quest ladder + Offline AFK earnings vault + clean JSON save/load
 */
(function (root, factory) {
    if (typeof module === 'object' && module.exports) {
        module.exports = factory();
    } else {
        root.PastelSim = factory();
    }
}(typeof self !== 'undefined' ? self : this, function () {
    'use strict';

    const PALETTE = {
        cream: '#fffdf9',
        rose: '#f9a8d4',
        roseDeep: '#ec4899',
        peach: '#fdba74',
        peachDeep: '#fb923c',
        lemon: '#fde68a',
        lemonDeep: '#f59e0b',
        mint: '#86efac',
        mintDeep: '#10b981',
        sky: '#93c5fd',
        skyDeep: '#3b82f6',
        lavender: '#c4b5fd',
        lavenderDeep: '#8b5cf6',
        periwinkle: '#6366f1',
        grassLight: '#c8f2da',
        grassAlt: '#bcecd1',
        road: '#868da8',
        roadLine: '#fff8e7',
        sidewalk: '#eee7dc'
    };

    const CATEGORIES = [
        { id: 'infra', label: 'Roads', icon: '🛣️' },
        { id: 'home', label: 'Homes', icon: '🏠' },
        { id: 'shop', label: 'Shops', icon: '🧁' },
        { id: 'civic', label: 'Parks & Cops', icon: '🚓' },
        { id: 'landmark', label: 'Landmarks', icon: '🎡' }
    ];

    const BUILDINGS = {
        road: {
            id: 'road', name: 'Main Road', category: 'infra',
            cost: 10, income: 0, pop: 0, happiness: 0, safety: 0,
            maxLevel: 1,
            desc: 'Connects your town! Cars, Cops & walking NPCs travel along roads.'
        },
        cottage: {
            id: 'cottage', name: 'Pastel Cottage', category: 'home',
            cost: 40, income: 3, pop: 6, happiness: 2, safety: 0,
            maxLevel: 5,
            comboText: '+25% per adjacent Park or Fountain',
            desc: 'Cozy sherbet cottage. Adds 6 citizens & base taxes.'
        },
        townhouse: {
            id: 'townhouse', name: 'Sherbet Townhouse', category: 'home',
            cost: 140, income: 10, pop: 18, happiness: 3, safety: 0,
            maxLevel: 5,
            comboText: '+25% per adjacent Park, Café, or Police',
            desc: 'Mint & sky rowhouse. Great next to parks & shops.'
        },
        apartments: {
            id: 'apartments', name: 'Cloud Towers', category: 'home',
            cost: 460, income: 28, pop: 48, happiness: 4, safety: 0,
            maxLevel: 5,
            comboText: '+30% per adjacent Park, Fountain, or Police',
            desc: 'Lavender mid-rise bringing lots of pastel residents!'
        },
        bakery: {
            id: 'bakery', name: 'Macaron Bakery', category: 'shop',
            cost: 85, income: 9, pop: 0, happiness: 4, safety: 0,
            maxLevel: 5,
            comboText: '+40% per adjacent Home!',
            desc: 'Sweet pastel bakery. Place next to Homes for big combos.'
        },
        cafe: {
            id: 'cafe', name: 'Pastel Café', category: 'shop',
            cost: 190, income: 18, pop: 0, happiness: 5, safety: 0,
            maxLevel: 5,
            comboText: '+35% per adjacent Home or Park!',
            desc: 'Patio umbrellas & iced lattes. Loves Homes & Parks.'
        },
        arcade: {
            id: 'arcade', name: 'Rainbow Arcade', category: 'shop',
            cost: 520, income: 46, pop: 0, happiness: 8, safety: 0,
            maxLevel: 5,
            comboText: '+40% per adjacent Home or Shop!',
            desc: 'Dreamy pastel arcade packed with happy citizens.'
        },
        park: {
            id: 'park', name: 'Blossom Park', category: 'civic',
            cost: 60, income: 2, pop: 0, happiness: 14, safety: 0,
            maxLevel: 3,
            comboText: 'Boosts all adjacent Homes & Cafés!',
            desc: 'Cherry blossoms, benches & pond. Boosts nearby income!'
        },
        police: {
            id: 'police', name: 'Police Station', category: 'civic',
            cost: 240, income: 6, pop: 0, happiness: 8, safety: 35,
            maxLevel: 3,
            comboText: 'Spawns Cop Cars & Officers! +30% to adjacent tiles',
            desc: 'Keeps town safe, patrols roads & catches Speeders for +$50!'
        },
        firehouse: {
            id: 'firehouse', name: 'Fire & Rescue', category: 'civic',
            cost: 320, income: 8, pop: 0, happiness: 10, safety: 30,
            maxLevel: 3,
            comboText: 'Spawns Rescue Trucks! +25% to adjacent Homes',
            desc: 'Pastel coral firehouse keeping every block cozy & safe.'
        },
        fountain: {
            id: 'fountain', name: 'Rainbow Fountain', category: 'landmark',
            cost: 620, income: 24, pop: 0, happiness: 22, safety: 0,
            maxLevel: 3,
            comboText: '+50% income to ALL 4 adjacent buildings!',
            desc: 'Sparkling pastel rainbow centerpiece plaza.'
        },
        ferris: {
            id: 'ferris', name: 'Pastel Ferris Wheel', category: 'landmark',
            cost: 1600, income: 65, pop: 0, happiness: 30, safety: 0,
            maxLevel: 3,
            comboText: '+15% Town-Wide Income Multiplier!',
            desc: 'Animated spinning pastel Ferris wheel! Boosts entire town.'
        }
    };

    const QUESTS = [
        { id: 'q1', title: 'Build a Macaron Bakery', check: s => s.countType('bakery') >= 1, reward: 90 },
        { id: 'q2', title: 'Expand Main Roads to 14+ tiles', check: s => s.countType('road') >= 14, reward: 110 },
        { id: 'q3', title: 'Build a Police Station (spawns Cop Cars!)', check: s => s.countType('police') >= 1, reward: 220 },
        { id: 'q4', title: 'Reach 30 Citizens', check: s => s.stats.population >= 30, reward: 260 },
        { id: 'q5', title: 'Upgrade any building to Level 2', check: s => s.maxBuildingLevel() >= 2, reward: 300 },
        { id: 'q6', title: 'Build a Sherbet Townhouse', check: s => s.countType('townhouse') >= 1, reward: 320 },
        { id: 'q7', title: 'Reach $75/sec Town Income', check: s => s.stats.incomePerSec >= 75, reward: 450 },
        { id: 'q8', title: 'Build a Rainbow Fountain', check: s => s.countType('fountain') >= 1, reward: 650 },
        { id: 'q9', title: 'Expand Town to 10×10', check: s => s.gridSize >= 10, reward: 800 },
        { id: 'q10', title: 'Reach 150 Citizens', check: s => s.stats.population >= 150, reward: 1100 },
        { id: 'q11', title: 'Build the Pastel Ferris Wheel', check: s => s.countType('ferris') >= 1, reward: 2200 },
        { id: 'q12', title: 'Expand Town to 12×12 Metropolis', check: s => s.gridSize >= 12, reward: 4000 }
    ];

    const EXPANSIONS = [
        { size: 10, cost: 750, label: 'Expand to 10×10' },
        { size: 12, cost: 2500, label: 'Expand to 12×12' }
    ];

    const CAR_COLORS = ['#f9a8d4', '#fdba74', '#fde68a', '#86efac', '#93c5fd', '#c4b5fd'];
    const NPC_SHIRTS = ['#ec4899', '#fb923c', '#eab308', '#10b981', '#3b82f6', '#8b5cf6', '#f472b6', '#06b6d4'];
    const NPC_HAIR = ['#4a3728', '#8d5b4c', '#d9a441', '#2c2538', '#c96f53'];

    const DIRS = [
        { dx: 1, dy: 0 },
        { dx: -1, dy: 0 },
        { dx: 0, dy: 1 },
        { dx: 0, dy: -1 }
    ];

    function upgradeCost(type, currentLevel) {
        const def = BUILDINGS[type];
        if (!def) return 999999;
        return Math.round(def.cost * Math.pow(1.65, currentLevel));
    }

    class PastelTownSim {
        constructor(savedData) {
            this.gridSize = 8;
            this.grid = [];
            this.coins = 180;
            this.totalEarned = 180;
            this.questIndex = 0;
            this.speedersCaught = 0;
            this.time = 0;
            this.lastSavedAt = Date.now();

            // Living entities (rebuilt dynamically from town layout)
            this.cars = [];
            this.npcs = [];
            this.popups = [];     // { x, y, text, color, life, maxLife }
            this.sparkles = [];   // { gx, gy, vx, vy, color, life }
            this.coinBubbles = []; // clickable bonus coin bubbles over busy shops
            this.speederTimer = 14;
            this.bubbleTimer = 6;
            this.incomeAccum = 0;

            this.stats = {
                population: 0,
                incomePerSec: 0,
                happiness: 80,
                safety: 50,
                townMultiplier: 1
            };

            if (savedData && this.loadState(savedData)) {
                this.recalculateEconomy();
                this.syncAgents();
            } else {
                this.initStarterTown();
            }
        }

        initEmptyGrid(size) {
            const g = [];
            for (let y = 0; y < size; y++) {
                const row = [];
                for (let x = 0; x < size; x++) row.push(null);
                g.push(row);
            }
            return g;
        }

        initStarterTown() {
            this.gridSize = 8;
            this.grid = this.initEmptyGrid(8);
            this.coins = 200;
            this.totalEarned = 200;
            this.questIndex = 0;
            this.speedersCaught = 0;

            // Cozy starter Main Street road loop so cars & walking NPCs are alive on second 1!
            const starterRoads = [
                [2, 3], [3, 3], [4, 3], [5, 3],
                [2, 4], [5, 4],
                [2, 5], [3, 5], [4, 5], [5, 5]
            ];
            for (const [x, y] of starterRoads) {
                this.grid[y][x] = { type: 'road', level: 1, popAnim: 0 };
            }
            // Starter buildings around Main Street
            this.grid[2][3] = { type: 'cottage', level: 1, popAnim: 0 };
            this.grid[2][4] = { type: 'park', level: 1, popAnim: 0 };
            this.grid[4][3] = { type: 'cafe', level: 1, popAnim: 0 };
            this.grid[4][4] = { type: 'cottage', level: 1, popAnim: 0 };

            this.recalculateEconomy();
            this.syncAgents();
        }

        inBounds(x, y) {
            return x >= 0 && y >= 0 && x < this.gridSize && y < this.gridSize;
        }

        getTile(x, y) {
            return this.inBounds(x, y) ? this.grid[y][x] : null;
        }

        countType(type) {
            let n = 0;
            for (let y = 0; y < this.gridSize; y++) {
                for (let x = 0; x < this.gridSize; x++) {
                    if (this.grid[y][x] && this.grid[y][x].type === type) n++;
                }
            }
            return n;
        }

        maxBuildingLevel() {
            let m = 1;
            for (let y = 0; y < this.gridSize; y++) {
                for (let x = 0; x < this.gridSize; x++) {
                    if (this.grid[y][x] && this.grid[y][x].level > m) m = this.grid[y][x].level;
                }
            }
            return m;
        }

        getNeighbors(x, y) {
            const list = [];
            for (const d of DIRS) {
                const nx = x + d.dx, ny = y + d.dy;
                if (this.inBounds(nx, ny) && this.grid[ny][nx]) {
                    list.push({ x: nx, y: ny, tile: this.grid[ny][nx] });
                }
            }
            return list;
        }

        hasAdjacentRoad(x, y) {
            return this.getNeighbors(x, y).some(n => n.tile.type === 'road');
        }

        /**
         * Compute exact adjacency synergy bonus multiplier & readable combo reasons for a tile.
         */
        computeTileBonus(x, y, tile) {
            const def = BUILDINGS[tile.type];
            if (!def || tile.type === 'road') return { mult: 1, reasons: [] };

            const neighbors = this.getNeighbors(x, y);
            let bonus = 0;
            const reasons = [];

            const add = (pct, label) => {
                bonus += pct;
                reasons.push(`+${Math.round(pct * 100)}% ${label}`);
            };

            for (const n of neighbors) {
                const nt = n.tile.type;
                const ndef = BUILDINGS[nt];
                if (!ndef) continue;

                // Universal Fountain & Police aura
                if (nt === 'fountain') add(0.50, 'Rainbow Fountain');
                if (nt === 'police' && tile.type !== 'police') add(0.30, 'Police Patrol');

                if (def.category === 'home') {
                    if (nt === 'park') add(0.25, 'Park View');
                    if (nt === 'firehouse') add(0.25, 'Fire Safe');
                    if (tile.type === 'townhouse' && nt === 'cafe') add(0.25, 'Café Corner');
                }
                if (tile.type === 'bakery' && ndef.category === 'home') add(0.40, 'Hungry Neighbors');
                if (tile.type === 'cafe' && (ndef.category === 'home' || nt === 'park')) add(0.35, 'Patio Crowd');
                if (tile.type === 'arcade' && (ndef.category === 'home' || ndef.category === 'shop')) add(0.40, 'Arcade Buzz');
            }

            // Road access bonus (+15% for shops & homes connected to a road)
            if ((def.category === 'shop' || def.category === 'home') && this.hasAdjacentRoad(x, y)) {
                add(0.15, 'Road Access');
            }

            return { mult: 1 + bonus, reasons };
        }

        getTileIncome(x, y) {
            const tile = this.getTile(x, y);
            if (!tile) return 0;
            const def = BUILDINGS[tile.type];
            if (!def || def.income <= 0) return 0;
            const levelScale = 1 + (tile.level - 1) * 0.75;
            const { mult } = this.computeTileBonus(x, y, tile);
            return def.income * levelScale * mult * this.stats.townMultiplier;
        }

        recalculateEconomy() {
            let pop = 0;
            let rawHappy = 68;
            let rawSafety = 50;
            let ferrisCount = 0;

            for (let y = 0; y < this.gridSize; y++) {
                for (let x = 0; x < this.gridSize; x++) {
                    const t = this.grid[y][x];
                    if (!t) continue;
                    const def = BUILDINGS[t.type];
                    if (!def) continue;
                    const lvlPop = def.pop > 0 ? Math.round(def.pop * (1 + (t.level - 1) * 0.6)) : 0;
                    pop += lvlPop;
                    rawHappy += def.happiness * (1 + (t.level - 1) * 0.25);
                    rawSafety += def.safety * (1 + (t.level - 1) * 0.3);
                    if (t.type === 'ferris') ferrisCount += t.level;
                }
            }

            const happiness = Math.max(40, Math.min(100, Math.round(rawHappy)));
            const safety = Math.max(40, Math.min(100, Math.round(rawSafety)));
            const happyMult = 0.85 + (happiness / 100) * 0.35; // up to 1.20x
            const ferrisMult = 1 + ferrisCount * 0.15;
            this.stats.townMultiplier = happyMult * ferrisMult;

            let totalIncome = 0;
            for (let y = 0; y < this.gridSize; y++) {
                for (let x = 0; x < this.gridSize; x++) {
                    if (this.grid[y][x]) totalIncome += this.getTileIncome(x, y);
                }
            }

            this.stats.population = pop;
            this.stats.happiness = happiness;
            this.stats.safety = safety;
            this.stats.incomePerSec = totalIncome;
        }

        placeBuilding(x, y, type) {
            if (!this.inBounds(x, y)) return { ok: false, error: 'Out of bounds.' };
            const def = BUILDINGS[type];
            if (!def) return { ok: false, error: 'Unknown building.' };
            if (this.grid[y][x]) return { ok: false, error: 'Tile already occupied.' };
            if (this.coins < def.cost) return { ok: false, error: `Need $${def.cost} coins.` };

            this.coins -= def.cost;
            this.grid[y][x] = { type, level: 1, popAnim: 1.0 };
            this.recalculateEconomy();
            this.syncAgents();

            const combo = this.computeTileBonus(x, y, this.grid[y][x]);
            const topReason = combo.reasons[0] || (type === 'police' ? 'Cop Cars Deployed!' : `${def.name} Built!`);
            this.spawnPopup(x, y, topReason, '#ec4899');
            this.spawnSparkles(x, y, 10);

            const questReward = this.checkQuestProgress();
            return { ok: true, combo, questReward };
        }

        upgradeBuilding(x, y) {
            const t = this.getTile(x, y);
            if (!t) return { ok: false, error: 'Empty tile.' };
            const def = BUILDINGS[t.type];
            if (t.level >= def.maxLevel) return { ok: false, error: 'Already Max Level!' };
            const cost = upgradeCost(t.type, t.level);
            if (this.coins < cost) return { ok: false, error: `Need $${cost} coins to upgrade.` };

            this.coins -= cost;
            t.level++;
            t.popAnim = 1.0;
            this.recalculateEconomy();
            this.syncAgents();
            this.spawnPopup(x, y, `Level ${t.level}! ✨`, '#8b5cf6');
            this.spawnSparkles(x, y, 12);

            const questReward = this.checkQuestProgress();
            return { ok: true, level: t.level, questReward };
        }

        bulldozeTile(x, y) {
            const t = this.getTile(x, y);
            if (!t) return { ok: false, error: 'Nothing to clear.' };
            const def = BUILDINGS[t.type];
            const refund = Math.round((def ? def.cost : 10) * 0.5);
            this.grid[y][x] = null;
            this.coins += refund;
            this.recalculateEconomy();
            this.syncAgents();
            this.spawnPopup(x, y, `+$${refund} refund`, '#64748b');
            return { ok: true, refund };
        }

        getNextExpansion() {
            return EXPANSIONS.find(e => e.size > this.gridSize) || null;
        }

        expandTown() {
            const next = this.getNextExpansion();
            if (!next) return { ok: false, error: 'Town is already maximum size!' };
            if (this.coins < next.cost) return { ok: false, error: `Need $${next.cost} coins to expand.` };

            this.coins -= next.cost;
            const oldSize = this.gridSize;
            const newSize = next.size;
            const offset = Math.floor((newSize - oldSize) / 2);
            const nextGrid = this.initEmptyGrid(newSize);

            for (let y = 0; y < oldSize; y++) {
                for (let x = 0; x < oldSize; x++) {
                    nextGrid[y + offset][x + offset] = this.grid[y][x];
                }
            }
            this.gridSize = newSize;
            this.grid = nextGrid;

            // Shift live agent coordinates seamlessly!
            for (const c of this.cars) { c.x += offset; c.y += offset; c.tx += offset; c.ty += offset; c.prevX += offset; c.prevY += offset; }
            for (const n of this.npcs) { n.x += offset; n.y += offset; n.tx += offset; n.ty += offset; }
            for (const b of this.coinBubbles) { b.x += offset; b.y += offset; }

            this.recalculateEconomy();
            this.syncAgents();
            this.spawnPopup(Math.floor(newSize / 2), Math.floor(newSize / 2), `Town Expanded to ${newSize}×${newSize}!`, '#10b981');
            const questReward = this.checkQuestProgress();
            return { ok: true, newSize, questReward };
        }

        getActiveQuest() {
            return QUESTS[this.questIndex] || null;
        }

        checkQuestProgress() {
            let totalReward = 0;
            const completed = [];
            while (this.questIndex < QUESTS.length) {
                const q = QUESTS[this.questIndex];
                if (q.check(this)) {
                    this.coins += q.reward;
                    this.totalEarned += q.reward;
                    totalReward += q.reward;
                    completed.push(q);
                    this.questIndex++;
                } else {
                    break;
                }
            }
            return completed.length > 0 ? { completed, totalReward } : null;
        }

        // ─── LIVING AGENTS: CARS, COP CRUISERS, FIRE TRUCKS, WALKING NPCS ───
        getAllRoadTiles() {
            const roads = [];
            for (let y = 0; y < this.gridSize; y++) {
                for (let x = 0; x < this.gridSize; x++) {
                    if (this.grid[y][x] && this.grid[y][x].type === 'road') {
                        roads.push({ x, y });
                    }
                }
            }
            return roads;
        }

        getWalkableTiles() {
            const spots = [];
            for (let y = 0; y < this.gridSize; y++) {
                for (let x = 0; x < this.gridSize; x++) {
                    const t = this.grid[y][x];
                    if (t && (t.type === 'road' || t.type === 'park' || t.type === 'fountain')) {
                        spots.push({ x, y });
                    }
                }
            }
            return spots;
        }

        syncAgents() {
            const roads = this.getAllRoadTiles();
            const walkables = this.getWalkableTiles();
            const policeStations = this.countType('police');
            const fireStations = this.countType('firehouse');

            // Target counts scale charmingly with town size & civic buildings
            const targetCivCars = roads.length > 0 ? Math.min(10, Math.max(2, Math.floor(roads.length / 2.2))) : 0;
            const targetCops = roads.length > 0 ? Math.min(4, policeStations * 2) : 0;
            const targetFire = roads.length > 0 ? Math.min(2, fireStations) : 0;

            const makeVehicle = (kind) => {
                const start = roads[Math.floor(Math.random() * roads.length)];
                return {
                    id: 'v_' + Math.random().toString(36).slice(2, 8),
                    kind, // 'car' | 'cop' | 'fire' | 'speeder'
                    x: start.x, y: start.y,
                    tx: start.x, ty: start.y,
                    prevX: start.x, prevY: start.y,
                    dx: 1, dy: 0,
                    speed: kind === 'speeder' ? 2.8 : (kind === 'cop' ? 1.55 : 1.1 + Math.random() * 0.45),
                    color: kind === 'cop' ? '#60a5fa' : (kind === 'fire' ? '#fb7185' : (kind === 'speeder' ? '#f43f5e' : CAR_COLORS[Math.floor(Math.random() * CAR_COLORS.length)])),
                    sirenPhase: Math.random() * 6.28
                };
            };

            // Prune vehicles if roads disappeared
            if (roads.length === 0) {
                this.cars = [];
            } else {
                const keepByKind = (kind, target) => {
                    const cur = this.cars.filter(c => c.kind === kind);
                    while (cur.length < target) {
                        const v = makeVehicle(kind);
                        this.cars.push(v);
                        cur.push(v);
                    }
                    if (cur.length > target) {
                        let excess = cur.length - target;
                        this.cars = this.cars.filter(c => {
                            if (c.kind === kind && excess > 0) { excess--; return false; }
                            return true;
                        });
                    }
                };
                keepByKind('car', targetCivCars);
                keepByKind('cop', targetCops);
                keepByKind('fire', targetFire);
            }

            // Walking NPCs (citizens + patrolling Police Officers on foot!)
            const targetCitizens = walkables.length > 0
                ? Math.min(24, Math.max(5, Math.floor(this.stats.population / 5) + 4))
                : 0;
            const targetOfficers = walkables.length > 0 ? Math.min(6, policeStations * 2) : 0;

            const makeNpc = (role) => {
                const start = walkables[Math.floor(Math.random() * walkables.length)];
                const side = (Math.random() < 0.5 ? -1 : 1) * (0.28 + Math.random() * 0.14);
                return {
                    id: 'n_' + Math.random().toString(36).slice(2, 8),
                    role, // 'citizen' | 'officer'
                    x: start.x, y: start.y,
                    tx: start.x, ty: start.y,
                    sideOffset: side,
                    speed: role === 'officer' ? 0.68 : (0.45 + Math.random() * 0.3),
                    pauseTimer: Math.random() * 1.2,
                    walkPhase: Math.random() * 6.28,
                    shirt: role === 'officer' ? '#3b82f6' : NPC_SHIRTS[Math.floor(Math.random() * NPC_SHIRTS.length)],
                    hair: NPC_HAIR[Math.floor(Math.random() * NPC_HAIR.length)],
                    emote: null,
                    emoteTimer: 0
                };
            };

            if (walkables.length === 0) {
                this.npcs = [];
            } else {
                const adjustNpc = (role, target) => {
                    const cur = this.npcs.filter(n => n.role === role);
                    while (cur.length < target) {
                        const npc = makeNpc(role);
                        this.npcs.push(npc);
                        cur.push(npc);
                    }
                    if (cur.length > target) {
                        let excess = cur.length - target;
                        this.npcs = this.npcs.filter(n => {
                            if (n.role === role && excess > 0) { excess--; return false; }
                            return true;
                        });
                    }
                };
                adjustNpc('citizen', targetCitizens);
                adjustNpc('officer', targetOfficers);
            }
        }

        pickNextRoadStep(v) {
            const cx = Math.round(v.x);
            const cy = Math.round(v.y);
            const nexts = [];
            for (const d of DIRS) {
                const nx = cx + d.dx, ny = cy + d.dy;
                if (this.inBounds(nx, ny) && this.grid[ny][nx] && this.grid[ny][nx].type === 'road') {
                    nexts.push({ x: nx, y: ny, dx: d.dx, dy: d.dy });
                }
            }
            if (nexts.length === 0) return null;
            // Prefer not immediately U-turning unless dead-end
            const forward = nexts.filter(n => !(n.x === v.prevX && n.y === v.prevY));
            const pool = forward.length > 0 ? forward : nexts;
            return pool[Math.floor(Math.random() * pool.length)];
        }

        pickNextWalkStep(npc) {
            const cx = Math.round(npc.x);
            const cy = Math.round(npc.y);
            const nexts = [];
            for (const d of DIRS) {
                const nx = cx + d.dx, ny = cy + d.dy;
                if (this.inBounds(nx, ny) && this.grid[ny][nx]) {
                    const tp = this.grid[ny][nx].type;
                    if (tp === 'road' || tp === 'park' || tp === 'fountain') {
                        nexts.push({ x: nx, y: ny });
                    }
                }
            }
            if (nexts.length === 0) return null;
            return nexts[Math.floor(Math.random() * nexts.length)];
        }

        spawnPopup(x, y, text, color) {
            this.popups.push({ x, y, text, color: color || '#10b981', life: 1.5, maxLife: 1.5 });
            if (this.popups.length > 24) this.popups.shift();
        }

        spawnSparkles(gx, gy, count) {
            const cols = ['#f9a8d4', '#fdba74', '#fde68a', '#86efac', '#93c5fd', '#c4b5fd'];
            for (let i = 0; i < count; i++) {
                const ang = (Math.PI * 2 * i) / count + Math.random() * 0.4;
                const spd = 0.6 + Math.random() * 1.1;
                this.sparkles.push({
                    gx, gy,
                    ox: 0, oy: 0,
                    vx: Math.cos(ang) * spd,
                    vy: Math.sin(ang) * spd - 0.8,
                    color: cols[i % cols.length],
                    life: 0.75 + Math.random() * 0.3
                });
            }
        }

        tapCoinBubble(bubbleId) {
            const idx = this.coinBubbles.findIndex(b => b.id === bubbleId);
            if (idx === -1) return null;
            const b = this.coinBubbles.splice(idx, 1)[0];
            this.coins += b.amount;
            this.totalEarned += b.amount;
            this.spawnPopup(b.x, b.y, `+$${b.amount}!`, '#f59e0b');
            this.spawnSparkles(b.x, b.y, 7);
            const questReward = this.checkQuestProgress();
            return { amount: b.amount, questReward };
        }

        catchSpeeder(carId) {
            const idx = this.cars.findIndex(c => c.id === carId && c.kind === 'speeder');
            if (idx === -1) return null;
            const sp = this.cars.splice(idx, 1)[0];
            const bonus = Math.max(50, Math.round(this.stats.incomePerSec * 3));
            this.coins += bonus;
            this.totalEarned += bonus;
            this.speedersCaught++;
            this.spawnPopup(sp.x, sp.y, `🚓 Ticket +$${bonus}!`, '#3b82f6');
            this.spawnSparkles(sp.x, sp.y, 10);
            const questReward = this.checkQuestProgress();
            return { bonus, questReward };
        }

        /**
         * Advance town simulation by dt seconds (called at 60fps in requestAnimationFrame).
         */
        tick(dt) {
            const clamped = Math.min(dt, 0.1);
            this.time += clamped;

            // 1. Passive tax & shop income
            const earned = this.stats.incomePerSec * clamped;
            if (earned > 0) {
                this.coins += earned;
                this.totalEarned += earned;
            }

            // 2. Building bounce-in animations
            for (let y = 0; y < this.gridSize; y++) {
                for (let x = 0; x < this.gridSize; x++) {
                    const t = this.grid[y][x];
                    if (t && t.popAnim > 0) {
                        t.popAnim = Math.max(0, t.popAnim - clamped * 3.8);
                    }
                }
            }

            // 3. Move Cars, Cops, Fire Trucks & Speeders smoothly along road graph
            const cops = this.cars.filter(c => c.kind === 'cop');
            for (let i = this.cars.length - 1; i >= 0; i--) {
                const v = this.cars[i];
                v.sirenPhase += clamped * 10;
                const dx = v.tx - v.x;
                const dy = v.ty - v.y;
                const dist = Math.hypot(dx, dy);
                const step = v.speed * clamped;

                if (dist <= step || dist < 0.01) {
                    v.x = v.tx;
                    v.y = v.ty;
                    const next = this.pickNextRoadStep(v);
                    if (next) {
                        v.prevX = Math.round(v.x);
                        v.prevY = Math.round(v.y);
                        v.tx = next.x;
                        v.ty = next.y;
                        v.dx = next.dx;
                        v.dy = next.dy;
                    }
                } else {
                    v.x += (dx / dist) * step;
                    v.y += (dy / dist) * step;
                }

                // Cop auto-intercepts Speeder when nearby!
                if (v.kind === 'speeder') {
                    v.life = (v.life || 18) - clamped;
                    const caughtByCop = cops.some(cp => Math.hypot(cp.x - v.x, cp.y - v.y) < 0.85);
                    if (caughtByCop) {
                        this.catchSpeeder(v.id);
                    } else if (v.life <= 0) {
                        this.cars.splice(i, 1);
                    }
                }
            }

            // 4. Spawn occasional fun Speeder mini-event when roads >= 5
            this.speederTimer -= clamped;
            if (this.speederTimer <= 0) {
                this.speederTimer = 18 + Math.random() * 14;
                const roads = this.getAllRoadTiles();
                const hasSpeeder = this.cars.some(c => c.kind === 'speeder');
                if (roads.length >= 5 && !hasSpeeder) {
                    const start = roads[Math.floor(Math.random() * roads.length)];
                    this.cars.push({
                        id: 'sp_' + Math.random().toString(36).slice(2, 7),
                        kind: 'speeder',
                        x: start.x, y: start.y,
                        tx: start.x, ty: start.y,
                        prevX: start.x, prevY: start.y,
                        dx: 1, dy: 0,
                        speed: 2.6,
                        color: '#f43f5e',
                        sirenPhase: 0,
                        life: 16
                    });
                }
            }

            // 5. Move Walking NPCs & Foot-Patrol Officers
            for (const npc of this.npcs) {
                if (npc.emoteTimer > 0) npc.emoteTimer -= clamped;
                if (npc.pauseTimer > 0) {
                    npc.pauseTimer -= clamped;
                    continue;
                }
                const dx = npc.tx - npc.x;
                const dy = npc.ty - npc.y;
                const dist = Math.hypot(dx, dy);
                const step = npc.speed * clamped;
                npc.walkPhase += clamped * 11;

                if (dist <= step || dist < 0.01) {
                    npc.x = npc.tx;
                    npc.y = npc.ty;
                    if (Math.random() < 0.25) {
                        npc.pauseTimer = 0.8 + Math.random() * 1.4;
                        if (Math.random() < 0.35) {
                            npc.emote = npc.role === 'officer' ? '🛡️' : (Math.random() < 0.5 ? '♥' : '✨');
                            npc.emoteTimer = 1.6;
                        }
                    }
                    const next = this.pickNextWalkStep(npc);
                    if (next) {
                        npc.tx = next.x;
                        npc.ty = next.y;
                    }
                } else {
                    npc.x += (dx / dist) * step;
                    npc.y += (dy / dist) * step;
                }
            }

            // 6. Spawn tappable bonus coin bubbles above busy shops/landmarks
            this.bubbleTimer -= clamped;
            if (this.bubbleTimer <= 0 && this.coinBubbles.length < 3) {
                this.bubbleTimer = 7 + Math.random() * 5;
                const earners = [];
                for (let y = 0; y < this.gridSize; y++) {
                    for (let x = 0; x < this.gridSize; x++) {
                        const t = this.grid[y][x];
                        if (t && (BUILDINGS[t.type].category === 'shop' || BUILDINGS[t.type].category === 'landmark')) {
                            if (!this.coinBubbles.some(b => b.x === x && b.y === y)) {
                                earners.push({ x, y });
                            }
                        }
                    }
                }
                if (earners.length > 0) {
                    const pick = earners[Math.floor(Math.random() * earners.length)];
                    const amt = Math.max(15, Math.round(this.getTileIncome(pick.x, pick.y) * 2.5));
                    this.coinBubbles.push({
                        id: 'cb_' + Math.random().toString(36).slice(2, 8),
                        x: pick.x, y: pick.y,
                        amount: amt,
                        bobPhase: Math.random() * 6.28
                    });
                }
            }
            for (const b of this.coinBubbles) b.bobPhase += clamped * 3.5;

            // 7. Update floating popups & sparkles
            for (let i = this.popups.length - 1; i >= 0; i--) {
                this.popups[i].life -= clamped;
                if (this.popups[i].life <= 0) this.popups.splice(i, 1);
            }
            for (let i = this.sparkles.length - 1; i >= 0; i--) {
                const sp = this.sparkles[i];
                sp.ox += sp.vx * clamped;
                sp.oy += sp.vy * clamped;
                sp.vy += 2.2 * clamped;
                sp.life -= clamped;
                if (sp.life <= 0) this.sparkles.splice(i, 1);
            }
        }

        // ─── SAVE / LOAD & OFFLINE AFK EARNINGS ─────────────────────────────
        serialize() {
            const cells = [];
            for (let y = 0; y < this.gridSize; y++) {
                for (let x = 0; x < this.gridSize; x++) {
                    const t = this.grid[y][x];
                    if (t) cells.push([x, y, t.type, t.level]);
                }
            }
            return {
                v: 1,
                gridSize: this.gridSize,
                coins: Math.floor(this.coins),
                totalEarned: Math.floor(this.totalEarned),
                questIndex: this.questIndex,
                speedersCaught: this.speedersCaught,
                savedAt: Date.now(),
                cells
            };
        }

        loadState(data) {
            if (!data || !Array.isArray(data.cells) || !data.gridSize) return false;
            const size = [8, 10, 12].includes(Number(data.gridSize)) ? Number(data.gridSize) : 8;
            this.gridSize = size;
            this.grid = this.initEmptyGrid(size);
            for (const entry of data.cells) {
                const [x, y, type, level] = entry;
                if (this.inBounds(x, y) && BUILDINGS[type]) {
                    this.grid[y][x] = { type, level: Math.max(1, Number(level) || 1), popAnim: 0 };
                }
            }
            this.coins = Math.max(0, Number(data.coins) || 0);
            this.totalEarned = Math.max(this.coins, Number(data.totalEarned) || this.coins);
            this.questIndex = Math.max(0, Math.min(QUESTS.length, Number(data.questIndex) || 0));
            this.speedersCaught = Number(data.speedersCaught) || 0;
            this.lastSavedAt = Number(data.savedAt) || Date.now();
            return true;
        }

        computeOfflineEarnings(nowMs) {
            const elapsedSec = Math.floor(((nowMs || Date.now()) - this.lastSavedAt) / 1000);
            if (elapsedSec < 30 || this.stats.incomePerSec <= 0) return null;
            const cappedSec = Math.min(elapsedSec, 4 * 3600); // Cap AFK vault at 4 hours
            const earned = Math.round(this.stats.incomePerSec * cappedSec * 0.5);
            if (earned < 5) return null;
            return { elapsedSec: cappedSec, earned };
        }
    }

    return {
        PALETTE,
        CATEGORIES,
        BUILDINGS,
        QUESTS,
        EXPANSIONS,
        upgradeCost,
        PastelTownSim
    };
}));
