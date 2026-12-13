/**
 * Flip Match (match-duel) — Socket.IO Online Multiplayer Server Module
 *
 * Server-authoritative turn-based card matching for 2-6 friends:
 * - Shareable 6-character room codes
 * - Persistent playerToken reconnect (lobby, mid-game, post-game)
 * - Anti-cheat: hidden card pairIds are NEVER emitted while face-down
 * - Automatic mismatch flip-back timer & optional per-turn clock
 * - Rematch & Back-to-Lobby host controls
 */
const crypto = require('crypto');
const Engine = require('../games/match-duel/engine');

const MAX_PLAYERS = 6;
const EMPTY_ROOM_TTL_MS = 15 * 60 * 1000;
const DISCONNECT_TURN_SKIP_MS = 10000;

function generateRoomCode(existingRooms) {
    const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    for (let attempt = 0; attempt < 25; attempt++) {
        let code = '';
        for (let i = 0; i < 6; i++) {
            code += alphabet[crypto.randomInt(alphabet.length)];
        }
        if (!existingRooms[code]) return code;
    }
    return crypto.randomBytes(3).toString('hex').toUpperCase();
}

function sanitizeName(raw, fallback) {
    const trimmed = String(raw || '').trim().replace(/\s+/g, ' ').slice(0, 18);
    return trimmed || fallback;
}

function resolveToken(data, socket) {
    const raw = String((data && data.playerToken) || '').trim();
    if (raw.length >= 6 && raw.length <= 64) return raw;
    if (socket.data && socket.data.mdToken) return socket.data.mdToken;
    return 'md_' + socket.id;
}

function registerMatchDuelHandlers(io, opts = {}) {
    const rooms = {};
    const mismatchRevealMs = Number.isFinite(opts.mismatchRevealMs)
        ? opts.mismatchRevealMs
        : Engine.MISMATCH_REVEAL_MS;
    const disconnectSkipMs = Number.isFinite(opts.disconnectSkipMs)
        ? opts.disconnectSkipMs
        : DISCONNECT_TURN_SKIP_MS;
    const emptyTtlMs = Number.isFinite(opts.emptyTtlMs)
        ? opts.emptyTtlMs
        : EMPTY_ROOM_TTL_MS;

    function clearRoomTimers(room) {
        if (room.mismatchTimer) { clearTimeout(room.mismatchTimer); room.mismatchTimer = null; }
        if (room.turnTimer) { clearTimeout(room.turnTimer); room.turnTimer = null; }
        if (room.disconnectTimer) { clearTimeout(room.disconnectTimer); room.disconnectTimer = null; }
    }

    function clearCleanupTimer(room) {
        if (room.cleanupTimer) { clearTimeout(room.cleanupTimer); room.cleanupTimer = null; }
    }

    function scheduleCleanupIfEmpty(room) {
        clearCleanupTimer(room);
        const anyConnected = room.players.some((p) => p.connected);
        if (!anyConnected) {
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
            players: room.players.map((p, idx) => ({
                index: idx,
                token: p.token,
                name: p.name,
                color: p.color,
                connected: !!p.connected,
                isHost: p.token === room.hostToken
            }))
        };
    }

    function emitLobby(room) {
        io.to(`md:${room.code}`).emit('md:lobbyUpdate', lobbyPayload(room));
    }

    function emitGameState(room) {
        if (!room.game) return;
        const snap = Engine.getPublicSnapshot(room.game);
        const turnTimeSec = room.game.settings.turnTimeSec || 0;
        const turnDeadline = (room.game.phase === 'playing' && turnTimeSec > 0)
            ? room.game.turnStartedAt + turnTimeSec * 1000
            : null;
        io.to(`md:${room.code}`).emit('md:gameState', {
            code: room.code,
            hostToken: room.hostToken,
            turnDeadline,
            state: snap
        });
    }

    function armTurnTimer(room) {
        if (room.turnTimer) { clearTimeout(room.turnTimer); room.turnTimer = null; }
        if (room.disconnectTimer) { clearTimeout(room.disconnectTimer); room.disconnectTimer = null; }
        if (!room.game || room.game.phase !== 'playing') return;

        const active = room.game.players[room.game.currentTurn];
        const anyOtherConnected = room.game.players.some((p, i) => i !== room.game.currentTurn && p.connected);

        if (active && !active.connected && anyOtherConnected) {
            room.disconnectTimer = setTimeout(() => {
                if (!rooms[room.code] || !room.game || room.game.phase !== 'playing') return;
                const cur = room.game.players[room.game.currentTurn];
                if (cur && !cur.connected) {
                    Engine.skipCurrentTurn(room.game, `${cur.name} is disconnected`);
                    emitGameState(room);
                    armTurnTimer(room);
                }
            }, disconnectSkipMs);
            return;
        }

        const sec = room.game.settings.turnTimeSec || 0;
        if (sec > 0) {
            room.turnTimer = setTimeout(() => {
                if (!rooms[room.code] || !room.game || room.game.phase !== 'playing') return;
                Engine.skipCurrentTurn(room.game);
                emitGameState(room);
                armTurnTimer(room);
            }, sec * 1000);
        }
    }

    function leaveSocketFromCurrentRoom(socket, removeFromLobby) {
        const code = socket.data && socket.data.mdRoom;
        if (!code) return;
        const room = rooms[code];
        socket.leave(`md:${code}`);
        socket.data.mdRoom = null;
        if (!room) return;

        const token = socket.data.mdToken;
        const player = room.players.find((p) => p.token === token && p.socketId === socket.id);
        if (!player) return;

        if (removeFromLobby && room.status === 'lobby') {
            room.players = room.players.filter((p) => p.token !== token);
            // Reassign colors neatly while still in lobby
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
            armTurnTimer(room);
        }

        if (room.hostToken === token) {
            const connectedOther = room.players.find((p) => p.connected && p.token !== token);
            if (connectedOther && room.status === 'lobby') {
                // Keep hostToken reclaimable unless they explicitly left; only transfer on explicit leave.
            }
        }

        emitLobby(room);
        scheduleCleanupIfEmpty(room);
    }

    function startMatchForRoom(room, rng) {
        clearRoomTimers(room);
        // Active players = connected players if >=2, else all players in room
        const connectedPlayers = room.players.filter((p) => p.connected);
        const roster = connectedPlayers.length >= 2 ? connectedPlayers : room.players;
        if (roster.length < 2) {
            return { ok: false, error: 'Need at least 2 players to start.' };
        }
        // Keep room.players aligned with the active game roster
        room.players = roster.map((p, idx) => ({
            ...p,
            color: Engine.PLAYER_COLORS[idx % Engine.PLAYER_COLORS.length]
        }));
        if (!room.players.some((p) => p.token === room.hostToken)) {
            room.hostToken = room.players[0].token;
        }
        room.status = 'playing';
        room.game = Engine.createGame(
            room.players.map((p) => ({
                id: p.token,
                name: p.name,
                color: p.color,
                connected: p.connected
            })),
            room.settings,
            rng
        );
        emitLobby(room);
        emitGameState(room);
        armTurnTimer(room);
        return { ok: true };
    }

    io.on('connection', (socket) => {
        socket.on('md:createRoom', (data = {}, cb) => {
            leaveSocketFromCurrentRoom(socket, true);
            const token = resolveToken(data, socket);
            const name = sanitizeName(data && data.name, 'Host');
            const settings = Engine.normalizeSettings(data && data.settings);
            const code = generateRoomCode(rooms);

            const player = {
                token,
                socketId: socket.id,
                name,
                color: Engine.PLAYER_COLORS[0],
                connected: true
            };

            const room = {
                code,
                hostToken: token,
                status: 'lobby',
                settings,
                players: [player],
                game: null,
                mismatchTimer: null,
                turnTimer: null,
                disconnectTimer: null,
                cleanupTimer: null,
                createdAt: Date.now()
            };
            rooms[code] = room;

            socket.data.mdToken = token;
            socket.data.mdRoom = code;
            socket.join(`md:${code}`);

            const payload = { ok: true, code, playerToken: token, lobby: lobbyPayload(room) };
            socket.emit('md:roomJoined', payload);
            emitLobby(room);
            if (typeof cb === 'function') cb(payload);
        });

        socket.on('md:joinRoom', (data = {}, cb) => {
            const code = String((data && data.code) || '').trim().toUpperCase();
            const room = rooms[code];
            const fail = (msg) => {
                socket.emit('md:error', { msg });
                if (typeof cb === 'function') cb({ ok: false, error: msg });
            };
            if (!room) return fail('Room not found. Check the 6-letter code.');

            const token = resolveToken(data, socket);
            const name = sanitizeName(data && data.name, `Player ${room.players.length + 1}`);

            // Check if reconnecting by token
            let existing = room.players.find((p) => p.token === token);
            if (!existing && room.status !== 'lobby') {
                // Fallback reconnect by matching disconnected player name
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
                leaveSocketFromCurrentRoom(socket, false);
                existing.socketId = socket.id;
                existing.connected = true;
                if (data && data.name && room.status === 'lobby') {
                    existing.name = name;
                }
                if (room.game) {
                    const gp = room.game.players.find((p) => p.id === existing.token);
                    if (gp) gp.connected = true;
                }
                clearCleanupTimer(room);
                socket.data.mdToken = existing.token;
                socket.data.mdRoom = code;
                socket.join(`md:${code}`);

                const payload = {
                    ok: true,
                    code,
                    reconnected: true,
                    playerToken: existing.token,
                    lobby: lobbyPayload(room)
                };
                socket.emit('md:roomJoined', payload);
                emitLobby(room);
                if (room.game) {
                    emitGameState(room);
                    armTurnTimer(room);
                }
                if (typeof cb === 'function') cb(payload);
                return;
            }

            if (room.status !== 'lobby') {
                return fail('Game is already in progress.');
            }
            if (room.players.length >= MAX_PLAYERS) {
                return fail(`Room is full (max ${MAX_PLAYERS} players).`);
            }

            leaveSocketFromCurrentRoom(socket, true);
            const newPlayer = {
                token,
                socketId: socket.id,
                name,
                color: Engine.PLAYER_COLORS[room.players.length % Engine.PLAYER_COLORS.length],
                connected: true
            };
            room.players.push(newPlayer);
            clearCleanupTimer(room);

            socket.data.mdToken = token;
            socket.data.mdRoom = code;
            socket.join(`md:${code}`);

            const payload = { ok: true, code, playerToken: token, lobby: lobbyPayload(room) };
            socket.emit('md:roomJoined', payload);
            emitLobby(room);
            if (typeof cb === 'function') cb(payload);
        });

        socket.on('md:updateSettings', (data = {}) => {
            const code = (socket.data && socket.data.mdRoom) || String((data && data.code) || '').toUpperCase();
            const room = rooms[code];
            if (!room || room.status !== 'lobby') return;
            if (room.hostToken !== socket.data.mdToken) return;
            room.settings = Engine.normalizeSettings({ ...room.settings, ...(data.settings || data) });
            emitLobby(room);
        });

        socket.on('md:startGame', (data = {}, cb) => {
            const code = (socket.data && socket.data.mdRoom) || String((data && data.code) || '').toUpperCase();
            const room = rooms[code];
            if (!room) {
                if (typeof cb === 'function') cb({ ok: false, error: 'Room not found.' });
                return;
            }
            if (room.hostToken !== socket.data.mdToken) {
                const msg = 'Only the host can start the game.';
                socket.emit('md:error', { msg });
                if (typeof cb === 'function') cb({ ok: false, error: msg });
                return;
            }
            if (data && data.settings) {
                room.settings = Engine.normalizeSettings({ ...room.settings, ...data.settings });
            }
            const res = startMatchForRoom(room);
            if (!res.ok) {
                socket.emit('md:error', { msg: res.error });
            }
            if (typeof cb === 'function') cb(res);
        });

        socket.on('md:flipCard', (data = {}, cb) => {
            const code = (socket.data && socket.data.mdRoom) || String((data && data.code) || '').toUpperCase();
            const room = rooms[code];
            if (!room || !room.game || room.status !== 'playing') {
                if (typeof cb === 'function') cb({ ok: false, error: 'No active game.' });
                return;
            }
            const playerIndex = room.game.players.findIndex((p) => p.id === socket.data.mdToken);
            if (playerIndex < 0) {
                if (typeof cb === 'function') cb({ ok: false, error: 'You are not seated in this game.' });
                return;
            }

            const res = Engine.flipCard(room.game, playerIndex, data.cardIndex);
            if (!res.ok) {
                if (typeof cb === 'function') cb(res);
                return;
            }

            if (res.outcome === 'win') {
                clearRoomTimers(room);
                room.status = 'finished';
                emitGameState(room);
                emitLobby(room);
            } else if (res.outcome === 'mismatch') {
                if (room.turnTimer) { clearTimeout(room.turnTimer); room.turnTimer = null; }
                emitGameState(room);
                room.mismatchTimer = setTimeout(() => {
                    room.mismatchTimer = null;
                    if (!rooms[code] || !room.game) return;
                    Engine.resolveMismatch(room.game);
                    emitGameState(room);
                    armTurnTimer(room);
                }, mismatchRevealMs);
            } else {
                emitGameState(room);
                if (res.outcome === 'match') {
                    armTurnTimer(room);
                }
            }

            if (typeof cb === 'function') cb({ ok: true, outcome: res.outcome });
        });

        socket.on('md:rematch', (data = {}, cb) => {
            const code = (socket.data && socket.data.mdRoom) || String((data && data.code) || '').toUpperCase();
            const room = rooms[code];
            if (!room) return;
            if (room.hostToken !== socket.data.mdToken) {
                const msg = 'Only the host can start a rematch.';
                socket.emit('md:error', { msg });
                if (typeof cb === 'function') cb({ ok: false, error: msg });
                return;
            }
            if (data && data.settings) {
                room.settings = Engine.normalizeSettings({ ...room.settings, ...data.settings });
            }
            const res = startMatchForRoom(room);
            if (!res.ok) socket.emit('md:error', { msg: res.error });
            if (typeof cb === 'function') cb(res);
        });

        socket.on('md:backToLobby', (data = {}) => {
            const code = (socket.data && socket.data.mdRoom) || String((data && data.code) || '').toUpperCase();
            const room = rooms[code];
            if (!room || room.hostToken !== socket.data.mdToken) return;
            clearRoomTimers(room);
            room.status = 'lobby';
            room.game = null;
            emitLobby(room);
            io.to(`md:${code}`).emit('md:returnedToLobby', { lobby: lobbyPayload(room) });
        });

        socket.on('md:leaveRoom', () => {
            leaveSocketFromCurrentRoom(socket, true);
        });

        socket.on('disconnect', () => {
            leaveSocketFromCurrentRoom(socket, false);
        });
    });

    return { rooms };
}

module.exports = { registerMatchDuelHandlers };
