import { EXPANSION_STAGES } from './expansionLevels';
import { EXTRA_STAGES } from './extraStages';
import { COLS, ROWS, type StageDef } from './types';

// Grid legend (16 cols x 9 rows per room, 80px tiles):
// '#' solid sandstone / basalt block
// '=' thin carved balcony ledge (walk freely underneath, jump/climb onto)
// '.' open air / doorway
// 'L' loose crumbling floor tile (always <= 2 wide so still jumpable if broken)
// '^' recessed floor spikes on top of solid block
// 'C' cracked secret wall (shatters on 1 sword slash or plunge)
//
// Ruler: 0123456789012345

export const STAGES: StageDef[] = [
  // =========================================================================
  // STAGE 1 — THE SUNKEN CISTERN (6 rooms: (0,0) -> (5,0))
  // =========================================================================
  {
    index: 0,
    number: 1,
    name: 'The Sunken Cistern',
    subtitle: 'Escape the dungeon vaults, claim your blade, and face the cistern watch.',
    backdrop: 'cistern',
    mood: 'cistern',
    startsArmed: false,
    wallFriction: { staticMu: 1.08, kineticMu: 0.9 },
    parTimes: { goldMs: 80000, silverMs: 120000, bronzeMs: 185000 },
    spawn: { rx: 0, ry: 0, col: 2, row: 7 },
    palette: {
      veil: 'rgba(18, 12, 8, 0.56)',
      stoneBase: '#4A382B',
      stoneLight: '#6E5440',
      stoneDark: '#261C15',
      stoneRim: '#9E7B5C',
      trim: '#876342',
      arch: '#34271E',
      banner: '#6E2622',
      ambientWarmth: 'rgba(240, 152, 58, 0.16)',
    },
    rooms: [
      {
        rx: 0,
        ry: 0,
        orderIndex: 1,
        name: 'The Forgotten Cell',
        grid: [
          '################', // 0
          '#..............#', // 1
          '#..............#', // 2
          '#..............#', // 3
          '#==............#', // 4  high secret ledge (cols 1..2) for r_s1_1
          '#...............', // 5
          '#..==..##.......', // 6  step ledge cols 3..4; 2-tile climb block cols 7..8
          '#......##.......', // 7
          '###########..###', // 8  2-tile runway (9..10) + 2-tile chasm (11..12)
        ],
        checkpoints: [{ id: 's1_cp0', col: 2, row: 7 }],
        pickups: [{ id: 's1_rel1', kind: 'relic', relicId: 'r_s1_1', col: 1, row: 3 }],
        torches: [
          { col: 3, row: 5 },
          { col: 7, row: 3 },
          { col: 13, row: 5 },
        ],
      },
      {
        rx: 1,
        ry: 0,
        orderIndex: 2,
        name: 'The Spike Gallery',
        grid: [
          '################', // 0
          '#..............#', // 1
          '#..............#', // 2
          '#..............#', // 3
          '#......#####...#', // 4  optional upper balcony (cols 7..11)
          '................', // 5
          '....==..........', // 6  thin step ledge at cols 4..5
          '................', // 7
          '#####^^####^^###', // 8  spikes (cols 5..6, 11..12)
        ],
        pickups: [
          { id: 's1_heal1', kind: 'heal', col: 9, row: 3 },
          { id: 's1_sand1', kind: 'sand', col: 11, row: 3 },
        ],
        torches: [
          { col: 2, row: 5 },
          { col: 9, row: 2 },
          { col: 14, row: 5 },
        ],
      },
      {
        rx: 2,
        ry: 0,
        orderIndex: 3,
        name: 'The Crumbling Span',
        grid: [
          '################', // 0
          '#..............#', // 1
          '#..............#', // 2
          '#..............#', // 3
          '#==..##LL#####.#', // 4  left perch for r_s1_2; loose tiles 7..8 -> flask col 12
          '................', // 5
          '...==...........', // 6  thin step ledge cols 3..4
          '................', // 7
          '##########..####', // 8  solid below loose tiles; 2-tile chasm cols 10..11
        ],
        checkpoints: [{ id: 's1_cp1', col: 1, row: 7 }],
        pickups: [
          { id: 's1_rel2', kind: 'relic', relicId: 'r_s1_2', col: 1, row: 3 },
          { id: 's1_max1', kind: 'max_hp', col: 12, row: 3 },
        ],
        torches: [
          { col: 5, row: 2 },
          { col: 12, row: 2 },
          { col: 8, row: 6 },
        ],
      },
      {
        rx: 3,
        ry: 0,
        orderIndex: 4,
        name: 'The Iron Portcullis',
        grid: [
          '################', // 0
          '#............#.#', // 1  solid wall at col 13 above gate
          '#............#.#', // 2
          '#............#.#', // 3
          '#....####^####.#', // 4  upper balcony cols 5..12, spike col 9, plate col 11
          '.............#..', // 5  lintel above gate at col 13
          '...==...........', // 6  thin step ledge cols 3..4; gate col 13 rows 6..7
          '................', // 7
          '################', // 8
        ],
        gates: [
          { id: 's1_gate_a', col: 13, bottomRow: 7, timedSeconds: 0, color: 'turquoise' },
        ],
        plates: [
          { id: 's1_plate_a', col: 11, row: 3, gateId: 's1_gate_a', color: 'turquoise' },
        ],
        pickups: [{ id: 's1_sword', kind: 'sword', col: 10, row: 7 }],
        torches: [
          { col: 2, row: 5 },
          { col: 7, row: 2 },
          { col: 11, row: 2 },
          { col: 10, row: 6 },
        ],
      },
      {
        rx: 4,
        ry: 0,
        orderIndex: 5,
        name: 'The Cistern Watch',
        grid: [
          '################', // 0
          '#...........#..#', // 1  lintel above cracked secret wall at col 12
          '#...........C..#', // 2  cracked secret wall col 12
          '#...........C..#', // 3
          '#........==#####', // 4  raised alcove cols 12..14, step == cols 9..10
          '................', // 5
          '.......==.......', // 6  thin step ledge cols 7..8
          '................', // 7
          '################', // 8  clean flat dueling hall
        ],
        checkpoints: [{ id: 's1_cp2', col: 1, row: 7 }],
        enemies: [
          {
            id: 's1_guard1',
            tier: 'guard',
            col: 10,
            row: 7,
            patrolMinCol: 7,
            patrolMaxCol: 12,
            facing: -1,
          },
        ],
        pickups: [
          { id: 's1_heal2', kind: 'heal', col: 14, row: 7 },
          { id: 's1_rel3', kind: 'relic', relicId: 'r_s1_3', col: 14, row: 3 },
        ],
        torches: [
          { col: 4, row: 5 },
          { col: 8, row: 5 },
          { col: 11, row: 2 },
        ],
      },
      {
        rx: 5,
        ry: 0,
        orderIndex: 6,
        name: 'The Ascent Gate',
        grid: [
          '################', // 0
          '#.........#....#', // 1  wall above timed gate at col 10
          '#.........#....#', // 2
          '#.........#....#', // 3
          '#.........#....#', // 4
          '..........#....#', // 5
          '...............#', // 6  gate at col 10 rows 6..7
          '...............#', // 7
          '######^^########', // 8  spikes cols 6..7 between plate (3) and gate (10)
        ],
        gates: [
          { id: 's1_gate_b', col: 10, bottomRow: 7, timedSeconds: 6.5, color: 'amber' },
        ],
        plates: [
          { id: 's1_plate_b', col: 3, row: 7, gateId: 's1_gate_b', color: 'amber' },
        ],
        enemies: [
          {
            id: 's1_guard2',
            tier: 'guard',
            col: 12,
            row: 7,
            patrolMinCol: 11,
            patrolMaxCol: 13,
            facing: -1,
          },
        ],
        exit: { col: 14, row: 7 },
        torches: [
          { col: 3, row: 5 },
          { col: 8, row: 5 },
          { col: 13, row: 5 },
        ],
      },
    ],
  },

  // =========================================================================
  // STAGE 2 — THE TURQUOISE COLONNADE (6 rooms: (0,0)->(1,0)->(1,1)->(2,1)->(3,1)->(3,0))
  // =========================================================================
  {
    index: 1,
    number: 2,
    name: 'The Turquoise Colonnade',
    subtitle: 'Thread the chomping arches, scale the vertical chimney, and outwit the sentinels.',
    backdrop: 'colonnade',
    mood: 'colonnade',
    startsArmed: true,
    wallFriction: { staticMu: 1.16, kineticMu: 0.98 },
    parTimes: { goldMs: 95000, silverMs: 145000, bronzeMs: 215000 },
    spawn: { rx: 0, ry: 0, col: 2, row: 7 },
    palette: {
      veil: 'rgba(20, 14, 10, 0.50)',
      stoneBase: '#5A4331',
      stoneLight: '#85654B',
      stoneDark: '#2D2016',
      stoneRim: '#C29A70',
      trim: '#2E8B8B',
      arch: '#3E2D20',
      banner: '#1F6464',
      ambientWarmth: 'rgba(245, 168, 72, 0.16)',
    },
    rooms: [
      {
        rx: 0,
        ry: 0,
        orderIndex: 1,
        name: 'The Hall of Blades',
        grid: [
          '################', // 0
          '#..............#', // 1
          '#..............#', // 2
          '#..............#', // 3
          '#..............#', // 4
          '#...............', // 5
          '#...............', // 6
          '#...............', // 7
          '########^#######', // 8  spike col 8 between two offset chompers (5 and 11)
        ],
        checkpoints: [{ id: 's2_cp0', col: 2, row: 7 }],
        dialogueTriggers: [
          { id: 'dlg_captain', col: 3, row: 7, speaker: 'Captain Bahram' },
        ],
        chompers: [
          { col: 5, row: 7, phaseOffset: 0.0 },
          { col: 11, row: 7, phaseOffset: 1.05 },
        ],
        torches: [
          { col: 3, row: 5 },
          { col: 8, row: 5 },
          { col: 13, row: 5 },
        ],
      },
      {
        rx: 1,
        ry: 0,
        orderIndex: 2,
        name: 'The Sentinel Walk',
        grid: [
          '################', // 0
          '#..............#', // 1
          '#..............#', // 2
          '#..............#', // 3
          '#..............#', // 4
          '...............#', // 5
          '...............#', // 6
          '...............#', // 7
          '############..##', // 8  drop shaft cols 12..13 -> (1,1)
        ],
        enemies: [
          {
            id: 's2_sent1',
            tier: 'sentinel',
            col: 8,
            row: 7,
            patrolMinCol: 5,
            patrolMaxCol: 10,
            facing: -1,
          },
        ],
        pickups: [
          { id: 's2_sand1', kind: 'sand', col: 4, row: 7 },
          { id: 's2_heal1', kind: 'heal', col: 14, row: 7 },
        ],
        torches: [
          { col: 3, row: 5 },
          { col: 7, row: 5 },
          { col: 11, row: 5 },
        ],
      },
      {
        rx: 1,
        ry: 1,
        orderIndex: 3,
        name: 'The Mosaic Vault',
        grid: [
          '############..##', // 0  entry shaft cols 12..13 from (1,0)
          '#..............#', // 1
          '#..............#', // 2  full 160px headroom under row 0 ceiling
          '#..........====#', // 3  safe catch ledge cols 11..14
          '#..###LL###....#', // 4  upper walk left across loose tiles 6..7 -> flask col 3
          '#...............', // 5
          '#...............', // 6
          '#...............', // 7
          '###########^####', // 8
        ],
        checkpoints: [{ id: 's2_cp1', col: 4, row: 7 }],
        pickups: [
          { id: 's2_max1', kind: 'max_hp', col: 3, row: 3 },
          { id: 's2_rel1', kind: 'relic', relicId: 'r_s2_1', col: 14, row: 2 },
        ],
        chompers: [{ col: 9, row: 7, phaseOffset: 0.4 }],
        torches: [
          { col: 12, row: 1 },
          { col: 4, row: 2 },
          { col: 6, row: 6 },
          { col: 13, row: 6 },
        ],
      },
      {
        rx: 2,
        ry: 1,
        orderIndex: 4,
        name: 'The Twin Locks',
        grid: [
          '################', // 0
          '#.#........#.#.#', // 1  lintel above cracked wall col 2; walls above gates 11 & 13
          '#.C........#.#.#', // 2  cracked secret wall col 2
          '#.C........#.#.#', // 3
          '###==#^^####.#.#', // 4  alcove cols 1..2, step == cols 3..4, spikes 6..7, plate a col 9
          '...........#.#..', // 5  lintels above gates 11 & 13
          '...==...........', // 6  thin step ledge cols 3..4
          '................', // 7
          '#########^######', // 8  plate b at 4 -> chomper 7 -> spike 9 -> gates 11 & 13
        ],
        gates: [
          { id: 's2_gate_a', col: 11, bottomRow: 7, timedSeconds: 0, color: 'turquoise' },
          { id: 's2_gate_b', col: 13, bottomRow: 7, timedSeconds: 7.5, color: 'amber' },
        ],
        plates: [
          { id: 's2_plate_a', col: 9, row: 3, gateId: 's2_gate_a', color: 'turquoise' },
          { id: 's2_plate_b', col: 4, row: 7, gateId: 's2_gate_b', color: 'amber' },
        ],
        pickups: [{ id: 's2_rel2', kind: 'relic', relicId: 'r_s2_2', col: 1, row: 3 }],
        chompers: [{ col: 7, row: 7, phaseOffset: 0.8 }],
        torches: [
          { col: 5, row: 2 },
          { col: 9, row: 2 },
          { col: 2, row: 5 },
          { col: 12, row: 6 },
        ],
      },
      {
        rx: 3,
        ry: 1,
        orderIndex: 5,
        name: 'The Guarded Shaft',
        grid: [
          '############...#', // 0  3-tile ascent shaft cols 12..14 into (3,0)
          '#..........#...#', // 1  solid vertical chimney walls at col 11 & col 15
          '#..........#...#', // 2
          '#..........#...#', // 3
          '#==........#...#', // 4  left perch for r_s2_3
          '...........#...#', // 5  entrance lintel at col 11
          '...==..........#', // 6  step ledge cols 3..4; open shaft entrance cols 11..14
          '...............#', // 7
          '################', // 8
        ],
        checkpoints: [{ id: 's2_cp2', col: 1, row: 7 }],
        enemies: [
          {
            id: 's2_sent2',
            tier: 'sentinel',
            col: 6,
            row: 7,
            patrolMinCol: 4,
            patrolMaxCol: 9,
            facing: -1,
          },
        ],
        pickups: [
          { id: 's2_heal2', kind: 'heal', col: 11, row: 7 },
          { id: 's2_rel3', kind: 'relic', relicId: 'r_s2_3', col: 1, row: 3 },
        ],
        torches: [
          { col: 3, row: 5 },
          { col: 8, row: 5 },
          { col: 12, row: 3 },
          { col: 14, row: 6 },
        ],
      },
      {
        rx: 3,
        ry: 0,
        orderIndex: 6,
        name: 'The High Archway',
        grid: [
          '################', // 0
          '#..#...........#', // 1  wall above timed gate c at col 3
          '#..#...........#', // 2
          '#..#...........#', // 3
          '#..#...........#', // 4
          '#..#...........#', // 5
          '#..............#', // 6  gate c at col 3 rows 6..7
          '#..............#', // 7
          '########^###...#', // 8  shaft opening cols 12..14; spike col 8; exit col 1
        ],
        checkpoints: [{ id: 's2_cp3', col: 10, row: 7 }],
        gates: [
          { id: 's2_gate_c', col: 3, bottomRow: 7, timedSeconds: 6.5, color: 'amber' },
        ],
        plates: [
          { id: 's2_plate_c', col: 9, row: 7, gateId: 's2_gate_c', color: 'amber' },
        ],
        chompers: [{ col: 6, row: 7, phaseOffset: 0.2 }],
        exit: { col: 1, row: 7 },
        torches: [
          { col: 1, row: 5 },
          { col: 5, row: 5 },
          { col: 10, row: 5 },
        ],
      },
    ],
  },

  // =========================================================================
  // STAGE 3 — THE HANGING GARDENS (NEW)
  // (0,0) -> (1,0) -> (2,0) -> (2,-1) -> (1,-1) -> (0,-1)
  // =========================================================================
  {
    index: 2,
    number: 3,
    name: 'The Hanging Gardens',
    subtitle: 'Cross twilight aqueducts, ride moving spans, and evade archers and assassins.',
    backdrop: 'gardens',
    mood: 'gardens',
    startsArmed: true,
    wallFriction: { staticMu: 1.04, kineticMu: 0.86 }, // slick mossy stone
    parTimes: { goldMs: 115000, silverMs: 175000, bronzeMs: 255000 },
    spawn: { rx: 0, ry: 0, col: 2, row: 7 },
    palette: {
      veil: 'rgba(11, 22, 18, 0.44)',
      stoneBase: '#3A463B',
      stoneLight: '#5D6E59',
      stoneDark: '#1C241E',
      stoneRim: '#A5B692',
      trim: '#329682',
      arch: '#26332B',
      banner: '#1E6150',
      ambientWarmth: 'rgba(242, 184, 96, 0.14)',
    },
    rooms: [
      {
        rx: 0,
        ry: 0,
        orderIndex: 1,
        name: 'The Aqueduct Terrace',
        grid: [
          '################', // 0
          '#..............#', // 1
          '#..............#', // 2
          '#..............#', // 3
          '#......===.....#', // 4  high perch cols 7..9 for r_s3_1
          '#...............', // 5
          '#.......=.......', // 6  step ledge col 8
          '#...............', // 7
          '#####^^####^^###', // 8  spikes below swinging pendulums
        ],
        checkpoints: [{ id: 's3g_cp0', col: 2, row: 7 }],
        pendulums: [
          { id: 's3_p1', col: 5, row: 1, lengthTiles: 6.1, maxAngle: 0.68, speed: 2.05, phaseOffset: 0 },
          { id: 's3_p2', col: 11, row: 1, lengthTiles: 6.1, maxAngle: 0.68, speed: 2.05, phaseOffset: Math.PI },
        ],
        pickups: [
          { id: 's3g_sand1', kind: 'sand', col: 3, row: 7 },
          { id: 's3g_rel1', kind: 'relic', relicId: 'r_s3_1', col: 8, row: 3 },
        ],
        torches: [
          { col: 3, row: 5 },
          { col: 8, row: 2 },
          { col: 14, row: 5 },
        ],
      },
      {
        rx: 1,
        ry: 0,
        orderIndex: 2,
        name: 'The Hanging Span',
        grid: [
          '################', // 0
          '#..............#', // 1
          '#..............#', // 2
          '#..............#', // 3
          '#..............#', // 4
          '................', // 5
          '................', // 6
          '................', // 7
          '####........####', // 8  8-tile chasm bridged by moving stone span
        ],
        platforms: [
          {
            id: 's3_plat1',
            startCol: 4,
            startRow: 8,
            endCol: 9,
            endRow: 8,
            widthTiles: 3,
            cycleSeconds: 4.8,
          },
        ],
        pendulums: [
          { id: 's3_p3', col: 8, row: 1, lengthTiles: 5.9, maxAngle: 0.62, speed: 1.85, phaseOffset: 0.6 },
        ],
        enemies: [
          {
            id: 's3_arch1',
            tier: 'archer',
            col: 13,
            row: 7,
            patrolMinCol: 12,
            patrolMaxCol: 14,
            facing: -1,
          },
        ],
        torches: [
          { col: 2, row: 5 },
          { col: 13, row: 5 },
        ],
      },
      {
        rx: 2,
        ry: 0,
        orderIndex: 3,
        name: 'The Cypress Chimney',
        grid: [
          '############...#', // 0  3-tile mossy wall-jump shaft cols 12..14 -> (2,-1)
          '#..........#...#', // 1
          '#..........#...#', // 2
          '#..........#...#', // 3
          '#..........#...#', // 4
          '...........#...#', // 5
          '...............#', // 6  open entrance to chimney
          '...............#', // 7
          '################', // 8
        ],
        checkpoints: [{ id: 's3g_cp1', col: 1, row: 7 }],
        enemies: [
          {
            id: 's3_assn1',
            tier: 'assassin',
            col: 7,
            row: 7,
            patrolMinCol: 4,
            patrolMaxCol: 10,
            facing: -1,
          },
        ],
        pickups: [{ id: 's3g_heal1', kind: 'heal', col: 10, row: 7 }],
        torches: [
          { col: 3, row: 5 },
          { col: 8, row: 5 },
          { col: 12, row: 3 },
          { col: 14, row: 6 },
        ],
      },
      {
        rx: 2,
        ry: -1,
        orderIndex: 4,
        name: 'The Crown of Cypress',
        grid: [
          '################', // 0
          '#..#...........#', // 1  wall above counterweight gate col 3
          '#..#...........#', // 2
          '#..#...........#', // 3
          '#..#.........==#', // 4  high perch cols 13..14 for r_s3_2
          '...#...........#', // 5
          '...............#', // 6  counterweight gate col 3 rows 6..7
          '...............#', // 7
          '############...#', // 8  shaft opening cols 12..14 from (2,0)
        ],
        checkpoints: [{ id: 's3g_cp2', col: 10, row: 7 }],
        gates: [
          {
            id: 's3_gate_cw',
            col: 3,
            bottomRow: 7,
            timedSeconds: 0,
            color: 'turquoise',
            counterweight: true,
          },
        ],
        plates: [
          {
            id: 's3_plate_cw',
            col: 6,
            row: 7,
            gateId: 's3_gate_cw',
            color: 'turquoise',
            counterweight: true,
          },
        ],
        pushBlocks: [{ id: 's3_blk1', col: 8, row: 7 }],
        pickups: [{ id: 's3g_rel2', kind: 'relic', relicId: 'r_s3_2', col: 14, row: 3 }],
        torches: [
          { col: 1, row: 5 },
          { col: 6, row: 5 },
          { col: 10, row: 5 },
        ],
      },
      {
        rx: 1,
        ry: -1,
        orderIndex: 5,
        name: 'The Pavilion of Mist',
        grid: [
          '################', // 0
          '#.#............#', // 1  lintel above cracked secret wall col 2
          '#.C............#', // 2
          '#.C............#', // 3
          '###==.....====.#', // 4  alcove cols 1..2; east perch cols 10..13 for max_hp
          '................', // 5
          '...==......==...', // 6  step ledges
          '................', // 7
          '#######^^#######', // 8  spikes cols 7..8
        ],
        enemies: [
          {
            id: 's3_assn2',
            tier: 'assassin',
            col: 10,
            row: 7,
            patrolMinCol: 9,
            patrolMaxCol: 13,
            facing: 1,
          },
          {
            id: 's3_arch2',
            tier: 'archer',
            col: 4,
            row: 7,
            patrolMinCol: 3,
            patrolMaxCol: 6,
            facing: 1,
          },
        ],
        pickups: [
          { id: 's3g_rel3', kind: 'relic', relicId: 'r_s3_3', col: 1, row: 3 },
          { id: 's3g_max1', kind: 'max_hp', col: 12, row: 3 },
        ],
        torches: [
          { col: 4, row: 2 },
          { col: 12, row: 2 },
          { col: 8, row: 5 },
        ],
      },
      {
        rx: 0,
        ry: -1,
        orderIndex: 6,
        name: 'The Garden Gate',
        grid: [
          '################', // 0
          '#...#..........#', // 1  wall above timed gate col 4
          '#...#..........#', // 2
          '#...#..........#', // 3
          '#...#..........#', // 4
          '#...#...........', // 5
          '#...............', // 6  timed gate col 4 rows 6..7
          '#...............', // 7
          '#########^######', // 8  spike col 9 between pendulums
        ],
        gates: [
          { id: 's3_gate_exit', col: 4, bottomRow: 7, timedSeconds: 8.0, color: 'amber' },
        ],
        plates: [
          { id: 's3_plate_exit', col: 13, row: 7, gateId: 's3_gate_exit', color: 'amber' },
        ],
        pendulums: [
          { id: 's3_p4', col: 7, row: 1, lengthTiles: 6.1, maxAngle: 0.66, speed: 2.15, phaseOffset: 0.2 },
          { id: 's3_p5', col: 11, row: 1, lengthTiles: 6.1, maxAngle: 0.66, speed: 2.15, phaseOffset: 2.6 },
        ],
        pickups: [{ id: 's3g_sand2', kind: 'sand', col: 14, row: 7 }],
        exit: { col: 1, row: 7 },
        torches: [
          { col: 2, row: 5 },
          { col: 8, row: 5 },
          { col: 13, row: 5 },
        ],
      },
    ],
  },

  // =========================================================================
  // STAGE 4 — THE OBSIDIAN FOUNDRY (NEW — MID-GAME BOSS: THE BRASS WARDEN)
  // (0,0) -> (1,0) -> (2,0) -> (2,1) -> (1,1) -> (0,1)
  // =========================================================================
  {
    index: 3,
    number: 4,
    name: 'The Obsidian Foundry',
    subtitle: 'Solve counterweight lifts, shatter shield walls, and topple the Brass Warden.',
    backdrop: 'foundry',
    mood: 'foundry',
    startsArmed: true,
    wallFriction: { staticMu: 1.18, kineticMu: 1.0 }, // high-grip rough basalt
    parTimes: { goldMs: 125000, silverMs: 190000, bronzeMs: 270000 },
    spawn: { rx: 0, ry: 0, col: 2, row: 7 },
    palette: {
      veil: 'rgba(22, 10, 8, 0.48)',
      stoneBase: '#332A29',
      stoneLight: '#564540',
      stoneDark: '#171211',
      stoneRim: '#B87E52',
      trim: '#D96B27',
      arch: '#241B1A',
      banner: '#6B2414',
      ambientWarmth: 'rgba(248, 118, 42, 0.20)',
    },
    rooms: [
      {
        rx: 0,
        ry: 0,
        orderIndex: 1,
        name: 'The Crucible Bridge',
        grid: [
          '################', // 0
          '#..............#', // 1
          '#..............#', // 2
          '#..............#', // 3
          '#......===.....#', // 4  high perch cols 7..9 for r_s4_1
          '#...............', // 5
          '#...==..........', // 6  step ledge cols 4..5
          '#...............', // 7
          '################', // 8
        ],
        checkpoints: [{ id: 's4_cp0', col: 2, row: 7 }],
        chompers: [{ col: 6, row: 7, phaseOffset: 0.3 }],
        enemies: [
          {
            id: 's4_shld1',
            tier: 'shieldbearer',
            col: 11,
            row: 7,
            patrolMinCol: 8,
            patrolMaxCol: 13,
            facing: -1,
          },
        ],
        pickups: [
          { id: 's4_rel1', kind: 'relic', relicId: 'r_s4_1', col: 8, row: 3 },
          { id: 's4_sand1', kind: 'sand', col: 14, row: 7 },
        ],
        torches: [
          { col: 3, row: 5 },
          { col: 8, row: 2 },
          { col: 13, row: 5 },
        ],
      },
      {
        rx: 1,
        ry: 0,
        orderIndex: 2,
        name: 'The Anvil Vault',
        grid: [
          '################', // 0
          '#............#.#', // 1  wall above counterweight gate col 13
          '#............#.#', // 2
          '#............#.#', // 3
          '#.....#####..#.#', // 4  upper shelf cols 6..10 holds push block
          '.............#..', // 5
          '................', // 6  counterweight gate col 13 rows 6..7
          '................', // 7
          '################', // 8  solid floor so block can never soft-lock
        ],
        platforms: [
          {
            id: 's4_lift1',
            startCol: 3,
            startRow: 7.4,
            endCol: 3,
            endRow: 4,
            widthTiles: 2,
            cycleSeconds: 4.8,
          },
        ],
        pushBlocks: [{ id: 's4_blk1', col: 8, row: 3 }],
        gates: [
          {
            id: 's4_gate_cw',
            col: 13,
            bottomRow: 7,
            timedSeconds: 0,
            color: 'turquoise',
            counterweight: true,
          },
        ],
        plates: [
          {
            id: 's4_plate_cw',
            col: 11,
            row: 7,
            gateId: 's4_gate_cw',
            color: 'turquoise',
            counterweight: true,
          },
        ],
        pickups: [{ id: 's4_rel2', kind: 'relic', relicId: 'r_s4_2', col: 3, row: 2 }],
        torches: [
          { col: 2, row: 5 },
          { col: 8, row: 2 },
          { col: 11, row: 5 },
        ],
      },
      {
        rx: 2,
        ry: 0,
        orderIndex: 3,
        name: 'The Chain Shaft',
        grid: [
          '################', // 0
          '#............#.#', // 1  lintel above cracked wall col 13
          '#............C.#', // 2  cracked secret wall col 13
          '#............C.#', // 3
          '#.........==####', // 4  alcove cols 13..14, step == cols 10..11
          '...............#', // 5  walk under row 4 into drop shaft cols 12..13
          '........==.....#', // 6  step ledge cols 8..9
          '...............#', // 7
          '############..##', // 8  drop shaft cols 12..13 -> (2,1)
        ],
        enemies: [
          {
            id: 's4_shld2',
            tier: 'shieldbearer',
            col: 6,
            row: 7,
            patrolMinCol: 4,
            patrolMaxCol: 8,
            facing: -1,
          },
          {
            id: 's4_arch1',
            tier: 'archer',
            col: 10,
            row: 7,
            patrolMinCol: 9,
            patrolMaxCol: 11,
            facing: -1,
          },
        ],
        pickups: [{ id: 's4_rel3', kind: 'relic', relicId: 'r_s4_3', col: 14, row: 3 }],
        torches: [
          { col: 3, row: 5 },
          { col: 8, row: 5 },
          { col: 12, row: 2 },
        ],
      },
      {
        rx: 2,
        ry: 1,
        orderIndex: 4,
        name: 'The Smelter Hall',
        grid: [
          '############..##', // 0  entry shaft cols 12..13 from (2,0)
          '#..............#', // 1
          '#..............#', // 2
          '#..........====#', // 3  safe catch ledge cols 11..14
          '#==............#', // 4  west perch cols 1..2 for max_hp
          '...............#', // 5
          '...==..........#', // 6  step ledge cols 3..4
          '...............#', // 7
          '################', // 8
        ],
        checkpoints: [{ id: 's4_cp1', col: 10, row: 7 }],
        chompers: [{ col: 6, row: 7, phaseOffset: 0.25 }],
        pendulums: [
          { id: 's4_p1', col: 4, row: 1, lengthTiles: 6.1, maxAngle: 0.65, speed: 2.2, phaseOffset: 0 },
          { id: 's4_p2', col: 8, row: 1, lengthTiles: 6.1, maxAngle: 0.65, speed: 2.2, phaseOffset: Math.PI },
        ],
        pickups: [
          { id: 's4_max1', kind: 'max_hp', col: 1, row: 3 },
          { id: 's4_heal1', kind: 'heal', col: 14, row: 7 },
        ],
        torches: [
          { col: 2, row: 5 },
          { col: 10, row: 5 },
          { col: 12, row: 1 },
        ],
      },
      {
        rx: 1,
        ry: 1,
        orderIndex: 5,
        name: 'The Magma Crossing',
        grid: [
          '################', // 0
          '#..............#', // 1
          '#..............#', // 2
          '#..............#', // 3
          '#..............#', // 4
          '................', // 5
          '................', // 6
          '................', // 7
          '####.......#####', // 8  7-tile chasm cols 4..10 bridged by moving platform
        ],
        platforms: [
          {
            id: 's4_plat2',
            startCol: 4,
            startRow: 8,
            endCol: 8,
            endRow: 8,
            widthTiles: 3,
            cycleSeconds: 4.5,
          },
        ],
        pendulums: [
          { id: 's4_p3', col: 7, row: 1, lengthTiles: 5.9, maxAngle: 0.62, speed: 2.05, phaseOffset: 1.1 },
        ],
        checkpoints: [{ id: 's4_cp2', col: 1, row: 7 }],
        pickups: [
          { id: 's4_heal2', kind: 'heal', col: 3, row: 7 },
          { id: 's4_sand2', kind: 'sand', col: 13, row: 7 },
        ],
        torches: [
          { col: 2, row: 5 },
          { col: 13, row: 5 },
        ],
      },
      {
        rx: 0,
        ry: 1,
        orderIndex: 6,
        name: 'The Forge of the Warden',
        isThroneRoom: true,
        grid: [
          '################', // 0
          '#.#...........##', // 1  walls above exit seal (col 2) & entry seal (col 14)
          '#.#...........##', // 2
          '#.#...........##', // 3
          '#.#...........##', // 4
          '#.#...........#.', // 5
          '#...............', // 6
          '#...............', // 7
          '################', // 8
        ],
        gates: [
          {
            id: 's4_boss_right',
            col: 14,
            bottomRow: 7,
            timedSeconds: 0,
            color: 'crimson',
            startsOpen: true,
            bossSeal: true,
          },
          {
            id: 's4_boss_left',
            col: 2,
            bottomRow: 7,
            timedSeconds: 0,
            color: 'amber',
            startsOpen: false,
            bossSeal: true,
          },
        ],
        enemies: [
          {
            id: 's4_warden',
            tier: 'warden',
            col: 6,
            row: 7,
            patrolMinCol: 4,
            patrolMaxCol: 12,
            facing: 1,
          },
        ],
        exit: { col: 1, row: 7 },
        torches: [
          { col: 4, row: 5 },
          { col: 8, row: 4 },
          { col: 12, row: 5 },
        ],
      },
    ],
  },

  ...EXPANSION_STAGES,
  ...EXTRA_STAGES,

  // =========================================================================
  // STAGE 12 — THE HIGH SANCTUM (6 rooms: (0,0) -> (5,0))
  // =========================================================================
  {
    index: 11,
    number: 12,
    name: 'The High Sanctum',
    subtitle: 'Breach the royal gauntlet, defeat the Grand Vizier, and free the princess.',
    backdrop: 'sanctum',
    mood: 'sanctum',
    startsArmed: true,
    wallFriction: { staticMu: 1.12, kineticMu: 0.94 },
    parTimes: { goldMs: 115000, silverMs: 175000, bronzeMs: 255000 },
    spawn: { rx: 0, ry: 0, col: 2, row: 7 },
    palette: {
      veil: 'rgba(16, 11, 18, 0.48)',
      stoneBase: '#4B3A3E',
      stoneLight: '#785E5B',
      stoneDark: '#231A1D',
      stoneRim: '#D1A96E',
      trim: '#D98A2B',
      arch: '#312328',
      banner: '#7A1F28',
      ambientWarmth: 'rgba(248, 178, 86, 0.17)',
    },
    rooms: [
      {
        rx: 0,
        ry: 0,
        orderIndex: 1,
        name: 'The Velvet Approach',
        grid: [
          '################', // 0
          '#..............#', // 1
          '#..............#', // 2
          '#..............#', // 3
          '#.....===......#', // 4  high perch cols 6..8 for r_s5_1
          '#...............', // 5
          '#......==.......', // 6  optional thin step ledge holding healing potion
          '#...............', // 7
          '#######^^###LL##', // 8  chomper 5, spikes 7..8, chomper 10, loose tiles 12..13
        ],
        checkpoints: [{ id: 's5_cp0', col: 2, row: 7 }],
        chompers: [
          { col: 5, row: 7, phaseOffset: 0.0 },
          { col: 10, row: 7, phaseOffset: 0.9 },
        ],
        pickups: [
          { id: 's5_heal1', kind: 'heal', col: 7, row: 5 },
          { id: 's5_rel1', kind: 'relic', relicId: 'r_s5_1', col: 7, row: 3 },
          { id: 's5_sand1', kind: 'sand', col: 14, row: 7 },
        ],
        torches: [
          { col: 3, row: 5 },
          { col: 8, row: 3 },
          { col: 14, row: 5 },
        ],
      },
      {
        rx: 1,
        ry: 0,
        orderIndex: 2,
        name: 'The Royal Gauntlet',
        grid: [
          '################', // 0
          '#............#.#', // 1  wall above timed gate a at col 13
          '#............#.#', // 2
          '#............#.#', // 3
          '#...######...#.#', // 4  optional upper balcony cols 4..9 holding max-HP flask
          '.............#..', // 5
          '..==............', // 6  thin step ledge cols 2..3
          '................', // 7
          '####..####..####', // 8  plate 1 -> gap 4..5 -> chomper 7 -> gap 10..11 -> gate 13
        ],
        gates: [
          { id: 's5_gate_a', col: 13, bottomRow: 7, timedSeconds: 8.0, color: 'amber' },
        ],
        plates: [
          { id: 's5_plate_a', col: 1, row: 7, gateId: 's5_gate_a', color: 'amber' },
        ],
        chompers: [{ col: 7, row: 7, phaseOffset: 0.5 }],
        pickups: [
          { id: 's5_sand2', kind: 'sand', col: 5, row: 3 },
          { id: 's5_max1', kind: 'max_hp', col: 7, row: 3 },
        ],
        torches: [
          { col: 5, row: 2 },
          { col: 9, row: 2 },
          { col: 3, row: 5 },
          { col: 12, row: 6 },
        ],
      },
      {
        rx: 2,
        ry: 0,
        orderIndex: 3,
        name: "The Captain's Bridge",
        grid: [
          '################', // 0
          '#..............#', // 1
          '#..............#', // 2
          '#..............#', // 3
          '#..............#', // 4
          '................', // 5
          '................', // 6
          '................', // 7
          '################', // 8
        ],
        checkpoints: [{ id: 's5_cp1', col: 1, row: 7 }],
        enemies: [
          {
            id: 's5_captain',
            tier: 'captain',
            col: 10,
            row: 7,
            patrolMinCol: 6,
            patrolMaxCol: 12,
            facing: -1,
          },
        ],
        pickups: [{ id: 's5_heal2', kind: 'heal', col: 13, row: 7 }],
        torches: [
          { col: 3, row: 5 },
          { col: 8, row: 5 },
          { col: 13, row: 5 },
        ],
      },
      {
        rx: 3,
        ry: 0,
        orderIndex: 4,
        name: 'The Shattered Antechamber',
        grid: [
          '################', // 0
          '#.#...........##', // 1  cracked wall lintel col 2; gate wall col 14
          '#.C...........##', // 2  cracked secret wall col 2
          '#.C...........##', // 3
          '###==#LL#^###.##', // 4  alcove cols 1..2, == 3..4, loose 6..7, spike 9, plate col 12
          '..............#.', // 5
          '...==...........', // 6  thin step ledge cols 3..4
          '................', // 7
          '#####^^####^####', // 8  floor spikes (5..6, 11); solid under 7..8; heal 9; cp 13
        ],
        gates: [
          { id: 's5_gate_b', col: 14, bottomRow: 7, timedSeconds: 0, color: 'turquoise' },
        ],
        plates: [
          { id: 's5_plate_b', col: 12, row: 3, gateId: 's5_gate_b', color: 'turquoise' },
        ],
        chompers: [{ col: 11, row: 3, phaseOffset: 0.3 }],
        pickups: [
          { id: 's5_rel2', kind: 'relic', relicId: 'r_s5_2', col: 1, row: 3 },
          { id: 's5_heal3', kind: 'heal', col: 9, row: 7 },
        ],
        checkpoints: [{ id: 's5_cp2', col: 13, row: 7 }],
        torches: [
          { col: 5, row: 2 },
          { col: 12, row: 2 },
          { col: 8, row: 6 },
          { col: 13, row: 6 },
        ],
      },
      {
        rx: 4,
        ry: 0,
        orderIndex: 5,
        name: 'The Throne of ABSaras',
        isThroneRoom: true,
        grid: [
          '################', // 0
          '##............##', // 1  walls above entry seal (col 1) and exit seal (col 14)
          '##............##', // 2
          '##............##', // 3
          '##............##', // 4
          '.#............#.', // 5
          '................', // 6
          '................', // 7
          '################', // 8
        ],
        gates: [
          {
            id: 's5_boss_left',
            col: 1,
            bottomRow: 7,
            timedSeconds: 0,
            color: 'crimson',
            startsOpen: true,
            bossSeal: true,
          },
          {
            id: 's5_boss_right',
            col: 14,
            bottomRow: 7,
            timedSeconds: 0,
            color: 'amber',
            startsOpen: false,
            bossSeal: true,
          },
        ],
        enemies: [
          {
            id: 's5_vizier',
            tier: 'vizier',
            col: 11,
            row: 7,
            patrolMinCol: 3,
            patrolMaxCol: 12,
            facing: -1,
          },
        ],
        torches: [
          { col: 3, row: 5 },
          { col: 6, row: 4 },
          { col: 10, row: 4 },
          { col: 13, row: 5 },
        ],
      },
      {
        rx: 5,
        ry: 0,
        orderIndex: 6,
        name: 'The Dawn Sanctuary',
        isSanctuary: true,
        grid: [
          '################', // 0
          '#..............#', // 1
          '#..............#', // 2
          '#..............#', // 3
          '#............==#', // 4  high perch cols 13..14 for r_s5_3
          '...............#', // 5
          '...........==..#', // 6  step ledge cols 11..12
          '...............#', // 7
          '################', // 8
        ],
        princess: { col: 10, row: 7 },
        pickups: [{ id: 's5_rel3', kind: 'relic', relicId: 'r_s5_3', col: 14, row: 3 }],
        torches: [
          { col: 3, row: 5 },
          { col: 7, row: 4 },
          { col: 13, row: 5 },
        ],
      },
    ],
  },
];

// Validate grid dimensions once at module load.
for (const stage of STAGES) {
  for (const room of stage.rooms) {
    if (room.grid.length !== ROWS) {
      throw new Error(`Room ${room.name} has ${room.grid.length} rows, expected ${ROWS}`);
    }
    for (let r = 0; r < ROWS; r++) {
      if (room.grid[r].length !== COLS) {
        throw new Error(
          `Room ${room.name} row ${r} has length ${room.grid[r].length}, expected ${COLS}`,
        );
      }
    }
  }
}

export function getStage(index: number): StageDef {
  return STAGES[Math.max(0, Math.min(STAGES.length - 1, index))];
}
