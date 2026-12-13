// Single source of truth for the game catalog. Used by the homepage,
// library, and profile so ownership counts and listings stay in sync.

export interface Game {
  id: string;
  title: string;
  description: string;
  thumbnail: string;
  href: string;
  badge: string;
  badgeColor: "gold" | "green";
  isFree: boolean;
  price?: number;
  trailerUrl?: string;
}

export const GAMES: Game[] = [
  {
    id: "debt-spin",
    title: "Debt Spin",
    description:
      "Start with $500 and walk the board! Land on Power Card tiles for money, free properties, or power boosters — dodge Debt tiles & rival rent before hitting $1,000 Debt!",
    thumbnail: "/games/debt-spin/thumbnail.svg",
    href: "/games/debt-spin/index.html",
    badge: "NEW",
    badgeColor: "gold",
    isFree: true,
  },
  {
    id: "match-duel",
    title: "Flip Match",
    description:
      "Turn-based card matching against your friends! Flip cards, build streaks, and out-remember rivals online (2–6P), Pass & Play, or vs Memory Bot.",
    thumbnail: "/games/match-duel/thumbnail.svg",
    href: "/games/match-duel/index.html",
    badge: "NEW",
    badgeColor: "gold",
    isFree: true,
  },
  {
    id: "pastel-town",
    title: "Pastel Town",
    description:
      "A cozy Pastel Rainbow isometric city builder! Place homes, bakeries, parks, and police stations — watch cars, cops, and citizens bring your town to life.",
    thumbnail: "/games/pastel-town/thumbnail.svg",
    href: "/games/pastel-town/index.html",
    badge: "NEW",
    badgeColor: "gold",
    isFree: true,
  },
  {
    id: "mahj-parlor",
    title: "Mahj Parlor",
    description:
      "American Mahjong for 2, 3, or 4 players online! Full 2026 Parlor Card, Charleston passing, Jokers, designer porcelain tile sets, and provably fair CSPRNG shuffles.",
    thumbnail: "/games/mahj-parlor/thumbnail.svg",
    href: "/games/mahj-parlor/index.html",
    badge: "NEW",
    badgeColor: "gold",
    isFree: true,
  },
  {
    id: "stick-royale",
    title: "Stick Royale",
    description:
      "Clash-style lane battler with stick-figure units. Elixir, cards, towers, and an augment pick every 30s. Solo, co-op survival, or 1v1.",
    thumbnail: "/games/stick-royale/thumbnail.svg",
    href: "/games/stick-royale/index.html",
    badge: "NEW",
    badgeColor: "green",
    isFree: true,
  },
  {
    id: "graveborn",
    title: "Graveborn",
    description:
      "Necromancer survivor. Auto-fire, auto-raise a capped skeleton army, draft League-style class cards.",
    thumbnail: "/games/graveborn/thumbnail.svg",
    href: "/games/graveborn/index.html",
    badge: "NEW",
    badgeColor: "green",
    isFree: true,
  },
  {
    id: "veltharas-dominion",
    title: "Velthara's Dominion",
    description:
      "Survive endless waves of enemies! Collect XP, level up, and choose powerful upgrades. How long can you last?",
    thumbnail: "https://games.zecrugames.com/veltharas-dominion/velthara-bg.jpg",
    href: "https://games.zecrugames.com/veltharas-dominion/",
    badge: "FEATURED",
    badgeColor: "green",
    isFree: false,
    price: 5,
    trailerUrl: "https://games.zecrugames.com/veltharas-dominion/game-trailer.mp4",
  },
  {
    id: "poker",
    title: "Poker Online",
    description:
      "Texas Hold'em and Blackjack. Play Hold'em with friends or sit a 1v1 blackjack table — host deals, one player bets.",
    thumbnail: "/games/poker/poker_thumbnail.png",
    href: "/games/poker/poker.html",
    badge: "HOT",
    badgeColor: "gold",
    isFree: true,
  },
  {
    id: "zecru-tower-defense",
    title: "Zecru Tower Defense",
    description:
      "Build towers, stop the horde! 5 unique towers, 3 powerful Ascended towers, and 30 waves of enemies. Co-op multiplayer supported.",
    thumbnail: "/games/zecru-tower-defense/thumbnail.png",
    href: "/games/zecru-tower-defense/index.html",
    badge: "NEW",
    badgeColor: "green",
    isFree: true,
  },
  {
    id: "zecru-15-clues",
    title: "Zecru 15 Clues",
    description:
      "One word. One chance. Can you crack the code? Give 1-word clues to help your partner guess 10 hidden words in 15 tries.",
    thumbnail: "/games/zecru-15-clues/thumbnail.svg",
    href: "/games/zecru-15-clues/index.html",
    badge: "NEW",
    badgeColor: "green",
    isFree: true,
  },
  {
    id: "zecru-wordmaster",
    title: "Zecru's WordMaster",
    description:
      "Give clues and guess words — but avoid the doom word! A Codenames-style 2-player word game with a 5x5 grid.",
    thumbnail: "/games/zecru-wordmaster/thumbnail.svg",
    href: "/games/zecru-wordmaster/index.html",
    badge: "NEW",
    badgeColor: "green",
    isFree: true,
  },
  {
    id: "realtyrush",
    title: "RealtyRush",
    description:
      "A strategic real estate board game for 2-6 players. Buy properties, collect rent, play cartel cards, and bankrupt your rivals.",
    thumbnail: "/games/realtyrush/thumbnail.svg",
    href: "/games/realtyrush/index.html",
    badge: "NEW",
    badgeColor: "green",
    isFree: true,
  },
  {
    id: "critter-colony",
    title: "Critter Colony",
    description:
      "Capture critters, build workstations, and automate your colony! AFK gains keep your critters working while you're away.",
    thumbnail: "https://d2f5lfipdzhi8t.cloudfront.net/critter-colony/thumbnail.webp",
    href: "/games/critter-colony/index.html",
    badge: "NEW",
    badgeColor: "green",
    isFree: false,
    price: 5,
  },
  {
    id: "kingdom-conquest",
    title: "Kingdom Conquest",
    description:
      "Medieval AFK tycoon meets card game. Build your kingdom, draw AI-generated cards, raid rivals, and conquer the world map.",
    thumbnail: "/games/kingdom-conquest/thumbnail.svg",
    href: "/kingdom-conquest",
    badge: "NEW",
    badgeColor: "gold",
    isFree: true,
  },
  {
    id: "imposter",
    title: "Who's The Imposter?",
    description:
      "One word. One liar. Play in person or online — everyone gets the word except the imposter. Find the faker!",
    thumbnail: "https://games.zecrugames.com/imposter/thumbnail.png",
    href: "https://games.zecrugames.com/imposter/",
    badge: "NEW",
    badgeColor: "gold",
    isFree: true,
  },
  {
    id: "range-1-10",
    title: "1–10 Range",
    description:
      "The game rolls a range like 1–3 or 6–8. Guess a number inside it — closest to the hidden target wins. Play in person or online.",
    thumbnail: "https://games.zecrugames.com/range-1-10/thumbnail.svg",
    href: "https://games.zecrugames.com/range-1-10/",
    badge: "NEW",
    badgeColor: "gold",
    isFree: true,
  },
  {
    id: "battleship",
    title: "Tactical Waters",
    description:
      "Battleship reimagined. Drop hot/cold bombs and shift your fleet one cell each turn. Share a room code and outmaneuver your rival.",
    thumbnail: "https://games.zecrugames.com/battleship/thumbnail.svg",
    href: "https://games.zecrugames.com/battleship/",
    badge: "NEW",
    badgeColor: "gold",
    isFree: true,
  },
];

// Returns the games a user can actually play right now: free games +
// games in their purchased library + everything if admin/tester.
export function getOwnedGames(opts: {
  ownedIds: string[];
  isAdmin?: boolean;
  isTester?: boolean;
}): Game[] {
  const { ownedIds, isAdmin, isTester } = opts;
  return GAMES.filter((g) => g.isFree || isAdmin || isTester || ownedIds.includes(g.id));
}
