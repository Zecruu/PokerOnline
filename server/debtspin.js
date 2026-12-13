/**
 * Debt Spin — Socket.IO Online Multiplayer Server Module (`ds:*`)
 *
 * - 2 to 4 players online (plus optional "Fill with Bots")
 * - Players start with $500 cash ($0 debt); hit $1,000 Debt = Eliminated
 * - Server-authoritative rolls, Power Card draws, Free Property picks,
 *   trespassing fees, Debt tiles, and holdable Power Card privacy
 */
const crypto = require('crypto');
const Engine = require('../games/debt-spin/engine');

const MAX_PLAYERS = 4;
const BOT_STEP_MS = 950;
const WALK_STEP_MS = 280;
const EMPTY_ROOM_TTL_MS = 15 * 60 * 1000;
const DISCONNECT_TURN_SKIP_MS = 15000;

function generateRoomCode(existingRooms) {
    const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    for (let i = 0; i < 25; i++) {
        let code = '';
        for (let c = 0; c < 6; c++) code += alphabet[crypto.randomInt(alphabet.length)];
        if (!existingRooms[code]) return code;
    }
    return crypto.randomBytes(3).toString('hex').toUpperCase();
}

function sanitizeName(raw, fallback) {
    const t = String(raw || '').trim().replace(/\s+/g, ' ').slice(0, 16);
    return t || fallback;
}

function resolveToken(data, socket) {
    const raw = String((data && data.playerToken) || '').trim();
    if (raw.length >= 6 && raw.length <= 64) return raw;
    if (socket.data && socket.data.dsToken) return socket.data.dsToken;
    return 'ds_' + socket.id;
}

function normalizeLobbySettings(raw) {
    const src = raw && typeof raw === 'object' ? raw : {};
    return {
        startingCash: [300, 500, 750].includes(Number(src.startingCash)) ? Number(src.startingCash) : Engine.STARTING_CASH,
        debtLimit: [750, 1000, 1500].includes(Number(src.debtLimit)) ? Number(src.debtLimit) : Engine.DEBT_LIMIT,
        turnTimeSec: [0, 20, 35, 60].includes(Number(src.turnTimeSec)) ? Number(src.turnTimeSec) : 0,
        fillBots: !!src.fillBots,
        targetSeats: [2, 3, 4].includes(Number(src.targetSeats)) ? Number(src.targetSeats) : 4
    };
}

function registerDebtSpinHandlers(io, opts = {}) {
    const rooms = {};
    const botStepMs = Number.isFinite(opts.botStepMs) ? opts.botStepMs : BOT_STEP_MS;
    const walkStepMs = Number.isFinite(opts.walkStepMs) ? opts.walkStepMs : WALK_STEP_MS;
    const disconnectSkipMs = Number.isFinite(opts.disconnectSkipMs) ? opts.disconnectSkipMs : DISCONNECT_TURN_SKIP_MS;
    const emptyTtlMs = Number.isFinite(opts.emptyTtlMs) ? opts.emptyTtlMs : EMPTY_ROOM_TTL_MS;

    function clearRoomTimers(room) {
        if (room.botTimer) { clearTimeout(room.botTimer); room.botTimer = null; }
        if (room.turnTimer) { clearTimeout(room.turnTimer); room.turnTimer = null; }
        if (room.disconnectTimer) { clearTimeout(room.disconnectTimer); room.disconnectTimer = null; }
    }

    function clearCleanupTimer(room) {
        if (room.cleanupTimer) { clearTimeout(room.cleanupTimer); room.cleanupTimer = null; }
    }

    function scheduleCleanupIfEmpty(room) {
        clearCleanupTimer(room);
        if (!room.players.some((p) => p.connected)) {
            room.cleanupTimer = setTimeout(() => {
                const live = rooms[room.code];
                if (live && !live.players.some((p) => p.connected)) {
                    clearRoomTimers(live);
                    delete rooms[room.code];
                }
            }, emptyTtlMs);
        }
    }

    function lobbyPayload(room) {
        return {
            code: room.code,
            hostToken: room.hostToken,
            status: room.status,
            settings: { ...room.settings },
            players: room.players.map((p, index) => ({
                index,
                token: p.token,
                name: p.name,
                color: p.color,
                connected: !!p.connected,
                isHost: p.token === room.hostToken
            }))
        };
    }

    function emitLobby(room) {
        io.to(`ds:${room.code}`).emit('ds:lobbyUpdate', lobbyPayload(room));
    }

    function emitGameState(room) {
        if (!room.game) return;
        const turnSec = room.game.settings.turnTimeSec || 0;
        const turnDeadline = (room.game.phase !== 'finished' && turnSec > 0)
            ? room.game.turnStartedAt + turnSec * 1000
            : null;

        for (const p of room.players) {
            if (!p.connected || !p.socketId) continue;
            const targetSock = io.sockets.sockets.get(p.socketId);
            if (!targetSock) continue;
            targetSock.emit('ds:gameState', {
                code: room.code,
                hostToken: room.hostToken,
                myToken: p.token,
                turnDeadline,
                state: Engine.getSnapshotForViewer(room.game, p.token)
            });
        }
    }

    function scheduleNextAutomation(room, extraDelayMs) {
        clearRoomTimers(room);
        if (!room.game || room.game.phase === 'finished') {
            if (room.game && room.game.phase === 'finished' && room.status !== 'finished') {
                room.status = 'finished';
                emitLobby(room);
            }
            return;
        }

        const active = room.game.players[room.game.currentTurn];
        if (!active) return;

        if (active.isBot) {
            const delay = botStepMs + (extraDelayMs || 0);
            room.botTimer = setTimeout(() => {
                room.botTimer = null;
                if (!rooms[room.code] || !room.game || room.game.phase === 'finished') return;
                const step = Engine.runBotStep(room.game);
                emitGameState(room);
                const walkExtra = (step && step.action === 'roll' && step.res && step.res.dice)
                    ? step.res.dice * walkStepMs
                    : 0;
                scheduleNextAutomation(room, walkExtra);
            }, delay);
            return;
        }

        const anyOtherHumanConnected = room.game.players.some(
            (p, idx) => idx !== room.game.currentTurn && !p.isBot && !p.eliminated && p.connected
        );

        if (!active.connected && anyOtherHumanConnected) {
            room.disconnectTimer = setTimeout(() => {
                room.disconnectTimer = null;
                if (!rooms[room.code] || !room.game || room.game.phase === 'finished') return;
                const cur = room.game.players[room.game.currentTurn];
                if (cur && !cur.connected) {
                    Engine.autoAdvanceTurn(room.game);
                    emitGameState(room);
                    scheduleNextAutomation(room);
                }
            }, disconnectSkipMs);
            return;
        }

        const sec = room.game.settings.turnTimeSec || 0;
        if (sec > 0) {
            room.turnTimer = setTimeout(() => {
                room.turnTimer = null;
                if (!rooms[room.code] || !room.game || room.game.phase === 'finished') return;
                Engine.autoAdvanceTurn(room.game);
                emitGameState(room);
                scheduleNextAutomation(room);
            }, sec * 1000);
        }
    }

    function leaveSocketFromRoom(socket, removeFromLobby) {
        const code = socket.data && socket.data.dsRoom;
        if (!code) return;
        const room = rooms[code];
        socket.leave(`ds:${code}`);
        socket.data.dsRoom = null;
        if (!room) return;

        const token = socket.data.dsToken;
        const player = room.players.find((p) => p.token === token && p.socketId === socket.id);
        if (!player) return;

        if (removeFromLobby && room.status === 'lobby') {
            room.players = room.players.filter((p) => p.token !== token);
            room.players.forEach((p, idx) => {
                p.color = Engine.PLAYER_COLORS[idx % Engine.PLAYER_COLORS.length];
            });
            if (room.players.length === 0) {
                clearRoomTimers(room);
                clearCleanupTimer(room);
                delete rooms[code];
                return;
            }
            if (room.hostToken === token) {
                const nextHost = room.players.find((p) => p.connected) || room.players[0];
                room.hostToken = nextHost.token;
            }
            emitLobby(room);
            scheduleCleanupIfEmpty(room);
            return;
        }

        player.connected = false;
        player.socketId = null;

        if (room.game) {
            const gp = room.game.players.find((p) => p.id === token);
            if (gp) gp.connected = false;
            emitGameState(room);
            scheduleNextAutomation(room);
        }
        emitLobby(room);
        scheduleCleanupIfEmpty(room);
    }

    function startMatchForRoom(room) {
        clearRoomTimers(room);
        const humans = room.players.filter((p) => p.connected);
        const activeHumans = humans.length > 0 ? humans : room.players;
        const desiredSeats = room.settings.fillBots
            ? Math.max(2, Math.min(MAX_PLAYERS, room.settings.targetSeats || MAX_PLAYERS))
            : activeHumans.length;

        if (activeHumans.length < 2 && !room.settings.fillBots) {
            return { ok: false, error: 'Need at least 2 players (or enable Fill with Bots).' };
        }

        const roster = activeHumans.map((p, idx) => ({
            id: p.token,
            name: p.name,
            color: Engine.PLAYER_COLORS[idx % Engine.PLAYER_COLORS.length],
            connected: p.connected,
            isBot: false
        }));

        const botNames = ['SharkBot', 'VaultBot', 'PowerBot', 'DiceBot'];
        let botIdx = 0;
        while (roster.length < desiredSeats) {
            const seatIdx = roster.length;
            roster.push({
                id: `bot_${seatIdx}`,
                name: botNames[botIdx++ % botNames.length],
                color: Engine.PLAYER_COLORS[seatIdx % Engine.PLAYER_COLORS.length],
                connected: true,
                isBot: true
            });
        }

        room.status = 'playing';
        room.game = Engine.createGame(roster, {
            startingCash: room.settings.startingCash,
            debtLimit: room.settings.debtLimit,
            turnTimeSec: room.settings.turnTimeSec
        });

        emitLobby(room);
        emitGameState(room);
        scheduleNextAutomation(room);
        return { ok: true };
    }

    function resolveActiveAction(socket, data, fn, cb) {
        const code = (socket.data && socket.data.dsRoom) || String((data && data.code) || '').toUpperCase();
        const room = rooms[code];
        if (!room || !room.game || room.status !== 'playing') {
            if (typeof cb === 'function') cb({ ok: false, error: 'No active game.' });
            return;
        }
        const playerIndex = room.game.players.findIndex((p) => p.id === socket.data.dsToken);
        if (playerIndex < 0) {
            if (typeof cb === 'function') cb({ ok: false, error: 'Not seated in this match.' });
            return;
        }
        const res = fn(room.game, playerIndex);
        if (!res.ok) {
            if (res.error) socket.emit('ds:error', { msg: res.error });
            if (typeof cb === 'function') cb(res);
            return;
        }
        if (room.game.phase === 'finished') {
            room.status = 'finished';
            emitLobby(room);
        }
        emitGameState(room);
        const walkExtra = (res.dice && room.game.players[room.game.currentTurn]?.isBot)
            ? res.dice * walkStepMs
            : 0;
        scheduleNextAutomation(room, walkExtra);
        if (typeof cb === 'function') cb(res);
    }

    io.on('connection', (socket) => {
        socket.on('ds:createRoom', (data = {}, cb) => {
            leaveSocketFromRoom(socket, true);
            const token = resolveToken(data, socket);
            const name = sanitizeName(data && data.name, 'Host');
            const settings = normalizeLobbySettings(data && data.settings);
            const code = generateRoomCode(rooms);

            const room = {
                code,
                hostToken: token,
                status: 'lobby',
                settings,
                players: [{
                    token,
                    socketId: socket.id,
                    name,
                    color: Engine.PLAYER_COLORS[0],
                    connected: true
                }],
                game: null,
                botTimer: null,
                turnTimer: null,
                disconnectTimer: null,
                cleanupTimer: null,
                createdAt: Date.now()
            };
            rooms[code] = room;
            socket.data.dsToken = token;
            socket.data.dsRoom = code;
            socket.join(`ds:${code}`);

            const payload = { ok: true, code, playerToken: token, lobby: lobbyPayload(room) };
            socket.emit('ds:roomJoined', payload);
            emitLobby(room);
            if (typeof cb === 'function') cb(payload);
        });

        socket.on('ds:joinRoom', (data = {}, cb) => {
            const code = String((data && data.code) || '').trim().toUpperCase();
            const room = rooms[code];
            const fail = (msg) => {
                socket.emit('ds:error', { msg });
                if (typeof cb === 'function') cb({ ok: false, error: msg });
            };
            if (!room) return fail('Room not found. Check the 6-letter code.');

            const token = resolveToken(data, socket);
            const name = sanitizeName(data && data.name, `Player ${room.players.length + 1}`);

            let existing = room.players.find((p) => p.token === token);
            if (!existing && room.status !== 'lobby') {
                existing = room.players.find(
                    (p) => !p.connected && p.name.toLowerCase() === name.toLowerCase()
                );
                if (existing) {
                    const oldToken = existing.token;
                    existing.token = token;
                    if (room.hostToken === oldToken) room.hostToken = token;
                    if (room.game) {
                        const gp = room.game.players.find((p) => p.id === oldToken);
                        if (gp) gp.id = token;
                    }
                }
            }

            if (existing) {
                leaveSocketFromRoom(socket, false);
                existing.socketId = socket.id;
                existing.connected = true;
                if (data && data.name && room.status === 'lobby') existing.name = name;
                if (room.game) {
                    const gp = room.game.players.find((p) => p.id === existing.token);
                    if (gp) gp.connected = true;
                }
                clearCleanupTimer(room);
                socket.data.dsToken = existing.token;
                socket.data.dsRoom = code;
                socket.join(`ds:${code}`);

                const payload = {
                    ok: true,
                    code,
                    reconnected: true,
                    playerToken: existing.token,
                    lobby: lobbyPayload(room)
                };
                socket.emit('ds:roomJoined', payload);
                emitLobby(room);
                if (room.game) {
                    emitGameState(room);
                    scheduleNextAutomation(room);
                }
                if (typeof cb === 'function') cb(payload);
                return;
            }

            if (room.status !== 'lobby') return fail('Game already in progress.');
            if (room.players.length >= MAX_PLAYERS) return fail(`Room is full (max ${MAX_PLAYERS} players).`);

            leaveSocketFromRoom(socket, true);
            room.players.push({
                token,
                socketId: socket.id,
                name,
                color: Engine.PLAYER_COLORS[room.players.length % Engine.PLAYER_COLORS.length],
                connected: true
            });
            clearCleanupTimer(room);
            socket.data.dsToken = token;
            socket.data.dsRoom = code;
            socket.join(`ds:${code}`);

            const payload = { ok: true, code, playerToken: token, lobby: lobbyPayload(room) };
            socket.emit('ds:roomJoined', payload);
            emitLobby(room);
            if (typeof cb === 'function') cb(payload);
        });

        socket.on('ds:updateSettings', (data = {}) => {
            const code = (socket.data && socket.data.dsRoom) || String((data && data.code) || '').toUpperCase();
            const room = rooms[code];
            if (!room || room.status !== 'lobby') return;
            if (room.hostToken !== socket.data.dsToken) return;
            room.settings = normalizeLobbySettings({ ...room.settings, ...(data.settings || data) });
            emitLobby(room);
        });

        socket.on('ds:startGame', (data = {}, cb) => {
            const code = (socket.data && socket.data.dsRoom) || String((data && data.code) || '').toUpperCase();
            const room = rooms[code];
            if (!room) {
                if (typeof cb === 'function') cb({ ok: false, error: 'Room not found.' });
                return;
            }
            if (room.hostToken !== socket.data.dsToken) {
                const msg = 'Only the host can start the game.';
                socket.emit('ds:error', { msg });
                if (typeof cb === 'function') cb({ ok: false, error: msg });
                return;
            }
            if (data && data.settings) {
                room.settings = normalizeLobbySettings({ ...room.settings, ...data.settings });
            }
            const res = startMatchForRoom(room);
            if (!res.ok) socket.emit('ds:error', { msg: res.error });
            if (typeof cb === 'function') cb(res);
        });

        socket.on('ds:rollDice', (data = {}, cb) => {
            resolveActiveAction(socket, data, (game, idx) => Engine.rollDice(game, idx), cb);
        });

        socket.on('ds:claimFreeProperty', (data = {}, cb) => {
            resolveActiveAction(socket, data, (game, idx) => Engine.claimFreeProperty(game, idx, data.tileIndex), cb);
        });

        socket.on('ds:buyProperty', (data = {}, cb) => {
            resolveActiveAction(socket, data, (game, idx) => Engine.buyCurrentProperty(game, idx), cb);
        });

        socket.on('ds:payDebt', (data = {}, cb) => {
            resolveActiveAction(socket, data, (game, idx) => Engine.payDownDebt(game, idx, data.amount), cb);
        });

        socket.on('ds:usePowerCard', (data = {}, cb) => {
            resolveActiveAction(socket, data, (game, idx) => Engine.usePowerCard(game, idx, data.cardUid), cb);
        });

        socket.on('ds:endTurn', (data = {}, cb) => {
            resolveActiveAction(socket, data, (game, idx) => Engine.endTurn(game, idx), cb);
        });

        socket.on('ds:rematch', (data = {}, cb) => {
            const code = (socket.data && socket.data.dsRoom) || String((data && data.code) || '').toUpperCase();
            const room = rooms[code];
            if (!room || room.hostToken !== socket.data.dsToken) return;
            const res = startMatchForRoom(room);
            if (!res.ok) socket.emit('ds:error', { msg: res.error });
            if (typeof cb === 'function') cb(res);
        });

        socket.on('ds:backToLobby', (data = {}) => {
            const code = (socket.data && socket.data.dsRoom) || String((data && data.code) || '').toUpperCase();
            const room = rooms[code];
            if (!room || room.hostToken !== socket.data.dsToken) return;
            clearRoomTimers(room);
            room.status = 'lobby';
            room.game = null;
            emitLobby(room);
            io.to(`ds:${code}`).emit('ds:returnedToLobby', { lobby: lobbyPayload(room) });
        });

        socket.on('ds:leaveRoom', () => leaveSocketFromRoom(socket, true));
        socket.on('disconnect', () => leaveSocketFromRoom(socket, false));
    });

    return { rooms };
}

module.exports = { registerDebtSpinHandlers };
