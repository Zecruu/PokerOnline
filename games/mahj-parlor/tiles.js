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
        },
        safari: {
            id: 'safari',
            name: 'Safari Leopard',
            tagline: 'Animal Print • Golden leopard rosettes & savanna paw',
            motif: 'safari',
            face: '#fcf6ea',
            faceShadow: '#e4d3b3',
            border: '#c29349',
            back: '#c88c2b',
            backAccent: '#3d2410',
            dot: '#1e5388',
            dotAlt: '#b85c14',
            bam: '#1e7544',
            bamAlt: '#8c5319',
            crak: '#b53124',
            crakSub: '#3d2410',
            wind: '#3b2412',
            soap: '#1e5388',
            flower: '#c45b1a',
            jokerBg: '#fff3d6',
            jokerAccent: '#9e620d',
            tableBg: 'radial-gradient(ellipse at 50% 42%, #593b21 0%, #3a2413 62%, #1f1309 100%)'
        },
        zebra: {
            id: 'zebra',
            name: 'Zebra Luxe',
            tagline: 'Animal Print • Bold monochrome stripes & jewel pops',
            motif: 'zebra',
            face: '#ffffff',
            faceShadow: '#e2e5ea',
            border: '#27272a',
            back: '#18181b',
            backAccent: '#f5f5f4',
            dot: '#1d4ed8',
            dotAlt: '#db2777',
            bam: '#059669',
            bamAlt: '#18181b',
            crak: '#dc2626',
            crakSub: '#18181b',
            wind: '#18181b',
            soap: '#1d4ed8',
            flower: '#db2777',
            jokerBg: '#fefce8',
            jokerAccent: '#ca8a04',
            tableBg: 'radial-gradient(ellipse at 50% 42%, #2b303a 0%, #191c24 65%, #0d0f14 100%)'
        },
        rainbow: {
            id: 'rainbow',
            name: 'Prism Rainbow',
            tagline: 'Rainbow • Vibrant full-spectrum prism & shooting star',
            motif: 'rainbow',
            face: '#ffffff',
            faceShadow: '#e3e8f5',
            border: '#a78bfa',
            back: '#4f46e5',
            backAccent: '#fde047',
            dot: '#2563eb',
            dotAlt: '#ec4899',
            bam: '#16a34a',
            bamAlt: '#0891b2',
            crak: '#e11d48',
            crakSub: '#7c3aed',
            wind: '#4338ca',
            soap: '#2563eb',
            flower: '#d946ef',
            jokerBg: '#faf5ff',
            jokerAccent: '#d97706',
            tableBg: 'radial-gradient(ellipse at 50% 40%, #3730a3 0%, #251d6e 58%, #15103d 100%)'
        },
        pastelrainbow: {
            id: 'pastelrainbow',
            name: 'Pastel Rainbow',
            tagline: 'Rainbow • Soft sherbet spectrum, butterfly & clouds',
            motif: 'pastelrainbow',
            face: '#fffdf9',
            faceShadow: '#f0e7f8',
            border: '#d8b4fe',
            back: '#8b5cf6',
            backAccent: '#fef08a',
            dot: '#3b82f6',
            dotAlt: '#f472b6',
            bam: '#10b981',
            bamAlt: '#38bdf8',
            crak: '#ec4899',
            crakSub: '#8b5cf6',
            wind: '#6366f1',
            soap: '#3b82f6',
            flower: '#f472b6',
            jokerBg: '#fff7fb',
            jokerAccent: '#d97706',
            tableBg: 'radial-gradient(ellipse at 50% 40%, #5b4c8c 0%, #3d3266 60%, #231c42 100%)'
        }
    };

    const RAINBOW_COLORS = ['#ef4444', '#f97316', '#eab308', '#22c55e', '#3b82f6', '#8b5cf6', '#ec4899', '#06b6d4', '#f59e0b'];
    const PASTEL_COLORS = ['#f472b6', '#fb923c', '#facc15', '#34d399', '#60a5fa', '#a78bfa', '#f9a8d4', '#38bdf8', '#c084fc'];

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
        if (theme.motif === 'safari') {
            // Subtle leopard rosettes in the 4 inner corners
            return `
                <g opacity="0.34">
                    <circle cx="8" cy="26" r="2.6" fill="#d99636" stroke="#3d2410" stroke-width="1.2" stroke-dasharray="3 1.5"/>
                    <circle cx="56" cy="26" r="2.6" fill="#d99636" stroke="#3d2410" stroke-width="1.2" stroke-dasharray="3 1.5"/>
                    <circle cx="8" cy="60" r="2.6" fill="#d99636" stroke="#3d2410" stroke-width="1.2" stroke-dasharray="3 1.5"/>
                    <circle cx="56" cy="60" r="2.6" fill="#d99636" stroke="#3d2410" stroke-width="1.2" stroke-dasharray="3 1.5"/>
                </g>
            `;
        }
        if (theme.motif === 'zebra') {
            // Sleek monochrome zebra side accents
            return `
                <g stroke="#18181b" stroke-width="1.7" stroke-linecap="round" opacity="0.22">
                    <path d="M3,26 Q7,28 3,31 M3,36 Q8,39 3,42 M3,49 Q7,52 3,55"/>
                    <path d="M61,26 Q57,28 61,31 M61,36 Q56,39 61,42 M61,49 Q57,52 61,55"/>
                </g>
            `;
        }
        if (theme.motif === 'rainbow' || theme.motif === 'pastelrainbow') {
            // Shimmering 6-band spectrum stripe along inner top edge
            const cols = theme.motif === 'rainbow'
                ? ['#ef4444', '#f97316', '#eab308', '#22c55e', '#3b82f6', '#a855f7']
                : ['#f9a8d4', '#fdba74', '#fde68a', '#86efac', '#93c5fd', '#c4b5fd'];
            return cols.map((c, i) =>
                `<rect x="${4 + i * 9.33}" y="21.5" width="9.33" height="2.4" fill="${c}" opacity="0.88"/>`
            ).join('');
        }
        return '';
    }

    // ─── DOTS (Theme-Aware across all 10 Designer Sets) ───
    function drawDot(x, y, r, color, altColor, isOrnate, theme, idx) {
        if (theme.motif === 'safari') {
            if (isOrnate && r > 9) {
                return `
                    <circle cx="${x}" cy="${y}" r="${r}" fill="#e2a84b" opacity="0.28"/>
                    <circle cx="${x}" cy="${y}" r="${r}" fill="none" stroke="#3d2410" stroke-width="2.4" stroke-dasharray="6 2.5"/>
                    <circle cx="${x}" cy="${y}" r="${r * 0.62}" fill="#c88c2b" stroke="#3d2410" stroke-width="1.5" stroke-dasharray="4 2"/>
                    <circle cx="${x}" cy="${y}" r="${r * 0.28}" fill="${color}"/>
                `;
            }
            return `
                <circle cx="${x}" cy="${y}" r="${r}" fill="#d99636" stroke="#3d2410" stroke-width="1.6" stroke-dasharray="4.5 1.8"/>
                <circle cx="${x}" cy="${y}" r="${r * 0.48}" fill="${color}"/>
            `;
        }
        if (theme.motif === 'zebra') {
            if (isOrnate && r > 9) {
                return `
                    <circle cx="${x}" cy="${y}" r="${r}" fill="#ffffff" stroke="#18181b" stroke-width="2.4"/>
                    <path d="M${x - 9},${y - 4} Q${x},${y - 8} ${x + 9},${y - 4} M${x - 10},${y + 1} Q${x},${y - 2} ${x + 10},${y + 1} M${x - 8},${y + 6} Q${x},${y + 3} ${x + 8},${y + 6}" fill="none" stroke="#18181b" stroke-width="2.2" stroke-linecap="round"/>
                    <circle cx="${x}" cy="${y}" r="4" fill="${altColor}"/>
                `;
            }
            return `
                <circle cx="${x}" cy="${y}" r="${r}" fill="${color}" stroke="#18181b" stroke-width="1.4"/>
                <path d="M${x - r * 0.65},${y - 1} Q${x},${y - r * 0.45} ${x + r * 0.65},${y - 1} M${x - r * 0.55},${y + 2} Q${x},${y + r * 0.25} ${x + r * 0.55},${y + 2}" fill="none" stroke="#fff" stroke-width="1.2" stroke-linecap="round"/>
            `;
        }
        if (theme.motif === 'rainbow' || theme.motif === 'pastelrainbow') {
            const palette = theme.motif === 'rainbow' ? RAINBOW_COLORS : PASTEL_COLORS;
            if (isOrnate && r > 9) {
                return `
                    <circle cx="${x}" cy="${y}" r="${r}" fill="${palette[4]}" opacity="0.22"/>
                    <circle cx="${x}" cy="${y}" r="${r}" fill="none" stroke="${palette[0]}" stroke-width="2.4"/>
                    <circle cx="${x}" cy="${y}" r="${r * 0.72}" fill="none" stroke="${palette[2]}" stroke-width="2.2"/>
                    <circle cx="${x}" cy="${y}" r="${r * 0.45}" fill="none" stroke="${palette[3]}" stroke-width="2.1"/>
                    <circle cx="${x}" cy="${y}" r="${r * 0.22}" fill="${palette[5]}"/>
                `;
            }
            const c = palette[(idx || 0) % palette.length];
            return `
                <circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>
                <circle cx="${x - r * 0.24}" cy="${y - r * 0.24}" r="${r * 0.25}" fill="#fff" opacity="0.78"/>
            `;
        }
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
            if (theme.motif === 'safari') {
                // Leopard Paw Print Emblem for 1 Bam!
                return `
                    <g transform="translate(32,46)">
                        <circle cx="0" cy="0" r="14" fill="#d99636" opacity="0.22"/>
                        <ellipse cx="0" cy="5" rx="7.5" ry="6" fill="#3d2410"/>
                        <ellipse cx="-8.5" cy="-2.5" rx="3" ry="4" transform="rotate(-18 -8.5 -2.5)" fill="${theme.bam}"/>
                        <ellipse cx="-3" cy="-7" rx="3" ry="4.2" transform="rotate(-6 -3 -7)" fill="#3d2410"/>
                        <ellipse cx="3" cy="-7" rx="3" ry="4.2" transform="rotate(6 3 -7)" fill="#3d2410"/>
                        <ellipse cx="8.5" cy="-2.5" rx="3" ry="4" transform="rotate(18 8.5 -2.5)" fill="${theme.bam}"/>
                    </g>
                `;
            }
            if (theme.motif === 'zebra') {
                // Stylized Zebra Crest for 1 Bam!
                return `
                    <g transform="translate(32,46)">
                        <circle cx="0" cy="0" r="14" fill="#18181b"/>
                        <path d="M-11,-5 Q0,-9 11,-5 M-12,0 Q0,-4 12,0 M-11,5 Q0,1 11,5 M-8,9 Q0,6 8,9" fill="none" stroke="#ffffff" stroke-width="2.5" stroke-linecap="round"/>
                        <polygon points="0,-10 3.5,-2 0,2 -3.5,-2" fill="${theme.bam}"/>
                    </g>
                `;
            }
            if (theme.motif === 'rainbow') {
                // Rainbow Bird of Paradise for 1 Bam!
                return `
                    <g transform="translate(32,46)">
                        <path d="M-12,10 Q-4,2 4,8" stroke="#ef4444" stroke-width="3" fill="none" stroke-linecap="round"/>
                        <path d="M-12,6 Q-3,-1 6,5" stroke="#f59e0b" stroke-width="3" fill="none" stroke-linecap="round"/>
                        <path d="M-11,2 Q-2,-4 8,2" stroke="#22c55e" stroke-width="3" fill="none" stroke-linecap="round"/>
                        <path d="M-9,-2 Q0,-7 9,-1" stroke="#3b82f6" stroke-width="3" fill="none" stroke-linecap="round"/>
                        <circle cx="4" cy="-6" r="5" fill="#8b5cf6"/>
                        <path d="M8,-7 L14,-8 L9,-4 Z" fill="#f59e0b"/>
                        <circle cx="5.5" cy="-7" r="1.2" fill="#fff"/>
                    </g>
                `;
            }
            if (theme.motif === 'pastelrainbow') {
                // Dreamy Pastel Rainbow Butterfly for 1 Bam!
                return `
                    <g transform="translate(32,46)">
                        <ellipse cx="-7" cy="-4" rx="7.5" ry="6" fill="#f9a8d4"/>
                        <ellipse cx="7" cy="-4" rx="7.5" ry="6" fill="#93c5fd"/>
                        <ellipse cx="-6" cy="5.5" rx="6" ry="5" fill="#fde68a"/>
                        <ellipse cx="6" cy="5.5" rx="6" ry="5" fill="#86efac"/>
                        <rect x="-1.6" y="-8" width="3.2" height="16" rx="1.6" fill="#6366f1"/>
                        <path d="M-1,-8 Q-4,-13 -6,-12 M1,-8 Q4,-13 6,-12" stroke="#6366f1" stroke-width="1.2" fill="none" stroke-linecap="round"/>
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
        const isRb = theme.motif === 'rainbow' || theme.motif === 'pastelrainbow';
        const rbPal = theme.motif === 'rainbow' ? RAINBOW_COLORS : PASTEL_COLORS;
        return rows.map(([x, y, h, c], idx) => drawBamStick(x, y, h, isRb ? rbPal[idx % rbPal.length] : c)).join('');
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
        if (theme.motif === 'safari') {
            // Golden Leopard Blossom & Paw Center
            return `
                <g transform="translate(32,45)">
                    <circle cx="0" cy="-8.5" r="6.2" fill="#d99636" stroke="#3d2410" stroke-width="1.3"/>
                    <circle cx="8.5" cy="-2" r="6.2" fill="#e6b05c" stroke="#3d2410" stroke-width="1.3"/>
                    <circle cx="5.5" cy="7.5" r="6.2" fill="#d99636" stroke="#3d2410" stroke-width="1.3"/>
                    <circle cx="-5.5" cy="7.5" r="6.2" fill="#e6b05c" stroke="#3d2410" stroke-width="1.3"/>
                    <circle cx="-8.5" cy="-2" r="6.2" fill="#d99636" stroke="#3d2410" stroke-width="1.3"/>
                    <circle cx="0" cy="0.5" r="5" fill="#3d2410"/>
                    <circle cx="0" cy="0.5" r="2.2" fill="#f5d07a"/>
                </g>
            `;
        }
        if (theme.motif === 'zebra') {
            // Hot Pink Hibiscus with Monochrome Zebra Center!
            return `
                <g transform="translate(32,45)">
                    <circle cx="0" cy="-8.5" r="6.5" fill="#db2777"/>
                    <circle cx="8.5" cy="-2" r="6.5" fill="#f43f5e"/>
                    <circle cx="5.5" cy="7.5" r="6.5" fill="#db2777"/>
                    <circle cx="-5.5" cy="7.5" r="6.5" fill="#f43f5e"/>
                    <circle cx="-8.5" cy="-2" r="6.5" fill="#db2777"/>
                    <circle cx="0" cy="0.5" r="5.2" fill="#18181b"/>
                    <path d="M-3.5,-1 Q0,-3 3.5,-1 M-3.5,2 Q0,0 3.5,2" stroke="#fff" stroke-width="1.2" fill="none"/>
                </g>
            `;
        }
        if (theme.motif === 'rainbow' || theme.motif === 'pastelrainbow') {
            // 6-Petal Rainbow Bloom!
            const p = theme.motif === 'rainbow'
                ? ['#ef4444', '#f97316', '#eab308', '#22c55e', '#3b82f6', '#a855f7']
                : ['#f9a8d4', '#fdba74', '#fde68a', '#86efac', '#93c5fd', '#c4b5fd'];
            return `
                <g transform="translate(32,45)">
                    <circle cx="0" cy="-9" r="5.8" fill="${p[0]}"/>
                    <circle cx="7.8" cy="-4.5" r="5.8" fill="${p[1]}"/>
                    <circle cx="7.8" cy="4.5" r="5.8" fill="${p[2]}"/>
                    <circle cx="0" cy="9" r="5.8" fill="${p[3]}"/>
                    <circle cx="-7.8" cy="4.5" r="5.8" fill="${p[4]}"/>
                    <circle cx="-7.8" cy="-4.5" r="5.8" fill="${p[5]}"/>
                    <circle cx="0" cy="0" r="4.8" fill="#ffffff" stroke="#f59e0b" stroke-width="1.5"/>
                    <circle cx="0" cy="0" r="2.2" fill="#f59e0b"/>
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
        if (theme.motif === 'safari') {
            return `
                <rect x="5" y="5" width="54" height="76" rx="6" fill="none" stroke="#3d2410" stroke-width="1.4" stroke-dasharray="4 2"/>
                <g transform="translate(32,44)">
                    <circle cx="0" cy="0" r="14" fill="#e5a94c" opacity="0.32"/>
                    <polygon points="0,-14 3.8,-4.5 14,-4 5.8,2.2 8.8,12 0,6.2 -8.8,12 -5.8,2.2 -14,-4 -3.8,-4.5" fill="#c47d16" stroke="#3d2410" stroke-width="1.2"/>
                    <circle cx="0" cy="1" r="3.4" fill="#3d2410"/>
                </g>
            `;
        }
        if (theme.motif === 'zebra') {
            return `
                <rect x="5" y="5" width="54" height="76" rx="6" fill="none" stroke="#18181b" stroke-width="1.4" stroke-dasharray="5 2.5"/>
                <g transform="translate(32,44)">
                    <circle cx="0" cy="0" r="14" fill="#18181b"/>
                    <path d="M-11,-5 Q0,-9 11,-5 M-11,5 Q0,1 11,5" stroke="#fff" stroke-width="2" fill="none"/>
                    <polygon points="0,-11 3.2,-3 11.5,-3 4.8,1.8 7.4,10 0,5 -7.4,10 -4.8,1.8 -11.5,-3 -3.2,-3" fill="#eab308"/>
                </g>
            `;
        }
        if (theme.motif === 'rainbow' || theme.motif === 'pastelrainbow') {
            const p = theme.motif === 'rainbow'
                ? ['#ef4444', '#f97316', '#eab308', '#22c55e', '#3b82f6', '#a855f7']
                : ['#f9a8d4', '#fdba74', '#fde68a', '#86efac', '#93c5fd', '#c4b5fd'];
            return `
                <g transform="translate(32,51)">
                    <path d="M-18,0 A18,18 0 0,1 18,0" fill="none" stroke="${p[0]}" stroke-width="2.6"/>
                    <path d="M-15.2,0 A15.2,15.2 0 0,1 15.2,0" fill="none" stroke="${p[1]}" stroke-width="2.6"/>
                    <path d="M-12.4,0 A12.4,12.4 0 0,1 12.4,0" fill="none" stroke="${p[2]}" stroke-width="2.6"/>
                    <path d="M-9.6,0 A9.6,9.6 0 0,1 9.6,0" fill="none" stroke="${p[3]}" stroke-width="2.6"/>
                    <path d="M-6.8,0 A6.8,6.8 0 0,1 6.8,0" fill="none" stroke="${p[4]}" stroke-width="2.6"/>
                    <circle cx="-15" cy="1" r="4.5" fill="#fff" stroke="#cbd5e1" stroke-width="0.9"/>
                    <circle cx="15" cy="1" r="4.5" fill="#fff" stroke="#cbd5e1" stroke-width="0.9"/>
                    <polygon points="0,-24 2.2,-18.5 8,-18.5 3.3,-15 5,-9.5 0,-13 -5,-9.5 -3.3,-15 -8,-18.5 -2.2,-18.5" fill="#f59e0b"/>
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
                body = pts.map(([x, y, r, alt], idx) =>
                    drawDot(x, y, r, alt ? theme.dotAlt : theme.dot, alt ? theme.dot : theme.dotAlt, num === 1, theme, idx)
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
        } else if (theme.motif === 'safari') {
            // Leopard Rosette Print Tile Back!
            centerArt = `
                <g fill="#f0c065" stroke="#3d2410" stroke-width="2.1" stroke-dasharray="7 3">
                    <circle cx="21" cy="24" r="5.5"/>
                    <circle cx="43" cy="28" r="5"/>
                    <circle cx="24" cy="44" r="6"/>
                    <circle cx="44" cy="48" r="5.5"/>
                    <circle cx="22" cy="63" r="5"/>
                    <circle cx="41" cy="65" r="5.5"/>
                </g>
            `;
        } else if (theme.motif === 'zebra') {
            // High-Fashion Zebra Stripes + Gold Center Diamond!
            centerArt = `
                <g stroke="#ffffff" stroke-width="3.6" fill="none" stroke-linecap="round">
                    <path d="M11,19 Q32,12 53,19"/>
                    <path d="M11,29 Q32,22 53,29"/>
                    <path d="M11,39 Q32,32 53,39"/>
                    <path d="M11,49 Q32,42 53,49"/>
                    <path d="M11,59 Q32,52 53,59"/>
                    <path d="M11,69 Q32,62 53,69"/>
                </g>
                <polygon points="32,31 42,43 32,55 22,43" fill="#eab308" stroke="#18181b" stroke-width="1.8"/>
            `;
        } else if (theme.motif === 'rainbow' || theme.motif === 'pastelrainbow') {
            // Full Spectrum Stacked Rainbow Stripes + White Star!
            const cols = theme.motif === 'rainbow'
                ? ['#ef4444', '#f97316', '#eab308', '#22c55e', '#3b82f6', '#8b5cf6']
                : ['#f9a8d4', '#fdba74', '#fde68a', '#86efac', '#93c5fd', '#c4b5fd'];
            const bands = cols.map((c, i) =>
                `<rect x="8.5" y="${10 + i * 11}" width="47" height="11" fill="${c}"/>`
            ).join('');
            centerArt = `
                ${bands}
                <polygon points="32,32 34.8,39.5 42.5,39.5 36.2,44.2 38.6,51.5 32,47 25.4,51.5 27.8,44.2 21.5,39.5 29.2,39.5" fill="#ffffff" stroke="#1e1b4b" stroke-width="1.2"/>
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
