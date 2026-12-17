export type FlavorKey =
  | 'strawberry'
  | 'orange'
  | 'lemon'
  | 'lime'
  | 'blueberry'
  | 'grape'
  | 'cola'
  | 'mint'
  | 'ice';

export type ThemeId =
  | 'original'
  | 'mercury'
  | 'clay'
  | 'prism'
  | 'magma'
  | 'hologram';

export type MatMode = 0 | 1 | 2 | 3 | 4 | 5;

export interface FlavorSpec {
  jelly: string;
  milk: string;
  ink: string;
  word: string;
  clear: [number, number, number];
  lit: [number, number, number];
}

export interface ThemeSpec {
  id: ThemeId;
  name: string;
  subtitle: string;
  matMode: MatMode;
  materialTag: string;
  tagline: string;
  swatch: [string, string];
  colorScheme: 'light' | 'dark';
  openingMilk: string;
  cssTokens: {
    '--glass-base': string;
    '--glint-color': string;
    '--glint-opacity': string;
    '--glow-light-color': string;
    '--dot-hi': string;
    '--wish-dot-bg': string;
    '--bead-alpha': string;
    '--wall-word': string;
  };
  studio: {
    lampIntensity: [number, number, number];
    stripIntensity: [number, number, number];
    ambientFloor: number;
    backdropTextAlpha: number;
    scatterBoost: number;
  };
  flavors: Record<FlavorKey, FlavorSpec>;
}

export const THEME_ORDER: readonly ThemeId[] = [
  'original',
  'mercury',
  'clay',
  'prism',
  'magma',
  'hologram',
] as const;

export const THEMES: Record<ThemeId, ThemeSpec> = {
  original: {
    id: 'original',
    name: 'Original Jelly',
    subtitle: 'Sunlit strawberry glaze',
    matMode: 0,
    materialTag: 'Jelly',
    tagline: 'Original translucent fruit jelly',
    swatch: ['#ef1f52', '#ff9fb2'],
    colorScheme: 'light',
    openingMilk: '#fff4f5',
    cssTokens: {
      '--glass-base': '#ffffff',
      '--glint-color': '#ffffff',
      '--glint-opacity': '1',
      '--glow-light-color': '#ffffff',
      '--dot-hi': '#fff8',
      '--wish-dot-bg': '#ffffff',
      '--bead-alpha': '26%',
      '--wall-word': 'var(--word)',
    },
    studio: {
      lampIntensity: [30, 29, 28],
      stripIntensity: [9, 9.2, 9.6],
      ambientFloor: 0.02,
      backdropTextAlpha: 1.0,
      scatterBoost: 1.0,
    },
    flavors: {
      strawberry: {
        jelly: '#ef1f52',
        milk: '#ff9fb2',
        ink: '#57061f',
        word: '#fff1f3',
        clear: [0.82, 0.075, 0.16],
        lit: [1, 0.1, 0.2],
      },
      orange: {
        jelly: '#f76a00',
        milk: '#ffb066',
        ink: '#571d00',
        word: '#fff5ea',
        clear: [0.86, 0.33, 0.03],
        lit: [1, 0.36, 0.03],
      },
      lemon: {
        jelly: '#eaa800',
        milk: '#ffd14a',
        ink: '#4a3300',
        word: '#fffbe8',
        clear: [0.9, 0.6, 0.03],
        lit: [1, 0.62, 0.03],
      },
      lime: {
        jelly: '#4fa800',
        milk: '#b4e356',
        ink: '#1d3d00',
        word: '#f8ffe6',
        clear: [0.36, 0.8, 0.05],
        lit: [0.42, 0.9, 0.06],
      },
      blueberry: {
        jelly: '#0b7df0',
        milk: '#8ec5ff',
        ink: '#052a55',
        word: '#f1f8ff',
        clear: [0.05, 0.38, 0.86],
        lit: [0.07, 0.42, 1],
      },
      grape: {
        jelly: '#8f35e6',
        milk: '#c9a2ff',
        ink: '#2f0c5e',
        word: '#f8f2ff',
        clear: [0.42, 0.1, 0.8],
        lit: [0.55, 0.15, 1],
      },
      cola: {
        jelly: '#8b3a12',
        milk: '#dfa27c',
        ink: '#3d1508',
        word: '#fff3ea',
        clear: [0.6, 0.2, 0.06],
        lit: [0.8, 0.3, 0.08],
      },
      mint: {
        jelly: '#00b096',
        milk: '#7adfc8',
        ink: '#00382f',
        word: '#effffb',
        clear: [0.03, 0.6, 0.47],
        lit: [0.02, 0.52, 0.4],
      },
      ice: {
        jelly: '#0b7df0',
        milk: '#dcecff',
        ink: '#052a55',
        word: '#ffffff',
        clear: [0.05, 0.38, 0.86],
        lit: [0.07, 0.42, 1],
      },
    },
  },

  mercury: {
    id: 'mercury',
    name: 'Liquid Chrome',
    subtitle: 'Molten alloy studio',
    matMode: 1,
    materialTag: 'Liquid Metal',
    tagline: 'Reflective brushed mercury & anodized alloys',
    swatch: ['#7a8a9e', '#dce3eb'],
    colorScheme: 'light',
    openingMilk: '#d4dbe3',
    cssTokens: {
      '--glass-base': '#eef2f6',
      '--glint-color': '#ffffff',
      '--glint-opacity': '1',
      '--glow-light-color': '#f8fbff',
      '--dot-hi': '#ffffffcc',
      '--wish-dot-bg': '#f4f7fa',
      '--bead-alpha': '28%',
      '--wall-word': 'var(--word)',
    },
    studio: {
      lampIntensity: [34, 34, 36],
      stripIntensity: [11, 11.5, 12.2],
      ambientFloor: 0.035,
      backdropTextAlpha: 0.95,
      scatterBoost: 0.85,
    },
    flavors: {
      strawberry: {
        jelly: '#c94c68',
        milk: '#e2d2d7',
        ink: '#1a1116',
        word: '#fcf8f9',
        clear: [0.85, 0.42, 0.52],
        lit: [1.0, 0.62, 0.72],
      },
      orange: {
        jelly: '#c96838',
        milk: '#e2d6cc',
        ink: '#1c1410',
        word: '#fcf8f5',
        clear: [0.88, 0.5, 0.3],
        lit: [1.0, 0.68, 0.46],
      },
      lemon: {
        jelly: '#b89428',
        milk: '#e0dccb',
        ink: '#1a170d',
        word: '#fcfbf5',
        clear: [0.88, 0.74, 0.34],
        lit: [1.0, 0.88, 0.52],
      },
      lime: {
        jelly: '#4d8c62',
        milk: '#d0d8d2',
        ink: '#0f1c14',
        word: '#f5faf7',
        clear: [0.42, 0.78, 0.54],
        lit: [0.58, 0.94, 0.68],
      },
      blueberry: {
        jelly: '#2f6cb8',
        milk: '#c9d4de',
        ink: '#111822',
        word: '#f5f8fc',
        clear: [0.3, 0.58, 0.92],
        lit: [0.48, 0.76, 1.0],
      },
      grape: {
        jelly: '#7652a8',
        milk: '#d6d2de',
        ink: '#171221',
        word: '#f8f6fc',
        clear: [0.58, 0.42, 0.86],
        lit: [0.74, 0.58, 1.0],
      },
      cola: {
        jelly: '#8c5a3c',
        milk: '#dbd1ca',
        ink: '#1c1410',
        word: '#faf7f5',
        clear: [0.68, 0.44, 0.28],
        lit: [0.86, 0.6, 0.42],
      },
      mint: {
        jelly: '#1c8c88',
        milk: '#cbdad9',
        ink: '#0d1c1c',
        word: '#f4fbfb',
        clear: [0.22, 0.78, 0.76],
        lit: [0.4, 0.94, 0.92],
      },
      ice: {
        jelly: '#5e7894',
        milk: '#d4dbe3',
        ink: '#111822',
        word: '#f7faff',
        clear: [0.64, 0.76, 0.88],
        lit: [0.84, 0.92, 1.0],
      },
    },
  },

  clay: {
    id: 'clay',
    name: 'Stop-Motion Clay',
    subtitle: 'Hand-sculpted matte studio',
    matMode: 2,
    materialTag: 'Matte Clay',
    tagline: 'Tactile polymer clay on warm studio linen',
    swatch: ['#c8523b', '#f5ebe0'],
    colorScheme: 'light',
    openingMilk: '#f5ebe0',
    cssTokens: {
      '--glass-base': '#fcf8f2',
      '--glint-color': '#fffaf2',
      '--glint-opacity': '0.55',
      '--glow-light-color': '#fff7ec',
      '--dot-hi': '#ffffff88',
      '--wish-dot-bg': '#faf4ec',
      '--bead-alpha': '22%',
      '--wall-word': 'var(--word)',
    },
    studio: {
      lampIntensity: [27, 25.5, 23],
      stripIntensity: [7.8, 7.6, 7.2],
      ambientFloor: 0.055,
      backdropTextAlpha: 1.0,
      scatterBoost: 0.75,
    },
    flavors: {
      strawberry: {
        jelly: '#c8523b',
        milk: '#f5ebe0',
        ink: '#2d1812',
        word: '#fdf8f3',
        clear: [0.76, 0.24, 0.16],
        lit: [0.9, 0.36, 0.26],
      },
      orange: {
        jelly: '#cc6a28',
        milk: '#f7e8d8',
        ink: '#2f1a0c',
        word: '#fdf8f2',
        clear: [0.78, 0.36, 0.1],
        lit: [0.92, 0.48, 0.18],
      },
      lemon: {
        jelly: '#c2921e',
        milk: '#f2ebd4',
        ink: '#2b220a',
        word: '#fcfaf2',
        clear: [0.76, 0.54, 0.08],
        lit: [0.9, 0.68, 0.16],
      },
      lime: {
        jelly: '#5c8248',
        milk: '#e6ede0',
        ink: '#182612',
        word: '#f6faf3',
        clear: [0.3, 0.5, 0.22],
        lit: [0.42, 0.66, 0.32],
      },
      blueberry: {
        jelly: '#3c6296',
        milk: '#e1eaf2',
        ink: '#121e2e',
        word: '#f5f9fc',
        clear: [0.18, 0.34, 0.6],
        lit: [0.28, 0.48, 0.78],
      },
      grape: {
        jelly: '#7d4a7a',
        milk: '#ebe3f0',
        ink: '#261426',
        word: '#faf6fc',
        clear: [0.46, 0.22, 0.46],
        lit: [0.62, 0.34, 0.62],
      },
      cola: {
        jelly: '#855336',
        milk: '#eadbd0',
        ink: '#26160e',
        word: '#faf6f2',
        clear: [0.48, 0.26, 0.14],
        lit: [0.64, 0.38, 0.22],
      },
      mint: {
        jelly: '#3a8778',
        milk: '#dff0ea',
        ink: '#102924',
        word: '#f4fbf8',
        clear: [0.16, 0.52, 0.44],
        lit: [0.26, 0.68, 0.58],
      },
      ice: {
        jelly: '#6b7e8c',
        milk: '#edf2f5',
        ink: '#182229',
        word: '#f8fafb',
        clear: [0.38, 0.46, 0.54],
        lit: [0.54, 0.62, 0.7],
      },
    },
  },

  prism: {
    id: 'prism',
    name: 'Dichroic Prism',
    subtitle: 'Optical crystal gallery',
    matMode: 3,
    materialTag: 'Crystal Prism',
    tagline: 'Iridescent refractive facets in obsidian dark',
    swatch: ['#a855f7', '#0d0b1a'],
    colorScheme: 'dark',
    openingMilk: '#0d0b1a',
    cssTokens: {
      '--glass-base': '#090714',
      '--glint-color': '#f0f6ff',
      '--glint-opacity': '0.82',
      '--glow-light-color': 'var(--jelly)',
      '--dot-hi': '#ffffff55',
      '--wish-dot-bg': 'color-mix(in oklab, var(--milk) 72%, #090714)',
      '--bead-alpha': '32%',
      '--wall-word': 'color-mix(in oklab, var(--jelly) 28%, var(--milk))',
    },
    studio: {
      lampIntensity: [26, 26, 30],
      stripIntensity: [9.5, 9.0, 12.0],
      ambientFloor: 0.03,
      backdropTextAlpha: 0.9,
      scatterBoost: 1.5,
    },
    flavors: {
      strawberry: {
        jelly: '#ff3b82',
        milk: '#140d18',
        ink: '#fde8f1',
        word: '#120816',
        clear: [0.96, 0.16, 0.48],
        lit: [1.0, 0.42, 0.78],
      },
      orange: {
        jelly: '#ff8a24',
        milk: '#170e0c',
        ink: '#ffeedf',
        word: '#160b07',
        clear: [0.98, 0.44, 0.1],
        lit: [1.0, 0.68, 0.34],
      },
      lemon: {
        jelly: '#f5d227',
        milk: '#12100a',
        ink: '#fcf6d9',
        word: '#141106',
        clear: [0.96, 0.8, 0.12],
        lit: [1.0, 0.94, 0.48],
      },
      lime: {
        jelly: '#34e89e',
        milk: '#081612',
        ink: '#dffcf0',
        word: '#06140f',
        clear: [0.14, 0.88, 0.56],
        lit: [0.38, 1.0, 0.78],
      },
      blueberry: {
        jelly: '#4287ff',
        milk: '#081022',
        ink: '#e3eeff',
        word: '#060d1f',
        clear: [0.18, 0.48, 0.98],
        lit: [0.42, 0.74, 1.0],
      },
      grape: {
        jelly: '#b25eff',
        milk: '#0d0b1a',
        ink: '#eef2ff',
        word: '#0b0817',
        clear: [0.62, 0.24, 0.98],
        lit: [0.84, 0.5, 1.0],
      },
      cola: {
        jelly: '#e07a42',
        milk: '#150b24',
        ink: '#fae8de',
        word: '#14091f',
        clear: [0.84, 0.38, 0.18],
        lit: [1.0, 0.6, 0.38],
      },
      mint: {
        jelly: '#22e2d8',
        milk: '#071718',
        ink: '#dcfcf9',
        word: '#051416',
        clear: [0.1, 0.84, 0.82],
        lit: [0.4, 1.0, 0.96],
      },
      ice: {
        jelly: '#7cb8ff',
        milk: '#0b1224',
        ink: '#eef4ff',
        word: '#080f20',
        clear: [0.38, 0.7, 1.0],
        lit: [0.72, 0.9, 1.0],
      },
    },
  },

  magma: {
    id: 'magma',
    name: 'Molten Magma',
    subtitle: 'Volcanic basalt & ember',
    matMode: 4,
    materialTag: 'Volcanic Lava',
    tagline: 'Cracked obsidian crust over glowing magma',
    swatch: ['#ff4d1a', '#170a09'],
    colorScheme: 'dark',
    openingMilk: '#170a09',
    cssTokens: {
      '--glass-base': '#120706',
      '--glint-color': '#ffb380',
      '--glint-opacity': '0.65',
      '--glow-light-color': 'var(--jelly)',
      '--dot-hi': '#ffb38044',
      '--wish-dot-bg': 'color-mix(in oklab, var(--milk) 72%, #120706)',
      '--bead-alpha': '34%',
      '--wall-word': 'color-mix(in oklab, var(--jelly) 26%, var(--milk))',
    },
    studio: {
      lampIntensity: [20, 16, 14],
      stripIntensity: [6.5, 5.2, 4.6],
      ambientFloor: 0.025,
      backdropTextAlpha: 0.88,
      scatterBoost: 1.65,
    },
    flavors: {
      strawberry: {
        jelly: '#ff3b24',
        milk: '#170a09',
        ink: '#ffe6d6',
        word: '#140705',
        clear: [0.95, 0.14, 0.06],
        lit: [1.35, 0.32, 0.1],
      },
      orange: {
        jelly: '#ff701a',
        milk: '#1a0d07',
        ink: '#ffe6d6',
        word: '#140705',
        clear: [0.98, 0.36, 0.04],
        lit: [1.35, 0.56, 0.12],
      },
      lemon: {
        jelly: '#ffc414',
        milk: '#1a1306',
        ink: '#fff0d1',
        word: '#140e04',
        clear: [0.98, 0.72, 0.04],
        lit: [1.3, 0.96, 0.18],
      },
      lime: {
        jelly: '#92e81c',
        milk: '#121608',
        ink: '#eefad4',
        word: '#0d1205',
        clear: [0.5, 0.88, 0.06],
        lit: [0.85, 1.25, 0.2],
      },
      blueberry: {
        jelly: '#2ea8ff',
        milk: '#0c131d',
        ink: '#d9f0ff',
        word: '#070e17',
        clear: [0.1, 0.56, 0.98],
        lit: [0.3, 0.88, 1.35],
      },
      grape: {
        jelly: '#d442ff',
        milk: '#170b1c',
        ink: '#f7e0ff',
        word: '#120717',
        clear: [0.76, 0.16, 0.98],
        lit: [1.1, 0.42, 1.35],
      },
      cola: {
        jelly: '#e85d2e',
        milk: '#140b08',
        ink: '#ffe6d6',
        word: '#140705',
        clear: [0.84, 0.24, 0.08],
        lit: [1.2, 0.44, 0.16],
      },
      mint: {
        jelly: '#1ce0a8',
        milk: '#0a1714',
        ink: '#d4fcf0',
        word: '#06120f',
        clear: [0.06, 0.82, 0.58],
        lit: [0.24, 1.2, 0.88],
      },
      ice: {
        jelly: '#75b8ff',
        milk: '#12161c',
        ink: '#e6f2ff',
        word: '#0c1117',
        clear: [0.34, 0.68, 0.98],
        lit: [0.75, 1.05, 1.35],
      },
    },
  },

  hologram: {
    id: 'hologram',
    name: 'Cyber Hologram',
    subtitle: 'Wireframe energy matrix',
    matMode: 5,
    materialTag: 'Energy Field',
    tagline: 'Scanlined volumetric HUD projection',
    swatch: ['#00f0ff', '#05101c'],
    colorScheme: 'dark',
    openingMilk: '#05101c',
    cssTokens: {
      '--glass-base': '#040c16',
      '--glint-color': '#7df9ff',
      '--glint-opacity': '0.76',
      '--glow-light-color': 'var(--jelly)',
      '--dot-hi': '#7df9ff55',
      '--wish-dot-bg': 'color-mix(in oklab, var(--milk) 72%, #040c16)',
      '--bead-alpha': '32%',
      '--wall-word': 'color-mix(in oklab, var(--jelly) 28%, var(--milk))',
    },
    studio: {
      lampIntensity: [18, 24, 28],
      stripIntensity: [7.0, 9.5, 11.5],
      ambientFloor: 0.03,
      backdropTextAlpha: 0.92,
      scatterBoost: 1.55,
    },
    flavors: {
      strawberry: {
        jelly: '#ff2e93',
        milk: '#0c0f1d',
        ink: '#ffd9ec',
        word: '#090a17',
        clear: [0.96, 0.12, 0.54],
        lit: [1.25, 0.3, 0.78],
      },
      orange: {
        jelly: '#ff901a',
        milk: '#120d16',
        ink: '#ffe8cf',
        word: '#0e0912',
        clear: [0.98, 0.48, 0.06],
        lit: [1.25, 0.68, 0.22],
      },
      lemon: {
        jelly: '#ffe01a',
        milk: '#09131a',
        ink: '#fff7cc',
        word: '#060e14',
        clear: [0.98, 0.84, 0.06],
        lit: [1.25, 1.05, 0.26],
      },
      lime: {
        jelly: '#22f279',
        milk: '#051614',
        ink: '#d2fce3',
        word: '#031210',
        clear: [0.1, 0.92, 0.44],
        lit: [0.28, 1.25, 0.68],
      },
      blueberry: {
        jelly: '#2694ff',
        milk: '#050e24',
        ink: '#d6f0ff',
        word: '#03091a',
        clear: [0.12, 0.54, 1.0],
        lit: [0.34, 0.78, 1.25],
      },
      grape: {
        jelly: '#a452ff',
        milk: '#100924',
        ink: '#eadbff',
        word: '#0b061a',
        clear: [0.58, 0.24, 1.0],
        lit: [0.82, 0.48, 1.25],
      },
      cola: {
        jelly: '#ff6347',
        milk: '#120d16',
        ink: '#ffe0da',
        word: '#0e0912',
        clear: [0.96, 0.32, 0.22],
        lit: [1.22, 0.52, 0.38],
      },
      mint: {
        jelly: '#00f0ff',
        milk: '#041718',
        ink: '#d6f8ff',
        word: '#021214',
        clear: [0.02, 0.88, 0.96],
        lit: [0.22, 1.2, 1.28],
      },
      ice: {
        jelly: '#4dc9ff',
        milk: '#071426',
        ink: '#d6f8ff',
        word: '#040e1c',
        clear: [0.24, 0.74, 1.0],
        lit: [0.52, 0.98, 1.28],
      },
    },
  },
};
