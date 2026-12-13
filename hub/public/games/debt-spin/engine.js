/**
 * Debt Spin — Shared Game Engine (Browser UMD + Node CommonJS)
 *
 * UNO meets Slot-Machine Property Board Game:
 * - Players start at tile 0 (START) with $0 cash and $0 debt
 * - Roll dice (1-6) to move around a 20-tile colorful perimeter board
 * - Land on an opponent's property -> pay Trespassing Fine (scales with color set)
 * - Spin the 3-reel Slot Machine every turn:
 *     1. MONEY (+cash)
 *     2. FREE PROPERTY (claim the property tile you're standing on for $0!)
 *     3. NOTHING (bust!)
 *     4. BACK TO START (sent straight to tile 0, no stimulus bonus)
 *     5. FINE / DEBT (pay now from cash OR accumulate into your Debt meter)
 * - Play UNO-style Chaos Cards (Skip, Reverse, +$250 Fine, Swap, Debt Wipe, Wild Tax, Free Deed)
 * - Once accumulated Debt reaches $1,000 -> BANKRUPT (Eliminated)! Last player standing wins!
 */
(function (root, factory) {
    if (typeof module === 'object' && module.exports) {
        module.exports = factory();
    } else {
        root.DebtSpinEngine = factory();
    }
}(typeof self !== 'undefined' ? self : this, function () {
    'use strict';

    const DEBT_LIMIT = 1000;
    const PASS_START_BONUS = 150;
    const MAX_HAND = 5;
    const STARTING_HAND_SIZE = 2;

    const PLAYER_COLORS = ['#00d4aa', '#ff5c8a', '#fbbf24', '#60a5fa'];

    // 20-tile square perimeter (6x6 grid):
    // Top row:    0, 1, 2, 3, 4, 5
    // Right col:  6, 7, 8, 9
    // Bottom row: 10, 11, 12, 13, 14, 15 (right-to-left visually)
    // Left col:   16, 17, 18, 19 (bottom-to-top visually)
    const BOARD_TILES = [
        { index: 0,  type: 'start',    name: 'START',          short: 'START',    icon: '🏁', color: 'corner', desc: 'Pass for +$150 cash' },
        { index: 1,  type: 'property', name: 'Ember Alley',    short: 'Ember',    icon: '🔥', color: 'red',    price: 200, fine: 120 },
        { index: 2,  type: 'property', name: 'Crimson Plaza',  short: 'Crimson',  icon: '🏮', color: 'red',    price: 250, fine: 150 },
        { index: 3,  type: 'property', name: 'Velvet Lounge',  short: 'Velvet',   icon: '🍷', color: 'red',    price: 300, fine: 180 },
        { index: 4,  type: 'property', name: 'Inferno Tower',  short: 'Inferno',  icon: '🌋', color: 'red',    price: 350, fine: 220 },

        { index: 5,  type: 'action',   name: 'CHAOS DRAW',     short: 'DRAW',     icon: '🃏', color: 'corner', desc: 'Draw a free UNO Chaos Card' },
        { index: 6,  type: 'property', name: 'Frost Dock',     short: 'Frost',    icon: '❄️', color: 'blue',   price: 220, fine: 130 },
        { index: 7,  type: 'property', name: 'Azure Pier',     short: 'Azure',    icon: '⚓', color: 'blue',   price: 260, fine: 160 },
        { index: 8,  type: 'property', name: 'Cobalt Club',    short: 'Cobalt',   icon: '💎', color: 'blue',   price: 320, fine: 200 },
        { index: 9,  type: 'property', name: 'Glacier Vault',  short: 'Glacier',  icon: '🧊', color: 'blue',   price: 380, fine: 240 },

        { index: 10, type: 'shark',    name: 'DEBT SHARK',     short: 'SHARK',    icon: '🦈', color: 'corner', fine: 150, desc: 'Pay $150 or take +$150 Debt' },
        { index: 11, type: 'property', name: 'Mint Market',    short: 'Mint',     icon: '🍀', color: 'green',  price: 240, fine: 140 },
        { index: 12, type: 'property', name: 'Jade Arcade',    short: 'Jade',     icon: '🕹️', color: 'green',  price: 280, fine: 170 },
        { index: 13, type: 'property', name: 'Clover Row',     short: 'Clover',   icon: '🌿', color: 'green',  price: 340, fine: 210 },
        { index: 14, type: 'property', name: 'Emerald Dome',   short: 'Emerald',  icon: '🏛️', color: 'green',  price: 400, fine: 260 },

        { index: 15, type: 'bonus',    name: 'BONUS CARD',     short: 'BONUS',    icon: '🎁', color: 'corner', desc: '+$100 cash & draw a Chaos Card' },
        { index: 16, type: 'property', name: 'Sunstrip',       short: 'Sunstrip', icon: '☀️', color: 'yellow', price: 260, fine: 160 },
        { index: 17, type: 'property', name: 'Amber Diner',    short: 'Amber',    icon: '🍔', color: 'yellow', price: 320, fine: 200 },
        { index: 18, type: 'property', name: 'Solar Casino',   short: 'Casino',   icon: '🎰', color: 'yellow', price: 380, fine: 250 },
        { index: 19, type: 'property', name: 'Gold Penthouse', short: 'Gold PH',  icon: '👑', color: 'yellow', price: 450, fine: 300 }
    ];

    const DISTRICT_COLORS = {
        red:    { label: 'Ruby',    hex: '#f43f5e' },
        blue:   { label: 'Sapphire',hex: '#38bdf8' },
        green:  { label: 'Emerald', hex: '#22c55e' },
        yellow: { label: 'Gold',    hex: '#fbbf24' },
        corner: { label: 'Special', hex: '#a855f7' }
    };

    // Slot machine outcome table (weights total 100)
    // Exact 5 outcomes requested: Free Property, Money, Nothing, Sent Back to Start, Fine/Debt
    const SLOT_OUTCOMES = [
        { id: 'money_small',   type: 'money',         weight: 20, amount: 150, reels: ['💵', '💵', '🪙'], label: 'Cash Payout +$150' },
        { id: 'money_big',     type: 'money',         weight: 10, amount: 300, reels: ['💰', '💰', '💰'], label: 'JACKPOT +$300!' },
        { id: 'free_property', type: 'free_property', weight: 18, amount: 0,   reels: ['🏠', '🏠', '🏠'], label: 'FREE PROPERTY!' },
        { id: 'nothing',       type: 'nothing',       weight: 18, amount: 0,   reels: ['💨', '🍋', '🍒'], label: 'Nothing… Bust!' },
        { id: 'back_to_start', type: 'back_to_start', weight: 12, amount: 0,   reels: ['⏪', '⏪', '🏁'], label: 'Sent Back to START!' },
        { id: 'fine_small',    type: 'fine',          weight: 14, amount: 150, reels: ['🚨', '🚨', '💸'], label: 'FINE! $150 Due' },
        { id: 'fine_heavy',    type: 'fine',          weight: 8,  amount: 300, reels: ['💀', '🚨', '💸'], label: 'HEAVY FINE! $300 Due' }
    ];

    // UNO-inspired Chaos Card definitions
    const CARD_CATALOG = [
        { type: 'skip',      name: 'SKIP',         color: 'red',    icon: '🚫', needsTarget: false, desc: 'Skip the next player\'s turn!' },
        { type: 'reverse',   name: 'REVERSE',      color: 'blue',   icon: '🔄', needsTarget: false, desc: 'Reverse turn order (or skip in 1v1)!' },
        { type: 'fine_250',  name: '+$250 FINE',   color: 'red',    icon: '💣', needsTarget: true,  desc: 'Slap a rival with a $250 Fine (cash or debt)!' },
        { type: 'debt_wipe', name: 'DEBT WIPE',    color: 'green',  icon: '🛡️', needsTarget: false, desc: 'Erase $250 of your own Debt (or +$100 if $0 debt)!' },
        { type: 'swap',      name: 'SWAP SPOTS',   color: 'yellow', icon: '🔀', needsTarget: true,  desc: 'Swap tiles with any rival! If they land on your tile, they trespass!' },
        { type: 'wild_tax',  name: 'WILD TAX',     color: 'wild',   icon: '🃏', needsTarget: false, desc: 'Every rival pays you $150 (unpaid turns into their Debt)!' },
        { type: 'free_deed', name: 'FREE DEED',    color: 'wild',   icon: '🎟️', needsTarget: false, desc: 'Claim the unowned property you stand on for FREE (or +$150)!' }
    ];

    let cardUidSeq = 1;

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

    function pickWeightedSlot(rng) {
        const rand = typeof rng === 'function' ? rng : randomInt;
        const totalWeight = SLOT_OUTCOMES.reduce((acc, o) => acc + o.weight, 0);
        let roll = rand(totalWeight);
        for (const outcome of SLOT_OUTCOMES) {
            if (roll < outcome.weight) return outcome;
            roll -= outcome.weight;
        }
        return SLOT_OUTCOMES[0];
    }

    function drawCard(rng) {
        const rand = typeof rng === 'function' ? rng : randomInt;
        const def = CARD_CATALOG[rand(CARD_CATALOG.length)];
        return {
            uid: `c_${cardUidSeq++}_${rand(10000)}`,
            ...def
        };
    }

    function createGame(players, opts, rng) {
        if (!Array.isArray(players) || players.length < 2 || players.length > 4) {
            throw new Error('Debt Spin requires between 2 and 4 players.');
        }
        const rand = typeof rng === 'function' ? rng : randomInt;
        const settings = {
            debtLimit: (opts && Number(opts.debtLimit)) || DEBT_LIMIT,
            turnTimeSec: (opts && [0, 20, 35, 60].includes(Number(opts.turnTimeSec))) ? Number(opts.turnTimeSec) : 0
        };

        const roster = players.map((p, index) => {
            const hand = [];
            for (let i = 0; i < STARTING_HAND_SIZE; i++) hand.push(drawCard(rand));
            return {
                index,
                id: String(p.id || `p${index}`),
                name: String(p.name || `Player ${index + 1}`).trim().slice(0, 16) || `Player ${index + 1}`,
                color: p.color || PLAYER_COLORS[index % PLAYER_COLORS.length],
                isBot: !!p.isBot,
                connected: p.connected !== false,
                pos: 0,
                cash: 0,   // Starts with NO money!
                debt: 0,   // Once >= debtLimit (1000), eliminated!
                eliminated: false,
                hand
            };
        });

        const properties = {};
        for (const tile of BOARD_TILES) {
            if (tile.type === 'property') {
                properties[tile.index] = {
                    ownerIndex: null,
                    bonusFine: 0
                };
            }
        }

        const game = {
            settings,
            players: roster,
            properties,
            direction: 1, // 1 = clockwise, -1 = counter-clockwise (UNO Reverse!)
            currentTurn: 0,
            skipNext: false,
            phase: 'roll', // 'roll' | 'spin' | 'resolve_debt' | 'action' | 'finished'
            cardPlayedThisTurn: false,
            lastDice: null,
            lastSlot: null,
            pendingDebt: null, // { amount, reason, toPlayerIndex } when player can choose Pay Cash vs Accumulate Debt
            winnerIndex: null,
            turnNumber: 1,
            turnStartedAt: Date.now(),
            log: [
                { id: 1, text: `Game started! Everyone starts with $0. First to hit $${settings.debtLimit} Debt loses!`, kind: 'info' }
            ],
            nextLogId: 2,
            _rng: rng || null
        };

        return game;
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

    /**
     * Calculate trespassing fine for an owned property tile.
     * Owning extra properties in the same color district boosts fine by +$50 each!
     */
    function getTrespassFine(game, tileIndex) {
        const tile = getTile(tileIndex);
        if (!tile || tile.type !== 'property') return 0;
        const prop = game.properties[tileIndex];
        if (!prop || prop.ownerIndex === null) return tile.fine;
        const ownerIdx = prop.ownerIndex;
        let sameColorCount = 0;
        for (const t of BOARD_TILES) {
            if (t.type === 'property' && t.color === tile.color) {
                if (game.properties[t.index].ownerIndex === ownerIdx) sameColorCount++;
            }
        }
        const setBonus = Math.max(0, sameColorCount - 1) * 50;
        return tile.fine + setBonus + (prop.bonusFine || 0);
    }

    function eliminatePlayer(game, playerIndex, reason) {
        const p = game.players[playerIndex];
        if (!p || p.eliminated) return;
        p.eliminated = true;
        // Release all owned properties back to unowned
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
            game.pendingDebt = null;
            game.winnerIndex = survivors.length === 1 ? survivors[0].index : null;
            if (survivors.length === 1) {
                pushLog(game, `🏆 ${survivors[0].name} is the last survivor and WINS Debt Spin!`, 'win');
            }
        }
    }

    /**
     * Charge a player immediately (cash first, any unpaid remainder accumulates as Debt).
     * Used for mandatory trespass fines & opponent UNO card attacks.
     */
    function applyMandatoryCharge(game, payerIndex, amount, toPlayerIndex, reason) {
        const payer = game.players[payerIndex];
        if (!payer || payer.eliminated) return { paidCash: 0, addedDebt: 0, eliminated: false };

        const paidCash = Math.min(payer.cash, amount);
        const addedDebt = amount - paidCash;
        payer.cash -= paidCash;
        payer.debt += addedDebt;

        if (toPlayerIndex !== null && toPlayerIndex !== undefined && game.players[toPlayerIndex] && !game.players[toPlayerIndex].eliminated) {
            game.players[toPlayerIndex].cash += amount;
        }

        if (addedDebt > 0 && paidCash > 0) {
            pushLog(game, `💸 ${payer.name} paid $${paidCash} cash + $${addedDebt} Debt for ${reason} (Debt: $${payer.debt})`, 'warn');
        } else if (addedDebt > 0) {
            pushLog(game, `📈 ${payer.name} couldn't pay $${amount} for ${reason} — +$${addedDebt} Debt! (Debt: $${payer.debt})`, 'warn');
        } else {
            pushLog(game, `💵 ${payer.name} paid $${paidCash} cash for ${reason}.`, 'info');
        }

        let eliminated = false;
        if (payer.debt >= game.settings.debtLimit) {
            eliminatePlayer(game, payerIndex, reason);
            eliminated = true;
        }
        return { paidCash, addedDebt, eliminated };
    }

    function nextAliveTurn(game, steps) {
        const count = game.players.length;
        let idx = game.currentTurn;
        let remaining = steps || 1;
        for (let safety = 0; safety < count * 3; safety++) {
            idx = (idx + game.direction + count) % count;
            if (!game.players[idx].eliminated) {
                remaining--;
                if (remaining <= 0) return idx;
            }
        }
        return idx;
    }

    function advanceTurn(game) {
        if (game.phase === 'finished') return;
        const steps = game.skipNext ? 2 : 1;
        if (game.skipNext) {
            const skippedIdx = nextAliveTurn(game, 1);
            pushLog(game, `🚫 ${game.players[skippedIdx].name}'s turn was SKIPPED!`, 'card');
            game.skipNext = false;
        }
        game.currentTurn = nextAliveTurn(game, steps);
        game.phase = 'roll';
        game.cardPlayedThisTurn = false;
        game.pendingDebt = null;
        game.lastDice = null;
        game.turnNumber += 1;
        game.turnStartedAt = Date.now();

        // Give active player a free UNO Chaos Card every 2nd round if hand has room
        const active = game.players[game.currentTurn];
        if (active && !active.eliminated && active.hand.length < MAX_HAND && game.turnNumber % game.players.length === 0) {
            active.hand.push(drawCard(game._rng));
        }
    }

    function handleLandingEffects(game, playerIndex, passedStart) {
        const p = game.players[playerIndex];
        const tile = getTile(p.pos);

        if (passedStart) {
            p.cash += PASS_START_BONUS;
            pushLog(game, `🏁 ${p.name} passed START and collected +$${PASS_START_BONUS}!`, 'good');
        }

        if (tile.type === 'property') {
            const prop = game.properties[tile.index];
            if (prop.ownerIndex !== null && prop.ownerIndex !== playerIndex) {
                const owner = game.players[prop.ownerIndex];
                const fee = getTrespassFine(game, tile.index);
                pushLog(game, `🚧 TRESPASSING! ${p.name} landed on ${owner.name}'s ${tile.name} ($${fee} fee)!`, 'warn');
                const charge = applyMandatoryCharge(game, playerIndex, fee, prop.ownerIndex, `trespassing on ${tile.name}`);
                return { landed: 'trespass', fee, ownerIndex: prop.ownerIndex, eliminated: charge.eliminated };
            }
            return { landed: prop.ownerIndex === playerIndex ? 'own_property' : 'unowned_property' };
        }

        if (tile.type === 'action') {
            if (p.hand.length < MAX_HAND) {
                const card = drawCard(game._rng);
                p.hand.push(card);
                pushLog(game, `🃏 ${p.name} landed on CHAOS DRAW and drew a Chaos Card!`, 'card');
            } else {
                p.cash += 100;
                pushLog(game, `🃏 ${p.name}'s hand is full — collected +$100 instead!`, 'good');
            }
            return { landed: 'action' };
        }

        if (tile.type === 'bonus') {
            p.cash += 100;
            if (p.hand.length < MAX_HAND) p.hand.push(drawCard(game._rng));
            pushLog(game, `🎁 ${p.name} landed on BONUS! +$100 cash & drew a Chaos Card!`, 'good');
            return { landed: 'bonus' };
        }

        if (tile.type === 'shark') {
            const charge = applyMandatoryCharge(game, playerIndex, tile.fine, null, 'Debt Shark corner');
            return { landed: 'shark', fee: tile.fine, eliminated: charge.eliminated };
        }

        return { landed: 'start' };
    }

    /**
     * Step 1: Roll 1d6 and move around the board.
     */
    function rollDice(game, playerIndex, forcedRoll) {
        if (!game || game.phase !== 'roll') return { ok: false, error: 'Cannot roll right now.' };
        if (playerIndex !== game.currentTurn) return { ok: false, error: 'Not your turn.' };
        const p = game.players[playerIndex];
        if (!p || p.eliminated) return { ok: false, error: 'Player eliminated.' };

        const rand = game._rng || randomInt;
        const steps = Number.isInteger(forcedRoll) ? forcedRoll : (rand(6) + 1);
        const oldPos = p.pos;
        const newPos = (oldPos + steps) % BOARD_TILES.length;
        const passedStart = (oldPos + steps) >= BOARD_TILES.length;

        p.pos = newPos;
        game.lastDice = steps;

        const tile = getTile(newPos);
        pushLog(game, `🎲 ${p.name} rolled a ${steps} and landed on ${tile.name}.`, 'info');

        const landing = handleLandingEffects(game, playerIndex, passedStart);

        if (game.phase === 'finished') {
            return { ok: true, dice: steps, pos: newPos, landing };
        }

        if (landing.eliminated) {
            advanceTurn(game);
            return { ok: true, dice: steps, pos: newPos, landing };
        }

        game.phase = 'spin';
        return { ok: true, dice: steps, pos: newPos, landing };
    }

    /**
     * Step 2: Spin the Slot Machine!
     */
    function spinSlot(game, playerIndex, forcedOutcomeId) {
        if (!game || game.phase !== 'spin') return { ok: false, error: 'Not in slot-spin phase.' };
        if (playerIndex !== game.currentTurn) return { ok: false, error: 'Not your turn.' };
        const p = game.players[playerIndex];
        if (!p || p.eliminated) return { ok: false, error: 'Player eliminated.' };

        const outcome = forcedOutcomeId
            ? (SLOT_OUTCOMES.find((o) => o.id === forcedOutcomeId) || SLOT_OUTCOMES[0])
            : pickWeightedSlot(game._rng);

        let detail = outcome.label;

        if (outcome.type === 'money') {
            p.cash += outcome.amount;
            detail = `${p.name} spun ${outcome.label}!`;
            pushLog(game, `🎰 ${detail}`, 'good');
            game.phase = 'action';
        } else if (outcome.type === 'nothing') {
            detail = `${p.name} spun NOTHING — total bust!`;
            pushLog(game, `🎰 ${detail}`, 'info');
            game.phase = 'action';
        } else if (outcome.type === 'back_to_start') {
            p.pos = 0;
            detail = `${p.name} spun BACK TO START! Zapped to tile 0!`;
            pushLog(game, `🎰 ${detail}`, 'warn');
            game.phase = 'action';
        } else if (outcome.type === 'free_property') {
            const tile = getTile(p.pos);
            if (tile.type === 'property') {
                const prop = game.properties[tile.index];
                if (prop.ownerIndex === null) {
                    prop.ownerIndex = playerIndex;
                    detail = `${p.name} spun FREE PROPERTY and claimed ${tile.name} for $0!`;
                    pushLog(game, `🎰🏠 ${detail}`, 'good');
                } else if (prop.ownerIndex === playerIndex) {
                    prop.bonusFine += 75;
                    detail = `${p.name} spun FREE PROPERTY on their own ${tile.name} — Trespass Fee boosted +$75!`;
                    pushLog(game, `🎰🏠 ${detail}`, 'good');
                } else {
                    p.cash += 150;
                    detail = `${p.name} spun FREE PROPERTY (tile already owned) — got +$150 rebate!`;
                    pushLog(game, `🎰💵 ${detail}`, 'good');
                }
            } else {
                p.cash += 150;
                detail = `${p.name} spun FREE PROPERTY on a corner — got +$150 bonus cash!`;
                pushLog(game, `🎰💵 ${detail}`, 'good');
            }
            game.phase = 'action';
        } else if (outcome.type === 'fine') {
            detail = `${p.name} spun ${outcome.label}!`;
            pushLog(game, `🎰🚨 ${detail}`, 'warn');
            // If player has cash > 0, let them choose: Pay Cash vs Accumulate Debt!
            // If player has $0 cash, debt accumulates immediately!
            if (p.cash > 0) {
                game.pendingDebt = {
                    amount: outcome.amount,
                    reason: outcome.label,
                    toPlayerIndex: null
                };
                game.phase = 'resolve_debt';
            } else {
                p.debt += outcome.amount;
                pushLog(game, `📈 ${p.name} has $0 cash — +$${outcome.amount} Debt accumulated! (Debt: $${p.debt})`, 'warn');
                if (p.debt >= game.settings.debtLimit) {
                    eliminatePlayer(game, playerIndex, outcome.label);
                    if (game.phase !== 'finished') advanceTurn(game);
                } else {
                    game.phase = 'action';
                }
            }
        }

        game.lastSlot = {
            id: outcome.id,
            type: outcome.type,
            amount: outcome.amount,
            reels: outcome.reels,
            label: outcome.label,
            detail,
            spinSeq: (game.lastSlot ? game.lastSlot.spinSeq : 0) + 1
        };

        return { ok: true, slot: game.lastSlot };
    }

    /**
     * Resolve a slot-machine Fine when player has cash:
     * choice = 'pay' (pays as much cash as possible, remainder -> debt)
     *        | 'debt' (keeps cash, puts entire fine onto Debt meter!)
     */
    function resolvePendingDebt(game, playerIndex, choice) {
        if (!game || game.phase !== 'resolve_debt' || !game.pendingDebt) {
            return { ok: false, error: 'No pending fine to resolve.' };
        }
        if (playerIndex !== game.currentTurn) return { ok: false, error: 'Not your turn.' };

        const p = game.players[playerIndex];
        const { amount, reason } = game.pendingDebt;
        game.pendingDebt = null;

        if (choice === 'pay') {
            const charge = applyMandatoryCharge(game, playerIndex, amount, null, reason);
            if (game.phase === 'finished') return { ok: true };
            if (charge.eliminated) {
                advanceTurn(game);
                return { ok: true };
            }
        } else {
            p.debt += amount;
            pushLog(game, `📈 ${p.name} deferred $${amount} onto Debt! (Debt: $${p.debt})`, 'warn');
            if (p.debt >= game.settings.debtLimit) {
                eliminatePlayer(game, playerIndex, reason);
                if (game.phase !== 'finished') advanceTurn(game);
                return { ok: true };
            }
        }

        game.phase = 'action';
        return { ok: true };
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
        if (prop.ownerIndex !== null) return { ok: false, error: 'Property is already owned.' };
        if (p.cash < tile.price) return { ok: false, error: `Need $${tile.price} cash to buy ${tile.name}.` };

        p.cash -= tile.price;
        prop.ownerIndex = playerIndex;
        pushLog(game, `🏠 ${p.name} bought ${tile.name} for $${tile.price}! (Trespass fee: $${getTrespassFine(game, tile.index)})`, 'good');
        return { ok: true, tileIndex: tile.index };
    }

    /**
     * Pay down accumulated Debt using cash (optional amount; defaults to max affordable).
     */
    function payDownDebt(game, playerIndex, requestedAmount) {
        if (!game || (game.phase !== 'action' && game.phase !== 'roll')) {
            return { ok: false, error: 'Cannot pay debt right now.' };
        }
        if (playerIndex !== game.currentTurn) return { ok: false, error: 'Not your turn.' };
        const p = game.players[playerIndex];
        if (p.debt <= 0) return { ok: false, error: 'You have no debt!' };
        if (p.cash <= 0) return { ok: false, error: 'No cash available to pay debt.' };

        const maxPay = Math.min(p.cash, p.debt);
        const amt = requestedAmount ? Math.min(maxPay, Math.max(1, Math.floor(Number(requestedAmount)))) : maxPay;
        p.cash -= amt;
        p.debt -= amt;
        pushLog(game, `✅ ${p.name} paid off $${amt} of Debt! (Remaining Debt: $${p.debt})`, 'good');
        return { ok: true, paid: amt };
    }

    /**
     * Play one of your UNO Chaos Cards during 'roll' or 'action' phase.
     */
    function playCard(game, playerIndex, cardUid, targetPlayerIndex) {
        if (!game || (game.phase !== 'action' && game.phase !== 'roll')) {
            return { ok: false, error: 'Cannot play a card right now.' };
        }
        if (playerIndex !== game.currentTurn) return { ok: false, error: 'Not your turn.' };
        if (game.cardPlayedThisTurn) return { ok: false, error: 'Only 1 Chaos Card per turn.' };

        const p = game.players[playerIndex];
        const cardIdx = p.hand.findIndex((c) => c.uid === cardUid);
        if (cardIdx < 0) return { ok: false, error: 'Card not found in your hand.' };
        const card = p.hand[cardIdx];

        if (card.needsTarget) {
            const target = game.players[targetPlayerIndex];
            if (!target || target.eliminated || target.index === playerIndex) {
                return { ok: false, error: 'Pick a valid active opponent.' };
            }
        }

        // Remove card from hand & mark played
        p.hand.splice(cardIdx, 1);
        game.cardPlayedThisTurn = true;

        if (card.type === 'skip') {
            game.skipNext = true;
            pushLog(game, `🚫 ${p.name} played SKIP! Next player loses their turn!`, 'card');
        } else if (card.type === 'reverse') {
            if (alivePlayers(game).length === 2) {
                game.skipNext = true;
                pushLog(game, `🔄 ${p.name} played REVERSE (1v1 = Skip)!`, 'card');
            } else {
                game.direction *= -1;
                pushLog(game, `🔄 ${p.name} played REVERSE! Turn order flipped!`, 'card');
            }
        } else if (card.type === 'fine_250') {
            const target = game.players[targetPlayerIndex];
            pushLog(game, `💣 ${p.name} hit ${target.name} with +$250 FINE!`, 'card');
            applyMandatoryCharge(game, targetPlayerIndex, 250, null, `${p.name}'s +$250 Fine card`);
        } else if (card.type === 'debt_wipe') {
            if (p.debt > 0) {
                const wiped = Math.min(250, p.debt);
                p.debt -= wiped;
                pushLog(game, `🛡️ ${p.name} played DEBT WIPE and erased $${wiped} of Debt!`, 'good');
            } else {
                p.cash += 100;
                pushLog(game, `🛡️ ${p.name} played DEBT WIPE with $0 debt — gained +$100 cash!`, 'good');
            }
        } else if (card.type === 'swap') {
            const target = game.players[targetPlayerIndex];
            const tmpPos = p.pos;
            p.pos = target.pos;
            target.pos = tmpPos;
            pushLog(game, `🔀 ${p.name} SWAPPED spots with ${target.name}!`, 'card');
            // Check if target was dropped onto one of p's properties -> instant trespass!
            const targetTile = getTile(target.pos);
            if (targetTile.type === 'property' && game.properties[targetTile.index].ownerIndex === playerIndex) {
                const fee = getTrespassFine(game, targetTile.index);
                pushLog(game, `😈 ${target.name} was swapped onto ${p.name}'s ${targetTile.name} — TRESPASSING $${fee}!`, 'warn');
                applyMandatoryCharge(game, targetPlayerIndex, fee, playerIndex, `swap-trespassing on ${targetTile.name}`);
            }
        } else if (card.type === 'wild_tax') {
            pushLog(game, `🃏 ${p.name} played WILD TAX! Every rival owes $150!`, 'card');
            for (const other of game.players) {
                if (other.index !== playerIndex && !other.eliminated) {
                    applyMandatoryCharge(game, other.index, 150, playerIndex, `${p.name}'s Wild Tax`);
                    if (game.phase === 'finished') break;
                }
            }
        } else if (card.type === 'free_deed') {
            const tile = getTile(p.pos);
            if (tile.type === 'property' && game.properties[tile.index].ownerIndex === null) {
                game.properties[tile.index].ownerIndex = playerIndex;
                pushLog(game, `🎟️ ${p.name} used FREE DEED to claim ${tile.name} for FREE!`, 'good');
            } else {
                p.cash += 150;
                pushLog(game, `🎟️ ${p.name} cashed in FREE DEED for +$150!`, 'good');
            }
        }

        return { ok: true, card };
    }

    /**
     * End the active player's turn during 'action' phase.
     */
    function endTurn(game, playerIndex) {
        if (!game || game.phase !== 'action') return { ok: false, error: 'Finish rolling and spinning first.' };
        if (playerIndex !== game.currentTurn) return { ok: false, error: 'Not your turn.' };
        advanceTurn(game);
        return { ok: true, currentTurn: game.currentTurn };
    }

    /**
     * Force-complete an AFK/disconnected turn on timer expiry.
     */
    function autoAdvanceTurn(game) {
        if (!game || game.phase === 'finished') return;
        const idx = game.currentTurn;
        if (game.phase === 'roll') rollDice(game, idx);
        if (game.phase === 'spin') spinSlot(game, idx);
        if (game.phase === 'resolve_debt') resolvePendingDebt(game, idx, 'pay');
        if (game.phase === 'action') endTurn(game, idx);
    }

    /**
     * Simple smart bot decision for the current phase.
     */
    function runBotStep(game) {
        if (!game || game.phase === 'finished') return { ok: false };
        const idx = game.currentTurn;
        const p = game.players[idx];
        if (!p || !p.isBot || p.eliminated) return { ok: false };

        if (game.phase === 'roll') {
            return { action: 'roll', res: rollDice(game, idx) };
        }
        if (game.phase === 'spin') {
            return { action: 'spin', res: spinSlot(game, idx) };
        }
        if (game.phase === 'resolve_debt') {
            // Pay with cash if debt would reach danger zone (>= 600), else pay if affordable
            const choice = (p.debt + game.pendingDebt.amount >= 600 || p.cash >= game.pendingDebt.amount) ? 'pay' : 'debt';
            return { action: 'resolve_debt', res: resolvePendingDebt(game, idx, choice) };
        }
        if (game.phase === 'action') {
            // 1. Pay down debt if in danger (>= 500)
            if (p.debt >= 500 && p.cash > 0) {
                payDownDebt(game, idx);
            }
            // 2. Play a helpful Chaos Card if not played yet
            if (!game.cardPlayedThisTurn && p.hand.length > 0) {
                const rivals = game.players.filter((o) => o.index !== idx && !o.eliminated);
                const topThreat = rivals.slice().sort((a, b) => b.debt - a.debt)[0];
                const tile = getTile(p.pos);

                const freeDeed = p.hand.find((c) => c.type === 'free_deed' && tile.type === 'property' && game.properties[tile.index].ownerIndex === null);
                const debtWipe = p.debt >= 200 ? p.hand.find((c) => c.type === 'debt_wipe') : null;
                const attack = topThreat ? p.hand.find((c) => c.type === 'fine_250' || c.type === 'wild_tax') : null;
                const disruption = p.hand.find((c) => c.type === 'skip' || c.type === 'reverse');

                const pick = freeDeed || debtWipe || attack || disruption;
                if (pick) {
                    playCard(game, idx, pick.uid, pick.needsTarget && topThreat ? topThreat.index : undefined);
                    if (game.phase === 'finished') return { action: 'card', res: { ok: true } };
                }
            }
            // 3. Buy unowned property if affordable and debt is safe
            const tile = getTile(p.pos);
            if (tile.type === 'property' && game.properties[tile.index].ownerIndex === null && p.cash >= tile.price && p.debt <= 600) {
                buyCurrentProperty(game, idx);
            }
            // 4. Pay remaining debt if extra cash left
            if (p.debt > 0 && p.cash >= 100) {
                payDownDebt(game, idx);
            }
            return { action: 'end', res: endTurn(game, idx) };
        }
        return { ok: false };
    }

    /**
     * Build sanitized snapshot for a specific viewer (`viewerId` sees their own hand; others see card count).
     * Pass `viewerId = null` in local Pass & Play to show the active human's hand.
     */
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
            direction: game.direction,
            currentTurn: game.currentTurn,
            skipNext: game.skipNext,
            phase: game.phase,
            cardPlayedThisTurn: game.cardPlayedThisTurn,
            lastDice: game.lastDice,
            lastSlot: game.lastSlot ? { ...game.lastSlot } : null,
            pendingDebt: game.pendingDebt ? { ...game.pendingDebt } : null,
            winnerIndex: game.winnerIndex,
            turnNumber: game.turnNumber,
            turnStartedAt: game.turnStartedAt,
            properties: propsOut,
            log: game.log.slice(0, 14),
            players: game.players.map((p) => {
                const canSeeHand = viewerId === '*'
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
                    handCount: p.hand.length,
                    hand: canSeeHand ? p.hand.map((c) => ({ ...c })) : null
                };
            })
        };
    }

    return {
        DEBT_LIMIT,
        PASS_START_BONUS,
        MAX_HAND,
        PLAYER_COLORS,
        BOARD_TILES,
        DISTRICT_COLORS,
        SLOT_OUTCOMES,
        CARD_CATALOG,
        createGame,
        getTile,
        getTrespassFine,
        rollDice,
        spinSlot,
        resolvePendingDebt,
        buyCurrentProperty,
        payDownDebt,
        playCard,
        endTurn,
        autoAdvanceTurn,
        runBotStep,
        getSnapshotForViewer
    };
}));
