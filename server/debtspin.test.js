const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('http');
const { Server } = require('socket.io');
const { io: Client } = require('socket.io-client');

const E = require('../games/debt-spin/engine');
const { registerDebtSpinHandlers } = require('./debtspin');

test('engine: players start with $0 cash and $0 debt; all 5 slot outcomes behave properly', () => {
    const g = E.createGame(
        [{ id: 'a', name: 'Alice' }, { id: 'b', name: 'Bob' }],
        { debtLimit: 1000 }
    );
    assert.equal(g.players[0].cash, 0);
    assert.equal(g.players[0].debt, 0);
    assert.equal(g.players[1].cash, 0);
    assert.equal(g.players[1].debt, 0);

    // 1) Roll to tile 1 (Ember Alley) -> spin FREE PROPERTY -> owns tile 1 for $0!
    assert.equal(E.rollDice(g, 0, 1).ok, true);
    assert.equal(g.players[0].pos, 1);
    const sFree = E.spinSlot(g, 0, 'free_property');
    assert.equal(sFree.ok, true);
    assert.equal(g.properties[1].ownerIndex, 0);
    assert.equal(g.players[0].cash, 0);
    assert.equal(E.endTurn(g, 0).ok, true);

    // 2) Bob rolls 1 -> lands on Alice's Ember Alley -> pays $120 trespass fee (Bob has $0 -> +$120 Debt, Alice gets +$120 cash!)
    assert.equal(E.rollDice(g, 1, 1).ok, true);
    assert.equal(g.players[1].debt, 120);
    assert.equal(g.players[0].cash, 120);

    // Bob spins MONEY (+$300)
    assert.equal(E.spinSlot(g, 1, 'money_big').ok, true);
    assert.equal(g.players[1].cash, 300);
    assert.equal(E.endTurn(g, 1).ok, true);

    // 3) Alice rolls 2 -> tile 3 -> spins BACK TO START -> pos resets to 0
    assert.equal(E.rollDice(g, 0, 2).ok, true);
    assert.equal(g.players[0].pos, 3);
    assert.equal(E.spinSlot(g, 0, 'back_to_start').ok, true);
    assert.equal(g.players[0].pos, 0);
    assert.equal(E.endTurn(g, 0).ok, true);

    // 4) Bob rolls 2 -> tile 3 -> spins FINE ($300) with $300 cash -> enters resolve_debt -> chooses 'debt' -> debt increases by 300!
    assert.equal(E.rollDice(g, 1, 2).ok, true);
    assert.equal(E.spinSlot(g, 1, 'fine_heavy').ok, true);
    assert.equal(g.phase, 'resolve_debt');
    assert.equal(E.resolvePendingDebt(g, 1, 'debt').ok, true);
    assert.equal(g.players[1].cash, 300);
    assert.equal(g.players[1].debt, 420);
    assert.equal(E.endTurn(g, 1).ok, true);

    // 5) Alice spins NOTHING -> no cash/debt change
    assert.equal(E.rollDice(g, 0, 2).ok, true);
    const cashBefore = g.players[0].cash;
    const debtBefore = g.players[0].debt;
    assert.equal(E.spinSlot(g, 0, 'nothing').ok, true);
    assert.equal(g.players[0].cash, cashBefore);
    assert.equal(g.players[0].debt, debtBefore);
});

test('engine: hitting $1,000 debt eliminates player, releases properties, and crowns last survivor', () => {
    const g = E.createGame(
        [{ id: 'a', name: 'Alice' }, { id: 'b', name: 'Bob' }],
        { debtLimit: 1000 }
    );
    // Give Bob $850 debt and an owned property
    g.players[1].debt = 850;
    g.properties[2].ownerIndex = 1;

    // Alice plays +$250 Fine card on Bob -> Bob hits $1,100 debt -> Eliminated -> Alice wins!
    g.players[0].hand = [{ uid: 'test_fine', type: 'fine_250', name: '+$250 FINE', color: 'red', icon: '💣', needsTarget: true, desc: '' }];
    const res = E.playCard(g, 0, 'test_fine', 1);
    assert.equal(res.ok, true);
    assert.equal(g.players[1].eliminated, true);
    assert.equal(g.properties[2].ownerIndex, null);
    assert.equal(g.phase, 'finished');
    assert.equal(g.winnerIndex, 0);
});

test('engine: UNO Reverse flips 3P turn direction and Skip skips next player', () => {
    const g = E.createGame(
        [{ id: 'a', name: 'A' }, { id: 'b', name: 'B' }, { id: 'c', name: 'C' }],
        { debtLimit: 1000 }
    );
    g.players[0].hand = [{ uid: 'rev1', type: 'reverse', name: 'REVERSE', color: 'blue', icon: '🔄', needsTarget: false, desc: '' }];
    assert.equal(E.playCard(g, 0, 'rev1').ok, true);
    assert.equal(g.direction, -1);

    E.rollDice(g, 0, 1);
    E.spinSlot(g, 0, 'nothing');
    E.endTurn(g, 0);
    // Reverse from 0 goes to player 2 (C) instead of 1 (B)
    assert.equal(g.currentTurn, 2);

    // Player C plays SKIP -> skips player 1 (B), goes straight back to 0 (A)
    g.players[2].hand = [{ uid: 'sk1', type: 'skip', name: 'SKIP', color: 'red', icon: '🚫', needsTarget: false, desc: '' }];
    assert.equal(E.playCard(g, 2, 'sk1').ok, true);
    E.rollDice(g, 2, 1);
    E.spinSlot(g, 2, 'nothing');
    E.endTurn(g, 2);
    assert.equal(g.currentTurn, 0);
});

test('socket.io: 2P room create, join, private UNO hand privacy, roll/spin/endTurn, reconnect, rematch', async () => {
    const httpServer = http.createServer();
    const io = new Server(httpServer);
    registerDebtSpinHandlers(io, { botStepMs: 40, disconnectSkipMs: 200, emptyTtlMs: 5000 });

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
            host.emit('ds:createRoom', { name: 'HostA', playerToken: 'ds_host_1111' }, resolve);
        });
        assert.equal(created.ok, true);
        const code = created.code;

        const joined = await new Promise((resolve) => {
            guest.emit('ds:joinRoom', { code, name: 'FriendB', playerToken: 'ds_guest_2222' }, resolve);
        });
        assert.equal(joined.ok, true);
        assert.equal(joined.lobby.players.length, 2);

        const hostStateP = new Promise((resolve) => host.once('ds:gameState', resolve));
        const guestStateP = new Promise((resolve) => guest.once('ds:gameState', resolve));

        const started = await new Promise((resolve) => host.emit('ds:startGame', { code }, resolve));
        assert.equal(started.ok, true);

        const [hostSnap, guestSnap] = await Promise.all([hostStateP, guestStateP]);
        // Both start at $0 cash, $0 debt
        assert.equal(hostSnap.state.players[0].cash, 0);
        assert.equal(hostSnap.state.players[0].debt, 0);
        // Private hand check: host sees player 0 hand, NOT player 1 hand; guest sees player 1 hand, NOT player 0 hand
        assert.ok(Array.isArray(hostSnap.state.players[0].hand));
        assert.equal(hostSnap.state.players[1].hand, null);
        assert.equal(guestSnap.state.players[0].hand, null);
        assert.ok(Array.isArray(guestSnap.state.players[1].hand));

        // Out-of-turn guest roll rejected
        const badRoll = await new Promise((resolve) => guest.emit('ds:rollDice', { code }, resolve));
        assert.equal(badRoll.ok, false);

        // Host rolls, spins, resolves debt if prompted, ends turn -> passes to guest!
        const r1 = await new Promise((resolve) => host.emit('ds:rollDice', { code }, resolve));
        assert.equal(r1.ok, true);

        const s1 = await new Promise((resolve) => host.emit('ds:spinSlot', { code }, resolve));
        assert.equal(s1.ok, true);

        // Wait briefly for latest state on host to see if resolve_debt needed
        const latestHost = await new Promise((resolve) => {
            host.emit('ds:resolveDebt', { code, choice: 'debt' }, () => resolve());
        });
        void latestHost;

        const guestTurnP = new Promise((resolve) => {
            const onSt = (p) => {
                if (p.state.currentTurn === 1 || p.state.phase === 'finished') {
                    guest.off('ds:gameState', onSt);
                    resolve(p.state);
                }
            };
            guest.on('ds:gameState', onSt);
        });
        host.emit('ds:endTurn', { code });
        const afterEnd = await guestTurnP;
        assert.ok(afterEnd.currentTurn === 1 || afterEnd.phase === 'finished');

        // Reconnect test
        guest.disconnect();
        await new Promise((r) => setTimeout(r, 30));
        guestRejoin = await connectClient();
        const rej = await new Promise((resolve) => {
            guestRejoin.emit('ds:joinRoom', { code, name: 'FriendB', playerToken: 'ds_guest_2222' }, resolve);
        });
        assert.equal(rej.ok, true);
        assert.equal(rej.reconnected, true);

        // Rematch test
        const rematchP = new Promise((resolve) => guestRejoin.once('ds:gameState', resolve));
        const remRes = await new Promise((resolve) => host.emit('ds:rematch', { code }, resolve));
        assert.equal(remRes.ok, true);
        const fresh = await rematchP;
        assert.equal(fresh.state.players[0].cash, 0);
        assert.equal(fresh.state.players[0].debt, 0);
        assert.equal(fresh.state.phase, 'roll');
    } finally {
        host.disconnect();
        guest.disconnect();
        if (guestRejoin) guestRejoin.disconnect();
        io.close();
        httpServer.close();
    }
});
