/**
 * Debt Spin — Reworked Client Controller
 * - Players start with $500 cash ($0 debt)
 * - Medium-pace tile-by-tile walking animation (280ms per step)
 * - Debt/fees only on landing (Debt tiles or Owned Properties)
 * - Power Card tiles grant Money, Free Property (click any unowned tile!), or a holdable Power Card
 * - Online 2-4P (Socket.IO), Solo vs Bots, and Pass & Play
 */
(function () {
    'use strict';

    const E = window.DebtSpinEngine;
    const WALK_STEP_MS = 280; // Medium-pace tile-by-tile step speed

    const TILE_GRID_POS = [
        [1, 1], [1, 2], [1, 3], [1, 4], [1, 5], [1, 6], // Top: 0..5
        [2, 6], [3, 6], [4, 6], [5, 6],                 // Right: 6..9
        [6, 6], [6, 5], [6, 4], [6, 3], [6, 2], [6, 1], // Bottom: 10..15
        [5, 1], [4, 1], [3, 1], [2, 1]                  // Left: 16..19
    ];

    class SoundFX {
        constructor() {
            this.ctx = null;
            this.muted = localStorage.getItem('debtspin_muted') === '1';
        }
        ensureCtx() {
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
            try { localStorage.setItem('debtspin_muted', this.muted ? '1' : '0'); } catch (_) {}
            return this.muted;
        }
        tone(freq, dur, type, vol, delay) {
            const ctx = this.ensureCtx();
            if (!ctx) return;
            const t = ctx.currentTime + (delay || 0);
            const osc = ctx.createOscillator();
            const g = ctx.createGain();
            osc.type = type || 'triangle';
            osc.frequency.setValueAtTime(freq, t);
            g.gain.setValueAtTime(0.0001, t);
            g.gain.exponentialRampToValueAtTime(vol || 0.08, t + 0.012);
            g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
            osc.connect(g);
            g.connect(ctx.destination);
            osc.start(t);
            osc.stop(t + dur + 0.02);
        }
        dice() {
            this.tone(330, 0.05, 'square', 0.04, 0);
            this.tone(440, 0.05, 'square', 0.04, 0.05);
            this.tone(560, 0.07, 'triangle', 0.05, 0.10);
        }
        step(stepNum) {
            this.tone(360 + (stepNum % 6) * 35, 0.055, 'triangle', 0.05, 0);
        }
        good() {
            this.tone(523, 0.12, 'triangle', 0.09, 0);
            this.tone(659, 0.13, 'triangle', 0.09, 0.07);
            this.tone(784, 0.22, 'sine', 0.10, 0.14);
        }
        warn() {
            this.tone(240, 0.14, 'sawtooth', 0.05, 0);
            this.tone(180, 0.18, 'sawtooth', 0.05, 0.10);
        }
        win() {
            [523, 659, 784, 1046].forEach((n, i) => this.tone(n, 0.25, 'triangle', 0.10, i * 0.09));
        }
    }

    class DebtSpinApp {
        constructor() {
            this.audio = new SoundFX();
            this.mode = null; // 'online' | 'solo' | 'pass'
            this.socket = null;
            this.playerToken = this.loadOrCreateToken();
            this.roomCode = null;
            this.hostToken = null;
            this.lobby = null;

            this.state = null;
            this.turnDeadline = null;
            this.turnTickTimer = null;

            this.localGame = null;
            this.botTimer = null;
            this.soloSeats = 4;
            this.passNames = ['Player 1', 'Player 2'];

            // Smooth tile-by-tile walking state
            this.visualPositions = {}; // playerIndex -> currently displayed tile index
            this.lastAnimatedMoveSeq = 0;
            this.isWalking = false;
            this.walkingPlayerIndex = null;
            this.walkTimer = null;

            this.winModalShown = false;
            this.toastTimer = null;

            this.init();
        }

        loadOrCreateToken() {
            try {
                let tok = localStorage.getItem('debtspin_token');
                if (tok && tok.length >= 10) return tok;
                const bytes = new Uint8Array(12);
                if (window.crypto && window.crypto.getRandomValues) window.crypto.getRandomValues(bytes);
                else for (let i = 0; i < bytes.length; i++) bytes[i] = Math.floor(Math.random() * 256);
                tok = 'ds_' + Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
                localStorage.setItem('debtspin_token', tok);
                return tok;
            } catch (_) {
                return 'ds_' + Math.random().toString(36).slice(2, 14);
            }
        }

        saveLastSession(code) {
            if (!code) return;
            try {
                localStorage.setItem('debtspin_last_session', JSON.stringify({ code: code.toUpperCase(), savedAt: Date.now() }));
            } catch (_) {}
        }

        clearLastSession() {
            try { localStorage.removeItem('debtspin_last_session'); } catch (_) {}
            this.checkRejoinBanner();
        }

        checkRejoinBanner() {
            const banner = document.getElementById('rejoinBanner');
            const lbl = document.getElementById('rejoinCodeLabel');
            if (!banner || !lbl) return;
            try {
                const raw = localStorage.getItem('debtspin_last_session');
                if (!raw) { banner.classList.add('hidden'); return; }
                const d = JSON.parse(raw);
                if (!d || !d.code || Date.now() - d.savedAt > 15 * 60 * 1000) {
                    banner.classList.add('hidden');
                    return;
                }
                lbl.textContent = d.code;
                banner.classList.remove('hidden');
            } catch (_) {
                banner.classList.add('hidden');
            }
        }

        getPlayerName() {
            const inp = document.getElementById('playerNameInput');
            return ((inp ? inp.value : '').trim().slice(0, 16)) || 'Player';
        }

        init() {
            try {
                const saved = localStorage.getItem('debtspin_name');
                const inp = document.getElementById('playerNameInput');
                if (saved && inp) {
                    inp.value = saved;
                    this.passNames[0] = saved;
                }
            } catch (_) {}

            this.buildBoardDOM();
            this.renderPassPlayerInputs();
            this.bindEvents();
            this.updateMuteButtons();
            this.checkRejoinBanner();

            const params = new URLSearchParams(window.location.search);
            const inviteCode = (params.get('room') || '').trim().toUpperCase();
            if (/^[A-Z0-9]{4,8}$/.test(inviteCode)) {
                document.getElementById('joinCodeInput').value = inviteCode;
                this.showToast(`Room ${inviteCode} ready — enter your name & tap Join!`);
            }
        }

        buildBoardDOM() {
            const grid = document.getElementById('boardGrid');
            const arena = grid.querySelector('.center-arena');
            E.BOARD_TILES.forEach((tile) => {
                const [row, col] = TILE_GRID_POS[tile.index];
                const el = document.createElement('div');
                el.className = `board-tile is-${tile.type}`;
                el.id = `tile_${tile.index}`;
                el.style.gridRow = String(row);
                el.style.gridColumn = String(col);
                el.title = tile.type === 'property'
                    ? `${tile.name} — Price $${tile.price}, Trespass Fee $${tile.fine}`
                    : `${tile.name} — ${tile.desc}`;

                el.innerHTML = `
                  <div>
                    <div class="tile-band band-${tile.color}"></div>
                    <div class="tile-head">
                      <span class="tile-icon">${tile.icon}</span>
                      <span class="tile-owner-dot hidden"></span>
                    </div>
                    <div class="tile-name">${this.esc(tile.short)}</div>
                  </div>
                  <div>
                    <div class="tile-meta"></div>
                    <div class="tile-tokens"></div>
                  </div>
                `;

                el.addEventListener('click', () => this.onTileClick(tile.index));
                grid.insertBefore(el, arena);
            });
        }

        bindEvents() {
            const nameInput = document.getElementById('playerNameInput');
            nameInput.addEventListener('input', () => {
                try { localStorage.setItem('debtspin_name', nameInput.value.trim().slice(0, 16)); } catch (_) {}
            });

            ['btnMenuMute', 'btnLobbyMute', 'btnGameMute'].forEach((id) => {
                const el = document.getElementById(id);
                if (el) el.addEventListener('click', () => {
                    this.audio.toggleMute();
                    this.updateMuteButtons();
                });
            });

            ['btnMenuRules', 'btnGameRules'].forEach((id) => {
                document.getElementById(id).addEventListener('click', () => this.openModal('rulesModal'));
            });
            document.querySelectorAll('[data-close]').forEach((b) => {
                b.addEventListener('click', () => this.closeModal(b.dataset.close));
            });

            this.bindSegmented('soloSeatsPicker', (v) => { this.soloSeats = Number(v); });

            // Online actions
            document.getElementById('btnCreateRoom').addEventListener('click', () => this.createOnlineRoom());
            document.getElementById('btnJoinRoom').addEventListener('click', () => {
                this.joinOnlineRoom(document.getElementById('joinCodeInput').value);
            });
            document.getElementById('joinCodeInput').addEventListener('keydown', (e) => {
                if (e.key === 'Enter') this.joinOnlineRoom(e.target.value);
            });

            // Rejoin
            document.getElementById('btnRejoinLast').addEventListener('click', () => {
                const code = document.getElementById('rejoinCodeLabel').textContent.trim();
                if (code && code !== '------') this.joinOnlineRoom(code);
            });
            document.getElementById('btnDismissRejoin').addEventListener('click', () => this.clearLastSession());

            // Solo & Pass
            document.getElementById('btnStartSolo').addEventListener('click', () => this.startSoloVsBots());
            document.getElementById('btnAddPassPlayer').addEventListener('click', () => {
                if (this.passNames.length >= 4) return;
                this.passNames.push(`Player ${this.passNames.length + 1}`);
                this.renderPassPlayerInputs();
            });
            document.getElementById('btnStartPassPlay').addEventListener('click', () => this.startPassAndPlay());

            // Lobby
            document.getElementById('btnLeaveLobby').addEventListener('click', () => this.leaveOnlineRoom());
            document.getElementById('btnCopyCode').addEventListener('click', () => this.copyText(this.roomCode, 'Room code copied!'));
            document.getElementById('btnCopyLink').addEventListener('click', () => {
                const url = `${window.location.origin}${window.location.pathname}?room=${this.roomCode}`;
                this.copyText(url, 'Invite link copied!');
            });

            this.bindSegmented('lobbyCashPicker', (v) => this.sendLobbySetting({ startingCash: Number(v) }));
            this.bindSegmented('lobbyDebtPicker', (v) => this.sendLobbySetting({ debtLimit: Number(v) }));
            this.bindSegmented('lobbyBotsPicker', (v) => this.sendLobbySetting({ fillBots: v === '1' }));
            this.bindSegmented('lobbyTimerPicker', (v) => this.sendLobbySetting({ turnTimeSec: Number(v) }));

            document.getElementById('btnStartOnline').addEventListener('click', () => {
                if (!this.socket || !this.roomCode) return;
                this.socket.emit('ds:startGame', { code: this.roomCode }, (res) => {
                    if (res && !res.ok && res.error) this.showToast(res.error);
                });
            });

            // Exit & Game Over
            document.getElementById('btnExitGame').addEventListener('click', () => this.exitToMenu());
            document.getElementById('btnGameOverMenu').addEventListener('click', () => this.exitToMenu());
            document.getElementById('btnRematch').addEventListener('click', () => this.handleRematch());
            document.getElementById('btnBackToLobby').addEventListener('click', () => {
                if (this.mode === 'online' && this.socket && this.roomCode) {
                    this.socket.emit('ds:backToLobby', { code: this.roomCode });
                }
            });
        }

        bindSegmented(id, cb) {
            const el = document.getElementById(id);
            if (!el) return;
            el.querySelectorAll('.seg-btn').forEach((btn) => {
                btn.addEventListener('click', () => {
                    if (btn.disabled) return;
                    el.querySelectorAll('.seg-btn').forEach((b) => b.classList.remove('active'));
                    btn.classList.add('active');
                    cb(btn.dataset.val);
                });
            });
        }

        setSegmentedValue(id, val) {
            const el = document.getElementById(id);
            if (!el) return;
            el.querySelectorAll('.seg-btn').forEach((b) => {
                b.classList.toggle('active', String(b.dataset.val) === String(val));
            });
        }

        showScreen(id) {
            document.querySelectorAll('.screen').forEach((s) => s.classList.remove('active'));
            document.getElementById(id).classList.add('active');
        }
        openModal(id) { document.getElementById(id).classList.remove('hidden'); }
        closeModal(id) { document.getElementById(id).classList.add('hidden'); }
        showToast(msg) {
            const t = document.getElementById('toast');
            t.textContent = msg;
            t.classList.remove('hidden');
            clearTimeout(this.toastTimer);
            this.toastTimer = setTimeout(() => t.classList.add('hidden'), 2800);
        }
        updateMuteButtons() {
            const icon = this.audio.muted ? '🔇' : '🔊';
            ['btnMenuMute', 'btnLobbyMute', 'btnGameMute'].forEach((id) => {
                const el = document.getElementById(id);
                if (el) el.textContent = icon;
            });
        }
        copyText(text, msg) {
            if (!text) return;
            if (navigator.clipboard && navigator.clipboard.writeText) {
                navigator.clipboard.writeText(text).then(() => this.showToast(msg)).catch(() => this.showToast(text));
            } else this.showToast(text);
        }

        // ─── PASS & PLAY / SOLO LOCAL MODES ─────────────────────────────
        renderPassPlayerInputs() {
            const list = document.getElementById('passPlayerInputs');
            const addBtn = document.getElementById('btnAddPassPlayer');
            list.innerHTML = '';
            this.passNames.forEach((name, idx) => {
                const row = document.createElement('div');
                row.className = 'pass-player-row';
                const dot = document.createElement('span');
                dot.className = 'pass-swatch';
                dot.style.background = E.PLAYER_COLORS[idx % E.PLAYER_COLORS.length];
                const inp = document.createElement('input');
                inp.type = 'text';
                inp.maxLength = 16;
                inp.value = name;
                inp.placeholder = `Player ${idx + 1}`;
                inp.addEventListener('input', () => { this.passNames[idx] = inp.value; });
                row.appendChild(dot);
                row.appendChild(inp);
                if (this.passNames.length > 2) {
                    const rm = document.createElement('button');
                    rm.type = 'button';
                    rm.className = 'pass-remove-btn';
                    rm.textContent = '✕';
                    rm.addEventListener('click', () => {
                        this.passNames.splice(idx, 1);
                        this.renderPassPlayerInputs();
                    });
                    row.appendChild(rm);
                }
                list.appendChild(row);
            });
            addBtn.disabled = this.passNames.length >= 4;
        }

        clearTimers() {
            if (this.botTimer) { clearTimeout(this.botTimer); this.botTimer = null; }
            if (this.turnTickTimer) { clearInterval(this.turnTickTimer); this.turnTickTimer = null; }
            if (this.walkTimer) { clearTimeout(this.walkTimer); this.walkTimer = null; }
            this.isWalking = false;
            this.walkingPlayerIndex = null;
        }

        resetVisualState() {
            this.visualPositions = {};
            this.lastAnimatedMoveSeq = 0;
            this.winModalShown = false;
            this.isWalking = false;
            this.walkingPlayerIndex = null;
        }

        startSoloVsBots() {
            this.clearTimers();
            this.resetVisualState();
            this.mode = 'solo';
            this.roomCode = null;

            const botNames = ['SharkBot', 'VaultBot', 'PowerBot'];
            const roster = [{ id: 'human', name: this.getPlayerName(), color: E.PLAYER_COLORS[0], isBot: false }];
            for (let i = 1; i < this.soloSeats; i++) {
                roster.push({ id: `bot_${i}`, name: botNames[(i - 1) % botNames.length], color: E.PLAYER_COLORS[i], isBot: true });
            }
            this.localGame = E.createGame(roster, { startingCash: 500, debtLimit: 1000 });
            this.showScreen('gameScreen');
            this.closeModal('gameOverModal');
            this.applyNewState(E.getSnapshotForViewer(this.localGame, 'human'));
        }

        startPassAndPlay() {
            this.clearTimers();
            this.resetVisualState();
            this.mode = 'pass';
            this.roomCode = null;

            const roster = this.passNames.map((n, i) => ({
                id: `local_${i}`,
                name: (n || '').trim() || `Player ${i + 1}`,
                color: E.PLAYER_COLORS[i % E.PLAYER_COLORS.length],
                isBot: false
            }));
            this.localGame = E.createGame(roster, { startingCash: 500, debtLimit: 1000 });
            this.showScreen('gameScreen');
            this.closeModal('gameOverModal');
            this.applyNewState(E.getSnapshotForViewer(this.localGame, null));
        }

        maybeScheduleLocalBot() {
            if (this.mode !== 'solo' || !this.localGame || this.localGame.phase === 'finished') return;
            if (this.isWalking) return; // Always wait until walk animation finishes!
            const active = this.localGame.players[this.localGame.currentTurn];
            if (!active || !active.isBot) return;

            clearTimeout(this.botTimer);
            this.botTimer = setTimeout(() => {
                this.botTimer = null;
                if (!this.localGame || this.localGame.phase === 'finished' || this.isWalking) return;
                const step = E.runBotStep(this.localGame);
                if (step && step.action === 'roll') this.audio.dice();
                this.applyNewState(E.getSnapshotForViewer(this.localGame, 'human'));
            }, 720);
        }

        // ─── MEDIUM-PACE TILE-BY-TILE WALKING ANIMATION ─────────────────
        applyNewState(nextState) {
            if (!nextState) return;
            const prevState = this.state;
            this.state = nextState;

            // Initialize visual positions on fresh match / reconnect
            if (!prevState || Object.keys(this.visualPositions).length !== nextState.players.length || (nextState.lastMove === null && this.lastAnimatedMoveSeq > 0)) {
                this.visualPositions = {};
                nextState.players.forEach((p) => { this.visualPositions[p.index] = p.pos; });
                this.lastAnimatedMoveSeq = nextState.lastMove ? nextState.lastMove.seq : 0;
                this.isWalking = false;
                this.walkingPlayerIndex = null;
                this.renderGame();
                this.maybeScheduleLocalBot();
                return;
            }

            const mv = nextState.lastMove;
            if (mv && mv.seq > this.lastAnimatedMoveSeq) {
                this.lastAnimatedMoveSeq = mv.seq;
                this.startWalkAnimation(mv);
                return;
            }

            // Sync non-walking positions immediately
            nextState.players.forEach((p) => {
                if (!this.isWalking || p.index !== this.walkingPlayerIndex) {
                    this.visualPositions[p.index] = p.pos;
                }
            });
            this.renderGame();
            this.maybeScheduleLocalBot();
        }

        startWalkAnimation(mv) {
            if (this.walkTimer) { clearTimeout(this.walkTimer); this.walkTimer = null; }
            this.isWalking = true;
            this.walkingPlayerIndex = mv.playerIndex;
            this.visualPositions[mv.playerIndex] = mv.fromPos;

            // Animate dice tumbling briefly
            const diceEl = document.getElementById('diceFace');
            if (diceEl) {
                diceEl.textContent = String(mv.steps);
                diceEl.classList.add('rolling');
                setTimeout(() => diceEl.classList.remove('rolling'), 320);
            }

            this.renderGame(); // Renders starting position with "Walking..." banner

            let stepNum = 0;
            const totalSteps = mv.steps;
            const boardLen = E.BOARD_TILES.length;

            const stepNext = () => {
                stepNum += 1;
                const nextTile = (mv.fromPos + stepNum) % boardLen;
                this.visualPositions[mv.playerIndex] = nextTile;
                this.audio.step(stepNum);
                this.renderBoardOnly(nextTile);

                if (stepNum < totalSteps) {
                    this.walkTimer = setTimeout(stepNext, WALK_STEP_MS);
                } else {
                    this.walkTimer = setTimeout(() => {
                        this.walkTimer = null;
                        this.isWalking = false;
                        this.walkingPlayerIndex = null;
                        if (this.state) {
                            this.state.players.forEach((p) => { this.visualPositions[p.index] = p.pos; });
                            this.playLandingSound(mv.toPos);
                            this.renderGame();
                            this.maybeScheduleLocalBot();
                        }
                    }, 180);
                }
            };

            this.walkTimer = setTimeout(stepNext, 220);
        }

        playLandingSound(tileIndex) {
            const tile = E.getTile(tileIndex);
            if (!tile || !this.state) return;
            if (tile.type === 'power') this.audio.good();
            else if (tile.type === 'debt') this.audio.warn();
            else if (tile.type === 'property') {
                const pr = this.state.properties[tileIndex];
                if (pr && pr.ownerIndex !== null && pr.ownerIndex !== this.state.currentTurn) {
                    this.audio.warn();
                }
            }
        }

        // ─── ONLINE SOCKET.IO ───────────────────────────────────────────
        ensureSocket() {
            if (this.socket) return this.socket;
            if (typeof window.io !== 'function') {
                this.showToast('Socket.IO unavailable — try Solo vs Bots or Pass & Play.');
                return null;
            }
            const isLocal = window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';
            const host = isLocal
                ? `${window.location.protocol}//${window.location.hostname}:3001`
                : (window.SOCKET_SERVER_URL ||
                    (window.location.origin.includes('zecrugames.com') ? window.location.origin : 'https://www.zecrugames.com'));

            this.socket = window.io(host, {
                transports: ['websocket', 'polling'],
                timeout: 10000,
                reconnection: true,
                reconnectionAttempts: 12,
                reconnectionDelay: 1000
            });

            this.socket.on('ds:error', (e) => { if (e && e.msg) this.showToast(e.msg); });
            this.socket.on('ds:lobbyUpdate', (lobby) => {
                this.lobby = lobby;
                this.roomCode = lobby.code;
                this.hostToken = lobby.hostToken;
                if (lobby.status === 'lobby') this.renderLobby();
            });
            this.socket.on('ds:returnedToLobby', (d) => {
                if (d && d.lobby) {
                    this.lobby = d.lobby;
                    this.hostToken = d.lobby.hostToken;
                }
                this.clearTimers();
                this.resetVisualState();
                this.state = null;
                this.closeModal('gameOverModal');
                this.showScreen('lobbyScreen');
                this.renderLobby();
            });
            this.socket.on('ds:gameState', (payload) => {
                if (!payload || !payload.state) return;
                this.roomCode = payload.code;
                this.hostToken = payload.hostToken;
                this.turnDeadline = payload.turnDeadline || null;
                if (payload.state.phase !== 'finished') {
                    this.winModalShown = false;
                    this.closeModal('gameOverModal');
                }
                this.showScreen('gameScreen');
                this.applyNewState(payload.state);
                this.syncTurnTimerLoop();
            });
            return this.socket;
        }

        createOnlineRoom() {
            const sock = this.ensureSocket();
            if (!sock) return;
            this.mode = 'online';
            sock.emit('ds:createRoom', {
                name: this.getPlayerName(),
                playerToken: this.playerToken
            }, (res) => {
                if (!res || !res.ok) { this.showToast((res && res.error) || 'Could not create room.'); return; }
                this.roomCode = res.code;
                this.lobby = res.lobby;
                this.hostToken = res.lobby.hostToken;
                this.saveLastSession(res.code);
                this.showScreen('lobbyScreen');
                this.renderLobby();
            });
        }

        joinOnlineRoom(rawCode) {
            const code = String(rawCode || '').trim().toUpperCase();
            if (code.length < 4) { this.showToast('Enter a valid 6-letter room code.'); return; }
            const sock = this.ensureSocket();
            if (!sock) return;
            this.mode = 'online';
            sock.emit('ds:joinRoom', {
                code,
                name: this.getPlayerName(),
                playerToken: this.playerToken
            }, (res) => {
                if (!res || !res.ok) { this.showToast((res && res.error) || 'Could not join room.'); return; }
                this.roomCode = res.code;
                this.lobby = res.lobby;
                this.hostToken = res.lobby.hostToken;
                this.saveLastSession(res.code);
                if (res.lobby.status === 'lobby') {
                    this.showScreen('lobbyScreen');
                    this.renderLobby();
                }
                if (res.reconnected) this.showToast(`Reconnected to table ${res.code}!`);
            });
        }

        sendLobbySetting(partial) {
            if (this.mode !== 'online' || !this.socket || !this.roomCode) return;
            if (this.hostToken !== this.playerToken) return;
            this.socket.emit('ds:updateSettings', { code: this.roomCode, settings: partial });
        }

        leaveOnlineRoom() {
            this.clearTimers();
            this.resetVisualState();
            if (this.socket && this.roomCode) this.socket.emit('ds:leaveRoom');
            this.roomCode = null;
            this.lobby = null;
            this.state = null;
            this.clearLastSession();
            this.showScreen('menuScreen');
        }

        exitToMenu() {
            this.clearTimers();
            this.resetVisualState();
            this.closeModal('gameOverModal');
            if (this.mode === 'online') { this.leaveOnlineRoom(); return; }
            this.localGame = null;
            this.state = null;
            this.showScreen('menuScreen');
        }

        handleRematch() {
            if (this.mode === 'online') {
                if (this.socket && this.roomCode) this.socket.emit('ds:rematch', { code: this.roomCode });
            } else if (this.mode === 'solo') this.startSoloVsBots();
            else if (this.mode === 'pass') this.startPassAndPlay();
        }

        // ─── LOBBY RENDER ───────────────────────────────────────────────
        renderLobby() {
            if (!this.lobby) return;
            const isHost = this.lobby.hostToken === this.playerToken;
            document.getElementById('lobbyRoomCode').textContent = this.lobby.code;
            document.getElementById('lobbyPlayerCount').textContent = `${this.lobby.players.length} / 4`;

            document.getElementById('lobbyPlayerList').innerHTML = this.lobby.players.map((p) => {
                const isMe = p.token === this.playerToken;
                return `
                  <li class="roster-item">
                    <div class="roster-left">
                      <span class="roster-avatar" style="background:${p.color}">${this.esc((p.name || 'P').charAt(0).toUpperCase())}</span>
                      <span class="roster-name">${this.esc(p.name)}${isMe ? ' (You)' : ''}</span>
                    </div>
                    <div>
                      ${p.isHost ? '<span class="tag-host">HOST</span>' : ''}
                      ${!p.connected ? '<span class="tag-offline">OFFLINE</span>' : ''}
                    </div>
                  </li>
                `;
            }).join('');

            const s = this.lobby.settings;
            this.setSegmentedValue('lobbyCashPicker', s.startingCash || 500);
            this.setSegmentedValue('lobbyDebtPicker', s.debtLimit || 1000);
            this.setSegmentedValue('lobbyBotsPicker', s.fillBots ? '1' : '0');
            this.setSegmentedValue('lobbyTimerPicker', s.turnTimeSec || 0);
            document.querySelectorAll('#lobbySettingsPanel .seg-btn').forEach((b) => { b.disabled = !isHost; });
            document.getElementById('lobbySettingsNote').textContent = isHost ? 'You are Host' : 'Host controls';

            const connected = this.lobby.players.filter((p) => p.connected).length;
            const canStart = connected >= 2 || s.fillBots;
            const btn = document.getElementById('btnStartOnline');
            const guestNote = document.getElementById('lobbyGuestNote');
            if (isHost) {
                btn.classList.remove('hidden');
                guestNote.classList.add('hidden');
                btn.disabled = !canStart;
                btn.textContent = canStart
                    ? (s.fillBots ? `Start 4P Table (${connected} Human + Bots)` : `Start Match (${connected} Players)`)
                    : `Waiting for Friends (${connected}/2+)`;
            } else {
                btn.classList.add('hidden');
                guestNote.classList.remove('hidden');
            }
        }

        // ─── DISPATCH ACTIONS ───────────────────────────────────────────
        isMyTurn() {
            if (!this.state || this.state.phase === 'finished' || this.isWalking) return false;
            const active = this.state.players[this.state.currentTurn];
            if (!active || active.eliminated) return false;
            if (this.mode === 'online') return active.id === this.playerToken;
            if (this.mode === 'solo') return active.id === 'human';
            return !active.isBot;
        }

        getViewerPlayer() {
            if (!this.state) return null;
            if (this.mode === 'online') return this.state.players.find((p) => p.id === this.playerToken);
            if (this.mode === 'solo') return this.state.players.find((p) => p.id === 'human');
            return this.state.players[this.state.currentTurn];
        }

        dispatchAction(event, payload, localFn) {
            if (!this.isMyTurn()) return;
            if (this.mode === 'online') {
                this.socket.emit(event, { code: this.roomCode, ...(payload || {}) });
            } else if (this.localGame) {
                const res = localFn(this.localGame, this.localGame.currentTurn);
                if (res && !res.ok && res.error) this.showToast(res.error);
                else {
                    const viewer = this.mode === 'solo' ? 'human' : null;
                    this.applyNewState(E.getSnapshotForViewer(this.localGame, viewer));
                }
            }
        }

        onTileClick(tileIndex) {
            if (!this.state || !this.isMyTurn() || this.state.phase !== 'pick_property') return;
            const tile = E.getTile(tileIndex);
            const prop = this.state.properties[tileIndex];
            if (!tile || tile.type !== 'property' || !prop || prop.ownerIndex !== null) return;
            this.audio.good();
            this.dispatchAction('ds:claimFreeProperty', { tileIndex }, (g, i) => E.claimFreeProperty(g, i, tileIndex));
        }

        // ─── RENDER BOARD & UI ──────────────────────────────────────────
        renderBoardOnly(steppingTileIndex) {
            const st = this.state;
            if (!st) return;
            const pickMode = !this.isWalking && this.isMyTurn() && st.phase === 'pick_property';
            const active = st.players[st.currentTurn];

            E.BOARD_TILES.forEach((tile) => {
                const el = document.getElementById(`tile_${tile.index}`);
                if (!el) return;
                const prop = st.properties[tile.index];
                const owner = (prop && prop.ownerIndex !== null) ? st.players[prop.ownerIndex] : null;
                const isPickable = pickMode && tile.type === 'property' && !owner;
                const isStepping = steppingTileIndex !== undefined
                    ? tile.index === steppingTileIndex
                    : (!this.isWalking && active && !active.eliminated && (this.visualPositions[active.index] ?? active.pos) === tile.index);

                el.classList.toggle('is-owned', !!owner);
                el.classList.toggle('is-stepping', !!isStepping);
                el.classList.toggle('is-pickable', !!isPickable);
                if (owner) el.style.setProperty('--owner-color', owner.color);
                else el.style.removeProperty('--owner-color');

                const dot = el.querySelector('.tile-owner-dot');
                dot.classList.toggle('hidden', !owner);

                const meta = el.querySelector('.tile-meta');
                if (tile.type === 'property') {
                    if (isPickable) {
                        meta.innerHTML = `<span class="power-tag">FREE!</span>`;
                    } else if (owner) {
                        meta.innerHTML = `<span class="fine-tag">Fee $${prop.currentFine}</span>`;
                    } else {
                        meta.innerHTML = `<span class="price-tag">$${tile.price}</span><span class="fine-tag">F:$${tile.fine}</span>`;
                    }
                } else if (tile.type === 'debt') {
                    meta.innerHTML = `<span class="fine-tag">-$${tile.fine}</span>`;
                } else if (tile.type === 'power') {
                    meta.innerHTML = `<span class="power-tag">DRAW ⚡</span>`;
                } else {
                    meta.innerHTML = `<span>Safe</span>`;
                }

                const tokensWrap = el.querySelector('.tile-tokens');
                const standing = st.players.filter((p) => {
                    if (p.eliminated) return false;
                    const vPos = this.visualPositions[p.index] !== undefined ? this.visualPositions[p.index] : p.pos;
                    return vPos === tile.index;
                });
                tokensWrap.innerHTML = standing.map((p) => {
                    const hopping = this.isWalking && p.index === this.walkingPlayerIndex && tile.index === steppingTileIndex;
                    return `<span class="token-chip ${hopping ? 'token-hop' : ''}" style="--tcolor:${p.color}" title="${this.esc(p.name)}">${this.esc(p.name.charAt(0).toUpperCase())}</span>`;
                }).join('');
            });
        }

        renderGame() {
            const st = this.state;
            if (!st) return;

            const roomBadge = document.getElementById('gameRoomBadge');
            if (this.mode === 'online' && this.roomCode) {
                roomBadge.textContent = `ROOM: ${this.roomCode}`;
                roomBadge.classList.remove('hidden');
            } else roomBadge.classList.add('hidden');

            document.getElementById('turnCountPill').textContent = `Turn ${st.turnNumber}`;

            // Players HUD
            const debtLimit = st.settings.debtLimit || 1000;
            const ownedCounts = {};
            Object.values(st.properties).forEach((pr) => {
                if (pr.ownerIndex !== null) ownedCounts[pr.ownerIndex] = (ownedCounts[pr.ownerIndex] || 0) + 1;
            });

            document.getElementById('playersHud').innerHTML = st.players.map((p) => {
                const isAct = p.index === st.currentTurn && st.phase !== 'finished';
                const pct = Math.min(100, Math.round((p.debt / debtLimit) * 100));
                const crit = pct >= 70;
                const owned = ownedCounts[p.index] || 0;
                const isMe = (this.mode === 'online' && p.id === this.playerToken) || (this.mode === 'solo' && p.id === 'human');
                return `
                  <div class="hud-card ${isAct ? 'active-turn' : ''} ${p.eliminated ? 'eliminated' : ''}" style="--pcolor:${p.color}">
                    <div class="hud-top">
                      <div class="hud-name-wrap">
                        <span class="hud-dot"></span>
                        <span class="hud-name">${this.esc(p.name)}${isMe ? ' (You)' : ''}${p.hasShield ? ' 🛡️' : ''}${p.eliminated ? ' 💀' : ''}</span>
                      </div>
                      <span class="hud-badges">🏠${owned} • ⚡${p.powerCardsCount}</span>
                    </div>
                    <div class="hud-money-row">
                      <span class="hud-cash">$${p.cash} Cash</span>
                      <span class="hud-debt ${p.debt === 0 ? 'safe' : ''}">$${p.debt} / $${debtLimit} Debt</span>
                    </div>
                    <div class="debt-meter">
                      <div class="debt-fill ${crit ? 'critical' : ''}" style="width:${pct}%"></div>
                    </div>
                  </div>
                `;
            }).join('');

            // Board Tiles + Tokens
            this.renderBoardOnly();

            // Turn Banner & Dice
            const active = st.players[st.currentTurn];
            const banner = document.getElementById('turnBanner');
            banner.style.setProperty('--turn-color', active ? active.color : '#00d4aa');
            const myTurn = this.isMyTurn();

            const diceEl = document.getElementById('diceFace');
            diceEl.textContent = st.lastDice ? String(st.lastDice) : '🎲';

            if (this.isWalking) {
                const mover = st.players[this.walkingPlayerIndex];
                document.getElementById('turnHeadline').textContent = `${mover ? mover.name : 'Player'} is walking…`;
                document.getElementById('turnSubline').textContent = `Rolled a ${st.lastMove ? st.lastMove.steps : ''}!`;
            } else if (st.phase === 'finished') {
                document.getElementById('turnHeadline').textContent = 'Match Complete!';
                document.getElementById('turnSubline').textContent = 'Last survivor wins!';
            } else {
                const hints = {
                    roll: myTurn ? 'Roll the dice to walk around the board!' : 'Rolling dice…',
                    pick_property: myTurn ? 'FREE PROPERTY! Click any glowing unowned property on the board!' : 'Choosing a free property…',
                    action: myTurn ? 'Buy property, pay debt, use a Power Card, or End Turn!' : 'Finishing turn…'
                };
                document.getElementById('turnHeadline').textContent = (myTurn && this.mode !== 'pass') ? 'YOUR TURN' : `${active.name}'s Turn`;
                document.getElementById('turnSubline').textContent = hints[st.phase] || '';
            }

            // Center Spotlight Card
            this.renderSpotlight();

            // Action Buttons
            this.renderActionButtons();

            // Event Log (hold newest landing entry while walking so it doesn't spoil arrival!)
            const logEntries = this.isWalking ? st.log.slice(1) : st.log;
            document.getElementById('eventLog').innerHTML = logEntries.map((item) =>
                `<div class="log-line ${item.kind || 'info'}">${this.esc(item.text)}</div>`
            ).join('');

            // Holdable Power Cards Tray
            this.renderPowerTray();

            if (!this.isWalking && st.phase === 'finished' && !this.winModalShown) {
                this.winModalShown = true;
                this.audio.win();
                setTimeout(() => this.showGameOverModal(), 450);
            }
        }

        renderSpotlight() {
            const st = this.state;
            const cardEl = document.getElementById('spotlightCard');
            const iconEl = document.getElementById('spotlightIcon');
            const titleEl = document.getElementById('spotlightTitle');
            const descEl = document.getElementById('spotlightDesc');

            cardEl.className = 'spotlight-card';

            if (this.isWalking) {
                iconEl.textContent = '👣';
                titleEl.textContent = 'Walking…';
                descEl.textContent = 'Moving tile-by-tile — only the tile you land on counts!';
                return;
            }

            const active = st.players[st.currentTurn];
            if (!active) return;
            const tile = E.getTile(active.pos);

            if (st.phase === 'pick_property') {
                cardEl.classList.add('kind-power');
                iconEl.textContent = '🏠';
                titleEl.textContent = 'FREE PROPERTY POWER CARD!';
                descEl.textContent = 'Tap any glowing unowned property tile on the board to claim it for $0!';
                return;
            }

            if (tile.type === 'power' && st.lastPowerDraw && st.phase === 'action') {
                cardEl.classList.add('kind-power');
                iconEl.textContent = st.lastPowerDraw.icon;
                titleEl.textContent = `⚡ ${st.lastPowerDraw.title}`;
                descEl.textContent = st.lastPowerDraw.detail;
                return;
            }

            if (tile.type === 'debt' && st.phase === 'action') {
                cardEl.classList.add('kind-debt');
                iconEl.textContent = tile.icon;
                titleEl.textContent = `${tile.name} (-$${tile.fine})`;
                descEl.textContent = 'Cash pays first; any unpaid balance goes onto your Debt meter!';
                return;
            }

            if (tile.type === 'property') {
                const prop = st.properties[tile.index];
                if (prop.ownerIndex === null) {
                    cardEl.classList.add('kind-good');
                    iconEl.textContent = tile.icon;
                    titleEl.textContent = `${tile.name} — Available ($${tile.price})`;
                    descEl.textContent = `Buy to charge rivals $${tile.fine} trespassing fee (+$50 per extra tile in this color)!`;
                } else if (prop.ownerIndex === active.index) {
                    iconEl.textContent = tile.icon;
                    titleEl.textContent = `${tile.name} — Your Property`;
                    descEl.textContent = `Safe! Rivals pay $${prop.currentFine} if they land here.`;
                } else {
                    const owner = st.players[prop.ownerIndex];
                    cardEl.classList.add('kind-debt');
                    iconEl.textContent = '🚧';
                    titleEl.textContent = `${tile.name} — Owned by ${owner.name}`;
                    descEl.textContent = `Trespassing fee: $${prop.currentFine}!`;
                }
                return;
            }

            iconEl.textContent = tile.icon;
            titleEl.textContent = tile.name;
            descEl.textContent = tile.desc || 'Roll the dice to walk the board!';
        }

        renderActionButtons() {
            const wrap = document.getElementById('actionControls');
            const st = this.state;
            wrap.innerHTML = '';

            if (st.phase === 'finished') return;
            if (this.isWalking) {
                wrap.innerHTML = `<span class="muted-note">Stepping around the board…</span>`;
                return;
            }
            if (!this.isMyTurn()) {
                const active = st.players[st.currentTurn];
                wrap.innerHTML = `<span class="muted-note">Waiting for ${this.esc(active ? active.name : 'player')}…</span>`;
                return;
            }

            const active = st.players[st.currentTurn];
            if (st.phase === 'roll') {
                wrap.appendChild(this.makeBtn('🎲 Roll Dice', 'btn btn-primary', () => {
                    this.audio.dice();
                    this.dispatchAction('ds:rollDice', {}, (g, i) => E.rollDice(g, i));
                }));
            } else if (st.phase === 'pick_property') {
                wrap.innerHTML = `<span class="muted-note" style="color:#fde68a;font-weight:700">👆 Tap any glowing unowned property on the board!</span>`;
            } else if (st.phase === 'action') {
                const tile = E.getTile(active.pos);
                const prop = st.properties[tile.index];
                if (tile.type === 'property' && prop && prop.ownerIndex === null) {
                    const buyBtn = this.makeBtn(`🏠 Buy ${tile.short} ($${tile.price})`, 'btn btn-gold', () => {
                        this.audio.good();
                        this.dispatchAction('ds:buyProperty', {}, (g, i) => E.buyCurrentProperty(g, i));
                    });
                    buyBtn.disabled = active.cash < tile.price;
                    wrap.appendChild(buyBtn);
                }

                if (active.debt > 0 && active.cash > 0) {
                    const maxPay = Math.min(active.cash, active.debt);
                    wrap.appendChild(this.makeBtn(`✅ Pay Debt (-$${maxPay})`, 'btn btn-secondary', () => {
                        this.audio.good();
                        this.dispatchAction('ds:payDebt', { amount: maxPay }, (g, i) => E.payDownDebt(g, i, maxPay));
                    }));
                }

                wrap.appendChild(this.makeBtn('➡ End Turn', 'btn btn-primary', () => {
                    this.dispatchAction('ds:endTurn', {}, (g, i) => E.endTurn(g, i));
                }));
            }
        }

        renderPowerTray() {
            const st = this.state;
            const viewer = this.getViewerPlayer();
            const titleEl = document.getElementById('powerTitle');
            const hintEl = document.getElementById('powerHint');
            const tray = document.getElementById('powerTray');

            if (!viewer || !Array.isArray(viewer.powerCards)) {
                titleEl.textContent = '⚡ Power Cards';
                hintEl.textContent = 'Spectating…';
                tray.innerHTML = '';
                return;
            }

            titleEl.textContent = this.mode === 'pass'
                ? `⚡ ${viewer.name}'s Power Cards (${viewer.powerCards.length}/4)`
                : `⚡ Your Power Cards (${viewer.powerCards.length}/4)`;

            const canUse = this.isMyTurn() && (st.phase === 'roll' || st.phase === 'action');
            hintEl.textContent = canUse
                ? 'Tap an active Power Card to trigger it (Shields auto-block fines!)'
                : 'Land on ⚡ POWER tiles to collect Power Cards';

            if (viewer.powerCards.length === 0) {
                tray.innerHTML = `<span class="muted-note">No Power Cards yet — land on ⚡ POWER tiles to win Money, Free Properties, or Power Cards!</span>`;
                return;
            }

            tray.innerHTML = '';
            viewer.powerCards.forEach((card) => {
                const btn = document.createElement('button');
                btn.type = 'button';
                btn.className = `power-card-btn ${card.passive ? 'is-passive' : ''}`;
                btn.disabled = !card.passive && !canUse;
                btn.innerHTML = `
                  <div class="pc-top">
                    <span>${card.icon} ${this.esc(card.name)}</span>
                    <span>${card.passive ? 'AUTO' : 'USE'}</span>
                  </div>
                  <div class="pc-desc">${this.esc(card.desc)}</div>
                `;
                if (!card.passive) {
                    btn.addEventListener('click', () => {
                        this.audio.good();
                        this.dispatchAction('ds:usePowerCard', { cardUid: card.uid }, (g, i) => E.usePowerCard(g, i, card.uid));
                    });
                }
                tray.appendChild(btn);
            });
        }

        syncTurnTimerLoop() {
            const pill = document.getElementById('turnTimerPill');
            if (this.turnTickTimer) { clearInterval(this.turnTickTimer); this.turnTickTimer = null; }
            if (!this.turnDeadline || !this.state || this.state.phase === 'finished') {
                pill.classList.add('hidden');
                return;
            }
            const tick = () => {
                const left = Math.max(0, Math.ceil((this.turnDeadline - Date.now()) / 1000));
                pill.textContent = `⏱ ${left}s`;
                pill.classList.remove('hidden');
            };
            tick();
            this.turnTickTimer = setInterval(tick, 300);
        }

        showGameOverModal() {
            const st = this.state;
            if (!st) return;
            const winner = st.winnerIndex !== null ? st.players[st.winnerIndex] : null;
            document.getElementById('winTitle').textContent = winner ? `${winner.name} Wins!` : 'Game Over!';
            document.getElementById('winSub').textContent = winner
                ? `Survived with $${winner.cash} cash and $${winner.debt} debt!`
                : 'Everyone went bankrupt!';

            const ranked = st.players.slice().sort((a, b) => {
                if (a.eliminated !== b.eliminated) return a.eliminated ? 1 : -1;
                return a.debt - b.debt || b.cash - a.cash;
            });
            document.getElementById('standingsList').innerHTML = ranked.map((p, i) => `
              <div class="standing-row ${p.index === st.winnerIndex ? 'winner' : ''}">
                <span class="standing-rank">#${i + 1}</span>
                <span class="hud-dot" style="background:${p.color}"></span>
                <div class="standing-main">
                  <div class="standing-name">${this.esc(p.name)} ${p.eliminated ? '💀 Bankrupt' : '👑 Survivor'}</div>
                  <div class="standing-stats">$${p.cash} cash • $${p.debt} debt</div>
                </div>
              </div>
            `).join('');

            const isOnline = this.mode === 'online';
            const isHost = !isOnline || this.hostToken === this.playerToken;
            document.getElementById('btnRematch').classList.toggle('hidden', !isHost);
            document.getElementById('btnBackToLobby').classList.toggle('hidden', !(isOnline && isHost));
            document.getElementById('guestRematchNote').classList.toggle('hidden', isHost);

            this.openModal('gameOverModal');
        }

        makeBtn(text, cls, onClick) {
            const b = document.createElement('button');
            b.type = 'button';
            b.className = cls;
            b.textContent = text;
            b.addEventListener('click', onClick);
            return b;
        }

        esc(str) {
            return String(str || '')
                .replace(/&/g, '&amp;')
                .replace(/</g, '&lt;')
                .replace(/>/g, '&gt;')
                .replace(/"/g, '&quot;');
        }
    }

    document.addEventListener('DOMContentLoaded', () => {
        window.debtSpinApp = new DebtSpinApp();
    });
})();
