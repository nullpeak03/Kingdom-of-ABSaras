export type BackdropKey =
  | 'cistern'
  | 'colonnade'
  | 'gardens'
  | 'foundry'
  | 'observatory'
  | 'aqueduct'
  | 'obsidian'
  | 'catacombs'
  | 'bazaar'
  | 'minaret'
  | 'ziggurat'
  | 'sanctum';

export const ART_ASSETS = {
  title: '/src/assets/images/title_palace_keyart_1797389595170.jpg',
  intro: '/src/assets/images/story_intro_scene_1797389595001.jpg',
  ending: '/src/assets/images/story_rescue_ending_1797389599352.jpg',
  conquestIntro: '/src/assets/images/story_conquest_intro_1797431791849.jpg',
  conquestMap: '/src/assets/images/conquest_map_backdrop_1797431792572.jpg',
  conquestBattlefield: '/src/assets/images/conquest_battlefield_backdrop_1797431792762.jpg',
  conquestVictory: '/src/assets/images/conquest_victory_scene_1797431793996.jpg',
  backdrops: {
    cistern: '/src/assets/images/stage_cistern_backdrop_1797389598139.jpg',
    colonnade: '/src/assets/images/stage_colonnade_backdrop_1797389598798.jpg',
    gardens: '/src/assets/images/stage_gardens_backdrop_1797431790718.jpg',
    foundry: '/src/assets/images/stage_foundry_backdrop_1797431790276.jpg',
    observatory: '/src/assets/images/stage_observatory_bg_1797472516151.jpg',
    aqueduct: '/src/assets/images/stage_aqueduct_bg_1797472516656.jpg',
    obsidian: '/src/assets/images/stage_obsidian_bg_1797472516661.jpg',
    catacombs: '',
    bazaar: '',
    minaret: '',
    ziggurat: '',
    sanctum: '/src/assets/images/stage_sanctum_backdrop_1797389599535.jpg',
  } satisfies Record<BackdropKey, string>,
} as const;

export function createEmptyBackdrops(): Record<BackdropKey, HTMLImageElement | null> {
  return {
    cistern: null,
    colonnade: null,
    gardens: null,
    foundry: null,
    observatory: null,
    aqueduct: null,
    obsidian: null,
    catacombs: null,
    bazaar: null,
    minaret: null,
    ziggurat: null,
    sanctum: null,
  };
}

export function loadBackdropImages(
  onUpdate: (images: Record<BackdropKey, HTMLImageElement | null>) => void,
): void {
  const result = createEmptyBackdrops();

  (Object.keys(ART_ASSETS.backdrops) as BackdropKey[]).forEach((key) => {
    const src = ART_ASSETS.backdrops[key];
    if (!src) return;
    const img = new Image();
    img.decoding = 'async';
    img.referrerPolicy = 'no-referrer';
    img.onload = () => {
      result[key] = img;
      onUpdate({ ...result });
    };
    img.onerror = () => {
      result[key] = null;
      onUpdate({ ...result });
    };
    img.src = src;
  });
}

export function loadSingleImage(src: string, onLoad: (img: HTMLImageElement | null) => void): void {
  const img = new Image();
  img.decoding = 'async';
  img.referrerPolicy = 'no-referrer';
  img.onload = () => onLoad(img);
  img.onerror = () => onLoad(null);
  img.src = src;
}
