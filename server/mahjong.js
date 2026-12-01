/**
 * Mahj Parlor — Socket.IO Online Multiplayer Server Module
 *
 * Supports:
 * - Private rooms (6-char code) & Public Quick Match
 * - 2, 3, or 4 online players
 * - Host toggle: Pure 2P/3P/4P table OR Fill empty seats with fair AI bots
 * - Strict server-authoritative game state & per-socket hidden-information filtering
 * - Cryptographically fair CSPRNG shuffles with commit-reveal verification
 */
const crypto = require('crypto');
const MahjEngine = require('../games/mahj-parlor/engine');

const HOLD_TIMER_MS = 30000;
const FAST_CLAIM_MS = 12000;
const BOT_STEP_DELAY_MS = 700;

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

function registerMahjongHandlers(io) {
    const rooms = {};

    function clearRoomTimers(room) {
        if (room.botTimer) {
            clearTimeout(room.botTimer);
            room.botTimer = null;
        }
        if (room.claimTimer) {
            clearTimeout(room.claimTimer);
            room.claimTimer = null;
        }
        if (room.holdTimer) {
            clearTimeout(room.holdTimer);
            room.holdTimer = null;
        }
    }

    function lobbyPayload(room) {
        return {
            code: room.code,
            hostId: room.hostId,
            isPublic: room.isPublic,
            settings: room.settings,
            status: room.status,
            players: room.lobbyPlayers.map(p => ({
                id: p.id,
                name: p.name,
                isHost: p.id === room.hostId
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
            if (p.isBot) continue;
            const sock = io.sockets.sockets.get(p.id);
            if (sock) {
                sock.emit('mahj:state', {
                    roomCode: room.code,
                    hostId: room.hostId,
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

        const holdMode = room.settings.holdTimerMode || '30s';

        // 0. If a player activated Table Hold, pause bots (and auto-release after 30s if timed)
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
                if (acted) {
                    emitGameState(room);
                }
            }, BOT_STEP_DELAY_MS);
        }

        // 2. Claim window expiration timer (skipped completely when holdTimerMode === 'off'!)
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
            id: p.id,
            name: p.name,
            isBot: false
        }));
        const seats = humans.slice();
        if (room.settings.fillWithBots) {
            const desired = Math.max(2, Math.min(4, room.settings.targetSeats || 4));
            let botIdx = 0;
            while (seats.length < desired) {
                seats.push({
                    id: `bot_${room.code}_${botIdx}`,
                    name: MahjEngine.BOT_NAMES[botIdx % MahjEngine.BOT_NAMES.length],
                    isBot: true
                });
                botIdx++;
            }
        }
        return seats;
    }

    function startNewRound(room, isNextRound) {
        const seats = isNextRound
            ? room.game.players.map(p => ({ id: p.id, name: p.name, isBot: p.isBot }))
            : buildSeatsForRoom(room);

        if (seats.length < 2) {
            return { ok: false, error: 'Need at least 2 players (or enable "Fill empty seats with AI bots").' };
        }

        const prevGame = room.game;
        const roundNumber = isNextRound && prevGame ? prevGame.roundNumber + 1 : 1;
        const dealerSeat = isNextRound && prevGame
            ? (prevGame.dealerSeat + 1) % seats.length
            : undefined; // Round 1 dealer selected by unbiased CSPRNG!
        const scores = isNextRound && prevGame ? prevGame.scores : {};

        room.game = new MahjEngine.MahjGame({
            players: seats,
            charlestonMode: room.settings.charlestonMode || 'full',
            holdTimerMode: room.settings.holdTimerMode || '30s',
            roundNumber,
            dealerSeat,
            scores
        });
        room.status = 'playing';
        emitGameState(room);
        return { ok: true };
    }

    function findSocketRoom(socket) {
        const code = socket.data && socket.data.mahjRoom;
        return code ? rooms[code] : null;
    }

    function leaveCurrentRoom(socket) {
        const room = findSocketRoom(socket);
        if (!room) return;
        const code = room.code;
        socket.leave(`mahj:${code}`);
        socket.data.mahjRoom = null;

        if (room.status === 'lobby') {
            room.lobbyPlayers = room.lobbyPlayers.filter(p => p.id !== socket.id);
            if (room.lobbyPlayers.length === 0) {
                clearRoomTimers(room);
                delete rooms[code];
                return;
            }
            if (room.hostId === socket.id) {
                room.hostId = room.lobbyPlayers[0].id;
            }
            emitLobby(room);
            return;
        }

        // Mid-game disconnect: gracefully convert seat to AI bot if any human remains
        if (room.game) {
            const seat = room.game.getSeatByPlayerId(socket.id);
            if (seat !== -1) {
                const p = room.game.players[seat];
                p.isBot = true;
                if (!p.name.endsWith('(Bot)')) p.name = `${p.name} (Bot)`;
                room.game.log(`${p.name} took over after disconnect.`);
            }
            room.lobbyPlayers = room.lobbyPlayers.filter(p => p.id !== socket.id);
            const remainingHumans = room.game.players.filter(p => !p.isBot);
            if (remainingHumans.length === 0) {
                clearRoomTimers(room);
                delete rooms[code];
                return;
            }
            if (room.hostId === socket.id) {
                room.hostId = remainingHumans[0].id;
            }
            emitGameState(room);
        }
    }

    io.on('connection', (socket) => {
        socket.on('mahj:createRoom', (data, ack) => {
            leaveCurrentRoom(socket);
            const name = String((data && data.playerName) || 'Player').trim().slice(0, 18) || 'Player';
            const targetSeats = [2, 3, 4].includes(Number(data && data.targetSeats)) ? Number(data.targetSeats) : 4;
            const fillWithBots = !!(data && data.fillWithBots);
            const charlestonMode = ['full', 'quick', 'off'].includes(data && data.charlestonMode) ? data.charlestonMode : 'full';
            const holdTimerMode = ['30s', 'off', '12s'].includes(data && data.holdTimerMode) ? data.holdTimerMode : '30s';
            const isPublic = !!(data && data.isPublic);

            const code = generateRoomCode(rooms);
            const room = {
                code,
                hostId: socket.id,
                isPublic,
                status: 'lobby',
                settings: { targetSeats, fillWithBots, charlestonMode, holdTimerMode },
                lobbyPlayers: [{ id: socket.id, name }],
                game: null,
                botTimer: null,
                claimTimer: null,
                holdTimer: null
            };
            rooms[code] = room;
            socket.join(`mahj:${code}`);
            socket.data.mahjRoom = code;

            const payload = lobbyPayload(room);
            socket.emit('mahj:roomJoined', payload);
            if (typeof ack === 'function') ack({ ok: true, room: payload });
        });

        socket.on('mahj:joinRoom', (data, ack) => {
            const code = String((data && data.code) || '').trim().toUpperCase();
            const name = String((data && data.playerName) || 'Player').trim().slice(0, 18) || 'Player';
            const room = rooms[code];
            if (!room) {
                const err = { ok: false, error: 'Room not found. Check the 6-letter code.' };
                socket.emit('mahj:error', err);
                if (typeof ack === 'function') ack(err);
                return;
            }
            if (room.status !== 'lobby') {
                const err = { ok: false, error: 'That table has already started playing.' };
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

            leaveCurrentRoom(socket);
            room.lobbyPlayers.push({ id: socket.id, name });
            socket.join(`mahj:${code}`);
            socket.data.mahjRoom = code;

            const payload = lobbyPayload(room);
            socket.emit('mahj:roomJoined', payload);
            emitLobby(room);
            if (typeof ack === 'function') ack({ ok: true, room: payload });
        });

        socket.on('mahj:quickMatch', (data, ack) => {
            const name = String((data && data.playerName) || 'Player').trim().slice(0, 18) || 'Player';
            const targetSeats = [2, 3, 4].includes(Number(data && data.targetSeats)) ? Number(data.targetSeats) : 4;

            leaveCurrentRoom(socket);

            // Look for an open public lobby with matching targetSeats
            const openRoom = Object.values(rooms).find(r =>
                r.isPublic &&
                r.status === 'lobby' &&
                r.settings.targetSeats === targetSeats &&
                r.lobbyPlayers.length < r.settings.targetSeats
            );

            if (openRoom) {
                openRoom.lobbyPlayers.push({ id: socket.id, name });
                socket.join(`mahj:${openRoom.code}`);
                socket.data.mahjRoom = openRoom.code;
                const payload = lobbyPayload(openRoom);
                socket.emit('mahj:roomJoined', payload);
                emitLobby(openRoom);
                if (typeof ack === 'function') ack({ ok: true, room: payload, matched: true });
                // Auto-start if public quick-match table is now full!
                if (openRoom.lobbyPlayers.length === openRoom.settings.targetSeats) {
                    startNewRound(openRoom, false);
                }
                return;
            }

            // Otherwise open a new public room and wait
            const code = generateRoomCode(rooms);
            const room = {
                code,
                hostId: socket.id,
                isPublic: true,
                status: 'lobby',
                settings: {
                    targetSeats,
                    fillWithBots: false,
                    charlestonMode: 'quick',
                    holdTimerMode: '30s'
                },
                lobbyPlayers: [{ id: socket.id, name }],
                game: null,
                botTimer: null,
                claimTimer: null,
                holdTimer: null
            };
            rooms[code] = room;
            socket.join(`mahj:${code}`);
            socket.data.mahjRoom = code;
            const payload = lobbyPayload(room);
            socket.emit('mahj:roomJoined', payload);
            if (typeof ack === 'function') ack({ ok: true, room: payload, matched: false });
        });

        socket.on('mahj:updateSettings', (data) => {
            const room = findSocketRoom(socket);
            if (!room || room.status !== 'lobby' || room.hostId !== socket.id) return;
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
            emitLobby(room);
        });

        socket.on('mahj:startGame', (_, ack) => {
            const room = findSocketRoom(socket);
            if (!room || room.status !== 'lobby') return;
            if (room.hostId !== socket.id) {
                const err = { ok: false, error: 'Only the host can start the table.' };
                socket.emit('mahj:error', err);
                if (typeof ack === 'function') ack(err);
                return;
            }
            const res = startNewRound(room, false);
            if (!res.ok) socket.emit('mahj:error', res);
            if (typeof ack === 'function') ack(res);
        });

        socket.on('mahj:nextRound', (_, ack) => {
            const room = findSocketRoom(socket);
            if (!room || !room.game || room.game.phase !== 'round_over') return;
            if (room.hostId !== socket.id) {
                const err = { ok: false, error: 'Waiting for host to deal next hand.' };
                socket.emit('mahj:error', err);
                if (typeof ack === 'function') ack(err);
                return;
            }
            const res = startNewRound(room, true);
            if (typeof ack === 'function') ack(res);
        });

        socket.on('mahj:charlestonPass', (data, ack) => {
            const room = findSocketRoom(socket);
            if (!room || !room.game) return;
            const seat = room.game.getSeatByPlayerId(socket.id);
            if (seat === -1) return;
            const res = room.game.submitCharlestonPass(seat, data && data.tileUids, data && data.blindCount);
            if (!res.ok) socket.emit('mahj:error', res);
            else emitGameState(room);
            if (typeof ack === 'function') ack(res);
        });

        socket.on('mahj:charlestonVote', (data, ack) => {
            const room = findSocketRoom(socket);
            if (!room || !room.game) return;
            const seat = room.game.getSeatByPlayerId(socket.id);
            if (seat === -1) return;
            const res = room.game.submitCharlestonVote(seat, !!(data && data.agree));
            if (!res.ok) socket.emit('mahj:error', res);
            else emitGameState(room);
            if (typeof ack === 'function') ack(res);
        });

        socket.on('mahj:courtesyPass', (data, ack) => {
            const room = findSocketRoom(socket);
            if (!room || !room.game) return;
            const seat = room.game.getSeatByPlayerId(socket.id);
            if (seat === -1) return;
            const res = room.game.submitCourtesyPass(seat, (data && data.tileUids) || []);
            if (!res.ok) socket.emit('mahj:error', res);
            else emitGameState(room);
            if (typeof ack === 'function') ack(res);
        });

        socket.on('mahj:draw', (_, ack) => {
            const room = findSocketRoom(socket);
            if (!room || !room.game) return;
            const seat = room.game.getSeatByPlayerId(socket.id);
            if (seat === -1) return;
            const res = room.game.drawTile(seat);
            if (!res.ok) socket.emit('mahj:error', res);
            else emitGameState(room);
            if (typeof ack === 'function') ack(res);
        });

        socket.on('mahj:discard', (data, ack) => {
            const room = findSocketRoom(socket);
            if (!room || !room.game) return;
            const seat = room.game.getSeatByPlayerId(socket.id);
            if (seat === -1) return;
            const res = room.game.discardTile(seat, data && data.tileUid);
            if (!res.ok) socket.emit('mahj:error', res);
            else emitGameState(room);
            if (typeof ack === 'function') ack(res);
        });

        socket.on('mahj:claim', (data, ack) => {
            const room = findSocketRoom(socket);
            if (!room || !room.game) return;
            const seat = room.game.getSeatByPlayerId(socket.id);
            if (seat === -1) return;
            const res = room.game.submitClaim(seat, data && data.type);
            if (!res.ok) socket.emit('mahj:error', res);
            else emitGameState(room);
            if (typeof ack === 'function') ack(res);
        });

        socket.on('mahj:hold', (_, ack) => {
            const room = findSocketRoom(socket);
            if (!room || !room.game) return;
            const seat = room.game.getSeatByPlayerId(socket.id);
            if (seat === -1) return;
            const res = room.game.holdTable(seat);
            if (!res.ok) socket.emit('mahj:error', res);
            else emitGameState(room);
            if (typeof ack === 'function') ack(res);
        });

        socket.on('mahj:releaseHold', (_, ack) => {
            const room = findSocketRoom(socket);
            if (!room || !room.game) return;
            const seat = room.game.getSeatByPlayerId(socket.id);
            if (seat === -1) return;
            const res = room.game.releaseHold(seat);
            if (!res.ok) socket.emit('mahj:error', res);
            else emitGameState(room);
            if (typeof ack === 'function') ack(res);
        });

        socket.on('mahj:jokerSwap', (data, ack) => {
            const room = findSocketRoom(socket);
            if (!room || !room.game) return;
            const seat = room.game.getSeatByPlayerId(socket.id);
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

        socket.on('mahj:declareMahjong', (_, ack) => {
            const room = findSocketRoom(socket);
            if (!room || !room.game) return;
            const seat = room.game.getSeatByPlayerId(socket.id);
            if (seat === -1) return;
            const res = room.game.declareSelfMahjong(seat);
            if (!res.ok) socket.emit('mahj:error', res);
            else emitGameState(room);
            if (typeof ack === 'function') ack(res);
        });

        socket.on('mahj:emote', (data) => {
            const room = findSocketRoom(socket);
            if (!room || !room.game) return;
            const seat = room.game.getSeatByPlayerId(socket.id);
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
            leaveCurrentRoom(socket);
        });

        socket.on('disconnect', () => {
            leaveCurrentRoom(socket);
        });
    });

    return { rooms };
}

module.exports = { registerMahjongHandlers };
