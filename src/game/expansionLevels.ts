import type { StageDef } from './types';

// Grid legend (16 cols x 9 rows per room, 80px tiles):
// '#' solid block   '=' thin one-way ledge   '.' open air / doorway
// 'L' loose floor   '^' recessed spikes      'C' cracked secret wall
// Ruler: 0123456789012345

export const EXPANSION_STAGES: StageDef[] = [
  // =========================================================================
  // STAGE 5 — THE SUNKEN OBSERVATORY
  // Layout: (0,0) -> (1,0) -> (2,0) -> (2,-1) -> (1,-1) -> (0,-1)
  // =========================================================================
  {
    index: 4,
    number: 5,
    name: 'The Sunken Observatory',
    subtitle: 'Cross the lapis star-vault, read the solar mirror pulses, and ascend the prism chimney.',
    backdrop: 'observatory',
    mood: 'observatory',
    startsArmed: true,
    wallFriction: { staticMu: 1.06, kineticMu: 0.88 },
    parTimes: { goldMs: 120000, silverMs: 185000, bronzeMs: 265000 },
    spawn: { rx: 0, ry: 0, col: 2, row: 7 },
    palette: {
      veil: 'rgba(10, 14, 28, 0.50)',
      stoneBase: '#2F3652',
      stoneLight: '#4D587F',
      stoneDark: '#171B2C',
      stoneRim: '#C9A86A',
      trim: '#D9A84E',
      arch: '#1F253B',
      banner: '#1F4B7A',
      ambientWarmth: 'rgba(130, 178, 255, 0.14)',
    },
    rooms: [
      {
        rx: 0,
        ry: 0,
        orderIndex: 1,
        name: 'The Astrolabe Entry',
        grid: [
          '################', // 0
          '#..............#', // 1
          '#..............#', // 2
          '#..............#', // 3
          '#..............#', // 4
          '#...............', // 5
          '#.....==........', // 6
          '#...............', // 7
          '################', // 8
        ],
        checkpoints: [{ id: 's5o_cp0', col: 2, row: 7 }],
        dialogueTriggers: [
          { id: 'dlg_astronomer', col: 4, row: 7, speaker: 'Master Shirazi' },
        ],
        mirrorBeams: [
          {
            id: 's5o_beam_1',
            axis: 'vertical',
            col: 8,
            row: 1,
            lengthTiles: 7,
            periodSec: 3.8,
            activeSec: 1.25,
            telegraphSec: 0.85,
            phaseOffset: 0,
          },
          {
            id: 's5o_beam_2',
            axis: 'vertical',
            col: 12,
            row: 1,
            lengthTiles: 7,
            periodSec: 3.8,
            activeSec: 1.25,
            telegraphSec: 0.85,
            phaseOffset: 1.9,
          },
        ],
        torches: [
          { col: 2, row: 5 },
          { col: 6, row: 4 },
          { col: 10, row: 5 },
          { col: 14, row: 5 },
        ],
      },
      {
        rx: 1,
        ry: 0,
        orderIndex: 2,
        name: 'The Suspended Orrery',
        grid: [
          '################', // 0
          '#..............#', // 1
          '#..............#', // 2
          '#..............#', // 3
          '#..........==..#', // 4
          '................', // 5
          '............==..', // 6
          '................', // 7
          '###......#######', // 8  moving platform spans cols 3..8
        ],
        platforms: [
          {
            id: 's5o_plat_1',
            startCol: 3,
            startRow: 8,
            endCol: 7,
            endRow: 8,
            widthTiles: 2,
            cycleSeconds: 4.8,
          },
        ],
        mirrorBeams: [
          {
            id: 's5o_beam_3',
            axis: 'vertical',
            col: 6,
            row: 1,
            lengthTiles: 6,
            periodSec: 4.2,
            activeSec: 1.2,
            telegraphSec: 0.9,
            phaseOffset: 0.8,
          },
        ],
        enemies: [
          {
            id: 's5o_alch_1',
            tier: 'alchemist',
            col: 12,
            row: 7,
            patrolMinCol: 10,
            patrolMaxCol: 14,
            facing: -1,
          },
        ],
        pickups: [{ id: 's5o_sand_1', kind: 'sand', col: 11, row: 3 }],
        torches: [
          { col: 2, row: 5 },
          { col: 9, row: 5 },
          { col: 14, row: 5 },
        ],
      },
      {
        rx: 2,
        ry: 0,
        orderIndex: 3,
        name: 'The Prism Chimney',
        grid: [
          '############...#', // 0  3-tile wall-jump shaft cols 12..14 -> (2,-1)
          '#..........#...#', // 1
          '#..........#...#', // 2
          '#..........#...#', // 3
          '#==........#...#', // 4  high perch cols 1..2 for r_s5_obs_1
          '...........#...#', // 5
          '...==..........#', // 6  step ledge cols 3..4; open shaft entry col 11
          '...............#', // 7
          '################', // 8
        ],
        checkpoints: [{ id: 's5o_cp1', col: 1, row: 7 }],
        mirrorBeams: [
          {
            id: 's5o_beam_4',
            axis: 'horizontal',
            col: 12,
            row: 4,
            lengthTiles: 3,
            periodSec: 4.0,
            activeSec: 1.15,
            telegraphSec: 0.9,
            phaseOffset: 0.5,
          },
        ],
        enemies: [
          {
            id: 's5o_inq_1',
            tier: 'inquisitor',
            col: 7,
            row: 7,
            patrolMinCol: 4,
            patrolMaxCol: 10,
            facing: -1,
          },
        ],
        pickups: [
          { id: 's5o_rel_1', kind: 'relic', relicId: 'r_s5_obs_1', col: 1, row: 3 },
          { id: 's5o_heal_1', kind: 'heal', col: 10, row: 7 },
        ],
        torches: [
          { col: 3, row: 5 },
          { col: 8, row: 4 },
          { col: 12, row: 2 },
          { col: 14, row: 6 },
        ],
      },
      {
        rx: 2,
        ry: -1,
        orderIndex: 4,
        name: 'The Eclipse Gallery',
        grid: [
          '################', // 0
          '#.#............#', // 1  lintel above cracked alcove col 2
          '#.C............#', // 2  cracked secret wall col 2
          '#.C............#', // 3
          '###==..........#', // 4  alcove cols 1..2, step == cols 3..4
          '...............#', // 5
          '...==..........#', // 6  step ledge cols 3..4
          '...............#', // 7
          '############...#', // 8  shaft opening cols 12..14 from (2,0)
        ],
        checkpoints: [{ id: 's5o_cp2', col: 10, row: 7 }],
        enemies: [
          {
            id: 's5o_jug_1',
            tier: 'juggernaut',
            col: 5,
            row: 7,
            patrolMinCol: 2,
            patrolMaxCol: 9,
            facing: 1,
          },
        ],
        pickups: [
          { id: 's5o_rel_2', kind: 'relic', relicId: 'r_s5_obs_2', col: 1, row: 3 },
        ],
        torches: [
          { col: 4, row: 5 },
          { col: 8, row: 4 },
          { col: 11, row: 5 },
        ],
      },
      {
        rx: 1,
        ry: -1,
        orderIndex: 5,
        name: 'The Mirror Crucible',
        grid: [
          '################', // 0
          '#.#............#', // 1  wall above gate col 2
          '#.#............#', // 2
          '#.#............#', // 3
          '#.#..######....#', // 4  upper astrolabe balcony cols 5..10
          '..#.............', // 5
          '...........==...', // 6  step ledge cols 11..12
          '................', // 7
          '################', // 8
        ],
        gates: [
          {
            id: 's5o_gate_m',
            col: 2,
            bottomRow: 7,
            timedSeconds: 0,
            color: 'turquoise',
          },
        ],
        plates: [
          {
            id: 's5o_plate_m',
            col: 7,
            row: 3,
            gateId: 's5o_gate_m',
            color: 'turquoise',
          },
        ],
        mirrorBeams: [
          {
            id: 's5o_beam_lock',
            axis: 'vertical',
            col: 4,
            row: 1,
            lengthTiles: 7,
            periodSec: 0,
            linkedGateId: 's5o_gate_m',
          },
        ],
        enemies: [
          {
            id: 's5o_alch_2',
            tier: 'alchemist',
            col: 8,
            row: 7,
            patrolMinCol: 5,
            patrolMaxCol: 12,
            facing: 1,
          },
        ],
        pickups: [
          { id: 's5o_sand_2', kind: 'sand', col: 9, row: 3 },
          { id: 's5o_heal_2', kind: 'heal', col: 14, row: 7 },
        ],
        torches: [
          { col: 6, row: 2 },
          { col: 10, row: 2 },
          { col: 13, row: 5 },
        ],
      },
      {
        rx: 0,
        ry: -1,
        orderIndex: 6,
        name: 'The Starlight Gate',
        grid: [
          '################', // 0
          '#..............#', // 1
          '#..............#', // 2
          '#..............#', // 3
          '#............==#', // 4  optional perch cols 13..14 for max_hp
          '#...............', // 5
          '#..........==...', // 6  step ledge cols 11..12
          '#...............', // 7
          '################', // 8
        ],
        mirrorBeams: [
          {
            id: 's5o_beam_exit',
            axis: 'vertical',
            col: 4,
            row: 1,
            lengthTiles: 7,
            periodSec: 4.0,
            activeSec: 1.2,
            telegraphSec: 0.85,
            phaseOffset: 1.1,
          },
        ],
        enemies: [
          {
            id: 's5o_inq_2',
            tier: 'inquisitor',
            col: 8,
            row: 7,
            patrolMinCol: 5,
            patrolMaxCol: 11,
            facing: 1,
          },
        ],
        pickups: [{ id: 's5o_max_1', kind: 'max_hp', col: 14, row: 3 }],
        exit: { col: 2, row: 7 },
        torches: [
          { col: 2, row: 5 },
          { col: 7, row: 4 },
          { col: 13, row: 5 },
        ],
      },
    ],
  },

  // =========================================================================
  // STAGE 6 — THE GALE-SWEPT AQUEDUCT
  // Layout: (0,0) -> (1,0) -> (2,0) -> (3,0) -> (4,0) -> (5,0)
  // =========================================================================
  {
    index: 5,
    number: 6,
    name: 'The Gale-Swept Aqueduct',
    subtitle: 'Brave howling canyon gusts, swinging viaduct pendulums, and the Tribunal watch.',
    backdrop: 'aqueduct',
    mood: 'aqueduct',
    startsArmed: true,
    wallFriction: { staticMu: 1.1, kineticMu: 0.92 },
    parTimes: { goldMs: 120000, silverMs: 185000, bronzeMs: 265000 },
    spawn: { rx: 0, ry: 0, col: 2, row: 7 },
    palette: {
      veil: 'rgba(26, 17, 10, 0.44)',
      stoneBase: '#63452E',
      stoneLight: '#8E6747',
      stoneDark: '#2E1E14',
      stoneRim: '#DFB178',
      trim: '#2F8B8A',
      arch: '#422C1D',
      banner: '#A64628',
      ambientWarmth: 'rgba(246, 176, 88, 0.16)',
    },
    rooms: [
      {
        rx: 0,
        ry: 0,
        orderIndex: 1,
        name: 'The Wind-Tower Arch',
        grid: [
          '################', // 0
          '#..............#', // 1
          '#..............#', // 2
          '#..............#', // 3
          '#..............#', // 4
          '#...............', // 5
          '#...............', // 6
          '#...............', // 7
          '##########..####', // 8  safe 2-tile chasm cols 10..11
        ],
        checkpoints: [{ id: 's6a_cp0', col: 2, row: 7 }],
        dialogueTriggers: [
          { id: 'dlg_courier', col: 4, row: 7, speaker: 'Courier Farzin' },
        ],
        windZone: {
          dir: 1,
          periodSec: 6.5,
          gustSec: 2.2,
          telegraphSec: 1.2,
          strength: 200,
        },
        torches: [
          { col: 2, row: 5 },
          { col: 7, row: 5 },
          { col: 13, row: 5 },
        ],
      },
      {
        rx: 1,
        ry: 0,
        orderIndex: 2,
        name: 'The Tailwind Span',
        grid: [
          '################', // 0
          '#..............#', // 1
          '#..............#', // 2
          '#..............#', // 3
          '#......==......#', // 4  upper perch cols 7..8 for r_s6_aq_1
          '................', // 5
          '.......==.......', // 6  step ledge cols 7..8
          '................', // 7
          '####LL###LL#####', // 8  loose bridges (4..5, 9..10) under pendulums
        ],
        windZone: {
          dir: 1,
          periodSec: 6.2,
          gustSec: 2.3,
          telegraphSec: 1.2,
          strength: 215,
          phaseOffset: 1.0,
        },
        pendulums: [
          {
            id: 's6a_pen_1',
            col: 5,
            row: 1,
            lengthTiles: 4.5,
            maxAngle: 0.72,
            speed: 1.85,
            phaseOffset: 0,
          },
          {
            id: 's6a_pen_2',
            col: 10,
            row: 1,
            lengthTiles: 4.5,
            maxAngle: 0.72,
            speed: 1.85,
            phaseOffset: Math.PI,
          },
        ],
        pickups: [
          { id: 's6a_rel_1', kind: 'relic', relicId: 'r_s6_aq_1', col: 7, row: 3 },
        ],
        torches: [
          { col: 2, row: 5 },
          { col: 8, row: 3 },
          { col: 14, row: 5 },
        ],
      },
      {
        rx: 2,
        ry: 0,
        orderIndex: 3,
        name: 'The Headwind Viaduct',
        grid: [
          '################', // 0
          '#..............#', // 1
          '#..............#', // 2
          '#..............#', // 3
          '#..............#', // 4
          '................', // 5
          '................', // 6
          '................', // 7
          '################', // 8  solid bridge for dramatic headwind duel
        ],
        checkpoints: [{ id: 's6a_cp1', col: 1, row: 7 }],
        windZone: {
          dir: -1,
          periodSec: 6.4,
          gustSec: 2.0,
          telegraphSec: 1.2,
          strength: 195,
          phaseOffset: 2.0,
        },
        enemies: [
          {
            id: 's6a_inq_1',
            tier: 'inquisitor',
            col: 10,
            row: 7,
            patrolMinCol: 5,
            patrolMaxCol: 13,
            facing: -1,
          },
        ],
        pickups: [{ id: 's6a_sand_1', kind: 'sand', col: 14, row: 7 }],
        torches: [
          { col: 3, row: 5 },
          { col: 8, row: 4 },
          { col: 13, row: 5 },
        ],
      },
      {
        rx: 3,
        ry: 0,
        orderIndex: 4,
        name: 'The Sluice Counterweight',
        grid: [
          '################', // 0
          '#............#.#', // 1  wall above counterweight gate col 13
          '#............#.#', // 2
          '#............#.#', // 3
          '#....#######.#.#', // 4  upper walkway cols 5..11
          '.............#..', // 5
          '...==...........', // 6  step ledge cols 3..4
          '................', // 7
          '################', // 8
        ],
        windZone: {
          dir: 1,
          periodSec: 7.0,
          gustSec: 2.0,
          telegraphSec: 1.2,
          strength: 165,
        },
        gates: [
          {
            id: 's6a_gate_cw',
            col: 13,
            bottomRow: 7,
            timedSeconds: 0,
            color: 'amber',
            counterweight: true,
          },
        ],
        plates: [
          {
            id: 's6a_plate_cw',
            col: 10,
            row: 7,
            gateId: 's6a_gate_cw',
            color: 'amber',
            counterweight: true,
          },
        ],
        pushBlocks: [{ id: 's6a_blk_1', col: 6, row: 7 }],
        enemies: [
          {
            id: 's6a_alch_1',
            tier: 'alchemist',
            col: 8,
            row: 3,
            patrolMinCol: 6,
            patrolMaxCol: 10,
            facing: -1,
          },
        ],
        pickups: [{ id: 's6a_heal_1', kind: 'heal', col: 2, row: 7 }],
        torches: [
          { col: 3, row: 5 },
          { col: 8, row: 2 },
          { col: 12, row: 5 },
        ],
      },
      {
        rx: 4,
        ry: 0,
        orderIndex: 5,
        name: 'The Bastion of Gusts',
        grid: [
          '################', // 0
          '#............#.#', // 1  lintel above cracked secret wall col 13
          '#............C.#', // 2
          '#............C.#', // 3
          '#..........==###', // 4  step == cols 11..12, alcove cols 13..14
          '................', // 5
          '.........==.....', // 6  step ledge cols 9..10
          '................', // 7
          '################', // 8
        ],
        windZone: {
          dir: 1,
          periodSec: 6.0,
          gustSec: 2.2,
          telegraphSec: 1.2,
          strength: 210,
          phaseOffset: 0.7,
        },
        pendulums: [
          {
            id: 's6a_pen_3',
            col: 4,
            row: 1,
            lengthTiles: 4.4,
            maxAngle: 0.66,
            speed: 1.9,
            phaseOffset: 0.6,
          },
        ],
        enemies: [
          {
            id: 's6a_jug_1',
            tier: 'juggernaut',
            col: 9,
            row: 7,
            patrolMinCol: 6,
            patrolMaxCol: 13,
            facing: -1,
          },
        ],
        pickups: [
          { id: 's6a_sand_2', kind: 'sand', col: 2, row: 7 },
          { id: 's6a_rel_2', kind: 'relic', relicId: 'r_s6_aq_2', col: 14, row: 3 },
        ],
        torches: [
          { col: 2, row: 5 },
          { col: 8, row: 4 },
          { col: 12, row: 6 },
        ],
      },
      {
        rx: 5,
        ry: 0,
        orderIndex: 6,
        name: 'The Aqueduct Gate',
        grid: [
          '################', // 0
          '#..............#', // 1
          '#..............#', // 2
          '#..............#', // 3
          '#.........####.#', // 4  archer perch cols 10..13
          '...............#', // 5
          '.......==......#', // 6  step ledge cols 7..8
          '...............#', // 7
          '################', // 8
        ],
        checkpoints: [{ id: 's6a_cp2', col: 1, row: 7 }],
        enemies: [
          {
            id: 's6a_alch_2',
            tier: 'alchemist',
            col: 8,
            row: 7,
            patrolMinCol: 5,
            patrolMaxCol: 11,
            facing: -1,
          },
          {
            id: 's6a_arch_1',
            tier: 'archer',
            col: 12,
            row: 3,
            patrolMinCol: 10,
            patrolMaxCol: 13,
            facing: -1,
          },
        ],
        pickups: [{ id: 's6a_heal_2', kind: 'heal', col: 3, row: 7 }],
        exit: { col: 13, row: 7 },
        torches: [
          { col: 2, row: 5 },
          { col: 7, row: 4 },
          { col: 13, row: 5 },
        ],
      },
    ],
  },

  // =========================================================================
  // STAGE 7 — THE OBSIDIAN VAULT
  // Layout: (0,0) -> (1,0) -> (2,0) -> (3,0) -> (4,0) -> (5,0)
  // =========================================================================
  {
    index: 6,
    number: 7,
    name: 'The Obsidian Vault',
    subtitle: 'Navigate ember-vent grates, outwit the Immortals, and face The Obsidian Arbiter.',
    backdrop: 'obsidian',
    mood: 'obsidian',
    startsArmed: true,
    wallFriction: { staticMu: 1.14, kineticMu: 0.96 },
    parTimes: { goldMs: 135000, silverMs: 205000, bronzeMs: 295000 },
    spawn: { rx: 0, ry: 0, col: 2, row: 7 },
    palette: {
      veil: 'rgba(18, 8, 10, 0.52)',
      stoneBase: '#2F262B',
      stoneLight: '#504046',
      stoneDark: '#161114',
      stoneRim: '#C78E54',
      trim: '#C94A38',
      arch: '#21191E',
      banner: '#7D1D24',
      ambientWarmth: 'rgba(242, 108, 42, 0.18)',
    },
    rooms: [
      {
        rx: 0,
        ry: 0,
        orderIndex: 1,
        name: 'The Basalt Threshold',
        grid: [
          '################', // 0
          '#..............#', // 1
          '#..............#', // 2
          '#..............#', // 3
          '#..............#', // 4
          '#...............', // 5
          '#...............', // 6
          '#...............', // 7
          '################', // 8
        ],
        checkpoints: [{ id: 's7v_cp0', col: 2, row: 7 }],
        dialogueTriggers: [
          { id: 'dlg_confessor', col: 4, row: 7, speaker: 'Confessor Nader' },
        ],
        emberVents: [
          { id: 's7v_vent_1', col: 7, row: 7, heightTiles: 3, periodSec: 4.4, telegraphSec: 1.0, eruptSec: 1.4, phaseOffset: 0 },
          { id: 's7v_vent_2', col: 10, row: 7, heightTiles: 3, periodSec: 4.4, telegraphSec: 1.0, eruptSec: 1.4, phaseOffset: 1.45 },
          { id: 's7v_vent_3', col: 13, row: 7, heightTiles: 3, periodSec: 4.4, telegraphSec: 1.0, eruptSec: 1.4, phaseOffset: 2.9 },
        ],
        torches: [
          { col: 2, row: 5 },
          { col: 8, row: 4 },
          { col: 14, row: 5 },
        ],
      },
      {
        rx: 1,
        ry: 0,
        orderIndex: 2,
        name: 'The Ember Grate Corridor',
        grid: [
          '################', // 0
          '#.#............#', // 1  lintel above cracked secret wall col 2
          '#.C............#', // 2
          '#.C............#', // 3
          '###==..........#', // 4  alcove cols 1..2, step == cols 3..4
          '................', // 5
          '...==...........', // 6  step ledge cols 3..4
          '................', // 7
          '################', // 8
        ],
        emberVents: [
          { id: 's7v_vent_4', col: 4, row: 7, heightTiles: 2.8, periodSec: 4.2, telegraphSec: 1.0, eruptSec: 1.3, phaseOffset: 0.4 },
          { id: 's7v_vent_5', col: 12, row: 7, heightTiles: 2.8, periodSec: 4.2, telegraphSec: 1.0, eruptSec: 1.3, phaseOffset: 2.5 },
        ],
        enemies: [
          {
            id: 's7v_jug_1',
            tier: 'juggernaut',
            col: 8,
            row: 7,
            patrolMinCol: 5,
            patrolMaxCol: 11,
            facing: -1,
          },
        ],
        pickups: [
          { id: 's7v_rel_2', kind: 'relic', relicId: 'r_s7_ov_2', col: 1, row: 3 },
        ],
        torches: [
          { col: 4, row: 4 },
          { col: 8, row: 4 },
          { col: 13, row: 5 },
        ],
      },
      {
        rx: 2,
        ry: 0,
        orderIndex: 3,
        name: 'The Twin Counterweights',
        grid: [
          '################', // 0
          '#.......#.....##', // 1  walls above gate 1 (col 8) and gate 2 (col 14)
          '#.......#.....##', // 2
          '#.......#.....##', // 3
          '#..###..#.....##', // 4  relic balcony cols 3..5
          '........#.....#.', // 5
          '..==............', // 6  step ledge cols 2..3
          '................', // 7
          '################', // 8
        ],
        checkpoints: [{ id: 's7v_cp1', col: 1, row: 7 }],
        gates: [
          { id: 's7v_g1', col: 8, bottomRow: 7, timedSeconds: 0, color: 'amber', counterweight: true },
          { id: 's7v_g2', col: 14, bottomRow: 7, timedSeconds: 0, color: 'turquoise', counterweight: true },
        ],
        plates: [
          { id: 's7v_p1', col: 6, row: 7, gateId: 's7v_g1', color: 'amber', counterweight: true },
          { id: 's7v_p2', col: 12, row: 7, gateId: 's7v_g2', color: 'turquoise', counterweight: true },
        ],
        pushBlocks: [
          { id: 's7v_blk_1', col: 4, row: 7 },
          { id: 's7v_blk_2', col: 10, row: 7 },
        ],
        pickups: [
          { id: 's7v_heal_1', kind: 'heal', col: 2, row: 7 },
          { id: 's7v_rel_1', kind: 'relic', relicId: 'r_s7_ov_1', col: 4, row: 3 },
        ],
        torches: [
          { col: 2, row: 5 },
          { col: 7, row: 5 },
          { col: 11, row: 5 },
        ],
      },
      {
        rx: 3,
        ry: 0,
        orderIndex: 4,
        name: "The Sovereign's Gauntlet",
        grid: [
          '################', // 0
          '#..............#', // 1
          '#..............#', // 2
          '#..............#', // 3
          '#==......#####.#', // 4  left perch cols 1..2 (max_hp), right terrace cols 9..13 (alchemist)
          '................', // 5
          '...==..==.......', // 6  step ledges
          '................', // 7
          '################', // 8
        ],
        emberVents: [
          { id: 's7v_vent_6', col: 10, row: 7, heightTiles: 2.2, periodSec: 4.8, telegraphSec: 1.05, eruptSec: 1.3, phaseOffset: 1.2 },
        ],
        enemies: [
          {
            id: 's7v_imm_1',
            tier: 'immortal',
            col: 7,
            row: 7,
            patrolMinCol: 3,
            patrolMaxCol: 12,
            facing: -1,
          },
          {
            id: 's7v_alch_1',
            tier: 'alchemist',
            col: 12,
            row: 3,
            patrolMinCol: 10,
            patrolMaxCol: 13,
            facing: -1,
          },
        ],
        pickups: [
          { id: 's7v_max_1', kind: 'max_hp', col: 1, row: 3 },
          { id: 's7v_sand_1', kind: 'sand', col: 14, row: 7 },
        ],
        torches: [
          { col: 2, row: 5 },
          { col: 7, row: 4 },
          { col: 13, row: 2 },
        ],
      },
      {
        rx: 4,
        ry: 0,
        orderIndex: 5,
        name: "The Arbiter's Antechamber",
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
        checkpoints: [{ id: 's7v_cp2', col: 2, row: 7 }],
        emberVents: [
          { id: 's7v_vent_7', col: 7, row: 7, heightTiles: 2.8, periodSec: 4.4, telegraphSec: 1.0, eruptSec: 1.3, phaseOffset: 0.9 },
        ],
        enemies: [
          {
            id: 's7v_inq_1',
            tier: 'inquisitor',
            col: 11,
            row: 7,
            patrolMinCol: 8,
            patrolMaxCol: 13,
            facing: -1,
          },
        ],
        pickups: [
          { id: 's7v_heal_2', kind: 'heal', col: 4, row: 7 },
          { id: 's7v_sand_2', kind: 'sand', col: 14, row: 7 },
        ],
        torches: [
          { col: 3, row: 5 },
          { col: 8, row: 4 },
          { col: 13, row: 5 },
        ],
      },
      {
        rx: 5,
        ry: 0,
        orderIndex: 6,
        name: "The Arbiter's Chamber",
        isThroneRoom: true,
        grid: [
          '################', // 0
          '##...........#.#', // 1  walls above entry seal (col 1) & exit seal (col 13)
          '##...........#.#', // 2
          '##...........#.#', // 3
          '##...........#.#', // 4
          '.#...........#.#', // 5
          '...............#', // 6
          '...............#', // 7
          '################', // 8
        ],
        gates: [
          {
            id: 's7v_boss_left',
            col: 1,
            bottomRow: 7,
            timedSeconds: 0,
            color: 'crimson',
            startsOpen: true,
            bossSeal: true,
          },
          {
            id: 's7v_boss_right',
            col: 13,
            bottomRow: 7,
            timedSeconds: 0,
            color: 'amber',
            startsOpen: false,
            bossSeal: true,
          },
        ],
        enemies: [
          {
            id: 's7v_arbiter',
            tier: 'arbiter',
            col: 9,
            row: 7,
            patrolMinCol: 3,
            patrolMaxCol: 11,
            facing: -1,
          },
        ],
        exit: { col: 14, row: 7 },
        torches: [
          { col: 3, row: 5 },
          { col: 6, row: 4 },
          { col: 10, row: 4 },
          { col: 12, row: 5 },
        ],
      },
    ],
  },
];
