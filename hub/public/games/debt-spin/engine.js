/**
 * Debt Spin — Reworked Shared Game Engine (Browser UMD + Node CommonJS)
 *
 * Rules:
 * - Every player starts at START with $500 cash and $0 debt
 * - Roll dice (1-6) and walk tile-by-tile around the 20-tile board
 * - Only the tile you LAND on triggers an effect (never tiles you walk past)
 * - Ways to GAIN money / assets:
 *     - Land on a POWER CARD tile -> draws 1 of 3 rewards:
 *         1) FREE PROPERTY (pick any unowned property on the board for $0!)
 *         2) MONEY (+$200 or +$350 cash)
 *         3) POWER CARD (holdable card added to your tray: Shield, Cash Drop, Debt Eraser, Free Claim, Rent Boost)
 *     - Collect trespassing rent when rivals land on your owned properties
 * - Ways to LOSE money / gain Debt:
 *     - Land on a DEBT tile (-$150 to -$250)
 *     - Land on another player's OWNED PROPERTY (pay their trespassing fee)
 *     - Unpaid remainder after cash runs out accumulates onto your Debt meter
 * - Hit $1,000 Debt -> BANKRUPT (Eliminated)! Last player standing wins!
 */
(function (root, factory) {
    if (typeof module === 'object' && module.exports) {
        module.exports = factory();
    } else {
        root.DebtSpinEngine = factory();
    }
}(typeof self !== 'undefined' ? self : this, function () {
    'use strict';

    const STARTING_CASH = 500;
    const DEBT_LIMIT = 1000;
    const MAX_POWER_CARDS = 4;
    const PLAYER_COLORS = ['#00d4aa', '#ff5c8a', '#fbbf24', '#60a5fa'];

    // 20-tile square perimeter (6x6 grid):
    // 11 Properties (4 color sets), 4 Power Card tiles, 4 Debt tiles, 1 Start tile
    const BOARD_TILES = [
        { index: 0,  type: 'start',    name: 'START',          short: 'START',   icon: '🏁', color: 'corner', desc: 'Safe starting tile' },
        { index: 1,  type: 'property', name: 'Ember Alley',    short: 'Ember',   icon: '🔥', color: 'red',    price: 200, fine: 120 },
        { index: 2,  type: 'power',    name: 'POWER CARD',     short: 'POWER',   icon: '⚡', color: 'power',  desc: 'Draw: Free Property, Money, or Power Card' },
        { index: 3,  type: 'property', name: 'Crimson Plaza',  short: 'Crimson', icon: '🏮', color: 'red',    price: 260, fine: 160 },
        { index: 4,  type: 'debt',     name: 'DEBT TRAP',      short: 'DEBT',    icon: '💀', color: 'debt',   fine: 150, desc: 'Lose $150 (cash or debt)' },

        { index: 5,  type: 'power',    name: 'POWER CARD',     short: 'POWER',   icon: '⚡', color: 'power',  desc: 'Draw: Free Property, Money, or Power Card' },
        { index: 6,  type: 'property', name: 'Frost Dock',     short: 'Frost',   icon: '❄️', color: 'blue',   price: 220, fine: 140 },
        { index: 7,  type: 'property', name: 'Azure Pier',     short: 'Azure',   icon: '⚓', color: 'blue',   price: 280, fine: 180 },
        { index: 8,  type: 'debt',     name: 'DEBT SHARK',     short: 'SHARK',   icon: '🦈', color: 'debt',   fine: 200, desc: 'Lose $200 (cash or debt)' },
        { index: 9,  type: 'property', name: 'Glacier Vault',  short: 'Glacier', icon: '🧊', color: 'blue',   price: 340, fine: 220 },

        { index: 10, type: 'debt',     name: 'DEBT VAULT',     short: 'VAULT',   icon: '🚨', color: 'debt',   fine: 250, desc: 'Lose $250 (cash or debt)' },
        { index: 11, type: 'property', name: 'Mint Market',    short: 'Mint',    icon: '🍀', color: 'green',  price: 240, fine: 150 },
        { index: 12, type: 'power',    name: 'POWER CARD',     short: 'POWER',   icon: '⚡', color: 'power',  desc: 'Draw: Free Property, Money, or Power Card' },
        { index: 13, type: 'property', name: 'Jade Arcade',    short: 'Jade',    icon: '🕹️', color: 'green',  price: 300, fine: 190 },
        { index: 14, type: 'property', name: 'Emerald Dome',   short: 'Emerald', icon: '🏛️', color: 'green',  price: 380, fine: 240 },

        { index: 15, type: 'power',    name: 'POWER CARD',     short: 'POWER',   icon: '⚡', color: 'power',  desc: 'Draw: Free Property, Money, or Power Card' },
        { index: 16, type: 'property', name: 'Sunstrip',       short: 'Sunstrip',icon: '☀️', color: 'yellow', price: 260, fine: 170 },
        { index: 17, type: 'debt',     name: 'TAX AUDIT',      short: 'AUDIT',   icon: '📉', color: 'debt',   fine: 200, desc: 'Lose $200 (cash or debt)' },
        { index: 18, type: 'property', name: 'Solar Towers',   short: 'Solar',   icon: '🌆', color: 'yellow', price: 360, fine: 230 },
        { index: 19, type: 'property', name: 'Gold Penthouse', short: 'Gold PH', icon: '👑', color: 'yellow', price: 440, fine: 290 }
    ];

    // Holdable Power Cards granted when a Power Card tile rolls "power_card"
    const HOLDABLE_POWER_CARDS = [
        { type: 'shield',      name: 'DEBT SHIELD',  icon: '🛡️', passive: true,  desc: 'Auto-blocks the next Debt tile or Trespass fee you land on!' },
        { type: 'cash_drop',   name: 'CASH DROP',    icon: '💰', passive: false, desc: 'Activate on your turn for +$250 instant cash!' },
        { type: 'debt_eraser', name: 'DEBT ERASER',  icon: '✨', passive: false, desc: 'Erase $250 of your Debt (or +$150 cash if at $0 debt)!' },
        { type: 'free_claim',  name: 'FREE DEED',    icon: '🏠', passive: false, desc: 'Claim any unowned property on the board for FREE!' },
        { type: 'rent_boost',  name: 'RENT BOOST',   icon: '📈', passive: false, desc: 'Boost trespass fee +$100 on your best property (or +$150 cash)!' }
    ];

    // Power Card tile roll table: ONLY the 3 categories requested (Money, Free Property, Power Card)
    const POWER_TILE_OUTCOMES = [
        { id: 'money_200',     category: 'money',         weight: 28, amount: 200, icon: '💵', title: 'CASH BONUS +$200' },
        { id: 'money_350',     category: 'money',         weight: 16, amount: 350, icon: '💰', title: 'BIG PAYDAY +$350!' },
        { id: 'free_property', category: 'free_property', weight: 28, amount: 0,   icon: '🏠', title: 'FREE PROPERTY!' },
        { id: 'power_card',    category: 'power_card',    weight: 28, amount: 0,   icon: '⚡', title: 'POWER CARD!' }
    ];

    let cardSeq = 1;

    function randomInt(maxExclusive) {
        if (maxExclusive <= 1) return 0;
        if (typeof require === 'function') {
            try {
                const nodeCrypto = require('crypto');
                if (nodeCrypto && typeof nodeCrypto.randomInt === 'function') {
                    return nodeCrypto.randomInt(maxExclusive);
                }
            } catch (_) {}
        }
        if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
            const limit = Math.floor(0x100000000 / maxExclusive) * maxExclusive;
            const buf = new Uint32Array(1);
            let x;
            do {
                crypto.getRandomValues(buf);
                x = buf[0];
            } while (x >= limit);
            return x % maxExclusive;
        }
        return Math.floor(Math.random() * maxExclusive);
    }

    function pickWeightedPowerOutcome(rng) {
        const rand = typeof rng === 'function' ? rng : randomInt;
        const total = POWER_TILE_OUTCOMES.reduce((sum, o) => sum + o.weight, 0);
        let r = rand(total);
        for (const o of POWER_TILE_OUTCOMES) {
            if (r < o.weight) return o;
            r -= o.weight;
        }
        return POWER_TILE_OUTCOMES[0];
    }

    function drawHoldablePowerCard(rng, forcedType) {
        const rand = typeof rng === 'function' ? rng : randomInt;
        const def = forcedType
            ? (HOLDABLE_POWER_CARDS.find((c) => c.type === forcedType) || HOLDABLE_POWER_CARDS[0])
            : HOLDABLE_POWER_CARDS[rand(HOLDABLE_POWER_CARDS.length)];
        return {
            uid: `pc_${cardSeq++}_${rand(10000)}`,
            ...def
        };
    }

    function createGame(players, opts, rng) {
        if (!Array.isArray(players) || players.length < 2 || players.length > 4) {
            throw new Error('Debt Spin requires between 2 and 4 players.');
        }
        const startingCash = (opts && Number.isFinite(Number(opts.startingCash)))
            ? Number(opts.startingCash)
            : STARTING_CASH;
        const debtLimit = (opts && Number.isFinite(Number(opts.debtLimit)))
            ? Number(opts.debtLimit)
            : DEBT_LIMIT;
        const turnTimeSec = (opts && [0, 20, 35, 60].includes(Number(opts.turnTimeSec)))
            ? Number(opts.turnTimeSec)
            : 0;

        const roster = players.map((p, index) => ({
            index,
            id: String(p.id || `p${index}`),
            name: String(p.name || `Player ${index + 1}`).trim().slice(0, 16) || `Player ${index + 1}`,
            color: p.color || PLAYER_COLORS[index % PLAYER_COLORS.length],
            isBot: !!p.isBot,
            connected: p.connected !== false,
            pos: 0,
            cash: startingCash, // Players start with money!
            debt: 0,
            eliminated: false,
            powerCards: []
        }));

        const properties = {};
        for (const tile of BOARD_TILES) {
            if (tile.type === 'property') {
                properties[tile.index] = {
                    ownerIndex: null,
                    bonusFine: 0
                };
            }
        }

        return {
            settings: { startingCash, debtLimit, turnTimeSec },
            players: roster,
            properties,
            currentTurn: 0,
            phase: 'roll', // 'roll' | 'pick_property' | 'action' | 'finished'
            lastDice: null,
            lastMove: null,      // { seq, playerIndex, fromPos, steps, toPos }
            lastPowerDraw: null, // { seq, category, icon, title, detail }
            moveSeq: 0,
            powerSeq: 0,
            winnerIndex: null,
            turnNumber: 1,
            turnStartedAt: Date.now(),
            log: [
                { id: 1, text: `Match started! Everyone begins with $${startingCash}. Hit $${debtLimit} Debt and you're out!`, kind: 'info' }
            ],
            nextLogId: 2,
            _rng: rng || null
        };
    }

    function pushLog(game, text, kind) {
        game.log.unshift({ id: game.nextLogId++, text, kind: kind || 'info' });
        if (game.log.length > 18) game.log.length = 18;
    }

    function alivePlayers(game) {
        return game.players.filter((p) => !p.eliminated);
    }

    function getTile(index) {
        return BOARD_TILES[((index % BOARD_TILES.length) + BOARD_TILES.length) % BOARD_TILES.length];
    }

    function getUnownedPropertyIndices(game) {
        const list = [];
        for (const tile of BOARD_TILES) {
            if (tile.type === 'property' && game.properties[tile.index].ownerIndex === null) {
                list.push(tile.index);
            }
        }
        return list;
    }

    /**
     * Trespass fee for an owned property.
     * Owning extra properties of the same color boosts fee by +$50 each.
     */
    function getTrespassFine(game, tileIndex) {
        const tile = getTile(tileIndex);
        if (!tile || tile.type !== 'property') return 0;
        const prop = game.properties[tileIndex];
        if (!prop || prop.ownerIndex === null) return tile.fine;
        const ownerIdx = prop.ownerIndex;
        let sameColor = 0;
        for (const t of BOARD_TILES) {
            if (t.type === 'property' && t.color === tile.color) {
                if (game.properties[t.index].ownerIndex === ownerIdx) sameColor++;
            }
        }
        return tile.fine + Math.max(0, sameColor - 1) * 50 + (prop.bonusFine || 0);
    }

    function eliminatePlayer(game, playerIndex, reason) {
        const p = game.players[playerIndex];
        if (!p || p.eliminated) return;
        p.eliminated = true;
        for (const key of Object.keys(game.properties)) {
            if (game.properties[key].ownerIndex === playerIndex) {
                game.properties[key].ownerIndex = null;
                game.properties[key].bonusFine = 0;
            }
        }
        pushLog(game, `💀 ${p.name} hit $${p.debt} Debt and is ELIMINATED! (${reason})`, 'danger');

        const survivors = alivePlayers(game);
        if (survivors.length <= 1) {
            game.phase = 'finished';
            game.winnerIndex = survivors.length === 1 ? survivors[0].index : null;
            if (survivors.length === 1) {
                pushLog(game, `🏆 ${survivors[0].name} is the last survivor and WINS!`, 'win');
            }
        }
    }

    /**
     * Charge a player on landing (Debt tile or Owned Property).
     * Automatically checks passive Debt Shield first!
     * Otherwise pays from cash first; any unpaid remainder accumulates as Debt.
     */
    function applyLandingCharge(game, payerIndex, amount, toPlayerIndex, reason) {
        const payer = game.players[payerIndex];
        if (!payer || payer.eliminated) return { blocked: false, paidCash: 0, addedDebt: 0, eliminated: false };

        // Check for passive Debt Shield power card!
        const shieldIdx = payer.powerCards.findIndex((c) => c.type === 'shield');
        if (shieldIdx >= 0) {
            payer.powerCards.splice(shieldIdx, 1);
            pushLog(game, `🛡️ ${payer.name}'s DEBT SHIELD blocked $${amount} from ${reason}!`, 'good');
            return { blocked: true, paidCash: 0, addedDebt: 0, eliminated: false };
        }

        const paidCash = Math.min(payer.cash, amount);
        const addedDebt = amount - paidCash;
        payer.cash -= paidCash;
        payer.debt += addedDebt;

        if (toPlayerIndex !== null && toPlayerIndex !== undefined) {
            const owner = game.players[toPlayerIndex];
            if (owner && !owner.eliminated) {
                owner.cash += amount;
            }
        }

        if (addedDebt > 0 && paidCash > 0) {
            pushLog(game, `💸 ${payer.name} paid $${paidCash} cash + $${addedDebt} Debt for ${reason} (Debt: $${payer.debt})`, 'warn');
        } else if (addedDebt > 0) {
            pushLog(game, `📈 ${payer.name} couldn't pay $${amount} for ${reason} → +$${addedDebt} Debt! (Debt: $${payer.debt})`, 'warn');
        } else {
            pushLog(game, `💵 ${payer.name} paid $${paidCash} for ${reason}.`, 'info');
        }

        let eliminated = false;
        if (payer.debt >= game.settings.debtLimit) {
            eliminatePlayer(game, payerIndex, reason);
            eliminated = true;
        }
        return { blocked: false, paidCash, addedDebt, eliminated };
    }

    function nextAliveTurn(game) {
        const count = game.players.length;
        let idx = game.currentTurn;
        for (let i = 0; i < count; i++) {
            idx = (idx + 1) % count;
            if (!game.players[idx].eliminated) return idx;
        }
        return idx;
    }

    function advanceTurn(game) {
        if (game.phase === 'finished') return;
        game.currentTurn = nextAliveTurn(game);
        game.phase = 'roll';
        game.lastDice = null;
        game.turnNumber += 1;
        game.turnStartedAt = Date.now();
    }

    /**
     * Resolve landing on a Power Card tile:
     * Gives 1 of 3 rewards: Free Property, Money, or a Holdable Power Card.
     */
    function triggerPowerCardTile(game, playerIndex, forcedPowerOutcomeId, forcedHoldableType) {
        const p = game.players[playerIndex];
        const outcome = forcedPowerOutcomeId
            ? (POWER_TILE_OUTCOMES.find((o) => o.id === forcedPowerOutcomeId) || POWER_TILE_OUTCOMES[0])
            : pickWeightedPowerOutcome(game._rng);

        let detail = '';
        let nextPhase = 'action';

        if (outcome.category === 'money') {
            p.cash += outcome.amount;
            detail = `${p.name} drew ${outcome.title}!`;
            pushLog(game, `⚡💰 ${detail}`, 'good');
        } else if (outcome.category === 'free_property') {
            const unowned = getUnownedPropertyIndices(game);
            if (unowned.length > 0) {
                nextPhase = 'pick_property';
                detail = `${p.name} drew FREE PROPERTY! Pick any unowned tile on the board for $0!`;
                pushLog(game, `⚡🏠 ${detail}`, 'good');
            } else {
                p.cash += 250;
                detail = `${p.name} drew FREE PROPERTY (all owned) → +$250 Cash instead!`;
                pushLog(game, `⚡💰 ${detail}`, 'good');
            }
        } else {
            // Grant a holdable Power Card!
            const card = drawHoldablePowerCard(game._rng, forcedHoldableType);
            if (p.powerCards.length < MAX_POWER_CARDS) {
                p.powerCards.push(card);
                detail = `${p.name} received a ${card.icon} ${card.name} Power Card!`;
                pushLog(game, `⚡🃏 ${detail}`, 'card');
            } else {
                p.cash += 200;
                detail = `${p.name}'s Power tray is full → +$200 Cash instead!`;
                pushLog(game, `⚡💵 ${detail}`, 'good');
            }
        }

        game.powerSeq += 1;
        game.lastPowerDraw = {
            seq: game.powerSeq,
            category: outcome.category,
            icon: outcome.icon,
            title: outcome.title,
            detail
        };
        game.phase = nextPhase;
        return game.lastPowerDraw;
    }

    /**
     * Roll 1d6, walk to the destination tile, and resolve ONLY the landed tile!
     * Never charges debt or rent for tiles walked past.
     */
    function rollDice(game, playerIndex, forcedRoll, forcedPowerOutcomeId, forcedHoldableType) {
        if (!game || game.phase !== 'roll') return { ok: false, error: 'Cannot roll right now.' };
        if (playerIndex !== game.currentTurn) return { ok: false, error: 'Not your turn.' };
        const p = game.players[playerIndex];
        if (!p || p.eliminated) return { ok: false, error: 'Player eliminated.' };

        const rand = game._rng || randomInt;
        const steps = Number.isInteger(forcedRoll) ? forcedRoll : (rand(6) + 1);
        const fromPos = p.pos;
        const toPos = (fromPos + steps) % BOARD_TILES.length;

        p.pos = toPos;
        game.lastDice = steps;
        game.moveSeq += 1;
        game.lastMove = {
            seq: game.moveSeq,
            playerIndex,
            fromPos,
            steps,
            toPos
        };

        const tile = getTile(toPos);
        pushLog(game, `🎲 ${p.name} rolled a ${steps} and landed on ${tile.name}.`, 'info');

        let landing = { type: tile.type };

        if (tile.type === 'power') {
            const draw = triggerPowerCardTile(game, playerIndex, forcedPowerOutcomeId, forcedHoldableType);
            landing = { type: 'power', draw };
        } else if (tile.type === 'debt') {
            const charge = applyLandingCharge(game, playerIndex, tile.fine, null, tile.name);
            landing = { type: 'debt', fine: tile.fine, ...charge };
            if (game.phase !== 'finished') {
                if (charge.eliminated) advanceTurn(game);
                else game.phase = 'action';
            }
        } else if (tile.type === 'property') {
            const prop = game.properties[tile.index];
            if (prop.ownerIndex !== null && prop.ownerIndex !== playerIndex) {
                const owner = game.players[prop.ownerIndex];
                const fee = getTrespassFine(game, tile.index);
                pushLog(game, `🚧 ${p.name} landed on ${owner.name}'s ${tile.name} ($${fee} trespass fee)!`, 'warn');
                const charge = applyLandingCharge(game, playerIndex, fee, prop.ownerIndex, `trespassing on ${tile.name}`);
                landing = { type: 'trespass', fee, ownerIndex: prop.ownerIndex, ...charge };
                if (game.phase !== 'finished') {
                    if (charge.eliminated) advanceTurn(game);
                    else game.phase = 'action';
                }
            } else {
                landing = { type: prop.ownerIndex === playerIndex ? 'own_property' : 'unowned_property' };
                game.phase = 'action';
            }
        } else {
            // START tile (safe)
            game.phase = 'action';
        }

        return { ok: true, dice: steps, fromPos, toPos, landing };
    }

    /**
     * Claim any unowned property on the board during 'pick_property' phase (from Free Property Power Card).
     */
    function claimFreeProperty(game, playerIndex, tileIndex) {
        if (!game || game.phase !== 'pick_property') {
            return { ok: false, error: 'Not currently picking a free property.' };
        }
        if (playerIndex !== game.currentTurn) return { ok: false, error: 'Not your turn.' };
        const idx = Number(tileIndex);
        const tile = BOARD_TILES[idx];
        if (!tile || tile.type !== 'property') return { ok: false, error: 'Pick a property tile.' };
        const prop = game.properties[idx];
        if (!prop || prop.ownerIndex !== null) return { ok: false, error: 'That property is already owned.' };

        prop.ownerIndex = playerIndex;
        const p = game.players[playerIndex];
        pushLog(game, `🏠✨ ${p.name} claimed ${tile.name} for FREE! (Trespass fee: $${getTrespassFine(game, idx)})`, 'good');
        game.phase = 'action';
        return { ok: true, tileIndex: idx };
    }

    /**
     * Buy the unowned property tile the active player is standing on.
     */
    function buyCurrentProperty(game, playerIndex) {
        if (!game || game.phase !== 'action') return { ok: false, error: 'Can only buy during action phase.' };
        if (playerIndex !== game.currentTurn) return { ok: false, error: 'Not your turn.' };
        const p = game.players[playerIndex];
        const tile = getTile(p.pos);
        if (tile.type !== 'property') return { ok: false, error: 'Not on a property tile.' };
        const prop = game.properties[tile.index];
        if (prop.ownerIndex !== null) return { ok: false, error: 'Already owned.' };
        if (p.cash < tile.price) return { ok: false, error: `Need $${tile.price} cash.` };

        p.cash -= tile.price;
        prop.ownerIndex = playerIndex;
        pushLog(game, `🏠 ${p.name} bought ${tile.name} for $${tile.price}! (Trespass fee: $${getTrespassFine(game, tile.index)})`, 'good');
        return { ok: true, tileIndex: tile.index };
    }

    /**
     * Pay down accumulated Debt using cash.
     */
    function payDownDebt(game, playerIndex, requestedAmount) {
        if (!game || (game.phase !== 'action' && game.phase !== 'roll')) {
            return { ok: false, error: 'Cannot pay debt right now.' };
        }
        if (playerIndex !== game.currentTurn) return { ok: false, error: 'Not your turn.' };
        const p = game.players[playerIndex];
        if (p.debt <= 0) return { ok: false, error: 'You have $0 debt.' };
        if (p.cash <= 0) return { ok: false, error: 'No cash to pay debt.' };

        const maxPay = Math.min(p.cash, p.debt);
        const amt = requestedAmount ? Math.min(maxPay, Math.max(1, Math.floor(Number(requestedAmount)))) : maxPay;
        p.cash -= amt;
        p.debt -= amt;
        pushLog(game, `✅ ${p.name} paid off $${amt} of Debt! (Debt: $${p.debt})`, 'good');
        return { ok: true, paid: amt };
    }

    /**
     * Activate a holdable Power Card from your Power tray.
     */
    function usePowerCard(game, playerIndex, cardUid) {
        if (!game || (game.phase !== 'roll' && game.phase !== 'action')) {
            return { ok: false, error: 'Cannot use a Power Card right now.' };
        }
        if (playerIndex !== game.currentTurn) return { ok: false, error: 'Not your turn.' };
        const p = game.players[playerIndex];
        const cIdx = p.powerCards.findIndex((c) => c.uid === cardUid);
        if (cIdx < 0) return { ok: false, error: 'Power Card not found.' };
        const card = p.powerCards[cIdx];
        if (card.passive) return { ok: false, error: `${card.name} triggers automatically when you hit a fine!` };

        p.powerCards.splice(cIdx, 1);

        if (card.type === 'cash_drop') {
            p.cash += 250;
            pushLog(game, `⚡💰 ${p.name} activated CASH DROP for +$250 cash!`, 'good');
        } else if (card.type === 'debt_eraser') {
            if (p.debt > 0) {
                const wiped = Math.min(250, p.debt);
                p.debt -= wiped;
                pushLog(game, `⚡✨ ${p.name} activated DEBT ERASER and cleared $${wiped} Debt!`, 'good');
            } else {
                p.cash += 150;
                pushLog(game, `⚡✨ ${p.name} activated DEBT ERASER at $0 debt → +$150 cash!`, 'good');
            }
        } else if (card.type === 'free_claim') {
            const unowned = getUnownedPropertyIndices(game);
            if (unowned.length > 0) {
                game.phase = 'pick_property';
                pushLog(game, `⚡🏠 ${p.name} activated FREE DEED — pick any unowned property!`, 'card');
            } else {
                p.cash += 250;
                pushLog(game, `⚡🏠 ${p.name} cashed in FREE DEED (all owned) → +$250!`, 'good');
            }
        } else if (card.type === 'rent_boost') {
            const owned = Object.entries(game.properties)
                .filter(([, pr]) => pr.ownerIndex === playerIndex)
                .map(([k]) => Number(k));
            if (owned.length > 0) {
                // Boost highest base-fine property owned
                owned.sort((a, b) => getTrespassFine(game, b) - getTrespassFine(game, a));
                const bestIdx = owned[0];
                game.properties[bestIdx].bonusFine += 100;
                const t = getTile(bestIdx);
                pushLog(game, `⚡📈 ${p.name} boosted ${t.name}'s Trespass Fee by +$100 (now $${getTrespassFine(game, bestIdx)})!`, 'good');
            } else {
                p.cash += 150;
                pushLog(game, `⚡📈 ${p.name} cashed in RENT BOOST (no properties yet) → +$150!`, 'good');
            }
        }

        return { ok: true, card };
    }

    function endTurn(game, playerIndex) {
        if (!game || game.phase !== 'action') return { ok: false, error: 'Finish your turn actions first.' };
        if (playerIndex !== game.currentTurn) return { ok: false, error: 'Not your turn.' };
        advanceTurn(game);
        return { ok: true, currentTurn: game.currentTurn };
    }

    function autoAdvanceTurn(game) {
        if (!game || game.phase === 'finished') return;
        const idx = game.currentTurn;
        if (game.phase === 'roll') rollDice(game, idx);
        if (game.phase === 'pick_property') {
            const unowned = getUnownedPropertyIndices(game);
            if (unowned.length > 0) claimFreeProperty(game, idx, unowned[0]);
            else game.phase = 'action';
        }
        if (game.phase === 'action') endTurn(game, idx);
    }

    /**
     * Execute one step for an AI bot player.
     */
    function runBotStep(game) {
        if (!game || game.phase === 'finished') return { ok: false };
        const idx = game.currentTurn;
        const p = game.players[idx];
        if (!p || !p.isBot || p.eliminated) return { ok: false };

        if (game.phase === 'roll') {
            return { action: 'roll', res: rollDice(game, idx) };
        }
        if (game.phase === 'pick_property') {
            const unowned = getUnownedPropertyIndices(game);
            if (unowned.length > 0) {
                unowned.sort((a, b) => getTile(b).fine - getTile(a).fine);
                return { action: 'pick_property', res: claimFreeProperty(game, idx, unowned[0]) };
            }
            game.phase = 'action';
            return { action: 'pick_property', res: { ok: true } };
        }
        if (game.phase === 'action') {
            // Use helpful non-passive power cards
            const usable = p.powerCards.find((c) => !c.passive && (c.type !== 'debt_eraser' || p.debt >= 150));
            if (usable) {
                const res = usePowerCard(game, idx, usable.uid);
                if (game.phase === 'pick_property') {
                    return { action: 'power', res };
                }
            }
            // Pay down debt if in danger (>= 400)
            if (p.debt >= 400 && p.cash > 0) {
                payDownDebt(game, idx);
            }
            // Buy property if standing on unowned & affordable
            const tile = getTile(p.pos);
            if (tile.type === 'property' && game.properties[tile.index].ownerIndex === null && p.cash >= tile.price && p.debt <= 550) {
                buyCurrentProperty(game, idx);
            }
            // Pay leftover debt with spare cash
            if (p.debt > 0 && p.cash >= 100) {
                payDownDebt(game, idx);
            }
            return { action: 'end', res: endTurn(game, idx) };
        }
        return { ok: false };
    }

    function getSnapshotForViewer(game, viewerId) {
        if (!game) return null;
        const propsOut = {};
        for (const t of BOARD_TILES) {
            if (t.type === 'property') {
                propsOut[t.index] = {
                    ownerIndex: game.properties[t.index].ownerIndex,
                    bonusFine: game.properties[t.index].bonusFine,
                    currentFine: getTrespassFine(game, t.index)
                };
            }
        }
        return {
            settings: { ...game.settings },
            currentTurn: game.currentTurn,
            phase: game.phase,
            lastDice: game.lastDice,
            lastMove: game.lastMove ? { ...game.lastMove } : null,
            lastPowerDraw: game.lastPowerDraw ? { ...game.lastPowerDraw } : null,
            winnerIndex: game.winnerIndex,
            turnNumber: game.turnNumber,
            turnStartedAt: game.turnStartedAt,
            properties: propsOut,
            log: game.log.slice(0, 14),
            players: game.players.map((p) => {
                const canSeeCards = viewerId === '*'
                    || (viewerId && p.id === viewerId)
                    || (viewerId === null && p.index === game.currentTurn && !p.isBot);
                return {
                    index: p.index,
                    id: p.id,
                    name: p.name,
                    color: p.color,
                    isBot: p.isBot,
                    connected: p.connected,
                    pos: p.pos,
                    cash: p.cash,
                    debt: p.debt,
                    eliminated: p.eliminated,
                    hasShield: p.powerCards.some((c) => c.type === 'shield'),
                    powerCardsCount: p.powerCards.length,
                    powerCards: canSeeCards ? p.powerCards.map((c) => ({ ...c })) : null
                };
            })
        };
    }

    return {
        STARTING_CASH,
        DEBT_LIMIT,
        MAX_POWER_CARDS,
        PLAYER_COLORS,
        BOARD_TILES,
        HOLDABLE_POWER_CARDS,
        POWER_TILE_OUTCOMES,
        createGame,
        getTile,
        getTrespassFine,
        getUnownedPropertyIndices,
        rollDice,
        claimFreeProperty,
        buyCurrentProperty,
        payDownDebt,
        usePowerCard,
        endTurn,
        autoAdvanceTurn,
        runBotStep,
        getSnapshotForViewer
    };
}));
