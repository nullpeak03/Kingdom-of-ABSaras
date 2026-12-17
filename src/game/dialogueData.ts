import type { DialogueId, EndingId, StoryState } from './types';

export type PortraitKey =
  | 'captain'
  | 'astronomer'
  | 'courier'
  | 'confessor'
  | 'vizier'
  | 'herald';

export type AlignmentTone = 'merciful' | 'balanced' | 'iron';

export interface DialogueChoiceGrants {
  flag?: string;
  gold?: number;
  iron?: number;
  xp?: number;
  sandDelta?: number;
  sandRefill?: boolean;
  healOne?: boolean;
}

export interface DialogueChoiceDef {
  id: string;
  label: string;
  tone: AlignmentTone;
  alignmentDelta: number;
  hint: string;
  requiresSand?: number;
  outcomeLine: string;
  chronicleDetail: string;
  grants: DialogueChoiceGrants;
}

export interface DialogueEncounterDef {
  id: DialogueId;
  speaker: string;
  role: string;
  location: string;
  portrait: PortraitKey;
  lines: string[];
  choices: [DialogueChoiceDef, DialogueChoiceDef, DialogueChoiceDef];
}

export interface EndingMeta {
  id: EndingId;
  title: string;
  alignmentLabel: string;
  epilogueTag: string;
  summary: string;
  slides: [
    { heading: string; text: string },
    { heading: string; text: string },
  ];
  conquestBonusNote: string;
}

export const ALL_DIALOGUE_IDS: readonly DialogueId[] = [
  'dlg_captain',
  'dlg_astronomer',
  'dlg_courier',
  'dlg_confessor',
  'dlg_vizier',
  'dlg_decree',
];

export const ALL_ENDING_IDS: readonly EndingId[] = ['merciful', 'balanced', 'iron'];

export const DIALOGUE_ENCOUNTERS: Record<DialogueId, DialogueEncounterDef> = {
  dlg_captain: {
    id: 'dlg_captain',
    speaker: 'Captain Bahram',
    role: 'Wounded Colonnade Officer',
    location: 'Stage 2 · The Hall of Blades',
    portrait: 'captain',
    lines: [
      'A veteran guard slumps against the turquoise masonry, clutching a fractured bronze cuirass. He lowers his sabre the instant he recognizes your crest.',
      '“Your Highness… the Vizier’s chompers cut us down when we refused to bar the outer stair. Take my counsel or take my key—only make sure ABSaras does not belong to traitors by sunrise.”',
    ],
    choices: [
      {
        id: 'heal_sand',
        label: 'Spend 1 Sand charge to bind his wounds',
        tone: 'merciful',
        alignmentDelta: 20,
        requiresSand: 1,
        hint: 'Merciful · +20 Alignment · Captain joins starting Conquest army (+2 Swordsmen, +1 Shieldbearer)',
        outcomeLine:
          'Golden grains knit the torn sinew along Bahram’s shoulder. He salutes on one knee and vows to rally loyal veterans at the western barracks the moment the palace opens.',
        chronicleDetail:
          'Spent a Sands of Time charge to save Captain Bahram in the Turquoise Colonnade; his loyal detachment awaits your banner.',
        grants: { flag: 'captain_saved', sandDelta: -1 },
      },
      {
        id: 'ask_routes',
        label: 'Question him for hidden patrol routes',
        tone: 'balanced',
        alignmentDelta: 0,
        hint: 'Balanced · 0 Alignment · Marks rooms with uncollected relics or secret walls on the mini-map',
        outcomeLine:
          'Bahram scratches swift geometric ticks across your margin cloth, marking cracked masonry and forgotten vaults throughout the entire palace ascent.',
        chronicleDetail:
          'Gathered Captain Bahram’s patrol maps in the Colonnade, exposing secret alcoves across the palace halls.',
        grants: { flag: 'captain_intel' },
      },
      {
        id: 'take_signet',
        label: 'Claim his signet purse and press onward',
        tone: 'iron',
        alignmentDelta: -20,
        hint: 'Iron · -20 Alignment · +120 War Treasury Gold immediately',
        outcomeLine:
          'You lift the brass pay-signet from his sash without slowing your stride. Bahram watches in quiet silence as you turn toward the clicking iron jaws ahead.',
        chronicleDetail:
          'Confiscated Captain Bahram’s pay-signet (+120 Gold) in the Turquoise Colonnade to fund the coming war.',
        grants: { flag: 'captain_stripped', gold: 120 },
      },
    ],
  },

  dlg_astronomer: {
    id: 'dlg_astronomer',
    speaker: 'Master Shirazi',
    role: 'Captive Royal Astronomer',
    location: 'Stage 5 · The Astrolabe Entry',
    portrait: 'astronomer',
    lines: [
      'Beside a humming brass mirror-pedestal kneels the palace’s eldest astronomer, ink-stained sleeves chained to an idle counterweight ring. Pale starlight ripples across his spectacles.',
      '“The Vizier locked me down here to aim the solar beams and drain the molten bronze core. Free my wrists, copy my star-tables, or strip the core schematics—choose quickly before the pulse returns.”',
    ],
    choices: [
      {
        id: 'free',
        label: 'Unbind him and grant safe escort',
        tone: 'merciful',
        alignmentDelta: 20,
        hint: 'Merciful · +20 Alignment · Refills all Sands of Time charges & heals +1 HP',
        outcomeLine:
          'Shirazi opens a hidden flask of distilled oasis-sand as his chains fall free, restoring your hourglass and tending your bruised ribs before slipping toward the lower stair.',
        chronicleDetail:
          'Freed Master Astronomer Shirazi from the Sunken Observatory; he replenished your Sands reservoir and wounds.',
        grants: { flag: 'freed_astronomer', sandRefill: true, healOne: true },
      },
      {
        id: 'copy_charts',
        label: 'Copy the eclipse charts and seal the core',
        tone: 'balanced',
        alignmentDelta: 0,
        hint: 'Balanced · 0 Alignment · +90 XP immediately',
        outcomeLine:
          'You transcribe his precision angles for the mirror array and lock the bronze core behind its safety latch, earning the old scholar’s measured respect.',
        chronicleDetail:
          'Copied Master Shirazi’s eclipse charts and left the observatory core safely sealed (+90 XP).',
        grants: { flag: 'copied_charts', xp: 90 },
      },
      {
        id: 'seize_core',
        label: 'Seize the molten bronze core schematics',
        tone: 'iron',
        alignmentDelta: -20,
        hint: 'Iron · -20 Alignment · +150 Gold & +20 Iron for Royal Conquest',
        outcomeLine:
          'You tear the furnace-alloy folios from the brass lectern and pocket the gilded calibration weights. Shirazi bows his head as the vault’s starlight narrows.',
        chronicleDetail:
          'Seized the observatory’s molten core schematics and brass reserves (+150 Gold, +20 Iron) for the royal forge.',
        grants: { flag: 'seized_core', gold: 150, iron: 20 },
      },
    ],
  },

  dlg_courier: {
    id: 'dlg_courier',
    speaker: 'Courier Farzin',
    role: 'Captured Envoy of Yazd',
    location: 'Stage 6 · The Wind-Tower Arch',
    portrait: 'courier',
    lines: [
      'A dust-caked rider wearing the ochre-and-gold sash of Yazd shelters behind a cracked parapet, clutching a waxed leather dispatch tube as the canyon wind begins to howl.',
      '“Emir Darius sent me to learn whether the Vizier still holds ABSaras! I carry sealed tribute-letters and road coin. Spare me a promise of parley, or take what a conqueror demands.”',
    ],
    choices: [
      {
        id: 'parley',
        label: 'Promise honorable parley and release him',
        tone: 'merciful',
        alignmentDelta: 20,
        hint: 'Merciful · +20 Alignment · Lowers Yazd truce cost & tribute threshold in Act II',
        outcomeLine:
          'Farzin seals your ring-impression beside his own wax. “Darius values a sovereign who keeps the road-peace. Expect softer gates when your banners cross the oasis.”',
        chronicleDetail:
          'Released Courier Farzin with a pledge of parley, easing future diplomacy and tribute terms with the Oasis of Yazd.',
        grants: { flag: 'yazd_parley' },
      },
      {
        id: 'confiscate',
        label: 'Confiscate his letters and let him go',
        tone: 'balanced',
        alignmentDelta: 0,
        hint: 'Balanced · 0 Alignment · +80 XP & sabotages Yazd defenses at Act II start',
        outcomeLine:
          'You tuck Yazd’s patrol timetables inside your belt and wave the shaken courier back down the canyon path. His caravan will never know why your scouts arrive first.',
        chronicleDetail:
          'Seized Yazd’s patrol dispatches on the Gale-Swept Aqueduct (+80 XP), exposing Emir Darius’s defenses.',
        grants: { flag: 'yazd_letters', xp: 80 },
      },
      {
        id: 'plunder',
        label: 'Interrogate him and claim his war chest',
        tone: 'iron',
        alignmentDelta: -20,
        hint: 'Iron · -20 Alignment · +180 Gold immediately',
        outcomeLine:
          'Farzin surrenders the iron-bound road coffer and spills every rumor of Yazd’s garrison before fleeing into the blowing dust.',
        chronicleDetail:
          'Seized Courier Farzin’s road coffer (+180 Gold) along the Gale-Swept Aqueduct.',
        grants: { flag: 'yazd_plundered', gold: 180 },
      },
    ],
  },

  dlg_confessor: {
    id: 'dlg_confessor',
    speaker: 'Confessor Nader',
    role: 'Keeper of the Vault Oaths',
    location: 'Stage 7 · The Basalt Threshold',
    portrait: 'confessor',
    lines: [
      'A hooded elder sits unharmed beside an ember-lit basalt grate, turning a blackened censer filled with smoldering ash. He does not blink as sparks drift across his robe.',
      '“Every king who crosses this vault binds his soul to something—mercy, memory, or forbidden ash-fire. Swear the Ash-Oath and your vanguard will burn like lightning, though righteous soldiers will whisper.”',
    ],
    choices: [
      {
        id: 'refuse_oath',
        label: 'Refuse the forbidden ash-magic',
        tone: 'merciful',
        alignmentDelta: 20,
        hint: 'Merciful · +20 Alignment · +15 starting Conquest army morale',
        outcomeLine:
          'You overturn the smoking censer onto cold basalt. Nader inclines his head. “A clean crown rallies truer blades than cursed fire ever could.”',
        chronicleDetail:
          'Rejected the forbidden Ash-Oath inside the Obsidian Vault, inspiring steadfast devotion (+15 Conquest morale).',
        grants: { flag: 'refused_ash' },
      },
      {
        id: 'take_ledger',
        label: 'Take only his royal history ledger',
        tone: 'balanced',
        alignmentDelta: 0,
        hint: 'Balanced · 0 Alignment · +120 XP & archive entry',
        outcomeLine:
          'You leave the ashes untouched and claim the brass-bound chronicle recording four dynasties of triumphs and mistakes—sharper wisdom than any spell.',
        chronicleDetail:
          'Claimed the Confessor’s brass-bound history ledger in the Obsidian Vault (+120 XP), preserving the court’s memory.',
        grants: { flag: 'took_ledger', xp: 120 },
      },
      {
        id: 'accept_oath',
        label: 'Accept the Ash-Oath of the Vault',
        tone: 'iron',
        alignmentDelta: -25,
        hint: 'Iron · -25 Alignment · +180 XP & +10% first siege battle surge (-10 starting morale)',
        outcomeLine:
          'Warm crimson dust swirls into your gauntlet and fades like a fading brand. Power floods your limbs, though even the vault’s torches seem to recoil.',
        chronicleDetail:
          'Swore the Ash-Oath in the Obsidian Vault (+180 XP, +10% first-battle surge, -10 starting morale).',
        grants: { flag: 'ash_oath', xp: 180 },
      },
    ],
  },

  dlg_vizier: {
    id: 'dlg_vizier',
    speaker: 'The Grand Vizier',
    role: 'Fallen Usurper of ABSaras',
    location: 'Stage 8 · The Throne of ABSaras',
    portrait: 'vizier',
    lines: [
      'His ember-forged sabre lies shattered in two smoking halves across the mosaic tiles. Stripped of his sorcery, the Grand Vizier kneels beneath the dome he stole, waiting for sentence.',
      '“The eastern kings smelled weakness before your father’s pyre cooled. I hardened this palace to survive them! Now the blade is yours, Prince—show ABSaras what kind of sovereign steps onto its dais.”',
    ],
    choices: [
      {
        id: 'spare_trial',
        label: 'Spare him for a public court trial',
        tone: 'merciful',
        alignmentDelta: 25,
        hint: 'Merciful · +25 Alignment · Unlocks the Mercy epilogue chronicle',
        outcomeLine:
          'You sheathe your shamshir and summon the surviving guards to bind him in plain iron. “ABSaras will be ruled by law, not by whispers in the dark.”',
        chronicleDetail:
          'Spared the defeated Grand Vizier to face open trial before the guilds and people of ABSaras.',
        grants: { flag: 'vizier_spared' },
      },
      {
        id: 'exile',
        label: 'Exile him beyond the salt wastes',
        tone: 'balanced',
        alignmentDelta: 0,
        hint: 'Balanced · 0 Alignment · Unlocks the Exile epilogue chronicle',
        outcomeLine:
          '“Take neither gold nor name. If your shadow ever crosses the western viaduct again, no court will stay my steel.” The Vizier lowers his eyes and waits for escort.',
        chronicleDetail:
          'Stripped the Grand Vizier of title and banished him beyond the distant salt wastes.',
        grants: { flag: 'vizier_exiled' },
      },
      {
        id: 'execute',
        label: 'Execute him upon the royal dais',
        tone: 'iron',
        alignmentDelta: -25,
        hint: 'Iron · -25 Alignment · Unlocks the Iron epilogue chronicle',
        outcomeLine:
          'One decisive arc ends a decade of treason. Silence rolls across the vaulted dome—and every rival emissary outside the walls will hear how ABSaras answers betrayal.',
        chronicleDetail:
          'Executed the Grand Vizier upon the Throne of ABSaras, sending an unmistakable warning to every rival crown.',
        grants: { flag: 'vizier_executed' },
      },
    ],
  },

  dlg_decree: {
    id: 'dlg_decree',
    speaker: 'Royal Herald Dariush',
    role: 'Voice of the Reclaimed Court',
    location: 'Act II · Threshold of Conquest',
    portrait: 'herald',
    lines: [
      'Banners snap across the sunlit battlements of ABSaras as guild-masters, caravan lords, and armored captains gather beneath the balcony. Six rival realms watch from beyond the horizon.',
      '“Your Majesty, the princess stands beside the council table and the ink is wet. Which first charter shall our riders proclaim across the kingdom before the armies march?”',
    ],
    choices: [
      {
        id: 'amnesty',
        label: 'Proclaim the Charter of Amnesty',
        tone: 'merciful',
        alignmentDelta: 15,
        hint: 'Merciful · +15 Alignment · Permanently reduces province stabilization cost by 25%',
        outcomeLine:
          'Cries of relief rise from the courtyard. Farmers and minor captains who feared reprisal pledge fresh carts of grain and swift loyalty to newly liberated provinces.',
        chronicleDetail:
          'Proclaimed the Charter of Amnesty across ABSaras, reducing province stabilization costs by 25%.',
        grants: { flag: 'charter_amnesty' },
      },
      {
        id: 'law',
        label: 'Proclaim the Charter of Law',
        tone: 'balanced',
        alignmentDelta: 0,
        hint: 'Balanced · 0 Alignment · +100 Gold & steadier treasury order (+5 morale applied)',
        outcomeLine:
          'Fair weights, clear levies, and disciplined garrisons—the merchants applaud as tribute chests are carried cleanly into the royal vault.',
        chronicleDetail:
          'Proclaimed the Charter of Law (+100 Gold), anchoring the war effort in measured justice and order.',
        grants: { flag: 'charter_law', gold: 100 },
      },
      {
        id: 'tribute',
        label: 'Proclaim the Charter of Tribute',
        tone: 'iron',
        alignmentDelta: -15,
        hint: 'Iron · -15 Alignment · +200 Gold & +30 Iron (+1 unrest turn on newly captured provinces)',
        outcomeLine:
          'Tax wagons rattle into the citadel before noon, brimming with coin and forged iron bars. Conquered cities will resent the heavy levy, yet your war-chest overflows.',
        chronicleDetail:
          'Proclaimed the Charter of Tribute (+200 Gold, +30 Iron), swelling the treasury at the cost of harsher occupation unrest.',
        grants: { flag: 'charter_tribute', gold: 200, iron: 30 },
      },
    ],
  },
};

export const ENDING_META: Record<EndingId, EndingMeta> = {
  merciful: {
    id: 'merciful',
    title: 'Dawn of the Just Crown',
    alignmentLabel: 'Merciful Sovereign',
    epilogueTag: 'Ending I · Path of Clemency',
    summary:
      'You restored ABSaras through restraint, compassion, and open law. Rival cities already whisper that a fair sovereign sits once more beneath the golden dome.',
    slides: [
      {
        heading: 'The Dawn Unbroken',
        text: 'As the Dawn Sanctuary doors swing wide, golden light washes over the eight reclaimed halls. Bells ring from the cistern vaults to the observatory oculus, and captives walk free without fear of the lash.',
      },
      {
        heading: 'A Just Banner Rises',
        text: 'Side by side with the princess, you address a cheering courtyard. Word of your clemency rides ahead of your banners—yet six ambitious realms still guard the eastern roads.',
      },
    ],
    conquestBonusNote: 'Act II Modifier: +15 Morale · 25% cheaper truces & stabilization',
  },
  balanced: {
    id: 'balanced',
    title: 'The Balanced Throne',
    alignmentLabel: 'Balanced Crown',
    epilogueTag: 'Ending II · Path of Measure',
    summary:
      'You reclaimed the throne with steady steel and clear judgment, preserving the ancient traditions of the ABSaras court without yielding to blind wrath.',
    slides: [
      {
        heading: 'Steel & Measure',
        text: 'The eight halls of the palace fall quiet as dawn warms the sandstone arches. With the princess freed and the court’s ancient ledgers preserved, the broken dynasty stands whole once more.',
      },
      {
        heading: 'The Sovereign’s Horizon',
        text: 'From the high balcony you survey the desert routes linking Yazd, Hormuz, and Ctesiphon. A calm crown commands respect—now comes the test of uniting the realm.',
      },
    ],
    conquestBonusNote: 'Act II Modifier: +100 Gold · +15 Iron · +5 Morale',
  },
  iron: {
    id: 'iron',
    title: 'Sovereign of Ash and Iron',
    alignmentLabel: 'Iron Conqueror',
    epilogueTag: 'Ending III · Path of Dominion',
    summary:
      'You tore the crown back through relentless resolve and decisive force. The palace vaults overflow with war-gold, and rival gates tremble at the coming march.',
    slides: [
      {
        heading: 'Crowned in Ember',
        text: 'Crimson dawn-light cuts across the eight conquered halls as the princess steps into the open air beside you. None within ABSaras dare question the sharpness of your rule.',
      },
      {
        heading: 'Shadow Over the East',
        text: 'Drums already thunder beneath the citadel walls. With heavy treasure chests, iron reserves, and hardened warriors at your heel, the eastern empires have only days to prepare.',
      },
    ],
    conquestBonusNote: 'Act II Modifier: +250 Gold · +40 Iron · +1 Shieldbearer (-10 Morale)',
  },
};

export function clampAlignment(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(-100, Math.min(100, Math.round(value)));
}

export function getEndingForAlignment(alignment: number): EndingId {
  if (alignment >= 25) return 'merciful';
  if (alignment <= -25) return 'iron';
  return 'balanced';
}

export function getAlignmentTitle(alignment: number): string {
  if (alignment >= 25) return 'Merciful Sovereign';
  if (alignment <= -25) return 'Iron Conqueror';
  return 'Balanced Crown';
}

export function getAlignmentToneClass(alignmentOrTone: number | AlignmentTone): string {
  const tone: AlignmentTone =
    typeof alignmentOrTone === 'string'
      ? alignmentOrTone
      : alignmentOrTone >= 25
        ? 'merciful'
        : alignmentOrTone <= -25
          ? 'iron'
          : 'balanced';
  if (tone === 'merciful') return 'text-[#62E2DA]';
  if (tone === 'iron') return 'text-[#E87A64]';
  return 'text-[#F2C16B]';
}

export function createDefaultStoryState(): StoryState {
  return {
    alignment: 0,
    dialogueChoices: {},
    storyFlags: [],
    unlockedEndings: [],
    conquestModifiersApplied: false,
  };
}
