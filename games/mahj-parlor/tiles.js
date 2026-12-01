/**
 * Mahj Parlor — Hand-Crafted Designer SVG Tile Renderer & Tactile Audio
 */
(function (root) {
    'use strict';

    const TILE_THEMES = {
        porcelain: {
            id: 'porcelain',
            name: 'Classic Porcelain',
            face: '#fdfbf5',
            faceShadow: '#e7e0cf',
            border: '#d2c6ad',
            back: '#1e5a49',
            backAccent: '#d6b46c',
            dot: '#1d4d8b',
            dotAlt: '#b83232',
            bam: '#1c7849',
            bamAlt: '#1d4d8b',
            crak: '#b8292f',
            crakSub: '#1f2937',
            wind: '#1e2b3c',
            soap: '#1d4d8b',
            flower: '#c25270',
            jokerBg: '#fef6e0',
            jokerAccent: '#b8831f',
            tableBg: 'radial-gradient(ellipse at 50% 42%, #245c4b 0%, #173f33 65%, #0e2921 100%)'
        },
        blossom: {
            id: 'blossom',
            name: 'Parlor Blossom',
            face: '#fffaf7',
            faceShadow: '#eedbd5',
            border: '#dab7ad',
            back: '#8d4358',
            backAccent: '#f0cfa0',
            dot: '#5c4b8a',
            dotAlt: '#c95070',
            bam: '#2f7d64',
            bamAlt: '#c95070',
            crak: '#b8395b',
            crakSub: '#4a2c38',
            wind: '#4a2c38',
            soap: '#7a588c',
            flower: '#d45879',
            jokerBg: '#fff1f4',
            jokerAccent: '#c48332',
            tableBg: 'radial-gradient(ellipse at 50% 42%, #5c3344 0%, #3d212d 68%, #26131c 100%)'
        },
        azure: {
            id: 'azure',
            name: 'Azure Coast',
            face: '#f9fcff',
            faceShadow: '#d8e5f0',
            border: '#b5cce0',
            back: '#194a7a',
            backAccent: '#f2c179',
            dot: '#155e9c',
            dotAlt: '#d95b43',
            bam: '#14827a',
            bamAlt: '#155e9c',
            crak: '#d14b3a',
            crakSub: '#143352',
            wind: '#143352',
            soap: '#1b6ca8',
            flower: '#e06c53',
            jokerBg: '#f0f8ff',
            jokerAccent: '#cf8b23',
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
            dot: '#1d5e7a',
            dotAlt: '#a82c2c',
            bam: '#196e4c',
            bamAlt: '#b58428',
            crak: '#a82828',
            crakSub: '#222629',
            wind: '#182423',
            soap: '#255c6e',
            flower: '#c2524c',
            jokerBg: '#fcf3d9',
            jokerAccent: '#a87216',
            tableBg: 'radial-gradient(ellipse at 50% 42%, #1d3633 0%, #112220 68%, #091312 100%)'
        }
    };

    const CHINESE_NUMS = ['', '一', '二', '三', '四', '五', '六', '七', '八', '九'];
    const WIND_CHARS = { WN: '北', WE: '東', WW: '西', WS: '南' };

    // Classic Dot layout coordinates inside inner box [12..52] x [22..72]
    const DOT_LAYOUTS = {
        1: [[32, 49, 13.5, true]],
        2: [[32, 35, 7.2, false], [32, 62, 7.2, true]],
        3: [[20, 31, 6.2, false], [32, 48, 6.2, true], [44, 65, 6.2, false]],
        4: [[22, 35, 6.8, false], [42, 35, 6.8, true], [22, 61, 6.8, true], [42, 61, 6.8, false]],
        5: [[21, 33, 6, false], [43, 33, 6, false], [32, 48, 6.4, true], [21, 63, 6, false], [43, 63, 6, false]],
        6: [[22, 30, 5.8, false], [42, 30, 5.8, false], [22, 48, 5.8, true], [42, 48, 5.8, true], [22, 64, 5.8, true], [42, 64, 5.8, true]],
        7: [[19, 28, 5.2, false], [32, 32, 5.2, false], [45, 36, 5.2, false], [22, 50, 5.4, true], [42, 50, 5.4, true], [22, 64, 5.4, true], [42, 64, 5.4, true]],
        8: [[22, 28, 5, false], [42, 28, 5, false], [22, 41, 5, false], [42, 41, 5, false], [22, 54, 5, true], [42, 54, 5, true], [22, 67, 5, true], [42, 67, 5, true]],
        9: [
            [18, 30, 5.1, false], [32, 30, 5.1, false], [46, 30, 5.1, false],
            [18, 48, 5.1, true], [32, 48, 5.1, true], [46, 48, 5.1, true],
            [18, 66, 5.1, false], [32, 66, 5.1, false], [46, 66, 5.1, false]
        ]
    };

    function drawDot(x, y, r, color, altColor, isOrnate) {
        if (isOrnate && r > 10) {
            return `
                <circle cx="${x}" cy="${y}" r="${r}" fill="${color}" opacity="0.14"/>
                <circle cx="${x}" cy="${y}" r="${r}" fill="none" stroke="${color}" stroke-width="2.3"/>
                <circle cx="${x}" cy="${y}" r="${r * 0.65}" fill="none" stroke="${altColor}" stroke-width="1.6" stroke-dasharray="3.5 2.5"/>
                <circle cx="${x}" cy="${y}" r="${r * 0.34}" fill="${altColor}"/>
                <circle cx="${x}" cy="${y}" r="${r * 0.14}" fill="#fff"/>
            `;
        }
        return `
            <circle cx="${x}" cy="${y}" r="${r}" fill="${color}"/>
            <circle cx="${x}" cy="${y}" r="${r * 0.52}" fill="none" stroke="#fff" stroke-width="1.2" opacity="0.88"/>
            <circle cx="${x}" cy="${y}" r="${r * 0.18}" fill="#fff"/>
        `;
    }

    function drawBamStick(x, y, h, color) {
        const w = 5.4;
        return `
            <rect x="${x - w / 2}" y="${y - h / 2}" width="${w}" height="${h}" rx="2.7" fill="${color}"/>
            <line x1="${x - w / 2 - 0.8}" y1="${y}" x2="${x + w / 2 + 0.8}" y2="${y}" stroke="#fff" stroke-width="1.5"/>
            <line x1="${x}" y1="${y - h / 2 + 2.5}" x2="${x}" y2="${y + h / 2 - 2.5}" stroke="#fff" stroke-width="0.9" opacity="0.5"/>
        `;
    }

    function drawBams(n, theme) {
        if (n === 1) {
            // Stylized parlor peacock/sparrow emblem for 1 Bam
            return `
                <g transform="translate(32,50)">
                    <circle cx="0" cy="0" r="16" fill="${theme.bam}" opacity="0.1"/>
                    <path d="M-8,12 C-12,2 -9,-9 0,-13 C6,-15 11,-11 9,-5 C7,-1 2,1 4,7 C6,11 11,12 13,10 C8,15 -3,16 -8,12 Z" fill="${theme.bam}"/>
                    <path d="M-2,-7 C3,-7 8,-2 7,4 C2,4 -3,1 -2,-7 Z" fill="${theme.dotAlt}" opacity="0.85"/>
                    <circle cx="3" cy="-9" r="1.4" fill="#fff"/>
                    <path d="M9,-9 L14,-11 L10,-6 Z" fill="${theme.jokerAccent}"/>
                </g>
            `;
        }
        const rows = {
            2: [[32, 36, 18, theme.bam], [32, 60, 18, theme.bamAlt]],
            3: [[32, 35, 16, theme.bamAlt], [22, 59, 17, theme.bam], [42, 59, 17, theme.bam]],
            4: [[22, 36, 17, theme.bam], [42, 36, 17, theme.bamAlt], [22, 60, 17, theme.bamAlt], [42, 60, 17, theme.bam]],
            5: [[19, 36, 16, theme.bam], [45, 36, 16, theme.bamAlt], [32, 48, 16, theme.dotAlt], [19, 61, 16, theme.bamAlt], [45, 61, 16, theme.bam]],
            6: [[20, 36, 16, theme.bam], [32, 36, 16, theme.bam], [44, 36, 16, theme.bam], [20, 60, 16, theme.bamAlt], [32, 60, 16, theme.bamAlt], [44, 60, 16, theme.bamAlt]],
            7: [[32, 29, 13, theme.dotAlt], [20, 47, 13, theme.bam], [32, 47, 13, theme.bamAlt], [44, 47, 13, theme.bam], [20, 64, 13, theme.bam], [32, 64, 13, theme.bamAlt], [44, 64, 13, theme.bam]],
            8: [[19, 34, 15, theme.bam], [32, 38, 13, theme.bamAlt], [45, 34, 15, theme.bam], [25, 48, 12, theme.dotAlt], [39, 48, 12, theme.dotAlt], [19, 63, 15, theme.bam], [32, 59, 13, theme.bamAlt], [45, 63, 15, theme.bam]],
            9: [
                [19, 31, 13, theme.bam], [32, 31, 13, theme.dotAlt], [45, 31, 13, theme.bamAlt],
                [19, 48, 13, theme.bam], [32, 48, 13, theme.dotAlt], [45, 48, 13, theme.bamAlt],
                [19, 65, 13, theme.bam], [32, 65, 13, theme.dotAlt], [45, 65, 13, theme.bamAlt]
            ]
        }[n] || [];
        return rows.map(([x, y, h, c]) => drawBamStick(x, y, h, c)).join('');
    }

    function drawFlowerArt(variant, theme) {
        const colors = [theme.flower, theme.bam, theme.dot, theme.jokerAccent];
        const c = colors[(variant || 1) % colors.length];
        return `
            <g transform="translate(32,50)">
                <circle cx="0" cy="-9" r="6.5" fill="${c}" opacity="0.82"/>
                <circle cx="9" cy="-2" r="6.5" fill="${c}" opacity="0.72"/>
                <circle cx="6" cy="8" r="6.5" fill="${c}" opacity="0.82"/>
                <circle cx="-6" cy="8" r="6.5" fill="${c}" opacity="0.72"/>
                <circle cx="-9" cy="-2" r="6.5" fill="${c}" opacity="0.82"/>
                <circle cx="0" cy="1" r="4.8" fill="${theme.jokerAccent}"/>
                <circle cx="0" cy="1" r="2" fill="#fff"/>
            </g>
        `;
    }

    function renderTileSVG(tile, themeId) {
        const theme = TILE_THEMES[themeId] || TILE_THEMES.porcelain;
        const code = typeof tile === 'string' ? tile : tile.code;
        const variant = typeof tile === 'object' && tile ? (tile.variant || 1) : 1;

        let corner = '';
        let cornerColor = theme.wind;
        let body = '';
        let faceBg = theme.face;

        if (code === 'JK') {
            faceBg = theme.jokerBg;
            corner = 'J';
            cornerColor = theme.jokerAccent;
            body = `
                <rect x="6" y="6" width="52" height="74" rx="6" fill="none" stroke="${theme.jokerAccent}" stroke-width="1.4" stroke-dasharray="3 2"/>
                <polygon points="32,24 35.8,34 46.5,34.5 38,41 41,51.5 32,45.5 23,51.5 26,41 17.5,34.5 28.2,34" fill="${theme.jokerAccent}"/>
                <circle cx="32" cy="39" r="3.2" fill="#fff"/>
                <rect x="12" y="57" width="40" height="14" rx="4" fill="${theme.jokerAccent}"/>
                <text x="32" y="67.5" text-anchor="middle" font-family="Georgia,serif" font-size="9.5" font-weight="700" letter-spacing="1" fill="#fff">JOKER</text>
            `;
        } else if (code === 'FL') {
            corner = 'F';
            cornerColor = theme.flower;
            body = drawFlowerArt(variant, theme) +
                `<text x="32" y="76" text-anchor="middle" font-family="Georgia,serif" font-size="8" font-weight="700" letter-spacing="0.8" fill="${theme.flower}">FLOWER</text>`;
        } else if (code === 'DR') {
            corner = 'R';
            cornerColor = theme.crak;
            body = `
                <text x="32" y="58" text-anchor="middle" font-family="'Noto Serif SC',Georgia,serif" font-size="34" font-weight="700" fill="${theme.crak}">中</text>
                <text x="32" y="75" text-anchor="middle" font-family="system-ui,sans-serif" font-size="7.5" font-weight="700" letter-spacing="0.8" fill="${theme.crak}">RED</text>
            `;
        } else if (code === 'DG') {
            corner = 'G';
            cornerColor = theme.bam;
            body = `
                <text x="32" y="58" text-anchor="middle" font-family="'Noto Serif SC',Georgia,serif" font-size="32" font-weight="700" fill="${theme.bam}">發</text>
                <text x="32" y="75" text-anchor="middle" font-family="system-ui,sans-serif" font-size="7.5" font-weight="700" letter-spacing="0.8" fill="${theme.bam}">GREEN</text>
            `;
        } else if (code === 'DW') {
            corner = '0';
            cornerColor = theme.soap;
            body = `
                <rect x="13" y="23" width="38" height="44" rx="5" fill="none" stroke="${theme.soap}" stroke-width="3"/>
                <rect x="18" y="28" width="28" height="34" rx="2.5" fill="none" stroke="${theme.soap}" stroke-width="1.3" stroke-dasharray="4 2.5"/>
                <text x="32" y="76.5" text-anchor="middle" font-family="system-ui,sans-serif" font-size="7.5" font-weight="700" letter-spacing="0.7" fill="${theme.soap}">SOAP</text>
            `;
        } else if (code.startsWith('W')) {
            corner = code[1];
            cornerColor = theme.wind;
            body = `
                <text x="32" y="58" text-anchor="middle" font-family="'Noto Serif SC',Georgia,serif" font-size="33" font-weight="700" fill="${theme.wind}">${WIND_CHARS[code] || code[1]}</text>
                <text x="32" y="75" text-anchor="middle" font-family="system-ui,sans-serif" font-size="7.5" font-weight="700" letter-spacing="1" fill="${theme.wind}">WIND</text>
            `;
        } else {
            const num = parseInt(code[0], 10);
            const suit = code[1];
            corner = String(num);
            if (suit === 'D') {
                cornerColor = theme.dot;
                const pts = DOT_LAYOUTS[num] || [];
                body = pts.map(([x, y, r, alt]) =>
                    drawDot(x, y, r, alt ? theme.dotAlt : theme.dot, alt ? theme.dot : theme.dotAlt, num === 1)
                ).join('');
            } else if (suit === 'B') {
                cornerColor = theme.bam;
                body = drawBams(num, theme);
            } else if (suit === 'C') {
                cornerColor = theme.crak;
                body = `
                    <text x="32" y="45" text-anchor="middle" font-family="'Noto Serif SC',Georgia,serif" font-size="25" font-weight="700" fill="${theme.crakSub}">${CHINESE_NUMS[num] || num}</text>
                    <text x="32" y="71" text-anchor="middle" font-family="'Noto Serif SC',Georgia,serif" font-size="23" font-weight="700" fill="${theme.crak}">萬</text>
                `;
            }
        }

        const suitTag = code.length === 2 && !code.startsWith('W') && !code.startsWith('D') && code !== 'FL' && code !== 'JK'
            ? code[1] : '';

        return `<svg class="tile-svg" viewBox="0 0 64 86" xmlns="http://www.w3.org/2000/svg" aria-label="${code}">
            <rect x="1.5" y="1.5" width="61" height="83" rx="8.5" fill="${faceBg}" stroke="${theme.border}" stroke-width="2"/>
            <path d="M5,78 Q32,84 59,78 L59,81 Q32,86 5,81 Z" fill="${theme.faceShadow}" opacity="0.65"/>
            <text x="9" y="17" font-family="system-ui,-apple-system,sans-serif" font-size="12.5" font-weight="800" fill="${cornerColor}">${corner}</text>
            ${suitTag ? `<text x="55" y="16" text-anchor="end" font-family="system-ui,sans-serif" font-size="8.5" font-weight="700" fill="${cornerColor}" opacity="0.65">${suitTag}</text>` : ''}
            ${body}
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
    // TACTILE WEB AUDIO SOUND SYNTHESIZER (Ivory Tile Clacks & Parlor Chimes)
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
            // Short woody/ivory resonant transient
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
