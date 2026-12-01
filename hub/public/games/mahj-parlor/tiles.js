/**
 * Mahj Parlor — Hand-Crafted Designer SVG Tile Renderer & Tactile Audio
 * High-legibility edition: color-coded top accent stripe, clear corner index,
 * authentic iconography, and bold high-contrast English suit/honor badges.
 */
(function (root) {
    'use strict';

    const TILE_THEMES = {
        porcelain: {
            id: 'porcelain',
            name: 'Classic Porcelain',
            face: '#fdfbf5',
            faceShadow: '#e7e0cf',
            border: '#cbbda2',
            back: '#1e5a49',
            backAccent: '#d6b46c',
            dot: '#1a56a8',
            dotAlt: '#c43235',
            bam: '#177a47',
            bamAlt: '#1a56a8',
            crak: '#c2262d',
            crakSub: '#1f2937',
            wind: '#243447',
            soap: '#1a56a8',
            flower: '#be3b6a',
            jokerBg: '#fff8e1',
            jokerAccent: '#b87d14',
            tableBg: 'radial-gradient(ellipse at 50% 42%, #245c4b 0%, #173f33 65%, #0e2921 100%)'
        },
        blossom: {
            id: 'blossom',
            name: 'Parlor Blossom',
            face: '#fffaf7',
            faceShadow: '#eedbd5',
            border: '#d6b0a5',
            back: '#8d4358',
            backAccent: '#f0cfa0',
            dot: '#514191',
            dotAlt: '#c9436a',
            bam: '#1f7c5e',
            bamAlt: '#514191',
            crak: '#b82e54',
            crakSub: '#4a2c38',
            wind: '#4a2c38',
            soap: '#514191',
            flower: '#cf3c6e',
            jokerBg: '#fff2f5',
            jokerAccent: '#bd7a1c',
            tableBg: 'radial-gradient(ellipse at 50% 42%, #5c3344 0%, #3d212d 68%, #26131c 100%)'
        },
        azure: {
            id: 'azure',
            name: 'Azure Coast',
            face: '#f9fcff',
            faceShadow: '#d8e5f0',
            border: '#acc6de',
            back: '#194a7a',
            backAccent: '#f2c179',
            dot: '#115ea8',
            dotAlt: '#d64e36',
            bam: '#0f7e73',
            bamAlt: '#115ea8',
            crak: '#cf4230',
            crakSub: '#143352',
            wind: '#143352',
            soap: '#115ea8',
            flower: '#d4513d',
            jokerBg: '#f0f8ff',
            jokerAccent: '#c48018',
            tableBg: 'radial-gradient(ellipse at 50% 42%, #1e4b6e 0%, #13334c 68%, #0a1e2e 100%)'
        },
        jade: {
            id: 'jade',
            name: 'Midnight Jade',
            face: '#f7f2e4',
            faceShadow: '#d8ccb0',
            border: '#bfa772',
            back: '#152e2b',
            backAccent: '#e2bd6b',
            dot: '#185c80',
            dotAlt: '#b02828',
            bam: '#146e48',
            bamAlt: '#b58428',
            crak: '#b02626',
            crakSub: '#222629',
            wind: '#1b2b29',
            soap: '#185c80',
            flower: '#c23f4d',
            jokerBg: '#fcf3d9',
            jokerAccent: '#a87012',
            tableBg: 'radial-gradient(ellipse at 50% 42%, #1d3633 0%, #112220 68%, #091312 100%)'
        }
    };

    const CHINESE_NUMS = ['', '一', '二', '三', '四', '五', '六', '七', '八', '九'];
    const WIND_INFO = {
        WN: { ch: '北', full: 'NORTH', letter: 'N' },
        WE: { ch: '東', full: 'EAST', letter: 'E' },
        WW: { ch: '西', full: 'WEST', letter: 'W' },
        WS: { ch: '南', full: 'SOUTH', letter: 'S' }
    };

    // Dot coordinates inside clean middle band y=[24..64] so top index and bottom badge never collide
    const DOT_LAYOUTS = {
        1: [[32, 45, 12, true]],
        2: [[32, 34, 6.2, false], [32, 56, 6.2, true]],
        3: [[20, 32, 5.4, false], [32, 45, 5.4, true], [44, 58, 5.4, false]],
        4: [[22, 34, 5.8, false], [42, 34, 5.8, true], [22, 56, 5.8, true], [42, 56, 5.8, false]],
        5: [[20, 33, 5.2, false], [44, 33, 5.2, false], [32, 45, 5.6, true], [20, 57, 5.2, false], [44, 57, 5.2, false]],
        6: [[22, 31, 5, false], [42, 31, 5, false], [22, 45, 5, true], [42, 45, 5, true], [22, 58, 5, true], [42, 58, 5, true]],
        7: [[19, 29, 4.5, false], [32, 33, 4.5, false], [45, 37, 4.5, false], [22, 48, 4.7, true], [42, 48, 4.7, true], [22, 59, 4.7, true], [42, 59, 4.7, true]],
        8: [[22, 29, 4.3, false], [42, 29, 4.3, false], [22, 40, 4.3, false], [42, 40, 4.3, false], [22, 50, 4.3, true], [42, 50, 4.3, true], [22, 60, 4.3, true], [42, 60, 4.3, true]],
        9: [
            [18, 31, 4.5, false], [32, 31, 4.5, false], [46, 31, 4.5, false],
            [18, 45, 4.5, true], [32, 45, 4.5, true], [46, 45, 4.5, true],
            [18, 59, 4.5, false], [32, 59, 4.5, false], [46, 59, 4.5, false]
        ]
    };

    function drawDot(x, y, r, color, altColor, isOrnate) {
        if (isOrnate && r > 9) {
            return `
                <circle cx="${x}" cy="${y}" r="${r}" fill="${color}" opacity="0.16"/>
                <circle cx="${x}" cy="${y}" r="${r}" fill="none" stroke="${color}" stroke-width="2.2"/>
                <circle cx="${x}" cy="${y}" r="${r * 0.62}" fill="none" stroke="${altColor}" stroke-width="1.6" stroke-dasharray="3 2"/>
                <circle cx="${x}" cy="${y}" r="${r * 0.34}" fill="${altColor}"/>
                <circle cx="${x}" cy="${y}" r="${r * 0.14}" fill="#fff"/>
            `;
        }
        return `
            <circle cx="${x}" cy="${y}" r="${r}" fill="${color}"/>
            <circle cx="${x}" cy="${y}" r="${r * 0.52}" fill="none" stroke="#fff" stroke-width="1.2" opacity="0.9"/>
            <circle cx="${x}" cy="${y}" r="${r * 0.18}" fill="#fff"/>
        `;
    }

    function drawBamStick(x, y, h, color) {
        const w = 5.2;
        return `
            <rect x="${x - w / 2}" y="${y - h / 2}" width="${w}" height="${h}" rx="2.6" fill="${color}"/>
            <line x1="${x - w / 2 - 0.8}" y1="${y}" x2="${x + w / 2 + 0.8}" y2="${y}" stroke="#fff" stroke-width="1.5"/>
        `;
    }

    function drawBams(n, theme) {
        if (n === 1) {
            return `
                <g transform="translate(32,45) scale(0.88)">
                    <circle cx="0" cy="0" r="15" fill="${theme.bam}" opacity="0.12"/>
                    <path d="M-8,11 C-12,1 -9,-9 0,-13 C6,-15 11,-11 9,-5 C7,-1 2,1 4,7 C6,11 11,12 13,10 C8,15 -3,16 -8,11 Z" fill="${theme.bam}"/>
                    <path d="M-2,-7 C3,-7 8,-2 7,4 C2,4 -3,1 -2,-7 Z" fill="${theme.dotAlt}" opacity="0.88"/>
                    <circle cx="3" cy="-9" r="1.4" fill="#fff"/>
                    <path d="M9,-9 L14,-11 L10,-6 Z" fill="${theme.jokerAccent}"/>
                </g>
            `;
        }
        const rows = {
            2: [[32, 35, 15, theme.bam], [32, 55, 15, theme.bamAlt]],
            3: [[32, 34, 14, theme.bamAlt], [22, 54, 14, theme.bam], [42, 54, 14, theme.bam]],
            4: [[22, 35, 14, theme.bam], [42, 35, 14, theme.bamAlt], [22, 55, 14, theme.bamAlt], [42, 55, 14, theme.bam]],
            5: [[19, 34, 13, theme.bam], [45, 34, 13, theme.bamAlt], [32, 45, 13, theme.dotAlt], [19, 56, 13, theme.bamAlt], [45, 56, 13, theme.bam]],
            6: [[20, 35, 14, theme.bam], [32, 35, 14, theme.bam], [44, 35, 14, theme.bam], [20, 55, 14, theme.bamAlt], [32, 55, 14, theme.bamAlt], [44, 55, 14, theme.bamAlt]],
            7: [[32, 30, 11, theme.dotAlt], [20, 44, 11, theme.bam], [32, 44, 11, theme.bamAlt], [44, 44, 11, theme.bam], [20, 58, 11, theme.bam], [32, 58, 11, theme.bamAlt], [44, 58, 11, theme.bam]],
            8: [[19, 33, 12, theme.bam], [32, 37, 11, theme.bamAlt], [45, 33, 12, theme.bam], [25, 45, 10, theme.dotAlt], [39, 45, 10, theme.dotAlt], [19, 57, 12, theme.bam], [32, 53, 11, theme.bamAlt], [45, 57, 12, theme.bam]],
            9: [
                [19, 31, 11, theme.bam], [32, 31, 11, theme.dotAlt], [45, 31, 11, theme.bamAlt],
                [19, 45, 11, theme.bam], [32, 45, 11, theme.dotAlt], [45, 45, 11, theme.bamAlt],
                [19, 59, 11, theme.bam], [32, 59, 11, theme.dotAlt], [45, 59, 11, theme.bamAlt]
            ]
        }[n] || [];
        return rows.map(([x, y, h, c]) => drawBamStick(x, y, h, c)).join('');
    }

    function drawFlowerArt(variant, theme) {
        const colors = [theme.flower, '#d65382', '#e07a5f', '#a84480'];
        const c = colors[(variant || 1) % colors.length];
        return `
            <g transform="translate(32,45)">
                <circle cx="0" cy="-9" r="6.8" fill="${c}" opacity="0.88"/>
                <circle cx="9" cy="-2" r="6.8" fill="${c}" opacity="0.78"/>
                <circle cx="6" cy="8" r="6.8" fill="${c}" opacity="0.88"/>
                <circle cx="-6" cy="8" r="6.8" fill="${c}" opacity="0.78"/>
                <circle cx="-9" cy="-2" r="6.8" fill="${c}" opacity="0.88"/>
                <circle cx="0" cy="0.5" r="5" fill="${theme.jokerAccent}"/>
                <circle cx="0" cy="0.5" r="2.2" fill="#fff"/>
            </g>
        `;
    }

    function renderBottomBadge(label, bgColor, textColor) {
        return `
            <rect x="6" y="66" width="52" height="15" rx="4.5" fill="${bgColor}"/>
            <text x="32" y="76.5" text-anchor="middle" font-family="system-ui,-apple-system,sans-serif" font-size="8.6" font-weight="900" letter-spacing="0.4" fill="${textColor || '#fff'}">${label}</text>
        `;
    }

    function renderTileSVG(tile, themeId) {
        const theme = TILE_THEMES[themeId] || TILE_THEMES.porcelain;
        const code = typeof tile === 'string' ? tile : tile.code;
        const variant = typeof tile === 'object' && tile ? (tile.variant || 1) : 1;

        let corner = '';
        let topRight = '';
        let accentColor = theme.wind;
        let body = '';
        let badgeLabel = '';
        let faceBg = theme.face;

        if (code === 'BL') {
            faceBg = '#f8f6f0';
            corner = '▢';
            topRight = 'SWAP';
            accentColor = '#64748b';
            badgeLabel = 'BLANK';
            body = `
                <rect x="12" y="25" width="40" height="36" rx="6" fill="#ffffff" stroke="#94a3b8" stroke-width="1.8" stroke-dasharray="4 3"/>
                <text x="32" y="47" text-anchor="middle" font-family="system-ui,sans-serif" font-size="9.5" font-weight="800" fill="#64748b">ANY</text>
            `;
        } else if (code === 'JK') {
            faceBg = theme.jokerBg;
            corner = '★';
            topRight = 'WILD';
            accentColor = theme.jokerAccent;
            badgeLabel = 'JOKER';
            body = `
                <rect x="5" y="5" width="54" height="76" rx="6" fill="none" stroke="${theme.jokerAccent}" stroke-width="1.3" stroke-dasharray="3 2"/>
                <polygon points="32,26 36,36 47,36.5 38.2,43 41.2,53.5 32,47.5 22.8,53.5 25.8,43 17,36.5 28,36" fill="${theme.jokerAccent}"/>
                <circle cx="32" cy="41" r="3.4" fill="#fff"/>
            `;
        } else if (code === 'FL') {
            corner = 'F';
            topRight = 'FLWR';
            accentColor = theme.flower;
            badgeLabel = 'FLOWER';
            body = drawFlowerArt(variant, theme);
        } else if (code === 'DR') {
            corner = 'R';
            topRight = 'DRG';
            accentColor = theme.crak;
            badgeLabel = 'RED DRG';
            body = `
                <text x="32" y="53" text-anchor="middle" font-family="'Noto Serif SC',Georgia,serif" font-size="31" font-weight="700" fill="${theme.crak}">中</text>
            `;
        } else if (code === 'DG') {
            corner = 'G';
            topRight = 'DRG';
            accentColor = theme.bam;
            badgeLabel = 'GRN DRG';
            body = `
                <text x="32" y="53" text-anchor="middle" font-family="'Noto Serif SC',Georgia,serif" font-size="30" font-weight="700" fill="${theme.bam}">發</text>
            `;
        } else if (code === 'DW') {
            corner = '0';
            topRight = 'DRG';
            accentColor = theme.soap;
            badgeLabel = 'SOAP (0)';
            body = `
                <rect x="14" y="25" width="36" height="36" rx="5" fill="none" stroke="${theme.soap}" stroke-width="3"/>
                <rect x="19" y="30" width="26" height="26" rx="2.5" fill="none" stroke="${theme.soap}" stroke-width="1.3" stroke-dasharray="3.5 2"/>
                <text x="32" y="48.5" text-anchor="middle" font-family="system-ui,sans-serif" font-size="16" font-weight="900" fill="${theme.soap}">0</text>
            `;
        } else if (code.startsWith('W')) {
            const wi = WIND_INFO[code] || { ch: code[1], full: 'WIND', letter: code[1] };
            corner = wi.letter;
            topRight = 'WIND';
            accentColor = theme.wind;
            badgeLabel = wi.full;
            body = `
                <text x="32" y="54" text-anchor="middle" font-family="'Noto Serif SC',Georgia,serif" font-size="31" font-weight="700" fill="${theme.wind}">${wi.ch}</text>
            `;
        } else {
            const num = parseInt(code[0], 10);
            const suit = code[1];
            corner = String(num);
            if (suit === 'D') {
                accentColor = theme.dot;
                topRight = 'DOT';
                badgeLabel = `${num} DOT`;
                const pts = DOT_LAYOUTS[num] || [];
                body = pts.map(([x, y, r, alt]) =>
                    drawDot(x, y, r, alt ? theme.dotAlt : theme.dot, alt ? theme.dot : theme.dotAlt, num === 1)
                ).join('');
            } else if (suit === 'B') {
                accentColor = theme.bam;
                topRight = 'BAM';
                badgeLabel = `${num} BAM`;
                body = drawBams(num, theme);
            } else if (suit === 'C') {
                accentColor = theme.crak;
                topRight = 'CRAK';
                badgeLabel = `${num} CRAK`;
                body = `
                    <text x="32" y="41" text-anchor="middle" font-family="'Noto Serif SC',Georgia,serif" font-size="22" font-weight="700" fill="${theme.crakSub}">${CHINESE_NUMS[num] || num}</text>
                    <text x="32" y="61" text-anchor="middle" font-family="'Noto Serif SC',Georgia,serif" font-size="20" font-weight="700" fill="${theme.crak}">萬</text>
                `;
            }
        }

        return `<svg class="tile-svg" viewBox="0 0 64 86" xmlns="http://www.w3.org/2000/svg" aria-label="${badgeLabel}">
            <rect x="1.5" y="1.5" width="61" height="83" rx="8.5" fill="${faceBg}" stroke="${theme.border}" stroke-width="2"/>
            <path d="M8,2.5 L56,2.5 Q61.5,2.5 61.5,7.5 L2.5,7.5 Q2.5,2.5 8,2.5 Z" fill="${accentColor}" opacity="0.9"/>
            <text x="7.5" y="21" font-family="system-ui,-apple-system,sans-serif" font-size="14" font-weight="900" fill="${accentColor}">${corner}</text>
            ${topRight ? `<text x="56.5" y="19" text-anchor="end" font-family="system-ui,-apple-system,sans-serif" font-size="8.2" font-weight="900" fill="${accentColor}" opacity="0.88">${topRight}</text>` : ''}
            ${body}
            ${renderBottomBadge(badgeLabel, accentColor, '#ffffff')}
        </svg>`;
    }

    function renderTileBackSVG(themeId) {
        const theme = TILE_THEMES[themeId] || TILE_THEMES.porcelain;
        return `<svg class="tile-svg" viewBox="0 0 64 86" xmlns="http://www.w3.org/2000/svg">
            <rect x="1.5" y="1.5" width="61" height="83" rx="8.5" fill="${theme.back}" stroke="${theme.backAccent}" stroke-width="2"/>
            <rect x="7" y="7" width="50" height="72" rx="5" fill="none" stroke="${theme.backAccent}" stroke-width="1.2" opacity="0.7"/>
            <circle cx="32" cy="43" r="11" fill="none" stroke="${theme.backAccent}" stroke-width="1.4" opacity="0.8"/>
            <polygon points="32,34 36,43 32,52 28,43" fill="${theme.backAccent}" opacity="0.75"/>
        </svg>`;
    }

    // =========================================================================
    // TACTILE WEB AUDIO SOUND SYNTHESIZER
    // =========================================================================
    class MahjAudio {
        constructor() {
            this.ctx = null;
            this.muted = localStorage.getItem('mahj_muted') === 'true';
        }

        _ensureCtx() {
            if (this.muted) return null;
            if (!this.ctx) {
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
            localStorage.setItem('mahj_muted', String(this.muted));
            return this.muted;
        }

        playTileClick(pitch) {
            const ctx = this._ensureCtx();
            if (!ctx) return;
            const now = ctx.currentTime;
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(pitch || 920, now);
            osc.frequency.exponentialRampToValueAtTime((pitch || 920) * 0.35, now + 0.045);
            gain.gain.setValueAtTime(0.18, now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
            osc.connect(gain);
            gain.connect(ctx.destination);
            osc.start(now);
            osc.stop(now + 0.06);
        }

        playShuffle() {
            for (let i = 0; i < 4; i++) {
                setTimeout(() => this.playTileClick(740 + i * 95), i * 55);
            }
        }

        playClaimChime() {
            const ctx = this._ensureCtx();
            if (!ctx) return;
            const notes = [523.25, 659.25, 783.99];
            notes.forEach((freq, i) => {
                const now = ctx.currentTime + i * 0.07;
                const osc = ctx.createOscillator();
                const gain = ctx.createGain();
                osc.type = 'sine';
                osc.frequency.setValueAtTime(freq, now);
                gain.gain.setValueAtTime(0.14, now);
                gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
                osc.connect(gain);
                gain.connect(ctx.destination);
                osc.start(now);
                osc.stop(now + 0.3);
            });
        }

        playMahjongFanfare() {
            const ctx = this._ensureCtx();
            if (!ctx) return;
            const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
            notes.forEach((freq, i) => {
                const now = ctx.currentTime + i * 0.1;
                const osc = ctx.createOscillator();
                const gain = ctx.createGain();
                osc.type = 'triangle';
                osc.frequency.setValueAtTime(freq, now);
                gain.gain.setValueAtTime(0.16, now);
                gain.gain.exponentialRampToValueAtTime(0.001, now + 0.55);
                osc.connect(gain);
                gain.connect(ctx.destination);
                osc.start(now);
                osc.stop(now + 0.6);
            });
        }
    }

    root.MahjTiles = {
        TILE_THEMES,
        renderTileSVG,
        renderTileBackSVG,
        audio: new MahjAudio()
    };
}(window));
