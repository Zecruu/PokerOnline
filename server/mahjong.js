/**
 * Mahj Parlor — Socket.IO Online Multiplayer Server Module
 *
 * Supports:
 * - Private rooms (6-char code) & Public Quick Match
 * - 2, 3, or 4 online players
 * - Host toggle: Pure 2P/3P/4P table OR Fill empty seats with fair AI bots
 * - Configurable Hold Timer: 30s / No Timer (Unlimited) / Fast (12s) + manual Hold/Resume
 * - Full Reconnect by Room Code for BOTH Players & Host (Lobby, Mid-Game, Round Over)
 *   using persistent playerToken + fallback name match on disconnected human seats
 * - Strict server-authoritative game state & per-socket hidden-information filtering
 */
const crypto = require('crypto');
const MahjEngine = require('../games/mahj-parlor/engine');

const HOLD_TIMER_MS = 30000;
const FAST_CLAIM_MS = 12000;
const BOT_STEP_DELAY_MS = 700;
const EMPTY_ROOM_TTL_MS = 15 * 60 * 1000; // Keep disconnected rooms alive 15 minutes so host & players can rejoin!
const VALID_THEMES = ['porcelain', 'miami', 'christmas', 'medieval', 'blossom', 'jade', 'safari', 'zebra', 'rainbow', 'pastelrainbow'];

function getClaimTimeoutMs(mode, isHeld) {
    if (mode === 'off') return 0; // 0 = No timer (unlimited)
    if (isHeld) return HOLD_TIMER_MS;
    return mode === '12s' ? FAST_CLAIM_MS : HOLD_TIMER_MS;
}

function generateRoomCode(existingRooms) {
    const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    for (let attempt = 0; attempt < 20; attempt++) {
        let code = '';
        for (let i = 0; i < 6; i++) {
            code += alphabet[crypto.randomInt(alphabet.length)];
        }
        if (!existingRooms[code]) return code;
    }
    return crypto.randomBytes(3).toString('hex').toUpperCase();
}

function resolvePlayerToken(data, socket) {
    const raw = String((data && data.playerToken) || '').trim();
    if (raw.length >= 6 && raw.length <= 64) return raw;
    if (socket.data && socket.data.playerToken) return socket.data.playerToken;
    return 'tok_' + socket.id;
}

function registerMahjongHandlers(io) {
    const rooms = {};

    function clearRoomTimers(room) {
        if (room.botTimer) { clearTimeout(room.botTimer); room.botTimer = null; }
        if (room.claimTimer) { clearTimeout(room.claimTimer); room.claimTimer = null; }
        if (room.holdTimer) { clearTimeout(room.holdTimer); room.holdTimer = null; }
    }

    function clearCleanupTimer(room) {
        if (room.cleanupTimer) { clearTimeout(room.cleanupTimer); room.cleanupTimer = null; }
    }

    function scheduleCleanupIfEmpty(room) {
        clearCleanupTimer(room);
        const anyConnected = room.lobbyPlayers.some(p => p.connected);
        if (!anyConnected) {
            room.cleanupTimer = setTimeout(() => {
                if (rooms[room.code] && !rooms[room.code].lobbyPlayers.some(p => p.connected)) {
                    clearRoomTimers(rooms[room.code]);
                    delete rooms[room.code];
                }
            }, EMPTY_ROOM_TTL_MS);
        }
    }

    function lobbyPayload(room) {
        return {
            code: room.code,
            hostToken: room.hostToken,
            hostId: room.hostToken,
            isPublic: room.isPublic,
            settings: room.settings,
            status: room.status,
            players: room.lobbyPlayers.map(p => ({
                id: p.token,
                token: p.token,
                name: p.name,
                connected: !!p.connected,
                isHost: p.token === room.hostToken
            }))
        };
    }

    function emitLobby(room) {
        io.to(`mahj:${room.code}`).emit('mahj:lobbyUpdate', lobbyPayload(room));
    }

    function emitGameState(room) {
        if (!room.game) return;
        const holdMode = room.settings.holdTimerMode || '30s';
        const isHeld = !!(room.game.pendingDiscard && room.game.pendingDiscard.heldBy !== null);
        const claimTimeoutMs = getClaimTimeoutMs(holdMode, isHeld);

        for (const p of room.game.players) {
            if (!p.originalHuman) continue;
            const lobbyEntry = room.lobbyPlayers.find(lp => lp.token === p.id);
            if (!lobbyEntry || !lobbyEntry.connected || !lobbyEntry.socketId) continue;
            const sock = io.sockets.sockets.get(lobbyEntry.socketId);
            if (sock) {
                sock.emit('mahj:state', {
                    roomCode: room.code,
                    hostToken: room.hostToken,
                    hostId: room.hostToken,
                    myToken: p.id,
                    settings: room.settings,
                    claimTimeoutMs,
                    holdDurationMs: holdMode === 'off' ? 0 : HOLD_TIMER_MS,
                    state: room.game.getViewForPlayer(p.seat)
                });
            }
        }
        scheduleTimers(room);
    }

    function scheduleTimers(room) {
        clearRoomTimers(room);
        const game = room.game;
        if (!game || game.phase === 'round_over') return;

        // If nobody is currently connected, pause timers until someone reconnects!
        if (!room.lobbyPlayers.some(lp => lp.connected)) return;

        const holdMode = room.settings.holdTimerMode || '30s';

        // 0. Active Table Hold pauses bots (auto-releases after 30s if timed)
        if (game.tableHold) {
            if (holdMode !== 'off') {
                const elapsed = Date.now() - game.tableHold.heldAt;
                const remaining = Math.max(250, HOLD_TIMER_MS - elapsed);
                room.holdTimer = setTimeout(() => {
                    room.holdTimer = null;
                    if (!rooms[room.code] || !room.game || !room.game.tableHold) return;
                    room.game.releaseHold(null);
                    emitGameState(room);
                }, remaining);
            }
            return;
        }

        // 1. Check if bots need to act
        let botNeedsTurn = false;
        if (game.phase === 'charleston') {
            for (let s = 0; s < game.seatCount; s++) {
                if (game.players[s].isBot && game.charlestonSubmissions[s] === undefined) {
                    botNeedsTurn = true;
                    break;
                }
            }
        } else if (game.phase === 'claim_window' && game.pendingDiscard) {
            for (const sStr of Object.keys(game.pendingDiscard.eligible)) {
                const s = Number(sStr);
                if (game.players[s].isBot && !game.pendingDiscard.responses[s]) {
                    botNeedsTurn = true;
                    break;
                }
            }
        } else if (game.phase === 'play_draw' || game.phase === 'play_discard') {
            if (game.players[game.currentTurn] && game.players[game.currentTurn].isBot) {
                botNeedsTurn = true;
            }
        }

        if (botNeedsTurn) {
            room.botTimer = setTimeout(() => {
                room.botTimer = null;
                if (!rooms[room.code] || !room.game) return;
                const acted = room.game.stepBots();
                if (acted) emitGameState(room);
            }, BOT_STEP_DELAY_MS);
        }

        // 2. Claim window timer (skipped when holdTimerMode === 'off')
        if (game.phase === 'claim_window' && game.pendingDiscard && holdMode !== 'off') {
            const isHeld = game.pendingDiscard.heldBy !== null;
            const timeoutMs = getClaimTimeoutMs(holdMode, isHeld);
            const startTime = isHeld ? game.pendingDiscard.heldAt : game.pendingDiscard.openedAt;
            const elapsed = Date.now() - startTime;
            const remaining = Math.max(250, timeoutMs - elapsed);
            room.claimTimer = setTimeout(() => {
                room.claimTimer = null;
                if (!rooms[room.code] || !room.game || room.game.phase !== 'claim_window') return;
                room.game.forceExpireClaimWindow();
                emitGameState(room);
            }, remaining);
        }
    }

    function buildSeatsForRoom(room) {
        const humans = room.lobbyPlayers.map(p => ({
            id: p.token,
            name: p.name,
            isBot: false,
            connected: !!p.connected
        }));
        const seats = humans.slice();
        if (room.settings.fillWithBots) {
            const desired = Math.max(2, Math.min(4, room.settings.targetSeats || 4));
            let botIdx = 0;
            while (seats.length < desired) {
                seats.push({
                    id: `bot_${room.code}_${botIdx}`,
                    name: MahjEngine.BOT_NAMES[botIdx % MahjEngine.BOT_NAMES.length],
                    isBot: true,
                    connected: true
                });
                botIdx++;
            }
        }
        return seats;
    }

    function startNewRound(room, isNextRound) {
        const seats = isNextRound
            ? room.game.players.map(p => {
                const lp = room.lobbyPlayers.find(x => x.token === p.id);
                return {
                    id: p.id,
                    name: p.name.replace(/ \(Bot\)$/, ''),
                    isBot: p.isBot,
                    connected: lp ? !!lp.connected : true
                };
            })
            : buildSeatsForRoom(room);

        if (seats.length < 2) {
            return { ok: false, error: 'Need at least 2 players (or enable "Fill empty seats with AI bots").' };
        }

        const prevGame = room.game;
        const roundNumber = isNextRound && prevGame ? prevGame.roundNumber + 1 : 1;
        const dealerSeat = isNextRound && prevGame
            ? (prevGame.dealerSeat + 1) % seats.length
            : undefined;
        const scores = isNextRound && prevGame ? prevGame.scores : {};

        room.game = new MahjEngine.MahjGame({
            players: seats,
            charlestonMode: room.settings.charlestonMode || 'full',
            holdTimerMode: room.settings.holdTimerMode || '30s',
            assistMode: room.settings.assistMode || 'beginner',
            botDifficulty: room.settings.botDifficulty || 'normal',
            blankCount: room.settings.blankCount || 0,
            roundNumber,
            dealerSeat,
            scores
        });
        // Preserve originalHuman metadata across rounds for human seats
        for (const p of room.game.players) {
            if (room.lobbyPlayers.some(lp => lp.token === p.id)) {
                p.originalHuman = true;
            }
        }
        room.status = 'playing';
        emitGameState(room);
        return { ok: true };
    }

    function findSocketRoom(socket, data) {
        let code = socket.data && socket.data.mahjRoom;
        if (!code && data && data.code) {
            code = String(data.code).trim().toUpperCase();
        }
        return code ? rooms[code] : null;
    }

    function resolveRoomAndSeat(socket, data, ack) {
        const room = findSocketRoom(socket, data);
        if (!room || !room.game) {
            const err = { ok: false, error: 'Table session expired or server restarted — click Reconnect or start a new table.' };
            socket.emit('mahj:error', err);
            if (typeof ack === 'function') ack(err);
            return { room: null, seat: -1 };
        }
        let tok = socket.data && socket.data.playerToken;
        if (!tok && data && data.playerToken) {
            tok = String(data.playerToken).trim();
        }
        let seat = tok ? room.game.getSeatByPlayerId(tok) : -1;

        // Auto-reattach socket cleanly if token matches a seat in this room!
        if (seat !== -1 && (!socket.data.mahjRoom || socket.data.playerToken !== tok)) {
            const entry = room.lobbyPlayers.find(lp => lp.token === tok);
            if (entry) {
                attachSocketToLobbyEntry(room, entry, socket, entry.name);
            } else {
                socket.join(`mahj:${room.code}`);
                socket.data.mahjRoom = room.code;
                socket.data.playerToken = tok;
            }
        }

        if (seat === -1) {
            const err = { ok: false, error: 'Your seat was not found on this table — try reconnecting with the room code.' };
            socket.emit('mahj:error', err);
            if (typeof ack === 'function') ack(err);
            return { room: null, seat: -1 };
        }
        return { room, seat };
    }

    function getSocketSeat(room, socket) {
        if (!room || !room.game) return -1;
        const tok = socket.data && socket.data.playerToken;
        if (!tok) return -1;
        return room.game.getSeatByPlayerId(tok);
    }

    function attachSocketToLobbyEntry(room, entry, socket, newName) {
        // Disconnect old socket from room if still lingering
        if (entry.socketId && entry.socketId !== socket.id) {
            const oldSock = io.sockets.sockets.get(entry.socketId);
            if (oldSock) {
                oldSock.leave(`mahj:${room.code}`);
                if (oldSock.data) oldSock.data.mahjRoom = null;
            }
        }
        entry.socketId = socket.id;
        entry.connected = true;
        entry.disconnectedAt = null;
        if (newName) entry.name = newName;

        socket.join(`mahj:${room.code}`);
        socket.data.mahjRoom = room.code;
        socket.data.playerToken = entry.token;
        clearCleanupTimer(room);

        // If game is in progress, reclaim their exact seat (even if a bot subbed in!)
        if (room.game) {
            const seat = room.game.getSeatByPlayerId(entry.token);
            if (seat !== -1) {
                const gp = room.game.players[seat];
                gp.connected = true;
                gp.isBot = false;
                gp.name = entry.name;
                room.game.log(`${entry.name} reconnected to the table!`);
            }
        }
    }

    /**
     * Explicit leave (user clicked "Leave Table") -> removes from lobby or converts to bot permanently.
     */
    function leaveCurrentRoomExplicit(socket) {
        const room = findSocketRoom(socket);
        if (!room) return;
        const code = room.code;
        const tok = socket.data && socket.data.playerToken;
        socket.leave(`mahj:${code}`);
        socket.data.mahjRoom = null;

        if (room.status === 'lobby') {
            room.lobbyPlayers = room.lobbyPlayers.filter(p => p.token !== tok);
            if (room.lobbyPlayers.length === 0) {
                clearRoomTimers(room);
                clearCleanupTimer(room);
                delete rooms[code];
                return;
            }
            if (room.hostToken === tok) {
                const nextHost = room.lobbyPlayers.find(p => p.connected) || room.lobbyPlayers[0];
                room.hostToken = nextHost.token;
            }
            emitLobby(room);
            scheduleCleanupIfEmpty(room);
            return;
        }

        if (room.game) {
            const seat = room.game.getSeatByPlayerId(tok);
            if (seat !== -1) {
                const p = room.game.players[seat];
                p.isBot = true;
                p.connected = true;
                p.originalHuman = false;
                if (!p.name.endsWith('(Bot)')) p.name = `${p.name} (Bot)`;
                room.game.log(`${p.name} took over after player left.`);
            }
            room.lobbyPlayers = room.lobbyPlayers.filter(p => p.token !== tok);
            if (room.lobbyPlayers.length === 0) {
                clearRoomTimers(room);
                clearCleanupTimer(room);
                delete rooms[code];
                return;
            }
            if (room.hostToken === tok) {
                const nextHost = room.lobbyPlayers.find(p => p.connected) || room.lobbyPlayers[0];
                room.hostToken = nextHost.token;
            }
            emitGameState(room);
            scheduleCleanupIfEmpty(room);
        }
    }

    /**
     * Accidental disconnect (network drop, phone sleep, refresh) ->
     * PRESERVE seat, tiles, score, AND Host crown so both players & host can reconnect via room code!
     */
    function handleUnexpectedDisconnect(socket) {
        const room = findSocketRoom(socket);
        if (!room) return;
        const tok = socket.data && socket.data.playerToken;
        const entry = room.lobbyPlayers.find(p => p.token === tok && p.socketId === socket.id);
        if (!entry) return;

        entry.connected = false;
        entry.socketId = null;
        entry.disconnectedAt = Date.now();

        if (room.status === 'lobby') {
            emitLobby(room);
            scheduleCleanupIfEmpty(room);
            return;
        }

        if (room.game) {
            const seat = room.game.getSeatByPlayerId(tok);
            if (seat !== -1) {
                room.game.players[seat].connected = false;
                room.game.log(`${entry.name} disconnected — can rejoin with code ${room.code}.`);
            }
            emitGameState(room);
            scheduleCleanupIfEmpty(room);
        }
    }

    /**
     * Shared reconnect / join logic:
     * 1. Matches existing playerToken in room (works for Host & Players in Lobby OR Mid-Game!)
     * 2. Fallback: if user switched device/browser & entered same room code + same name of a disconnected seat,
     *    reclaims that disconnected seat cleanly!
     * 3. Otherwise joins as a new player if room is still in Lobby and has an open seat.
     */
    function handleJoinOrReconnect(socket, data, ack) {
        const code = String((data && data.code) || '').trim().toUpperCase();
        const name = String((data && data.playerName) || 'Player').trim().slice(0, 18) || 'Player';
        const token = resolvePlayerToken(data, socket);

        const room = rooms[code];
        if (!room) {
            const err = { ok: false, error: 'Room not found or expired. Check the 6-letter code.' };
            socket.emit('mahj:error', err);
            if (typeof ack === 'function') ack(err);
            return;
        }

        // Case 1: Reconnect by exact playerToken (works for BOTH Host & Players, in Lobby or Mid-Game!)
        let existing = room.lobbyPlayers.find(p => p.token === token);

        // Case 2: Reconnect on a new device/tab by matching Name of a disconnected human seat
        if (!existing) {
            const lower = name.toLowerCase();
            existing = room.lobbyPlayers.find(p => !p.connected && p.name.toLowerCase() === lower);
            if (existing) {
                // Keep seat's stable token so game state & hostToken stay linked seamlessly!
                socket.data.playerToken = existing.token;
            }
        }

        if (existing) {
            // Detach from any DIFFERENT room first
            if (socket.data.mahjRoom && socket.data.mahjRoom !== code) {
                leaveCurrentRoomExplicit(socket);
            }
            attachSocketToLobbyEntry(room, existing, socket, name);

            if (room.status === 'lobby') {
                const payload = lobbyPayload(room);
                socket.emit('mahj:roomJoined', { ...payload, myToken: existing.token, reconnected: true });
                emitLobby(room);
                if (typeof ack === 'function') ack({ ok: true, room: payload, reconnected: true, myToken: existing.token });
            } else {
                emitGameState(room);
                if (typeof ack === 'function') ack({ ok: true, reconnected: true, roomCode: room.code, myToken: existing.token, isHost: room.hostToken === existing.token });
            }
            return;
        }

        // Case 3: Brand-new player attempting to join
        if (room.status !== 'lobby') {
            // Helpful error telling them how to reclaim a disconnected seat
            const disconnectedNames = room.lobbyPlayers.filter(p => !p.connected).map(p => p.name);
            const hint = disconnectedNames.length > 0
                ? ` That game is in progress — to reconnect, enter your exact player name (${disconnectedNames.join(', ')}).`
                : ' That table is already in progress and all players are connected.';
            const err = { ok: false, error: hint.trim() };
            socket.emit('mahj:error', err);
            if (typeof ack === 'function') ack(err);
            return;
        }

        if (room.lobbyPlayers.length >= room.settings.targetSeats) {
            const err = { ok: false, error: `Room is full (${room.settings.targetSeats}/${room.settings.targetSeats} seats).` };
            socket.emit('mahj:error', err);
            if (typeof ack === 'function') ack(err);
            return;
        }

        leaveCurrentRoomExplicit(socket);
        const newEntry = { token, socketId: socket.id, name, connected: true, disconnectedAt: null };
        room.lobbyPlayers.push(newEntry);
        socket.join(`mahj:${code}`);
        socket.data.mahjRoom = code;
        socket.data.playerToken = token;
        clearCleanupTimer(room);

        const payload = lobbyPayload(room);
        socket.emit('mahj:roomJoined', { ...payload, myToken: token, reconnected: false });
        emitLobby(room);
        if (typeof ack === 'function') ack({ ok: true, room: payload, myToken: token, reconnected: false });
    }

    io.on('connection', (socket) => {
        socket.on('mahj:createRoom', (data, ack) => {
            leaveCurrentRoomExplicit(socket);
            const name = String((data && data.playerName) || 'Player').trim().slice(0, 18) || 'Player';
            const token = resolvePlayerToken(data, socket);
            const targetSeats = [2, 3, 4].includes(Number(data && data.targetSeats)) ? Number(data.targetSeats) : 4;
            const fillWithBots = !!(data && data.fillWithBots);
            const charlestonMode = ['full', 'quick', 'off'].includes(data && data.charlestonMode) ? data.charlestonMode : 'full';
            const holdTimerMode = ['30s', 'off', '12s'].includes(data && data.holdTimerMode) ? data.holdTimerMode : '30s';
            const assistMode = (data && data.assistMode === 'pro') ? 'pro' : 'beginner';
            const botDifficulty = ['easy', 'normal', 'hard'].includes(data && data.botDifficulty) ? data.botDifficulty : 'normal';
            const blankCount = [0, 2, 4, 6].includes(Number(data && data.blankCount)) ? Number(data.blankCount) : 0;
            const tileTheme = VALID_THEMES.includes(data && data.tileTheme) ? data.tileTheme : 'porcelain';
            const isPublic = !!(data && data.isPublic);

            const code = generateRoomCode(rooms);
            const room = {
                code,
                hostToken: token,
                isPublic,
                status: 'lobby',
                settings: { targetSeats, fillWithBots, charlestonMode, holdTimerMode, assistMode, botDifficulty, blankCount, tileTheme },
                lobbyPlayers: [{ token, socketId: socket.id, name, connected: true, disconnectedAt: null }],
                game: null,
                botTimer: null,
                claimTimer: null,
                holdTimer: null,
                cleanupTimer: null
            };
            rooms[code] = room;
            socket.join(`mahj:${code}`);
            socket.data.mahjRoom = code;
            socket.data.playerToken = token;

            const payload = lobbyPayload(room);
            socket.emit('mahj:roomJoined', { ...payload, myToken: token, reconnected: false });
            if (typeof ack === 'function') ack({ ok: true, room: payload, myToken: token });
        });

        socket.on('mahj:joinRoom', (data, ack) => {
            handleJoinOrReconnect(socket, data, ack);
        });

        socket.on('mahj:reconnect', (data, ack) => {
            handleJoinOrReconnect(socket, data, ack);
        });

        socket.on('mahj:quickMatch', (data, ack) => {
            const name = String((data && data.playerName) || 'Player').trim().slice(0, 18) || 'Player';
            const token = resolvePlayerToken(data, socket);
            const targetSeats = [2, 3, 4].includes(Number(data && data.targetSeats)) ? Number(data.targetSeats) : 4;

            leaveCurrentRoomExplicit(socket);

            const openRoom = Object.values(rooms).find(r =>
                r.isPublic &&
                r.status === 'lobby' &&
                r.settings.targetSeats === targetSeats &&
                r.lobbyPlayers.some(p => p.connected) &&
                r.lobbyPlayers.length < r.settings.targetSeats
            );

            if (openRoom) {
                openRoom.lobbyPlayers.push({ token, socketId: socket.id, name, connected: true, disconnectedAt: null });
                socket.join(`mahj:${openRoom.code}`);
                socket.data.mahjRoom = openRoom.code;
                socket.data.playerToken = token;
                clearCleanupTimer(openRoom);
                const payload = lobbyPayload(openRoom);
                socket.emit('mahj:roomJoined', { ...payload, myToken: token, reconnected: false });
                emitLobby(openRoom);
                if (typeof ack === 'function') ack({ ok: true, room: payload, matched: true, myToken: token });
                if (openRoom.lobbyPlayers.length === openRoom.settings.targetSeats) {
                    startNewRound(openRoom, false);
                }
                return;
            }

            const code = generateRoomCode(rooms);
            const room = {
                code,
                hostToken: token,
                isPublic: true,
                status: 'lobby',
                settings: { targetSeats, fillWithBots: false, charlestonMode: 'quick', holdTimerMode: '30s', assistMode: 'beginner', botDifficulty: 'normal', blankCount: 0, tileTheme: VALID_THEMES.includes(data && data.tileTheme) ? data.tileTheme : 'porcelain' },
                lobbyPlayers: [{ token, socketId: socket.id, name, connected: true, disconnectedAt: null }],
                game: null,
                botTimer: null,
                claimTimer: null,
                holdTimer: null,
                cleanupTimer: null
            };
            rooms[code] = room;
            socket.join(`mahj:${code}`);
            socket.data.mahjRoom = code;
            socket.data.playerToken = token;
            const payload = lobbyPayload(room);
            socket.emit('mahj:roomJoined', { ...payload, myToken: token, reconnected: false });
            if (typeof ack === 'function') ack({ ok: true, room: payload, matched: false, myToken: token });
        });

        socket.on('mahj:updateSettings', (data) => {
            const room = findSocketRoom(socket);
            if (!room || room.status !== 'lobby' || room.hostToken !== socket.data.playerToken) return;
            if ([2, 3, 4].includes(Number(data && data.targetSeats))) {
                const nextTarget = Number(data.targetSeats);
                if (nextTarget >= room.lobbyPlayers.length) {
                    room.settings.targetSeats = nextTarget;
                }
            }
            if (typeof (data && data.fillWithBots) === 'boolean') {
                room.settings.fillWithBots = data.fillWithBots;
            }
            if (['full', 'quick', 'off'].includes(data && data.charlestonMode)) {
                room.settings.charlestonMode = data.charlestonMode;
            }
            if (['30s', 'off', '12s'].includes(data && data.holdTimerMode)) {
                room.settings.holdTimerMode = data.holdTimerMode;
            }
            if (['beginner', 'pro'].includes(data && data.assistMode)) {
                room.settings.assistMode = data.assistMode;
            }
            if (['easy', 'normal', 'hard'].includes(data && data.botDifficulty)) {
                room.settings.botDifficulty = data.botDifficulty;
            }
            if ([0, 2, 4, 6].includes(Number(data && data.blankCount))) {
                room.settings.blankCount = Number(data.blankCount);
            }
            if (VALID_THEMES.includes(data && data.tileTheme)) {
                room.settings.tileTheme = data.tileTheme;
            }
            emitLobby(room);
        });

        socket.on('mahj:startGame', (_, ack) => {
            const room = findSocketRoom(socket);
            if (!room || room.status !== 'lobby') return;
            if (room.hostToken !== socket.data.playerToken) {
                const err = { ok: false, error: 'Only the host can start the table.' };
                socket.emit('mahj:error', err);
                if (typeof ack === 'function') ack(err);
                return;
            }
            const res = startNewRound(room, false);
            if (!res.ok) socket.emit('mahj:error', res);
            if (typeof ack === 'function') ack(res);
        });

        socket.on('mahj:nextRound', (data, ack) => {
            const room = findSocketRoom(socket, data);
            if (!room || !room.game || room.game.phase !== 'round_over') return;
            const tok = (socket.data && socket.data.playerToken) || (data && data.playerToken);
            if (room.hostToken !== tok) {
                const err = { ok: false, error: 'Waiting for host to deal next hand.' };
                socket.emit('mahj:error', err);
                if (typeof ack === 'function') ack(err);
                return;
            }
            const res = startNewRound(room, true);
            if (typeof ack === 'function') ack(res);
        });

        // Host can optionally have a fair Bot temporarily sub in for a disconnected player
        // (the player can STILL reconnect later via the room code and reclaim their seat!)
        socket.on('mahj:subBotForSeat', (data, ack) => {
            const room = findSocketRoom(socket);
            if (!room || !room.game) return;
            if (room.hostToken !== socket.data.playerToken) {
                const err = { ok: false, error: 'Only the host can assign a temporary bot.' };
                socket.emit('mahj:error', err);
                if (typeof ack === 'function') ack(err);
                return;
            }
            const seat = Number(data && data.seat);
            const p = room.game.players[seat];
            if (!p || p.connected) {
                const err = { ok: false, error: 'Seat is currently connected.' };
                if (typeof ack === 'function') ack(err);
                return;
            }
            p.isBot = true;
            if (!p.name.endsWith(' (Bot)')) p.name = `${p.name} (Bot)`;
            room.game.log(`Fair AI Bot temporarily covering for ${p.name.replace(/ \(Bot\)$/, '')} (they can still rejoin with code ${room.code}).`);
            emitGameState(room);
            if (typeof ack === 'function') ack({ ok: true });
        });

        socket.on('mahj:charlestonPass', (data, ack) => {
            const { room, seat } = resolveRoomAndSeat(socket, data, ack);
            if (seat === -1) return;
            const res = room.game.submitCharlestonPass(seat, data && data.tileUids, data && data.blindCount);
            if (!res.ok) socket.emit('mahj:error', res);
            else emitGameState(room);
            if (typeof ack === 'function') ack(res);
        });

        socket.on('mahj:charlestonVote', (data, ack) => {
            const { room, seat } = resolveRoomAndSeat(socket, data, ack);
            if (seat === -1) return;
            const res = room.game.submitCharlestonVote(seat, !!(data && data.agree));
            if (!res.ok) socket.emit('mahj:error', res);
            else emitGameState(room);
            if (typeof ack === 'function') ack(res);
        });

        socket.on('mahj:courtesyPass', (data, ack) => {
            const { room, seat } = resolveRoomAndSeat(socket, data, ack);
            if (seat === -1) return;
            const res = room.game.submitCourtesyPass(seat, (data && data.tileUids) || []);
            if (!res.ok) socket.emit('mahj:error', res);
            else emitGameState(room);
            if (typeof ack === 'function') ack(res);
        });

        socket.on('mahj:draw', (data, ack) => {
            const { room, seat } = resolveRoomAndSeat(socket, data, ack);
            if (seat === -1) return;
            const res = room.game.drawTile(seat);
            if (!res.ok) socket.emit('mahj:error', res);
            else emitGameState(room);
            if (typeof ack === 'function') ack(res);
        });

        socket.on('mahj:discard', (data, ack) => {
            const { room, seat } = resolveRoomAndSeat(socket, data, ack);
            if (seat === -1) return;
            const res = room.game.discardTile(seat, data && data.tileUid);
            if (!res.ok) socket.emit('mahj:error', res);
            else emitGameState(room);
            if (typeof ack === 'function') ack(res);
        });

        socket.on('mahj:claim', (data, ack) => {
            const { room, seat } = resolveRoomAndSeat(socket, data, ack);
            if (seat === -1) return;
            const res = room.game.submitClaim(seat, data && data.type);
            if (!res.ok) socket.emit('mahj:error', res);
            else emitGameState(room);
            if (typeof ack === 'function') ack(res);
        });

        socket.on('mahj:hold', (data, ack) => {
            const { room, seat } = resolveRoomAndSeat(socket, data, ack);
            if (seat === -1) return;
            const res = room.game.holdTable(seat);
            if (!res.ok) socket.emit('mahj:error', res);
            else emitGameState(room);
            if (typeof ack === 'function') ack(res);
        });

        socket.on('mahj:releaseHold', (data, ack) => {
            const { room, seat } = resolveRoomAndSeat(socket, data, ack);
            if (seat === -1) return;
            const res = room.game.releaseHold(seat);
            if (!res.ok) socket.emit('mahj:error', res);
            else emitGameState(room);
            if (typeof ack === 'function') ack(res);
        });

        socket.on('mahj:jokerSwap', (data, ack) => {
            const { room, seat } = resolveRoomAndSeat(socket, data, ack);
            if (seat === -1) return;
            const res = room.game.swapJoker(
                seat,
                Number(data && data.targetSeat),
                Number(data && data.meldIndex),
                data && data.naturalTileUid
            );
            if (!res.ok) socket.emit('mahj:error', res);
            else emitGameState(room);
            if (typeof ack === 'function') ack(res);
        });

        socket.on('mahj:blankSwap', (data, ack) => {
            const { room, seat } = resolveRoomAndSeat(socket, data, ack);
            if (seat === -1) return;
            const res = room.game.swapBlank(
                seat,
                Number(data && data.discardIndex),
                data && data.blankTileUid
            );
            if (!res.ok) socket.emit('mahj:error', res);
            else emitGameState(room);
            if (typeof ack === 'function') ack(res);
        });

        socket.on('mahj:declareMahjong', (data, ack) => {
            const { room, seat } = resolveRoomAndSeat(socket, data, ack);
            if (seat === -1) return;
            const res = room.game.declareSelfMahjong(seat);
            if (!res.ok) socket.emit('mahj:error', res);
            else emitGameState(room);
            if (typeof ack === 'function') ack(res);
        });

        socket.on('mahj:emote', (data) => {
            const room = findSocketRoom(socket);
            const seat = getSocketSeat(room, socket);
            if (seat === -1) return;
            const text = String((data && data.text) || '').trim().slice(0, 32);
            if (!text) return;
            io.to(`mahj:${room.code}`).emit('mahj:emote', {
                seat,
                name: room.game.players[seat].name,
                text
            });
        });

        socket.on('mahj:leaveRoom', () => {
            leaveCurrentRoomExplicit(socket);
        });

        socket.on('disconnect', () => {
            handleUnexpectedDisconnect(socket);
        });
    });

    return { rooms };
}

module.exports = { registerMahjongHandlers };
