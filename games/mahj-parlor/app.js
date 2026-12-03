/**
 * Mahj Parlor — Client Controller (Online Multiplayer + Solo Practice)
 */
(function () {
    'use strict';

    const E = window.MahjEngine;
    const T = window.MahjTiles;

    class MahjParlorApp {
        constructor() {
            this.mode = null; // 'online' | 'solo'
            this.socket = null;
            this.playerToken = this.loadOrCreatePlayerToken();
            this.roomCode = null;
            this.hostToken = null;
            this.lastSyncedLobbyTheme = null;
            this.lobbyState = null;

            // Solo local game instance
            this.soloGame = null;
            this.soloTimer = null;

            // Current sanitized state view (identical shape for online & solo!)
            this.state = null;
            this.claimTimeoutMs = 30000;
            this.holdDurationMs = 30000;
            this.claimTickTimer = null;
            this.soloHoldTimer = null;

            // UI state
            this.themeId = localStorage.getItem('mahj_theme') || 'porcelain';
            this.lastSyncedLobbyTheme = null;
            this.sortMode = 'suit'; // 'suit' | 'rank' | 'custom'
            this.customOrder = [];  // array of tile uids when manually arranged via drag-and-drop
            this.dragState = null;  // active pointer drag-and-drop state
            this.selectedUids = []; // 1 tile in play_discard, up to 3 in charleston/courtesy
            this.blindCount = 0;
            this.pinnedPatternId = null; // Explicitly committed pattern ID — NEVER auto-swaps!
            this.pivotPatternIds = [];   // Pro mode: up to 2 manually chosen pivot lines
            this.proCallMenuOpen = false; // Pro mode: manual Call Tile chooser (Pong/Kong/Quint/Mahjong)
            this.showOffPinClaims = false; // Beginner mode: unlocked when player taps Hold / Other Calls
            this.cardFilter = 'ALL';
            this.lastPhaseKey = '';
            this.lastDiscardCount = 0;
            this.roundOverShownKey = '';

            // Menu selections
            this.createSeats = 4;
            this.quickSeats = 2;
            this.soloSeats = 4;

            this.init();
        }

        loadOrCreatePlayerToken() {
            let tok = localStorage.getItem('mahj_player_token');
            if (!tok || tok.length < 10) {
                const bytes = new Uint8Array(12);
                if (window.crypto && window.crypto.getRandomValues) {
                    window.crypto.getRandomValues(bytes);
                } else {
                    for (let i = 0; i < bytes.length; i++) bytes[i] = Math.floor(Math.random() * 256);
                }
                tok = 'mp_' + Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');
                localStorage.setItem('mahj_player_token', tok);
            }
            return tok;
        }

        saveLastSession(code) {
            if (!code) return;
            try {
                localStorage.setItem('mahj_last_session', JSON.stringify({
                    code: code.toUpperCase(),
                    playerName: this.getPlayerName(),
                    savedAt: Date.now()
                }));
            } catch (e) {}
        }

        clearLastSession() {
            try { localStorage.removeItem('mahj_last_session'); } catch (e) {}
            const banner = document.getElementById('rejoinBanner');
            if (banner) banner.classList.add('hidden');
        }

        checkLastSessionBanner() {
            const banner = document.getElementById('rejoinBanner');
            if (!banner) return;
            try {
                const raw = localStorage.getItem('mahj_last_session');
                if (!raw) { banner.classList.add('hidden'); return; }
                const sess = JSON.parse(raw);
                // Show banner if saved within last 15 minutes
                if (sess && sess.code && (Date.now() - sess.savedAt) < 15 * 60 * 1000) {
                    document.getElementById('rejoinCodeLabel').textContent = sess.code;
                    banner.classList.remove('hidden');
                    return;
                }
            } catch (e) {}
            banner.classList.add('hidden');
        }

        isHost() {
            return !!(this.hostToken && this.playerToken && this.hostToken === this.playerToken);
        }

        init() {
            this.loadPlayerName();
            this.renderHeroTiles();
            this.renderMenuThemes();
            this.applyTheme(this.themeId);
            this.bindUIEvents();
            this.updateMuteButton();
            this.checkLastSessionBanner();

            // Check ?room=CODE invite parameter
            const params = new URLSearchParams(window.location.search);
            const inviteCode = params.get('room');
            if (inviteCode && inviteCode.trim().length >= 4) {
                document.getElementById('joinCodeInput').value = inviteCode.trim().toUpperCase();
                this.showToast(`Room code ${inviteCode.trim().toUpperCase()} ready — click Join / Reconnect!`);
            }
        }

        loadPlayerName() {
            let name = localStorage.getItem('mahj_player_name') || '';
            if (!name) {
                try {
                    const userData = localStorage.getItem('user_data');
                    if (userData) {
                        const parsed = JSON.parse(userData);
                        if (parsed && parsed.username) name = parsed.username;
                    }
                } catch (e) {}
            }
            document.getElementById('playerNameInput').value = name || '';
        }

        getPlayerName() {
            const val = document.getElementById('playerNameInput').value.trim();
            const name = val || 'Parlor Player';
            localStorage.setItem('mahj_player_name', name);
            return name;
        }

        showScreen(id) {
            document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
            const el = document.getElementById(id);
            if (el) el.classList.add('active');
        }

        showToast(msg) {
            const toast = document.getElementById('toast');
            toast.textContent = msg;
            toast.classList.remove('hidden');
            clearTimeout(this._toastTimer);
            this._toastTimer = setTimeout(() => toast.classList.add('hidden'), 3000);
        }

        renderHeroTiles() {
            const codes = ['2D', 'DW', '2B', '6C', 'FL', 'JK'];
            document.getElementById('heroTiles').innerHTML = codes.map(c =>
                `<div class="tile-card">${T.renderTileSVG(c, this.themeId)}</div>`
            ).join('');
        }

        renderThemeGalleryInto(containerEl, closeModalOnPick) {
            if (!containerEl) return;
            const previewCodes = ['1D', '1B', 'FL', 'JK'];
            containerEl.innerHTML = Object.values(T.TILE_THEMES).map(th => {
                const isAct = th.id === this.themeId;
                const tilesHtml = previewCodes.map(c =>
                    `<div class="theme-preview-tile">${T.renderTileSVG(c, th.id)}</div>`
                ).join('') + `<div class="theme-preview-tile">${T.renderTileBackSVG(th.id)}</div>`;
                return `
                    <button class="theme-card ${isAct ? 'active' : ''}" data-theme="${th.id}">
                        <div class="theme-card-head">
                            <span class="theme-card-title">${this.esc(th.name)}</span>
                            ${isAct ? '<span class="theme-card-active">Active</span>' : ''}
                        </div>
                        <div class="theme-card-sub">${this.esc(th.tagline || '')}</div>
                        <div class="theme-preview-strip" style="background:${th.tableBg}">
                            ${tilesHtml}
                        </div>
                    </button>
                `;
            }).join('');
            containerEl.querySelectorAll('.theme-card').forEach(btn => {
                btn.addEventListener('click', () => {
                    this.applyTheme(btn.dataset.theme);
                    this.showToast(`Tile Set: ${T.TILE_THEMES[btn.dataset.theme].name}`);
                    if (closeModalOnPick) this.closeModal('themeModal');
                });
            });
        }

        renderMenuThemes() {
            this.renderThemeGalleryInto(document.getElementById('menuThemePicker'), false);
            this.renderThemeGalleryInto(document.getElementById('modalThemePicker'), true);
        }

        applyTheme(themeId) {
            if (!T.TILE_THEMES[themeId]) themeId = 'porcelain';
            this.themeId = themeId;
            localStorage.setItem('mahj_theme', themeId);
            const felt = document.getElementById('tableFelt');
            if (felt) felt.style.background = T.TILE_THEMES[themeId].tableBg;
            this.renderHeroTiles();
            this.renderMenuThemes();
            if (this.state) this.renderGame();
        }

        openThemeModal() {
            this.renderThemeGalleryInto(document.getElementById('modalThemePicker'), true);
            this.openModal('themeModal');
        }

        updateMuteButton() {
            document.getElementById('btnMute').textContent = T.audio.muted ? '🔇' : '🔊';
        }

        // ─── EVENT BINDINGS ─────────────────────────────────────────────────
        bindUIEvents() {
            // Segmented seat pickers on menu
            this.bindSeatPicker('createSeatPicker', v => { this.createSeats = v; });
            this.bindSeatPicker('quickSeatPicker', v => { this.quickSeats = v; });
            this.bindSeatPicker('soloSeatPicker', v => { this.soloSeats = v; });

            document.getElementById('btnCreateRoom').addEventListener('click', () => this.createOnlineRoom());
            document.getElementById('btnJoinRoom').addEventListener('click', () => this.joinOnlineRoom());
            document.getElementById('btnRejoinLast').addEventListener('click', () => {
                const code = document.getElementById('rejoinCodeLabel').textContent.trim();
                if (code && code.length >= 4) this.joinOnlineRoom(code);
            });
            document.getElementById('btnDismissRejoin').addEventListener('click', () => this.clearLastSession());
            document.getElementById('hudRoomChip').addEventListener('click', () => {
                if (this.mode === 'online' && this.roomCode) this.copyInviteLink();
            });
            document.getElementById('joinCodeInput').addEventListener('keydown', e => {
                if (e.key === 'Enter') this.joinOnlineRoom();
            });
            document.getElementById('btnQuickMatch').addEventListener('click', () => this.quickMatchOnline());
            document.getElementById('btnStartSolo').addEventListener('click', () => this.startSoloGame());

            // Lobby controls
            document.getElementById('btnLeaveLobby').addEventListener('click', () => this.leaveGame());
            document.getElementById('btnCopyCode').addEventListener('click', () => this.copyInviteLink());
            document.getElementById('btnStartOnlineGame').addEventListener('click', () => {
                if (this.socket) this.socket.emit('mahj:startGame');
            });

            this.bindSeatPicker('lobbySeatPicker', v => this.emitLobbySetting({ targetSeats: v }));
            document.getElementById('lobbyFillBots').addEventListener('change', e => {
                this.emitLobbySetting({ fillWithBots: e.target.checked });
            });
            document.getElementById('lobbyCharlestonSelect').addEventListener('change', e => {
                this.emitLobbySetting({ charlestonMode: e.target.value });
            });
            document.getElementById('lobbyHoldTimerSelect').addEventListener('change', e => {
                this.emitLobbySetting({ holdTimerMode: e.target.value });
            });
            document.getElementById('lobbyAssistModeSelect').addEventListener('change', e => {
                this.emitLobbySetting({ assistMode: e.target.value });
            });
            document.getElementById('lobbyBotDiffSelect').addEventListener('change', e => {
                this.emitLobbySetting({ botDifficulty: e.target.value });
            });
            document.getElementById('lobbyTileThemeSelect').addEventListener('change', e => {
                this.emitLobbySetting({ tileTheme: e.target.value });
            });
            document.getElementById('lobbyBlanksSelect').addEventListener('change', e => {
                this.emitLobbySetting({ blankCount: Number(e.target.value) });
            });

            // Top bar & Modals
            document.getElementById('btnExitGame').addEventListener('click', () => this.leaveGame());
            document.getElementById('btnMenuRules').addEventListener('click', () => this.openModal('rulesModal'));
            document.getElementById('btnGameRules').addEventListener('click', () => this.openModal('rulesModal'));
            document.getElementById('btnMenuCard').addEventListener('click', () => this.openCardModal());
            document.getElementById('btnOpenCard').addEventListener('click', () => this.openCardModal());
            document.getElementById('btnOpenCardFromStrip').addEventListener('click', () => this.openCardModal());
            document.getElementById('btnFairness').addEventListener('click', () => this.openFairnessModal());
            document.getElementById('btnVerifyRoundFairness').addEventListener('click', () => {
                this.closeModal('roundOverModal');
                this.openFairnessModal();
            });
            document.getElementById('btnCycleTheme').addEventListener('click', () => this.openThemeModal());
            document.getElementById('btnMute').addEventListener('click', () => {
                T.audio.toggleMute();
                this.updateMuteButton();
            });

            // Close modal buttons & backdrop click
            document.querySelectorAll('[data-close]').forEach(btn => {
                btn.addEventListener('click', () => this.closeModal(btn.dataset.close));
            });
            document.querySelectorAll('.modal-overlay').forEach(ov => {
                ov.addEventListener('click', e => {
                    if (e.target === ov) ov.classList.add('hidden');
                });
            });

            // Rack & Pinned Line controls
            document.getElementById('btnUnpinLine').addEventListener('click', () => {
                this.pinnedPatternId = null;
                this.renderGame();
                this.showToast('Unpinned line — tap Pin on any Best Line or from the 2026 Card.');
            });
            document.getElementById('btnManualHold').addEventListener('click', () => this.toggleManualHold());
            document.getElementById('btnSortSuit').addEventListener('click', () => {
                this.sortMode = 'suit';
                this.customOrder = [];
                this.renderGame();
            });
            document.getElementById('btnSortRank').addEventListener('click', () => {
                this.sortMode = 'rank';
                this.customOrder = [];
                this.renderGame();
            });
            document.getElementById('btnDiscardSelected').addEventListener('click', () => this.discardSelectedTile());
            document.getElementById('btnDeclareMahjong').addEventListener('click', () => this.declareMahjong());
            document.getElementById('btnJokerSwap').addEventListener('click', () => this.performFirstJokerSwap());
            document.getElementById('btnInspectTable').addEventListener('click', () => this.closeModal('roundOverModal'));
            document.getElementById('btnNextRound').addEventListener('click', () => this.requestNextRound());

            // Emotes
            document.querySelectorAll('.emote-btn').forEach(btn => {
                btn.addEventListener('click', () => {
                    const text = btn.dataset.emote;
                    if (this.mode === 'online' && this.socket) {
                        this.socket.emit('mahj:emote', { text });
                    } else {
                        this.showToast(`You: ${text}`);
                    }
                });
            });
        }

        bindSeatPicker(id, onChange) {
            const el = document.getElementById(id);
            if (!el) return;
            el.querySelectorAll('.seg-btn').forEach(btn => {
                btn.addEventListener('click', () => {
                    el.querySelectorAll('.seg-btn').forEach(b => b.classList.remove('active'));
                    btn.classList.add('active');
                    onChange(Number(btn.dataset.seats));
                });
            });
        }

        openModal(id) {
            document.getElementById(id).classList.remove('hidden');
        }
        closeModal(id) {
            document.getElementById(id).classList.add('hidden');
        }

        // ─── SOCKET.IO ONLINE MULTIPLAYER ───────────────────────────────────
        ensureSocket() {
            if (this.socket) return this.socket;
            if (typeof window.io !== 'function') {
                this.showToast('Socket.IO failed to load — try Solo mode or refresh.');
                return null;
            }
            const isLocal = window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';
            const host = isLocal
                ? 'http://localhost:3001'
                : (window.SOCKET_SERVER_URL ||
                    (window.location.origin.includes('zecrugames.com') ? window.location.origin : 'https://www.zecrugames.com'));

            this.socket = window.io(host, {
                transports: ['websocket', 'polling'],
                timeout: 10000,
                reconnection: true,
                reconnectionDelay: 1000,
                reconnectionAttempts: Infinity
            });

            this.socket.on('connect', () => {
                // Automatic silent reconnect if we were already in an online room when the connection dropped!
                if (this.mode === 'online' && this.roomCode) {
                    this.socket.emit('mahj:reconnect', {
                        code: this.roomCode,
                        playerName: this.getPlayerName(),
                        playerToken: this.playerToken
                    }, (res) => {
                        if (res && res.ok) {
                            if (res.myToken) {
                                this.playerToken = res.myToken;
                                localStorage.setItem('mahj_player_token', res.myToken);
                            }
                            this.showToast(`Reconnected to Table ${this.roomCode}!`);
                        }
                    });
                }
            });

            this.socket.on('disconnect', () => {
                if (this.mode === 'online' && this.roomCode) {
                    this.showToast(`Connection lost — reconnecting to Table ${this.roomCode}...`);
                }
            });

            this.socket.on('connect_error', () => {
                this.showToast('Unable to reach multiplayer server. Try Solo Practice or check connection.');
            });

            this.socket.on('mahj:error', (err) => {
                this.showToast((err && err.error) || 'Action could not be completed.');
            });

            this.socket.on('mahj:roomJoined', (lobby) => {
                this.mode = 'online';
                this.roomCode = lobby.code;
                this.hostToken = lobby.hostToken || lobby.hostId;
                if (lobby.myToken) {
                    this.playerToken = lobby.myToken;
                    localStorage.setItem('mahj_player_token', lobby.myToken);
                }
                this.saveLastSession(lobby.code);
                this.roundOverShownKey = '';
                this.lobbyState = lobby;
                this.syncLobbyTileTheme(lobby.settings && lobby.settings.tileTheme, false);
                this.renderLobby();
                this.showScreen('lobbyScreen');
                if (lobby.reconnected) {
                    this.showToast(`Reconnected to Table ${lobby.code}${this.isHost() ? ' (Host restored!)' : ''}`);
                }
            });

            this.socket.on('mahj:lobbyUpdate', (lobby) => {
                this.lobbyState = lobby;
                this.hostToken = lobby.hostToken || lobby.hostId;
                this.syncLobbyTileTheme(lobby.settings && lobby.settings.tileTheme, true);
                this.renderLobby();
            });

            this.socket.on('mahj:state', (payload) => {
                this.mode = 'online';
                this.roomCode = payload.roomCode;
                this.hostToken = payload.hostToken || payload.hostId;
                if (payload.myToken) {
                    this.playerToken = payload.myToken;
                    localStorage.setItem('mahj_player_token', payload.myToken);
                }
                this.saveLastSession(payload.roomCode);
                if (payload.settings && payload.settings.tileTheme && !this.lastSyncedLobbyTheme) {
                    this.syncLobbyTileTheme(payload.settings.tileTheme, false);
                }
                this.claimTimeoutMs = typeof payload.claimTimeoutMs === 'number' ? payload.claimTimeoutMs : 30000;
                this.holdDurationMs = typeof payload.holdDurationMs === 'number' ? payload.holdDurationMs : 30000;
                this.onStateReceived(payload.state);
            });

            this.socket.on('mahj:emote', (data) => {
                this.showToast(`${data.name}: ${data.text}`);
            });

            return this.socket;
        }

        syncLobbyTileTheme(lobbyThemeId, announce) {
            if (!lobbyThemeId || !T.TILE_THEMES[lobbyThemeId]) return;
            if (this.lastSyncedLobbyTheme === lobbyThemeId) return;
            this.lastSyncedLobbyTheme = lobbyThemeId;
            this.applyTheme(lobbyThemeId);
            if (announce) {
                this.showToast(`Lobby Tile Set equipped: ${T.TILE_THEMES[lobbyThemeId].name}`);
            }
        }

        createOnlineRoom() {
            const sock = this.ensureSocket();
            if (!sock) return;
            this.lastSyncedLobbyTheme = null;
            sock.emit('mahj:createRoom', {
                playerName: this.getPlayerName(),
                playerToken: this.playerToken,
                targetSeats: this.createSeats,
                fillWithBots: document.getElementById('createFillBots').checked,
                charlestonMode: 'full',
                holdTimerMode: document.getElementById('createHoldTimerSelect').value,
                assistMode: document.getElementById('createAssistModeSelect').value,
                botDifficulty: document.getElementById('createBotDiffSelect').value,
                blankCount: Number(document.getElementById('createBlanksSelect').value) || 0,
                tileTheme: this.themeId,
                isPublic: false
            });
        }

        joinOnlineRoom(explicitCode) {
            const code = String(explicitCode || document.getElementById('joinCodeInput').value || '').trim().toUpperCase();
            if (code.length < 4) {
                this.showToast('Enter a valid 6-letter room code.');
                return;
            }
            const sock = this.ensureSocket();
            if (!sock) return;
            sock.emit('mahj:joinRoom', {
                code,
                playerName: this.getPlayerName(),
                playerToken: this.playerToken
            }, (res) => {
                if (res && res.ok && res.reconnected) {
                    if (res.myToken) {
                        this.playerToken = res.myToken;
                        localStorage.setItem('mahj_player_token', res.myToken);
                    }
                    this.showToast(`Reconnected to Table ${code}${res.isHost ? ' — Host controls restored!' : '!'}`);
                } else if (res && !res.ok && explicitCode) {
                    this.clearLastSession();
                }
            });
        }

        quickMatchOnline() {
            const sock = this.ensureSocket();
            if (!sock) return;
            this.lastSyncedLobbyTheme = null;
            sock.emit('mahj:quickMatch', {
                playerName: this.getPlayerName(),
                playerToken: this.playerToken,
                targetSeats: this.quickSeats,
                tileTheme: this.themeId
            });
        }

        emitLobbySetting(patch) {
            if (this.socket && this.lobbyState && this.isHost()) {
                this.socket.emit('mahj:updateSettings', patch);
            }
        }

        copyInviteLink() {
            if (!this.roomCode) return;
            const url = `${window.location.origin}${window.location.pathname}?room=${this.roomCode}`;
            if (navigator.clipboard && navigator.clipboard.writeText) {
                navigator.clipboard.writeText(url).then(() => {
                    this.showToast(`Copied invite link for table ${this.roomCode}!`);
                }).catch(() => {
                    this.showToast(`Room Code: ${this.roomCode}`);
                });
            } else {
                this.showToast(`Room Code: ${this.roomCode}`);
            }
        }

        renderLobby() {
            const lobby = this.lobbyState;
            if (!lobby) return;
            const isHost = this.isHost();

            document.getElementById('lobbyCodeDisplay').textContent = lobby.code;
            document.getElementById('lobbyTitle').textContent = lobby.isPublic
                ? `Quick Match Table (${lobby.settings.targetSeats}P)`
                : 'Private Parlor Table';

            const target = lobby.settings.targetSeats;
            const humans = lobby.players.length;
            const fillBots = lobby.settings.fillWithBots;
            const lobbyTheme = T.TILE_THEMES[lobby.settings.tileTheme] || T.TILE_THEMES.porcelain;

            // Update Lobby-Wide Equipped Tile Set Banner (visible to everyone in the lobby!)
            const nameEl = document.getElementById('lobbyThemeName');
            const prevEl = document.getElementById('lobbyThemePreview');
            if (nameEl) nameEl.textContent = lobbyTheme.name;
            if (prevEl) {
                prevEl.style.background = lobbyTheme.tableBg;
                prevEl.innerHTML = ['1D', '1B', 'FL', 'JK'].map(c =>
                    `<div class="theme-preview-tile">${T.renderTileSVG(c, lobbyTheme.id)}</div>`
                ).join('') + `<div class="theme-preview-tile">${T.renderTileBackSVG(lobbyTheme.id)}</div>`;
            }

            document.getElementById('lobbySubtitle').textContent = fillBots
                ? `${humans} human player(s) seated • Empty seats will be filled with Fair AI Bots`
                : `${humans} / ${target} players seated`;

            // Render seat cards
            const seatsEl = document.getElementById('lobbySeats');
            let html = '';
            let botIdx = 0;
            for (let i = 0; i < target; i++) {
                const p = lobby.players[i];
                if (p) {
                    const tagText = p.connected === false
                        ? (p.isHost ? 'HOST • REJOINING' : 'REJOINING')
                        : (p.isHost ? 'HOST' : 'READY');
                    html += `<div class="lobby-seat filled">
                        <span class="seat-name">${this.esc(p.name)}</span>
                        <span class="seat-tag">${tagText}</span>
                    </div>`;
                } else if (fillBots) {
                    html += `<div class="lobby-seat bot">
                        <span class="seat-name">${E.BOT_NAMES[botIdx++ % E.BOT_NAMES.length]}</span>
                        <span class="seat-tag">FAIR AI</span>
                    </div>`;
                } else {
                    html += `<div class="lobby-seat">
                        <span class="seat-name" style="opacity:0.5">Open Seat ${i + 1}</span>
                        <span class="seat-tag">WAITING</span>
                    </div>`;
                }
            }
            seatsEl.innerHTML = html;

            // Host settings panel
            const hostPanel = document.getElementById('hostSettingsPanel');
            hostPanel.classList.toggle('hidden', !isHost);
            if (isHost) {
                document.querySelectorAll('#lobbySeatPicker .seg-btn').forEach(b => {
                    b.classList.toggle('active', Number(b.dataset.seats) === target);
                });
                document.getElementById('lobbyFillBots').checked = fillBots;
                document.getElementById('lobbyCharlestonSelect').value = lobby.settings.charlestonMode;
                document.getElementById('lobbyHoldTimerSelect').value = lobby.settings.holdTimerMode || '30s';
                document.getElementById('lobbyAssistModeSelect').value = lobby.settings.assistMode || 'beginner';
                document.getElementById('lobbyBotDiffSelect').value = lobby.settings.botDifficulty || 'normal';
                document.getElementById('lobbyTileThemeSelect').value = lobby.settings.tileTheme || 'porcelain';
                document.getElementById('lobbyBlanksSelect').value = String(lobby.settings.blankCount || 0);
            }

            const canStart = isHost && (fillBots ? (target >= 2) : (humans >= 2));
            document.getElementById('btnStartOnlineGame').classList.toggle('hidden', !canStart);
            document.getElementById('lobbyReadyHint').textContent = canStart
                ? 'Ready to deal! Share the code for more friends or click Deal Tiles now.'
                : (isHost
                    ? 'Invite at least 1 more player — or check "Fill empty seats with AI Bots" to start now.'
                    : 'Waiting for the host to deal the tiles...');
        }

        // ─── SOLO PRACTICE ENGINE ───────────────────────────────────────────
        startSoloGame() {
            this.mode = 'solo';
            this.roomCode = null;
            this.pinnedPatternId = null;
            this.pivotPatternIds = [];
            this.proCallMenuOpen = false;
            this.customOrder = [];
            this.sortMode = 'suit';
            this.roundOverShownKey = '';
            clearTimeout(this.soloTimer);

            const seatCount = this.soloSeats;
            const charlestonMode = document.getElementById('soloCharlestonSelect').value;
            const holdTimerMode = document.getElementById('soloHoldTimerSelect').value;
            const assistMode = document.getElementById('soloAssistModeSelect').value;
            const botDifficulty = document.getElementById('soloBotDiffSelect').value;
            const blankCount = Number(document.getElementById('soloBlanksSelect').value) || 0;
            this.holdDurationMs = holdTimerMode === 'off' ? 0 : 30000;
            this.claimTimeoutMs = holdTimerMode === 'off' ? 0 : (holdTimerMode === '12s' ? 12000 : 30000);
            const players = [{ id: 'human_0', name: this.getPlayerName(), isBot: false }];
            for (let i = 1; i < seatCount; i++) {
                players.push({
                    id: `solo_bot_${i}`,
                    name: E.BOT_NAMES[(i - 1) % E.BOT_NAMES.length],
                    isBot: true
                });
            }

            this.soloGame = new E.MahjGame({ players, charlestonMode, holdTimerMode, assistMode, botDifficulty, blankCount, roundNumber: 1 });
            T.audio.playShuffle();
            this.syncSoloView();
        }

        syncSoloView() {
            if (!this.soloGame) return;
            try {
                this.onStateReceived(this.soloGame.getViewForPlayer(0));
            } finally {
                this.scheduleSoloBots();
            }
        }

        scheduleSoloBots() {
            clearTimeout(this.soloTimer);
            clearTimeout(this.soloHoldTimer);
            const g = this.soloGame;
            if (!g || g.phase === 'round_over') return;

            // Respect active Hold in Solo Practice!
            if (g.tableHold) {
                if (g.holdTimerMode !== 'off') {
                    const remaining = Math.max(250, 30000 - (Date.now() - g.tableHold.heldAt));
                    this.soloHoldTimer = setTimeout(() => {
                        if (!this.soloGame || !this.soloGame.tableHold) return;
                        this.soloGame.releaseHold(null);
                        this.syncSoloView();
                    }, remaining);
                }
                return;
            }

            // If in claim_window and timed, schedule auto-expire (30s or 12s, or 30s when held)
            if (g.phase === 'claim_window' && g.pendingDiscard && g.holdTimerMode !== 'off') {
                const isHeld = g.pendingDiscard.heldBy !== null;
                const dur = isHeld ? 30000 : (g.holdTimerMode === '12s' ? 12000 : 30000);
                const start = isHeld ? g.pendingDiscard.heldAt : g.pendingDiscard.openedAt;
                const remaining = Math.max(250, dur - (Date.now() - start));
                this.soloHoldTimer = setTimeout(() => {
                    if (!this.soloGame || this.soloGame.phase !== 'claim_window') return;
                    this.soloGame.forceExpireClaimWindow();
                    this.syncSoloView();
                }, remaining);
            }

            let botNeedsTurn = false;
            if (g.phase === 'charleston') {
                for (let s = 1; s < g.seatCount; s++) {
                    if (g.charlestonSubmissions[s] === undefined) { botNeedsTurn = true; break; }
                }
            } else if (g.phase === 'claim_window' && g.pendingDiscard) {
                for (const sStr of Object.keys(g.pendingDiscard.eligible)) {
                    const s = Number(sStr);
                    if (g.players[s].isBot && !g.pendingDiscard.responses[s]) { botNeedsTurn = true; break; }
                }
            } else if ((g.phase === 'play_draw' || g.phase === 'play_discard') && g.players[g.currentTurn].isBot) {
                botNeedsTurn = true;
            }

            if (botNeedsTurn) {
                this.soloTimer = setTimeout(() => {
                    if (!this.soloGame) return;
                    const acted = this.soloGame.stepBots();
                    if (acted) this.syncSoloView();
                }, 620);
            }
        }

        leaveGame() {
            clearTimeout(this.soloTimer);
            clearTimeout(this.soloHoldTimer);
            clearInterval(this.claimTickTimer);
            this.soloGame = null;
            this.state = null;
            this.mode = null;
            this.roomCode = null;
            this.hostToken = null;
            this.lastSyncedLobbyTheme = null;
            this.selectedUids = [];
            this.blindCount = 0;
            this.pinnedPatternId = null;
            this.pivotPatternIds = [];
            this.proCallMenuOpen = false;
            this.customOrder = [];
            this.sortMode = 'suit';
            this.roundOverShownKey = '';
            this.clearLastSession();
            if (this.socket) {
                this.socket.emit('mahj:leaveRoom');
            }
            this.closeModal('roundOverModal');
            this.closeModal('cardModal');
            this.closeModal('fairnessModal');
            this.showScreen('menuScreen');
        }

        // ─── STATE UPDATE HANDLER ───────────────────────────────────────────
        onStateReceived(nextState) {
            const prev = this.state;
            this.state = nextState;

            // Play subtle audio feedback on state transitions
            if (prev) {
                if (nextState.discards.length > this.lastDiscardCount) {
                    T.audio.playTileClick(860);
                } else if (nextState.phase === 'round_over' && prev.phase !== 'round_over') {
                    if (nextState.winner) T.audio.playMahjongFanfare();
                } else if (nextState.phase === 'claim_window' && prev.phase !== 'claim_window') {
                    if (nextState.claimWindow && nextState.claimWindow.myClaims.length > 0) {
                        T.audio.playClaimChime();
                    }
                }
            }
            this.lastDiscardCount = nextState.discards.length;

            // Reset selection whenever phase/step changes
            const phaseKey = `${nextState.roundNumber}:${nextState.phase}:${nextState.charleston ? nextState.charleston.stepIndex : ''}:${nextState.turnNumber}`;
            if (phaseKey !== this.lastPhaseKey) {
                this.selectedUids = [];
                this.blindCount = 0;
                this.showOffPinClaims = false;
                this.proCallMenuOpen = false;
                this.lastPhaseKey = phaseKey;
            }

            this.showScreen('gameScreen');
            this.renderGame();

            // Handle Round Over once per unique table + round:
            // - If a BOT wins (any bot!) or Wall Game: NEVER auto-open a fullscreen overlay or close the table!
            //   Keep the table completely open with all hands revealed face-up and the inline winning line banner.
            // - Only auto-open the celebration modal when a HUMAN player wins Mahjong.
            const roundKey = `${this.roomCode || 'solo'}:${nextState.roundNumber}`;
            if (nextState.phase === 'round_over' && this.roundOverShownKey !== roundKey) {
                this.roundOverShownKey = roundKey;
                const winSeat = nextState.winner ? nextState.players[nextState.winner.seat] : null;
                const botWon = !!(winSeat && winSeat.isBot);
                if (nextState.winner && !botWon) {
                    this.openRoundOverModal();
                } else if (nextState.winner && botWon) {
                    this.showToast(`MAHJONG! ${nextState.winner.name} won — inspect their winning line & tiles on the table.`);
                } else if (nextState.wallGame) {
                    this.showToast('Wall Game (Draw) — inspect the revealed hands and click Play New Hand when ready.');
                }
            }
        }

        emitOnline(event, payload, ack) {
            if (!this.socket) {
                this.showToast('Not connected to server — try reconnecting.');
                return;
            }
            const body = Object.assign({
                code: this.roomCode,
                playerToken: this.playerToken
            }, payload || {});
            this.socket.emit(event, body, (res) => {
                if (res && res.ok === false && res.error) {
                    this.showToast(res.error);
                }
                if (typeof ack === 'function') ack(res);
            });
        }

        // ─── PLAYER ACTIONS (DISPATCH TO ONLINE OR SOLO) ────────────────────
        sendCharlestonPass() {
            const st = this.state;
            if (!st || !st.charleston) return;
            const need = 3 - this.blindCount;
            if (this.selectedUids.length !== need) {
                this.showToast(`Select ${need} non-Joker tile(s) to pass.`);
                return;
            }
            T.audio.playShuffle();
            if (this.mode === 'solo') {
                const res = this.soloGame.submitCharlestonPass(0, this.selectedUids.slice(), this.blindCount);
                if (!res.ok) this.showToast(res.error);
                else { this.selectedUids = []; this.blindCount = 0; this.syncSoloView(); }
            } else {
                this.emitOnline('mahj:charlestonPass', {
                    tileUids: this.selectedUids.slice(),
                    blindCount: this.blindCount
                });
            }
        }

        sendCharlestonVote(agree) {
            if (this.mode === 'solo') {
                this.soloGame.submitCharlestonVote(0, agree);
                this.syncSoloView();
            } else {
                this.emitOnline('mahj:charlestonVote', { agree });
            }
        }

        sendCourtesyPass() {
            T.audio.playShuffle();
            if (this.mode === 'solo') {
                const res = this.soloGame.submitCourtesyPass(0, this.selectedUids.slice());
                if (!res.ok) this.showToast(res.error);
                else { this.selectedUids = []; this.syncSoloView(); }
            } else {
                this.emitOnline('mahj:courtesyPass', { tileUids: this.selectedUids.slice() });
            }
        }

        drawFromWall() {
            T.audio.playTileClick(1040);
            if (this.mode === 'solo') {
                const res = this.soloGame.drawTile(0);
                if (!res.ok) this.showToast(res.error);
                else this.syncSoloView();
            } else {
                this.emitOnline('mahj:draw');
            }
        }

        discardSelectedTile(explicitUid) {
            const uid = (typeof explicitUid === 'string' && explicitUid) ? explicitUid : this.selectedUids[0];
            if (!uid) {
                this.showToast('Tap a tile in your rack to select it first.');
                return;
            }
            const st = this.state;
            if (!st || st.phase !== 'play_discard' || st.currentTurn !== st.viewerSeat) {
                this.showToast(st && st.phase === 'play_draw' ? 'Draw a tile from the wall first!' : 'Not your turn to discard.');
                return;
            }
            T.audio.playTileClick(820);
            if (this.mode === 'solo') {
                const res = this.soloGame.discardTile(0, uid);
                if (!res.ok) this.showToast(res.error);
                else { this.selectedUids = []; this.syncSoloView(); }
            } else {
                this.emitOnline('mahj:discard', { tileUid: uid }, (res) => {
                    if (res && res.ok) {
                        this.selectedUids = [];
                    }
                });
            }
        }

        sendClaim(type) {
            if (type !== 'pass') T.audio.playClaimChime();
            if (this.mode === 'solo') {
                const res = this.soloGame.submitClaim(0, type);
                if (!res.ok) this.showToast(res.error);
                else this.syncSoloView();
            } else {
                this.emitOnline('mahj:claim', { type });
            }
        }

        callHold() {
            this.showOffPinClaims = true;
            T.audio.playClaimChime();
            if (this.mode === 'solo') {
                const res = this.soloGame.holdTable(0);
                if (!res.ok) this.showToast(res.error);
                else this.syncSoloView();
            } else {
                this.emitOnline('mahj:hold');
            }
        }

        releaseHold() {
            if (this.mode === 'solo') {
                this.soloGame.releaseHold(0);
                this.syncSoloView();
            } else {
                this.emitOnline('mahj:releaseHold');
            }
        }

        toggleManualHold() {
            const st = this.state;
            if (!st || st.phase === 'round_over') return;
            if (st.tableHold && st.tableHold.seat === st.viewerSeat) {
                this.releaseHold();
            } else {
                this.callHold();
            }
        }

        performJokerSwap(swap) {
            T.audio.playClaimChime();
            if (this.mode === 'solo') {
                const res = this.soloGame.swapJoker(0, swap.targetSeat, swap.meldIndex, swap.naturalTileUid);
                if (!res.ok) this.showToast(res.error);
                else this.syncSoloView();
            } else {
                this.emitOnline('mahj:jokerSwap', {
                    targetSeat: swap.targetSeat,
                    meldIndex: swap.meldIndex,
                    naturalTileUid: swap.naturalTileUid
                });
            }
        }

        performFirstJokerSwap() {
            if (this.state && this.state.myJokerSwaps && this.state.myJokerSwaps.length > 0) {
                this.performJokerSwap(this.state.myJokerSwaps[0]);
            }
        }

        declareMahjong() {
            T.audio.playMahjongFanfare();
            if (this.mode === 'solo') {
                const res = this.soloGame.declareSelfMahjong(0);
                if (!res.ok) this.showToast(res.error);
                else this.syncSoloView();
            } else {
                this.emitOnline('mahj:declareMahjong');
            }
        }

        performBlankSwap(discardIndex) {
            T.audio.playClaimChime();
            if (this.mode === 'solo') {
                const res = this.soloGame.swapBlank(0, discardIndex);
                if (!res.ok) this.showToast(res.error);
                else this.syncSoloView();
            } else {
                this.emitOnline('mahj:blankSwap', { discardIndex });
            }
        }

        requestNextRound() {
            this.closeModal('roundOverModal');
            this.pinnedPatternId = null;
            this.pivotPatternIds = [];
            this.proCallMenuOpen = false;
            this.customOrder = [];
            this.sortMode = 'suit';
            if (this.mode === 'solo') {
                const prev = this.soloGame;
                this.soloGame = new E.MahjGame({
                    players: prev.players.map(p => ({ id: p.id, name: p.name, isBot: p.isBot })),
                    charlestonMode: prev.charlestonMode,
                    holdTimerMode: prev.holdTimerMode,
                    assistMode: prev.assistMode,
                    botDifficulty: prev.botDifficulty,
                    blankCount: prev.blankCount,
                    roundNumber: prev.roundNumber + 1,
                    dealerSeat: (prev.dealerSeat + 1) % prev.seatCount,
                    scores: prev.scores
                });
                T.audio.playShuffle();
                this.syncSoloView();
            } else {
                this.emitOnline('mahj:nextRound');
            }
        }

        // ─── GAME TABLE RENDERING ───────────────────────────────────────────
        renderGame() {
            const st = this.state;
            if (!st) return;

            const me = st.players[st.viewerSeat];
            const isPro = st.assistMode === 'pro';
            document.getElementById('hudRoomChip').textContent = this.mode === 'online' ? `TABLE ${this.roomCode}` : `SOLO ${st.seatCount}P`;
            const modeChip = document.getElementById('hudModeChip');
            if (modeChip) {
                const hasBots = st.players.some(p => p.isBot);
                const botTag = hasBots && st.botDifficulty ? ` • ${st.botDifficulty.toUpperCase()} AI` : '';
                const blankSuffix = st.blankCount ? ` • ${st.blankCount} BLKS` : '';
                modeChip.textContent = (isPro ? 'PRO' : 'BEGINNER') + botTag + blankSuffix;
            }
            document.getElementById('hudRound').textContent = st.roundNumber;
            document.getElementById('hudWall').textContent = st.wallRemaining;
            document.getElementById('myWindBadge').textContent = me.wind;
            document.getElementById('myNameLabel').textContent = me.name;
            document.getElementById('myScoreLabel').textContent = me.score;

            // Render opponent seats cleanly mapped to Left / Across / Right depending on 2P / 3P / 4P
            this.renderOpponents(st);

            // Render phase & center action banner
            this.renderPhaseAndBanner(st);

            // Render discards
            this.renderDiscards(st);

            // Ticker
            const lastLog = st.actionLog[st.actionLog.length - 1];
            document.getElementById('activityTicker').textContent = lastLog ? lastLog.msg : '';

            // Pinned Hand Blueprint & Suggestions
            this.renderSuggestionsAndBlueprint(me);

            // Render Player's own Exposed Melds & Concealed Rack
            this.renderMyRack(st, me);
        }

        renderOpponents(st) {
            const acrossEl = document.getElementById('seatAcross');
            const leftEl = document.getElementById('seatLeft');
            const rightEl = document.getElementById('seatRight');
            [acrossEl, leftEl, rightEl].forEach(el => {
                el.classList.add('hidden');
                el.classList.remove('active-turn');
                el.innerHTML = '';
            });

            const relSeat = (offset) => st.players[(st.viewerSeat + offset) % st.seatCount];
            const mapping = [];
            if (st.seatCount === 2) {
                mapping.push([acrossEl, relSeat(1)]);
            } else if (st.seatCount === 3) {
                mapping.push([rightEl, relSeat(1)]);
                mapping.push([leftEl, relSeat(2)]);
            } else {
                mapping.push([rightEl, relSeat(1)]);
                mapping.push([acrossEl, relSeat(2)]);
                mapping.push([leftEl, relSeat(3)]);
            }

            const swaps = st.myJokerSwaps || [];

            for (const [el, p] of mapping) {
                el.classList.remove('hidden');
                const isActive = (st.phase === 'play_draw' || st.phase === 'play_discard') && st.currentTurn === p.seat;
                if (isActive) el.classList.add('active-turn');

                const isWinnerSeat = st.phase === 'round_over' && st.winner && st.winner.seat === p.seat;
                el.classList.toggle('winner-seat', !!isWinnerSeat);

                const isDisconnected = !p.isBot && p.connected === false;
                const statusText = isWinnerSeat
                    ? '🏆 MAHJONG!'
                    : (isDisconnected
                        ? 'Disconnected'
                        : (st.phase === 'charleston'
                            ? (p.hasSubmittedCharleston ? 'Passed ✓' : 'Choosing...')
                            : (isActive ? 'Thinking...' : `${p.handCount} tiles`)));

                // During play show porcelain tile backs; on Round Over reveal actual face-up tiles right on the table!
                let rackPreviewHtml = '';
                if (st.phase === 'round_over' && Array.isArray(p.hand)) {
                    const revealedSorted = E.sortTiles(p.hand, 'suit');
                    rackPreviewHtml = `<div class="opp-exposed">${revealedSorted.map(t =>
                        `<div class="tile-card xs">${T.renderTileSVG(t, this.themeId)}</div>`
                    ).join('')}</div>`;
                } else {
                    const backsCount = Math.min(p.handCount, 14);
                    rackPreviewHtml = `<div class="opp-backs">${Array.from({ length: backsCount }, () =>
                        `<div class="mini-back">${T.renderTileBackSVG(this.themeId)}</div>`
                    ).join('')}</div>`;
                }

                const isPro = st.assistMode === 'pro';
                const isMyDiscard = st.phase === 'play_discard' && st.currentTurn === st.viewerSeat;

                const exposedHtml = p.exposed.map((meld, mIdx) => {
                    const swapMatch = !isPro && swaps.find(sw => sw.targetSeat === p.seat && sw.meldIndex === mIdx);
                    const hasJokerPro = isPro && isMyDiscard && meld.tiles.some(t => t.code === 'JK');
                    const tilesHtml = meld.tiles.map(t =>
                        `<div class="tile-card xs">${T.renderTileSVG(t, this.themeId)}</div>`
                    ).join('');
                    const cls = swapMatch ? 'swappable' : (hasJokerPro ? 'pro-joker-clickable' : '');
                    const tip = swapMatch ? 'Click to swap your natural tile for this Joker!' : (hasJokerPro ? 'Click to swap matching natural tile for Joker' : '');
                    return `<div class="meld-group ${cls}" style="${hasJokerPro ? 'cursor:pointer' : ''}" data-swap-seat="${p.seat}" data-swap-meld="${mIdx}" title="${tip}">${tilesHtml}</div>`;
                }).join('');

                const showSubBot = isDisconnected && this.mode === 'online' && this.isHost();

                el.innerHTML = `
                    <div class="opp-header">
                        <span class="wind-badge">${p.wind}</span>
                        <span class="opp-name">${this.esc(p.name)}</span>
                        <span class="opp-score">${p.score} pts</span>
                        ${isDisconnected
                            ? `<span class="opp-disconnected-tag">Reconnecting...</span>`
                            : `<span class="opp-status">${statusText}</span>`}
                        ${showSubBot ? `<button class="tiny-btn" data-sub-bot="${p.seat}" title="Let a fair bot cover until they rejoin">Sub Bot</button>` : ''}
                    </div>
                    ${rackPreviewHtml}
                    ${exposedHtml ? `<div class="opp-exposed">${exposedHtml}</div>` : ''}
                `;

                const subBtn = el.querySelector('[data-sub-bot]');
                if (subBtn && this.socket) {
                    subBtn.onclick = () => this.socket.emit('mahj:subBotForSeat', { seat: Number(subBtn.dataset.subBot) });
                }

                // Bind direct Joker swap clicks (glowing in Beginner, manual un-highlighted in Pro)
                el.querySelectorAll('.meld-group.swappable, .meld-group.pro-joker-clickable').forEach(groupEl => {
                    groupEl.addEventListener('click', () => {
                        const tSeat = Number(groupEl.dataset.swapSeat);
                        const mIdx = Number(groupEl.dataset.swapMeld);
                        const sw = swaps.find(x => x.targetSeat === tSeat && x.meldIndex === mIdx);
                        if (sw) this.performJokerSwap(sw);
                        else this.performJokerSwap({ targetSeat: tSeat, meldIndex: mIdx, naturalTileUid: null });
                    });
                });
            }
        }

        renderPhaseAndBanner(st) {
            clearInterval(this.claimTickTimer);
            const phasePill = document.getElementById('phasePill');
            const turnInd = document.getElementById('turnIndicator');
            const banner = document.getElementById('actionBanner');
            banner.classList.add('hidden');
            banner.innerHTML = '';

            const curPlayer = st.players[st.currentTurn];
            const isMyTurn = st.currentTurn === st.viewerSeat;
            const holdTimerOff = st.holdTimerMode === 'off';

            // Update Hold button state in dock
            const holdBtn = document.getElementById('btnManualHold');
            if (holdBtn) {
                const iAmHolding = (st.tableHold && st.tableHold.seat === st.viewerSeat) ||
                    (st.claimWindow && st.claimWindow.heldBy === st.viewerSeat);
                holdBtn.classList.toggle('active', !!iAmHolding);
                holdBtn.textContent = iAmHolding ? '▶ Resume' : (holdTimerOff ? '✋ Hold' : '✋ Hold (30s)');
                holdBtn.classList.toggle('hidden', st.phase === 'round_over');
            }

            // Active Table Hold Banner (pauses bots / table while player checks card or arranges rack)
            if (st.tableHold) {
                const isMine = st.tableHold.seat === st.viewerSeat;
                phasePill.textContent = 'TABLE ON HOLD';
                turnInd.textContent = `${st.tableHold.name} called HOLD`;
                banner.classList.remove('hidden');
                banner.innerHTML = `
                    <div class="action-info">
                        <h4>✋ HOLD called by ${this.esc(st.tableHold.name)}</h4>
                        <p id="holdCountdownText">${holdTimerOff ? 'No timer active — take your time.' : '30s remaining...'}</p>
                    </div>
                    <div class="action-btns">
                        ${isMine ? '<button class="primary-btn tiny" id="btnResumeHold">Resume Table</button>' : ''}
                    </div>
                    ${!holdTimerOff ? '<div class="claim-timer-bar"><div class="claim-timer-fill" id="claimTimerFill" style="width:100%"></div></div>' : ''}
                `;
                if (isMine) {
                    document.getElementById('btnResumeHold').onclick = () => this.releaseHold();
                }
                if (!holdTimerOff) {
                    const startAt = st.tableHold.heldAt || Date.now();
                    const updateHoldTick = () => {
                        const remMs = Math.max(0, 30000 - (Date.now() - startAt));
                        const fill = document.getElementById('claimTimerFill');
                        const txt = document.getElementById('holdCountdownText');
                        if (fill) fill.style.width = `${(remMs / 30000) * 100}%`;
                        if (txt) txt.textContent = `${Math.ceil(remMs / 1000)}s remaining — rearrange tiles or check 2026 Card.`;
                    };
                    updateHoldTick();
                    this.claimTickTimer = setInterval(updateHoldTick, 200);
                }
                return;
            }

            if (st.phase === 'charleston' && st.charleston) {
                const ch = st.charleston;
                phasePill.textContent = `CHARLESTON ${ch.stepIndex + 1}/${ch.totalSteps}`;
                turnInd.textContent = ch.label;
                banner.classList.remove('hidden');

                if (ch.submitted) {
                    banner.innerHTML = `<div class="action-info"><h4>${this.esc(ch.label)}</h4><p>Waiting for other players to pass...</p></div>`;
                    return;
                }

                if (ch.type === 'vote') {
                    banner.innerHTML = `
                        <div class="action-info">
                            <h4>Continue to 2nd Charleston?</h4>
                            <p>All players must agree to continue. If anyone declines, we move forward.</p>
                        </div>
                        <div class="action-btns">
                            <button class="primary-btn tiny" id="btnVoteYes">Yes, Continue</button>
                            <button class="secondary-btn" style="padding:6px 12px;font-size:0.8rem" id="btnVoteNo">No, Skip</button>
                        </div>
                    `;
                    document.getElementById('btnVoteYes').onclick = () => this.sendCharlestonVote(true);
                    document.getElementById('btnVoteNo').onclick = () => this.sendCharlestonVote(false);
                } else if (ch.type === 'courtesy') {
                    banner.innerHTML = `
                        <div class="action-info">
                            <h4>Courtesy Pass Across</h4>
                            <p>Select <strong>0 to 3</strong> non-Joker tiles (${this.selectedUids.length} selected) to trade across.</p>
                        </div>
                        <div class="action-btns">
                            <button class="primary-btn tiny" id="btnCourtesySubmit">Pass ${this.selectedUids.length} Tile${this.selectedUids.length === 1 ? '' : 's'}</button>
                        </div>
                    `;
                    document.getElementById('btnCourtesySubmit').onclick = () => this.sendCourtesyPass();
                } else {
                    const need = 3 - this.blindCount;
                    const arrowMap = { right: '→', left: '←', across: '↑' };
                    banner.innerHTML = `
                        <div class="action-info">
                            <h4>${arrowMap[ch.dir] || ''} ${this.esc(ch.label)}</h4>
                            <p>Select <strong>${need}</strong> non-Joker tile(s) from your rack (${this.selectedUids.length}/${need} selected).</p>
                        </div>
                        <div class="action-btns">
                            ${ch.allowBlind ? `
                                <div class="blind-stepper">
                                    <span>Blind: ${this.blindCount}</span>
                                    <button id="btnBlindMinus">−</button>
                                    <button id="btnBlindPlus">+</button>
                                </div>
                            ` : ''}
                            <button class="primary-btn tiny" id="btnPassCharleston" ${this.selectedUids.length !== need ? 'disabled style="opacity:0.55"' : ''}>
                                Pass 3 Tiles
                            </button>
                        </div>
                    `;
                    if (ch.allowBlind) {
                        document.getElementById('btnBlindMinus').onclick = () => {
                            this.blindCount = Math.max(0, this.blindCount - 1);
                            this.renderPhaseAndBanner(st);
                        };
                        document.getElementById('btnBlindPlus').onclick = () => {
                            this.blindCount = Math.min(3, this.blindCount + 1);
                            while (this.selectedUids.length > 3 - this.blindCount) this.selectedUids.pop();
                            this.renderGame();
                        };
                    }
                    document.getElementById('btnPassCharleston').onclick = () => this.sendCharlestonPass();
                }
                return;
            }

            if (st.phase === 'claim_window' && st.claimWindow) {
                const cw = st.claimWindow;
                const discarder = st.players[cw.discarderSeat];
                const isHeld = cw.heldBy !== null;
                const isPro = st.assistMode === 'pro';
                phasePill.textContent = isHeld ? `HOLD BY ${(cw.heldByName || 'PLAYER').toUpperCase()}` : (isPro ? 'DISCARDED' : 'CLAIM WINDOW');
                turnInd.textContent = `${discarder.name} discarded ${E.tileLabel(cw.tile.code)}`;

                // PRO / COMPETITIVE MODE: Neutral, spoiler-free manual Call / Hold / Pass bar (NEVER hints if you have a set!)
                if (isPro && cw.canRespond && !cw.mySubmitted) {
                    const holdLabel = holdTimerOff ? '✋ Hold' : '✋ Hold (30s)';
                    const showHoldBtn = !isHeld || cw.heldBy !== st.viewerSeat;
                    banner.classList.remove('hidden');
                    banner.innerHTML = `
                        <div class="action-info">
                            <div class="tile-card sm latest-discard">${T.renderTileSVG(cw.tile, this.themeId)}</div>
                            <div>
                                <h4>${this.esc(discarder.name)} discarded ${E.tileLabel(cw.tile.code)}</h4>
                                <p>${isHeld ? `Held by ${this.esc(cw.heldByName)}` : 'Pass, Hold to think, or Call if it completes a set or Mahjong.'}</p>
                            </div>
                        </div>
                        <div class="action-btns">
                            ${this.proCallMenuOpen ? `
                                <button class="primary-btn tiny" data-claim="pong">Pong (3)</button>
                                <button class="primary-btn tiny" data-claim="kong">Kong (4)</button>
                                <button class="primary-btn tiny" data-claim="quint">Quint (5)</button>
                                <button class="gold-pill tiny" data-claim="mahjong">Mahjong</button>
                            ` : `<button class="primary-btn tiny" id="btnProOpenCall">Call Tile</button>`}
                            ${showHoldBtn ? `<button class="hold-btn" id="btnClaimHold">${holdLabel}</button>` : ''}
                            <button class="secondary-btn" style="padding:6px 12px;font-size:0.8rem" data-claim="pass">Pass</button>
                        </div>
                        ${!holdTimerOff ? '<div class="claim-timer-bar"><div class="claim-timer-fill" id="claimTimerFill" style="width:100%"></div></div>' : ''}
                    `;
                    const openCallBtn = document.getElementById('btnProOpenCall');
                    if (openCallBtn) {
                        openCallBtn.onclick = () => {
                            this.proCallMenuOpen = true;
                            this.renderPhaseAndBanner(st);
                        };
                    }
                    banner.querySelectorAll('[data-claim]').forEach(btn => {
                        btn.onclick = () => this.sendClaim(btn.dataset.claim);
                    });
                    const holdEl = document.getElementById('btnClaimHold');
                    if (holdEl) holdEl.onclick = () => this.callHold();

                    if (!holdTimerOff) {
                        const durMs = isHeld ? 30000 : (st.holdTimerMode === '12s' ? 12000 : 30000);
                        const startAt = isHeld ? (cw.heldAt || Date.now()) : (cw.openedAt || Date.now());
                        const updateClaimBar = () => {
                            const fill = document.getElementById('claimTimerFill');
                            if (!fill) return;
                            const rem = Math.max(0, durMs - (Date.now() - startAt));
                            fill.style.width = `${(rem / durMs) * 100}%`;
                        };
                        updateClaimBar();
                        this.claimTickTimer = setInterval(updateClaimBar, 150);
                    }
                    return;
                }

                // BEGINNER MODE: Guided Claim Helper (filtered to Pinned Line if committed)
                if (!isPro && cw.myClaims.length > 0 && !cw.mySubmitted) {
                    const hasPin = !!this.pinnedPatternId;
                    const primaryClaims = [];
                    const offPinClaims = [];

                    for (const c of cw.myClaims) {
                        if (c.type === 'mahjong') {
                            primaryClaims.push({ ...c, matchesPin: true });
                        } else if (!hasPin || (c.patternIds && c.patternIds.includes(this.pinnedPatternId))) {
                            primaryClaims.push({ ...c, matchesPin: hasPin });
                        } else {
                            offPinClaims.push(c);
                        }
                    }

                    const showAllNow = this.showOffPinClaims || (isHeld && cw.heldBy === st.viewerSeat);
                    const visibleClaims = showAllNow ? primaryClaims.concat(offPinClaims) : primaryClaims;

                    banner.classList.remove('hidden');
                    const btnsHtml = visibleClaims.map(c => {
                        const cls = c.type === 'mahjong' ? 'mahjong-btn' : 'primary-btn tiny';
                        const tag = (c.type !== 'mahjong' && c.matchesPin) ? ' (Pinned ✓)' : '';
                        return `<button class="${cls}" data-claim="${c.type}">${this.esc(c.label + tag)}</button>`;
                    }).join('');

                    const holdLabel = holdTimerOff ? '✋ Hold (No Timer)' : '✋ Hold (30s)';
                    const showHoldBtn = !isHeld || cw.heldBy !== st.viewerSeat;
                    const showOtherBtn = !showAllNow && offPinClaims.length > 0;

                    const subText = (visibleClaims.length === 0 && offPinClaims.length > 0)
                        ? `Doesn't match your Pinned Line — tap <strong>Hold</strong> to pause and view ${offPinClaims.length} other call(s), or Pass.`
                        : `Discarded by ${this.esc(discarder.name)}${isHeld ? ` • Held by ${this.esc(cw.heldByName)}` : ''}`;

                    banner.innerHTML = `
                        <div class="action-info">
                            <div class="tile-card sm latest-discard">${T.renderTileSVG(cw.tile, this.themeId)}</div>
                            <div>
                                <h4>Call ${E.tileLabel(cw.tile.code)}?</h4>
                                <p id="claimSubText">${subText}</p>
                            </div>
                        </div>
                        <div class="action-btns">
                            ${btnsHtml}
                            ${showHoldBtn ? `<button class="hold-btn" id="btnClaimHold">${holdLabel}</button>` : ''}
                            ${showOtherBtn && !showHoldBtn ? `<button class="tiny-btn" style="color:#1b2824;border-color:#b8aa90" id="btnRevealOffPin">Other Calls (${offPinClaims.length})</button>` : ''}
                            <button class="secondary-btn" style="padding:6px 12px;font-size:0.8rem" data-claim="pass">Pass</button>
                        </div>
                        ${!holdTimerOff ? '<div class="claim-timer-bar"><div class="claim-timer-fill" id="claimTimerFill" style="width:100%"></div></div>' : ''}
                    `;
                    banner.querySelectorAll('[data-claim]').forEach(btn => {
                        btn.onclick = () => this.sendClaim(btn.dataset.claim);
                    });
                    const holdEl = document.getElementById('btnClaimHold');
                    if (holdEl) holdEl.onclick = () => this.callHold();
                    const revEl = document.getElementById('btnRevealOffPin');
                    if (revEl) {
                        revEl.onclick = () => {
                            this.showOffPinClaims = true;
                            this.renderPhaseAndBanner(st);
                        };
                    }

                    if (!holdTimerOff) {
                        const durMs = isHeld ? 30000 : (st.holdTimerMode === '12s' ? 12000 : 30000);
                        const startAt = isHeld ? (cw.heldAt || Date.now()) : (cw.openedAt || Date.now());
                        const updateClaimBar = () => {
                            const fill = document.getElementById('claimTimerFill');
                            if (!fill) return;
                            const rem = Math.max(0, durMs - (Date.now() - startAt));
                            fill.style.width = `${(rem / durMs) * 100}%`;
                        };
                        updateClaimBar();
                        this.claimTickTimer = setInterval(updateClaimBar, 150);
                    }
                } else if (isHeld) {
                    banner.classList.remove('hidden');
                    banner.innerHTML = `
                        <div class="action-info">
                            <h4>✋ ${this.esc(cw.heldByName)} called HOLD on ${E.tileLabel(cw.tile.code)}</h4>
                            <p>${holdTimerOff ? 'Waiting for player to decide (No timer).' : 'Waiting (up to 30s)...'}</p>
                        </div>
                    `;
                }
                return;
            }

            if (st.phase === 'play_draw') {
                phasePill.textContent = isMyTurn ? 'YOUR TURN • DRAW' : `${curPlayer.name.toUpperCase()}'S TURN`;
                turnInd.textContent = isMyTurn ? 'Draw a tile from the wall' : `Waiting for ${curPlayer.name} to draw...`;
                if (isMyTurn) {
                    banner.classList.remove('hidden');
                    banner.innerHTML = `
                        <div class="action-info">
                            <h4>Your Turn!</h4>
                            <p>${st.wallRemaining} tiles remaining in the wall.</p>
                        </div>
                        <div class="action-btns">
                            <button class="gold-btn" style="padding:8px 18px" id="btnDrawWall">Draw Tile from Wall</button>
                        </div>
                    `;
                    document.getElementById('btnDrawWall').onclick = () => this.drawFromWall();
                }
                return;
            }

            if (st.phase === 'play_discard') {
                // Keep board 100% steady — NO center discard popup! Discard via double-tap or the Discard button in your rack dock.
                phasePill.textContent = isMyTurn ? 'YOUR TURN • DISCARD' : `${curPlayer.name.toUpperCase()}'S TURN`;
                turnInd.textContent = isMyTurn
                    ? (st.myHasBlank ? 'Double-tap a tile or click Discard (or click a discard to swap your Blank)' : 'Double-tap a tile or click Discard in your rack')
                    : `Waiting for ${curPlayer.name} to discard...`;
                return;
            }

            if (st.phase === 'round_over') {
                const canStartNext = (this.mode === 'solo') || this.isHost();
                phasePill.textContent = st.wallGame ? 'WALL GAME' : 'MAHJONG!';
                turnInd.textContent = st.winner ? `${st.winner.name} won the hand!` : 'Draw — Wall exhausted';
                banner.classList.remove('hidden');

                let inlineWinHtml = '';
                if (st.winner && st.winner.win) {
                    const winPlayer = st.players[st.winner.seat];
                    const segs = st.winner.win.display.map(seg => `<span class="seg-${seg.color}">${seg.text}</span>`).join(' ');
                    const winTiles = [];
                    if (winPlayer) {
                        for (const m of (winPlayer.exposed || [])) {
                            for (const t of m.tiles) winTiles.push(t);
                        }
                        for (const t of E.sortTiles(winPlayer.hand || [], 'suit')) {
                            winTiles.push(t);
                        }
                    }
                    const howText = st.winner.isSelfPick
                        ? `Self-picked from the wall • +${st.winner.totalWon} pts`
                        : `Claimed from ${this.esc(st.winner.discarderName)} • +${st.winner.totalWon} pts`;
                    inlineWinHtml = `
                        <div class="inline-win-showcase">
                            <div class="inline-win-line">
                                <span class="inline-win-sec">${this.esc(st.winner.win.section)} (${st.winner.win.effectivePts} pts)</span>
                                <span class="card-line-pattern inline-win-pattern">${segs}</span>
                                <span class="inline-win-how">${howText}</span>
                            </div>
                            <div class="inline-win-tiles">
                                ${winTiles.map(t => `<div class="tile-card xs">${T.renderTileSVG(t, this.themeId)}</div>`).join('')}
                            </div>
                        </div>
                    `;
                }

                banner.innerHTML = `
                    <div class="round-over-banner-top">
                        <div class="action-info">
                            <h4>${st.winner ? `🏆 ${this.esc(st.winner.name)} won with ${this.esc(st.winner.win.section)}!` : 'Wall Game (Draw)'}</h4>
                            <p>All hands are revealed on the table — take your time inspecting, then start a new hand when ready.</p>
                        </div>
                        <div class="action-btns">
                            <button class="gold-btn" style="padding:7px 14px" id="btnReopenSummary">Scoreboard &amp; Proof</button>
                            ${canStartNext ? '<button class="primary-btn tiny" id="btnBannerNewHand">Play New Hand</button>' : ''}
                        </div>
                    </div>
                    ${inlineWinHtml}
                `;
                document.getElementById('btnReopenSummary').onclick = () => this.openRoundOverModal();
                const bn = document.getElementById('btnBannerNewHand');
                if (bn) bn.onclick = () => this.requestNextRound();
            }
        }

        renderDiscards(st) {
            document.getElementById('discardCount').textContent = st.discards.length;
            const pool = document.getElementById('discardPool');
            const canBlankSwap = st.phase === 'play_discard' && st.currentTurn === st.viewerSeat && st.myHasBlank;
            pool.innerHTML = st.discards.map((d, idx) => {
                const isLatest = idx === st.discards.length - 1;
                const who = st.players[d.seat] ? st.players[d.seat].name : '';
                const swappable = canBlankSwap && d.tile.code !== 'BL' && d.tile.code !== 'JK';
                const tip = swappable
                    ? `Click to swap your Blank for ${E.tileLabel(d.tile.code)}!`
                    : `${E.tileLabel(d.tile.code)} — ${who}`;
                return `<div class="tile-card sm ${isLatest ? 'latest-discard' : ''} ${swappable ? 'blank-swappable' : ''}" data-disc-idx="${idx}" title="${this.esc(tip)}">${T.renderTileSVG(d.tile, this.themeId)}</div>`;
            }).join('');

            if (canBlankSwap) {
                pool.querySelectorAll('.blank-swappable').forEach(el => {
                    el.onclick = () => this.performBlankSwap(Number(el.dataset.discIdx));
                });
            }
            pool.scrollTop = pool.scrollHeight;
        }

        blueprintChipLabel(code) {
            if (code === 'FL') return 'FLWR';
            if (code === 'JK') return 'JOKER';
            if (code === 'DR') return 'RED DRG';
            if (code === 'DG') return 'GRN DRG';
            if (code === 'DW') return 'SOAP 0';
            if (code === 'WN') return 'NORTH';
            if (code === 'WE') return 'EAST';
            if (code === 'WW') return 'WEST';
            if (code === 'WS') return 'SOUTH';
            const suitNames = { D: 'DOT', B: 'BAM', C: 'CRK' };
            return `${code[0]} ${suitNames[code[1]] || code[1]}`;
        }

        blueprintSuitClass(code) {
            if (code === 'FL') return 'suit-FL';
            if (code === 'DR') return 'suit-C';
            if (code === 'DG') return 'suit-B';
            if (code === 'DW') return 'suit-D';
            if (code.startsWith('W')) return 'suit-W';
            return 'suit-' + code[1];
        }

        renderSuggestionsAndBlueprint(me) {
            const st = this.state;
            const isPro = st && st.assistMode === 'pro';

            const title = document.getElementById('pinnedTitle');
            const patInline = document.getElementById('pinnedPatternText');
            const away = document.getElementById('pinnedAway');
            const slotsEl = document.getElementById('pinnedSlots');
            const unpinBtn = document.getElementById('btnUnpinLine');
            const bestSec = document.getElementById('bestLinesSection');
            const pivotSec = document.getElementById('pivotLinesSection');

            // ─── PRO / COMPETITIVE MODE: Minimal help! 1 Pinned Line + up to 2 manual Pivot Lines, NO checkmarks, NO auto-progress ───
            if (isPro) {
                bestSec.classList.add('hidden');
                pivotSec.classList.remove('hidden');
                away.classList.add('hidden');

                if (!this.pinnedPatternId) {
                    title.textContent = 'No primary line pinned';
                    patInline.classList.add('hidden');
                    patInline.innerHTML = '';
                    unpinBtn.classList.add('hidden');
                    slotsEl.innerHTML = '<span class="pinned-empty-hint">Pro Mode: Open the <strong>2026 Card</strong> to pin your primary line and pick up to 2 pivot lines. No auto-checkmarks or hints.</span>';
                } else {
                    const rawPat = E.PARLOR_CARD.find(p => p.id === this.pinnedPatternId);
                    unpinBtn.classList.remove('hidden');
                    if (rawPat) {
                        title.textContent = `${rawPat.section} (${rawPat.points} pts${rawPat.concealed ? ' • C' : ''})`;
                        patInline.classList.remove('hidden');
                        patInline.innerHTML = rawPat.display
                            .map(seg => `<span class="seg-${seg.color}">${seg.text}</span>`)
                            .join('');
                        slotsEl.innerHTML = `<span class="pinned-empty-hint">${this.esc(rawPat.note)}</span>`;
                    }
                }

                // Render up to 2 manual Pivot Lines
                const pivotListEl = document.getElementById('pivotLinesList');
                if (this.pivotPatternIds.length === 0) {
                    pivotListEl.innerHTML = '<span class="pinned-empty-hint">None picked — open 2026 Card and tap <strong>Pivot</strong> on up to 2 backup lines.</span>';
                } else {
                    pivotListEl.innerHTML = this.pivotPatternIds.map((pid, idx) => {
                        const pat = E.PARLOR_CARD.find(p => p.id === pid);
                        if (!pat) return '';
                        const segs = pat.display.map(seg => `<span class="seg-${seg.color}">${seg.text}</span>`).join('');
                        return `
                            <div class="best-line-chip">
                                <span>P${idx + 1} ${pat.section}</span>
                                <span class="best-line-pattern">${segs}</span>
                                <button class="best-line-pin-btn" data-promote-pivot="${pid}" title="Switch this pivot to your primary pinned line">Commit</button>
                                <button class="tiny-btn" style="padding:2px 6px" data-remove-pivot="${pid}" title="Remove pivot">✕</button>
                            </div>
                        `;
                    }).join('');

                    pivotListEl.querySelectorAll('[data-promote-pivot]').forEach(btn => {
                        btn.onclick = () => {
                            const nextPrimary = btn.dataset.promotePivot;
                            const oldPrimary = this.pinnedPatternId;
                            this.pivotPatternIds = this.pivotPatternIds.filter(id => id !== nextPrimary);
                            if (oldPrimary && oldPrimary !== nextPrimary && this.pivotPatternIds.length < 2) {
                                this.pivotPatternIds.push(oldPrimary);
                            }
                            this.pinnedPatternId = nextPrimary;
                            this.renderGame();
                            this.showToast('Pivoted! Primary pinned line updated.');
                        };
                    });
                    pivotListEl.querySelectorAll('[data-remove-pivot]').forEach(btn => {
                        btn.onclick = () => {
                            const rem = btn.dataset.removePivot;
                            this.pivotPatternIds = this.pivotPatternIds.filter(id => id !== rem);
                            this.renderGame();
                        };
                    });
                }
                return;
            }

            // ─── BEGINNER MODE: Full Guided Blueprint + Best Lines Below ───
            bestSec.classList.remove('hidden');
            pivotSec.classList.add('hidden');
            const topHands = E.evaluateBestHands(me.hand || [], me.exposed || [], 5);

            // ROW 1: Committed Pinned Line — NEVER auto-swaps!
            if (!this.pinnedPatternId) {
                title.textContent = 'No line pinned yet';
                patInline.classList.add('hidden');
                patInline.innerHTML = '';
                away.classList.add('hidden');
                unpinBtn.classList.add('hidden');
                slotsEl.innerHTML = '<span class="pinned-empty-hint">Tap <strong>Pin</strong> on any Best Line below or open the <strong>2026 Card</strong> to commit to a hand. Your pinned line will stay locked and never auto-swap.</span>';
            } else {
                const pinnedEval = E.evaluateSpecificPattern(this.pinnedPatternId, me.hand || [], me.exposed || []);
                const rawPat = E.PARLOR_CARD.find(p => p.id === this.pinnedPatternId);
                unpinBtn.classList.remove('hidden');

                if (pinnedEval) {
                    title.textContent = `${pinnedEval.section} (${pinnedEval.points} pts${pinnedEval.concealed ? ' • Concealed' : ''})`;
                    patInline.classList.remove('hidden');
                    patInline.innerHTML = pinnedEval.display
                        .map(seg => `<span class="seg-${seg.color}">${seg.text}</span>`)
                        .join('');
                    away.classList.remove('hidden');
                    away.textContent = pinnedEval.missing === 0 ? '★ MAHJONG!' : `${pinnedEval.missing} away`;

                    slotsEl.innerHTML = pinnedEval.slots.map(s => {
                        const label = this.blueprintChipLabel(s.code);
                        const suitCls = this.blueprintSuitClass(s.code);
                        let chips = '';
                        for (let i = 0; i < s.naturalHave; i++) {
                            chips += `<span class="bp-chip have ${suitCls}">${label} ✓</span>`;
                        }
                        for (let i = 0; i < s.jokersUsed; i++) {
                            chips += `<span class="bp-chip joker">★ JKR</span>`;
                        }
                        for (let i = 0; i < s.missing; i++) {
                            chips += `<span class="bp-chip need ${suitCls}">${label}</span>`;
                        }
                        return `<span class="bp-group">${chips}</span>`;
                    }).join('');
                } else if (rawPat) {
                    title.textContent = `${rawPat.section} (${rawPat.points} pts)`;
                    patInline.classList.remove('hidden');
                    patInline.innerHTML = rawPat.display
                        .map(seg => `<span class="seg-${seg.color}">${seg.text}</span>`)
                        .join('');
                    away.classList.add('hidden');
                    slotsEl.innerHTML = '<span class="pinned-warn-hint">Blocked by your current exposures — tap Unpin or pick a Best Line below if you want to pivot.</span>';
                }
            }

            // ROW 2: Best Lines for your rack (Always visible directly below Pinned Line)
            const bestListEl = document.getElementById('bestLinesList');
            bestListEl.innerHTML = topHands.slice(0, 3).map((h, idx) => {
                const isCommitted = this.pinnedPatternId === h.patternId;
                const segs = h.display.map(seg => `<span class="seg-${seg.color}">${seg.text}</span>`).join('');
                return `
                    <div class="best-line-chip ${isCommitted ? 'is-committed' : ''}">
                        <span>#${idx + 1} ${h.section}</span>
                        <span class="best-line-pattern">${segs}</span>
                        <span class="best-line-away">${h.missing === 0 ? 'WIN!' : `${h.missing} away`}</span>
                        <button class="best-line-pin-btn ${isCommitted ? 'committed' : ''}" data-pin-best="${h.patternId}">
                            ${isCommitted ? 'Pinned ✓' : 'Pin'}
                        </button>
                    </div>
                `;
            }).join('');

            bestListEl.querySelectorAll('[data-pin-best]').forEach(btn => {
                btn.onclick = () => {
                    this.pinnedPatternId = btn.dataset.pinBest;
                    this.renderGame();
                    this.showToast('Committed! Pinned line locked above your rack.');
                };
            });
        }

        getOrderedHand(rawHand, lastDrawnUid) {
            const hand = rawHand || [];
            if (this.sortMode === 'custom' && this.customOrder.length > 0) {
                const byUid = new Map(hand.map(t => [t.uid, t]));
                const ordered = [];
                const nextCustom = [];
                for (const uid of this.customOrder) {
                    if (byUid.has(uid)) {
                        ordered.push(byUid.get(uid));
                        nextCustom.push(uid);
                        byUid.delete(uid);
                    }
                }
                // Append any newly arrived tiles (drawn or received in Charleston) at the end
                const leftovers = E.sortTiles(Array.from(byUid.values()), 'suit');
                for (const t of leftovers) {
                    ordered.push(t);
                    nextCustom.push(t.uid);
                }
                this.customOrder = nextCustom;
                return ordered;
            }

            const sorted = E.sortTiles(hand, this.sortMode === 'rank' ? 'rank' : 'suit');
            if (lastDrawnUid) {
                const drawnIdx = sorted.findIndex(t => t.uid === lastDrawnUid);
                if (drawnIdx !== -1) {
                    const [drawn] = sorted.splice(drawnIdx, 1);
                    sorted.push(drawn);
                }
            }
            return sorted;
        }

        updateDiscardButtonUI() {
            const st = this.state;
            const btn = document.getElementById('btnDiscardSelected');
            if (!btn || !st) return;
            const isMyDiscard = st.phase === 'play_discard' && st.currentTurn === st.viewerSeat;
            if (!isMyDiscard || this.selectedUids.length !== 1) {
                btn.classList.add('hidden');
                return;
            }
            const me = st.players[st.viewerSeat];
            const selTile = me && me.hand ? me.hand.find(t => t.uid === this.selectedUids[0]) : null;
            btn.textContent = selTile ? `Discard ${E.tileLabel(selTile.code)}` : 'Discard';
            btn.classList.remove('hidden');
        }

        updateSelectionVisuals() {
            // Update .selected class & dock Discard button IN PLACE — NEVER rebuild rack or trigger board popups!
            const selSet = new Set(this.selectedUids);
            document.querySelectorAll('#myHandRack .tile-card').forEach(el => {
                el.classList.toggle('selected', selSet.has(el.dataset.uid));
            });
            this.updateDiscardButtonUI();
            if (this.state && this.state.phase === 'charleston') {
                this.renderPhaseAndBanner(this.state);
            }
        }

        renderMyRack(st, me) {
            const isPro = st.assistMode === 'pro';
            const isMyDiscard = st.phase === 'play_discard' && st.currentTurn === st.viewerSeat;
            const isCharlestonSelect = st.phase === 'charleston' && st.charleston && !st.charleston.submitted && st.charleston.type !== 'vote';

            // Contextual Dock Action Buttons
            const mjBtn = document.getElementById('btnDeclareMahjong');
            if (isPro) {
                // Pro Mode: calm, always-available manual Mahjong button on your discard turn (never spoils!)
                mjBtn.classList.toggle('hidden', !isMyDiscard);
                mjBtn.classList.add('pro-manual');
                mjBtn.textContent = 'Mahjong';
            } else {
                mjBtn.classList.toggle('hidden', !st.myCanDeclareMahjong);
                mjBtn.classList.remove('pro-manual');
                mjBtn.textContent = '★ MAHJONG! ★';
            }
            document.getElementById('btnJokerSwap').classList.toggle('hidden', isPro || !(st.myJokerSwaps && st.myJokerSwaps.length > 0));
            this.updateDiscardButtonUI();

            // My Exposed Melds
            const expArea = document.getElementById('myExposedArea');
            if (me.exposed && me.exposed.length > 0) {
                expArea.classList.remove('hidden');
                const swaps = st.myJokerSwaps || [];
                expArea.innerHTML = me.exposed.map((m, mIdx) => {
                    const swapMatch = !isPro && swaps.find(sw => sw.targetSeat === st.viewerSeat && sw.meldIndex === mIdx);
                    const hasJokerPro = isPro && isMyDiscard && m.tiles.some(t => t.code === 'JK');
                    const tilesHtml = m.tiles.map(t => `<div class="tile-card sm">${T.renderTileSVG(t, this.themeId)}</div>`).join('');
                    const cls = swapMatch ? 'swappable' : (hasJokerPro ? 'pro-joker-clickable' : '');
                    return `<div class="meld-group ${cls}" style="${hasJokerPro ? 'cursor:pointer' : ''}" data-my-meld="${mIdx}">${tilesHtml}</div>`;
                }).join('');
                expArea.querySelectorAll('.meld-group.swappable, .meld-group.pro-joker-clickable').forEach(g => {
                    g.onclick = () => {
                        const mIdx = Number(g.dataset.myMeld);
                        const sw = swaps.find(x => x.targetSeat === st.viewerSeat && x.meldIndex === mIdx);
                        if (sw) this.performJokerSwap(sw);
                        else this.performJokerSwap({ targetSeat: st.viewerSeat, meldIndex: mIdx, naturalTileUid: null });
                    };
                });
            } else {
                expArea.classList.add('hidden');
                expArea.innerHTML = '';
            }

            // My Concealed Hand (2-row 7-column grid with Drag-and-Drop Reordering!)
            const displayHand = this.getOrderedHand(me.hand, st.lastDrawnUid);
            const currentDisplayUids = displayHand.map(t => t.uid);

            const receivedSet = new Set((st.charleston && st.charleston.lastReceivedUids) || []);
            const rackEl = document.getElementById('myHandRack');
            rackEl.innerHTML = displayHand.map((tile, idx) => {
                const isSelected = this.selectedUids.includes(tile.uid);
                const isNew = tile.uid === st.lastDrawnUid;
                const isRec = receivedSet.has(tile.uid);
                const isDisabled = isCharlestonSelect && (tile.code === 'JK' || tile.code === 'BL');
                const classes = [
                    'tile-card',
                    isSelected ? 'selected' : '',
                    isNew ? 'newly-drawn' : '',
                    isRec ? 'received-highlight' : '',
                    isDisabled ? 'disabled-tile' : ''
                ].filter(Boolean).join(' ');
                return `<div class="${classes}" data-uid="${tile.uid}" data-code="${tile.code}" data-idx="${idx}" title="${this.esc(E.tileLabel(tile.code))} (drag to reorder)">${T.renderTileSVG(tile, this.themeId)}</div>`;
            }).join('');

            rackEl.querySelectorAll('.tile-card').forEach(cardEl => {
                this.bindTilePointerDrag(cardEl, currentDisplayUids);
            });
        }

        bindTilePointerDrag(cardEl, currentDisplayUids) {
            cardEl.addEventListener('pointerdown', (e) => {
                if (e.button !== undefined && e.button !== 0) return;
                e.preventDefault();
                try { cardEl.setPointerCapture(e.pointerId); } catch (_) {}
                const uid = cardEl.dataset.uid;
                const code = cardEl.dataset.code;
                const startX = e.clientX;
                const startY = e.clientY;
                let maxDist = 0;
                let dragging = false;
                let ghost = null;
                let hoveredUid = null;

                const onMove = (ev) => {
                    const dist = Math.hypot(ev.clientX - startX, ev.clientY - startY);
                    if (dist > maxDist) maxDist = dist;
                    if (!dragging && dist >= 14) {
                        dragging = true;
                        cardEl.classList.add('dragging-source');
                        ghost = document.createElement('div');
                        ghost.className = 'drag-ghost';
                        ghost.innerHTML = cardEl.innerHTML;
                        document.body.appendChild(ghost);
                    }
                    if (!dragging) return;
                    ghost.style.left = ev.clientX + 'px';
                    ghost.style.top = ev.clientY + 'px';

                    // Find tile under pointer across both rows
                    const under = document.elementFromPoint(ev.clientX, ev.clientY);
                    const targetTile = under ? under.closest('#myHandRack .tile-card') : null;
                    document.querySelectorAll('#myHandRack .tile-card.drop-target').forEach(el => el.classList.remove('drop-target'));
                    if (targetTile && targetTile.dataset.uid !== uid) {
                        targetTile.classList.add('drop-target');
                        hoveredUid = targetTile.dataset.uid;
                    } else {
                        hoveredUid = null;
                    }
                };

                const cleanup = (ev) => {
                    cardEl.removeEventListener('pointermove', onMove);
                    cardEl.removeEventListener('pointerup', onUp);
                    cardEl.removeEventListener('pointercancel', onCancel);
                    try { if (ev) cardEl.releasePointerCapture(ev.pointerId); } catch (_) {}
                    cardEl.classList.remove('dragging-source');
                    document.querySelectorAll('#myHandRack .tile-card.drop-target').forEach(el => el.classList.remove('drop-target'));
                    if (ghost && ghost.parentNode) ghost.parentNode.removeChild(ghost);
                };

                const onCancel = (ev) => cleanup(ev);

                const onUp = (ev) => {
                    cleanup(ev);
                    // Forgiving tap detection: if not dropped on another tile and movement was small, treat as tap!
                    if (!dragging || ((!hoveredUid || hoveredUid === uid) && maxDist < 28)) {
                        this.onRackTileClick(uid, code);
                        return;
                    }
                    if (hoveredUid && hoveredUid !== uid) {
                        const order = currentDisplayUids.slice();
                        const fromIdx = order.indexOf(uid);
                        const toIdx = order.indexOf(hoveredUid);
                        if (fromIdx !== -1 && toIdx !== -1) {
                            order.splice(fromIdx, 1);
                            order.splice(toIdx, 0, uid);
                            this.customOrder = order;
                            this.sortMode = 'custom';
                            T.audio.playTileClick(1080);
                            this.renderGame();
                        }
                    }
                };

                cardEl.addEventListener('pointermove', onMove);
                cardEl.addEventListener('pointerup', onUp);
                cardEl.addEventListener('pointercancel', onCancel);
            });
        }

        onRackTileClick(uid, code) {
            const st = this.state;
            if (!st) return;

            // Charleston / Courtesy selection
            if (st.phase === 'charleston' && st.charleston && !st.charleston.submitted && st.charleston.type !== 'vote') {
                if (code === 'JK' || code === 'BL') {
                    this.showToast('Jokers and Blanks cannot be passed in the Charleston!');
                    return;
                }
                const maxSel = st.charleston.type === 'courtesy' ? 3 : (3 - this.blindCount);
                const idx = this.selectedUids.indexOf(uid);
                if (idx !== -1) {
                    this.selectedUids.splice(idx, 1);
                } else if (this.selectedUids.length < maxSel) {
                    this.selectedUids.push(uid);
                    T.audio.playTileClick(960);
                } else {
                    this.showToast(`You already selected ${maxSel} tile(s). Tap one to deselect.`);
                    return;
                }
                this.updateSelectionVisuals();
                return;
            }

            // Discard phase: 1st tap selects IN PLACE (DOM preserved!), 2nd tap on same tile discards immediately!
            if (st.phase === 'play_discard' && st.currentTurn === st.viewerSeat) {
                if (this.selectedUids[0] === uid) {
                    this.discardSelectedTile(uid);
                } else {
                    this.selectedUids = [uid];
                    T.audio.playTileClick(980);
                    this.updateSelectionVisuals();
                }
                return;
            }

            // Otherwise just allow highlighting for inspection
            this.selectedUids = (this.selectedUids[0] === uid) ? [] : [uid];
            this.updateSelectionVisuals();
        }

        // ─── 2026 PARLOR CARD MODAL ─────────────────────────────────────────
        openCardModal() {
            this.renderCardModal();
            this.openModal('cardModal');
        }

        renderCardModal() {
            const tabsEl = document.getElementById('cardSectionTabs');
            const tabs = [{ id: 'ALL', name: 'All Sections' }].concat(E.CARD_SECTIONS);
            tabsEl.innerHTML = tabs.map(sec =>
                `<button class="sec-tab ${this.cardFilter === sec.id ? 'active' : ''}" data-sec="${sec.id}">${sec.name}</button>`
            ).join('');
            tabsEl.querySelectorAll('.sec-tab').forEach(btn => {
                btn.onclick = () => {
                    this.cardFilter = btn.dataset.sec;
                    this.renderCardModal();
                };
            });

            // Compute live distance per pattern ONLY in Beginner mode (Pro mode gives zero auto-hints!)
            const isPro = !!(this.state && this.state.assistMode === 'pro');
            const distMap = {};
            if (this.state && !isPro) {
                const me = this.state.players[this.state.viewerSeat];
                const evals = E.evaluateBestHands(me.hand || [], me.exposed || []);
                for (const ev of evals) distMap[ev.patternId] = ev.missing;
            }

            const listEl = document.getElementById('cardLinesList');
            const sectionsToShow = this.cardFilter === 'ALL'
                ? E.CARD_SECTIONS
                : E.CARD_SECTIONS.filter(s => s.id === this.cardFilter);

            let html = '';
            for (const sec of sectionsToShow) {
                const lines = E.PARLOR_CARD.filter(p => p.section === sec.id);
                html += `<div class="card-sec-heading">${sec.name} <span>${sec.subtitle}</span></div>`;
                for (const pat of lines) {
                    const isPinned = this.pinnedPatternId === pat.id;
                    const isPivot = this.pivotPatternIds.includes(pat.id);
                    const segs = pat.display.map(seg => `<span class="seg-${seg.color}">${seg.text}</span>`).join('');
                    const dist = distMap[pat.id];
                    html += `
                        <div class="card-line-row ${isPinned ? 'pinned' : ''}">
                            <div>
                                <div class="card-line-pattern">${segs}</div>
                                <div class="card-line-note">${this.esc(pat.note)}</div>
                            </div>
                            <div class="card-line-right">
                                ${pat.concealed ? '<span class="concealed-badge">C</span>' : ''}
                                <span class="pts-badge">${pat.points}</span>
                                ${!isPro && typeof dist === 'number' ? `<span class="dist-badge">${dist === 0 ? 'WIN!' : `${dist} away`}</span>` : ''}
                                ${this.state ? `<button class="pin-btn ${isPinned ? 'active' : ''}" data-pin-id="${pat.id}">${isPinned ? 'Pinned' : 'Pin'}</button>` : ''}
                                ${this.state && isPro ? `<button class="pivot-btn ${isPivot ? 'active' : ''}" data-pivot-id="${pat.id}">${isPivot ? 'Pivot ✓' : 'Pivot'}</button>` : ''}
                            </div>
                        </div>
                    `;
                }
            }
            listEl.innerHTML = html;

            listEl.querySelectorAll('[data-pin-id]').forEach(btn => {
                btn.onclick = () => {
                    const pid = btn.dataset.pinId;
                    this.pinnedPatternId = (this.pinnedPatternId === pid) ? null : pid;
                    // Don't duplicate pinned line inside pivots
                    if (this.pinnedPatternId) {
                        this.pivotPatternIds = this.pivotPatternIds.filter(id => id !== this.pinnedPatternId);
                    }
                    this.renderCardModal();
                    if (this.state) this.renderGame();
                    this.showToast(this.pinnedPatternId ? 'Primary line pinned!' : 'Primary line unpinned.');
                };
            });

            listEl.querySelectorAll('[data-pivot-id]').forEach(btn => {
                btn.onclick = () => {
                    const pid = btn.dataset.pivotId;
                    if (pid === this.pinnedPatternId) {
                        this.showToast('That line is already your primary pinned line.');
                        return;
                    }
                    if (this.pivotPatternIds.includes(pid)) {
                        this.pivotPatternIds = this.pivotPatternIds.filter(id => id !== pid);
                    } else {
                        if (this.pivotPatternIds.length >= 2) {
                            this.pivotPatternIds.shift();
                        }
                        this.pivotPatternIds.push(pid);
                    }
                    this.renderCardModal();
                    if (this.state) this.renderGame();
                    this.showToast(`Pivot lines: ${this.pivotPatternIds.length}/2`);
                };
            });
        }

        // ─── PROVABLY FAIR CRYPTOGRAPHIC PROOF MODAL ────────────────────────
        openFairnessModal() {
            const st = this.state;
            if (!st || !st.fairness) return;
            const f = st.fairness;
            const body = document.getElementById('fairnessBody');

            if (!f.revealed) {
                body.innerHTML = `
                    <p style="font-size:0.86rem;line-height:1.5;color:var(--ink-muted)">
                        Before a single tile was dealt for <strong>Round ${st.roundNumber}</strong>, the server generated a fresh 256-bit cryptographic seed, ran an unbiased rejection-sampled Fisher-Yates shuffle over all 152 tiles, and locked the entire wall order with the SHA-256 commitment below:
                    </p>
                    <div>
                        <strong style="font-size:0.78rem;text-transform:uppercase;color:var(--ink-muted)">Live Round SHA-256 Wall Commitment</strong>
                        <div class="hash-box">${f.commitmentHash}</div>
                    </div>
                    <p style="font-size:0.82rem;color:var(--emerald-dark)">
                        ✓ Hidden hands and upcoming wall tiles are never sent to other clients or bots.<br>
                        ✓ Once this hand finishes, the 256-bit CSPRNG seed &amp; exact 152-tile wall sequence will unlock here so you can mathematically verify zero tampering!
                    </p>
                `;
            } else {
                const check = E.verifyFairShuffle(f.seed, f.initialWallOrder, f.commitmentHash, f.blankCount);
                const first30 = f.initialWallOrder.slice(0, 30).map(t => E.shortTileLabel(t.code)).join(' • ');
                body.innerHTML = `
                    <div class="${check.valid ? 'verify-ok' : 'concealed-badge'}">
                        ${check.valid
                            ? '✓ CRYPTOGRAPHIC PROOF VERIFIED! Recomputed Fisher-Yates shuffle & SHA-256 hash match 100%.'
                            : '✗ Verification mismatch detected.'}
                    </div>
                    <div>
                        <strong style="font-size:0.78rem;text-transform:uppercase;color:var(--ink-muted)">Committed SHA-256 Hash</strong>
                        <div class="hash-box">${f.commitmentHash}</div>
                    </div>
                    <div>
                        <strong style="font-size:0.78rem;text-transform:uppercase;color:var(--ink-muted)">Revealed 256-bit CSPRNG Seed</strong>
                        <div class="hash-box">${f.seed}</div>
                    </div>
                    <div>
                        <strong style="font-size:0.78rem;text-transform:uppercase;color:var(--ink-muted)">First 30 Dealt Wall Tiles (of 152)</strong>
                        <div class="hash-box">${first30} ...</div>
                    </div>
                `;
            }
            this.openModal('fairnessModal');
        }

        // ─── ROUND OVER MODAL ───────────────────────────────────────────────
        openRoundOverModal() {
            const st = this.state;
            if (!st) return;

            const title = document.getElementById('roundOverTitle');
            const sub = document.getElementById('roundOverSubtitle');
            const body = document.getElementById('roundOverBody');

            if (st.wallGame || !st.winner) {
                title.textContent = 'Wall Game — Draw';
                sub.textContent = `Round ${st.roundNumber} ended with 0 tiles left in the wall. East rotates next hand.`;
            } else {
                const w = st.winner;
                title.textContent = `MAHJONG! ${w.name} Wins!`;
                sub.textContent = w.isSelfPick
                    ? `Self-Picked from the Wall • ${w.win.section} (${w.win.points} pts${w.win.jokerlessBonus ? ' + 10 Jokerless' : ''}) • +${w.totalWon} pts`
                    : `Claimed from ${w.discarderName} • ${w.win.section} (${w.win.points} pts${w.win.jokerlessBonus ? ' + 10 Jokerless' : ''}) • +${w.totalWon} pts`;
            }

            let html = '';

            if (st.winner && st.winner.win) {
                const winPlayer = st.players[st.winner.seat];
                const segs = st.winner.win.display.map(seg => `<span class="seg-${seg.color}">${seg.text}</span>`).join(' ');
                const winTiles = [];
                if (winPlayer) {
                    for (const m of (winPlayer.exposed || [])) {
                        for (const t of m.tiles) winTiles.push(t);
                    }
                    for (const t of E.sortTiles(winPlayer.hand || [], 'suit')) {
                        winTiles.push(t);
                    }
                }
                html += `<div class="winner-hand-showcase">
                    <h4>🏆 ${this.esc(st.winner.name)}'s Winning Line &amp; Tiles</h4>
                    <div class="card-line-row pinned">
                        <div>
                            <div class="card-line-pattern">${segs}</div>
                            <div class="card-line-note">${this.esc(st.winner.win.note)}</div>
                        </div>
                        <span class="pts-badge">${st.winner.win.effectivePts} base</span>
                    </div>
                    <div class="winner-tiles-row">
                        ${winTiles.map(t => `<div class="tile-card sm">${T.renderTileSVG(t, this.themeId)}</div>`).join('')}
                    </div>
                </div>`;
            }

            // Scoreboard table
            html += `<table class="score-table">
                <thead><tr><th>Player</th><th>Wind</th><th>Round</th><th>Total Score</th></tr></thead>
                <tbody>
                    ${st.players.map(p => {
                        const d = st.roundScoreDelta[p.id] || 0;
                        const cls = d > 0 ? 'score-pos' : (d < 0 ? 'score-neg' : '');
                        return `<tr>
                            <td><strong>${this.esc(p.name)}</strong></td>
                            <td>${p.wind}</td>
                            <td class="${cls}">${d > 0 ? '+' + d : d}</td>
                            <td><strong>${p.score}</strong></td>
                        </tr>`;
                    }).join('')}
                </tbody>
            </table>`;

            // Revealed Hands
            html += `<div style="display:flex;flex-direction:column;gap:8px">`;
            for (const p of st.players) {
                const allTiles = [];
                for (const m of p.exposed) for (const t of m.tiles) allTiles.push(t);
                for (const t of E.sortTiles(p.hand || [], 'suit')) allTiles.push(t);
                html += `
                    <div class="reveal-row">
                        <strong style="font-size:0.82rem">${this.esc(p.name)} (${p.wind})</strong>
                        <div class="reveal-tiles">
                            ${allTiles.map(t => `<div class="tile-card xs">${T.renderTileSVG(t, this.themeId)}</div>`).join('')}
                        </div>
                    </div>
                `;
            }
            html += `</div>`;

            body.innerHTML = html;

            const canDealNext = (this.mode === 'solo') || this.isHost();
            const nextBtn = document.getElementById('btnNextRound');
            nextBtn.classList.toggle('hidden', !canDealNext);

            this.openModal('roundOverModal');
        }

        esc(str) {
            return String(str || '').replace(/[&<>"']/g, c => ({
                '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
            }[c]));
        }
    }

    window.addEventListener('DOMContentLoaded', () => {
        window.mahjApp = new MahjParlorApp();
    });
}());
