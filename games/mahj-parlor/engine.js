/**
 * Mahj Parlor — Core American Mahjong Engine (UMD: Node.js + Browser)
 *
 * Features:
 * - Authentic 152-tile American Mahjong set (Dots, Bams, Craks, Winds, Dragons, Flowers, Jokers)
 * - Unbiased CSPRNG Fisher-Yates shuffle (zero modulo bias) with SHA-256 Commit-Reveal fairness proof
 * - Original 2026 Parlor Card (9 sections, 34 balanced patterns, 14-tile verified)
 * - Exact Pattern Compiler & Suggested Hands Solver (enforces Joker rules, Concealed/Exposed rules, Soap=0)
 * - Full Game State Machine supporting 2, 3, or 4 seats (pure human or hybrid with fair non-peeking AI bots)
 * - Authentic Charleston (4P full, 3P/2P adapted, Quick, or Off), Blind Passing, Courtesy Pass,
 *   Claim Priority (Mahjong > Exposure), Joker Exchange, Wall Game, and American Mahjong Scoring.
 */
(function (root, factory) {
    if (typeof module === 'object' && module.exports) {
        module.exports = factory(require('crypto'));
    } else {
        root.MahjEngine = factory(null);
    }
}(typeof self !== 'undefined' ? self : this, function (nodeCrypto) {
    'use strict';

    // =========================================================================
    // 1. PURE-JS SHA-256 (Bit-identical across Node.js and all Browsers)
    // =========================================================================
    const SHA256_K = new Uint32Array([
        0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
        0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
        0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
        0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
        0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
        0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
        0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
        0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2
    ]);

    function sha256Bytes(str) {
        // UTF-8 encode ASCII/standard strings
        const bytes = [];
        for (let i = 0; i < str.length; i++) {
            let c = str.charCodeAt(i);
            if (c < 0x80) {
                bytes.push(c);
            } else if (c < 0x800) {
                bytes.push(0xc0 | (c >> 6), 0x80 | (c & 0x3f));
            } else {
                bytes.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 0x3f), 0x80 | (c & 0x3f));
            }
        }
        const bitLen = bytes.length * 8;
        bytes.push(0x80);
        while ((bytes.length % 64) !== 56) bytes.push(0);
        // 64-bit big-endian length
        const hi = Math.floor(bitLen / 0x100000000);
        const lo = bitLen >>> 0;
        bytes.push((hi >>> 24) & 0xff, (hi >>> 16) & 0xff, (hi >>> 8) & 0xff, hi & 0xff);
        bytes.push((lo >>> 24) & 0xff, (lo >>> 16) & 0xff, (lo >>> 8) & 0xff, lo & 0xff);

        let h0 = 0x6a09e667, h1 = 0xbb67ae85, h2 = 0x3c6ef372, h3 = 0xa54ff53a;
        let h4 = 0x510e527f, h5 = 0x9b05688c, h6 = 0x1f83d9ab, h7 = 0x5be0cd19;
        const w = new Uint32Array(64);

        for (let offset = 0; offset < bytes.length; offset += 64) {
            for (let i = 0; i < 16; i++) {
                w[i] = ((bytes[offset + i * 4] << 24) |
                    (bytes[offset + i * 4 + 1] << 16) |
                    (bytes[offset + i * 4 + 2] << 8) |
                    (bytes[offset + i * 4 + 3])) >>> 0;
            }
            for (let i = 16; i < 64; i++) {
                const s0 = ((w[i - 15] >>> 7) | (w[i - 15] << 25)) ^ ((w[i - 15] >>> 18) | (w[i - 15] << 14)) ^ (w[i - 15] >>> 3);
                const s1 = ((w[i - 2] >>> 17) | (w[i - 2] << 15)) ^ ((w[i - 2] >>> 19) | (w[i - 2] << 13)) ^ (w[i - 2] >>> 10);
                w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
            }
            let a = h0, b = h1, c = h2, d = h3, e = h4, f = h5, g = h6, h = h7;
            for (let i = 0; i < 64; i++) {
                const S1 = ((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7));
                const ch = (e & f) ^ ((~e) & g);
                const temp1 = (h + S1 + ch + SHA256_K[i] + w[i]) >>> 0;
                const S0 = ((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10));
                const maj = (a & b) ^ (a & c) ^ (b & c);
                const temp2 = (S0 + maj) >>> 0;
                h = g; g = f; f = e; e = (d + temp1) >>> 0;
                d = c; c = b; b = a; a = (temp1 + temp2) >>> 0;
            }
            h0 = (h0 + a) >>> 0; h1 = (h1 + b) >>> 0; h2 = (h2 + c) >>> 0; h3 = (h3 + d) >>> 0;
            h4 = (h4 + e) >>> 0; h5 = (h5 + f) >>> 0; h6 = (h6 + g) >>> 0; h7 = (h7 + h) >>> 0;
        }
        return new Uint32Array([h0, h1, h2, h3, h4, h5, h6, h7]);
    }

    function sha256Hex(str) {
        const words = sha256Bytes(str);
        let hex = '';
        for (let i = 0; i < 8; i++) {
            hex += words[i].toString(16).padStart(8, '0');
        }
        return hex;
    }

    function generateCryptoSeedHex() {
        if (nodeCrypto && typeof nodeCrypto.randomBytes === 'function') {
            return nodeCrypto.randomBytes(32).toString('hex');
        }
        if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
            const buf = new Uint8Array(32);
            crypto.getRandomValues(buf);
            let hex = '';
            for (let i = 0; i < buf.length; i++) hex += buf[i].toString(16).padStart(2, '0');
            return hex;
        }
        // Fallback (should never happen in modern Node/browsers)
        let hex = '';
        for (let i = 0; i < 64; i++) hex += Math.floor(Math.random() * 16).toString(16);
        return hex;
    }

    /**
     * Unbiased CSPRNG stream derived from a 256-bit seed via SHA-256 counter mode.
     * Uses rejection sampling so every range [0, max) has exact uniform probability (zero modulo bias).
     */
    function createSeededCSPRNG(seedHex) {
        let counter = 0;
        let pool = null;
        let idx = 8;

        function nextUint32() {
            if (idx >= 8) {
                pool = sha256Bytes(seedHex + ':rng:' + counter++);
                idx = 0;
            }
            return pool[idx++];
        }

        function nextInt(maxExclusive) {
            if (maxExclusive <= 1) return 0;
            const limit = Math.floor(0x100000000 / maxExclusive) * maxExclusive;
            let val;
            do {
                val = nextUint32();
            } while (val >= limit);
            return val % maxExclusive;
        }

        return { nextUint32, nextInt };
    }

    // =========================================================================
    // 2. 152-TILE AMERICAN MAHJONG SET
    // =========================================================================
    const SUITS = ['D', 'B', 'C']; // Dots, Bams, Craks
    const SUIT_DRAGON = { D: 'DW', B: 'DG', C: 'DR' };
    const DRAGON_SUIT = { DW: 'D', DG: 'B', DR: 'C' };
    const WINDS = ['WN', 'WE', 'WW', 'WS'];
    const DRAGONS = ['DR', 'DG', 'DW'];

    const TILE_SORT_ORDER = {};
    (function initSortOrder() {
        let idx = 0;
        for (let n = 1; n <= 9; n++) TILE_SORT_ORDER[n + 'D'] = idx++;
        for (let n = 1; n <= 9; n++) TILE_SORT_ORDER[n + 'B'] = idx++;
        for (let n = 1; n <= 9; n++) TILE_SORT_ORDER[n + 'C'] = idx++;
        TILE_SORT_ORDER['WN'] = idx++;
        TILE_SORT_ORDER['WE'] = idx++;
        TILE_SORT_ORDER['WW'] = idx++;
        TILE_SORT_ORDER['WS'] = idx++;
        TILE_SORT_ORDER['DR'] = idx++;
        TILE_SORT_ORDER['DG'] = idx++;
        TILE_SORT_ORDER['DW'] = idx++;
        TILE_SORT_ORDER['FL'] = idx++;
        TILE_SORT_ORDER['JK'] = idx++;
        TILE_SORT_ORDER['BL'] = idx++;
    })();

    function createFullTileSet(blankCount) {
        const blanks = [0, 2, 4, 6].includes(Number(blankCount)) ? Number(blankCount) : 0;
        const tiles = [];
        let idCounter = 0;
        const push = (code, suit, rank, variant) => {
            tiles.push({
                uid: 't' + String(idCounter++).padStart(3, '0'),
                code,
                suit,
                rank,
                variant: variant || 0
            });
        };

        // 108 suited tiles: 4 copies of 1-9 for Dots (D), Bams (B), Craks (C)
        for (const suit of SUITS) {
            for (let num = 1; num <= 9; num++) {
                for (let copy = 0; copy < 4; copy++) {
                    push(num + suit, suit, num, copy);
                }
            }
        }
        // 16 Winds: 4 each of N, E, W, S
        for (const w of WINDS) {
            for (let copy = 0; copy < 4; copy++) {
                push(w, 'W', w[1], copy);
            }
        }
        // 12 Dragons: 4 each of Red (DR), Green (DG), White/Soap (DW)
        for (const d of DRAGONS) {
            for (let copy = 0; copy < 4; copy++) {
                push(d, 'DR', d[1], copy);
            }
        }
        // 8 Flowers (4 distinct botanical motifs x 2 copies; all interchangeable as FL)
        for (let copy = 0; copy < 8; copy++) {
            push('FL', 'FL', 'F', (copy % 4) + 1);
        }
        // 8 Jokers
        for (let copy = 0; copy < 8; copy++) {
            push('JK', 'JK', 'J', copy);
        }
        // Optional House Rule: 0, 2, 4, or 6 Blank tiles
        for (let copy = 0; copy < blanks; copy++) {
            push('BL', 'BL', 'BL', copy);
        }
        return tiles; // 152 + blankCount tiles
    }

    function createFairShuffle(providedSeedHex, blankCount) {
        const blanks = [0, 2, 4, 6].includes(Number(blankCount)) ? Number(blankCount) : 0;
        const seed = providedSeedHex || generateCryptoSeedHex();
        const rng = createSeededCSPRNG(seed);
        const wall = createFullTileSet(blanks);

        // Fisher-Yates shuffle with unbiased rejection sampling
        for (let i = wall.length - 1; i > 0; i--) {
            const j = rng.nextInt(i + 1);
            const tmp = wall[i];
            wall[i] = wall[j];
            wall[j] = tmp;
        }

        const wallFingerprint = wall.map(t => t.uid + ':' + t.code).join(',');
        const commitmentHash = sha256Hex(seed + '|' + wallFingerprint);
        return { seed, wall, commitmentHash, wallFingerprint, rng, blankCount: blanks };
    }

    function verifyFairShuffle(seed, wallOrder, expectedCommitmentHash, blankCount) {
        const blanks = typeof blankCount === 'number'
            ? blankCount
            : Math.max(0, (wallOrder ? wallOrder.length : 152) - 152);
        const recomputed = createFairShuffle(seed, blanks);
        const matchesOrder = recomputed.wall.length === wallOrder.length &&
            recomputed.wall.every((t, i) => t.uid === wallOrder[i].uid && t.code === wallOrder[i].code);
        const matchesHash = recomputed.commitmentHash === expectedCommitmentHash;
        return {
            valid: matchesOrder && matchesHash,
            recomputedHash: recomputed.commitmentHash,
            matchesOrder,
            matchesHash
        };
    }

    function tileLabel(code) {
        if (!code) return '?';
        if (code === 'FL') return 'Flower';
        if (code === 'JK') return 'Joker';
        if (code === 'BL') return 'Blank';
        if (code === 'DR') return 'Red Dragon';
        if (code === 'DG') return 'Green Dragon';
        if (code === 'DW') return 'Soap (0)';
        if (code === 'WN') return 'North';
        if (code === 'WE') return 'East';
        if (code === 'WW') return 'West';
        if (code === 'WS') return 'South';
        const num = code[0];
        const suitMap = { D: 'Dot', B: 'Bam', C: 'Crak' };
        return num + ' ' + (suitMap[code[1]] || code[1]);
    }

    function shortTileLabel(code) {
        if (code === 'FL') return 'F';
        if (code === 'JK') return 'JKR';
        if (code === 'BL') return 'BLK';
        if (code === 'DR') return 'RD';
        if (code === 'DG') return 'GD';
        if (code === 'DW') return '0/W';
        if (code === 'WN') return 'N';
        if (code === 'WE') return 'E';
        if (code === 'WW') return 'W';
        if (code === 'WS') return 'S';
        return code;
    }

    function sortTiles(tiles, mode) {
        const arr = tiles.slice();
        if (mode === 'rank') {
            arr.sort((a, b) => {
                const ra = typeof a.rank === 'number' ? a.rank : 10 + (TILE_SORT_ORDER[a.code] || 99);
                const rb = typeof b.rank === 'number' ? b.rank : 10 + (TILE_SORT_ORDER[b.code] || 99);
                if (ra !== rb) return ra - rb;
                return (TILE_SORT_ORDER[a.code] - TILE_SORT_ORDER[b.code]) || a.uid.localeCompare(b.uid);
            });
        } else {
            arr.sort((a, b) => (TILE_SORT_ORDER[a.code] - TILE_SORT_ORDER[b.code]) || a.uid.localeCompare(b.uid));
        }
        return arr;
    }

    // =========================================================================
    // 3. ORIGINAL 2026 PARLOR CARD & PATTERN COMPILER
    // =========================================================================
    // Group types in pattern specs:
    //   { t: 'FL', c: count }                             -> Flowers
    //   { t: 'ZERO', c: count }                           -> Soap (DW) acting as 0
    //   { t: 'WIND', w: 'WN'|'WE'|'WW'|'WS', c: count }   -> Specific Wind
    //   { t: 'NUM', v: 1..9, s: 0|1|2, c: count }         -> Fixed number in suit slot s
    //   { t: 'RUN', o: 0..5, s: 0|1|2, c: count }         -> Consecutive number (base + o) in suit slot s
    //   { t: 'LIKE', s: 0|1|2, c: count }                 -> Any Like Number (base) in suit slot s
    //   { t: 'MD', s: 0|1|2, c: count }                   -> Dragon matching suit slot s
    //   { t: 'OD', s: 0|1|2, c: count }                   -> Dragon NOT matching suit slot s (distinct)
    //   { t: 'AD', d: 0|1|2, c: count }                   -> Distinct arbitrary dragon slot d
    //
    // Display segments: [{ text: 'FFFF', color: 'N'|'A'|'B'|'C' }, ...]
    // Color convention matches classic American Mahjong cards:
    //   'N' = Neutral (Flowers, Winds, Soap 0), 'A' = Suit 1 (Crimson), 'B' = Suit 2 (Emerald), 'C' = Suit 3 (Cobalt)

    const CARD_SECTIONS = [
        { id: '2026', name: '2026', subtitle: 'Soap (White Dragon) is 0' },
        { id: '2468', name: '2468', subtitle: 'Even Numbers' },
        { id: 'ANY_LIKE', name: 'Any Like Numbers', subtitle: 'Match Any Same Number (1–9)' },
        { id: 'QUINTS', name: 'Quints', subtitle: '5-of-a-Kind with Jokers' },
        { id: 'CONSECUTIVE', name: 'Consecutive Run', subtitle: 'Sequential Numbers' },
        { id: '13579', name: '13579', subtitle: 'Odd Numbers' },
        { id: 'WINDS_DRAGONS', name: 'Winds & Dragons', subtitle: 'Honors & Matching Suits' },
        { id: '369', name: '369', subtitle: 'Multiples of Three' },
        { id: 'SINGLES_PAIRS', name: 'Singles & Pairs', subtitle: 'Concealed • No Jokers' }
    ];

    const PARLOR_CARD = [
        // ─── 2026 (4 hands) ───
        {
            id: '2026-1', section: '2026', points: 25, concealed: false, suitsUsed: 2,
            note: 'Any 2 Suits • Soap = 0',
            display: [
                { text: 'FFFF', color: 'N' }, { text: '2026', color: 'A' },
                { text: '222', color: 'B' }, { text: '666', color: 'B' }
            ],
            groups: [
                { t: 'FL', c: 4 },
                { t: 'NUM', v: 2, s: 0, c: 1 }, { t: 'ZERO', c: 1 }, { t: 'NUM', v: 2, s: 0, c: 1 }, { t: 'NUM', v: 6, s: 0, c: 1 },
                { t: 'NUM', v: 2, s: 1, c: 3 }, { t: 'NUM', v: 6, s: 1, c: 3 }
            ]
        },
        {
            id: '2026-2', section: '2026', points: 25, concealed: false, suitsUsed: 3,
            note: 'Any 3 Suits • Soap = 0',
            display: [
                { text: '222', color: 'A' }, { text: '0000', color: 'N' },
                { text: '222', color: 'B' }, { text: '6666', color: 'C' }
            ],
            groups: [
                { t: 'NUM', v: 2, s: 0, c: 3 }, { t: 'ZERO', c: 4 },
                { t: 'NUM', v: 2, s: 1, c: 3 }, { t: 'NUM', v: 6, s: 2, c: 4 }
            ]
        },
        {
            id: '2026-3', section: '2026', points: 30, concealed: false, suitsUsed: 2,
            note: 'Any 2 Suits • Soap = 0',
            display: [
                { text: 'FF', color: 'N' }, { text: '2222', color: 'A' },
                { text: '0000', color: 'N' }, { text: '6666', color: 'B' }
            ],
            groups: [
                { t: 'FL', c: 2 }, { t: 'NUM', v: 2, s: 0, c: 4 },
                { t: 'ZERO', c: 4 }, { t: 'NUM', v: 6, s: 1, c: 4 }
            ]
        },
        {
            id: '2026-4', section: '2026', points: 35, concealed: true, suitsUsed: 2,
            note: 'Concealed • Any 2 Suits',
            display: [
                { text: 'NN', color: 'N' }, { text: 'EE', color: 'N' },
                { text: '222', color: 'A' }, { text: '000', color: 'N' },
                { text: '22', color: 'B' }, { text: '66', color: 'B' }
            ],
            groups: [
                { t: 'WIND', w: 'WN', c: 2 }, { t: 'WIND', w: 'WE', c: 2 },
                { t: 'NUM', v: 2, s: 0, c: 3 }, { t: 'ZERO', c: 3 },
                { t: 'NUM', v: 2, s: 1, c: 2 }, { t: 'NUM', v: 6, s: 1, c: 2 }
            ]
        },

        // ─── 2468 (4 hands) ───
        {
            id: '2468-1', section: '2468', points: 25, concealed: false, suitsUsed: 1,
            note: 'Any 1 Suit',
            display: [
                { text: '222', color: 'A' }, { text: '4444', color: 'A' },
                { text: '666', color: 'A' }, { text: '8888', color: 'A' }
            ],
            groups: [
                { t: 'NUM', v: 2, s: 0, c: 3 }, { t: 'NUM', v: 4, s: 0, c: 4 },
                { t: 'NUM', v: 6, s: 0, c: 3 }, { t: 'NUM', v: 8, s: 0, c: 4 }
            ]
        },
        {
            id: '2468-2', section: '2468', points: 25, concealed: false, suitsUsed: 2,
            note: 'Any 2 Suits',
            display: [
                { text: 'FF', color: 'N' }, { text: '2222', color: 'A' },
                { text: '4444', color: 'A' }, { text: '66', color: 'B' }, { text: '88', color: 'B' }
            ],
            groups: [
                { t: 'FL', c: 2 }, { t: 'NUM', v: 2, s: 0, c: 4 },
                { t: 'NUM', v: 4, s: 0, c: 4 }, { t: 'NUM', v: 6, s: 1, c: 2 }, { t: 'NUM', v: 8, s: 1, c: 2 }
            ]
        },
        {
            id: '2468-3', section: '2468', points: 25, concealed: false, suitsUsed: 2,
            note: 'Any 2 Suits • Matching Dragon',
            display: [
                { text: '22', color: 'A' }, { text: '44', color: 'A' },
                { text: '666', color: 'A' }, { text: '888', color: 'A' }, { text: 'DDDD', color: 'B' }
            ],
            groups: [
                { t: 'NUM', v: 2, s: 0, c: 2 }, { t: 'NUM', v: 4, s: 0, c: 2 },
                { t: 'NUM', v: 6, s: 0, c: 3 }, { t: 'NUM', v: 8, s: 0, c: 3 }, { t: 'MD', s: 1, c: 4 }
            ]
        },
        {
            id: '2468-4', section: '2468', points: 30, concealed: false, suitsUsed: 3,
            note: 'Any 3 Suits',
            display: [
                { text: 'FF', color: 'N' }, { text: '2222', color: 'A' },
                { text: '6666', color: 'B' }, { text: '8888', color: 'C' }
            ],
            groups: [
                { t: 'FL', c: 2 }, { t: 'NUM', v: 2, s: 0, c: 4 },
                { t: 'NUM', v: 6, s: 1, c: 4 }, { t: 'NUM', v: 8, s: 2, c: 4 }
            ]
        },

        // ─── ANY LIKE NUMBERS (3 hands) ───
        {
            id: 'LIKE-1', section: 'ANY_LIKE', points: 25, concealed: false, suitsUsed: 3, likeNum: true,
            note: 'Any Like Number in 3 Suits',
            display: [
                { text: 'FFFF', color: 'N' }, { text: '1111', color: 'A' },
                { text: '1111', color: 'B' }, { text: '11', color: 'C' }
            ],
            groups: [
                { t: 'FL', c: 4 }, { t: 'LIKE', s: 0, c: 4 },
                { t: 'LIKE', s: 1, c: 4 }, { t: 'LIKE', s: 2, c: 2 }
            ]
        },
        {
            id: 'LIKE-2', section: 'ANY_LIKE', points: 25, concealed: false, suitsUsed: 3, likeNum: true,
            note: 'Any Like Number • Matching Dragons',
            display: [
                { text: '1111', color: 'A' }, { text: 'D', color: 'A' },
                { text: '1111', color: 'B' }, { text: 'D', color: 'B' }, { text: '1111', color: 'C' }
            ],
            groups: [
                { t: 'LIKE', s: 0, c: 4 }, { t: 'MD', s: 0, c: 1 },
                { t: 'LIKE', s: 1, c: 4 }, { t: 'MD', s: 1, c: 1 }, { t: 'LIKE', s: 2, c: 4 }
            ]
        },
        {
            id: 'LIKE-3', section: 'ANY_LIKE', points: 30, concealed: false, suitsUsed: 3, likeNum: true,
            note: 'Any Like Number in 3 Suits + Pair of Flowers',
            display: [
                { text: 'FF', color: 'N' }, { text: '1111', color: 'A' },
                { text: '1111', color: 'B' }, { text: '1111', color: 'C' }
            ],
            groups: [
                { t: 'FL', c: 2 }, { t: 'LIKE', s: 0, c: 4 },
                { t: 'LIKE', s: 1, c: 4 }, { t: 'LIKE', s: 2, c: 4 }
            ]
        },

        // ─── QUINTS (3 hands) ───
        {
            id: 'QUINT-1', section: 'QUINTS', points: 40, concealed: false, suitsUsed: 1, runLen: 3,
            note: 'Any 1 Suit • 3 Consecutive Numbers',
            display: [
                { text: 'FF', color: 'N' }, { text: '11111', color: 'A' },
                { text: '22222', color: 'A' }, { text: '33', color: 'A' }
            ],
            groups: [
                { t: 'FL', c: 2 }, { t: 'RUN', o: 0, s: 0, c: 5 },
                { t: 'RUN', o: 1, s: 0, c: 5 }, { t: 'RUN', o: 2, s: 0, c: 2 }
            ]
        },
        {
            id: 'QUINT-2', section: 'QUINTS', points: 45, concealed: false, suitsUsed: 2, likeNum: true,
            note: 'Any Like Number in 2 Suits + Any Wind Kong',
            display: [
                { text: '11111', color: 'A' }, { text: 'NNNN', color: 'N' },
                { text: '11111', color: 'B' }
            ],
            groups: [
                { t: 'LIKE', s: 0, c: 5 }, { t: 'ANYWIND', c: 4 },
                { t: 'LIKE', s: 1, c: 5 }
            ]
        },
        {
            id: 'QUINT-3', section: 'QUINTS', points: 45, concealed: false, suitsUsed: 1, likeNum: true,
            note: 'Flowers + Any Number Quint + Matching Dragon Quint',
            display: [
                { text: 'FFFF', color: 'N' }, { text: '11111', color: 'A' },
                { text: 'DDDDD', color: 'A' }
            ],
            groups: [
                { t: 'FL', c: 4 }, { t: 'LIKE', s: 0, c: 5 },
                { t: 'MD', s: 0, c: 5 }
            ]
        },

        // ─── CONSECUTIVE RUN (6 hands) ───
        {
            id: 'RUN-1', section: 'CONSECUTIVE', points: 25, concealed: false, suitsUsed: 1, runLen: 5,
            note: 'Any 1 Suit • 5 Consecutive Numbers',
            display: [
                { text: '11', color: 'A' }, { text: '222', color: 'A' },
                { text: '3333', color: 'A' }, { text: '444', color: 'A' }, { text: '55', color: 'A' }
            ],
            groups: [
                { t: 'RUN', o: 0, s: 0, c: 2 }, { t: 'RUN', o: 1, s: 0, c: 3 },
                { t: 'RUN', o: 2, s: 0, c: 4 }, { t: 'RUN', o: 3, s: 0, c: 3 }, { t: 'RUN', o: 4, s: 0, c: 2 }
            ]
        },
        {
            id: 'RUN-2', section: 'CONSECUTIVE', points: 25, concealed: false, suitsUsed: 1, runLen: 3,
            note: 'Any 1 Suit • 3 Consecutive Numbers',
            display: [
                { text: 'FF', color: 'N' }, { text: '1111', color: 'A' },
                { text: '2222', color: 'A' }, { text: '3333', color: 'A' }
            ],
            groups: [
                { t: 'FL', c: 2 }, { t: 'RUN', o: 0, s: 0, c: 4 },
                { t: 'RUN', o: 1, s: 0, c: 4 }, { t: 'RUN', o: 2, s: 0, c: 4 }
            ]
        },
        {
            id: 'RUN-3', section: 'CONSECUTIVE', points: 25, concealed: false, suitsUsed: 3, runLen: 3,
            note: 'Any 3 Suits • 3 Consecutive Numbers',
            display: [
                { text: 'FF', color: 'N' }, { text: '1111', color: 'A' },
                { text: '2222', color: 'B' }, { text: '3333', color: 'C' }
            ],
            groups: [
                { t: 'FL', c: 2 }, { t: 'RUN', o: 0, s: 0, c: 4 },
                { t: 'RUN', o: 1, s: 1, c: 4 }, { t: 'RUN', o: 2, s: 2, c: 4 }
            ]
        },
        {
            id: 'RUN-4', section: 'CONSECUTIVE', points: 25, concealed: false, suitsUsed: 1, runLen: 3,
            note: 'Any 1 Suit • Matching Dragon',
            display: [
                { text: '111', color: 'A' }, { text: '222', color: 'A' },
                { text: '3333', color: 'A' }, { text: 'DDDD', color: 'A' }
            ],
            groups: [
                { t: 'RUN', o: 0, s: 0, c: 3 }, { t: 'RUN', o: 1, s: 0, c: 3 },
                { t: 'RUN', o: 2, s: 0, c: 4 }, { t: 'MD', s: 0, c: 4 }
            ]
        },
        {
            id: 'RUN-5', section: 'CONSECUTIVE', points: 25, concealed: false, suitsUsed: 2, runLen: 3,
            note: 'Any 2 Suits • 3 Consecutive Numbers',
            display: [
                { text: 'FFFF', color: 'N' }, { text: '1111', color: 'A' },
                { text: '222', color: 'B' }, { text: '333', color: 'B' }
            ],
            groups: [
                { t: 'FL', c: 4 }, { t: 'RUN', o: 0, s: 0, c: 4 },
                { t: 'RUN', o: 1, s: 1, c: 3 }, { t: 'RUN', o: 2, s: 1, c: 3 }
            ]
        },
        {
            id: 'RUN-6', section: 'CONSECUTIVE', points: 30, concealed: true, suitsUsed: 2, runLen: 4,
            note: 'Concealed • Any 2 Suits',
            display: [
                { text: '11', color: 'A' }, { text: '22', color: 'A' },
                { text: '333', color: 'B' }, { text: '444', color: 'B' }, { text: 'DDDD', color: 'A' }
            ],
            groups: [
                { t: 'RUN', o: 0, s: 0, c: 2 }, { t: 'RUN', o: 1, s: 0, c: 2 },
                { t: 'RUN', o: 2, s: 1, c: 3 }, { t: 'RUN', o: 3, s: 1, c: 3 }, { t: 'MD', s: 0, c: 4 }
            ]
        },

        // ─── 13579 (4 hands) ───
        {
            id: '13579-1', section: '13579', points: 25, concealed: false, suitsUsed: 1,
            note: 'Any 1 Suit',
            display: [
                { text: '11', color: 'A' }, { text: '333', color: 'A' },
                { text: '5555', color: 'A' }, { text: '777', color: 'A' }, { text: '99', color: 'A' }
            ],
            groups: [
                { t: 'NUM', v: 1, s: 0, c: 2 }, { t: 'NUM', v: 3, s: 0, c: 3 },
                { t: 'NUM', v: 5, s: 0, c: 4 }, { t: 'NUM', v: 7, s: 0, c: 3 }, { t: 'NUM', v: 9, s: 0, c: 2 }
            ]
        },
        {
            id: '13579-2', section: '13579', points: 25, concealed: false, suitsUsed: 2,
            note: 'Any 2 Suits',
            display: [
                { text: '111', color: 'A' }, { text: '3333', color: 'A' },
                { text: '555', color: 'B' }, { text: '7777', color: 'B' }
            ],
            groups: [
                { t: 'NUM', v: 1, s: 0, c: 3 }, { t: 'NUM', v: 3, s: 0, c: 4 },
                { t: 'NUM', v: 5, s: 1, c: 3 }, { t: 'NUM', v: 7, s: 1, c: 4 }
            ]
        },
        {
            id: '13579-3', section: '13579', points: 25, concealed: false, suitsUsed: 3,
            note: 'Any 3 Suits',
            display: [
                { text: 'FF', color: 'N' }, { text: '1111', color: 'A' },
                { text: '5555', color: 'B' }, { text: '9999', color: 'C' }
            ],
            groups: [
                { t: 'FL', c: 2 }, { t: 'NUM', v: 1, s: 0, c: 4 },
                { t: 'NUM', v: 5, s: 1, c: 4 }, { t: 'NUM', v: 9, s: 2, c: 4 }
            ]
        },
        {
            id: '13579-4', section: '13579', points: 30, concealed: false, suitsUsed: 2,
            note: 'Any 2 Suits • Matching Dragon',
            display: [
                { text: 'FFFF', color: 'N' }, { text: '333', color: 'A' },
                { text: '555', color: 'A' }, { text: '9999', color: 'B' }
            ],
            groups: [
                { t: 'FL', c: 4 }, { t: 'NUM', v: 3, s: 0, c: 3 },
                { t: 'NUM', v: 5, s: 0, c: 3 }, { t: 'NUM', v: 9, s: 1, c: 4 }
            ]
        },

        // ─── WINDS & DRAGONS (4 hands) ───
        {
            id: 'WD-1', section: 'WINDS_DRAGONS', points: 25, concealed: false, suitsUsed: 0,
            note: 'All 4 Winds',
            display: [
                { text: 'NNNN', color: 'N' }, { text: 'EEEE', color: 'N' },
                { text: 'WWWW', color: 'N' }, { text: 'SS', color: 'N' }
            ],
            groups: [
                { t: 'WIND', w: 'WN', c: 4 }, { t: 'WIND', w: 'WE', c: 4 },
                { t: 'WIND', w: 'WW', c: 4 }, { t: 'WIND', w: 'WS', c: 2 }
            ]
        },
        {
            id: 'WD-2', section: 'WINDS_DRAGONS', points: 25, concealed: false, suitsUsed: 0, dragonsUsed: 2,
            note: 'North & South + Any 2 Dragons',
            display: [
                { text: 'NNNN', color: 'N' }, { text: 'SSSS', color: 'N' },
                { text: 'DDD', color: 'A' }, { text: 'DDD', color: 'B' }
            ],
            groups: [
                { t: 'WIND', w: 'WN', c: 4 }, { t: 'WIND', w: 'WS', c: 4 },
                { t: 'AD', d: 0, c: 3 }, { t: 'AD', d: 1, c: 3 }
            ]
        },
        {
            id: 'WD-3', section: 'WINDS_DRAGONS', points: 25, concealed: false, suitsUsed: 0, dragonsUsed: 2,
            note: 'East & West + Flowers + Any 2 Dragons',
            display: [
                { text: 'FF', color: 'N' }, { text: 'EEE', color: 'N' }, { text: 'WWW', color: 'N' },
                { text: 'DDD', color: 'A' }, { text: 'DDD', color: 'B' }
            ],
            groups: [
                { t: 'FL', c: 2 }, { t: 'WIND', w: 'WE', c: 3 }, { t: 'WIND', w: 'WW', c: 3 },
                { t: 'AD', d: 0, c: 3 }, { t: 'AD', d: 1, c: 3 }
            ]
        },
        {
            id: 'WD-4', section: 'WINDS_DRAGONS', points: 30, concealed: false, suitsUsed: 1, runLen: 3,
            note: 'N E W S + 3 Consecutive Numbers in Any 1 Suit',
            display: [
                { text: 'NEWS', color: 'N' }, { text: '1111', color: 'A' },
                { text: '2222', color: 'A' }, { text: '33', color: 'A' }
            ],
            groups: [
                { t: 'WIND', w: 'WN', c: 1 }, { t: 'WIND', w: 'WE', c: 1 },
                { t: 'WIND', w: 'WW', c: 1 }, { t: 'WIND', w: 'WS', c: 1 },
                { t: 'RUN', o: 0, s: 0, c: 4 }, { t: 'RUN', o: 1, s: 0, c: 4 }, { t: 'RUN', o: 2, s: 0, c: 2 }
            ]
        },

        // ─── 369 (3 hands) ───
        {
            id: '369-1', section: '369', points: 25, concealed: false, suitsUsed: 2,
            note: 'Any 2 Suits',
            display: [
                { text: '333', color: 'A' }, { text: '6666', color: 'A' },
                { text: '333', color: 'B' }, { text: '9999', color: 'B' }
            ],
            groups: [
                { t: 'NUM', v: 3, s: 0, c: 3 }, { t: 'NUM', v: 6, s: 0, c: 4 },
                { t: 'NUM', v: 3, s: 1, c: 3 }, { t: 'NUM', v: 9, s: 1, c: 4 }
            ]
        },
        {
            id: '369-2', section: '369', points: 25, concealed: false, suitsUsed: 3,
            note: 'Any 3 Suits',
            display: [
                { text: 'FF', color: 'N' }, { text: '3333', color: 'A' },
                { text: '6666', color: 'B' }, { text: '9999', color: 'C' }
            ],
            groups: [
                { t: 'FL', c: 2 }, { t: 'NUM', v: 3, s: 0, c: 4 },
                { t: 'NUM', v: 6, s: 1, c: 4 }, { t: 'NUM', v: 9, s: 2, c: 4 }
            ]
        },
        {
            id: '369-3', section: '369', points: 30, concealed: false, suitsUsed: 1,
            note: 'Any 1 Suit + Matching Dragon',
            display: [
                { text: '33', color: 'A' }, { text: '666', color: 'A' },
                { text: '9999', color: 'A' }, { text: 'DDDD', color: 'A' }, { text: 'F', color: 'N' }
            ],
            groups: [
                { t: 'NUM', v: 3, s: 0, c: 2 }, { t: 'NUM', v: 6, s: 0, c: 3 },
                { t: 'NUM', v: 9, s: 0, c: 4 }, { t: 'MD', s: 0, c: 4 }, { t: 'FL', c: 1 }
            ]
        },

        // ─── SINGLES & PAIRS (3 hands — Concealed, NO Jokers) ───
        {
            id: 'SP-1', section: 'SINGLES_PAIRS', points: 50, concealed: true, noJokers: true, suitsUsed: 1, runLen: 6,
            note: 'Concealed • No Jokers • 6 Consecutive Pairs in 1 Suit',
            display: [
                { text: 'FF', color: 'N' }, { text: '11', color: 'A' }, { text: '22', color: 'A' },
                { text: '33', color: 'A' }, { text: '44', color: 'A' }, { text: '55', color: 'A' }, { text: '66', color: 'A' }
            ],
            groups: [
                { t: 'FL', c: 2 },
                { t: 'RUN', o: 0, s: 0, c: 2 }, { t: 'RUN', o: 1, s: 0, c: 2 },
                { t: 'RUN', o: 2, s: 0, c: 2 }, { t: 'RUN', o: 3, s: 0, c: 2 },
                { t: 'RUN', o: 4, s: 0, c: 2 }, { t: 'RUN', o: 5, s: 0, c: 2 }
            ]
        },
        {
            id: 'SP-2', section: 'SINGLES_PAIRS', points: 50, concealed: true, noJokers: true, suitsUsed: 2,
            note: 'Concealed • No Jokers • Even Pairs + Matching Dragons',
            display: [
                { text: 'FF', color: 'N' }, { text: '22', color: 'A' }, { text: '44', color: 'A' },
                { text: '66', color: 'A' }, { text: '88', color: 'A' }, { text: 'DD', color: 'A' }, { text: 'DD', color: 'B' }
            ],
            groups: [
                { t: 'FL', c: 2 },
                { t: 'NUM', v: 2, s: 0, c: 2 }, { t: 'NUM', v: 4, s: 0, c: 2 },
                { t: 'NUM', v: 6, s: 0, c: 2 }, { t: 'NUM', v: 8, s: 0, c: 2 },
                { t: 'MD', s: 0, c: 2 }, { t: 'MD', s: 1, c: 2 }
            ]
        },
        {
            id: 'SP-3', section: 'SINGLES_PAIRS', points: 75, concealed: true, noJokers: true, suitsUsed: 1, runLen: 3,
            note: 'Concealed • No Jokers • All 4 Wind Pairs + 3 Consecutive Pairs',
            display: [
                { text: 'NN', color: 'N' }, { text: 'EE', color: 'N' }, { text: 'WW', color: 'N' }, { text: 'SS', color: 'N' },
                { text: '11', color: 'A' }, { text: '22', color: 'A' }, { text: '33', color: 'A' }
            ],
            groups: [
                { t: 'WIND', w: 'WN', c: 2 }, { t: 'WIND', w: 'WE', c: 2 },
                { t: 'WIND', w: 'WW', c: 2 }, { t: 'WIND', w: 'WS', c: 2 },
                { t: 'RUN', o: 0, s: 0, c: 2 }, { t: 'RUN', o: 1, s: 0, c: 2 }, { t: 'RUN', o: 2, s: 0, c: 2 }
            ]
        }
    ];

    // Helper: permutations of k elements from arr
    function permutations(arr, k) {
        if (k === 0) return [[]];
        const res = [];
        for (let i = 0; i < arr.length; i++) {
            const rest = arr.slice(0, i).concat(arr.slice(i + 1));
            for (const sub of permutations(rest, k - 1)) {
                res.push([arr[i]].concat(sub));
            }
        }
        return res;
    }

    // Compile all concrete instantiations once at startup for blazing-fast <1ms evaluation
    const COMPILED_INSTANTIATIONS = [];
    const COMPILED_BY_PATTERN = {};

    (function compileCard() {
        for (const pat of PARLOR_CARD) {
            const totalTiles = pat.groups.reduce((s, g) => s + g.c, 0);
            if (totalTiles !== 14) {
                throw new Error(`Invalid pattern ${pat.id}: tile sum is ${totalTiles}, expected 14`);
            }
            const suitPerms = permutations(SUITS, pat.suitsUsed || 0);
            const dragonPerms = pat.dragonsUsed ? permutations(DRAGONS, pat.dragonsUsed) : [[]];
            const bases = pat.runLen
                ? Array.from({ length: 10 - pat.runLen }, (_, i) => i + 1)
                : (pat.likeNum ? [1, 2, 3, 4, 5, 6, 7, 8, 9] : [0]);
            const hasAnyWind = pat.groups.some(g => g.t === 'ANYWIND');
            const windChoices = hasAnyWind ? WINDS : [null];

            const list = [];
            for (const sAssign of suitPerms) {
                for (const dAssign of dragonPerms) {
                    for (const base of bases) {
                        for (const anyWind of windChoices) {
                            const concreteGroups = pat.groups.map(g => {
                                let code;
                                if (g.t === 'FL') code = 'FL';
                                else if (g.t === 'ZERO') code = 'DW';
                                else if (g.t === 'WIND') code = g.w;
                                else if (g.t === 'ANYWIND') code = anyWind;
                                else if (g.t === 'NUM') code = String(g.v) + sAssign[g.s];
                                else if (g.t === 'RUN') code = String(base + g.o) + sAssign[g.s];
                                else if (g.t === 'LIKE') code = String(base) + sAssign[g.s];
                                else if (g.t === 'MD') code = SUIT_DRAGON[sAssign[g.s]];
                                else if (g.t === 'AD') code = dAssign[g.d];
                                return {
                                    code,
                                    count: g.c,
                                    jokerAllowed: g.c >= 3 && !pat.noJokers
                                };
                            });

                            // Order non-jokerable groups first for exact matching optimality
                            const evalGroups = concreteGroups
                                .map((g, idx) => ({ ...g, origIdx: idx }))
                                .sort((a, b) => (a.jokerAllowed === b.jokerAllowed) ? 0 : (a.jokerAllowed ? 1 : -1));

                            const inst = {
                                patternId: pat.id,
                                pattern: pat,
                                suits: sAssign,
                                base,
                                groups: concreteGroups,
                                evalGroups
                            };
                            list.push(inst);
                            COMPILED_INSTANTIATIONS.push(inst);
                        }
                    }
                }
            }
            COMPILED_BY_PATTERN[pat.id] = list;
        }
    })();

    // =========================================================================
    // 4. EXACT HAND EVALUATOR, SUGGESTED HANDS & LEGAL CLAIMS
    // =========================================================================

    /**
     * Match exposed melds to distinct joker-allowed groups in a concrete instantiation.
     * Returns matched group indices array or null if incompatible.
     */
    function matchExposedMeldsToInst(exposedMelds, inst) {
        if (!exposedMelds || exposedMelds.length === 0) return [];
        if (inst.pattern.concealed) return null;

        const used = new Array(inst.groups.length).fill(false);
        const mapping = [];

        function backtrack(eIdx) {
            if (eIdx === exposedMelds.length) return true;
            const meld = exposedMelds[eIdx];
            for (let gIdx = 0; gIdx < inst.groups.length; gIdx++) {
                if (used[gIdx]) continue;
                const g = inst.groups[gIdx];
                if (g.code === meld.code && g.count === meld.count && g.jokerAllowed) {
                    used[gIdx] = true;
                    mapping.push(gIdx);
                    if (backtrack(eIdx + 1)) return true;
                    mapping.pop();
                    used[gIdx] = false;
                }
            }
            return false;
        }

        return backtrack(0) ? mapping : null;
    }

    /**
     * Evaluate a single concrete instantiation against concealed tiles + exposed melds.
     * Returns null if incompatible with exposures, or { missing, matched, jokersUsed, slots, neededCodes }.
     */
    function scoreInstantiation(concealedCounts, jokersInHand, exposedMelds, inst, buildDetail) {
        const exposedGroupIndices = matchExposedMeldsToInst(exposedMelds, inst);
        if (!exposedGroupIndices) return null;

        const lockedSet = new Set(exposedGroupIndices);
        const remCounts = Object.assign({}, concealedCounts);
        let jokersLeft = jokersInHand;
        let matched = 0;
        let exposedTotal = 0;
        let exposedJokers = 0;
        for (const m of (exposedMelds || [])) {
            exposedTotal += m.count;
            for (const t of m.tiles) if (t.code === 'JK') exposedJokers++;
        }

        const slotResults = buildDetail ? new Array(inst.groups.length) : null;
        const neededCodes = buildDetail ? [] : null;
        let jokersUsed = 0;

        for (const g of inst.evalGroups) {
            if (lockedSet.has(g.origIdx)) {
                if (buildDetail) {
                    slotResults[g.origIdx] = {
                        code: g.code,
                        count: g.count,
                        jokerAllowed: g.jokerAllowed,
                        exposed: true,
                        naturalHave: g.count,
                        jokersUsed: 0,
                        missing: 0
                    };
                }
                continue;
            }
            const avail = remCounts[g.code] || 0;
            const natTake = Math.min(avail, g.count);
            remCounts[g.code] = avail - natTake;
            let shortfall = g.count - natTake;
            let jTake = 0;
            if (shortfall > 0 && g.jokerAllowed && jokersLeft > 0) {
                jTake = Math.min(shortfall, jokersLeft);
                jokersLeft -= jTake;
                jokersUsed += jTake;
                shortfall -= jTake;
            }
            matched += natTake + jTake;
            if (buildDetail) {
                slotResults[g.origIdx] = {
                    code: g.code,
                    count: g.count,
                    jokerAllowed: g.jokerAllowed,
                    exposed: false,
                    naturalHave: natTake,
                    jokersUsed: jTake,
                    missing: shortfall
                };
                for (let k = 0; k < shortfall; k++) neededCodes.push(g.code);
            }
        }

        const missing = (14 - exposedTotal) - matched;
        return {
            inst,
            missing,
            matched: matched + exposedTotal,
            jokersUsed: jokersUsed + exposedJokers,
            jokerless: (jokersUsed + exposedJokers) === 0,
            slots: slotResults,
            neededCodes
        };
    }

    function countTiles(tiles) {
        const counts = {};
        let jokers = 0;
        for (const t of tiles) {
            if (t.code === 'JK') jokers++;
            else counts[t.code] = (counts[t.code] || 0) + 1;
        }
        return { counts, jokers };
    }

    /**
     * Evaluate all card patterns and return top best matching hands (deduplicated per patternId,
     * picking the single best concrete suit/number instantiation per card line).
     */
    function evaluateBestHands(concealedTiles, exposedMelds, limit) {
        const { counts, jokers } = countTiles(concealedTiles);
        const bestPerPattern = [];

        for (const pat of PARLOR_CARD) {
            const insts = COMPILED_BY_PATTERN[pat.id];
            let best = null;
            for (let i = 0; i < insts.length; i++) {
                const res = scoreInstantiation(counts, jokers, exposedMelds, insts[i], false);
                if (!res) continue;
                if (!best || res.missing < best.missing ||
                    (res.missing === best.missing && res.jokersUsed < best.jokersUsed)) {
                    best = res;
                    if (best.missing === 0 && best.jokersUsed === 0) break;
                }
            }
            if (best) {
                // Re-score winning instantiation with detailed slots
                const detailed = scoreInstantiation(counts, jokers, exposedMelds, best.inst, true);
                bestPerPattern.push({
                    patternId: pat.id,
                    section: pat.section,
                    points: pat.points,
                    concealed: pat.concealed,
                    noJokers: !!pat.noJokers,
                    display: pat.display,
                    note: pat.note,
                    missing: detailed.missing,
                    matched: detailed.matched,
                    jokersUsed: detailed.jokersUsed,
                    jokerless: detailed.jokerless,
                    slots: detailed.slots,
                    neededCodes: detailed.neededCodes
                });
            }
        }

        bestPerPattern.sort((a, b) => {
            if (a.missing !== b.missing) return a.missing - b.missing;
            if (a.points !== b.points) return b.points - a.points;
            return a.jokersUsed - b.jokersUsed;
        });

        return limit ? bestPerPattern.slice(0, limit) : bestPerPattern;
    }

    /**
     * Evaluate one specific pinned pattern ID to get its best live instantiation.
     */
    function evaluateSpecificPattern(patternId, concealedTiles, exposedMelds) {
        const insts = COMPILED_BY_PATTERN[patternId];
        if (!insts) return null;
        const { counts, jokers } = countTiles(concealedTiles);
        let best = null;
        for (const inst of insts) {
            const res = scoreInstantiation(counts, jokers, exposedMelds, inst, false);
            if (!res) continue;
            if (!best || res.missing < best.missing ||
                (res.missing === best.missing && res.jokersUsed < best.jokersUsed)) {
                best = res;
            }
        }
        if (!best) return null;
        const detailed = scoreInstantiation(counts, jokers, exposedMelds, best.inst, true);
        const pat = best.inst.pattern;
        return {
            patternId: pat.id,
            section: pat.section,
            points: pat.points,
            concealed: pat.concealed,
            display: pat.display,
            note: pat.note,
            missing: detailed.missing,
            matched: detailed.matched,
            jokersUsed: detailed.jokersUsed,
            jokerless: detailed.jokerless,
            slots: detailed.slots,
            neededCodes: detailed.neededCodes
        };
    }

    /**
     * Check if (concealedTiles + exposedMelds) is a 100% legal 14-tile American Mahjong!
     */
    function checkMahjong(concealedTiles, exposedMelds) {
        const exposedCount = (exposedMelds || []).reduce((s, m) => s + m.count, 0);
        if (concealedTiles.length + exposedCount !== 14) return null;

        const { counts, jokers } = countTiles(concealedTiles);
        let bestWin = null;
        for (const inst of COMPILED_INSTANTIATIONS) {
            const res = scoreInstantiation(counts, jokers, exposedMelds, inst, false);
            if (res && res.missing === 0) {
                const pat = inst.pattern;
                const bonus = (res.jokerless && !pat.noJokers) ? 10 : 0;
                const effectivePts = pat.points + bonus;
                if (!bestWin || effectivePts > bestWin.effectivePts) {
                    const detailed = scoreInstantiation(counts, jokers, exposedMelds, inst, true);
                    bestWin = {
                        patternId: pat.id,
                        section: pat.section,
                        points: pat.points,
                        jokerlessBonus: bonus,
                        effectivePts,
                        concealed: pat.concealed,
                        display: pat.display,
                        note: pat.note,
                        jokersUsed: detailed.jokersUsed,
                        jokerless: detailed.jokerless,
                        slots: detailed.slots
                    };
                }
            }
        }
        return bestWin;
    }

    /**
     * Determine all legal claims a player can make on a discarded tile.
     * Rules:
     * - Jokers CANNOT be called when discarded.
     * - Mahjong: allowed if adding discardTile completes ANY valid 14-tile card hand (even Concealed hands!).
     * - Exposure (Pong=3, Kong=4, Quint=5, Sextet=6): allowed if player holds >= 1 natural or joker tiles
     *   such that (1 discard + N-1 from hand, with >= 0 jokers, total = N >= 3) AND there exists at least one
     *   open (non-concealed) card instantiation compatible with existing exposures + this new exposure!
     */
    function getLegalClaims(concealedTiles, exposedMelds, discardTile) {
        const claims = [];
        if (!discardTile || discardTile.code === 'JK' || discardTile.code === 'BL') return claims;

        // 1. Check Mahjong claim on discard
        const withDiscard = concealedTiles.concat([discardTile]);
        const win = checkMahjong(withDiscard, exposedMelds);
        if (win) {
            claims.push({
                type: 'mahjong',
                label: 'MAHJONG!',
                count: 1,
                patternIds: [win.patternId],
                win
            });
        }

        // 2. Check Exposure claims (Pong=3, Kong=4, Quint=5)
        const matchingNaturals = concealedTiles.filter(t => t.code === discardTile.code);
        const jokers = concealedTiles.filter(t => t.code === 'JK');
        const maxPossible = 1 + matchingNaturals.length + jokers.length;

        const meldNames = { 3: 'Pong', 4: 'Kong', 5: 'Quint' };
        for (const size of [3, 4, 5]) {
            if (size > maxPossible) continue;
            // Must leave at least 1 tile to discard after exposing (concealedTiles.length - (size - 1) >= 1)
            if (concealedTiles.length - (size - 1) < 1) continue;

            // Collect all OPEN card pattern IDs that support this exposure alongside existing exposures
            const hypotheticalMeld = { code: discardTile.code, count: size, tiles: [] };
            const nextExposed = (exposedMelds || []).concat([hypotheticalMeld]);
            const supportedPatterns = new Set();
            for (const inst of COMPILED_INSTANTIATIONS) {
                if (inst.pattern.concealed) continue;
                if (supportedPatterns.has(inst.patternId)) continue;
                if (matchExposedMeldsToInst(nextExposed, inst)) {
                    supportedPatterns.add(inst.patternId);
                }
            }
            if (supportedPatterns.size === 0) continue;

            // Prefer using as many natural tiles as possible
            const neededFromHand = size - 1;
            const natUse = Math.min(matchingNaturals.length, neededFromHand);
            const jkrUse = neededFromHand - natUse;
            claims.push({
                type: meldNames[size].toLowerCase(),
                label: `${meldNames[size]} (${size}× ${shortTileLabel(discardTile.code)})`,
                code: discardTile.code,
                count: size,
                naturalsUsed: natUse,
                jokersUsed: jkrUse,
                patternIds: Array.from(supportedPatterns)
            });
        }

        return claims;
    }

    /**
     * Find legal Joker Exchanges available to the active player (during their discard phase).
     * If ANY player has an exposed meld containing at least one Joker, and the active player holds
     * a natural tile of that meld's `code`, they may swap their natural tile for the exposed Joker!
     */
    function getLegalJokerSwaps(playerHand, allPlayers) {
        const swaps = [];
        const handByCode = {};
        for (const t of playerHand) {
            if (t.code !== 'JK' && !handByCode[t.code]) {
                handByCode[t.code] = t;
            }
        }
        for (let pIdx = 0; pIdx < allPlayers.length; pIdx++) {
            const p = allPlayers[pIdx];
            for (let mIdx = 0; mIdx < p.exposed.length; mIdx++) {
                const meld = p.exposed[mIdx];
                const hasJoker = meld.tiles.some(t => t.code === 'JK');
                if (hasJoker && handByCode[meld.code]) {
                    swaps.push({
                        targetSeat: pIdx,
                        targetName: p.name,
                        meldIndex: mIdx,
                        naturalTileUid: handByCode[meld.code].uid,
                        naturalCode: meld.code
                    });
                }
            }
        }
        return swaps;
    }

    // =========================================================================
    // 5. CHARLESTON STEP SEQUENCES (4P Full, 3P Adapted, 2P Adapted, Quick)
    // =========================================================================
    function buildCharlestonSteps(seatCount, mode) {
        if (mode === 'off') return [];
        if (mode === 'quick') {
            if (seatCount === 2) return [{ id: 'q1', dir: 'across', label: 'Quick Pass Across (3 tiles)', allowBlind: false }];
            return [
                { id: 'q1', dir: 'right', label: 'Quick Pass Right (3 tiles)', allowBlind: false },
                { id: 'q2', dir: 'left', label: 'Quick Pass Left (3 tiles)', allowBlind: false }
            ];
        }
        // Full authentic Charleston (adapted cleanly for 2P / 3P / 4P)
        if (seatCount === 4) {
            return [
                { id: 'c1_right', round: 1, dir: 'right', label: '1st Charleston — Pass Right', allowBlind: false },
                { id: 'c1_across', round: 1, dir: 'across', label: '1st Charleston — Pass Across', allowBlind: false },
                { id: 'c1_left', round: 1, dir: 'left', label: '1st Charleston — Pass Left (Blind Allowed)', allowBlind: true },
                { id: 'c_vote', type: 'vote', label: 'Vote: Continue to 2nd Charleston?' },
                { id: 'c2_left', round: 2, dir: 'left', label: '2nd Charleston — Pass Left', allowBlind: false },
                { id: 'c2_across', round: 2, dir: 'across', label: '2nd Charleston — Pass Across', allowBlind: false },
                { id: 'c2_right', round: 2, dir: 'right', label: '2nd Charleston — Pass Right (Blind Allowed)', allowBlind: true },
                { id: 'courtesy', type: 'courtesy', dir: 'across', label: 'Courtesy Pass (0–3 tiles Across)' }
            ];
        }
        if (seatCount === 3) {
            return [
                { id: 'c1_right', round: 1, dir: 'right', label: '1st Charleston — Pass Right', allowBlind: false },
                { id: 'c1_left', round: 1, dir: 'left', label: '1st Charleston — Pass Left (Blind Allowed)', allowBlind: true },
                { id: 'c_vote', type: 'vote', label: 'Vote: Continue to 2nd Charleston?' },
                { id: 'c2_left', round: 2, dir: 'left', label: '2nd Charleston — Pass Left', allowBlind: false },
                { id: 'c2_right', round: 2, dir: 'right', label: '2nd Charleston — Pass Right (Blind Allowed)', allowBlind: true }
            ];
        }
        // 2-player table
        return [
            { id: 'c1_across', round: 1, dir: 'across', label: '1st Charleston — Pass Across', allowBlind: false },
            { id: 'c_vote', type: 'vote', label: 'Vote: 2nd Pass Across?' },
            { id: 'c2_across', round: 2, dir: 'across', label: '2nd Charleston — Pass Across (Blind Allowed)', allowBlind: true },
            { id: 'courtesy', type: 'courtesy', dir: 'across', label: 'Courtesy Pass (0–3 tiles Across)' }
        ];
    }

    function passTargetSeat(fromSeat, dir, seatCount) {
        if (seatCount === 2) return (fromSeat + 1) % 2;
        if (dir === 'right') return (fromSeat + 1) % seatCount;
        if (dir === 'left') return (fromSeat + seatCount - 1) % seatCount;
        if (dir === 'across') return (fromSeat + Math.floor(seatCount / 2)) % seatCount;
        return (fromSeat + 1) % seatCount;
    }

    // =========================================================================
    // 6. STRICTLY FAIR 3-TIER AI BOT (Easy / Normal / Hard — ZERO Cheating!)
    //    NEVER peeks at the hidden wall or opponent concealed hands.
    //    Uses ONLY its own rack + public discards + public exposures.
    // =========================================================================
    const MahjBot = {
        getTotalInDeck(code) {
            if (code === 'FL' || code === 'JK') return 8;
            return 4;
        },

        buildVisibleCounts(hand, publicDiscards, allExposed) {
            const visible = {};
            for (const d of (publicDiscards || [])) {
                if (d && d.tile) visible[d.tile.code] = (visible[d.tile.code] || 0) + 1;
            }
            for (const exList of (allExposed || [])) {
                for (const m of (exList || [])) {
                    for (const t of (m.tiles || [])) {
                        visible[t.code] = (visible[t.code] || 0) + 1;
                    }
                }
            }
            const seenTotal = Object.assign({}, visible);
            for (const t of (hand || [])) {
                seenTotal[t.code] = (seenTotal[t.code] || 0) + 1;
            }
            return { visible, seenTotal };
        },

        /**
         * Live-viability evaluator (used by Hard bot):
         * Scores all card instantiations factoring in exact remaining UNSEEN tiles
         * on the table (eliminates mathematically dead lines & prioritizes high-outs live lines!).
         */
        evaluateLiveHands(hand, exposed, publicDiscards, allExposed, limit) {
            const { counts, jokers } = countTiles(hand);
            const { seenTotal } = this.buildVisibleCounts(hand, publicDiscards, allExposed);
            const unseenJokers = Math.max(0, 8 - (seenTotal['JK'] || 0));

            const bestPerPattern = [];
            for (const pat of PARLOR_CARD) {
                const insts = COMPILED_BY_PATTERN[pat.id];
                let bestRes = null;
                let bestScore = -1e9;

                for (let i = 0; i < insts.length; i++) {
                    const baseRes = scoreInstantiation(counts, jokers, exposed, insts[i], false);
                    if (!baseRes) continue;
                    // Quick prune: don't detail-score awful instantiations if we already have much better
                    if (bestRes && baseRes.missing > bestRes.missing + 2) continue;

                    const det = scoreInstantiation(counts, jokers, exposed, insts[i], true);
                    // Check live-tile feasibility against public table counts!
                    let dead = false;
                    let jokerDemand = 0;
                    let liveOuts = 0;
                    const seenNeedCode = new Set();

                    for (const s of det.slots) {
                        if (s.missing <= 0) continue;
                        const maxCopies = this.getTotalInDeck(s.code);
                        const unseenNat = Math.max(0, maxCopies - (seenTotal[s.code] || 0));
                        if (!s.jokerAllowed) {
                            if (unseenNat < s.missing) {
                                dead = true;
                                break;
                            }
                        } else {
                            if (unseenNat < s.missing) {
                                jokerDemand += (s.missing - unseenNat);
                            }
                        }
                        if (!seenNeedCode.has(s.code)) {
                            seenNeedCode.add(s.code);
                            liveOuts += unseenNat;
                        }
                    }
                    if (!dead && jokerDemand > unseenJokers) dead = true;
                    if (dead) continue;

                    // Add unseen joker outs if any missing slot accepts Jokers
                    const anyJokerNeed = det.slots.some(s => s.missing > 0 && s.jokerAllowed);
                    if (anyJokerNeed) liveOuts += unseenJokers;

                    // Composite tournament win-speed score
                    const score = (14 - det.missing) * 120
                        + Math.min(liveOuts, 36) * 4.5
                        + (pat.concealed ? -18 : 12)
                        + pat.points * 0.25
                        - (det.jokersUsed * 1.5);

                    if (score > bestScore) {
                        bestScore = score;
                        bestRes = {
                            patternId: pat.id,
                            section: pat.section,
                            points: pat.points,
                            concealed: pat.concealed,
                            missing: det.missing,
                            liveOuts,
                            liveScore: score,
                            slots: det.slots,
                            neededCodes: det.neededCodes
                        };
                    }
                }
                if (bestRes) bestPerPattern.push(bestRes);
            }

            bestPerPattern.sort((a, b) => b.liveScore - a.liveScore);
            return limit ? bestPerPattern.slice(0, limit) : bestPerPattern;
        },

        /**
         * Defensive danger estimator (Hard bot):
         * Estimates how risky it is to discard `code` based ONLY on opponents' public exposures.
         */
        estimateDiscardDanger(code, mySeat, allExposed) {
            if (!allExposed || code === 'JK' || code === 'BL') return 0;
            let danger = 0;
            for (let s = 0; s < allExposed.length; s++) {
                if (s === mySeat) continue;
                const ex = allExposed[s] || [];
                if (ex.length === 0) continue;
                const threat = ex.length >= 2 ? 2.4 : 1.0; // 2+ exposures = opponent is very close!
                for (const meld of ex) {
                    if (meld.code === code) {
                        danger += 12 * threat; // Could feed a Kong/Quint or Mahjong!
                    } else if (code.length === 2 && meld.code.length === 2 &&
                        SUITS.includes(code[1]) && SUITS.includes(meld.code[1])) {
                        const n1 = parseInt(code[0], 10);
                        const n2 = parseInt(meld.code[0], 10);
                        if (code[1] === meld.code[1] && Math.abs(n1 - n2) <= 2) {
                            danger += 5 * threat; // Same suit nearby number (run / even / odd)
                        } else if (n1 === n2) {
                            danger += 4 * threat; // Same like-number across suits
                        }
                    } else if (code === 'FL' && meld.code === 'FL') {
                        danger += 8 * threat;
                    } else if (DRAGONS.includes(code) && meld.code.length === 2 && SUIT_DRAGON[meld.code[1]] === code) {
                        danger += 6 * threat; // Matching dragon for opponent's exposed suit!
                    }
                }
            }
            return danger;
        },

        /**
         * Score every tile in the bot's hand by how strongly it supports top candidate hands.
         * Lower utility = better candidate to pass or discard.
         */
        scoreHandTiles(hand, exposed, publicDiscards, allExposed, difficulty) {
            const diff = difficulty || 'normal';
            const topHands = (diff === 'hard')
                ? this.evaluateLiveHands(hand, exposed, publicDiscards, allExposed, 6)
                : evaluateBestHands(hand, exposed, diff === 'easy' ? 2 : 5);

            const { visible } = this.buildVisibleCounts(hand, publicDiscards, allExposed);

            const utility = {};
            const codeCountInHand = {};
            for (const t of hand) codeCountInHand[t.code] = (codeCountInHand[t.code] || 0) + 1;

            for (const t of hand) {
                if (t.code === 'JK') {
                    utility[t.uid] = 10000; // Never discard a Joker
                    continue;
                }
                if (t.code === 'BL') {
                    utility[t.uid] = 8500; // Keep Blank to swap for any needed discard!
                    continue;
                }
                let score = 0;
                topHands.forEach((h, rank) => {
                    const weight = (rank === 0 ? 14 : (rank === 1 ? 6 : 2.5)) / Math.max(1, h.missing);
                    let neededTotal = 0;
                    for (const s of h.slots) {
                        if (!s.exposed && s.code === t.code) neededTotal += s.count;
                    }
                    if (neededTotal > 0) {
                        const have = codeCountInHand[t.code] || 0;
                        score += weight * (have <= neededTotal ? 3.2 : 0.5);
                    }
                });
                if (t.code === 'FL') score += 1.5;
                if ((codeCountInHand[t.code] || 0) >= 2) score += 1.0;
                if (diff !== 'easy') {
                    const deadSeen = visible[t.code] || 0;
                    score -= deadSeen * 0.35;
                }
                utility[t.uid] = score;
            }
            return { utility, topHands };
        },

        chooseCharlestonPass(hand, difficulty) {
            const diff = difficulty || 'normal';
            const passable = hand.filter(t => t.code !== 'JK' && t.code !== 'BL');
            if (diff === 'easy') {
                // Casual pass: basic top-2 hand check with slight noise
                const { utility } = this.scoreHandTiles(hand, [], [], [], 'easy');
                passable.sort((a, b) => (utility[a.uid] || 0) - (utility[b.uid] || 0));
                return passable.slice(0, 3).map(t => t.uid);
            }
            if (diff === 'hard') {
                // Iteratively peel off the 3 tiles whose removal leaves the highest multi-line live hand score!
                const chosen = [];
                let remHand = hand.slice();
                for (let step = 0; step < 3; step++) {
                    const seenCodes = new Set();
                    let bestUid = null;
                    let bestKeepScore = -1e9;
                    for (const t of remHand) {
                        if (t.code === 'JK' || t.code === 'BL') continue;
                        if (seenCodes.has(t.code)) continue;
                        seenCodes.add(t.code);
                        const trial = remHand.filter(x => x.uid !== t.uid);
                        const top = this.evaluateLiveHands(trial, [], [], [], 3);
                        const keepScore = (top[0] ? top[0].liveScore : 0)
                            + (top[1] ? top[1].liveScore * 0.35 : 0)
                            + (top[2] ? top[2].liveScore * 0.15 : 0);
                        if (keepScore > bestKeepScore) {
                            bestKeepScore = keepScore;
                            bestUid = t.uid;
                        }
                    }
                    if (!bestUid) break;
                    chosen.push(bestUid);
                    remHand = remHand.filter(x => x.uid !== bestUid);
                }
                return chosen;
            }
            const { utility } = this.scoreHandTiles(hand, [], [], [], 'normal');
            passable.sort((a, b) => (utility[a.uid] || 0) - (utility[b.uid] || 0));
            return passable.slice(0, 3).map(t => t.uid);
        },

        chooseCharlestonVote(hand, difficulty) {
            const top = (difficulty === 'hard')
                ? this.evaluateLiveHands(hand, [], [], [], 1)[0]
                : evaluateBestHands(hand, [], 1)[0];
            if (difficulty === 'hard') return !top || top.missing >= 5;
            return !top || top.missing >= 6;
        },

        chooseCourtesyCount(hand, difficulty) {
            const top = (difficulty === 'hard')
                ? this.evaluateLiveHands(hand, [], [], [], 1)[0]
                : evaluateBestHands(hand, [], 1)[0];
            if (!top) return 2;
            if (difficulty === 'hard') {
                if (top.missing <= 4) return 0;
                if (top.missing <= 5) return 1;
                if (top.missing <= 7) return 2;
                return 3;
            }
            if (top.missing <= 4) return 0;
            if (top.missing <= 6) return 1;
            return 2;
        },

        chooseDiscard(hand, exposed, publicDiscards, allExposed, difficulty, mySeat) {
            const diff = difficulty || 'normal';

            // HARD BOT: Exact 1-ply lookahead over every unique discard + live-tile probability + defensive reading!
            if (diff === 'hard') {
                const seenCodes = new Set();
                let bestUid = hand[0].uid;
                let bestScore = -1e12;
                const myTopNow = this.evaluateLiveHands(hand, exposed, publicDiscards, allExposed, 1)[0];
                const amReadySoon = myTopNow && myTopNow.missing <= 2;

                for (const t of hand) {
                    if (seenCodes.has(t.code)) continue;
                    seenCodes.add(t.code);

                    const simHand = hand.filter(x => x.uid !== t.uid);
                    const top = this.evaluateLiveHands(simHand, exposed, publicDiscards, allExposed, 3);
                    const primary = top[0] ? top[0].liveScore : -500;
                    const backup = top[1] ? top[1].liveScore * 0.25 : 0;

                    let score = primary + backup;
                    // Never discard Jokers or Blanks unless literally no other choice
                    if (t.code === 'JK') score -= 50000;
                    if (t.code === 'BL') score -= 25000;

                    // Defensive play: avoid feeding opponents' visible exposures (relaxed slightly if we're 1 away!)
                    const danger = this.estimateDiscardDanger(t.code, mySeat, allExposed);
                    score -= amReadySoon ? (danger * 0.6) : (danger * 2.2);

                    if (score > bestScore) {
                        bestScore = score;
                        bestUid = t.uid;
                    }
                }
                return bestUid;
            }

            const { utility } = this.scoreHandTiles(hand, exposed, publicDiscards, allExposed, diff);
            const candidates = hand.slice().sort((a, b) => (utility[a.uid] || 0) - (utility[b.uid] || 0));
            return candidates[0].uid;
        },

        chooseBlankSwap(hand, exposed, publicDiscards, allExposed, difficulty) {
            const blankInHand = hand.find(t => t.code === 'BL');
            if (!blankInHand || !publicDiscards || publicDiscards.length === 0) return null;

            const diff = difficulty || 'normal';
            if (diff === 'easy') return null; // Easy bot doesn't actively hunt Blank swaps

            if (diff === 'hard') {
                // Test EVERY unique non-Blank/non-Joker tile in the discard pile and pick the single best live swap!
                const baseTop = this.evaluateLiveHands(hand, exposed, publicDiscards, allExposed, 1)[0];
                const baseScore = baseTop ? baseTop.liveScore : -1e9;
                const baseMissing = baseTop ? baseTop.missing : 14;

                let bestIdx = -1;
                let bestGainScore = baseScore;
                const testedCodes = new Set();

                for (let idx = 0; idx < publicDiscards.length; idx++) {
                    const dt = publicDiscards[idx] && publicDiscards[idx].tile;
                    if (!dt || dt.code === 'BL' || dt.code === 'JK') continue;
                    if (testedCodes.has(dt.code)) continue;
                    testedCodes.add(dt.code);

                    const simHand = hand.map(x => x.uid === blankInHand.uid ? dt : x);
                    if (checkMahjong(simHand, exposed)) {
                        return { discardIndex: idx, blankTileUid: blankInHand.uid }; // Immediate Mahjong!
                    }
                    const topAfter = this.evaluateLiveHands(simHand, exposed, publicDiscards, allExposed, 1)[0];
                    if (topAfter && topAfter.missing < baseMissing && topAfter.liveScore > bestGainScore + 40) {
                        // Only burn a Blank early if it's a huge live jump or we're close (<= 4 away after swap)
                        if (topAfter.missing <= 4 || baseMissing - topAfter.missing >= 1) {
                            bestGainScore = topAfter.liveScore;
                            bestIdx = idx;
                        }
                    }
                }
                return bestIdx !== -1 ? { discardIndex: bestIdx, blankTileUid: blankInHand.uid } : null;
            }

            // Normal bot: grab first discard matching #1 needed code
            const topBefore = evaluateBestHands(hand, exposed, 1)[0];
            if (topBefore && topBefore.neededCodes && topBefore.neededCodes.length > 0) {
                const needSet = new Set(topBefore.neededCodes);
                const matchIdx = publicDiscards.findIndex(d => d.tile && d.tile.code !== 'BL' && d.tile.code !== 'JK' && needSet.has(d.tile.code));
                if (matchIdx !== -1) return { discardIndex: matchIdx, blankTileUid: blankInHand.uid };
            }
            return null;
        },

        chooseClaim(hand, exposed, discardTile, legalClaims, publicDiscards, allExposed, difficulty, mySeat) {
            if (!legalClaims || legalClaims.length === 0) return { type: 'pass' };
            // Every bot ALWAYS claims Mahjong!
            const mj = legalClaims.find(c => c.type === 'mahjong');
            if (mj) return { type: 'mahjong' };

            const diff = difficulty || 'normal';

            // HARD BOT: Exact live-viability + post-discard lookahead for every legal exposure!
            if (diff === 'hard') {
                const beforeLive = this.evaluateLiveHands(hand, exposed, publicDiscards, allExposed, 1)[0];
                const beforeMissing = beforeLive ? beforeLive.missing : 14;
                const beforeScore = beforeLive ? beforeLive.liveScore : -1e9;

                let bestClaim = null;
                let bestAfterScore = beforeScore;

                for (const c of legalClaims) {
                    if (c.type === 'mahjong') continue;
                    const simHand = hand.slice();
                    let natRem = c.naturalsUsed;
                    let jkrRem = c.jokersUsed;
                    const usedTiles = [discardTile];
                    for (let i = simHand.length - 1; i >= 0; i--) {
                        if (natRem > 0 && simHand[i].code === c.code) {
                            usedTiles.push(simHand.splice(i, 1)[0]);
                            natRem--;
                        } else if (jkrRem > 0 && simHand[i].code === 'JK') {
                            usedTiles.push(simHand.splice(i, 1)[0]);
                            jkrRem--;
                        }
                    }
                    const simExposed = exposed.concat([{ code: c.code, count: c.count, tiles: usedTiles }]);
                    // Simulate best discard after exposing to evaluate true resulting 13-tile state!
                    const afterLive = this.evaluateLiveHands(simHand, simExposed, publicDiscards, allExposed, 1)[0];
                    if (!afterLive) continue; // Dead or blocked exposure — NEVER claim!

                    // Claim whenever it strictly improves distance to a LIVE, winnable hand (and isn't overly early with weak outs)
                    const strongProgress = afterLive.missing < beforeMissing &&
                        (afterLive.missing <= 5 || (afterLive.missing <= 6 && afterLive.liveOuts >= 12));
                    const alreadyExposedAdvance = exposed.length > 0 && afterLive.missing <= beforeMissing && afterLive.liveScore > beforeScore + 30;

                    if ((strongProgress || alreadyExposedAdvance) && afterLive.liveScore > bestAfterScore) {
                        bestAfterScore = afterLive.liveScore;
                        bestClaim = c;
                    }
                }
                return bestClaim ? { type: bestClaim.type } : { type: 'pass' };
            }

            // EASY / NORMAL BOT
            const beforeBest = evaluateBestHands(hand, exposed, 1)[0];
            const beforeMissing = beforeBest ? beforeBest.missing : 14;
            const maxCommitDist = (diff === 'easy') ? 2 : 4;

            let bestClaim = null;
            let bestAfterMissing = beforeMissing;

            for (const c of legalClaims) {
                if (c.type === 'mahjong') continue;
                const simHand = hand.slice();
                let natRem = c.naturalsUsed;
                let jkrRem = c.jokersUsed;
                const usedTiles = [discardTile];
                for (let i = simHand.length - 1; i >= 0; i--) {
                    if (natRem > 0 && simHand[i].code === c.code) {
                        usedTiles.push(simHand.splice(i, 1)[0]);
                        natRem--;
                    } else if (jkrRem > 0 && simHand[i].code === 'JK') {
                        usedTiles.push(simHand.splice(i, 1)[0]);
                        jkrRem--;
                    }
                }
                const simExposed = exposed.concat([{ code: c.code, count: c.count, tiles: usedTiles }]);
                const afterBest = evaluateBestHands(simHand, simExposed, 1)[0];
                if (afterBest && afterBest.missing < bestAfterMissing && afterBest.missing <= maxCommitDist) {
                    bestAfterMissing = afterBest.missing;
                    bestClaim = c;
                }
            }

            return bestClaim ? { type: bestClaim.type } : { type: 'pass' };
        }
    };

    // =========================================================================
    // 7. FULL GAME STATE MACHINE (Shared Server & Local Solo)
    // =========================================================================
    const WIND_NAMES = ['East', 'South', 'West', 'North'];
    const BOT_NAMES = ['Clara (Bot)', 'Arthur (Bot)', 'Evelyn (Bot)', 'Mei (Bot)'];

    class MahjGame {
        /**
         * @param {Object} opts
         * @param {Array} opts.players - [{ id, name, isBot }] (length 2, 3, or 4)
         * @param {string} [opts.charlestonMode='full'] - 'full' | 'quick' | 'off'
         * @param {number} [opts.roundNumber=1]
         * @param {number} [opts.dealerSeat] - optional explicit East seat; if omitted on round 1, chosen via CSPRNG
         * @param {Object} [opts.scores] - carryover scores by player.id
         * @param {string} [opts.seed] - optional explicit seed (for deterministic testing)
         */
        constructor(opts) {
            const players = opts.players || [];
            if (players.length < 2 || players.length > 4) {
                throw new Error('MahjGame requires 2, 3, or 4 seats.');
            }
            this.seatCount = players.length;
            this.charlestonMode = opts.charlestonMode || 'full';
            this.holdTimerMode = ['30s', 'off', '12s'].includes(opts.holdTimerMode) ? opts.holdTimerMode : '30s';
            this.assistMode = (opts.assistMode === 'pro') ? 'pro' : 'beginner';
            this.botDifficulty = ['easy', 'normal', 'hard'].includes(opts.botDifficulty) ? opts.botDifficulty : 'normal';
            this.blankCount = [0, 2, 4, 6].includes(Number(opts.blankCount)) ? Number(opts.blankCount) : 0;
            this.roundNumber = opts.roundNumber || 1;
            this.scores = Object.assign({}, opts.scores || {});
            for (const p of players) {
                if (typeof this.scores[p.id] !== 'number') this.scores[p.id] = 0;
            }

            // Pure Cryptographic Unbiased Shuffle
            const shuffle = createFairShuffle(opts.seed, this.blankCount);
            this.seed = shuffle.seed;
            this.commitmentHash = shuffle.commitmentHash;
            this.initialWallOrder = shuffle.wall.map(t => ({ uid: t.uid, code: t.code }));
            this.wall = shuffle.wall.slice(); // Live wall; draw strictly from wall.shift()

            // Fair unbiased dealer selection on Round 1, counterclockwise rotation thereafter
            this.dealerSeat = (typeof opts.dealerSeat === 'number')
                ? (opts.dealerSeat % this.seatCount)
                : shuffle.rng.nextInt(this.seatCount);

            this.players = players.map((p, seat) => ({
                id: p.id,
                name: p.name,
                isBot: !!p.isBot,
                originalHuman: !p.isBot,
                connected: p.isBot ? true : (p.connected !== false),
                seat,
                wind: WIND_NAMES[(seat - this.dealerSeat + this.seatCount) % this.seatCount],
                hand: [],
                exposed: [],
                pinnedPatternId: null
            }));

            // Deal: East gets 14 tiles, everyone else gets 13 tiles
            for (let s = 0; s < this.seatCount; s++) {
                const count = (s === this.dealerSeat) ? 14 : 13;
                this.players[s].hand = sortTiles(this.wall.splice(0, count), 'suit');
            }

            this.discards = []; // [{ seat, tile, turn }]
            this.turnNumber = 1;
            this.currentTurn = this.dealerSeat;
            this.lastDrawnUid = null;
            this.actionLog = [];
            this.winner = null; // Set when round finishes
            this.wallGame = false;
            this.roundScoreDelta = {};

            // Claim window & manual Hold state
            this.pendingDiscard = null; // { seat, tile, eligible, responses, openedAt, heldBy, heldAt }
            this.tableHold = null;      // { seat, name, heldAt } when a player pauses table to think

            // Charleston setup
            this.charlestonSteps = buildCharlestonSteps(this.seatCount, this.charlestonMode);
            this.charlestonIdx = 0;
            this.charlestonSubmissions = {}; // seat -> { tileUids, blindCount } or vote bool or courtesy { count, tileUids }
            this.charlestonLastReceived = {}; // seat -> [tileUids] (for blind pass eligibility & highlight)

            if (this.charlestonSteps.length > 0) {
                this.phase = 'charleston';
                this.log(`Round ${this.roundNumber} dealt (${this.seatCount} seats). ${this.players[this.dealerSeat].name} is East. Charleston begins!`);
            } else {
                this.phase = 'play_discard'; // East starts with 14 tiles and discards first!
                this.log(`Round ${this.roundNumber} dealt. ${this.players[this.dealerSeat].name} (East) starts with 14 tiles.`);
            }
        }

        log(msg) {
            this.actionLog.push({ ts: Date.now(), msg });
            if (this.actionLog.length > 40) this.actionLog.shift();
        }

        getSeatByPlayerId(playerId) {
            return this.players.findIndex(p => p.id === playerId);
        }

        getCurrentCharlestonStep() {
            if (this.phase !== 'charleston') return null;
            return this.charlestonSteps[this.charlestonIdx] || null;
        }

        // ─── CHARLESTON ACTIONS ─────────────────────────────────────────────
        submitCharlestonPass(seat, tileUids, blindCount) {
            if (this.phase !== 'charleston') return { ok: false, error: 'Not in Charleston phase.' };
            const step = this.getCurrentCharlestonStep();
            if (!step || step.type) return { ok: false, error: 'Current step is not a tile pass.' };
            if (this.charlestonSubmissions[seat]) return { ok: false, error: 'Already submitted.' };

            const player = this.players[seat];
            const bCount = (step.allowBlind && Number.isInteger(blindCount)) ? Math.max(0, Math.min(3, blindCount)) : 0;
            const needExplicit = 3 - bCount;

            if (!Array.isArray(tileUids) || tileUids.length !== needExplicit) {
                return { ok: false, error: `Select ${needExplicit} tile(s) to pass.` };
            }
            const unique = new Set(tileUids);
            if (unique.size !== tileUids.length) return { ok: false, error: 'Duplicate tile selected.' };

            const selectedTiles = [];
            for (const uid of tileUids) {
                const t = player.hand.find(x => x.uid === uid);
                if (!t) return { ok: false, error: 'Tile not in your hand.' };
                if (t.code === 'JK' || t.code === 'BL') return { ok: false, error: 'Jokers and Blanks cannot be passed in the Charleston!' };
                selectedTiles.push(t);
            }

            this.charlestonSubmissions[seat] = { tileUids: selectedTiles.map(t => t.uid), blindCount: bCount };

            if (Object.keys(this.charlestonSubmissions).length === this.seatCount) {
                this._resolveCharlestonPass(step);
            }
            return { ok: true };
        }

        _resolveCharlestonPass(step) {
            const incoming = {};
            for (let s = 0; s < this.seatCount; s++) incoming[s] = [];

            // First pass: remove explicit tiles from each sender
            const blindNeeds = {};
            for (let s = 0; s < this.seatCount; s++) {
                const sub = this.charlestonSubmissions[s];
                const target = passTargetSeat(s, step.dir, this.seatCount);
                const p = this.players[s];
                for (const uid of sub.tileUids) {
                    const idx = p.hand.findIndex(t => t.uid === uid);
                    if (idx !== -1) {
                        incoming[target].push(p.hand.splice(idx, 1)[0]);
                    }
                }
                blindNeeds[s] = sub.blindCount || 0;
            }

            // Second pass: resolve blind passes (pass-through received tiles directly without looking, never passing Jokers)
            for (let s = 0; s < this.seatCount; s++) {
                let b = blindNeeds[s];
                if (b > 0) {
                    const target = passTargetSeat(s, step.dir, this.seatCount);
                    const pool = incoming[s];
                    let moved = 0;
                    for (let i = pool.length - 1; i >= 0 && moved < b; i--) {
                        if (pool[i].code !== 'JK' && pool[i].code !== 'BL') {
                            incoming[target].push(pool.splice(i, 1)[0]);
                            moved++;
                        }
                    }
                    // If incoming had Jokers/Blanks so fewer than b passable tiles were available, take passable from sender's hand
                    while (moved < b) {
                        const fallbackIdx = this.players[s].hand.findIndex(t => t.code !== 'JK' && t.code !== 'BL');
                        if (fallbackIdx === -1) break;
                        incoming[target].push(this.players[s].hand.splice(fallbackIdx, 1)[0]);
                        moved++;
                    }
                }
            }

            // Deliver received tiles
            this.charlestonLastReceived = {};
            for (let s = 0; s < this.seatCount; s++) {
                this.charlestonLastReceived[s] = incoming[s].map(t => t.uid);
                this.players[s].hand = sortTiles(this.players[s].hand.concat(incoming[s]), 'suit');
            }

            this.log(`Completed ${step.label}.`);
            this.charlestonSubmissions = {};
            this.charlestonIdx++;
            this._advanceCharlestonOrStartPlay();
        }

        submitCharlestonVote(seat, agree) {
            if (this.phase !== 'charleston') return { ok: false, error: 'Not in Charleston phase.' };
            const step = this.getCurrentCharlestonStep();
            if (!step || step.type !== 'vote') return { ok: false, error: 'Not a vote step.' };
            if (typeof this.charlestonSubmissions[seat] === 'boolean') return { ok: false, error: 'Already voted.' };

            this.charlestonSubmissions[seat] = !!agree;

            if (Object.keys(this.charlestonSubmissions).length === this.seatCount) {
                const allAgree = Object.values(this.charlestonSubmissions).every(v => v === true);
                this.charlestonSubmissions = {};
                if (allAgree) {
                    this.log('All players agreed — starting 2nd Charleston!');
                    this.charlestonIdx++;
                } else {
                    this.log('2nd Charleston declined — skipping to Courtesy Pass.');
                    // Jump to courtesy step if present, else finish Charleston
                    const courtesyIdx = this.charlestonSteps.findIndex(st => st.type === 'courtesy');
                    this.charlestonIdx = (courtesyIdx !== -1) ? courtesyIdx : this.charlestonSteps.length;
                }
                this._advanceCharlestonOrStartPlay();
            }
            return { ok: true };
        }

        submitCourtesyPass(seat, tileUids) {
            if (this.phase !== 'charleston') return { ok: false, error: 'Not in Charleston phase.' };
            const step = this.getCurrentCharlestonStep();
            if (!step || step.type !== 'courtesy') return { ok: false, error: 'Not a courtesy pass.' };
            if (this.charlestonSubmissions[seat]) return { ok: false, error: 'Already submitted.' };

            if (!Array.isArray(tileUids) || tileUids.length > 3) {
                return { ok: false, error: 'Select 0 to 3 tiles for Courtesy Pass.' };
            }
            const player = this.players[seat];
            const unique = new Set(tileUids);
            if (unique.size !== tileUids.length) return { ok: false, error: 'Duplicate tile selected.' };
            for (const uid of tileUids) {
                const t = player.hand.find(x => x.uid === uid);
                if (!t) return { ok: false, error: 'Tile not in hand.' };
                if (t.code === 'JK' || t.code === 'BL') return { ok: false, error: 'Jokers and Blanks cannot be passed in Courtesy Pass!' };
            }

            this.charlestonSubmissions[seat] = { tileUids: tileUids.slice() };

            if (Object.keys(this.charlestonSubmissions).length === this.seatCount) {
                // Exchange mutually agreed minimum across pairs: (0<->2) & (1<->3) for 4P, or (0<->1) for 2P
                const pairs = this.seatCount === 4 ? [[0, 2], [1, 3]] : [[0, 1]];
                this.charlestonLastReceived = {};
                for (const [a, b] of pairs) {
                    const subA = this.charlestonSubmissions[a].tileUids;
                    const subB = this.charlestonSubmissions[b].tileUids;
                    const count = Math.min(subA.length, subB.length);
                    const toB = [];
                    const toA = [];
                    for (let i = 0; i < count; i++) {
                        const idxA = this.players[a].hand.findIndex(t => t.uid === subA[i]);
                        if (idxA !== -1) toB.push(this.players[a].hand.splice(idxA, 1)[0]);
                        const idxB = this.players[b].hand.findIndex(t => t.uid === subB[i]);
                        if (idxB !== -1) toA.push(this.players[b].hand.splice(idxB, 1)[0]);
                    }
                    this.players[a].hand = sortTiles(this.players[a].hand.concat(toA), 'suit');
                    this.players[b].hand = sortTiles(this.players[b].hand.concat(toB), 'suit');
                    this.charlestonLastReceived[a] = toA.map(t => t.uid);
                    this.charlestonLastReceived[b] = toB.map(t => t.uid);
                }
                this.log('Courtesy Pass complete!');
                this.charlestonSubmissions = {};
                this.charlestonIdx++;
                this._advanceCharlestonOrStartPlay();
            }
            return { ok: true };
        }

        _advanceCharlestonOrStartPlay() {
            if (this.charlestonIdx >= this.charlestonSteps.length) {
                this.phase = 'play_discard';
                this.currentTurn = this.dealerSeat;
                this.log(`Charleston finished! ${this.players[this.dealerSeat].name} (East) discards first.`);
            }
        }

        // ─── MAIN PLAY ACTIONS ──────────────────────────────────────────────
        drawTile(seat) {
            if (this.phase !== 'play_draw') return { ok: false, error: 'Not in draw phase.' };
            if (seat !== this.currentTurn) return { ok: false, error: 'Not your turn.' };
            if (this.tableHold && this.tableHold.seat === seat) this.tableHold = null;
            if (this.wall.length === 0) {
                this._finishWallGame();
                return { ok: true, wallGame: true };
            }
            const tile = this.wall.shift();
            this.players[seat].hand.push(tile);
            this.lastDrawnUid = tile.uid;
            this.phase = 'play_discard';
            this.log(`${this.players[seat].name} drew from the wall (${this.wall.length} tiles left).`);
            return { ok: true, tile };
        }

        swapJoker(seat, targetSeat, meldIndex, naturalTileUid) {
            if (this.phase !== 'play_discard') return { ok: false, error: 'You can only exchange a Joker on your turn before discarding.' };
            if (seat !== this.currentTurn) return { ok: false, error: 'Not your turn.' };
            const player = this.players[seat];
            const target = this.players[targetSeat];
            if (!target || !target.exposed[meldIndex]) return { ok: false, error: 'Invalid exposure target.' };

            const meld = target.exposed[meldIndex];
            const jokerIdx = meld.tiles.findIndex(t => t.code === 'JK');
            if (jokerIdx === -1) return { ok: false, error: 'No Joker in that exposure.' };

            const handIdx = naturalTileUid
                ? player.hand.findIndex(t => t.uid === naturalTileUid)
                : player.hand.findIndex(t => t.code === meld.code);
            if (handIdx === -1) return { ok: false, error: `You need a natural ${tileLabel(meld.code)} in your hand to swap for that Joker.` };
            const natTile = player.hand[handIdx];
            if (natTile.code !== meld.code) return { ok: false, error: `Requires ${tileLabel(meld.code)} to swap.` };

            // Execute swap
            const jokerTile = meld.tiles[jokerIdx];
            meld.tiles[jokerIdx] = natTile;
            player.hand[handIdx] = jokerTile;
            this.lastDrawnUid = jokerTile.uid;
            this.log(`${player.name} swapped ${tileLabel(natTile.code)} for ${target.name}'s exposed Joker!`);
            return { ok: true, jokerTile };
        }

        swapBlank(seat, discardIndex, blankTileUid) {
            if (this.phase !== 'play_discard') return { ok: false, error: 'You can only swap a Blank on your turn before discarding.' };
            if (seat !== this.currentTurn) return { ok: false, error: 'Not your turn.' };
            const player = this.players[seat];
            const disc = this.discards[discardIndex];
            if (!disc || !disc.tile) return { ok: false, error: 'Discard tile not found.' };
            if (disc.tile.code === 'BL' || disc.tile.code === 'JK') {
                return { ok: false, error: 'You cannot swap a Blank for another Blank or Joker.' };
            }
            const blankIdx = blankTileUid
                ? player.hand.findIndex(t => t.uid === blankTileUid && t.code === 'BL')
                : player.hand.findIndex(t => t.code === 'BL');
            if (blankIdx === -1) return { ok: false, error: 'You do not have a Blank tile in your rack.' };

            const blankTile = player.hand[blankIdx];
            const takenTile = disc.tile;
            disc.tile = blankTile; // Blank stays face-up dead in discard pile
            player.hand[blankIdx] = takenTile;
            this.lastDrawnUid = takenTile.uid;
            this.log(`${player.name} swapped a Blank for ${tileLabel(takenTile.code)} from the discard pile!`);
            return { ok: true, takenTile };
        }

        declareSelfMahjong(seat) {
            if (this.phase !== 'play_discard') return { ok: false, error: 'Can only declare self-pick Mahjong on your turn.' };
            if (seat !== this.currentTurn) return { ok: false, error: 'Not your turn.' };
            const player = this.players[seat];
            const win = checkMahjong(player.hand, player.exposed);
            if (!win) return { ok: false, error: 'Your hand does not match any valid 2026 Parlor Card line.' };

            this._finishWinner(seat, null, win, true);
            return { ok: true, win };
        }

        discardTile(seat, tileUid) {
            if (this.phase !== 'play_discard') return { ok: false, error: 'Not in discard phase.' };
            if (seat !== this.currentTurn) return { ok: false, error: 'Not your turn.' };
            if (this.tableHold && this.tableHold.seat === seat) this.tableHold = null;
            const player = this.players[seat];
            const idx = player.hand.findIndex(t => t.uid === tileUid);
            if (idx === -1) return { ok: false, error: 'Tile not in your hand.' };

            const tile = player.hand.splice(idx, 1)[0];
            this.lastDrawnUid = null;
            this.discards.push({ seat, tile, turn: this.turnNumber });
            this.log(`${player.name} discarded ${tileLabel(tile.code)}.`);

            // Check if any OTHER player has a legal claim on this discard
            const eligible = {};
            const openSeats = new Set();
            for (let s = 0; s < this.seatCount; s++) {
                if (s === seat) continue;
                const claims = getLegalClaims(this.players[s].hand, this.players[s].exposed, tile);
                if (claims.length > 0) {
                    eligible[s] = claims;
                    openSeats.add(s);
                } else if (this.assistMode === 'pro' && !this.players[s].isBot && tile.code !== 'JK' && tile.code !== 'BL') {
                    // In Pro/Competitive mode, ALWAYS open a neutral Call/Pass window for non-discarding humans
                    // so the game NEVER leaks or hints whether a discard completes a set!
                    openSeats.add(s);
                }
            }

            if (openSeats.size > 0) {
                this.phase = 'claim_window';
                this.pendingDiscard = {
                    seat,
                    tile,
                    eligible,
                    openSeats: Array.from(openSeats),
                    responses: {},
                    openedAt: Date.now(),
                    heldBy: null,
                    heldAt: null
                };
            } else {
                this._advanceTurnAfterNoClaim(seat);
            }
            return { ok: true, tile };
        }

        holdTable(seat) {
            if (this.phase === 'round_over') return { ok: false, error: 'Round is over.' };
            const p = this.players[seat];
            if (!p) return { ok: false, error: 'Invalid seat.' };

            if (this.phase === 'claim_window' && this.pendingDiscard) {
                this.pendingDiscard.heldBy = seat;
                this.pendingDiscard.heldAt = Date.now();
                this.log(`${p.name} called HOLD!${this.holdTimerMode === 'off' ? ' (No timer)' : ' (30s)'}`);
                return { ok: true, mode: 'claim_hold' };
            }

            this.tableHold = { seat, name: p.name, heldAt: Date.now() };
            this.log(`${p.name} called HOLD!${this.holdTimerMode === 'off' ? ' (No timer)' : ' (30s)'}`);
            return { ok: true, mode: 'table_hold' };
        }

        releaseHold(seat) {
            if (this.tableHold && (seat === null || this.tableHold.seat === seat)) {
                const who = this.tableHold.name;
                this.tableHold = null;
                this.log(`${who} released Hold.`);
                return { ok: true };
            }
            if (this.phase === 'claim_window' && this.pendingDiscard && this.pendingDiscard.heldBy !== null) {
                if (seat === null || this.pendingDiscard.heldBy === seat) {
                    this.pendingDiscard.heldBy = null;
                    this.pendingDiscard.heldAt = null;
                    this.pendingDiscard.openedAt = Date.now();
                    return { ok: true };
                }
            }
            return { ok: false, error: 'No active hold to release.' };
        }

        submitClaim(seat, claimType) {
            if (this.phase !== 'claim_window' || !this.pendingDiscard) {
                return { ok: false, error: 'No active claim window.' };
            }
            const openSeats = this.pendingDiscard.openSeats || Object.keys(this.pendingDiscard.eligible).map(Number);
            if (!openSeats.includes(seat)) return { ok: false, error: 'You cannot claim your own discard.' };
            if (this.pendingDiscard.responses[seat]) return { ok: false, error: 'Already responded.' };

            const eligibleClaims = this.pendingDiscard.eligible[seat] || [];
            if (claimType !== 'pass') {
                const match = eligibleClaims.find(c => c.type === claimType);
                if (!match) {
                    return { ok: false, error: `You do not have the matching tiles for a legal ${claimType.toUpperCase()} on ${tileLabel(this.pendingDiscard.tile.code)}.` };
                }
                this.pendingDiscard.responses[seat] = { type: claimType, claim: match };
            } else {
                this.pendingDiscard.responses[seat] = { type: 'pass' };
            }

            // Check if all open seats have responded
            const allResponded = openSeats.every(s => !!this.pendingDiscard.responses[s]);
            if (allResponded) {
                this._resolveClaimWindow();
            }
            return { ok: true };
        }

        forceExpireClaimWindow() {
            if (this.phase !== 'claim_window' || !this.pendingDiscard) return;
            const openSeats = this.pendingDiscard.openSeats || Object.keys(this.pendingDiscard.eligible).map(Number);
            for (const s of openSeats) {
                if (!this.pendingDiscard.responses[s]) {
                    this.pendingDiscard.responses[s] = { type: 'pass' };
                }
            }
            this._resolveClaimWindow();
        }

        _resolveClaimWindow() {
            const pd = this.pendingDiscard;
            this.pendingDiscard = null;

            // Priority order:
            // 1. Mahjong beats any Exposure.
            // 2. Tie-breaker: closest seat counterclockwise from discarder.
            const orderFromDiscarder = [];
            for (let offset = 1; offset < this.seatCount; offset++) {
                orderFromDiscarder.push((pd.seat + offset) % this.seatCount);
            }

            let winningSeat = null;
            let winningResp = null;

            // Check Mahjong first
            for (const s of orderFromDiscarder) {
                const r = pd.responses[s];
                if (r && r.type === 'mahjong') {
                    winningSeat = s;
                    winningResp = r;
                    break;
                }
            }
            // Otherwise check Exposure (Pong/Kong/Quint)
            if (winningSeat === null) {
                for (const s of orderFromDiscarder) {
                    const r = pd.responses[s];
                    if (r && r.type !== 'pass') {
                        winningSeat = s;
                        winningResp = r;
                        break;
                    }
                }
            }

            if (winningSeat === null) {
                this._advanceTurnAfterNoClaim(pd.seat);
                return;
            }

            // Remove claimed tile from discard pile
            this.discards.pop();
            const claimant = this.players[winningSeat];

            if (winningResp.type === 'mahjong') {
                claimant.hand.push(pd.tile);
                this._finishWinner(winningSeat, pd.seat, winningResp.claim.win, false);
                return;
            }

            // Execute Exposure
            const c = winningResp.claim;
            const meldTiles = [pd.tile];
            let natNeed = c.naturalsUsed;
            let jkrNeed = c.jokersUsed;

            for (let i = claimant.hand.length - 1; i >= 0; i--) {
                if (natNeed > 0 && claimant.hand[i].code === c.code) {
                    meldTiles.push(claimant.hand.splice(i, 1)[0]);
                    natNeed--;
                } else if (jkrNeed > 0 && claimant.hand[i].code === 'JK') {
                    meldTiles.push(claimant.hand.splice(i, 1)[0]);
                    jkrNeed--;
                }
            }
            claimant.exposed.push({
                code: c.code,
                count: c.count,
                tiles: meldTiles
            });

            this.currentTurn = winningSeat;
            this.turnNumber++;
            this.phase = 'play_discard';
            this.log(`${claimant.name} called ${c.label} from ${this.players[pd.seat].name}!`);
        }

        _advanceTurnAfterNoClaim(lastSeat) {
            if (this.wall.length === 0) {
                this._finishWallGame();
                return;
            }
            this.currentTurn = (lastSeat + 1) % this.seatCount;
            this.turnNumber++;
            this.phase = 'play_draw';
        }

        _finishWallGame() {
            this.phase = 'round_over';
            this.wallGame = true;
            this.winner = null;
            this.roundScoreDelta = {};
            for (const p of this.players) this.roundScoreDelta[p.id] = 0;
            this.log('Wall Game! No tiles left in the wall — round ends in a draw.');
        }

        _finishWinner(winnerSeat, discarderSeat, winInfo, isSelfPick) {
            this.phase = 'round_over';
            this.wallGame = false;
            const base = winInfo.effectivePts;
            const delta = {};
            let totalWon = 0;

            for (let s = 0; s < this.seatCount; s++) {
                const pid = this.players[s].id;
                if (s === winnerSeat) continue;
                let owes;
                if (isSelfPick) {
                    owes = base * 2;
                } else {
                    owes = (s === discarderSeat) ? (base * 2) : base;
                }
                delta[pid] = -owes;
                this.scores[pid] = (this.scores[pid] || 0) - owes;
                totalWon += owes;
            }
            const winnerId = this.players[winnerSeat].id;
            delta[winnerId] = totalWon;
            this.scores[winnerId] = (this.scores[winnerId] || 0) + totalWon;

            this.roundScoreDelta = delta;
            this.winner = {
                seat: winnerSeat,
                playerId: winnerId,
                name: this.players[winnerSeat].name,
                isSelfPick,
                discarderSeat,
                discarderName: discarderSeat !== null ? this.players[discarderSeat].name : null,
                win: winInfo,
                totalWon
            };
            this.log(`MAHJONG! ${this.players[winnerSeat].name} won with ${winInfo.section} (+${totalWon} pts)!`);
        }

        // ─── BOT DRIVER (Runs one step for bots cleanly) ────────────────────
        stepBots() {
            if (this.phase === 'round_over') return false;
            if (this.tableHold) return false; // Respect active player HOLD!
            let acted = false;
            const diff = this.botDifficulty || 'normal';
            const allExposed = this.players.map(p => p.exposed);

            if (this.phase === 'charleston') {
                const step = this.getCurrentCharlestonStep();
                if (!step) return false;
                for (let s = 0; s < this.seatCount; s++) {
                    if (!this.players[s].isBot) continue;
                    if (this.charlestonSubmissions[s] !== undefined) continue;

                    if (step.type === 'vote') {
                        this.submitCharlestonVote(s, MahjBot.chooseCharlestonVote(this.players[s].hand, diff));
                        acted = true;
                    } else if (step.type === 'courtesy') {
                        const cnt = MahjBot.chooseCourtesyCount(this.players[s].hand, diff);
                        const passUids = MahjBot.chooseCharlestonPass(this.players[s].hand, diff).slice(0, cnt);
                        this.submitCourtesyPass(s, passUids);
                        acted = true;
                    } else {
                        const passUids = MahjBot.chooseCharlestonPass(this.players[s].hand, diff);
                        this.submitCharlestonPass(s, passUids, 0);
                        acted = true;
                    }
                    if (this.phase !== 'charleston') break;
                }
                return acted;
            }

            if (this.phase === 'claim_window' && this.pendingDiscard) {
                for (const sStr of Object.keys(this.pendingDiscard.eligible)) {
                    const s = Number(sStr);
                    if (!this.players[s].isBot) continue;
                    if (this.pendingDiscard.responses[s]) continue;
                    const choice = MahjBot.chooseClaim(
                        this.players[s].hand,
                        this.players[s].exposed,
                        this.pendingDiscard.tile,
                        this.pendingDiscard.eligible[s],
                        this.discards,
                        allExposed,
                        diff,
                        s
                    );
                    this.submitClaim(s, choice.type);
                    acted = true;
                    if (this.phase !== 'claim_window') break;
                }
                return acted;
            }

            const cur = this.players[this.currentTurn];
            if (cur && cur.isBot) {
                if (this.phase === 'play_draw') {
                    this.drawTile(cur.seat);
                    return true;
                }
                if (this.phase === 'play_discard') {
                    // 1. Check self-pick Mahjong first
                    const win = checkMahjong(cur.hand, cur.exposed);
                    if (win) {
                        this.declareSelfMahjong(cur.seat);
                        return true;
                    }

                    // 2. Joker Exchanges: Hard NEVER misses & chains multiple swaps; Normal grabs 1; Easy occasionally misses
                    const maxSwaps = (diff === 'hard') ? 8 : (diff === 'normal' ? 1 : ((this.turnNumber % 2 === 0) ? 1 : 0));
                    for (let k = 0; k < maxSwaps; k++) {
                        const swaps = getLegalJokerSwaps(cur.hand, this.players);
                        if (swaps.length === 0) break;
                        this.swapJoker(cur.seat, swaps[0].targetSeat, swaps[0].meldIndex, swaps[0].naturalTileUid);
                        const winAfterSwap = checkMahjong(cur.hand, cur.exposed);
                        if (winAfterSwap) {
                            this.declareSelfMahjong(cur.seat);
                            return true;
                        }
                    }

                    // 3. Optimal Blank Swap (Hard finds highest-value live discard or instant Mahjong; Normal grabs matching)
                    const blankChoice = MahjBot.chooseBlankSwap(cur.hand, cur.exposed, this.discards, allExposed, diff);
                    if (blankChoice) {
                        this.swapBlank(cur.seat, blankChoice.discardIndex, blankChoice.blankTileUid);
                        const winAfterBlank = checkMahjong(cur.hand, cur.exposed);
                        if (winAfterBlank) {
                            this.declareSelfMahjong(cur.seat);
                            return true;
                        }
                    }

                    // 4. Discard selection
                    const discardUid = MahjBot.chooseDiscard(
                        cur.hand,
                        cur.exposed,
                        this.discards,
                        this.players.map(p => p.exposed),
                        diff,
                        cur.seat
                    );
                    this.discardTile(cur.seat, discardUid);
                    return true;
                }
            }
            return acted;
        }

        // ─── SANITIZED VIEW PER PLAYER (Strict Anti-Cheat Hidden Info) ──────
        getViewForPlayer(viewerSeat) {
            const isRoundOver = this.phase === 'round_over';
            const viewer = this.players[viewerSeat];

            const playersView = this.players.map((p, s) => ({
                id: p.id,
                name: p.name,
                isBot: p.isBot,
                originalHuman: !!p.originalHuman,
                connected: p.isBot ? true : (p.connected !== false),
                seat: s,
                wind: p.wind,
                score: this.scores[p.id] || 0,
                handCount: p.hand.length,
                exposed: p.exposed,
                // Reveal concealed tiles ONLY to the owning player, OR to everyone once round is over
                hand: (s === viewerSeat || isRoundOver) ? p.hand : null,
                hasSubmittedCharleston: this.phase === 'charleston' && this.charlestonSubmissions[s] !== undefined
            }));

            const isPro = this.assistMode === 'pro';
            let myLegalClaims = [];
            let myClaimSubmitted = false;
            let myCanRespondClaim = false;
            if (this.phase === 'claim_window' && this.pendingDiscard) {
                const openSeats = this.pendingDiscard.openSeats || Object.keys(this.pendingDiscard.eligible).map(Number);
                myCanRespondClaim = openSeats.includes(viewerSeat);
                // In Pro mode, NEVER leak which claims are legal!
                myLegalClaims = isPro ? [] : (this.pendingDiscard.eligible[viewerSeat] || []);
                myClaimSubmitted = !!this.pendingDiscard.responses[viewerSeat];
            }

            let myCanDeclareMahjong = false;
            let myJokerSwaps = [];
            const myHasBlank = !!(viewer && viewer.hand && viewer.hand.some(t => t.code === 'BL'));
            if (!isPro && this.phase === 'play_discard' && this.currentTurn === viewerSeat && viewer) {
                myCanDeclareMahjong = !!checkMahjong(viewer.hand, viewer.exposed);
                myJokerSwaps = getLegalJokerSwaps(viewer.hand, this.players);
            }

            const step = this.getCurrentCharlestonStep();

            return {
                phase: this.phase,
                assistMode: this.assistMode,
                botDifficulty: this.botDifficulty,
                blankCount: this.blankCount,
                roundNumber: this.roundNumber,
                seatCount: this.seatCount,
                dealerSeat: this.dealerSeat,
                currentTurn: this.currentTurn,
                turnNumber: this.turnNumber,
                wallRemaining: this.wall.length,
                viewerSeat,
                players: playersView,
                discards: this.discards,
                lastDrawnUid: (this.currentTurn === viewerSeat) ? this.lastDrawnUid : null,
                charleston: step ? {
                    stepIndex: this.charlestonIdx,
                    totalSteps: this.charlestonSteps.length,
                    id: step.id,
                    type: step.type || 'pass',
                    dir: step.dir || null,
                    label: step.label,
                    allowBlind: !!step.allowBlind,
                    submitted: this.charlestonSubmissions[viewerSeat] !== undefined,
                    lastReceivedUids: this.charlestonLastReceived[viewerSeat] || []
                } : null,
                claimWindow: this.pendingDiscard ? {
                    discarderSeat: this.pendingDiscard.seat,
                    tile: this.pendingDiscard.tile,
                    canRespond: myCanRespondClaim,
                    myClaims: myLegalClaims,
                    mySubmitted: myClaimSubmitted,
                    openedAt: this.pendingDiscard.openedAt,
                    heldBy: this.pendingDiscard.heldBy,
                    heldByName: this.pendingDiscard.heldBy !== null && this.players[this.pendingDiscard.heldBy]
                        ? this.players[this.pendingDiscard.heldBy].name : null,
                    heldAt: this.pendingDiscard.heldAt
                } : null,
                holdTimerMode: this.holdTimerMode,
                tableHold: this.tableHold,
                myCanDeclareMahjong,
                myJokerSwaps,
                myHasBlank,
                winner: this.winner,
                wallGame: this.wallGame,
                roundScoreDelta: this.roundScoreDelta,
                actionLog: this.actionLog.slice(-12),
                // Provably Fair Cryptographic Commitment (seed + full wall revealed ONLY when round ends!)
                fairness: {
                    commitmentHash: this.commitmentHash,
                    blankCount: this.blankCount,
                    revealed: isRoundOver,
                    seed: isRoundOver ? this.seed : null,
                    initialWallOrder: isRoundOver ? this.initialWallOrder : null
                }
            };
        }
    }

    return {
        SUITS,
        SUIT_DRAGON,
        DRAGON_SUIT,
        WINDS,
        DRAGONS,
        WIND_NAMES,
        BOT_NAMES,
        CARD_SECTIONS,
        PARLOR_CARD,
        COMPILED_INSTANTIATIONS,
        sha256Hex,
        generateCryptoSeedHex,
        createSeededCSPRNG,
        createFullTileSet,
        createFairShuffle,
        verifyFairShuffle,
        tileLabel,
        shortTileLabel,
        sortTiles,
        evaluateBestHands,
        evaluateSpecificPattern,
        checkMahjong,
        getLegalClaims,
        getLegalJokerSwaps,
        MahjBot,
        MahjGame
    };
}));
