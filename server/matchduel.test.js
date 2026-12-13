const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('http');
const { Server } = require('socket.io');
const { io: Client } = require('socket.io-client');

const Engine = require('../games/match-duel/engine');
const { registerMatchDuelHandlers } = require('./matchduel');

// Deterministic no-op RNG (returns i so Fisher-Yates leaves pairIds ordered [0,0,1,1,2,2,...])
const identityRng = (maxExclusive) => maxExclusive - 1;

test('engine: board presets create exact pairs and strip hidden pairIds in public snapshot', () => {
    for (const [id, preset] of Object.entries(Engine.BOARD_PRESETS)) {
        const game = Engine.createGame(
            [{ id: 'a', name: 'Alice' }, { id: 'b', name: 'Bob' }],
            { boardSize: id }
        );
        assert.equal(game.cards.length, preset.pairs * 2);
        const counts = new Map();
        for (const c of game.cards) {
            counts.set(c.pairId, (counts.get(c.pairId) || 0) + 1);
        }
        assert.equal(counts.size, preset.pairs);
        for (const cnt of counts.values()) assert.equal(cnt, 2);

        const snap = Engine.getPublicSnapshot(game);
        assert.ok(snap.cards.every((c) => c.pairId === null && c.status === 'down'));
    }
});

test('engine: bonus turn on match vs strict alternating turns and mismatch resolution', () => {
    // Ordered pairs: [0,0, 1,1, 2,2, 3,3, 4,4, 5,5]
    const game = Engine.createGame(
        [{ id: 'a', name: 'Alice' }, { id: 'b', name: 'Bob' }],
        { boardSize: '4x3', extraTurnOnMatch: true },
        identityRng
    );

    // Out-of-turn rejected
    assert.equal(Engine.flipCard(game, 1, 0).ok, false);

    // Alice matches pair 0 (indices 0 & 1) -> keeps turn with streak 1
    assert.equal(Engine.flipCard(game, 0, 0).outcome, 'first');
    const snapMid = Engine.getPublicSnapshot(game);
    assert.equal(snapMid.cards[0].pairId, 0);
    assert.equal(snapMid.cards[1].pairId, null);

    const matchRes = Engine.flipCard(game, 0, 1);
    assert.equal(matchRes.ok, true);
    assert.equal(matchRes.outcome, 'match');
    assert.equal(game.currentTurn, 0);
    assert.equal(game.players[0].pairs, 1);
    assert.equal(game.players[0].streak, 1);

    // Alice mismatches (index 2 = pair 1, index 4 = pair 2) -> resolving phase
    assert.equal(Engine.flipCard(game, 0, 2).outcome, 'first');
    const missRes = Engine.flipCard(game, 0, 4);
    assert.equal(missRes.outcome, 'mismatch');
    assert.equal(game.phase, 'resolving');
    assert.equal(game.players[0].streak, 0);

    // Cannot flip during resolving
    assert.equal(Engine.flipCard(game, 0, 3).ok, false);
    assert.equal(Engine.flipCard(game, 1, 3).ok, false);

    // Resolve mismatch -> flips cards back down and passes turn to Bob
    assert.equal(Engine.resolveMismatch(game).ok, true);
    assert.equal(game.phase, 'playing');
    assert.equal(game.currentTurn, 1);
    assert.equal(game.cards[2].status, 'down');
    assert.equal(game.cards[4].status, 'down');

    // Strict alternating mode passes turn even on match
    const strictGame = Engine.createGame(
        [{ id: 'a', name: 'Alice' }, { id: 'b', name: 'Bob' }],
        { boardSize: '4x3', extraTurnOnMatch: false },
        identityRng
    );
    Engine.flipCard(strictGame, 0, 0);
    const strictMatch = Engine.flipCard(strictGame, 0, 1);
    assert.equal(strictMatch.outcome, 'match');
    assert.equal(strictGame.currentTurn, 1);
});

test('engine: completes match and computes winner or tie accurately', () => {
    const game = Engine.createGame(
        [{ id: 'a', name: 'Alice' }, { id: 'b', name: 'Bob' }],
        { boardSize: '4x3', extraTurnOnMatch: false },
        identityRng
    );
    // 6 pairs alternating -> 3 pairs each -> tie!
    for (let p = 0; p < 6; p++) {
        const turn = game.currentTurn;
        Engine.flipCard(game, turn, p * 2);
        const res = Engine.flipCard(game, turn, p * 2 + 1);
        if (p === 5) assert.equal(res.outcome, 'win');
    }
    assert.equal(game.phase, 'finished');
    assert.deepEqual(game.winnerIndices, [0, 1]);
});

test('socket.io: 2P room create, join, turn-taking, mismatch auto-resolve, reconnect, rematch', async () => {
    const httpServer = http.createServer();
    const io = new Server(httpServer);
    const { rooms } = registerMatchDuelHandlers(io, {
        mismatchRevealMs: 60,
        disconnectSkipMs: 200,
        emptyTtlMs: 5000
    });

    await new Promise((resolve) => httpServer.listen(0, '127.0.0.1', resolve));
    const port = httpServer.address().port;
    const url = `http://127.0.0.1:${port}`;

    const connectClient = () => new Promise((resolve, reject) => {
        const c = Client(url, { transports: ['websocket'], forceNew: true });
        c.once('connect', () => resolve(c));
        c.once('connect_error', reject);
    });

    const host = await connectClient();
    const guest = await connectClient();
    let guestRejoin = null;

    try {
        const created = await new Promise((resolve) => {
            host.emit('md:createRoom', {
                name: 'HostA',
                playerToken: 'tok_host_1111',
                settings: { boardSize: '4x3', theme: 'arcade', extraTurnOnMatch: true }
            }, resolve);
        });
        assert.equal(created.ok, true);
        assert.equal(created.code.length, 6);
        const code = created.code;

        const joined = await new Promise((resolve) => {
            guest.emit('md:joinRoom', {
                code,
                name: 'FriendB',
                playerToken: 'tok_guest_2222'
            }, resolve);
        });
        assert.equal(joined.ok, true);
        assert.equal(joined.lobby.players.length, 2);

        // Start game and capture initial broadcast
        const statePromise = new Promise((resolve) => guest.once('md:gameState', resolve));
        const started = await new Promise((resolve) => {
            host.emit('md:startGame', { code }, resolve);
        });
        assert.equal(started.ok, true);

        const initial = await statePromise;
        assert.equal(initial.state.cards.length, 12);
        assert.equal(initial.state.currentTurn, 0);
        // Anti-cheat check: all hidden cards have pairId === null
        assert.ok(initial.state.cards.every((c) => c.pairId === null));

        // Out-of-turn guest flip is rejected
        const badFlip = await new Promise((resolve) => {
            guest.emit('md:flipCard', { code, cardIndex: 0 }, resolve);
        });
        assert.equal(badFlip.ok, false);

        // Pick two indices guaranteed to mismatch from server state
        const liveGame = rooms[code].game;
        const firstIdx = 0;
        const mismatchIdx = liveGame.cards.findIndex((c, i) => i !== firstIdx && c.pairId !== liveGame.cards[firstIdx].pairId);
        assert.ok(mismatchIdx > 0);

        // Host flips 1st card
        const flip1 = await new Promise((resolve) => {
            host.emit('md:flipCard', { code, cardIndex: firstIdx }, resolve);
        });
        assert.equal(flip1.ok, true);
        assert.equal(flip1.outcome, 'first');

        // Watch for resolving + auto-resolved turn switch to guest (turn 1)
        const turnSwitched = new Promise((resolve) => {
            const onState = (payload) => {
                if (payload.state.phase === 'playing' && payload.state.currentTurn === 1) {
                    guest.off('md:gameState', onState);
                    resolve(payload.state);
                }
            };
            guest.on('md:gameState', onState);
        });

        const flip2 = await new Promise((resolve) => {
            host.emit('md:flipCard', { code, cardIndex: mismatchIdx }, resolve);
        });
        assert.equal(flip2.ok, true);
        assert.equal(flip2.outcome, 'mismatch');

        const afterResolve = await turnSwitched;
        assert.equal(afterResolve.currentTurn, 1);
        assert.equal(afterResolve.cards[firstIdx].status, 'down');
        assert.equal(afterResolve.cards[mismatchIdx].status, 'down');

        // Guest disconnects and reconnects with same token
        guest.disconnect();
        await new Promise((r) => setTimeout(r, 30));

        guestRejoin = await connectClient();
        const rejoinRes = await new Promise((resolve) => {
            guestRejoin.emit('md:joinRoom', {
                code,
                name: 'FriendB',
                playerToken: 'tok_guest_2222'
            }, resolve);
        });
        assert.equal(rejoinRes.ok, true);
        assert.equal(rejoinRes.reconnected, true);

        // Host initiates rematch
        const rematchState = new Promise((resolve) => guestRejoin.once('md:gameState', resolve));
        const rematchRes = await new Promise((resolve) => {
            host.emit('md:rematch', { code }, resolve);
        });
        assert.equal(rematchRes.ok, true);
        const fresh = await rematchState;
        assert.equal(fresh.state.matchedPairs, 0);
        assert.equal(fresh.state.phase, 'playing');
    } finally {
        host.disconnect();
        guest.disconnect();
        if (guestRejoin) guestRejoin.disconnect();
        io.close();
        httpServer.close();
    }
});
