/**
 * Flip Match — Card Deck Themes & Web Audio Sound Synth
 *
 * 4 curated card decks (18 unique pairs each, supporting up to 6x6 Master boards):
 * - Arcade Icons
 * - Critters & Pets
 * - Food & Treats
 * - Royal Playing Deck
 */
(function (root) {
    'use strict';

    const CARD_THEMES = {
        arcade: {
            id: 'arcade',
            name: 'Arcade Neon',
            tagline: 'Vibrant neon emblems on sleek obsidian cards',
            accent: '#00d4aa',
            backGrad: 'linear-gradient(145deg, #1b2442 0%, #0e1428 100%)',
            backBorder: 'rgba(0, 212, 170, 0.36)',
            backMark: '✦',
            cards: [
                { id: 0,  symbol: '👑', label: 'Crown',     tint: '#fbbf24', bg: 'rgba(251,191,36,0.16)' },
                { id: 1,  symbol: '💎', label: 'Diamond',   tint: '#38bdf8', bg: 'rgba(56,189,248,0.16)' },
                { id: 2,  symbol: '🚀', label: 'Rocket',    tint: '#fb7185', bg: 'rgba(251,113,133,0.16)' },
                { id: 3,  symbol: '⚡', label: 'Bolt',      tint: '#facc15', bg: 'rgba(250,204,21,0.16)' },
                { id: 4,  symbol: '🐉', label: 'Dragon',    tint: '#34d399', bg: 'rgba(52,211,153,0.16)' },
                { id: 5,  symbol: '🔮', label: 'Orb',       tint: '#c084fc', bg: 'rgba(192,132,252,0.16)' },
                { id: 6,  symbol: '🔥', label: 'Flame',     tint: '#fb923c', bg: 'rgba(251,146,60,0.16)' },
                { id: 7,  symbol: '🛡️', label: 'Shield',    tint: '#60a5fa', bg: 'rgba(96,165,250,0.16)' },
                { id: 8,  symbol: '🌙', label: 'Moon',      tint: '#a78bfa', bg: 'rgba(167,139,250,0.16)' },
                { id: 9,  symbol: '🍀', label: 'Clover',    tint: '#4ade80', bg: 'rgba(74,222,128,0.16)' },
                { id: 10, symbol: '🏆', label: 'Trophy',    tint: '#f59e0b', bg: 'rgba(245,158,11,0.16)' },
                { id: 11, symbol: '🎯', label: 'Target',    tint: '#f43f5e', bg: 'rgba(244,63,94,0.16)' },
                { id: 12, symbol: '⚓', label: 'Anchor',    tint: '#2dd4bf', bg: 'rgba(45,212,191,0.16)' },
                { id: 13, symbol: '🎲', label: 'Dice',      tint: '#e2e8f0', bg: 'rgba(226,232,240,0.16)' },
                { id: 14, symbol: '🧲', label: 'Magnet',    tint: '#ef4444', bg: 'rgba(239,68,68,0.16)' },
                { id: 15, symbol: '⏳', label: 'Hourglass', tint: '#fcd34d', bg: 'rgba(252,211,77,0.16)' },
                { id: 16, symbol: '🌟', label: 'Nova',      tint: '#fde047', bg: 'rgba(253,224,71,0.16)' },
                { id: 17, symbol: '🕹️', label: 'Joystick',  tint: '#818cf8', bg: 'rgba(129,140,248,0.16)' }
            ]
        },
        critters: {
            id: 'critters',
            name: 'Wild Critters',
            tagline: 'Charming forest, sea, and mythical companions',
            accent: '#4ade80',
            backGrad: 'linear-gradient(145deg, #133128 0%, #0b1c17 100%)',
            backBorder: 'rgba(74, 222, 128, 0.36)',
            backMark: '🌿',
            cards: [
                { id: 0,  symbol: '🦊', label: 'Fox',       tint: '#fb923c', bg: 'rgba(251,146,60,0.16)' },
                { id: 1,  symbol: '🦉', label: 'Owl',       tint: '#d97706', bg: 'rgba(217,119,6,0.16)' },
                { id: 2,  symbol: '🐳', label: 'Whale',     tint: '#38bdf8', bg: 'rgba(56,189,248,0.16)' },
                { id: 3,  symbol: '🐸', label: 'Frog',      tint: '#4ade80', bg: 'rgba(74,222,128,0.16)' },
                { id: 4,  symbol: '🐝', label: 'Bee',       tint: '#facc15', bg: 'rgba(250,204,21,0.16)' },
                { id: 5,  symbol: '🦋', label: 'Butterfly', tint: '#60a5fa', bg: 'rgba(96,165,250,0.16)' },
                { id: 6,  symbol: '🐙', label: 'Octopus',   tint: '#f472b6', bg: 'rgba(244,114,182,0.16)' },
                { id: 7,  symbol: '🐼', label: 'Panda',     tint: '#e2e8f0', bg: 'rgba(226,232,240,0.16)' },
                { id: 8,  symbol: '🐢', label: 'Turtle',    tint: '#34d399', bg: 'rgba(52,211,153,0.16)' },
                { id: 9,  symbol: '🦄', label: 'Unicorn',   tint: '#c084fc', bg: 'rgba(192,132,252,0.16)' },
                { id: 10, symbol: '🦀', label: 'Crab',      tint: '#f87171', bg: 'rgba(248,113,113,0.16)' },
                { id: 11, symbol: '🐧', label: 'Penguin',   tint: '#93c5fd', bg: 'rgba(147,197,253,0.16)' },
                { id: 12, symbol: '🦁', label: 'Lion',      tint: '#fbbf24', bg: 'rgba(251,191,36,0.16)' },
                { id: 13, symbol: '🦩', label: 'Flamingo',  tint: '#fb7185', bg: 'rgba(251,113,133,0.16)' },
                { id: 14, symbol: '🦔', label: 'Hedgehog',  tint: '#c29b7a', bg: 'rgba(194,155,122,0.16)' },
                { id: 15, symbol: '🐨', label: 'Koala',     tint: '#94a3b8', bg: 'rgba(148,163,184,0.16)' },
                { id: 16, symbol: '🦜', label: 'Parrot',    tint: '#2dd4bf', bg: 'rgba(45,212,191,0.16)' },
                { id: 17, symbol: '🐱', label: 'Cat',       tint: '#fcd34d', bg: 'rgba(252,211,77,0.16)' }
            ]
        },
        treats: {
            id: 'treats',
            name: 'Snack Bar',
            tagline: 'Delicious midnight snacks & bakery favorites',
            accent: '#fb923c',
            backGrad: 'linear-gradient(145deg, #351b2c 0%, #1d0f1a 100%)',
            backBorder: 'rgba(251, 146, 60, 0.38)',
            backMark: '★',
            cards: [
                { id: 0,  symbol: '🍕', label: 'Pizza',      tint: '#fb923c', bg: 'rgba(251,146,60,0.16)' },
                { id: 1,  symbol: '🍩', label: 'Donut',      tint: '#f472b6', bg: 'rgba(244,114,182,0.16)' },
                { id: 2,  symbol: '🍜', label: 'Ramen',      tint: '#fbbf24', bg: 'rgba(251,191,36,0.16)' },
                { id: 3,  symbol: '🌮', label: 'Taco',       tint: '#facc15', bg: 'rgba(250,204,21,0.16)' },
                { id: 4,  symbol: '🧁', label: 'Cupcake',    tint: '#e879f9', bg: 'rgba(232,121,249,0.16)' },
                { id: 5,  symbol: '🍣', label: 'Sushi',      tint: '#fb7185', bg: 'rgba(251,113,133,0.16)' },
                { id: 6,  symbol: '🥑', label: 'Avocado',    tint: '#4ade80', bg: 'rgba(74,222,128,0.16)' },
                { id: 7,  symbol: '🥨', label: 'Pretzel',    tint: '#d97706', bg: 'rgba(217,119,6,0.16)' },
                { id: 8,  symbol: '🍉', label: 'Melon',      tint: '#f43f5e', bg: 'rgba(244,63,94,0.16)' },
                { id: 9,  symbol: '🥐', label: 'Croissant',  tint: '#f59e0b', bg: 'rgba(245,158,11,0.16)' },
                { id: 10, symbol: '🍔', label: 'Burger',     tint: '#fb923c', bg: 'rgba(251,146,60,0.16)' },
                { id: 11, symbol: '🍦', label: 'Gelato',     tint: '#38bdf8', bg: 'rgba(56,189,248,0.16)' },
                { id: 12, symbol: '🍓', label: 'Berry',      tint: '#ef4444', bg: 'rgba(239,68,68,0.16)' },
                { id: 13, symbol: '☕', label: 'Espresso',   tint: '#c29b7a', bg: 'rgba(194,155,122,0.16)' },
                { id: 14, symbol: '🍰', label: 'Cake',       tint: '#fda4af', bg: 'rgba(253,164,175,0.16)' },
                { id: 15, symbol: '🍒', label: 'Cherry',     tint: '#e11d48', bg: 'rgba(225,29,72,0.16)' },
                { id: 16, symbol: '🧀', label: 'Cheese',     tint: '#fde047', bg: 'rgba(253,224,71,0.16)' },
                { id: 17, symbol: '🧋', label: 'Boba',       tint: '#a78bfa', bg: 'rgba(167,139,250,0.16)' }
            ]
        },
        royal: {
            id: 'royal',
            name: 'Royal Deck',
            tagline: 'Classic parlor playing cards with luxury gold trim',
            accent: '#fbbf24',
            backGrad: 'linear-gradient(145deg, #2b1d45 0%, #150e28 100%)',
            backBorder: 'rgba(251, 191, 36, 0.42)',
            backMark: '⚜',
            cards: [
                { id: 0,  symbol: 'A♠', label: 'Ace Spades',   tint: '#e2e8f0', bg: 'rgba(226,232,240,0.14)', isText: true },
                { id: 1,  symbol: 'A♥', label: 'Ace Hearts',   tint: '#fb7185', bg: 'rgba(251,113,133,0.16)', isText: true },
                { id: 2,  symbol: 'A♦', label: 'Ace Diamonds', tint: '#38bdf8', bg: 'rgba(56,189,248,0.16)', isText: true },
                { id: 3,  symbol: 'A♣', label: 'Ace Clubs',    tint: '#4ade80', bg: 'rgba(74,222,128,0.16)', isText: true },
                { id: 4,  symbol: 'K♠', label: 'King Spades',  tint: '#cbd5e1', bg: 'rgba(203,213,225,0.14)', isText: true },
                { id: 5,  symbol: 'K♥', label: 'King Hearts',  tint: '#f43f5e', bg: 'rgba(244,63,94,0.16)', isText: true },
                { id: 6,  symbol: 'K♦', label: 'King Diamonds',tint: '#60a5fa', bg: 'rgba(96,165,250,0.16)', isText: true },
                { id: 7,  symbol: 'K♣', label: 'King Clubs',   tint: '#34d399', bg: 'rgba(52,211,153,0.16)', isText: true },
                { id: 8,  symbol: 'Q♠', label: 'Queen Spades', tint: '#f8fafc', bg: 'rgba(248,250,252,0.14)', isText: true },
                { id: 9,  symbol: 'Q♥', label: 'Queen Hearts', tint: '#f472b6', bg: 'rgba(244,114,182,0.16)', isText: true },
                { id: 10, symbol: 'Q♦', label: 'Queen Diamonds',tint:'#22d3ee', bg: 'rgba(34,211,238,0.16)', isText: true },
                { id: 11, symbol: 'Q♣', label: 'Queen Clubs',  tint: '#2dd4bf', bg: 'rgba(45,212,191,0.16)', isText: true },
                { id: 12, symbol: 'J♠', label: 'Jack Spades',  tint: '#94a3b8', bg: 'rgba(148,163,184,0.16)', isText: true },
                { id: 13, symbol: 'J♥', label: 'Jack Hearts',  tint: '#fb923c', bg: 'rgba(251,146,60,0.16)', isText: true },
                { id: 14, symbol: '10♦',label: 'Ten Diamonds', tint: '#818cf8', bg: 'rgba(129,140,248,0.16)', isText: true },
                { id: 15, symbol: '10♣',label: 'Ten Clubs',    tint: '#a3e635', bg: 'rgba(163,230,53,0.16)', isText: true },
                { id: 16, symbol: '★J', label: 'Gold Joker',   tint: '#fbbf24', bg: 'rgba(251,191,36,0.18)', isText: true },
                { id: 17, symbol: '⚜W', label: 'Wild Crest',   tint: '#c084fc', bg: 'rgba(192,132,252,0.18)', isText: true }
            ]
        }
    };

    function getTheme(themeId) {
        return CARD_THEMES[themeId] || CARD_THEMES.arcade;
    }

    function getCardDef(themeId, pairId) {
        const theme = getTheme(themeId);
        if (pairId === null || pairId === undefined) return null;
        return theme.cards[pairId % theme.cards.length];
    }

    // ─── Lightweight Web Audio Sound Effects ────────────────────────────────
    class SoundFX {
        constructor() {
            this.ctx = null;
            this.muted = localStorage.getItem('matchduel_muted') === '1';
        }

        ensureCtx() {
            if (this.muted) return null;
            if (!this.ctx && typeof window !== 'undefined') {
                const AC = window.AudioContext || window.webkitAudioContext;
                if (AC) this.ctx = new AC();
            }
            if (this.ctx && this.ctx.state === 'suspended') {
                this.ctx.resume().catch(() => {});
            }
            return this.ctx;
        }

        toggleMute() {
            this.muted = !this.muted;
            try { localStorage.setItem('matchduel_muted', this.muted ? '1' : '0'); } catch (_) {}
            return this.muted;
        }

        tone(freq, dur, type, gainVal, delay) {
            const ctx = this.ensureCtx();
            if (!ctx) return;
            const now = ctx.currentTime + (delay || 0);
            const osc = ctx.createOscillator();
            const g = ctx.createGain();
            osc.type = type || 'sine';
            osc.frequency.setValueAtTime(freq, now);
            g.gain.setValueAtTime(0.0001, now);
            g.gain.exponentialRampToValueAtTime(gainVal || 0.08, now + 0.015);
            g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
            osc.connect(g);
            g.connect(ctx.destination);
            osc.start(now);
            osc.stop(now + dur + 0.02);
        }

        flip() {
            this.tone(440, 0.07, 'triangle', 0.07, 0);
            this.tone(620, 0.06, 'sine', 0.05, 0.03);
        }

        match(streak) {
            const boost = Math.min((streak || 1) - 1, 5) * 45;
            this.tone(523 + boost, 0.13, 'triangle', 0.10, 0);
            this.tone(659 + boost, 0.14, 'triangle', 0.10, 0.07);
            this.tone(784 + boost, 0.22, 'sine', 0.11, 0.14);
        }

        mismatch() {
            this.tone(260, 0.11, 'sine', 0.06, 0);
            this.tone(210, 0.14, 'sine', 0.05, 0.08);
        }

        win() {
            [523.25, 659.25, 783.99, 1046.5].forEach((n, i) => {
                this.tone(n, 0.26, 'triangle', 0.11, i * 0.09);
            });
        }
    }

    root.MatchDuelCards = {
        CARD_THEMES,
        getTheme,
        getCardDef,
        audio: typeof window !== 'undefined' ? new SoundFX() : null
    };
}(typeof self !== 'undefined' ? self : this));
