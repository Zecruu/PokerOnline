/**
 * Flip Match — Shared Game Engine (Browser UMD + Node CommonJS)
 *
 * Server-authoritative turn-based card matching engine:
 * - CSPRNG Fisher-Yates shuffles (crypto.randomInt in Node, crypto.getRandomValues in browser)
 * - Supports 2-6 players (online, pass-and-play, or 1v1 vs memory bot)
 * - Hidden card faces are stripped from public snapshots until flipped or matched
 * - Configurable board sizes (4x3, 4x4, 6x4, 6x6), deck themes, bonus turn on match, turn timer
 */
(function (root, factory) {
    if (typeof module === 'object' && module.exports) {
        module.exports = factory();
    } else {
        root.MatchDuelEngine = factory();
    }
}(typeof self !== 'undefined' ? self : this, function () {
    'use strict';

    const BOARD_PRESETS = {
        '4x3': { id: '4x3', label: 'Quick (4×3)', cols: 4, rows: 3, pairs: 6 },
        '4x4': { id: '4x4', label: 'Classic (4×4)', cols: 4, rows: 4, pairs: 8 },
        '6x4': { id: '6x4', label: 'Grand (6×4)', cols: 6, rows: 4, pairs: 12 },
        '6x6': { id: '6x6', label: 'Master (6×6)', cols: 6, rows: 6, pairs: 18 }
    };

    const VALID_THEMES = ['arcade', 'critters', 'treats', 'royal'];
    const PLAYER_COLORS = ['#00d4aa', '#ff6b9d', '#fbbf24', '#60a5fa', '#c084fc', '#fb923c'];
    const MISMATCH_REVEAL_MS = 1050;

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

    function shuffle(arr, rng) {
        const copy = arr.slice();
        const rand = typeof rng === 'function' ? rng : randomInt;
        for (let i = copy.length - 1; i > 0; i--) {
            const j = rand(i + 1);
            const tmp = copy[i];
            copy[i] = copy[j];
            copy[j] = tmp;
        }
        return copy;
    }

    function normalizeSettings(raw) {
        const src = raw && typeof raw === 'object' ? raw : {};
        const boardId = BOARD_PRESETS[src.boardSize] ? src.boardSize : '4x4';
        const theme = VALID_THEMES.includes(src.theme) ? src.theme : 'arcade';
        const extraTurnOnMatch = src.extraTurnOnMatch !== false;
        const turnTimeSec = [0, 15, 25, 45].includes(Number(src.turnTimeSec))
            ? Number(src.turnTimeSec)
            : 0;
        return {
            boardSize: boardId,
            theme,
            extraTurnOnMatch,
            turnTimeSec
        };
    }

    /**
     * Create a new match state.
     * @param {Array<{id:string, name:string, isBot?:boolean, botDifficulty?:string, color?:string, connected?:boolean}>} players
     * @param {Object} rawSettings
     * @param {Function} [rng] optional deterministic rng(maxExclusive) for testing
     */
    function createGame(players, rawSettings, rng) {
        if (!Array.isArray(players) || players.length < 2 || players.length > 6) {
            throw new Error('Flip Match requires between 2 and 6 players.');
        }
        const settings = normalizeSettings(rawSettings);
        const preset = BOARD_PRESETS[settings.boardSize];

        const pairIds = [];
        for (let p = 0; p < preset.pairs; p++) {
            pairIds.push(p, p);
        }
        const shuffledPairs = shuffle(pairIds, rng);

        const cards = shuffledPairs.map((pairId, index) => ({
            index,
            pairId,
            status: 'down', // 'down' | 'up' | 'matched'
            matchedBy: null // player index
        }));

        const roster = players.map((p, idx) => ({
            id: String(p.id || `p${idx}`),
            name: String(p.name || `Player ${idx + 1}`).trim().slice(0, 18) || `Player ${idx + 1}`,
            color: p.color || PLAYER_COLORS[idx % PLAYER_COLORS.length],
            isBot: !!p.isBot,
            botDifficulty: p.botDifficulty || 'normal',
            connected: p.connected !== false,
            pairs: 0,
            turns: 0,
            streak: 0,
            bestStreak: 0
        }));

        return {
            settings,
            cols: preset.cols,
            rows: preset.rows,
            totalPairs: preset.pairs,
            matchedPairs: 0,
            players: roster,
            cards,
            currentTurn: 0,
            phase: 'playing', // 'playing' | 'resolving' | 'finished'
            flippedIndices: [], // up to 2 indices currently face-up this turn
            lastEvent: {
                type: 'start',
                actorIndex: 0,
                text: `${roster[0].name}'s turn — flip two cards!`
            },
            turnNumber: 1,
            turnStartedAt: Date.now(),
            winnerIndices: [],
            botMemory: {} // cardIndex -> pairId remembered by bot (local/solo)
        };
    }

    function recordBotMemory(game, cardIndex, pairId) {
        const bot = game.players.find((p) => p.isBot);
        if (!bot) return;
        const diff = bot.botDifficulty || 'normal';
        const chance = diff === 'hard' ? 0.92 : diff === 'easy' ? 0.35 : 0.65;
        if (Math.random() < chance) {
            game.botMemory[cardIndex] = pairId;
        }
    }

    function nextTurnIndex(game) {
        const count = game.players.length;
        for (let step = 1; step <= count; step++) {
            const idx = (game.currentTurn + step) % count;
            if (game.players[idx].connected || game.players[idx].isBot) {
                return idx;
            }
        }
        return (game.currentTurn + 1) % count;
    }

    function computeWinners(players) {
        let maxPairs = -1;
        for (const p of players) {
            if (p.pairs > maxPairs) maxPairs = p.pairs;
        }
        const winners = [];
        players.forEach((p, idx) => {
            if (p.pairs === maxPairs) winners.push(idx);
        });
        return winners;
    }

    /**
     * Flip a card for the specified playerIndex.
     * Returns { ok, error?, outcome?: 'first' | 'match' | 'mismatch' | 'win', indices?, pairId? }
     */
    function flipCard(game, playerIndex, cardIndex) {
        if (!game) return { ok: false, error: 'No active game.' };
        if (game.phase === 'finished') return { ok: false, error: 'Game is already finished.' };
        if (game.phase === 'resolving') return { ok: false, error: 'Wait for cards to flip back.' };
        if (playerIndex !== game.currentTurn) return { ok: false, error: 'Not your turn.' };

        const idx = Number(cardIndex);
        if (!Number.isInteger(idx) || idx < 0 || idx >= game.cards.length) {
            return { ok: false, error: 'Invalid card.' };
        }
        const card = game.cards[idx];
        if (card.status !== 'down') {
            return { ok: false, error: 'Card is already revealed.' };
        }
        if (game.flippedIndices.length >= 2) {
            return { ok: false, error: 'Two cards are already flipped.' };
        }

        card.status = 'up';
        game.flippedIndices.push(idx);
        recordBotMemory(game, idx, card.pairId);

        const actor = game.players[playerIndex];

        if (game.flippedIndices.length === 1) {
            game.lastEvent = {
                type: 'flip',
                actorIndex: playerIndex,
                indices: [idx],
                text: `${actor.name} flipped a card…`
            };
            return { ok: true, outcome: 'first', indices: [idx], pairId: card.pairId };
        }

        // Second card flipped!
        const [firstIdx, secondIdx] = game.flippedIndices;
        const firstCard = game.cards[firstIdx];
        const secondCard = game.cards[secondIdx];
        actor.turns += 1;

        if (firstCard.pairId === secondCard.pairId) {
            firstCard.status = 'matched';
            firstCard.matchedBy = playerIndex;
            secondCard.status = 'matched';
            secondCard.matchedBy = playerIndex;
            game.flippedIndices = [];
            game.matchedPairs += 1;

            delete game.botMemory[firstIdx];
            delete game.botMemory[secondIdx];

            actor.pairs += 1;
            actor.streak += 1;
            if (actor.streak > actor.bestStreak) actor.bestStreak = actor.streak;

            // Check win condition
            if (game.matchedPairs >= game.totalPairs) {
                game.phase = 'finished';
                game.winnerIndices = computeWinners(game.players);
                const winText = game.winnerIndices.length === 1
                    ? `${game.players[game.winnerIndices[0]].name} wins with ${game.players[game.winnerIndices[0]].pairs} pairs!`
                    : `It's a tie between ${game.winnerIndices.map((i) => game.players[i].name).join(' & ')}!`;
                game.lastEvent = {
                    type: 'win',
                    actorIndex: playerIndex,
                    indices: [firstIdx, secondIdx],
                    pairId: firstCard.pairId,
                    streak: actor.streak,
                    text: winText
                };
                return {
                    ok: true,
                    outcome: 'win',
                    indices: [firstIdx, secondIdx],
                    pairId: firstCard.pairId,
                    streak: actor.streak
                };
            }

            let nextIdx = playerIndex;
            let text;
            if (game.settings.extraTurnOnMatch) {
                text = actor.streak >= 2
                    ? `${actor.name} matched! ${actor.streak}× Streak — goes again!`
                    : `${actor.name} found a match — goes again!`;
            } else {
                nextIdx = nextTurnIndex(game);
                game.currentTurn = nextIdx;
                text = `${actor.name} found a match! ${game.players[nextIdx].name}'s turn.`;
            }
            game.turnNumber += 1;
            game.turnStartedAt = Date.now();
            game.lastEvent = {
                type: 'match',
                actorIndex: playerIndex,
                indices: [firstIdx, secondIdx],
                pairId: firstCard.pairId,
                streak: actor.streak,
                text
            };
            return {
                ok: true,
                outcome: 'match',
                indices: [firstIdx, secondIdx],
                pairId: firstCard.pairId,
                streak: actor.streak
            };
        }

        // Mismatch: enter resolving phase so all players see both cards briefly
        game.phase = 'resolving';
        actor.streak = 0;
        game.lastEvent = {
            type: 'mismatch',
            actorIndex: playerIndex,
            indices: [firstIdx, secondIdx],
            text: `No match for ${actor.name}…`
        };
        return {
            ok: true,
            outcome: 'mismatch',
            indices: [firstIdx, secondIdx]
        };
    }

    /**
     * Resolve a mismatch: flip the two revealed cards back face-down and advance turn.
     */
    function resolveMismatch(game) {
        if (!game || game.phase !== 'resolving') return { ok: false };
        for (const idx of game.flippedIndices) {
            if (game.cards[idx] && game.cards[idx].status === 'up') {
                game.cards[idx].status = 'down';
            }
        }
        game.flippedIndices = [];
        game.phase = 'playing';
        game.currentTurn = nextTurnIndex(game);
        game.turnNumber += 1;
        game.turnStartedAt = Date.now();
        const nextPlayer = game.players[game.currentTurn];
        game.lastEvent = {
            type: 'turn',
            actorIndex: game.currentTurn,
            text: `${nextPlayer.name}'s turn!`
        };
        return { ok: true, nextTurn: game.currentTurn };
    }

    /**
     * Force-skip the current player's turn (e.g. turn timer expired).
     * Flips any single face-up card back down and advances to next player.
     */
    function skipCurrentTurn(game, reason) {
        if (!game || game.phase === 'finished') return { ok: false };
        const skipped = game.players[game.currentTurn];
        for (const idx of game.flippedIndices) {
            if (game.cards[idx] && game.cards[idx].status === 'up') {
                game.cards[idx].status = 'down';
            }
        }
        game.flippedIndices = [];
        if (skipped) skipped.streak = 0;
        game.phase = 'playing';
        game.currentTurn = nextTurnIndex(game);
        game.turnNumber += 1;
        game.turnStartedAt = Date.now();
        const nextPlayer = game.players[game.currentTurn];
        game.lastEvent = {
            type: 'timeout',
            actorIndex: game.currentTurn,
            text: reason
                ? `${reason} — ${nextPlayer.name}'s turn!`
                : `${skipped.name} ran out of time — ${nextPlayer.name}'s turn!`
        };
        return { ok: true, nextTurn: game.currentTurn };
    }

    /**
     * Choose the next card index for a Bot player using its imperfect memory.
     */
    function chooseBotMove(game) {
        if (!game || game.phase !== 'playing') return -1;
        const downIndices = [];
        for (const c of game.cards) {
            if (c.status === 'down') downIndices.push(c.index);
        }
        if (downIndices.length === 0) return -1;

        const mem = game.botMemory || {};

        // If 1 card is already flipped, see if bot remembers its partner
        if (game.flippedIndices.length === 1) {
            const firstIdx = game.flippedIndices[0];
            const targetPair = game.cards[firstIdx].pairId;
            for (const idx of downIndices) {
                if (mem[idx] === targetPair) return idx;
            }
            // Otherwise prefer an unknown card so bot learns more
            const unknown = downIndices.filter((idx) => mem[idx] === undefined);
            const pool = unknown.length > 0 ? unknown : downIndices;
            return pool[randomInt(pool.length)];
        }

        // First card of bot's turn: see if bot remembers any complete unmatched pair
        const seenByPair = {};
        for (const idx of downIndices) {
            const pid = mem[idx];
            if (pid !== undefined) {
                if (seenByPair[pid] !== undefined) {
                    return seenByPair[pid]; // pick first of the known pair
                }
                seenByPair[pid] = idx;
            }
        }

        // Otherwise prefer an unknown card to explore
        const unknown = downIndices.filter((idx) => mem[idx] === undefined);
        const pool = unknown.length > 0 ? unknown : downIndices;
        return pool[randomInt(pool.length)];
    }

    /**
     * Build a safe public snapshot: face-down cards NEVER include pairId!
     */
    function getPublicSnapshot(game) {
        if (!game) return null;
        return {
            settings: { ...game.settings },
            cols: game.cols,
            rows: game.rows,
            totalPairs: game.totalPairs,
            matchedPairs: game.matchedPairs,
            currentTurn: game.currentTurn,
            phase: game.phase,
            flippedIndices: game.flippedIndices.slice(),
            turnNumber: game.turnNumber,
            turnStartedAt: game.turnStartedAt,
            winnerIndices: game.winnerIndices.slice(),
            lastEvent: game.lastEvent ? { ...game.lastEvent } : null,
            players: game.players.map((p, index) => ({
                index,
                id: p.id,
                name: p.name,
                color: p.color,
                isBot: p.isBot,
                connected: p.connected,
                pairs: p.pairs,
                turns: p.turns,
                streak: p.streak,
                bestStreak: p.bestStreak
            })),
            cards: game.cards.map((c) => ({
                index: c.index,
                status: c.status,
                matchedBy: c.matchedBy,
                pairId: c.status === 'down' ? null : c.pairId
            }))
        };
    }

    return {
        BOARD_PRESETS,
        VALID_THEMES,
        PLAYER_COLORS,
        MISMATCH_REVEAL_MS,
        normalizeSettings,
        createGame,
        flipCard,
        resolveMismatch,
        skipCurrentTurn,
        chooseBotMove,
        getPublicSnapshot
    };
}));
