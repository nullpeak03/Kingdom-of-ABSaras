import {
  BookOpen,
  Compass,
  Crosshair,
  Crown,
  Feather,
  Lock,
  Scale,
  ScrollText,
  Sparkles,
  Swords,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { BESTIARY_ENTRIES, BESTIARY_ORDER, commanderBestiaryId } from '../game/bestiaryData';
import {
  KINGDOM_CODEX_LORE,
  RELIC_CODEX_LORE,
  TERRAIN_LABELS,
} from '../game/codexData';
import { KINGDOMS, KINGDOM_ORDER, RIVAL_KINGDOMS } from '../game/conquestData';
import type { ConquestState, KingdomId } from '../game/conquestTypes';
import {
  ALL_ENDING_IDS,
  ENDING_META,
  clampAlignment,
  getAlignmentTitle,
  getAlignmentToneClass,
} from '../game/dialogueData';
import { STAGES } from '../game/levels';
import {
  RELIC_CATALOG,
  RELIC_GOLD_VALUE,
  RELIC_MORALE_BONUS_PCT,
  getStageRelics,
  type RelicIconKey,
} from '../game/relics';
import type {
  BestiaryCategory,
  BestiaryId,
  ChronicleKind,
  CodexData,
  StoryState,
} from '../game/types';

export type CodexTab = 'relics' | 'kingdoms' | 'bestiary' | 'chronicle';

interface RoyalCodexModalProps {
  collectedRelics: string[];
  codex: CodexData;
  conquest: ConquestState;
  story?: StoryState;
  initialTab?: CodexTab;
  initialKingdomId?: KingdomId;
  onClose: () => void;
}

function RelicGlyph({
  icon,
  collected,
  sizeClass = 'h-5 w-5',
}: {
  icon: RelicIconKey;
  collected: boolean;
  sizeClass?: string;
}) {
  if (!collected) {
    return <Lock className={`${sizeClass} shrink-0 text-[#6E5948]`} />;
  }
  const cls = `${sizeClass} shrink-0 text-[#E9A045]`;

  switch (icon) {
    case 'lamp':
      return (
        <svg viewBox="0 0 24 24" className={cls} fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M5 14c0 2.5 2.5 4 7 4 3.5 0 6-1.5 7-4l2-1.5-3 .5c-1-1.5-3-2-6-2s-5 .5-6 2L3 11.5 5 14Z" />
          <path d="M9 18v2h6v-2" />
          <path d="M12 11V9" />
          <path d="M20.5 9.5c.6-.8.6-1.8 0-2.5-.6.7-.6 1.7 0 2.5Z" />
        </svg>
      );
    case 'signet':
      return (
        <svg viewBox="0 0 24 24" className={cls} fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <circle cx="12" cy="14" r="6" />
          <path d="M9 8.5 10.5 5h3L15 8.5" />
          <path d="M10.5 14h3" />
        </svg>
      );
    case 'compass':
      return (
        <svg viewBox="0 0 24 24" className={cls} fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <circle cx="12" cy="12" r="8.5" />
          <polygon points="15.5,8.5 13.5,13.5 8.5,15.5 10.5,10.5" />
        </svg>
      );
    case 'chalice':
      return (
        <svg viewBox="0 0 24 24" className={cls} fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M7 4h10v4a5 5 0 0 1-10 0V4Z" />
          <path d="M12 13v6" />
          <path d="M8 20h8" />
        </svg>
      );
    case 'seal':
      return (
        <svg viewBox="0 0 24 24" className={cls} fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <rect x="6" y="4" width="12" height="16" rx="2" />
          <path d="M9.5 9h5" />
          <path d="M9.5 12h5" />
          <path d="M9.5 15h3" />
        </svg>
      );
    case 'scroll':
      return (
        <svg viewBox="0 0 24 24" className={cls} fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M8 4h10a2 2 0 0 1 0 4h-1v10a2 2 0 0 1-2 2H6a2 2 0 0 1 0-4h1V6a2 2 0 0 1 1-2Z" />
          <path d="M10 10h4" />
          <path d="M10 13.5h3" />
        </svg>
      );
    case 'feather':
      return (
        <svg viewBox="0 0 24 24" className={cls} fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M19.5 4.5C14 4.5 8 8.5 6 15l3 3c6.5-2 10.5-8 10.5-13.5Z" />
          <path d="M4.5 19.5 14 10" />
        </svg>
      );
    case 'mirror':
      return (
        <svg viewBox="0 0 24 24" className={cls} fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <circle cx="12" cy="9.5" r="5.5" />
          <path d="M12 15v5.5" />
          <path d="M10 18h4" />
        </svg>
      );
    case 'brooch':
      return (
        <svg viewBox="0 0 24 24" className={cls} fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <polygon points="12,3.5 19,12 12,20.5 5,12" />
          <circle cx="12" cy="12" r="2.2" />
        </svg>
      );
    case 'amber':
      return (
        <svg viewBox="0 0 24 24" className={cls} fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M12 3.5 17.5 8 19 14.5 12 20.5 5 14.5 6.5 8 12 3.5Z" />
          <path d="M12 8.5v7" />
        </svg>
      );
    case 'dagger':
      return (
        <svg viewBox="0 0 24 24" className={cls} fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M19 4.5c-4 1-7.5 3.5-9.5 7.5l2.5 2.5c4-2 6.5-5.5 7-10Z" />
          <path d="M7.5 12.5 11.5 16.5" />
          <path d="M8.5 15.5 5 19" />
        </svg>
      );
    case 'horn':
      return (
        <svg viewBox="0 0 24 24" className={cls} fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M4 15c2.5 3.5 8 4 12.5 1 2.2-1.5 3.5-4.5 3.5-7.5-2 1.2-4 1.5-6.5 1-2.5-.5-4.5 1.5-5.5 3.5" />
          <path d="M17.5 7.5 20.5 10.5" />
        </svg>
      );
    case 'astrolabe':
      return (
        <svg viewBox="0 0 24 24" className={cls} fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <circle cx="12" cy="13" r="7.5" />
          <circle cx="12" cy="13" r="3" />
          <path d="M12 3.5v2" />
          <path d="M6.5 18.5 17.5 7.5" />
        </svg>
      );
    case 'star':
      return (
        <svg viewBox="0 0 24 24" className={cls} fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <polygon points="12,3 14.5,8.5 20.5,8.5 16,12.5 17.5,19 12,15.5 6.5,19 8,12.5 3.5,8.5 9.5,8.5" />
        </svg>
      );
    case 'crown':
      return (
        <svg viewBox="0 0 24 24" className={cls} fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M3.5 17.5 5.5 7.5l4.5 4 2-5 2 5 4.5-4 2 10h-17Z" />
          <path d="M5 20h14" />
        </svg>
      );
  }
}

function KingdomCrest({
  id,
  unlocked,
  sizeClass = 'h-5 w-5',
}: {
  id: KingdomId;
  unlocked: boolean;
  sizeClass?: string;
}) {
  const cls = `${sizeClass} shrink-0 ${
    !unlocked ? 'text-[#6E5948]' : id === 'absaras' ? 'text-[#F2C16B]' : 'text-[#E9A045]'
  }`;

  switch (id) {
    case 'absaras':
      return (
        <svg viewBox="0 0 28 28" className={cls} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M14 3.5v3M6.5 6.5l2 2M21.5 6.5l-2 2M4 13.5h3M21 13.5h3" />
          <path d="M6 21.5 8 12l4 3.5L14 10l2 5.5 4-3.5 2 9.5H6Z" />
          <path d="M7.5 24.5h13" />
        </svg>
      );
    case 'yazd':
      return (
        <svg viewBox="0 0 28 28" className={cls} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M9 17V7h10v10" />
          <path d="M12 7v5M16 7v5M9 12h10" />
          <path d="M3.5 22c3.5-3 7.5-3.5 11-1 3 2 6.5 1.5 10-1" />
          <path d="M14 4v3" />
        </svg>
      );
    case 'hormuz':
      return (
        <svg viewBox="0 0 28 28" className={cls} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <circle cx="14" cy="7.5" r="2.5" />
          <path d="M14 10v10.5" />
          <path d="M9 13h10" />
          <path d="M6.5 17.5a7.5 7.5 0 0 0 15 0" />
          <path d="M4 23.5c3-1.5 6.5-1.5 10 0s7 1.5 10 0" />
        </svg>
      );
    case 'alamut':
      return (
        <svg viewBox="0 0 28 28" className={cls} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M3.5 22.5 11 10l4 6.5 3.5-5 6 11h-21Z" />
          <path d="M14 4v5M11.5 6.5h5" />
          <path d="M11 10l-1.5 4h3L11 10Z" />
        </svg>
      );
    case 'kerman':
      return (
        <svg viewBox="0 0 28 28" className={cls} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M14 4.5c2.2 2.4 2.8 4.8 1.2 7-.5-.9-1.2-1.4-2-1.7.4 1.3-.3 2.5-1.5 3-1.3-1.8-.8-5.2 2.3-8.3Z" />
          <path d="M4.5 16h19l-2.5 3.5H7L4.5 16Z" />
          <path d="M9.5 19.5 8 23.5h12l-1.5-4" />
        </svg>
      );
    case 'samarkand':
      return (
        <svg viewBox="0 0 28 28" className={cls} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M7.5 5.5c8 3 11 11 11 17" />
          <path d="M7.5 5.5 18.5 22.5" />
          <path d="M5 20 21.5 8" />
          <path d="M17.5 7.5l4 .5-.5 4" />
        </svg>
      );
    case 'ctesiphon':
      return (
        <svg viewBox="0 0 28 28" className={cls} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M4.5 23V12h19v11" />
          <path d="M8.5 23v-7.5a5.5 5.5 0 0 1 11 0V23" />
          <circle cx="14" cy="14.5" r="2" />
          <path d="M10.5 7.5 14 4l3.5 3.5" />
          <path d="M3.5 23h21" />
        </svg>
      );
    case 'shiraz':
      return (
        <svg viewBox="0 0 28 28" className={cls} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M14 5c2.5 2.5 2.5 6 0 8.5-2.5-2.5-2.5-6 0-8.5Z" />
          <path d="M14 13.5c-4-1.5-7 0-8 2.5 3 1.5 6 0 8-2.5Z" />
          <path d="M14 13.5c4-1.5 7 0 8 2.5-3 1.5-6 0-8-2.5Z" />
          <path d="M14 13.5V23.5M10.5 20.5h7" />
        </svg>
      );
    case 'bam':
      return (
        <svg viewBox="0 0 28 28" className={cls} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M5 23V12l2-2h3v3h8v-3h3l2 2v11" />
          <path d="M10 10V6.5h8V10" />
          <path d="M12 23v-5a2 2 0 0 1 4 0v5" />
          <path d="M3.5 23h21" />
        </svg>
      );
    case 'bukhara':
      return (
        <svg viewBox="0 0 28 28" className={cls} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M10.5 23 12 8h4l1.5 15" />
          <path d="M11 8c0-2 1.3-3.5 3-3.5S17 6 17 8" />
          <path d="M11 13h6M10.8 18h6.4M7 23h14" />
        </svg>
      );
    case 'merv':
      return (
        <svg viewBox="0 0 28 28" className={cls} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M7 15a7 7 0 0 1 14 0v8H7v-8Z" />
          <path d="M14 4.5v3.5M11 23v-5h6v5" />
          <path d="M4.5 23h19" />
        </svg>
      );
    case 'persepolis':
      return (
        <svg viewBox="0 0 28 28" className={cls} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M5 10h18M7 10v13M14 10v13M21 10v13" />
          <path d="M4 7.5 14 4l10 3.5H4Z" />
          <path d="M4 23h20" />
        </svg>
      );
  }
}

function BestiaryGlyph({
  id,
  unlocked,
  sizeClass = 'h-5 w-5',
}: {
  id: BestiaryId;
  unlocked: boolean;
  sizeClass?: string;
}) {
  const isBoss = id === 'warden' || id === 'vizier' || id === 'arbiter';
  const isCmd = id.startsWith('cmd_');
  const cls = `${sizeClass} shrink-0 ${
    !unlocked
      ? 'text-[#6E5948]'
      : isBoss
        ? 'text-[#F2C16B]'
        : isCmd
          ? 'text-[#E68A8A]'
          : 'text-[#E9A045]'
  }`;

  switch (id) {
    case 'guard':
      return (
        <svg viewBox="0 0 28 28" className={cls} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M14 4.5 9.5 11v5.5a4.5 4.5 0 0 0 9 0V11L14 4.5Z" />
          <path d="M8 14h12M14 4.5V16M7 22.5c4-1 10-1 14 0" />
        </svg>
      );
    case 'sentinel':
      return (
        <svg viewBox="0 0 28 28" className={cls} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M6 22 21 6.5c1 .5 1 2 0 3.5L9.5 21.5" />
          <path d="M22 22 7 6.5c-1 .5-1 2 0 3.5L18.5 21.5" />
          <path d="M5.5 18.5 9.5 22.5M22.5 18.5 18.5 22.5" />
        </svg>
      );
    case 'archer':
      return (
        <svg viewBox="0 0 28 28" className={cls} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M8.5 5c7.5 3.5 7.5 14.5 0 18" />
          <path d="M8.5 5v18M5 14h18M19.5 10.5 23 14l-3.5 3.5" />
        </svg>
      );
    case 'assassin':
      return (
        <svg viewBox="0 0 28 28" className={cls} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M11 6C7 9.5 6.5 15.5 10 19.5l2-2c-2-2.5-1.5-6.5 1-9L11 6Z" />
          <path d="M17 6c4 3.5 4.5 9.5 1 13.5l-2-2c2-2.5 1.5-6.5-1-9L17 6Z" />
          <path d="M9 21.5 12 18.5M19 21.5 16 18.5" />
        </svg>
      );
    case 'shieldbearer':
      return (
        <svg viewBox="0 0 28 28" className={cls} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M7 5.5h14v10c0 4.5-3.2 7.5-7 8.5-3.8-1-7-4-7-8.5v-10Z" />
          <path d="M14 5.5V24M7 12.5h14" />
        </svg>
      );
    case 'captain':
      return (
        <svg viewBox="0 0 28 28" className={cls} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M14 3.5c-2.8 0-4.5 2-4.5 4.5h9c0-2.5-1.7-4.5-4.5-4.5Z" />
          <path d="M8 11.5h12v5c0 3.5-2.7 6-6 7-3.3-1-6-3.5-6-7v-5Z" />
          <path d="M11 15h6M14 11.5v7" />
        </svg>
      );
    case 'warden':
      return (
        <svg viewBox="0 0 28 28" className={cls} fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M6 7.5h16v6H6z" />
          <path d="M14 13.5V24M10 24h8" />
          <path d="M4 9.5v2M24 9.5v2M10 7.5V5.5M18 7.5V5.5" />
        </svg>
      );
    case 'juggernaut':
      return (
        <svg viewBox="0 0 28 28" className={cls} fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <rect x="6.5" y="6" width="15" height="7" rx="1.5" />
          <path d="M14 13v11M9.5 24h9M5 8v3M23 8v3" />
          <path d="M9.5 6 11 4M18.5 6 17 4" />
        </svg>
      );
    case 'alchemist':
      return (
        <svg viewBox="0 0 28 28" className={cls} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M11 6h6M12 6v5l-4.5 7.5a3.5 3.5 0 0 0 3 5.5h7a3.5 3.5 0 0 0 3-5.5L16 11V6" />
          <path d="M9 17.5c2-1.2 4 1.2 6 0s3-1 4 0M14 3v1.5" />
        </svg>
      );
    case 'inquisitor':
      return (
        <svg viewBox="0 0 28 28" className={cls} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M14 4v14M10 8h8" />
          <path d="M14 18c-3.5 0-5.5 2-5.5 4.5 0 1 1 1.5 2 1.5s2-.8 2-2" />
          <path d="M14 18c3.5 0 5.5 2 5.5 4.5 0 1-1 1.5-2 1.5s-2-.8-2-2" />
          <circle cx="14" cy="11.5" r="1.5" />
        </svg>
      );
    case 'immortal':
      return (
        <svg viewBox="0 0 28 28" className={cls} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M6 21.5C10 15 14 10 21 5.5c.8 1.5.2 3.8-1.5 6L9 22.5Z" />
          <path d="M22 21.5C18 15 14 10 7 5.5c-.8 1.5-.2 3.8 1.5 6L19 22.5Z" />
          <circle cx="14" cy="13.5" r="2" />
        </svg>
      );
    case 'arbiter':
      return (
        <svg viewBox="0 0 28 28" className={cls} fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <circle cx="14" cy="12" r="7" />
          <path d="M16.5 5.5A6.5 6.5 0 0 0 16.5 18.5" />
          <path d="M14 3.5v20.5M9.5 19.5h9M11 24h6" />
        </svg>
      );
    case 'vizier':
      return (
        <svg viewBox="0 0 28 28" className={cls} fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M14 4c4.5 1.8 6.5 5 5.5 8.5h-11C7.5 9 9.5 5.8 14 4Z" />
          <polygon points="14,7.5 16,10.5 14,13 12,10.5" />
          <path d="M7.5 15.5c2 3.5 4.2 5.8 6.5 8 2.3-2.2 4.5-4.5 6.5-8H7.5Z" />
        </svg>
      );
    case 'cmd_yazd':
      return <KingdomCrest id="yazd" unlocked={unlocked} sizeClass={sizeClass} />;
    case 'cmd_hormuz':
      return <KingdomCrest id="hormuz" unlocked={unlocked} sizeClass={sizeClass} />;
    case 'cmd_alamut':
      return <KingdomCrest id="alamut" unlocked={unlocked} sizeClass={sizeClass} />;
    case 'cmd_kerman':
      return <KingdomCrest id="kerman" unlocked={unlocked} sizeClass={sizeClass} />;
    case 'cmd_samarkand':
      return <KingdomCrest id="samarkand" unlocked={unlocked} sizeClass={sizeClass} />;
    case 'cmd_ctesiphon':
      return <KingdomCrest id="ctesiphon" unlocked={unlocked} sizeClass={sizeClass} />;
    case 'cmd_shiraz':
      return <KingdomCrest id="shiraz" unlocked={unlocked} sizeClass={sizeClass} />;
    case 'cmd_bam':
      return <KingdomCrest id="bam" unlocked={unlocked} sizeClass={sizeClass} />;
    case 'cmd_bukhara':
      return <KingdomCrest id="bukhara" unlocked={unlocked} sizeClass={sizeClass} />;
    case 'cmd_merv':
      return <KingdomCrest id="merv" unlocked={unlocked} sizeClass={sizeClass} />;
    case 'cmd_persepolis':
      return <KingdomCrest id="persepolis" unlocked={unlocked} sizeClass={sizeClass} />;
  }
}

const BESTIARY_SECTIONS: Array<{ category: BestiaryCategory; label: string }> = [
  { category: 'palace', label: 'Palace Garrison' },
  { category: 'boss', label: 'Palace Bosses' },
  { category: 'commander', label: 'Rival Commanders' },
];

function chronicleMeta(kind: ChronicleKind): { label: string; color: string; icon: typeof Crown } {
  switch (kind) {
    case 'relic':
      return { label: 'Relic', color: 'text-[#E9A045]', icon: Sparkles };
    case 'campaign':
      return { label: 'Campaign', color: 'text-[#F2C16B]', icon: Compass };
    case 'conquest':
      return { label: 'Conquest', color: 'text-[#62E2DA]', icon: Crown };
    case 'battle':
      return { label: 'Battle', color: 'text-[#E68A8A]', icon: Swords };
    case 'diplomacy':
      return { label: 'Diplomacy', color: 'text-[#D6C7B6]', icon: Feather };
    case 'story':
      return { label: 'Royal Decree', color: 'text-[#F2C16B]', icon: Scale };
    case 'cycle':
      return { label: 'Empire Cycle', color: 'text-[#F2C16B]', icon: ScrollText };
    case 'city':
      return { label: 'Kingdom City', color: 'text-[#62E2DA]', icon: Crown };
  }
}

function formatDiscoveryDate(ts: number): string {
  try {
    return new Date(ts).toLocaleDateString(undefined, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  } catch {
    return 'Recorded';
  }
}

export function RoyalCodexModal({
  collectedRelics,
  codex,
  conquest,
  story,
  initialTab = 'relics',
  initialKingdomId,
  onClose,
}: RoyalCodexModalProps) {
  const ownedSet = useMemo(() => new Set(collectedRelics), [collectedRelics]);
  const [tab, setTab] = useState<CodexTab>(initialTab);
  const [selectedRelicId, setSelectedRelicId] = useState<string>(() => {
    const firstFound = RELIC_CATALOG.find((r) => ownedSet.has(r.id));
    return firstFound ? firstFound.id : RELIC_CATALOG[0].id;
  });
  const [selectedKingdomId, setSelectedKingdomId] = useState<KingdomId>(() => {
    if (initialKingdomId) return initialKingdomId;
    return 'absaras';
  });
  const [selectedBestiaryId, setSelectedBestiaryId] = useState<BestiaryId>(() => {
    const firstDefeated = BESTIARY_ORDER.find((id) => (codex.bestiary[id]?.defeated ?? 0) > 0);
    return firstDefeated ?? 'guard';
  });

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [onClose]);

  const foundRelicsCount = useMemo(
    () => RELIC_CATALOG.filter((r) => ownedSet.has(r.id)).length,
    [ownedSet],
  );
  const conqueredRivalsCount = useMemo(
    () => RIVAL_KINGDOMS.filter((id) => Boolean(codex.conqueredKingdoms[id])).length,
    [codex.conqueredKingdoms],
  );
  const defeatedBestiaryCount = useMemo(
    () => BESTIARY_ORDER.filter((id) => (codex.bestiary[id]?.defeated ?? 0) > 0).length,
    [codex.bestiary],
  );

  const selectedBestiary = BESTIARY_ENTRIES[selectedBestiaryId] ?? BESTIARY_ENTRIES.guard;
  const selectedBestiaryRecord = codex.bestiary[selectedBestiary.id];
  const selectedBestiaryUnlocked = (selectedBestiaryRecord?.defeated ?? 0) > 0;

  const selectedRelic =
    RELIC_CATALOG.find((r) => r.id === selectedRelicId) ?? RELIC_CATALOG[0];
  const selectedRelicOwned = ownedSet.has(selectedRelic.id);
  const selectedRelicLore = RELIC_CODEX_LORE[selectedRelic.id];
  const selectedRelicRecord = codex.relicRecords[selectedRelic.id];

  const selectedKingdom = KINGDOMS[selectedKingdomId];
  const selectedKingdomLore = KINGDOM_CODEX_LORE[selectedKingdomId];
  const selectedKingdomRecord = codex.conqueredKingdoms[selectedKingdomId];
  const selectedKingdomUnlocked =
    selectedKingdomId === 'absaras' || Boolean(selectedKingdomRecord);
  const selectedKingdomRuntime = conquest.kingdoms[selectedKingdomId];

  return (
    <div
      className="animate-fade-in fixed inset-0 z-40 flex items-center justify-center bg-[#0D0907]/84 p-3 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-labelledby="royal-codex-title"
    >
      <div className="animate-panel-rise flex h-[90dvh] w-full max-w-5xl flex-col overflow-hidden rounded-lg border border-[#47362A] bg-[#221914] shadow-2xl">
        {/* Header */}
        <header className="flex shrink-0 flex-col gap-3 border-b border-[#47362A] px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-7">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md border border-[#5B4536] bg-[#1A130F] text-[#E9A045]">
                <BookOpen className="h-5 w-5" />
              </div>
              <div>
                <h2
                  id="royal-codex-title"
                  className="font-display text-xl font-semibold tracking-wide text-[#F5ECE0] sm:text-2xl"
                >
                  Royal Codex
                </h2>
                <p className="mt-0.5 text-xs text-[#B9A58E] tabular-nums">
                  Relics <span className="font-mono text-[#F5ECE0]">{foundRelicsCount}/{RELIC_CATALOG.length}</span>{' '}
                  · Realms <span className="font-mono text-[#F5ECE0]">{conqueredRivalsCount}/{RIVAL_KINGDOMS.length}</span>{' '}
                  · Bestiary <span className="font-mono text-[#F5ECE0]">{defeatedBestiaryCount}/{BESTIARY_ORDER.length}</span>{' '}
                  · Entries <span className="font-mono text-[#F5ECE0]">{codex.chronicle.length}</span>
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Royal Codex"
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-md text-[#B9A58E] transition-colors hover:bg-[#2E221B] hover:text-[#F5ECE0] sm:hidden"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="flex items-center gap-3">
            <div
              className="grid w-full grid-cols-4 rounded-md border border-[#47362A] bg-[#1A130F] p-0.5 sm:inline-flex sm:w-auto"
              role="tablist"
              aria-label="Codex sections"
            >
              {(
                [
                  { id: 'relics', label: 'Relics' },
                  { id: 'kingdoms', label: 'Kingdoms' },
                  { id: 'bestiary', label: 'Bestiary' },
                  { id: 'chronicle', label: 'Chronicle' },
                ] as const
              ).map((item) => {
                const active = tab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setTab(item.id)}
                    className={`min-h-9 rounded px-2 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 sm:px-3.5 ${
                      active
                        ? 'bg-[#D98A2B] text-[#140F0C]'
                        : 'text-[#B9A58E] hover:text-[#F5ECE0]'
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close Royal Codex"
              className="hidden h-10 w-10 shrink-0 items-center justify-center rounded-md text-[#B9A58E] transition-colors hover:bg-[#2E221B] hover:text-[#F5ECE0] sm:inline-flex"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </header>

        {/* Body */}
        {tab === 'relics' && (
          <div className="flex min-h-0 flex-1 flex-col md:flex-row">
            {/* Left Folio Index */}
            <aside className="max-h-48 w-full shrink-0 overflow-y-auto border-b border-[#47362A] bg-[#1A130F]/70 md:max-h-none md:w-72 md:border-b-0 md:border-r lg:w-80">
              <div className="divide-y divide-[#34261D]">
                {STAGES.map((stage) => {
                  const stageRelics = getStageRelics(stage.index);
                  const found = stageRelics.filter((r) => ownedSet.has(r.id)).length;
                  return (
                    <section key={stage.index} className="px-3 py-3">
                      <div className="flex items-baseline justify-between gap-2 px-2 pb-1.5">
                        <h3 className="font-display text-[11px] font-semibold tracking-wider text-[#E9A045] uppercase truncate">
                          Stage {stage.number} · {stage.name}
                        </h3>
                        <span className="font-mono text-[11px] text-[#8F7B67] tabular-nums shrink-0">
                          {found}/{stageRelics.length}
                        </span>
                      </div>
                      <ul className="space-y-0.5">
                        {stageRelics.map((relic) => {
                          const owned = ownedSet.has(relic.id);
                          const active = relic.id === selectedRelic.id;
                          return (
                            <li key={relic.id}>
                              <button
                                type="button"
                                onClick={() => setSelectedRelicId(relic.id)}
                                aria-pressed={active}
                                className={`flex min-h-11 w-full items-center gap-2.5 rounded-md border px-2.5 py-2 text-left transition-colors ${
                                  active
                                    ? 'border-[#D98A2B] bg-[#2E221B] text-[#F5ECE0]'
                                    : 'border-transparent text-[#CBBBA7] hover:bg-[#261C16] hover:text-[#F5ECE0]'
                                }`}
                              >
                                <RelicGlyph icon={relic.icon} collected={owned} sizeClass="h-4 w-4" />
                                <div className="min-w-0 flex-1">
                                  <p
                                    className={`truncate text-xs font-medium ${
                                      owned ? 'text-[#F5ECE0]' : 'text-[#8F7B67]'
                                    }`}
                                  >
                                    {owned ? relic.name : 'Undiscovered Relic'}
                                  </p>
                                  <p className="truncate text-[10px] text-[#8F7B67]">
                                    {owned ? relic.era : 'Sealed entry'}
                                  </p>
                                </div>
                              </button>
                            </li>
                          );
                        })}
                      </ul>
                    </section>
                  );
                })}
              </div>
            </aside>

            {/* Right Reading Page */}
            <article className="min-h-0 flex-1 overflow-y-auto px-5 py-6 sm:px-9 sm:py-8">
              <div className="mx-auto max-w-2xl">
                <div className="flex items-start gap-4 border-b border-[#47362A] pb-5">
                  <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-md border border-[#47362A] bg-[#1A130F]">
                    <RelicGlyph
                      icon={selectedRelic.icon}
                      collected={selectedRelicOwned}
                      sizeClass={selectedRelicOwned ? 'h-8 w-8' : 'h-6 w-6'}
                    />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-[#E9A045]">
                      Stage {selectedRelic.stageIndex + 1} · {STAGES[selectedRelic.stageIndex].name}
                    </p>
                    <h3 className="mt-1 font-display text-2xl font-semibold text-[#F5ECE0] sm:text-3xl">
                      {selectedRelicOwned ? selectedRelic.name : 'Undiscovered Relic'}
                    </h3>
                    <p className="mt-1 text-xs text-[#B9A58E]">
                      {selectedRelicOwned ? selectedRelic.era : 'Hidden within the palace halls'}
                    </p>
                  </div>
                </div>

                {selectedRelicOwned ? (
                  <>
                    <dl className="grid grid-cols-1 gap-x-6 gap-y-3 border-b border-[#47362A] py-4 text-xs sm:grid-cols-2">
                      <div>
                        <dt className="text-[#8F7B67]">Origin</dt>
                        <dd className="mt-0.5 text-[#F5ECE0]">
                          {selectedRelicLore?.origin ?? STAGES[selectedRelic.stageIndex].name}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-[#8F7B67]">Material</dt>
                        <dd className="mt-0.5 text-[#F5ECE0]">
                          {selectedRelicLore?.material ?? 'Archival royal artifact'}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-[#8F7B67]">Vault Tribute</dt>
                        <dd className="mt-0.5 font-mono text-[#E9A045] tabular-nums">
                          +{RELIC_GOLD_VALUE} Gold · +{RELIC_MORALE_BONUS_PCT}% Army Atk
                        </dd>
                      </div>
                      <div>
                        <dt className="text-[#8F7B67]">Cataloged</dt>
                        <dd className="mt-0.5 font-mono text-[#DFD1BF] tabular-nums">
                          {selectedRelicRecord
                            ? formatDiscoveryDate(selectedRelicRecord.discoveredAt)
                            : 'Recovered in Act I'}
                        </dd>
                      </div>
                    </dl>

                    <div className="mt-6 space-y-4 text-sm leading-7 text-[#E5D8C7]">
                      {selectedRelicLore ? (
                        selectedRelicLore.paragraphs.map((para, idx) => <p key={idx}>{para}</p>)
                      ) : (
                        <p>{selectedRelic.lore}</p>
                      )}
                    </div>

                    {selectedRelicLore?.inscription && (
                      <blockquote className="mt-6 border-y border-[#47362A] bg-[#1A130F]/65 px-5 py-4 text-center">
                        <p className="font-display text-sm italic leading-relaxed text-[#F2C16B]">
                          “{selectedRelicLore.inscription}”
                        </p>
                      </blockquote>
                    )}

                    {selectedRelicLore?.scribeNote && (
                      <p className="mt-5 text-xs leading-relaxed text-[#B9A58E]">
                        <span className="font-semibold text-[#DFD1BF]">Royal Scribe’s Note:</span>{' '}
                        {selectedRelicLore.scribeNote}
                      </p>
                    )}
                  </>
                ) : (
                  <div className="mt-6 space-y-5">
                    <div className="rounded-md border border-[#47362A] bg-[#1A130F]/70 p-5">
                      <p className="text-xs font-semibold uppercase tracking-wider text-[#B9A58E]">
                        Archivist’s Clue
                      </p>
                      <p className="mt-2 text-sm leading-relaxed text-[#DFD1BF]">
                        {selectedRelic.hint}
                      </p>
                    </div>
                    <p className="text-xs leading-relaxed text-[#8F7B67]">
                      Recovering this relic grants{' '}
                      <span className="font-mono text-[#E9A045]">+{RELIC_GOLD_VALUE} Gold</span> for
                      the royal war chest, permanently raises army attack by{' '}
                      <span className="font-mono text-[#E9A045]">+{RELIC_MORALE_BONUS_PCT}%</span>,
                      and unseals its full chronicle in this codex.
                    </p>
                  </div>
                )}
              </div>
            </article>
          </div>
        )}

        {tab === 'kingdoms' && (
          <div className="flex min-h-0 flex-1 flex-col md:flex-row">
            {/* Left Realm List */}
            <aside className="max-h-48 w-full shrink-0 overflow-y-auto border-b border-[#47362A] bg-[#1A130F]/70 md:max-h-none md:w-72 md:border-b-0 md:border-r lg:w-80">
              <ul className="divide-y divide-[#34261D] p-3">
                {KINGDOM_ORDER.map((id) => {
                  const def = KINGDOMS[id];
                  const isCapital = id === 'absaras';
                  const rec = codex.conqueredKingdoms[id];
                  const unlocked = isCapital || Boolean(rec);
                  const active = id === selectedKingdomId;
                  return (
                    <li key={id} className="py-0.5 first:pt-0 last:pb-0">
                      <button
                        type="button"
                        onClick={() => setSelectedKingdomId(id)}
                        aria-pressed={active}
                        className={`flex min-h-12 w-full items-center gap-3 rounded-md border px-3 py-2.5 text-left transition-colors ${
                          active
                            ? 'border-[#D98A2B] bg-[#2E221B] text-[#F5ECE0]'
                            : 'border-transparent text-[#CBBBA7] hover:bg-[#261C16] hover:text-[#F5ECE0]'
                        }`}
                      >
                        <KingdomCrest id={id} unlocked={unlocked} sizeClass="h-6 w-6" />
                        <div className="min-w-0 flex-1">
                          <p
                            className={`truncate font-display text-sm font-semibold ${
                              unlocked ? 'text-[#F5ECE0]' : 'text-[#9B8773]'
                            }`}
                          >
                            {def.name}
                          </p>
                          <p className="truncate text-[11px] text-[#B9A58E]">
                            {isCapital
                              ? 'Royal Capital'
                              : rec
                                ? `Conquered · ${rec.timesConquered}×`
                                : 'Sealed Dossier'}
                          </p>
                        </div>
                        {!unlocked && <Lock className="h-3.5 w-3.5 shrink-0 text-[#6E5948]" />}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </aside>

            {/* Right Realm Dossier */}
            <article className="min-h-0 flex-1 overflow-y-auto px-5 py-6 sm:px-9 sm:py-8">
              <div className="mx-auto max-w-2xl">
                <div className="flex items-start gap-4 border-b border-[#47362A] pb-5">
                  <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-md border border-[#47362A] bg-[#1A130F]">
                    <KingdomCrest
                      id={selectedKingdomId}
                      unlocked={selectedKingdomUnlocked}
                      sizeClass="h-9 w-9"
                    />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-[#E9A045]">
                      {selectedKingdom.title}
                      {selectedKingdomId === 'absaras'
                        ? ' · Royal Capital'
                        : selectedKingdomUnlocked
                          ? selectedKingdomRuntime.owner === 'player'
                            ? ' · Under ABSaras Rule'
                            : ' · Rebellious in Current Cycle'
                          : ' · Sealed Scroll'}
                    </p>
                    <h3 className="mt-1 font-display text-2xl font-semibold text-[#F5ECE0] sm:text-3xl">
                      {selectedKingdom.name}
                    </h3>
                    <p className="mt-1 text-xs italic text-[#DFD1BF]">
                      {selectedKingdomUnlocked
                        ? `“${selectedKingdomLore.motto}”`
                        : 'Conquer this kingdom in Royal Conquest to unseal its chronicle.'}
                    </p>
                  </div>
                </div>

                {selectedKingdomUnlocked ? (
                  <>
                    {selectedKingdomRecord && (
                      <p className="mt-4 font-mono text-xs text-[#62E2DA] tabular-nums">
                        First claimed: Cycle {selectedKingdomRecord.firstCycle} · Turn{' '}
                        {selectedKingdomRecord.firstTurn} · Claimed{' '}
                        {selectedKingdomRecord.timesConquered} time
                        {selectedKingdomRecord.timesConquered === 1 ? '' : 's'}
                      </p>
                    )}

                    <div className="mt-6 space-y-5">
                      <section>
                        <h4 className="font-display text-sm font-semibold tracking-wide text-[#E9A045]">
                          Origins &amp; Chronicle
                        </h4>
                        <p className="mt-2 text-sm leading-7 text-[#E5D8C7]">
                          {selectedKingdomLore.origins}
                        </p>
                      </section>

                      <section>
                        <h4 className="font-display text-sm font-semibold tracking-wide text-[#E9A045]">
                          Culture &amp; Architecture
                        </h4>
                        <p className="mt-2 text-sm leading-7 text-[#E5D8C7]">
                          {selectedKingdomLore.culture}
                        </p>
                      </section>

                      <section>
                        <h4 className="font-display text-sm font-semibold tracking-wide text-[#E9A045]">
                          Art of War &amp; Ruler Dossier
                        </h4>
                        <p className="mt-2 text-sm leading-7 text-[#E5D8C7]">
                          {selectedKingdomLore.rulerDossier}
                        </p>
                      </section>
                    </div>

                    <blockquote className="mt-6 border-y border-[#47362A] bg-[#1A130F]/65 px-5 py-4">
                      <p className="text-xs italic leading-relaxed text-[#DFD1BF]">
                        “{selectedKingdomLore.scribeQuote}”
                      </p>
                    </blockquote>

                    <dl className="mt-6 grid grid-cols-1 gap-x-6 gap-y-3 border-t border-[#47362A] pt-5 text-xs sm:grid-cols-2">
                      <div>
                        <dt className="text-[#8F7B67]">Terrain</dt>
                        <dd className="mt-0.5 text-[#F5ECE0]">
                          {TERRAIN_LABELS[selectedKingdom.terrain]}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-[#8F7B67]">Climate</dt>
                        <dd className="mt-0.5 text-[#F5ECE0]">{selectedKingdomLore.climate}</dd>
                      </div>
                      <div>
                        <dt className="text-[#8F7B67]">
                          {selectedKingdomId === 'absaras' ? 'Sovereign' : 'Commander'}
                        </dt>
                        <dd className="mt-0.5 text-[#F5ECE0]">
                          {(() => {
                            const linkedCmd = commanderBestiaryId(selectedKingdomId);
                            if (!linkedCmd) return selectedKingdom.commanderName;
                            return (
                              <button
                                type="button"
                                onClick={() => {
                                  setSelectedBestiaryId(linkedCmd);
                                  setTab('bestiary');
                                }}
                                className="inline-flex items-center gap-1.5 text-left text-[#E9A045] underline-offset-4 transition-colors hover:text-[#F2C16B] hover:underline"
                              >
                                <span>{selectedKingdom.commanderName}</span>
                                <span className="text-[11px] text-[#8F7B67]">→ Bestiary</span>
                              </button>
                            );
                          })()}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-[#8F7B67]">Signature Force</dt>
                        <dd className="mt-0.5 text-[#F5ECE0]">
                          {selectedKingdomLore.signatureForce}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-[#8F7B67]">Base Tribute / Turn</dt>
                        <dd className="mt-0.5 font-mono text-[#F5ECE0] tabular-nums">
                          +{selectedKingdom.goldIncome} Gold · +{selectedKingdom.ironIncome} Iron
                        </dd>
                      </div>
                      {selectedKingdomId !== 'absaras' && (
                        <div>
                          <dt className="text-[#8F7B67]">Base Conquest Spoils</dt>
                          <dd className="mt-0.5 font-mono text-[#E9A045] tabular-nums">
                            +{selectedKingdom.lootGold} Gold · +{selectedKingdom.lootIron} Iron
                          </dd>
                        </div>
                      )}
                      {selectedKingdom.unlockNote && (
                        <div className="sm:col-span-2">
                          <dt className="text-[#8F7B67]">Strategic Reward</dt>
                          <dd className="mt-0.5 text-[#62E2DA]">{selectedKingdom.unlockNote}</dd>
                        </div>
                      )}
                    </dl>
                  </>
                ) : (
                  <div className="mt-6 space-y-5">
                    <dl className="grid grid-cols-1 gap-x-6 gap-y-3 border-b border-[#47362A] pb-4 text-xs sm:grid-cols-3">
                      <div>
                        <dt className="text-[#8F7B67]">Region</dt>
                        <dd className="mt-0.5 text-[#F5ECE0]">{selectedKingdom.title}</dd>
                      </div>
                      <div>
                        <dt className="text-[#8F7B67]">Terrain</dt>
                        <dd className="mt-0.5 text-[#F5ECE0]">
                          {TERRAIN_LABELS[selectedKingdom.terrain]}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-[#8F7B67]">Known Commander</dt>
                        <dd className="mt-0.5 text-[#E9A045]">
                          {(() => {
                            const linkedCmd = commanderBestiaryId(selectedKingdomId);
                            if (!linkedCmd) return selectedKingdom.commanderName;
                            return (
                              <button
                                type="button"
                                onClick={() => {
                                  setSelectedBestiaryId(linkedCmd);
                                  setTab('bestiary');
                                }}
                                className="text-left text-[#E9A045] underline-offset-4 transition-colors hover:text-[#F2C16B] hover:underline"
                              >
                                {selectedKingdom.commanderName}
                              </button>
                            );
                          })()}
                        </dd>
                      </div>
                    </dl>

                    <div className="rounded-md border border-[#47362A] bg-[#1A130F]/70 p-5">
                      <p className="text-xs font-semibold uppercase tracking-wider text-[#B9A58E]">
                        Scout’s Rumor
                      </p>
                      <p className="mt-2 text-sm leading-relaxed text-[#DFD1BF]">
                        {selectedKingdomLore.scoutRumor}
                      </p>
                    </div>

                    <p className="text-xs leading-relaxed text-[#8F7B67]">
                      Once you capture {selectedKingdom.name}, its full origins, culture, and ruler
                      dossier remain permanently unlocked in this codex across future Empire Cycles.
                    </p>
                  </div>
                )}
              </div>
            </article>
          </div>
        )}

        {tab === 'bestiary' && (
          <div className="flex min-h-0 flex-1 flex-col md:flex-row">
            {/* Left Bestiary Index */}
            <aside className="max-h-48 w-full shrink-0 overflow-y-auto border-b border-[#47362A] bg-[#1A130F]/70 md:max-h-none md:w-72 md:border-b-0 md:border-r lg:w-80">
              <div className="divide-y divide-[#34261D]">
                {BESTIARY_SECTIONS.map((sec) => {
                  const ids = BESTIARY_ORDER.filter(
                    (id) => BESTIARY_ENTRIES[id].category === sec.category,
                  );
                  const count = ids.filter((id) => (codex.bestiary[id]?.defeated ?? 0) > 0).length;
                  return (
                    <section key={sec.category} className="px-3 py-3">
                      <div className="flex items-baseline justify-between gap-2 px-2 pb-1.5">
                        <h3 className="font-display text-[11px] font-semibold tracking-wider text-[#E9A045] uppercase truncate">
                          {sec.label}
                        </h3>
                        <span className="font-mono text-[11px] text-[#8F7B67] tabular-nums shrink-0">
                          {count}/{ids.length}
                        </span>
                      </div>
                      <ul className="space-y-0.5">
                        {ids.map((id) => {
                          const entry = BESTIARY_ENTRIES[id];
                          const rec = codex.bestiary[id];
                          const defeated = rec?.defeated ?? 0;
                          const fellTo = rec?.fellTo ?? 0;
                          const unlocked = defeated > 0;
                          const seenName = unlocked || fellTo > 0 || entry.category === 'commander';
                          const active = id === selectedBestiary.id;
                          return (
                            <li key={id}>
                              <button
                                type="button"
                                onClick={() => setSelectedBestiaryId(id)}
                                aria-pressed={active}
                                className={`flex min-h-11 w-full items-center gap-2.5 rounded-md border px-2.5 py-2 text-left transition-colors ${
                                  active
                                    ? 'border-[#D98A2B] bg-[#2E221B] text-[#F5ECE0]'
                                    : 'border-transparent text-[#CBBBA7] hover:bg-[#261C16] hover:text-[#F5ECE0]'
                                }`}
                              >
                                <BestiaryGlyph id={id} unlocked={unlocked} sizeClass="h-5 w-5" />
                                <div className="min-w-0 flex-1">
                                  <p
                                    className={`truncate text-xs font-medium ${
                                      unlocked
                                        ? 'text-[#F5ECE0]'
                                        : seenName
                                          ? 'text-[#B9A58E]'
                                          : 'text-[#8F7B67]'
                                    }`}
                                  >
                                    {seenName ? entry.name : 'Unknown Adversary'}
                                  </p>
                                  <p className="truncate text-[10px] text-[#8F7B67] tabular-nums">
                                    {unlocked
                                      ? `Defeated ×${defeated}${fellTo > 0 ? ` · Fell ×${fellTo}` : ''}`
                                      : fellTo > 0
                                        ? `Unvanquished · Fell ×${fellTo}`
                                        : `${entry.threat} · Locked`}
                                  </p>
                                </div>
                                {!unlocked && (
                                  <Lock className="h-3 w-3 shrink-0 text-[#6E5948]" />
                                )}
                              </button>
                            </li>
                          );
                        })}
                      </ul>
                    </section>
                  );
                })}
              </div>
            </aside>

            {/* Right Bestiary Reading Page */}
            <article className="min-h-0 flex-1 overflow-y-auto px-5 py-6 sm:px-9 sm:py-8">
              <div className="mx-auto max-w-2xl">
                <div className="flex items-start gap-4 border-b border-[#47362A] pb-5">
                  <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-md border border-[#47362A] bg-[#1A130F]">
                    <BestiaryGlyph
                      id={selectedBestiary.id}
                      unlocked={selectedBestiaryUnlocked}
                      sizeClass="h-9 w-9"
                    />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-[#E9A045]">
                      {selectedBestiary.threat} · {selectedBestiary.faction}
                    </p>
                    <h3 className="mt-1 font-display text-2xl font-semibold text-[#F5ECE0] sm:text-3xl">
                      {selectedBestiaryUnlocked ||
                      (selectedBestiaryRecord?.fellTo ?? 0) > 0 ||
                      selectedBestiary.category === 'commander'
                        ? selectedBestiary.name
                        : 'Unknown Adversary'}
                    </h3>
                    <p className="mt-1 text-xs text-[#B9A58E]">
                      {selectedBestiaryUnlocked
                        ? selectedBestiary.title
                        : 'Defeat this adversary to unseal its complete combat dossier.'}
                    </p>
                  </div>
                </div>

                {selectedBestiaryUnlocked && selectedBestiaryRecord ? (
                  <>
                    {/* Combat History Ledger */}
                    <dl className="grid grid-cols-2 gap-x-4 gap-y-3 border-b border-[#47362A] py-4 text-xs tabular-nums sm:grid-cols-4">
                      <div>
                        <dt className="text-[#8F7B67]">Defeated</dt>
                        <dd className="mt-0.5 font-mono text-sm font-semibold text-[#E9A045]">
                          ×{selectedBestiaryRecord.defeated}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-[#8F7B67]">Times Fallen</dt>
                        <dd
                          className={`mt-0.5 font-mono text-sm font-semibold ${
                            selectedBestiaryRecord.fellTo > 0
                              ? 'text-[#E66363]'
                              : 'text-[#62E2DA]'
                          }`}
                        >
                          {selectedBestiaryRecord.fellTo}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-[#8F7B67]">First Slain</dt>
                        <dd className="mt-0.5 text-[#F5ECE0]">
                          <span className="block">
                            {selectedBestiaryRecord.firstLocation ?? 'Recorded'}
                          </span>
                          {selectedBestiaryRecord.firstDefeatedAt && (
                            <span className="block font-mono text-[10px] text-[#8F7B67]">
                              {formatDiscoveryDate(selectedBestiaryRecord.firstDefeatedAt)}
                            </span>
                          )}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-[#8F7B67]">Last Fought</dt>
                        <dd className="mt-0.5 font-mono text-[#DFD1BF]">
                          {formatDiscoveryDate(selectedBestiaryRecord.lastFoughtAt)}
                        </dd>
                      </div>
                    </dl>

                    {/* Tactical Profile */}
                    <dl className="grid grid-cols-1 gap-x-6 gap-y-3 border-b border-[#47362A] py-4 text-xs sm:grid-cols-2">
                      <div>
                        <dt className="text-[#8F7B67]">Domain</dt>
                        <dd className="mt-0.5 text-[#F5ECE0]">
                          {selectedBestiary.id.startsWith('cmd_') ? (
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedKingdomId(selectedBestiary.id.slice(4) as KingdomId);
                                setTab('kingdoms');
                              }}
                              className="inline-flex items-center gap-1.5 text-left text-[#E9A045] underline-offset-4 transition-colors hover:text-[#F2C16B] hover:underline"
                            >
                              <span>{selectedBestiary.habitat}</span>
                              <span className="text-[11px] text-[#8F7B67]">→ Realm</span>
                            </button>
                          ) : (
                            selectedBestiary.habitat
                          )}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-[#8F7B67]">Vitality</dt>
                        <dd className="mt-0.5 font-mono text-[#F5ECE0] tabular-nums">
                          {selectedBestiary.baseHp}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-[#8F7B67]">Armament</dt>
                        <dd className="mt-0.5 text-[#F5ECE0]">{selectedBestiary.weapon}</dd>
                      </div>
                      <div>
                        <dt className="text-[#8F7B67]">Archetype</dt>
                        <dd className="mt-0.5 text-[#F5ECE0]">{selectedBestiary.archetype}</dd>
                      </div>
                    </dl>

                    <div className="mt-6 space-y-5">
                      <section>
                        <h4 className="font-display text-sm font-semibold tracking-wide text-[#E9A045]">
                          Chronicle &amp; Lore
                        </h4>
                        <div className="mt-2 space-y-3 text-sm leading-7 text-[#E5D8C7]">
                          {selectedBestiary.lore.map((para, idx) => (
                            <p key={idx}>{para}</p>
                          ))}
                        </div>
                      </section>

                      <section>
                        <h4 className="font-display text-sm font-semibold tracking-wide text-[#E9A045]">
                          Combat Behavior
                        </h4>
                        <p className="mt-2 text-sm leading-relaxed text-[#DFD1BF]">
                          {selectedBestiary.combatBehavior}
                        </p>
                      </section>

                      <section>
                        <h4 className="font-display text-sm font-semibold tracking-wide text-[#62E2DA]">
                          Weaknesses &amp; Counters
                        </h4>
                        <ul className="mt-2 divide-y divide-[#36281F] border-y border-[#47362A] text-xs leading-relaxed text-[#E5D8C7]">
                          {selectedBestiary.weaknesses.map((tip, idx) => (
                            <li key={idx} className="flex items-start gap-2.5 py-2.5">
                              <Crosshair className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#62E2DA]" />
                              <span>{tip}</span>
                            </li>
                          ))}
                        </ul>
                      </section>
                    </div>

                    <blockquote className="mt-6 border-y border-[#47362A] bg-[#1A130F]/65 px-5 py-4">
                      <p className="text-xs italic leading-relaxed text-[#DFD1BF]">
                        “{selectedBestiary.scribeNote}”
                      </p>
                    </blockquote>
                  </>
                ) : (
                  <div className="mt-6 space-y-5">
                    {selectedBestiaryRecord && selectedBestiaryRecord.fellTo > 0 && (
                      <div className="flex flex-wrap items-center justify-between gap-2 border-y border-[#C93B3B]/60 py-2.5 text-xs tabular-nums">
                        <span className="font-medium text-[#E68A8A]">
                          Unvanquished · Fell ×{selectedBestiaryRecord.fellTo}
                        </span>
                        <span className="font-mono text-[11px] text-[#B9A58E]">
                          Last fought {formatDiscoveryDate(selectedBestiaryRecord.lastFoughtAt)}
                        </span>
                      </div>
                    )}

                    <dl className="grid grid-cols-1 gap-x-6 gap-y-3 border-b border-[#47362A] pb-4 text-xs sm:grid-cols-3">
                      <div>
                        <dt className="text-[#8F7B67]">Domain</dt>
                        <dd className="mt-0.5 text-[#F5ECE0]">{selectedBestiary.habitat}</dd>
                      </div>
                      <div>
                        <dt className="text-[#8F7B67]">Threat</dt>
                        <dd className="mt-0.5 text-[#E9A045]">{selectedBestiary.threat}</dd>
                      </div>
                      <div>
                        <dt className="text-[#8F7B67]">Status</dt>
                        <dd className="mt-0.5 text-[#B9A58E]">
                          {(selectedBestiaryRecord?.fellTo ?? 0) > 0 ? 'Encountered' : 'Sealed'}
                        </dd>
                      </div>
                    </dl>

                    <div className="rounded-md border border-[#47362A] bg-[#1A130F]/70 p-5">
                      <p className="text-xs font-semibold uppercase tracking-wider text-[#B9A58E]">
                        Scout’s Sighting
                      </p>
                      <p className="mt-2 text-sm leading-relaxed text-[#DFD1BF]">
                        {selectedBestiary.lockedHint}
                      </p>
                    </div>

                    <p className="text-xs leading-relaxed text-[#8F7B67]">
                      Vanquish this adversary in combat to record its lore, combat behavior,
                      weaknesses, and ongoing defeat history in this codex.
                    </p>
                  </div>
                )}
              </div>
            </article>
          </div>
        )}

        {tab === 'chronicle' && (
          <div className="min-h-0 flex-1 overflow-y-auto px-5 py-6 sm:px-9 sm:py-7">
            <div className="mx-auto max-w-3xl space-y-6">
              {story && (() => {
                const score = clampAlignment(story.alignment);
                const markerX = 12 + ((score + 100) / 200) * 216;
                const markerColor =
                  score >= 25 ? '#62E2DA' : score <= -25 ? '#E87A64' : '#F2C16B';
                return (
                  <section
                    className="rounded-md border border-[#47362A] bg-[#1A130F]/80 p-4 sm:p-5"
                    aria-label="Royal alignment and endings"
                  >
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <div>
                        <p className="text-[11px] font-semibold uppercase tracking-wider text-[#B9A58E]">
                          Royal Alignment
                        </p>
                        <p className={`mt-0.5 font-display text-lg font-semibold ${getAlignmentToneClass(score)}`}>
                          {getAlignmentTitle(score)}
                        </p>
                      </div>
                      <span className="font-mono text-sm font-semibold text-[#F5ECE0] tabular-nums">
                        {score > 0 ? `+${score}` : score}
                      </span>
                    </div>

                    <svg
                      viewBox="0 0 240 20"
                      className="mt-2.5 h-5 w-full"
                      role="img"
                      aria-label={`Alignment ${score} on a scale from -100 Iron to +100 Merciful`}
                    >
                      <line x1="12" y1="10" x2="228" y2="10" stroke="#47362A" strokeWidth="2.5" strokeLinecap="round" />
                      <line x1="12" y1="10" x2="93" y2="10" stroke="#E87A64" strokeOpacity="0.45" strokeWidth="2.5" strokeLinecap="round" />
                      <line x1="147" y1="10" x2="228" y2="10" stroke="#62E2DA" strokeOpacity="0.45" strokeWidth="2.5" strokeLinecap="round" />
                      <line x1="93" y1="6" x2="93" y2="14" stroke="#6E5948" strokeWidth="1" />
                      <line x1="120" y1="5" x2="120" y2="15" stroke="#B9A58E" strokeWidth="1.2" />
                      <line x1="147" y1="6" x2="147" y2="14" stroke="#6E5948" strokeWidth="1" />
                      <polygon
                        points={`${markerX},3 ${markerX + 6},10 ${markerX},17 ${markerX - 6},10`}
                        fill={markerColor}
                        stroke="#140F0C"
                        strokeWidth="1.2"
                      />
                    </svg>

                    <div className="flex items-center justify-between text-[11px] text-[#8F7B67] tabular-nums">
                      <span>Iron (-100)</span>
                      <span>Balanced (0)</span>
                      <span>Merciful (+100)</span>
                    </div>

                    <div className="mt-4 border-t border-[#36281F] pt-3">
                      <div className="flex items-baseline justify-between gap-2 text-xs tabular-nums">
                        <span className="font-medium text-[#B9A58E]">Act I Endings Unlocked</span>
                        <span className="font-mono text-[#F2C16B]">
                          {story.unlockedEndings.length}/{ALL_ENDING_IDS.length}
                        </span>
                      </div>
                      <ul className="mt-2 grid grid-cols-1 gap-1.5 text-xs sm:grid-cols-3">
                        {ALL_ENDING_IDS.map((eid) => {
                          const unlocked = story.unlockedEndings.includes(eid);
                          const meta = ENDING_META[eid];
                          return (
                            <li
                              key={eid}
                              className={`flex items-center gap-1.5 truncate ${
                                unlocked ? 'text-[#F5ECE0]' : 'text-[#6E5948]'
                              }`}
                            >
                              {unlocked ? (
                                <Crown className="h-3.5 w-3.5 shrink-0 text-[#F2C16B]" />
                              ) : (
                                <Lock className="h-3 w-3 shrink-0" />
                              )}
                              <span className="truncate">
                                {unlocked ? meta.title : 'Undiscovered Ending'}
                              </span>
                            </li>
                          );
                        })}
                      </ul>
                    </div>
                  </section>
                );
              })()}

              {codex.chronicle.length === 0 ? (
                <div className="rounded-md border border-[#47362A] bg-[#1A130F]/70 px-6 py-12 text-center">
                  <ScrollText className="mx-auto h-7 w-7 text-[#6E5948]" />
                  <h3 className="mt-3 font-display text-lg font-semibold text-[#F5ECE0]">
                    The Chronicle Awaits Ink
                  </h3>
                  <p className="mx-auto mt-1.5 max-w-md text-xs leading-relaxed text-[#B9A58E]">
                    Discover palace relics, defeat the Grand Vizier, and lead ABSaras to war. Every
                    siege, treaty, sabotage, and conquest will be inscribed here.
                  </p>
                </div>
              ) : (
                <ol className="divide-y divide-[#36281F] border-y border-[#47362A]">
                  {codex.chronicle.map((entry) => {
                    const meta = chronicleMeta(entry.kind);
                    const Icon = meta.icon;
                    return (
                      <li key={entry.id} className="flex items-start gap-3.5 py-4">
                        <div className={`mt-0.5 shrink-0 ${meta.color}`}>
                          <Icon className="h-4 w-4" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                            <p className="text-sm font-semibold text-[#F5ECE0]">{entry.title}</p>
                            <span className="font-mono text-[11px] text-[#8F7B67] tabular-nums whitespace-nowrap">
                              <span className={meta.color}>{meta.label}</span> · {entry.stamp}
                            </span>
                          </div>
                          <p className="mt-1 text-xs leading-relaxed text-[#DFD1BF]">
                            {entry.detail}
                          </p>
                        </div>
                      </li>
                    );
                  })}
                </ol>
              )}
            </div>
          </div>
        )}

        {/* Footer */}
        <footer className="flex shrink-0 items-center justify-between gap-4 border-t border-[#47362A] px-5 py-3.5 sm:px-7">
          <p className="text-xs text-[#B9A58E] tabular-nums">
            {tab === 'relics'
              ? `Relic bonus active: +${foundRelicsCount * RELIC_MORALE_BONUS_PCT}% army attack`
              : tab === 'kingdoms'
                ? 'Conquered dossiers stay unsealed across Empire Cycles.'
                : tab === 'bestiary'
                  ? 'Defeat guards, bosses, and rival commanders to unseal lore and weaknesses.'
                  : `Showing ${codex.chronicle.length} recorded chronicle entries (newest first).`}
          </p>
          <button
            type="button"
            onClick={onClose}
            className="min-h-10 rounded-md bg-[#D98A2B] px-5 py-2 text-sm font-semibold text-[#140F0C] transition-colors hover:bg-[#E9A045] whitespace-nowrap shrink-0"
          >
            Close
          </button>
        </footer>
      </div>
    </div>
  );
}
