/**
 * Debt Spin — Client Controller (Online 2-4P, Solo vs Bots, Pass & Play)
 */
(function () {
    'use strict';

    const E = window.DebtSpinEngine;

    // Map board tile index (0..19) to 6x6 CSS grid row/col (1-based)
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
            g.gain.exponentialRampToValueAtTime(vol || 0.08, t + 0.015);
            g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
            osc.connect(g);
            g.connect(ctx.destination);
            osc.start(t);
            osc.stop(t + dur + 0.02);
        }
        dice() {
            this.tone(320, 0.05, 'square', 0.04, 0);
            this.tone(420, 0.05, 'square', 0.04, 0.05);
            this.tone(540, 0.08, 'triangle', 0.06, 0.10);
        }
        spinTick() { this.tone(520 + Math.random() * 240, 0.04, 'triangle', 0.04, 0); }
        good() {
            this.tone(523, 0.12, 'triangle', 0.09, 0);
            this.tone(659, 0.13, 'triangle', 0.09, 0.07);
            this.tone(784, 0.22, 'sine', 0.10, 0.14);
        }
        warn() {
            this.tone(240, 0.14, 'sawtooth', 0.05, 0);
            this.tone(180, 0.20, 'sawtooth', 0.05, 0.10);
        }
        card() {
            this.tone(640, 0.08, 'sine', 0.07, 0);
            this.tone(860, 0.12, 'triangle', 0.07, 0.06);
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

            this.lastAnimatedSpinSeq = 0;
            this.spinAnimTimer = null;
            this.pendingCardUid = null;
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
                el.className = `board-tile ${tile.type !== 'property' ? 'is-corner' : ''} ${tile.type === 'shark' ? 'is-shark' : ''}`;
                el.id = `tile_${tile.index}`;
                el.style.gridRow = String(row);
                el.style.gridColumn = String(col);
                el.title = tile.type === 'property'
                    ? `${tile.name} — Price $${tile.price}, Base Trespass Fee $${tile.fine}`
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

            this.bindSegmented('lobbyDebtPicker', (v) => this.sendLobbySetting({ debtLimit: Number(v) }));
            this.bindSegmented('lobbyBotsPicker', (v) => this.sendLobbySetting({ fillBots: v === '1' }));
            this.bindSegmented('lobbyTimerPicker', (v) => this.sendLobbySetting({ turnTimeSec: Number(v) }));

            document.getElementById('btnStartOnline').addEventListener('click', () => {
                if (!this.socket || !this.roomCode) return;
                this.socket.emit('ds:startGame', { code: this.roomCode }, (res) => {
                    if (res && !res.ok && res.error) this.showToast(res.error);
                });
            });

            // Target picker & Game Over
            document.getElementById('btnCancelTarget').addEventListener('click', () => {
                this.pendingCardUid = null;
                this.closeModal('targetModal');
            });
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
            if (this.spinAnimTimer) { clearInterval(this.spinAnimTimer); this.spinAnimTimer = null; }
        }

        startSoloVsBots() {
            this.clearTimers();
            this.mode = 'solo';
            this.roomCode = null;
            this.winModalShown = false;
            this.lastAnimatedSpinSeq = 0;

            const botNames = ['SharkBot', 'VegasBot', 'UnoBot'];
            const roster = [{ id: 'human', name: this.getPlayerName(), color: E.PLAYER_COLORS[0], isBot: false }];
            for (let i = 1; i < this.soloSeats; i++) {
                roster.push({ id: `bot_${i}`, name: botNames[(i - 1) % botNames.length], color: E.PLAYER_COLORS[i], isBot: true });
            }
            this.localGame = E.createGame(roster, { debtLimit: 1000 });
            this.syncLocalState();
            this.showScreen('gameScreen');
            this.closeModal('gameOverModal');
        }

        startPassAndPlay() {
            this.clearTimers();
            this.mode = 'pass';
            this.roomCode = null;
            this.winModalShown = false;
            this.lastAnimatedSpinSeq = 0;

            const roster = this.passNames.map((n, i) => ({
                id: `local_${i}`,
                name: (n || '').trim() || `Player ${i + 1}`,
                color: E.PLAYER_COLORS[i % E.PLAYER_COLORS.length],
                isBot: false
            }));
            this.localGame = E.createGame(roster, { debtLimit: 1000 });
            this.syncLocalState();
            this.showScreen('gameScreen');
            this.closeModal('gameOverModal');
        }

        syncLocalState() {
            if (!this.localGame) return;
            const viewer = this.mode === 'solo' ? 'human' : null;
            this.state = E.getSnapshotForViewer(this.localGame, viewer);
            this.renderGame();
            this.maybeScheduleLocalBot();
        }

        maybeScheduleLocalBot() {
            if (this.mode !== 'solo' || !this.localGame || this.localGame.phase === 'finished') return;
            const active = this.localGame.players[this.localGame.currentTurn];
            if (!active || !active.isBot) return;

            clearTimeout(this.botTimer);
            this.botTimer = setTimeout(() => {
                this.botTimer = null;
                if (!this.localGame || this.localGame.phase === 'finished') return;
                const step = E.runBotStep(this.localGame);
                if (step && step.action === 'roll') this.audio.dice();
                this.syncLocalState();
            }, 850);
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
                this.state = null;
                this.winModalShown = false;
                this.closeModal('gameOverModal');
                this.showScreen('lobbyScreen');
                this.renderLobby();
            });
            this.socket.on('ds:gameState', (payload) => {
                if (!payload || !payload.state) return;
                this.roomCode = payload.code;
                this.hostToken = payload.hostToken;
                this.turnDeadline = payload.turnDeadline || null;
                this.state = payload.state;
                if (this.state.phase !== 'finished') {
                    this.winModalShown = false;
                    this.closeModal('gameOverModal');
                }
                this.showScreen('gameScreen');
                this.renderGame();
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
            if (this.socket && this.roomCode) this.socket.emit('ds:leaveRoom');
            this.roomCode = null;
            this.lobby = null;
            this.state = null;
            this.clearLastSession();
            this.showScreen('menuScreen');
        }

        exitToMenu() {
            this.clearTimers();
            this.closeModal('gameOverModal');
            this.closeModal('targetModal');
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
            this.setSegmentedValue('lobbyDebtPicker', s.debtLimit);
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

        // ─── DISPATCH PLAYER ACTIONS ────────────────────────────────────
        dispatchAction(event, payload, localFn) {
            if (!this.isMyTurn()) return;
            if (this.mode === 'online') {
                this.socket.emit(event, { code: this.roomCode, ...(payload || {}) });
            } else if (this.localGame) {
                const res = localFn(this.localGame, this.localGame.currentTurn);
                if (res && !res.ok && res.error) this.showToast(res.error);
                else this.syncLocalState();
            }
        }

        isMyTurn() {
            if (!this.state || this.state.phase === 'finished') return false;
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

        // ─── SLOT MACHINE ANIMATION ─────────────────────────────────────
        animateSlotIfNew(slot) {
            const machine = document.getElementById('slotMachine');
            const outEl = document.getElementById('slotOutcomeText');
            const r0 = document.getElementById('reel0');
            const r1 = document.getElementById('reel1');
            const r2 = document.getElementById('reel2');

            if (!slot) {
                r0.textContent = '🎰'; r1.textContent = '💰'; r2.textContent = '🏠';
                outEl.textContent = 'Roll dice first, then spin the slots!';
                outEl.className = 'slot-outcome';
                return;
            }

            if (slot.spinSeq === this.lastAnimatedSpinSeq) {
                r0.textContent = slot.reels[0];
                r1.textContent = slot.reels[1];
                r2.textContent = slot.reels[2];
                outEl.textContent = slot.detail;
                outEl.className = `slot-outcome ${slot.type === 'money' || slot.type === 'free_property' ? 'good' : (slot.type === 'fine' || slot.type === 'back_to_start' ? 'warn' : '')}`;
                return;
            }

            this.lastAnimatedSpinSeq = slot.spinSeq;
            clearInterval(this.spinAnimTimer);
            const pool = ['💰', '🏠', '🚨', '⏪', '💨', '💵', '💀', '🎰'];
            let ticks = 0;
            machine.classList.add('spinning');
            outEl.textContent = 'Spinning the reels…';
            outEl.className = 'slot-outcome';

            this.spinAnimTimer = setInterval(() => {
                ticks++;
                this.audio.spinTick();
                r0.textContent = pool[Math.floor(Math.random() * pool.length)];
                r1.textContent = pool[Math.floor(Math.random() * pool.length)];
                r2.textContent = pool[Math.floor(Math.random() * pool.length)];
                if (ticks >= 7) {
                    clearInterval(this.spinAnimTimer);
                    this.spinAnimTimer = null;
                    machine.classList.remove('spinning');
                    r0.textContent = slot.reels[0];
                    r1.textContent = slot.reels[1];
                    r2.textContent = slot.reels[2];
                    outEl.textContent = slot.detail;
                    const isGood = slot.type === 'money' || slot.type === 'free_property';
                    const isBad = slot.type === 'fine' || slot.type === 'back_to_start';
                    outEl.className = `slot-outcome ${isGood ? 'good' : (isBad ? 'warn' : '')}`;
                    if (isGood) this.audio.good();
                    else if (isBad) this.audio.warn();
                }
            }, 70);
        }

        // ─── MAIN RENDER ────────────────────────────────────────────────
        renderGame() {
            const st = this.state;
            if (!st) return;

            const roomBadge = document.getElementById('gameRoomBadge');
            if (this.mode === 'online' && this.roomCode) {
                roomBadge.textContent = `ROOM: ${this.roomCode}`;
                roomBadge.classList.remove('hidden');
            } else roomBadge.classList.add('hidden');

            const dirPill = document.getElementById('directionPill');
            dirPill.textContent = st.direction === 1 ? '↻ Clockwise' : '↺ Reversed!';
            dirPill.classList.toggle('reversed', st.direction === -1);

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
                        <span class="hud-name">${this.esc(p.name)}${isMe ? ' (You)' : ''}${p.eliminated ? ' 💀' : ''}</span>
                      </div>
                      <span class="hud-badges">🏠${owned} • 🃏${p.handCount}</span>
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
            const active = st.players[st.currentTurn];
            E.BOARD_TILES.forEach((tile) => {
                const el = document.getElementById(`tile_${tile.index}`);
                if (!el) return;
                const prop = st.properties[tile.index];
                const owner = (prop && prop.ownerIndex !== null) ? st.players[prop.ownerIndex] : null;

                el.classList.toggle('is-owned', !!owner);
                el.classList.toggle('is-active-pos', !!active && !active.eliminated && active.pos === tile.index);
                if (owner) el.style.setProperty('--owner-color', owner.color);
                else el.style.removeProperty('--owner-color');

                const dot = el.querySelector('.tile-owner-dot');
                dot.classList.toggle('hidden', !owner);

                const meta = el.querySelector('.tile-meta');
                if (tile.type === 'property') {
                    meta.innerHTML = owner
                        ? `<span class="fine-tag">Fee $${prop.currentFine}</span>`
                        : `<span class="price-tag">$${tile.price}</span><span class="fine-tag">F:$${tile.fine}</span>`;
                } else if (tile.type === 'shark') {
                    meta.innerHTML = `<span class="fine-tag">-$${tile.fine}</span>`;
                } else if (tile.type === 'start') {
                    meta.innerHTML = `<span class="price-tag">+$150</span>`;
                } else {
                    meta.innerHTML = `<span>Card</span>`;
                }

                const tokensWrap = el.querySelector('.tile-tokens');
                const standing = st.players.filter((p) => !p.eliminated && p.pos === tile.index);
                tokensWrap.innerHTML = standing.map((p) =>
                    `<span class="token-chip" style="--tcolor:${p.color}" title="${this.esc(p.name)}">${this.esc(p.name.charAt(0).toUpperCase())}</span>`
                ).join('');
            });

            // Turn Banner
            const banner = document.getElementById('turnBanner');
            banner.style.setProperty('--turn-color', active ? active.color : '#00d4aa');
            const myTurn = this.isMyTurn();
            const phaseHints = {
                roll: myTurn ? 'Step 1: Roll Dice to move (or play a Chaos Card)!' : 'Rolling dice…',
                spin: myTurn ? 'Step 2: Spin the Slot Machine!' : 'Spinning the Slot Machine…',
                resolve_debt: myTurn ? `Fine due ($${st.pendingDebt ? st.pendingDebt.amount : 0}): Pay Cash or Accumulate Debt!` : 'Deciding whether to pay or take Debt…',
                action: myTurn ? 'Step 3: Buy property, Pay Debt, play a Chaos Card, or End Turn!' : 'Taking turn actions…',
                finished: 'Game Over!'
            };
            document.getElementById('turnHeadline').textContent = st.phase === 'finished'
                ? 'Match Complete!'
                : (myTurn && this.mode !== 'pass' ? 'YOUR TURN' : `${active.name}'s Turn`);
            document.getElementById('turnSubline').textContent = phaseHints[st.phase] || '';

            const diceBadge = document.getElementById('diceBadge');
            if (st.lastDice) {
                diceBadge.textContent = `🎲 ${st.lastDice}`;
                diceBadge.classList.remove('hidden');
            } else diceBadge.classList.add('hidden');

            // Slot Machine
            this.animateSlotIfNew(st.lastSlot);

            // Contextual Action Buttons
            this.renderActionButtons();

            // Event Log
            document.getElementById('eventLog').innerHTML = st.log.map((item) =>
                `<div class="log-line ${item.kind || 'info'}">${this.esc(item.text)}</div>`
            ).join('');

            // UNO Chaos Card Hand
            this.renderCardHand();

            // Game Over modal
            if (st.phase === 'finished' && !this.winModalShown) {
                this.winModalShown = true;
                this.audio.win();
                setTimeout(() => this.showGameOverModal(), 450);
            }
        }

        renderActionButtons() {
            const wrap = document.getElementById('actionControls');
            const st = this.state;
            const myTurn = this.isMyTurn();
            wrap.innerHTML = '';

            if (st.phase === 'finished') return;
            if (!myTurn) {
                const active = st.players[st.currentTurn];
                wrap.innerHTML = `<span class="muted-note">Waiting for ${this.esc(active ? active.name : 'player')}…</span>`;
                return;
            }

            const active = st.players[st.currentTurn];
            if (st.phase === 'roll') {
                const btn = this.makeBtn('🎲 Roll Dice', 'btn btn-primary', () => {
                    this.audio.dice();
                    this.dispatchAction('ds:rollDice', {}, (g, i) => E.rollDice(g, i));
                });
                wrap.appendChild(btn);
            } else if (st.phase === 'spin') {
                const btn = this.makeBtn('🎰 SPIN SLOT MACHINE!', 'btn btn-gold', () => {
                    this.dispatchAction('ds:spinSlot', {}, (g, i) => E.spinSlot(g, i));
                });
                wrap.appendChild(btn);
            } else if (st.phase === 'resolve_debt' && st.pendingDebt) {
                const amt = st.pendingDebt.amount;
                const cashPay = Math.min(active.cash, amt);
                const debtRem = amt - cashPay;
                const payLabel = debtRem > 0
                    ? `💵 Pay $${cashPay} (+$${debtRem} Debt)`
                    : `💵 Pay $${amt} Cash`;
                wrap.appendChild(this.makeBtn(payLabel, 'btn btn-primary', () => {
                    this.dispatchAction('ds:resolveDebt', { choice: 'pay' }, (g, i) => E.resolvePendingDebt(g, i, 'pay'));
                }));
                wrap.appendChild(this.makeBtn(`📈 Take +$${amt} Debt`, 'btn btn-danger', () => {
                    this.dispatchAction('ds:resolveDebt', { choice: 'debt' }, (g, i) => E.resolvePendingDebt(g, i, 'debt'));
                }));
            } else if (st.phase === 'action') {
                const tile = E.getTile(active.pos);
                const prop = st.properties[tile.index];
                if (tile.type === 'property' && prop && prop.ownerIndex === null) {
                    const canBuy = active.cash >= tile.price;
                    const buyBtn = this.makeBtn(`🏠 Buy ${tile.short} ($${tile.price})`, 'btn btn-gold', () => {
                        this.audio.good();
                        this.dispatchAction('ds:buyProperty', {}, (g, i) => E.buyCurrentProperty(g, i));
                    });
                    buyBtn.disabled = !canBuy;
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

        renderCardHand() {
            const st = this.state;
            const viewer = this.getViewerPlayer();
            const titleEl = document.getElementById('handTitle');
            const hintEl = document.getElementById('handHint');
            const handEl = document.getElementById('cardHand');

            if (!viewer || !Array.isArray(viewer.hand)) {
                titleEl.textContent = '🃏 UNO Chaos Cards';
                hintEl.textContent = 'Spectating…';
                handEl.innerHTML = '';
                return;
            }

            titleEl.textContent = this.mode === 'pass'
                ? `🃏 ${viewer.name}'s Chaos Cards (${viewer.hand.length}/5)`
                : `🃏 Your UNO Chaos Cards (${viewer.hand.length}/5)`;

            const canPlayNow = this.isMyTurn() && (st.phase === 'roll' || st.phase === 'action') && !st.cardPlayedThisTurn;
            hintEl.textContent = st.cardPlayedThisTurn
                ? 'You already played a Chaos Card this turn.'
                : (canPlayNow ? 'Tap any card to unleash chaos!' : 'Playable on your turn (Roll or Action phase).');

            if (viewer.hand.length === 0) {
                handEl.innerHTML = `<span class="muted-note">No cards in hand — land on CHAOS DRAW or BONUS to draw more!</span>`;
                return;
            }

            handEl.innerHTML = '';
            viewer.hand.forEach((card) => {
                const btn = document.createElement('button');
                btn.type = 'button';
                btn.className = `uno-card uno-${card.color}`;
                btn.disabled = !canPlayNow;
                btn.innerHTML = `
                  <div class="uno-top">
                    <span>${this.esc(card.name)}</span>
                    <span class="uno-icon">${card.icon}</span>
                  </div>
                  <div class="uno-desc">${this.esc(card.desc)}</div>
                `;
                btn.addEventListener('click', () => this.onCardClick(card));
                handEl.appendChild(btn);
            });
        }

        onCardClick(card) {
            if (!this.isMyTurn()) return;
            if (card.needsTarget) {
                const rivals = this.state.players.filter((p) => !p.eliminated && p.index !== this.state.currentTurn);
                if (rivals.length === 1) {
                    this.executePlayCard(card.uid, rivals[0].index);
                    return;
                }
                this.pendingCardUid = card.uid;
                document.getElementById('targetTitle').textContent = `${card.icon} ${card.name} — Pick Target`;
                document.getElementById('targetCardDesc').textContent = card.desc;
                const list = document.getElementById('targetList');
                list.innerHTML = '';
                rivals.forEach((r) => {
                    const b = document.createElement('button');
                    b.type = 'button';
                    b.className = 'target-btn';
                    b.innerHTML = `
                      <span><strong style="color:${r.color}">●</strong> ${this.esc(r.name)}</span>
                      <span class="muted-note">$${r.cash} cash • $${r.debt} debt</span>
                    `;
                    b.addEventListener('click', () => {
                        this.closeModal('targetModal');
                        this.executePlayCard(card.uid, r.index);
                    });
                    list.appendChild(b);
                });
                this.openModal('targetModal');
            } else {
                this.executePlayCard(card.uid, undefined);
            }
        }

        executePlayCard(cardUid, targetIndex) {
            this.audio.card();
            this.dispatchAction('ds:playCard', { cardUid, targetIndex }, (g, i) => E.playCard(g, i, cardUid, targetIndex));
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
