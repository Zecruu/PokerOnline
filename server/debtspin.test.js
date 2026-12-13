const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('http');
const { Server } = require('socket.io');
const { io: Client } = require('socket.io-client');

const E = require('../games/debt-spin/engine');
const { registerDebtSpinHandlers } = require('./debtspin');

test('engine: players start with $500 cash; walking past owned/debt tiles never charges; only landing counts', () => {
    const g = E.createGame(
        [{ id: 'a', name: 'Alice' }, { id: 'b', name: 'Bob' }],
        { startingCash: 500, debtLimit: 1000 }
    );
    assert.equal(g.players[0].cash, 500);
    assert.equal(g.players[0].debt, 0);
    assert.equal(g.players[1].cash, 500);
    assert.equal(g.players[1].debt, 0);
    // Confirm slot & UNO APIs are removed
    assert.equal(typeof E.spinSlot, 'undefined');
    assert.equal(typeof E.playCard, 'undefined');

    // Alice owns tile 1 (Ember Alley) and tile 3 (Crimson Plaza); tile 4 is DEBT TRAP (-$150)
    g.properties[1].ownerIndex = 0;
    g.properties[3].ownerIndex = 0;

    // Advance to Bob's turn and roll 5 -> walks PAST tile 1 (Alice), tile 3 (Alice), tile 4 (Debt Trap), lands on tile 5 (POWER CARD)
    g.currentTurn = 1;
    const moveRes = E.rollDice(g, 1, 5, 'money_200');
    assert.equal(moveRes.ok, true);
    assert.equal(g.lastMove.fromPos, 0);
    assert.equal(g.lastMove.steps, 5);
    assert.equal(g.lastMove.toPos, 5);
    // Zero debt & zero trespass fee for walking past tiles 1, 3, 4; gained +$200 from Power Card!
    assert.equal(g.players[1].debt, 0);
    assert.equal(g.players[1].cash, 700);
    assert.equal(g.players[0].cash, 500);
});

test('engine: Power Card tiles award Money, Free Property, or Holdable Power Card (including Shield)', () => {
    const g = E.createGame(
        [{ id: 'a', name: 'Alice' }, { id: 'b', name: 'Bob' }],
        { startingCash: 500, debtLimit: 1000 }
    );

    // 1) Alice rolls 2 -> lands on tile 2 (POWER CARD) -> Free Property -> claims tile 19 (Gold Penthouse) for $0!
    const r1 = E.rollDice(g, 0, 2, 'free_property');
    assert.equal(r1.ok, true);
    assert.equal(g.phase, 'pick_property');
    assert.equal(E.claimFreeProperty(g, 0, 19).ok, true);
    assert.equal(g.properties[19].ownerIndex, 0);
    assert.equal(g.players[0].cash, 500); // Free!
    assert.equal(g.phase, 'action');
    assert.equal(E.endTurn(g, 0).ok, true);

    // 2) Bob rolls 2 -> lands on tile 2 (POWER CARD) -> receives Debt Shield power card
    const r2 = E.rollDice(g, 1, 2, 'power_card', 'shield');
    assert.equal(r2.ok, true);
    assert.equal(g.players[1].powerCards.length, 1);
    assert.equal(g.players[1].powerCards[0].type, 'shield');
    assert.equal(E.endTurn(g, 1).ok, true);

    // 3) Alice rolls 3 -> lands on tile 5 (POWER CARD) -> receives Cash Drop power card -> activates for +$250
    E.rollDice(g, 0, 3, 'power_card', 'cash_drop');
    const cardUid = g.players[0].powerCards[0].uid;
    assert.equal(E.usePowerCard(g, 0, cardUid).ok, true);
    assert.equal(g.players[0].cash, 750);
    assert.equal(E.endTurn(g, 0).ok, true);

    // 4) Bob rolls 2 -> lands on tile 4 (DEBT TRAP -$150) -> Debt Shield auto-blocks it!
    const bobCashBefore = g.players[1].cash;
    E.rollDice(g, 1, 2);
    assert.equal(g.players[1].cash, bobCashBefore);
    assert.equal(g.players[1].debt, 0);
    assert.equal(g.players[1].powerCards.length, 0);
});

test('engine: landing on Debt tile or Owned Property deducts cash -> debt -> $1,000 knockout elimination', () => {
    const g = E.createGame(
        [{ id: 'a', name: 'Alice' }, { id: 'b', name: 'Bob' }],
        { startingCash: 100, debtLimit: 1000 }
    );
    // Give Alice tile 1 (Ember Alley, fine $120)
    g.properties[1].ownerIndex = 0;

    // Bob starts with $100 cash, lands on Alice's tile 1 ($120 fee) -> pays $100 cash + $20 debt!
    g.currentTurn = 1;
    E.rollDice(g, 1, 1);
    assert.equal(g.players[1].cash, 0);
    assert.equal(g.players[1].debt, 20);
    assert.equal(g.players[0].cash, 220);
    E.endTurn(g, 1);

    // Push Bob to $900 debt and own tile 6; then Bob lands on tile 4 (DEBT TRAP -$150) -> hits $1,050 Debt -> Eliminated -> Alice wins!
    g.players[1].debt = 900;
    g.properties[6].ownerIndex = 1;
    g.currentTurn = 1;
    g.phase = 'roll';
    E.rollDice(g, 1, 3); // 1 + 3 = 4 (DEBT TRAP -$150)
    assert.equal(g.players[1].eliminated, true);
    assert.equal(g.properties[6].ownerIndex, null);
    assert.equal(g.phase, 'finished');
    assert.equal(g.winnerIndex, 0);
});

test('socket.io: 2P online room create, join, $500 start, rollDice, powerCard privacy, reconnect, rematch', async () => {
    const httpServer = http.createServer();
    const io = new Server(httpServer);
    registerDebtSpinHandlers(io, { botStepMs: 40, walkStepMs: 10, disconnectSkipMs: 200, emptyTtlMs: 5000 });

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

        const hostStateP = new Promise((resolve) => host.once('ds:gameState', resolve));
        const guestStateP = new Promise((resolve) => guest.once('ds:gameState', resolve));
        const started = await new Promise((resolve) => host.emit('ds:startGame', { code }, resolve));
        assert.equal(started.ok, true);

        const [hostSnap, guestSnap] = await Promise.all([hostStateP, guestStateP]);
        assert.equal(hostSnap.state.players[0].cash, 500);
        assert.equal(hostSnap.state.players[0].debt, 0);
        assert.ok(Array.isArray(hostSnap.state.players[0].powerCards));
        assert.equal(hostSnap.state.players[1].powerCards, null);
        assert.equal(guestSnap.state.players[0].powerCards, null);
        assert.ok(Array.isArray(guestSnap.state.players[1].powerCards));

        // Out-of-turn guest roll rejected
        const badRoll = await new Promise((resolve) => guest.emit('ds:rollDice', { code }, resolve));
        assert.equal(badRoll.ok, false);

        // Host rolls dice
        const afterRollP = new Promise((resolve) => host.once('ds:gameState', resolve));
        const r1 = await new Promise((resolve) => host.emit('ds:rollDice', { code }, resolve));
        assert.equal(r1.ok, true);
        const afterRoll = await afterRollP;
        assert.ok(afterRoll.state.lastMove && afterRoll.state.lastMove.steps >= 1);

        // If host drew Free Property, claim first unowned tile
        if (afterRoll.state.phase === 'pick_property') {
            const unowned = E.getUnownedPropertyIndices({ properties: afterRoll.state.properties });
            const claimRes = await new Promise((resolve) => host.emit('ds:claimFreeProperty', { code, tileIndex: unowned[0] }, resolve));
            assert.equal(claimRes.ok, true);
        }

        // End turn -> passes to guest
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
        const turned = await guestTurnP;
        assert.equal(turned.currentTurn, 1);

        // Reconnect test
        guest.disconnect();
        await new Promise((r) => setTimeout(r, 30));
        guestRejoin = await connectClient();
        const rej = await new Promise((resolve) => {
            guestRejoin.emit('ds:joinRoom', { code, name: 'FriendB', playerToken: 'ds_guest_2222' }, resolve);
        });
        assert.equal(rej.ok, true);
        assert.equal(rej.reconnected, true);

        // Rematch resets to $500 cash, $0 debt
        const rematchP = new Promise((resolve) => guestRejoin.once('ds:gameState', resolve));
        const remRes = await new Promise((resolve) => host.emit('ds:rematch', { code }, resolve));
        assert.equal(remRes.ok, true);
        const fresh = await rematchP;
        assert.equal(fresh.state.players[0].cash, 500);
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
