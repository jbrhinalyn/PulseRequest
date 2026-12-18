export const ISLANDS = [
  { id: 'west', label: 'West', x: -2.6, z: 0.8 },
  { id: 'center', label: 'Center', x: 0, z: 0 },
  { id: 'east', label: 'East', x: 2.6, z: -0.8 },
] as const;

export const EXIT = { id: 'exit', label: 'Exit', x: 5.2, z: -1.6 } as const;
export const LOCATIONS = [...ISLANDS, EXIT] as const;

export type IslandId = (typeof ISLANDS)[number]['id'];
export type LocationId = (typeof LOCATIONS)[number]['id'];

export interface LevelLocation {
  readonly id: LocationId;
  readonly label: string;
  readonly x: number;
  readonly z: number;
  readonly stars?: number;
}

export interface LevelDefinition {
  readonly id: string;
  readonly number: string;
  readonly title: string;
  readonly description: string;
  readonly fallback: string;
  readonly setting: 'bridge' | 'forest' | 'temple' | 'gateway';
  readonly place: 'island' | 'grove' | 'chamber' | 'constellation';
  readonly sequence?: readonly IslandId[];
  readonly clue?: string;
  readonly locations: readonly LevelLocation[];
}

export const LEVELS: readonly LevelDefinition[] = [
  {
    id: 'rhythm-bridge',
    number: '01',
    title: 'Rhythm Bridge',
    description:
      'Restore three crystals, cross the bridge and enter the portal.',
    fallback: 'Three crystal islands lead to an exit portal.',
    setting: 'bridge',
    place: 'island',
    locations: LOCATIONS,
  },
  {
    id: 'living-forest',
    number: '02',
    title: 'Living Forest',
    description:
      'Explore three groves, awaken their crystals and open the gate.',
    fallback: 'A forest path connects three groves and a sealed exit.',
    setting: 'forest',
    place: 'grove',
    locations: [
      { id: 'west', label: 'Fern Grove', x: -2.6, z: 0.8 },
      { id: 'center', label: 'Willow Grove', x: 0, z: -0.9 },
      { id: 'east', label: 'Moon Grove', x: 2.6, z: 0.5 },
      { id: 'exit', label: 'Exit', x: 5.2, z: -1.6 },
    ],
  },
  {
    id: 'forgotten-temple',
    number: '03',
    title: 'Forgotten Temple',
    description: 'Solve the rune sequence and unlock the temple portal.',
    fallback: 'Three rune chambers surround a sealed stone doorway.',
    setting: 'temple',
    place: 'chamber',
    sequence: ['center', 'west', 'east'],
    clue: 'Activate the shapes from fewest to most sides: 3, 4, 6.',
    locations: [
      { id: 'west', label: 'Square Chamber', x: -2.6, z: 0.8 },
      { id: 'center', label: 'Triangle Chamber', x: 0, z: -0.8 },
      { id: 'east', label: 'Hexagon Chamber', x: 2.6, z: 0.8 },
      { id: 'exit', label: 'Exit', x: 5.2, z: -1.6 },
    ],
  },
  {
    id: 'celestial-gateway',
    number: '04',
    title: 'Celestial Gateway',
    description:
      'Align the constellations and enter the gateway to complete your adventure.',
    fallback: 'Three constellations span a starfield and a sealed gateway.',
    setting: 'gateway',
    place: 'constellation',
    sequence: ['west', 'east', 'center'],
    clue: 'Align the constellations from fewest to most stars: 2, 3, 5.',
    locations: [
      { id: 'west', label: 'Twin Stars (2)', x: -2.6, z: 0.8, stars: 2 },
      { id: 'center', label: 'Crown Stars (5)', x: 0, z: -0.8, stars: 5 },
      { id: 'east', label: 'Triad Stars (3)', x: 2.6, z: 0.8, stars: 3 },
      { id: 'exit', label: 'Exit', x: 5.2, z: -1.6 },
    ],
  },
];
