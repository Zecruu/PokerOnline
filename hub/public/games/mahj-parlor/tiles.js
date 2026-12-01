/**
 * Mahj Parlor — Hand-Crafted Designer SVG Tile Collections & Tactile Audio
 *
 * Collections:
 * - porcelain (Default) — Classic Porcelain & Emerald Jade Parlor
 * - miami               — Miami Art Deco (Flamingos, Palms, Sunburst Rings, South Beach Teal & Coral)
 * - christmas           — Christmas Parlor (Ornaments, Holly & Poinsettia, Pine Tree, Star, Snowflakes)
 * - medieval            — Medieval Heraldry (Vellum Shields, Tudor Rose, Royal Crown, Castle Tapestry)
 * - blossom             — Parlor Blossom (Blush Rose Porcelain & Sakura Petals)
 * - jade                — Midnight Jade (Smoked Imperial Jade & Gold Leaf)
 *
 * Every set preserves high-legibility top color stripes, corner indices, and crisp English bottom badges.
 */
(function (root) {
    'use strict';

    const TILE_THEMES = {
        porcelain: {
            id: 'porcelain',
            name: 'Classic Porcelain',
            tagline: 'Default • Warm ivory & emerald jade parlor',
            motif: 'classic',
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
        miami: {
            id: 'miami',
            name: 'Miami Art Deco',
            tagline: 'South Beach turquoise, flamingo coral & sunset gold',
            motif: 'miami',
            face: '#fffdf9',
            faceShadow: '#d8f1f2',
            border: '#79cfd4',
            back: '#0b7b8a',
            backAccent: '#ff70a6',
            dot: '#008ea1',
            dotAlt: '#ff477e',
            bam: '#00966e',
            bamAlt: '#008ea1',
            crak: '#e63973',
            crakSub: '#16384c',
            wind: '#15465e',
            soap: '#008ea1',
            flower: '#ff4f8b',
            jokerBg: '#fff1f7',
            jokerAccent: '#e67e00',
            tableBg: 'radial-gradient(ellipse at 50% 40%, #0e6f7d 0%, #0a495c 58%, #10253f 100%)'
        },
        christmas: {
            id: 'christmas',
            name: 'Christmas Parlor',
            tagline: 'Holly crimson, pine ornaments, snowflakes & gold star',
            motif: 'christmas',
            face: '#fffef9',
            faceShadow: '#e6dfd1',
            border: '#cfa95b',
            back: '#9c1b22',
            backAccent: '#f5d682',
            dot: '#1b5e96',
            dotAlt: '#b91c1c',
            bam: '#166b3c',
            bamAlt: '#b91c1c',
            crak: '#b91c1c',
            crakSub: '#144528',
            wind: '#1c3d52',
            soap: '#1b5e96',
            flower: '#c41e3a',
            jokerBg: '#fff8e0',
            jokerAccent: '#c48a14',
            tableBg: 'radial-gradient(ellipse at 50% 40%, #1b5936 0%, #113b24 62%, #241012 100%)'
        },
        medieval: {
            id: 'medieval',
            name: 'Medieval Heraldry',
            tagline: 'Aged parchment, royal shields, Tudor roses & crown',
            motif: 'medieval',
            face: '#f6eedb',
            faceShadow: '#d8caa9',
            border: '#9e824c',
            back: '#4a1820',
            backAccent: '#dfb458',
            dot: '#1d4382',
            dotAlt: '#9e1c24',
            bam: '#1d5e3b',
            bamAlt: '#8c6419',
            crak: '#9e1c24',
            crakSub: '#2b231d',
            wind: '#2e241d',
            soap: '#1d4382',
            flower: '#a62639',
            jokerBg: '#f9edd0',
            jokerAccent: '#9c6b11',
            tableBg: 'radial-gradient(ellipse at 50% 42%, #4a222b 0%, #2f161d 62%, #190d11 100%)'
        },
        blossom: {
            id: 'blossom',
            name: 'Parlor Blossom',
            tagline: 'Blush rose porcelain, sakura petals & antique gold',
            motif: 'blossom',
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
        jade: {
            id: 'jade',
            name: 'Midnight Jade',
            tagline: 'Imperial smoked jade lacquer & gilded ivory',
            motif: 'jade',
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

    // ─── THEME-SPECIFIC FACE DECORATIONS ────────────────────────────────────
    function drawThemeFaceAccent(theme) {
        if (theme.motif === 'miami') {
            // Art Deco stepped corner rays
            return `
                <path d="M5,23 L5,62 M59,23 L59,62" stroke="${theme.dot}" stroke-width="0.9" opacity="0.28"/>
                <path d="M6,23 L11,23 M53,23 L58,23 M6,62 L11,62 M53,62 L58,62" stroke="${theme.dotAlt}" stroke-width="1.2" opacity="0.45"/>
            `;
        }
        if (theme.motif === 'christmas') {
            // Subtle holiday gold filigree frame
            return `
                <rect x="4.5" y="21.5" width="55" height="42.5" rx="4" fill="none" stroke="${theme.jokerAccent}" stroke-width="0.9" opacity="0.35"/>
                <circle cx="8" cy="25" r="1.4" fill="${theme.crak}" opacity="0.45"/>
                <circle cx="56" cy="25" r="1.4" fill="${theme.bam}" opacity="0.45"/>
            `;
        }
        if (theme.motif === 'medieval') {
            // Illuminated manuscript double border & rivets
            return `
                <rect x="4.5" y="21.5" width="55" height="42.5" rx="3" fill="none" stroke="${theme.border}" stroke-width="1.1" opacity="0.5"/>
                <circle cx="7.5" cy="24.5" r="1.3" fill="${theme.jokerAccent}" opacity="0.65"/>
                <circle cx="56.5" cy="24.5" r="1.3" fill="${theme.jokerAccent}" opacity="0.65"/>
                <circle cx="7.5" cy="61" r="1.3" fill="${theme.jokerAccent}" opacity="0.65"/>
                <circle cx="56.5" cy="61" r="1.3" fill="${theme.jokerAccent}" opacity="0.65"/>
            `;
        }
        return '';
    }

    // ─── DOTS (Theme-Aware: Classic Lotus, Miami Sunburst, Christmas Ornaments, Medieval Shields) ───
    function drawDot(x, y, r, color, altColor, isOrnate, theme) {
        if (theme.motif === 'christmas') {
            if (isOrnate && r > 9) {
                // Large Christmas ornament with gold crown & snowflake
                return `
                    <rect x="${x - 3.2}" y="${y - r - 2.6}" width="6.4" height="3.2" rx="1" fill="${theme.jokerAccent}"/>
                    <circle cx="${x}" cy="${y}" r="${r}" fill="${altColor}"/>
                    <circle cx="${x}" cy="${y}" r="${r * 0.72}" fill="none" stroke="${theme.jokerAccent}" stroke-width="1.4" stroke-dasharray="3 2"/>
                    <path d="M${x},${y - 5.5} L${x},${y + 5.5} M${x - 5.5},${y} L${x + 5.5},${y} M${x - 3.8},${y - 3.8} L${x + 3.8},${y + 3.8} M${x + 3.8},${y - 3.8} L${x - 3.8},${y + 3.8}" stroke="#fff" stroke-width="1.4" stroke-linecap="round"/>
                `;
            }
            return `
                <rect x="${x - 1.6}" y="${y - r - 1.5}" width="3.2" height="2" rx="0.6" fill="${theme.jokerAccent}"/>
                <circle cx="${x}" cy="${y}" r="${r}" fill="${color}"/>
                <path d="M${x - r * 0.6},${y} L${x + r * 0.6},${y}" stroke="${theme.jokerAccent}" stroke-width="1.2" opacity="0.9"/>
                <circle cx="${x - r * 0.28}" cy="${y - r * 0.28}" r="${r * 0.2}" fill="#fff" opacity="0.85"/>
            `;
        }
        if (theme.motif === 'miami') {
            if (isOrnate && r > 9) {
                // Art Deco Sunset Medallion
                return `
                    <circle cx="${x}" cy="${y}" r="${r}" fill="${altColor}" opacity="0.18"/>
                    <circle cx="${x}" cy="${y}" r="${r}" fill="none" stroke="${color}" stroke-width="2.2"/>
                    <polygon points="${x},${y - r + 2} ${x + r * 0.7},${y} ${x},${y + r - 2} ${x - r * 0.7},${y}" fill="${altColor}" opacity="0.88"/>
                    <circle cx="${x}" cy="${y}" r="${r * 0.35}" fill="${theme.jokerAccent}"/>
                    <circle cx="${x}" cy="${y}" r="${r * 0.14}" fill="#fff"/>
                `;
            }
            return `
                <circle cx="${x}" cy="${y}" r="${r}" fill="${color}"/>
                <circle cx="${x}" cy="${y}" r="${r * 0.56}" fill="none" stroke="${theme.jokerAccent}" stroke-width="1.3"/>
                <circle cx="${x}" cy="${y}" r="${r * 0.22}" fill="#fff"/>
            `;
        }
        if (theme.motif === 'medieval') {
            if (isOrnate && r > 9) {
                // Royal Heraldic Medallion Shield
                return `
                    <circle cx="${x}" cy="${y}" r="${r}" fill="${theme.jokerAccent}" opacity="0.22"/>
                    <circle cx="${x}" cy="${y}" r="${r}" fill="none" stroke="${color}" stroke-width="2.2"/>
                    <path d="M${x - 7},${y - 6} L${x + 7},${y - 6} L${x + 7},${y + 1} Q${x + 7},${y + 7.5} ${x},${y + 9.5} Q${x - 7},${y + 7.5} ${x - 7},${y + 1} Z" fill="${altColor}" stroke="${theme.jokerAccent}" stroke-width="1.3"/>
                    <path d="M${x},${y - 4.5} L${x},${y + 6.5} M${x - 4.5},${y} L${x + 4.5},${y}" stroke="${theme.jokerAccent}" stroke-width="1.5"/>
                `;
            }
            return `
                <circle cx="${x}" cy="${y}" r="${r}" fill="${color}" stroke="${theme.jokerAccent}" stroke-width="1"/>
                <polygon points="${x},${y - r * 0.55} ${x + r * 0.55},${y} ${x},${y + r * 0.55} ${x - r * 0.55},${y}" fill="#fdf6e3"/>
            `;
        }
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
            if (theme.motif === 'miami') {
                // Miami Pink Flamingo emblem for 1 Bam!
                return `
                    <g transform="translate(32,46)">
                        <circle cx="0" cy="0" r="14" fill="${theme.dot}" opacity="0.14"/>
                        <path d="M-3,12 L-3,3 M1,12 L-1,5" stroke="${theme.dotAlt}" stroke-width="1.7" stroke-linecap="round"/>
                        <ellipse cx="-1" cy="1" rx="8.5" ry="5.5" fill="${theme.dotAlt}"/>
                        <path d="M5,0 C9,-3 8,-10 3,-11 C0,-11 -1,-8 1,-7" fill="none" stroke="${theme.dotAlt}" stroke-width="3" stroke-linecap="round"/>
                        <circle cx="2.5" cy="-10.5" r="2.6" fill="${theme.dotAlt}"/>
                        <path d="M0,-10.5 L-3.8,-9 L0,-8.2 Z" fill="#1f2937"/>
                        <circle cx="2" cy="-11" r="0.8" fill="#fff"/>
                    </g>
                `;
            }
            if (theme.motif === 'christmas') {
                // Festive Christmas Pine Tree with Gold Star!
                return `
                    <g transform="translate(32,46)">
                        <rect x="-2.4" y="8" width="4.8" height="5" rx="1" fill="#6b3e26"/>
                        <polygon points="0,-11 -11,1 11,1" fill="${theme.bam}"/>
                        <polygon points="0,-4 -13,9 13,9" fill="${theme.bam}"/>
                        <polygon points="0,-16 1.8,-12 6,-12 2.6,-9.5 3.8,-5.8 0,-8 -3.8,-5.8 -2.6,-9.5 -6,-12 -1.8,-12" fill="${theme.jokerAccent}"/>
                        <circle cx="-4" cy="4" r="1.8" fill="${theme.crak}"/>
                        <circle cx="4" cy="5" r="1.8" fill="${theme.jokerAccent}"/>
                        <circle cx="1" cy="-2" r="1.6" fill="${theme.crak}"/>
                    </g>
                `;
            }
            if (theme.motif === 'medieval') {
                // Heraldic Emerald & Gold Crest Shield for 1 Bam!
                return `
                    <g transform="translate(32,45)">
                        <path d="M-11,-11 L11,-11 L11,1 Q11,11 0,15 Q-11,11 -11,1 Z" fill="${theme.bam}" stroke="${theme.jokerAccent}" stroke-width="2"/>
                        <path d="M-6,-6 L6,6 M6,-6 L-6,6" stroke="${theme.jokerAccent}" stroke-width="2" stroke-linecap="round"/>
                        <circle cx="0" cy="0" r="3.5" fill="#fdf6e3"/>
                    </g>
                `;
            }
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

    // ─── FLOWERS (Theme-Specific: Tropical Palm/Hibiscus, Christmas Holly/Poinsettia, Medieval Tudor Rose) ───
    function drawFlowerArt(variant, theme) {
        if (theme.motif === 'miami') {
            // Tropical Palm Tree over Sunset Sun!
            return `
                <g transform="translate(32,46)">
                    <circle cx="0" cy="-3" r="11" fill="${theme.jokerAccent}" opacity="0.28"/>
                    <path d="M-2,13 Q-1,2 2,-6" stroke="#8a5a36" stroke-width="3.2" fill="none" stroke-linecap="round"/>
                    <path d="M2,-6 Q-8,-12 -14,-5 Q-6,-7 2,-6 Z" fill="${theme.bam}"/>
                    <path d="M2,-6 Q12,-12 15,-4 Q8,-7 2,-6 Z" fill="${theme.bam}"/>
                    <path d="M2,-6 Q-9,-2 -12,4 Q-4,0 2,-6 Z" fill="${theme.dot}"/>
                    <path d="M2,-6 Q11,-1 13,5 Q6,0 2,-6 Z" fill="${theme.dot}"/>
                    <circle cx="2" cy="-5" r="2.2" fill="${theme.flower}"/>
                </g>
            `;
        }
        if (theme.motif === 'christmas') {
            // Festive Holly Leaves & Red Berries!
            return `
                <g transform="translate(32,45)">
                    <path d="M0,0 C-6,-10 -15,-8 -14,2 C-10,3 -6,7 0,3 Z" fill="${theme.bam}"/>
                    <path d="M0,0 C6,-10 15,-8 14,2 C10,3 6,7 0,3 Z" fill="${theme.bam}"/>
                    <path d="M0,2 C-5,8 -2,15 0,15 C2,15 5,8 0,2 Z" fill="${theme.bam}"/>
                    <circle cx="-3.5" cy="1" r="3.6" fill="${theme.crak}"/>
                    <circle cx="3.5" cy="1" r="3.6" fill="${theme.crak}"/>
                    <circle cx="0" cy="-3.5" r="3.8" fill="${theme.crak}"/>
                    <circle cx="-1" cy="-4.5" r="1" fill="#fff" opacity="0.8"/>
                </g>
            `;
        }
        if (theme.motif === 'medieval') {
            // Royal Tudor Rose with Gold Center!
            return `
                <g transform="translate(32,45)">
                    <circle cx="0" cy="-8.5" r="6.5" fill="${theme.flower}"/>
                    <circle cx="8.5" cy="-2" r="6.5" fill="${theme.flower}"/>
                    <circle cx="5.5" cy="7.5" r="6.5" fill="${theme.flower}"/>
                    <circle cx="-5.5" cy="7.5" r="6.5" fill="${theme.flower}"/>
                    <circle cx="-8.5" cy="-2" r="6.5" fill="${theme.flower}"/>
                    <circle cx="0" cy="-4.5" r="3.4" fill="#fdf6e3"/>
                    <circle cx="4.3" cy="-1" r="3.4" fill="#fdf6e3"/>
                    <circle cx="2.7" cy="4" r="3.4" fill="#fdf6e3"/>
                    <circle cx="-2.7" cy="4" r="3.4" fill="#fdf6e3"/>
                    <circle cx="-4.3" cy="-1" r="3.4" fill="#fdf6e3"/>
                    <circle cx="0" cy="0.5" r="3.8" fill="${theme.jokerAccent}"/>
                </g>
            `;
        }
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

    // ─── JOKERS (Theme-Specific: Neon Sunburst, Christmas Star & Wreath, Medieval Royal Crown) ───
    function drawJokerArt(theme) {
        if (theme.motif === 'miami') {
            return `
                <rect x="5" y="5" width="54" height="76" rx="6" fill="none" stroke="${theme.dotAlt}" stroke-width="1.4" stroke-dasharray="4 2"/>
                <g transform="translate(32,43)">
                    <circle cx="0" cy="0" r="14" fill="${theme.dot}" opacity="0.18"/>
                    <polygon points="0,-15 3.5,-5 14,-5 5.5,1 8.5,12 0,5.5 -8.5,12 -5.5,1 -14,-5 -3.5,-5" fill="${theme.dotAlt}"/>
                    <circle cx="0" cy="0" r="4.5" fill="${theme.jokerAccent}"/>
                    <circle cx="0" cy="0" r="1.8" fill="#fff"/>
                </g>
            `;
        }
        if (theme.motif === 'christmas') {
            return `
                <rect x="5" y="5" width="54" height="76" rx="6" fill="none" stroke="${theme.jokerAccent}" stroke-width="1.4"/>
                <g transform="translate(32,43)">
                    <circle cx="0" cy="0" r="13.5" fill="none" stroke="${theme.bam}" stroke-width="4"/>
                    <polygon points="0,-13 2.8,-4 12,-4 4.5,1.5 7.2,10.5 0,5 -7.2,10.5 -4.5,1.5 -12,-4 -2.8,-4" fill="${theme.jokerAccent}"/>
                    <circle cx="0" cy="-13" r="2.4" fill="${theme.crak}"/>
                    <circle cx="0" cy="13" r="2.4" fill="${theme.crak}"/>
                </g>
            `;
        }
        if (theme.motif === 'medieval') {
            return `
                <rect x="5" y="5" width="54" height="76" rx="6" fill="none" stroke="${theme.jokerAccent}" stroke-width="1.4"/>
                <g transform="translate(32,45)">
                    <path d="M-13,8 L-15,-6 L-6,1 L0,-11 L6,1 L15,-6 L13,8 Z" fill="${theme.jokerAccent}" stroke="#5c3d08" stroke-width="1.2"/>
                    <rect x="-13" y="8" width="26" height="4" rx="1.5" fill="${theme.crak}"/>
                    <circle cx="0" cy="-12" r="2.2" fill="${theme.crak}"/>
                    <circle cx="-15" cy="-7" r="1.8" fill="${theme.dot}"/>
                    <circle cx="15" cy="-7" r="1.8" fill="${theme.dot}"/>
                    <circle cx="0" cy="4" r="2" fill="#fff"/>
                </g>
            `;
        }
        return `
            <rect x="5" y="5" width="54" height="76" rx="6" fill="none" stroke="${theme.jokerAccent}" stroke-width="1.3" stroke-dasharray="3 2"/>
            <polygon points="32,26 36,36 47,36.5 38.2,43 41.2,53.5 32,47.5 22.8,53.5 25.8,43 17,36.5 28,36" fill="${theme.jokerAccent}"/>
            <circle cx="32" cy="41" r="3.4" fill="#fff"/>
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
            body = drawJokerArt(theme);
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
            body = `<text x="32" y="53" text-anchor="middle" font-family="'Noto Serif SC',Georgia,serif" font-size="31" font-weight="700" fill="${theme.crak}">中</text>`;
        } else if (code === 'DG') {
            corner = 'G';
            topRight = 'DRG';
            accentColor = theme.bam;
            badgeLabel = 'GRN DRG';
            body = `<text x="32" y="53" text-anchor="middle" font-family="'Noto Serif SC',Georgia,serif" font-size="30" font-weight="700" fill="${theme.bam}">發</text>`;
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
            body = `<text x="32" y="54" text-anchor="middle" font-family="'Noto Serif SC',Georgia,serif" font-size="31" font-weight="700" fill="${theme.wind}">${wi.ch}</text>`;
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
                    drawDot(x, y, r, alt ? theme.dotAlt : theme.dot, alt ? theme.dot : theme.dotAlt, num === 1, theme)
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
            <path d="M8,2.5 L56,2.5 Q61.5,2.5 61.5,7.5 L2.5,7.5 Q2.5,2.5 8,2.5 Z" fill="${accentColor}" opacity="0.92"/>
            ${drawThemeFaceAccent(theme)}
            <text x="7.5" y="21" font-family="system-ui,-apple-system,sans-serif" font-size="14" font-weight="900" fill="${accentColor}">${corner}</text>
            ${topRight ? `<text x="56.5" y="19" text-anchor="end" font-family="system-ui,-apple-system,sans-serif" font-size="8.2" font-weight="900" fill="${accentColor}" opacity="0.88">${topRight}</text>` : ''}
            ${body}
            ${renderBottomBadge(badgeLabel, accentColor, '#ffffff')}
        </svg>`;
    }

    function renderTileBackSVG(themeId) {
        const theme = TILE_THEMES[themeId] || TILE_THEMES.porcelain;
        let centerArt = `
            <circle cx="32" cy="43" r="11" fill="none" stroke="${theme.backAccent}" stroke-width="1.4" opacity="0.8"/>
            <polygon points="32,34 36,43 32,52 28,43" fill="${theme.backAccent}" opacity="0.75"/>
        `;
        if (theme.motif === 'miami') {
            // Art Deco Scalloped Fan Rays
            centerArt = `
                <path d="M14,54 A18,18 0 0,1 50,54" fill="none" stroke="${theme.backAccent}" stroke-width="1.5"/>
                <path d="M20,54 A12,12 0 0,1 44,54" fill="none" stroke="#ffd166" stroke-width="1.3"/>
                <line x1="32" y1="54" x2="32" y2="30" stroke="#ffd166" stroke-width="1.2"/>
                <line x1="32" y1="54" x2="18" y2="38" stroke="${theme.backAccent}" stroke-width="1.2"/>
                <line x1="32" y1="54" x2="46" y2="38" stroke="${theme.backAccent}" stroke-width="1.2"/>
            `;
        } else if (theme.motif === 'christmas') {
            // Gilded 8-Point Snowflake
            centerArt = `
                <g stroke="${theme.backAccent}" stroke-width="1.6" stroke-linecap="round">
                    <line x1="32" y1="28" x2="32" y2="58"/>
                    <line x1="17" y1="43" x2="47" y2="43"/>
                    <line x1="21.5" y1="32.5" x2="42.5" y2="53.5"/>
                    <line x1="42.5" y1="32.5" x2="21.5" y2="53.5"/>
                </g>
                <circle cx="32" cy="43" r="4" fill="${theme.backAccent}"/>
            `;
        } else if (theme.motif === 'medieval') {
            // Heraldic Diamond Crest Shield
            centerArt = `
                <path d="M21,31 L43,31 L43,43 Q43,53 32,58 Q21,53 21,43 Z" fill="none" stroke="${theme.backAccent}" stroke-width="1.8"/>
                <line x1="32" y1="34" x2="32" y2="53" stroke="${theme.backAccent}" stroke-width="1.6"/>
                <line x1="24" y1="42" x2="40" y2="42" stroke="${theme.backAccent}" stroke-width="1.6"/>
            `;
        }

        return `<svg class="tile-svg" viewBox="0 0 64 86" xmlns="http://www.w3.org/2000/svg">
            <rect x="1.5" y="1.5" width="61" height="83" rx="8.5" fill="${theme.back}" stroke="${theme.backAccent}" stroke-width="2"/>
            <rect x="7" y="7" width="50" height="72" rx="5" fill="none" stroke="${theme.backAccent}" stroke-width="1.2" opacity="0.7"/>
            ${centerArt}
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
