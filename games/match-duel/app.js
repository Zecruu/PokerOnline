/**
 * Flip Match — Client Controller
 * Supports:
 * 1. Online Multiplayer (2-6 friends via Socket.IO room codes)
 * 2. Pass & Play (2-6 friends on one device)
 * 3. Solo vs Memory Bot (Easy / Normal / Hard)
 */
(function () {
    'use strict';

    const Engine = window.MatchDuelEngine;
    const Cards = window.MatchDuelCards;

    class FlipMatchApp {
        constructor() {
            this.mode = null; // 'online' | 'pass' | 'bot'
            this.socket = null;
            this.playerToken = this.loadOrCreateToken();
            this.roomCode = null;
            this.hostToken = null;
            this.lobby = null;

            // Current authoritative snapshot (same shape for online & local!)
            this.state = null;
            this.turnDeadline = null;
            this.turnTickTimer = null;

            // Local game state (Pass & Play / Solo vs Bot)
            this.localGame = null;
            this.localMismatchTimer = null;
            this.localBotTimer = null;
            this.botDifficulty = 'normal';

            // Menu default settings
            this.prefs = {
                boardSize: '4x4',
                theme: 'arcade',
                extraTurnOnMatch: true,
                turnTimeSec: 0
            };

            // Pass & Play names
            this.passNames = ['Player 1', 'Player 2'];

            // Animation tracking
            this.lastMatchedKey = '';
            this.winModalShown = false;
            this.toastTimer = null;

            this.init();
        }

        loadOrCreateToken() {
            try {
                let tok = localStorage.getItem('matchduel_token');
                if (tok && tok.length >= 10) return tok;
                const bytes = new Uint8Array(12);
                if (window.crypto && window.crypto.getRandomValues) {
                    window.crypto.getRandomValues(bytes);
                } else {
                    for (let i = 0; i < bytes.length; i++) bytes[i] = Math.floor(Math.random() * 256);
                }
                tok = 'md_' + Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
                localStorage.setItem('matchduel_token', tok);
                return tok;
            } catch (_) {
                return 'md_' + Math.random().toString(36).slice(2, 14);
            }
        }

        saveLastSession(code) {
            if (!code) return;
            try {
                localStorage.setItem('matchduel_last_session', JSON.stringify({
                    code: code.toUpperCase(),
                    savedAt: Date.now()
                }));
            } catch (_) {}
        }

        clearLastSession() {
            try { localStorage.removeItem('matchduel_last_session'); } catch (_) {}
            this.checkRejoinBanner();
        }

        checkRejoinBanner() {
            const banner = document.getElementById('rejoinBanner');
            const label = document.getElementById('rejoinCodeLabel');
            if (!banner || !label) return;
            try {
                const raw = localStorage.getItem('matchduel_last_session');
                if (!raw) { banner.classList.add('hidden'); return; }
                const data = JSON.parse(raw);
                if (!data || !data.code || Date.now() - data.savedAt > 15 * 60 * 1000) {
                    banner.classList.add('hidden');
                    return;
                }
                label.textContent = data.code;
                banner.classList.remove('hidden');
            } catch (_) {
                banner.classList.add('hidden');
            }
        }

        getPlayerName() {
            const input = document.getElementById('playerNameInput');
            const val = (input ? input.value : '').trim().slice(0, 18);
            return val || 'Player';
        }

        init() {
            // Restore saved player name
            try {
                const savedName = localStorage.getItem('matchduel_name');
                const input = document.getElementById('playerNameInput');
                if (savedName && input) {
                    input.value = savedName;
                    this.passNames[0] = savedName;
                }
            } catch (_) {}

            this.renderPassPlayerInputs();
            this.bindEvents();
            this.updateMuteButtons();
            this.applyCardThemeVars(this.prefs.theme);
            this.checkRejoinBanner();

            // Check invite link ?room=ABCDEF
            const params = new URLSearchParams(window.location.search);
            const inviteCode = (params.get('room') || '').trim().toUpperCase();
            if (/^[A-Z0-9]{4,8}$/.test(inviteCode)) {
                const codeInput = document.getElementById('joinCodeInput');
                if (codeInput) codeInput.value = inviteCode;
                this.showToast(`Room ${inviteCode} ready — enter your name and tap Join!`);
            }
        }

        bindEvents() {
            const nameInput = document.getElementById('playerNameInput');
            if (nameInput) {
                nameInput.addEventListener('input', () => {
                    try { localStorage.setItem('matchduel_name', nameInput.value.trim().slice(0, 18)); } catch (_) {}
                });
            }

            // Mute buttons
            ['btnMenuMute', 'btnLobbyMute', 'btnGameMute'].forEach((id) => {
                const el = document.getElementById(id);
                if (el) el.addEventListener('click', () => {
                    if (Cards.audio) Cards.audio.toggleMute();
                    this.updateMuteButtons();
                });
            });

            // Rules modals
            ['btnMenuRules', 'btnGameRules'].forEach((id) => {
                const el = document.getElementById(id);
                if (el) el.addEventListener('click', () => this.openModal('rulesModal'));
            });
            document.querySelectorAll('[data-close]').forEach((btn) => {
                btn.addEventListener('click', () => this.closeModal(btn.dataset.close));
            });

            // Menu segmented pickers
            this.bindSegmented('menuBoardPicker', (v) => { this.prefs.boardSize = v; });
            this.bindSegmented('menuThemePicker', (v) => {
                this.prefs.theme = v;
                this.applyCardThemeVars(v);
            });
            this.bindSegmented('menuRulePicker', (v) => {
                this.prefs.extraTurnOnMatch = v === 'bonus';
            });
            this.bindSegmented('botDiffPicker', (v) => { this.botDifficulty = v; });

            // Online actions
            document.getElementById('btnCreateRoom').addEventListener('click', () => this.createOnlineRoom());
            document.getElementById('btnJoinRoom').addEventListener('click', () => {
                const code = (document.getElementById('joinCodeInput').value || '').trim().toUpperCase();
                this.joinOnlineRoom(code);
            });
            document.getElementById('joinCodeInput').addEventListener('keydown', (e) => {
                if (e.key === 'Enter') {
                    const code = (e.target.value || '').trim().toUpperCase();
                    this.joinOnlineRoom(code);
                }
            });

            // Rejoin banner
            document.getElementById('btnRejoinLast').addEventListener('click', () => {
                const code = document.getElementById('rejoinCodeLabel').textContent.trim();
                if (code && code !== '------') this.joinOnlineRoom(code);
            });
            document.getElementById('btnDismissRejoin').addEventListener('click', () => this.clearLastSession());

            // Pass & Play
            document.getElementById('btnAddPassPlayer').addEventListener('click', () => {
                if (this.passNames.length >= 6) return;
                this.passNames.push(`Player ${this.passNames.length + 1}`);
                this.renderPassPlayerInputs();
            });
            document.getElementById('btnStartPassPlay').addEventListener('click', () => this.startPassAndPlay());

            // Solo vs Bot
            document.getElementById('btnStartBot').addEventListener('click', () => this.startSoloBot());

            // Lobby controls
            document.getElementById('btnLeaveLobby').addEventListener('click', () => this.leaveOnlineRoom());
            document.getElementById('btnCopyCode').addEventListener('click', () => this.copyText(this.roomCode, 'Room code copied!'));
            document.getElementById('btnCopyLink').addEventListener('click', () => {
                const url = `${window.location.origin}${window.location.pathname}?room=${this.roomCode}`;
                this.copyText(url, 'Invite link copied!');
            });

            this.bindSegmented('lobbyBoardPicker', (v) => this.sendLobbySetting({ boardSize: v }));
            this.bindSegmented('lobbyThemePicker', (v) => this.sendLobbySetting({ theme: v }));
            this.bindSegmented('lobbyRulePicker', (v) => this.sendLobbySetting({ extraTurnOnMatch: v === 'bonus' }));
            this.bindSegmented('lobbyTimerPicker', (v) => this.sendLobbySetting({ turnTimeSec: Number(v) }));

            document.getElementById('btnStartOnline').addEventListener('click', () => {
                if (!this.socket || !this.roomCode) return;
                this.socket.emit('md:startGame', { code: this.roomCode }, (res) => {
                    if (res && !res.ok && res.error) this.showToast(res.error);
                });
            });

            // Game screen & Game Over controls
            document.getElementById('btnExitGame').addEventListener('click', () => this.exitToMenu());
            document.getElementById('btnGameOverMenu').addEventListener('click', () => this.exitToMenu());
            document.getElementById('btnRematch').addEventListener('click', () => this.handleRematch());
            document.getElementById('btnBackToLobby').addEventListener('click', () => {
                if (this.mode === 'online' && this.socket && this.roomCode) {
                    this.socket.emit('md:backToLobby', { code: this.roomCode });
                }
            });
        }

        bindSegmented(containerId, onSelect) {
            const el = document.getElementById(containerId);
            if (!el) return;
            el.querySelectorAll('.seg-btn').forEach((btn) => {
                btn.addEventListener('click', () => {
                    if (btn.disabled) return;
                    el.querySelectorAll('.seg-btn').forEach((b) => b.classList.remove('active'));
                    btn.classList.add('active');
                    onSelect(btn.dataset.val);
                });
            });
        }

        setSegmentedValue(containerId, val) {
            const el = document.getElementById(containerId);
            if (!el) return;
            el.querySelectorAll('.seg-btn').forEach((b) => {
                b.classList.toggle('active', String(b.dataset.val) === String(val));
            });
        }

        showScreen(id) {
            document.querySelectorAll('.screen').forEach((s) => s.classList.remove('active'));
            const target = document.getElementById(id);
            if (target) target.classList.add('active');
        }

        openModal(id) {
            const el = document.getElementById(id);
            if (el) el.classList.remove('hidden');
        }

        closeModal(id) {
            const el = document.getElementById(id);
            if (el) el.classList.add('hidden');
        }

        showToast(msg) {
            const toast = document.getElementById('toast');
            if (!toast) return;
            toast.textContent = msg;
            toast.classList.remove('hidden');
            clearTimeout(this.toastTimer);
            this.toastTimer = setTimeout(() => toast.classList.add('hidden'), 2800);
        }

        updateMuteButtons() {
            const muted = Cards.audio ? Cards.audio.muted : false;
            const icon = muted ? '🔇' : '🔊';
            ['btnMenuMute', 'btnLobbyMute', 'btnGameMute'].forEach((id) => {
                const el = document.getElementById(id);
                if (el) el.textContent = icon;
            });
        }

        applyCardThemeVars(themeId) {
            const theme = Cards.getTheme(themeId);
            document.documentElement.style.setProperty('--card-back-grad', theme.backGrad);
            document.documentElement.style.setProperty('--card-back-border', theme.backBorder);
        }

        copyText(text, okMsg) {
            if (!text) return;
            if (navigator.clipboard && navigator.clipboard.writeText) {
                navigator.clipboard.writeText(text).then(() => this.showToast(okMsg)).catch(() => {
                    this.showToast(`Code: ${text}`);
                });
            } else {
                this.showToast(`Code: ${text}`);
            }
        }

        // ─── PASS & PLAY SETUP ──────────────────────────────────────────
        renderPassPlayerInputs() {
            const list = document.getElementById('passPlayerInputs');
            const addBtn = document.getElementById('btnAddPassPlayer');
            if (!list) return;
            list.innerHTML = '';
            this.passNames.forEach((name, idx) => {
                const row = document.createElement('div');
                row.className = 'pass-player-row';

                const dot = document.createElement('span');
                dot.className = 'pass-swatch';
                dot.style.background = Engine.PLAYER_COLORS[idx % Engine.PLAYER_COLORS.length];

                const input = document.createElement('input');
                input.type = 'text';
                input.maxLength = 18;
                input.value = name;
                input.placeholder = `Player ${idx + 1}`;
                input.addEventListener('input', () => {
                    this.passNames[idx] = input.value;
                });

                row.appendChild(dot);
                row.appendChild(input);

                if (this.passNames.length > 2) {
                    const rm = document.createElement('button');
                    rm.type = 'button';
                    rm.className = 'pass-remove-btn';
                    rm.textContent = '✕';
                    rm.title = 'Remove player';
                    rm.addEventListener('click', () => {
                        this.passNames.splice(idx, 1);
                        this.renderPassPlayerInputs();
                    });
                    row.appendChild(rm);
                }

                list.appendChild(row);
            });
            if (addBtn) addBtn.disabled = this.passNames.length >= 6;
        }

        startPassAndPlay() {
            this.clearLocalTimers();
            this.mode = 'pass';
            this.roomCode = null;
            this.winModalShown = false;
            const roster = this.passNames.map((n, i) => ({
                id: `local_${i}`,
                name: (n || '').trim() || `Player ${i + 1}`,
                color: Engine.PLAYER_COLORS[i % Engine.PLAYER_COLORS.length]
            }));
            this.localGame = Engine.createGame(roster, this.prefs);
            this.state = Engine.getPublicSnapshot(this.localGame);
            this.showScreen('gameScreen');
            this.closeModal('gameOverModal');
            this.renderGame();
        }

        startSoloBot() {
            this.clearLocalTimers();
            this.mode = 'bot';
            this.roomCode = null;
            this.winModalShown = false;
            const diffLabel = this.botDifficulty === 'hard' ? 'Hard' : this.botDifficulty === 'easy' ? 'Easy' : 'Normal';
            const roster = [
                { id: 'human', name: this.getPlayerName(), color: Engine.PLAYER_COLORS[0] },
                { id: 'bot', name: `Memory Bot (${diffLabel})`, isBot: true, botDifficulty: this.botDifficulty, color: Engine.PLAYER_COLORS[1] }
            ];
            this.localGame = Engine.createGame(roster, this.prefs);
            this.state = Engine.getPublicSnapshot(this.localGame);
            this.showScreen('gameScreen');
            this.closeModal('gameOverModal');
            this.renderGame();
        }

        clearLocalTimers() {
            if (this.localMismatchTimer) { clearTimeout(this.localMismatchTimer); this.localMismatchTimer = null; }
            if (this.localBotTimer) { clearTimeout(this.localBotTimer); this.localBotTimer = null; }
            if (this.turnTickTimer) { clearInterval(this.turnTickTimer); this.turnTickTimer = null; }
        }

        handleLocalFlip(cardIndex) {
            if (!this.localGame) return;
            const currentPlayer = this.localGame.players[this.localGame.currentTurn];
            if (this.mode === 'bot' && currentPlayer.isBot) return;

            this.executeLocalFlip(this.localGame.currentTurn, cardIndex);
        }

        executeLocalFlip(playerIndex, cardIndex) {
            if (!this.localGame) return;
            const res = Engine.flipCard(this.localGame, playerIndex, cardIndex);
            if (!res.ok) return;

            this.playOutcomeSound(res);
            this.state = Engine.getPublicSnapshot(this.localGame);
            this.renderGame();

            if (res.outcome === 'mismatch') {
                this.localMismatchTimer = setTimeout(() => {
                    this.localMismatchTimer = null;
                    if (!this.localGame) return;
                    Engine.resolveMismatch(this.localGame);
                    this.state = Engine.getPublicSnapshot(this.localGame);
                    this.renderGame();
                    this.maybeScheduleBotTurn();
                }, Engine.MISMATCH_REVEAL_MS);
            } else if (res.outcome !== 'win') {
                this.maybeScheduleBotTurn();
            }
        }

        maybeScheduleBotTurn() {
            if (this.mode !== 'bot' || !this.localGame || this.localGame.phase !== 'playing') return;
            const active = this.localGame.players[this.localGame.currentTurn];
            if (!active || !active.isBot) return;

            clearTimeout(this.localBotTimer);
            const delay = this.localGame.flippedIndices.length === 0 ? 680 : 620;
            this.localBotTimer = setTimeout(() => {
                this.localBotTimer = null;
                if (!this.localGame || this.localGame.phase !== 'playing') return;
                const move = Engine.chooseBotMove(this.localGame);
                if (move >= 0) {
                    this.executeLocalFlip(this.localGame.currentTurn, move);
                }
            }, delay);
        }

        // ─── SOCKET.IO ONLINE MULTIPLAYER ───────────────────────────────
        ensureSocket() {
            if (this.socket) return this.socket;
            if (typeof window.io !== 'function') {
                this.showToast('Socket.IO unavailable — try Pass & Play or Solo vs Bot.');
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

            this.socket.on('connect_error', () => {
                this.showToast('Unable to reach multiplayer server. Retrying…');
            });

            this.socket.on('md:error', (err) => {
                if (err && err.msg) this.showToast(err.msg);
            });

            this.socket.on('md:lobbyUpdate', (lobby) => {
                this.lobby = lobby;
                this.roomCode = lobby.code;
                this.hostToken = lobby.hostToken;
                if (lobby.status === 'lobby') {
                    this.renderLobby();
                }
            });

            this.socket.on('md:returnedToLobby', (data) => {
                if (data && data.lobby) {
                    this.lobby = data.lobby;
                    this.hostToken = data.lobby.hostToken;
                }
                this.state = null;
                this.winModalShown = false;
                this.closeModal('gameOverModal');
                this.showScreen('lobbyScreen');
                this.renderLobby();
            });

            this.socket.on('md:gameState', (payload) => {
                if (!payload || !payload.state) return;
                const prevEvent = this.state && this.state.lastEvent;
                this.roomCode = payload.code;
                this.hostToken = payload.hostToken;
                this.turnDeadline = payload.turnDeadline || null;
                this.state = payload.state;

                const nextEvent = this.state.lastEvent;
                const isNewEvent = nextEvent && (
                    !prevEvent ||
                    prevEvent.type !== nextEvent.type ||
                    prevEvent.text !== nextEvent.text ||
                    JSON.stringify(prevEvent.indices) !== JSON.stringify(nextEvent.indices)
                );
                if (isNewEvent) {
                    if (nextEvent.type === 'flip') this.playOutcomeSound({ outcome: 'first' });
                    else if (nextEvent.type === 'match') this.playOutcomeSound({ outcome: 'match', streak: nextEvent.streak });
                    else if (nextEvent.type === 'mismatch') this.playOutcomeSound({ outcome: 'mismatch' });
                    else if (nextEvent.type === 'win') this.playOutcomeSound({ outcome: 'win' });
                }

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
            sock.emit('md:createRoom', {
                name: this.getPlayerName(),
                playerToken: this.playerToken,
                settings: this.prefs
            }, (res) => {
                if (!res || !res.ok) {
                    this.showToast((res && res.error) || 'Could not create room.');
                    return;
                }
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
            if (code.length < 4) {
                this.showToast('Enter a valid 6-letter room code.');
                return;
            }
            const sock = this.ensureSocket();
            if (!sock) return;
            this.mode = 'online';
            sock.emit('md:joinRoom', {
                code,
                name: this.getPlayerName(),
                playerToken: this.playerToken
            }, (res) => {
                if (!res || !res.ok) {
                    this.showToast((res && res.error) || 'Could not join room.');
                    return;
                }
                this.roomCode = res.code;
                this.lobby = res.lobby;
                this.hostToken = res.lobby.hostToken;
                this.saveLastSession(res.code);
                if (res.lobby.status === 'lobby') {
                    this.showScreen('lobbyScreen');
                    this.renderLobby();
                }
                if (res.reconnected) this.showToast(`Reconnected to room ${res.code}!`);
            });
        }

        sendLobbySetting(partial) {
            if (this.mode !== 'online' || !this.socket || !this.roomCode) return;
            if (this.hostToken !== this.playerToken) return;
            this.socket.emit('md:updateSettings', { code: this.roomCode, settings: partial });
        }

        leaveOnlineRoom() {
            this.clearLocalTimers();
            if (this.socket && this.roomCode) {
                this.socket.emit('md:leaveRoom');
            }
            this.roomCode = null;
            this.lobby = null;
            this.state = null;
            this.clearLastSession();
            this.showScreen('menuScreen');
        }

        exitToMenu() {
            this.clearLocalTimers();
            this.closeModal('gameOverModal');
            if (this.mode === 'online') {
                this.leaveOnlineRoom();
                return;
            }
            this.localGame = null;
            this.state = null;
            this.showScreen('menuScreen');
        }

        handleRematch() {
            if (this.mode === 'online') {
                if (!this.socket || !this.roomCode) return;
                this.socket.emit('md:rematch', { code: this.roomCode });
            } else if (this.mode === 'pass') {
                this.startPassAndPlay();
            } else if (this.mode === 'bot') {
                this.startSoloBot();
            }
        }

        // ─── LOBBY RENDERING ────────────────────────────────────────────
        renderLobby() {
            if (!this.lobby) return;
            const isHost = this.lobby.hostToken === this.playerToken;
            document.getElementById('lobbyRoomCode').textContent = this.lobby.code;
            document.getElementById('lobbyPlayerCount').textContent = `${this.lobby.players.length} / 6`;

            const list = document.getElementById('lobbyPlayerList');
            list.innerHTML = this.lobby.players.map((p) => {
                const initial = (p.name || 'P').charAt(0).toUpperCase();
                const isMe = p.token === this.playerToken;
                return `
                  <li class="roster-item">
                    <div class="roster-left">
                      <span class="roster-avatar" style="background:${p.color}">${this.esc(initial)}</span>
                      <span class="roster-name">${this.esc(p.name)}${isMe ? ' (You)' : ''}</span>
                    </div>
                    <div class="roster-badges">
                      ${p.isHost ? '<span class="tag-host">HOST</span>' : ''}
                      ${!p.connected ? '<span class="tag-offline">OFFLINE</span>' : ''}
                    </div>
                  </li>
                `;
            }).join('');

            const connectedCount = this.lobby.players.filter((p) => p.connected).length;
            const waitHint = document.getElementById('lobbyWaitHint');
            waitHint.textContent = connectedCount < 2
                ? 'Share the room code — need at least 2 players to start.'
                : `${connectedCount} players ready! ${isHost ? 'Hit Start Match whenever you are ready.' : 'Waiting for host to start.'}`;

            // Sync settings pickers
            const s = this.lobby.settings;
            this.setSegmentedValue('lobbyBoardPicker', s.boardSize);
            this.setSegmentedValue('lobbyThemePicker', s.theme);
            this.setSegmentedValue('lobbyRulePicker', s.extraTurnOnMatch ? 'bonus' : 'alternate');
            this.setSegmentedValue('lobbyTimerPicker', String(s.turnTimeSec || 0));
            this.applyCardThemeVars(s.theme);

            document.querySelectorAll('#lobbySettingsPanel .seg-btn').forEach((btn) => {
                btn.disabled = !isHost;
            });
            document.getElementById('lobbySettingsNote').textContent = isHost ? 'You are Host' : 'Host controls';

            const startBtn = document.getElementById('btnStartOnline');
            const guestNote = document.getElementById('lobbyGuestNote');
            if (isHost) {
                startBtn.classList.remove('hidden');
                guestNote.classList.add('hidden');
                startBtn.disabled = connectedCount < 2;
                startBtn.textContent = connectedCount < 2
                    ? `Waiting for Friends (${connectedCount}/2+)`
                    : `Start Match (${connectedCount} Players)`;
            } else {
                startBtn.classList.add('hidden');
                guestNote.classList.remove('hidden');
            }
        }

        // ─── GAME RENDERING ─────────────────────────────────────────────
        isMyTurnNow() {
            if (!this.state || this.state.phase !== 'playing') return false;
            const active = this.state.players[this.state.currentTurn];
            if (!active) return false;
            if (this.mode === 'online') return active.id === this.playerToken;
            if (this.mode === 'bot') return !active.isBot;
            return true; // Pass & Play
        }

        renderGame() {
            const st = this.state;
            if (!st) return;

            this.applyCardThemeVars(st.settings.theme);
            const theme = Cards.getTheme(st.settings.theme);

            // Topbar room badge & progress
            const roomBadge = document.getElementById('gameRoomBadge');
            if (this.mode === 'online' && this.roomCode) {
                roomBadge.textContent = `ROOM: ${this.roomCode}`;
                roomBadge.classList.remove('hidden');
            } else {
                roomBadge.classList.add('hidden');
            }
            document.getElementById('pairsProgress').textContent = `${st.matchedPairs} / ${st.totalPairs} Pairs`;

            // Turn Banner
            const activePlayer = st.players[st.currentTurn] || st.players[0];
            const myTurn = this.isMyTurnNow();
            const banner = document.getElementById('turnBanner');
            banner.style.setProperty('--turn-color', activePlayer.color);
            banner.classList.toggle('is-my-turn', myTurn);

            const headline = document.getElementById('turnHeadline');
            const subline = document.getElementById('turnSubline');
            if (st.phase === 'finished') {
                headline.textContent = 'Match Complete!';
            } else if (this.mode === 'online') {
                headline.textContent = myTurn
                    ? 'YOUR TURN — Flip 2 cards!'
                    : `${activePlayer.name}'s Turn`;
            } else if (this.mode === 'bot') {
                headline.textContent = activePlayer.isBot
                    ? `${activePlayer.name} is thinking…`
                    : 'YOUR TURN — Flip 2 cards!';
            } else {
                headline.textContent = `${activePlayer.name}'s Turn`;
            }
            subline.textContent = (st.lastEvent && st.lastEvent.text) || 'Find matching pairs!';

            // Scoreboard Strip
            const strip = document.getElementById('scoreboardStrip');
            strip.innerHTML = st.players.map((p) => {
                const isAct = p.index === st.currentTurn && st.phase !== 'finished';
                const isMe = this.mode === 'online' && p.id === this.playerToken;
                const streakHtml = p.streak >= 2 ? `<span class="streak-tag">🔥${p.streak}×</span>` : '';
                const meta = !p.connected ? 'Offline' : (p.isBot ? 'Bot' : (isMe ? 'You' : `${p.turns} turns`));
                return `
                  <div class="score-chip ${isAct ? 'active-turn' : ''} ${!p.connected ? 'offline' : ''}" style="--pcolor:${p.color}">
                    <span class="chip-dot"></span>
                    <div class="chip-info">
                      <span class="chip-name">${this.esc(p.name)}${streakHtml}</span>
                      <span class="chip-meta">${meta}</span>
                    </div>
                    <span class="chip-score">${p.pairs}</span>
                  </div>
                `;
            }).join('');

            // Card Grid (reuse DOM nodes so CSS 3D flip transitions animate smoothly!)
            const grid = document.getElementById('cardGrid');
            grid.dataset.cols = String(st.cols);
            grid.dataset.rows = String(st.rows);

            if (grid.children.length !== st.cards.length) {
                grid.innerHTML = '';
                st.cards.forEach((c) => {
                    const btn = document.createElement('button');
                    btn.type = 'button';
                    btn.className = 'mem-card';
                    btn.dataset.index = String(c.index);
                    btn.innerHTML = `
                      <div class="mem-card-inner">
                        <div class="mem-face mem-back">
                          <span class="mem-back-mark">${theme.backMark}</span>
                        </div>
                        <div class="mem-face mem-front">
                          <div class="mem-front-glow"></div>
                          <span class="mem-symbol"></span>
                          <span class="mem-label"></span>
                          <span class="mem-owner-pip hidden"></span>
                        </div>
                      </div>
                    `;
                    btn.addEventListener('click', () => this.onCardClick(c.index));
                    grid.appendChild(btn);
                });
            }

            const mismatchSet = new Set(
                st.phase === 'resolving' ? st.flippedIndices : []
            );
            const justMatchedKey = (st.lastEvent && (st.lastEvent.type === 'match' || st.lastEvent.type === 'win'))
                ? `${st.turnNumber}_${(st.lastEvent.indices || []).join('_')}`
                : '';
            const justMatchedSet = new Set(
                justMatchedKey && justMatchedKey !== this.lastMatchedKey
                    ? (st.lastEvent.indices || [])
                    : []
            );
            if (justMatchedKey) this.lastMatchedKey = justMatchedKey;

            const canInteract = this.isMyTurnNow();

            st.cards.forEach((c, idx) => {
                const el = grid.children[idx];
                if (!el) return;
                const isUp = c.status === 'up';
                const isMatched = c.status === 'matched';

                el.classList.toggle('is-flipped', isUp);
                el.classList.toggle('is-matched', isMatched);
                el.classList.toggle('is-mismatch', mismatchSet.has(idx));
                if (justMatchedSet.has(idx)) {
                    el.classList.remove('just-matched');
                    void el.offsetWidth;
                    el.classList.add('just-matched');
                }

                el.disabled = !canInteract || c.status !== 'down';
                el.setAttribute('aria-label', c.status === 'down' ? `Face-down card ${idx + 1}` : `Revealed card ${idx + 1}`);

                const backMark = el.querySelector('.mem-back-mark');
                if (backMark) backMark.textContent = theme.backMark;

                const front = el.querySelector('.mem-front');
                const symEl = el.querySelector('.mem-symbol');
                const lblEl = el.querySelector('.mem-label');
                const pipEl = el.querySelector('.mem-owner-pip');

                if (c.pairId !== null && c.pairId !== undefined) {
                    const def = Cards.getCardDef(st.settings.theme, c.pairId);
                    if (def) {
                        front.style.setProperty('--card-tint', def.tint);
                        front.style.setProperty('--card-bg', def.bg);
                        symEl.textContent = def.symbol;
                        symEl.classList.toggle('is-text-sym', !!def.isText);
                        lblEl.textContent = def.label;
                    }
                }

                if (isMatched && c.matchedBy !== null && st.players[c.matchedBy]) {
                    const ownerColor = st.players[c.matchedBy].color;
                    el.style.setProperty('--matched-color', ownerColor);
                    pipEl.classList.remove('hidden');
                } else {
                    pipEl.classList.add('hidden');
                }
            });

            if (st.phase === 'finished' && !this.winModalShown) {
                this.winModalShown = true;
                setTimeout(() => this.showGameOverModal(), 450);
            }
        }

        onCardClick(cardIndex) {
            if (!this.isMyTurnNow()) return;
            if (this.mode === 'online') {
                if (!this.socket || !this.roomCode) return;
                this.socket.emit('md:flipCard', { code: this.roomCode, cardIndex });
            } else {
                this.handleLocalFlip(cardIndex);
            }
        }

        syncTurnTimerLoop() {
            const pill = document.getElementById('turnTimerPill');
            if (this.turnTickTimer) { clearInterval(this.turnTickTimer); this.turnTickTimer = null; }
            if (!pill) return;

            if (!this.turnDeadline || !this.state || this.state.phase !== 'playing') {
                pill.classList.add('hidden');
                return;
            }

            const tick = () => {
                const leftSec = Math.max(0, Math.ceil((this.turnDeadline - Date.now()) / 1000));
                pill.textContent = `⏱ ${leftSec}s`;
                pill.classList.remove('hidden');
                pill.classList.toggle('urgent', leftSec <= 5);
            };
            tick();
            this.turnTickTimer = setInterval(tick, 300);
        }

        showGameOverModal() {
            const st = this.state;
            if (!st) return;
            const winners = st.winnerIndices.map((i) => st.players[i]);
            const titleEl = document.getElementById('winTitle');
            const subEl = document.getElementById('winSub');

            if (winners.length === 1) {
                titleEl.textContent = `${winners[0].name} Wins!`;
                subEl.textContent = `Matched ${winners[0].pairs} of ${st.totalPairs} pairs.`;
            } else {
                titleEl.textContent = `It's a Tie!`;
                subEl.textContent = `${winners.map((w) => w.name).join(' & ')} tied with ${winners[0].pairs} pairs each.`;
            }

            const ranked = st.players.slice().sort((a, b) => b.pairs - a.pairs || b.bestStreak - a.bestStreak);
            const winSet = new Set(st.winnerIndices);
            document.getElementById('standingsTable').innerHTML = ranked.map((p, idx) => {
                const acc = p.turns > 0 ? Math.round((p.pairs / p.turns) * 100) : 0;
                return `
                  <div class="standing-row ${winSet.has(p.index) ? 'winner' : ''}">
                    <span class="standing-rank">#${idx + 1}</span>
                    <span class="chip-dot" style="background:${p.color}"></span>
                    <div class="standing-main">
                      <div class="standing-name">${this.esc(p.name)}</div>
                      <div class="standing-stats">${acc}% accuracy • Best streak ${p.bestStreak}×</div>
                    </div>
                    <span class="standing-pairs">${p.pairs}p</span>
                  </div>
                `;
            }).join('');

            const isOnline = this.mode === 'online';
            const isHost = !isOnline || this.hostToken === this.playerToken;
            document.getElementById('btnRematch').classList.toggle('hidden', !isHost);
            document.getElementById('btnBackToLobby').classList.toggle('hidden', !(isOnline && isHost));
            document.getElementById('guestRematchNote').classList.toggle('hidden', isHost);

            this.openModal('gameOverModal');
        }

        playOutcomeSound(res) {
            if (!Cards.audio || !res) return;
            if (res.outcome === 'first') Cards.audio.flip();
            else if (res.outcome === 'match') Cards.audio.match(res.streak);
            else if (res.outcome === 'mismatch') Cards.audio.mismatch();
            else if (res.outcome === 'win') Cards.audio.win();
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
        window.flipMatchApp = new FlipMatchApp();
    });
})();
