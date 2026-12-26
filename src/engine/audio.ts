// Procedural retro JRPG sound effects & per-map / battle BGM via Web Audio API
import { RegionId, RegionState } from '../types/game';

export type BgmTrackId =
  | 'title'
  | 'town'
  | 'meadow'
  | 'coast'
  | 'forest'
  | 'mist'
  | 'canyon'
  | 'swamp'
  | 'desert'
  | 'snow'
  | 'ruins'
  | 'volcano'
  | 'battle_normal'
  | 'battle_elite'
  | 'battle_boss';

interface BgmTrackSpec {
  bpm: number;
  filterHz: number;
  leadType: OscillatorType;
  bassType: OscillatorType;
  arpType: OscillatorType;
  leadVol: number;
  bassVol: number;
  arpVol: number;
  // MIDI note numbers (0 = rest), 16th- or 8th-note steps (32 steps = 4 bars of 8th notes)
  lead: number[];
  bass: number[];
  arp: number[];
  drums?: ('k' | 's' | 'h' | '')[];
}

function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

// Musical 32-step (4-bar, 8th-note) looping themes tailored per biome & battle tier
const BGM_TRACKS: Record<BgmTrackId, BgmTrackSpec> = {
  title: {
    bpm: 92,
    filterHz: 2600,
    leadType: 'triangle',
    bassType: 'sine',
    arpType: 'sine',
    leadVol: 0.048,
    bassVol: 0.05,
    arpVol: 0.025,
    // Noble D Dorian fantasy title motif
    lead: [
      62, 0, 69, 0, 67, 65, 64, 0, 62, 0, 65, 67, 69, 0, 0, 0,
      72, 0, 71, 69, 67, 0, 65, 64, 62, 0, 64, 0, 62, 0, 0, 0,
    ],
    bass: [
      50, 0, 0, 0, 48, 0, 0, 0, 46, 0, 0, 0, 45, 0, 0, 0,
      48, 0, 0, 0, 46, 0, 0, 0, 45, 0, 43, 0, 50, 0, 0, 0,
    ],
    arp: [
      57, 62, 65, 62, 55, 60, 64, 60, 53, 58, 62, 58, 52, 57, 61, 57,
      55, 60, 64, 60, 53, 58, 62, 58, 52, 57, 60, 57, 50, 57, 62, 57,
    ],
  },
  town: {
    bpm: 104,
    filterHz: 2900,
    leadType: 'triangle',
    bassType: 'sine',
    arpType: 'triangle',
    leadVol: 0.048,
    bassVol: 0.048,
    arpVol: 0.022,
    // Warm medieval Valdris Village plaza melody in G major
    lead: [
      67, 0, 71, 74, 72, 71, 69, 0, 71, 0, 67, 64, 67, 0, 0, 0,
      74, 0, 76, 74, 72, 71, 69, 71, 67, 0, 69, 66, 67, 0, 0, 0,
    ],
    bass: [
      43, 0, 50, 0, 48, 0, 50, 0, 47, 0, 52, 0, 43, 0, 50, 0,
      48, 0, 55, 0, 45, 0, 50, 0, 43, 0, 50, 0, 43, 0, 0, 0,
    ],
    arp: [
      55, 59, 62, 59, 55, 60, 64, 60, 55, 59, 62, 59, 55, 59, 62, 0,
      55, 60, 64, 60, 57, 60, 62, 60, 55, 59, 62, 57, 55, 59, 62, 0,
    ],
  },
  meadow: {
    bpm: 118,
    filterHz: 3200,
    leadType: 'triangle',
    bassType: 'triangle',
    arpType: 'sine',
    leadVol: 0.046,
    bassVol: 0.044,
    arpVol: 0.024,
    // Bright pastoral overworld adventure in C major
    lead: [
      64, 67, 72, 0, 71, 69, 67, 0, 65, 67, 69, 72, 67, 0, 0, 0,
      72, 74, 76, 0, 74, 72, 69, 67, 65, 64, 62, 67, 64, 0, 0, 0,
    ],
    bass: [
      48, 0, 55, 0, 45, 0, 52, 0, 41, 0, 48, 0, 43, 0, 50, 0,
      48, 0, 55, 0, 45, 0, 52, 0, 41, 0, 43, 0, 48, 0, 0, 0,
    ],
    arp: [
      60, 64, 67, 64, 57, 60, 64, 60, 53, 57, 60, 57, 55, 59, 62, 59,
      60, 64, 67, 64, 57, 60, 64, 60, 53, 57, 55, 59, 60, 64, 67, 0,
    ],
    drums: [
      'k', '', 'h', '', '', '', 'h', '', 'k', '', 'h', '', '', '', 'h', '',
      'k', '', 'h', '', '', '', 'h', '', 'k', '', 'h', '', 's', '', 'h', '',
    ],
  },
  coast: {
    bpm: 112,
    filterHz: 3100,
    leadType: 'sine',
    bassType: 'sine',
    arpType: 'triangle',
    leadVol: 0.05,
    bassVol: 0.046,
    arpVol: 0.026,
    // Sunbreak Coast & Crystal Lake breezy F major / Lydian shimmer
    lead: [
      69, 0, 72, 74, 77, 0, 74, 72, 69, 67, 65, 69, 67, 0, 0, 0,
      72, 0, 74, 77, 79, 0, 77, 74, 72, 69, 67, 64, 65, 0, 0, 0,
    ],
    bass: [
      41, 0, 48, 0, 46, 0, 53, 0, 45, 0, 52, 0, 48, 0, 55, 0,
      41, 0, 48, 0, 46, 0, 53, 0, 48, 0, 43, 0, 41, 0, 0, 0,
    ],
    arp: [
      53, 57, 60, 65, 58, 62, 65, 62, 57, 60, 64, 60, 55, 60, 64, 67,
      53, 57, 60, 65, 58, 62, 65, 69, 55, 60, 64, 60, 53, 57, 60, 0,
    ],
  },
  forest: {
    bpm: 100,
    filterHz: 2500,
    leadType: 'triangle',
    bassType: 'sine',
    arpType: 'triangle',
    leadVol: 0.045,
    bassVol: 0.048,
    arpVol: 0.024,
    // Shadowed Woods & Emerald Canopy mysterious D minor woodland flute
    lead: [
      62, 0, 65, 69, 67, 0, 65, 64, 62, 0, 60, 62, 64, 0, 0, 0,
      69, 0, 72, 70, 69, 67, 65, 64, 62, 0, 60, 57, 62, 0, 0, 0,
    ],
    bass: [
      50, 0, 0, 57, 48, 0, 0, 55, 46, 0, 0, 53, 45, 0, 52, 0,
      50, 0, 0, 57, 46, 0, 0, 53, 48, 0, 45, 0, 50, 0, 0, 0,
    ],
    arp: [
      57, 62, 65, 62, 55, 60, 64, 60, 53, 58, 62, 58, 52, 57, 61, 57,
      57, 62, 65, 69, 58, 62, 65, 62, 55, 60, 57, 61, 50, 57, 62, 0,
    ],
  },
  mist: {
    bpm: 86,
    filterHz: 2400,
    leadType: 'sine',
    bassType: 'sine',
    arpType: 'sine',
    leadVol: 0.046,
    bassVol: 0.046,
    arpVol: 0.028,
    // Silver Mist Valley & Starfall Plains ethereal chimes in A minor
    lead: [
      76, 0, 0, 72, 71, 0, 69, 0, 72, 0, 0, 71, 67, 0, 0, 0,
      79, 0, 0, 76, 74, 0, 72, 71, 69, 0, 71, 0, 69, 0, 0, 0,
    ],
    bass: [
      45, 0, 0, 0, 43, 0, 0, 0, 41, 0, 0, 0, 40, 0, 0, 0,
      45, 0, 0, 0, 43, 0, 0, 0, 41, 0, 40, 0, 45, 0, 0, 0,
    ],
    arp: [
      64, 0, 69, 72, 62, 0, 67, 71, 60, 0, 65, 69, 59, 0, 64, 67,
      64, 0, 69, 72, 62, 0, 67, 71, 60, 0, 64, 67, 57, 0, 64, 0,
    ],
  },
  canyon: {
    bpm: 120,
    filterHz: 3000,
    leadType: 'square',
    bassType: 'triangle',
    arpType: 'triangle',
    leadVol: 0.032,
    bassVol: 0.052,
    arpVol: 0.022,
    // Crimson Canyon rugged frontier march in E minor
    lead: [
      64, 0, 67, 71, 71, 0, 69, 67, 64, 62, 64, 67, 62, 0, 0, 0,
      71, 0, 74, 76, 74, 71, 69, 67, 64, 0, 67, 62, 64, 0, 0, 0,
    ],
    bass: [
      40, 40, 0, 47, 43, 43, 0, 50, 45, 45, 0, 52, 38, 0, 45, 0,
      40, 40, 0, 47, 43, 43, 0, 45, 47, 0, 38, 0, 40, 0, 0, 0,
    ],
    arp: [
      52, 55, 59, 55, 50, 55, 59, 55, 52, 57, 60, 57, 50, 54, 57, 54,
      52, 55, 59, 64, 55, 59, 62, 59, 52, 57, 54, 59, 52, 55, 59, 0,
    ],
    drums: [
      'k', '', 'h', '', 's', '', 'h', '', 'k', 'k', 'h', '', 's', '', 'h', '',
      'k', '', 'h', '', 's', '', 'h', '', 'k', '', 's', '', 'k', '', 'h', '',
    ],
  },
  swamp: {
    bpm: 94,
    filterHz: 2200,
    leadType: 'sine',
    bassType: 'triangle',
    arpType: 'sine',
    leadVol: 0.044,
    bassVol: 0.052,
    arpVol: 0.022,
    // Cursed Mire creeping eerie C# minor
    lead: [
      61, 0, 64, 0, 63, 0, 60, 0, 61, 64, 68, 0, 67, 0, 0, 0,
      68, 0, 67, 64, 63, 0, 61, 0, 60, 0, 63, 61, 61, 0, 0, 0,
    ],
    bass: [
      37, 0, 0, 44, 37, 0, 43, 0, 36, 0, 0, 44, 39, 0, 0, 0,
      37, 0, 44, 0, 42, 0, 41, 0, 40, 0, 39, 0, 37, 0, 0, 0,
    ],
    arp: [
      49, 0, 52, 56, 0, 51, 56, 0, 49, 0, 52, 55, 0, 51, 54, 0,
      49, 0, 56, 52, 0, 54, 51, 0, 48, 0, 51, 54, 49, 0, 0, 0,
    ],
  },
  desert: {
    bpm: 108,
    filterHz: 2900,
    leadType: 'triangle',
    bassType: 'triangle',
    arpType: 'sine',
    leadVol: 0.048,
    bassVol: 0.048,
    arpVol: 0.024,
    // Sunscorched Dunes D Phrygian Dominant (D Eb F# G A Bb C)
    lead: [
      62, 63, 66, 0, 67, 66, 63, 62, 69, 0, 70, 69, 66, 0, 0, 0,
      70, 69, 67, 66, 63, 66, 67, 69, 66, 63, 62, 63, 62, 0, 0, 0,
    ],
    bass: [
      50, 0, 57, 0, 51, 0, 58, 0, 50, 0, 57, 0, 50, 0, 48, 0,
      51, 0, 58, 0, 50, 0, 57, 0, 51, 0, 48, 0, 50, 0, 0, 0,
    ],
    arp: [
      57, 62, 66, 62, 58, 63, 67, 63, 57, 62, 66, 69, 57, 62, 66, 0,
      58, 63, 67, 63, 57, 62, 66, 62, 55, 58, 63, 58, 50, 57, 62, 0,
    ],
    drums: [
      'k', '', 'h', 'h', 's', '', 'h', '', 'k', '', 'h', 'h', 's', '', 'h', '',
      'k', '', 'h', 'h', 's', '', 'h', '', 'k', 's', 'h', '', 'k', '', 'h', '',
    ],
  },
  snow: {
    bpm: 96,
    filterHz: 3400,
    leadType: 'sine',
    bassType: 'sine',
    arpType: 'triangle',
    leadVol: 0.046,
    bassVol: 0.044,
    arpVol: 0.028,
    // Northern Frostlands & Stormpeak crystalline B minor bells
    lead: [
      71, 0, 74, 78, 76, 0, 74, 73, 71, 0, 69, 71, 73, 0, 0, 0,
      78, 0, 81, 79, 78, 76, 74, 73, 71, 0, 73, 69, 71, 0, 0, 0,
    ],
    bass: [
      47, 0, 0, 0, 43, 0, 0, 0, 45, 0, 0, 0, 42, 0, 0, 0,
      47, 0, 0, 0, 43, 0, 0, 0, 45, 0, 42, 0, 47, 0, 0, 0,
    ],
    arp: [
      59, 62, 66, 71, 55, 59, 62, 67, 57, 61, 64, 69, 54, 58, 61, 66,
      59, 62, 66, 71, 55, 59, 62, 67, 57, 61, 54, 61, 59, 62, 66, 0,
    ],
  },
  ruins: {
    bpm: 106,
    filterHz: 2300,
    leadType: 'triangle',
    bassType: 'sawtooth',
    arpType: 'sine',
    leadVol: 0.044,
    bassVol: 0.028,
    arpVol: 0.024,
    // Dungeons & Ancient Ruins brooding G minor subterranean tension
    lead: [
      67, 0, 70, 69, 67, 0, 66, 0, 67, 0, 74, 72, 70, 0, 69, 0,
      75, 0, 74, 72, 70, 69, 67, 66, 67, 0, 62, 0, 67, 0, 0, 0,
    ],
    bass: [
      43, 0, 43, 0, 46, 0, 42, 0, 43, 0, 43, 0, 48, 0, 45, 0,
      51, 0, 50, 0, 48, 0, 42, 0, 43, 0, 38, 0, 43, 0, 0, 0,
    ],
    arp: [
      55, 58, 62, 58, 54, 57, 62, 57, 55, 58, 62, 58, 53, 57, 60, 57,
      51, 55, 58, 55, 50, 54, 57, 54, 55, 58, 62, 54, 55, 58, 62, 0,
    ],
    drums: [
      'k', '', '', '', '', '', 'h', '', 'k', '', '', '', 's', '', '', '',
      'k', '', '', '', '', '', 'h', '', 'k', '', 's', '', '', '', 'h', '',
    ],
  },
  volcano: {
    bpm: 124,
    filterHz: 2600,
    leadType: 'sawtooth',
    bassType: 'sawtooth',
    arpType: 'triangle',
    leadVol: 0.032,
    bassVol: 0.034,
    arpVol: 0.022,
    // Volcanic Caldera, Dragonspine & Void Endgame dark F minor march
    lead: [
      65, 0, 68, 67, 65, 64, 65, 0, 72, 0, 73, 72, 68, 67, 65, 0,
      73, 0, 72, 70, 68, 67, 65, 64, 65, 0, 60, 64, 65, 0, 0, 0,
    ],
    bass: [
      41, 41, 0, 41, 44, 0, 40, 0, 41, 41, 0, 48, 49, 0, 48, 0,
      49, 49, 0, 46, 44, 0, 40, 0, 41, 0, 36, 40, 41, 0, 0, 0,
    ],
    arp: [
      53, 56, 60, 56, 52, 55, 60, 55, 53, 56, 60, 65, 56, 61, 65, 61,
      56, 61, 65, 61, 55, 58, 64, 58, 53, 56, 60, 52, 53, 56, 60, 0,
    ],
    drums: [
      'k', '', 'h', '', 's', '', 'h', 'k', 'k', '', 'h', '', 's', '', 'h', '',
      'k', '', 'h', 'k', 's', '', 'h', '', 'k', 'k', 's', '', 'k', '', 's', '',
    ],
  },
  // === 3 TIERED BATTLE THEMES ===
  battle_normal: {
    bpm: 142,
    filterHz: 3600,
    leadType: 'square',
    bassType: 'triangle',
    arpType: 'square',
    leadVol: 0.036,
    bassVol: 0.056,
    arpVol: 0.018,
    // Energetic classic tactical battle in A minor
    lead: [
      69, 72, 76, 0, 74, 72, 71, 69, 72, 0, 71, 69, 67, 69, 71, 0,
      76, 79, 81, 0, 79, 76, 74, 72, 71, 72, 74, 76, 69, 0, 0, 0,
    ],
    bass: [
      45, 45, 52, 45, 43, 43, 50, 43, 41, 41, 48, 41, 40, 40, 47, 40,
      45, 45, 52, 45, 41, 41, 48, 41, 43, 43, 40, 47, 45, 45, 52, 45,
    ],
    arp: [
      57, 60, 64, 60, 55, 59, 62, 59, 53, 57, 60, 57, 52, 56, 59, 56,
      57, 60, 64, 69, 53, 57, 60, 65, 55, 59, 52, 56, 57, 60, 64, 60,
    ],
    drums: [
      'k', 'h', 's', 'h', 'k', 'k', 's', 'h', 'k', 'h', 's', 'h', 'k', 'h', 's', 'h',
      'k', 'h', 's', 'h', 'k', 'k', 's', 'h', 'k', 'h', 's', 'k', 'k', 's', 's', 'h',
    ],
  },
  battle_elite: {
    bpm: 156,
    filterHz: 4100,
    leadType: 'sawtooth',
    bassType: 'sawtooth',
    arpType: 'square',
    leadVol: 0.038,
    bassVol: 0.036,
    arpVol: 0.02,
    // Urgent high-tension Mini-Boss (Elite) battle in D minor
    lead: [
      74, 0, 74, 77, 76, 74, 73, 74, 77, 0, 79, 77, 76, 0, 73, 0,
      81, 0, 81, 82, 81, 79, 77, 76, 74, 76, 77, 79, 74, 0, 73, 0,
    ],
    bass: [
      50, 50, 50, 57, 46, 46, 46, 53, 48, 48, 48, 55, 45, 45, 52, 49,
      50, 50, 57, 50, 46, 46, 53, 46, 43, 43, 45, 45, 50, 50, 49, 45,
    ],
    arp: [
      62, 65, 69, 65, 58, 62, 65, 62, 60, 64, 67, 64, 57, 61, 64, 61,
      62, 65, 69, 74, 58, 62, 65, 70, 55, 58, 57, 61, 62, 65, 69, 61,
    ],
    drums: [
      'k', 'h', 's', 'k', 'k', 'h', 's', 'h', 'k', 'k', 's', 'h', 'k', 'h', 's', 's',
      'k', 'h', 's', 'k', 'k', 'k', 's', 'h', 'k', 'h', 's', 'k', 's', 'k', 's', 's',
    ],
  },
  battle_boss: {
    bpm: 168,
    filterHz: 4600,
    leadType: 'sawtooth',
    bassType: 'sawtooth',
    arpType: 'square',
    leadVol: 0.042,
    bassVol: 0.04,
    arpVol: 0.024,
    // Epic climactic Boss Battle anthem in E minor / Phrygian
    lead: [
      76, 76, 79, 76, 83, 0, 82, 81, 79, 76, 77, 76, 75, 0, 71, 0,
      83, 84, 83, 81, 79, 81, 83, 88, 86, 84, 83, 81, 79, 78, 76, 0,
    ],
    bass: [
      40, 40, 47, 40, 40, 40, 47, 43, 41, 41, 48, 41, 39, 39, 47, 39,
      40, 40, 47, 40, 43, 43, 50, 43, 45, 45, 47, 47, 40, 40, 39, 47,
    ],
    arp: [
      64, 67, 71, 76, 64, 67, 71, 76, 65, 69, 72, 77, 63, 66, 71, 75,
      64, 67, 71, 76, 67, 71, 74, 79, 69, 72, 71, 75, 64, 67, 71, 76,
    ],
    drums: [
      'k', 'k', 's', 'h', 'k', 'k', 's', 'k', 'k', 'h', 's', 'k', 'k', 's', 's', 'h',
      'k', 'k', 's', 'h', 'k', 'k', 's', 'k', 'k', 's', 'k', 's', 'k', 's', 's', 's',
    ],
  },
};

export function getRegionBgmTrack(regionId: RegionId, biome: RegionState['biome']): BgmTrackId {
  // Region-specific atmospheric overrides for dungeons & unique endgame zones
  switch (regionId) {
    case 'desa_awal':
      return 'town';
    case 'sarang_goblin':
    case 'reruntuhan_kuno':
    case 'gua_kristal':
    case 'benteng_tenggelam':
    case 'labirin_abadi':
      return 'ruins';
    case 'gua_vulkanik':
    case 'menara_naga':
    case 'gerbang_kehampaan':
    case 'kawah_titan':
    case 'puncak_naga':
    case 'lembah_abu':
      return 'volcano';
    case 'dataran_bintang':
    case 'lembah_bayangan':
      return 'mist';
    case 'danau_kristal':
      return 'coast';
    default:
      return biome;
  }
}

export interface AudioVolumeSettings {
  master: number; // 0..1
  bgm: number; // 0..1
  sfx: number; // 0..1
  muted: boolean;
}

const AUDIO_SETTINGS_STORAGE_KEY = 'valdris_audio_settings_v1';
const BASE_GAIN_BOOST = 1.5; // +50% base gain boost safely protected by DynamicsCompressorNode

function clamp01(v: number): number {
  if (Number.isNaN(v)) return 0.8;
  return Math.max(0, Math.min(1, v));
}

function loadSavedAudioSettings(): AudioVolumeSettings {
  if (typeof window === 'undefined') {
    return { master: 0.85, bgm: 0.8, sfx: 0.9, muted: false };
  }
  try {
    const raw = window.localStorage.getItem(AUDIO_SETTINGS_STORAGE_KEY);
    if (!raw) return { master: 0.85, bgm: 0.8, sfx: 0.9, muted: false };
    const parsed = JSON.parse(raw) as Partial<AudioVolumeSettings>;
    return {
      master: clamp01(typeof parsed.master === 'number' ? parsed.master : 0.85),
      bgm: clamp01(typeof parsed.bgm === 'number' ? parsed.bgm : 0.8),
      sfx: clamp01(typeof parsed.sfx === 'number' ? parsed.sfx : 0.9),
      muted: !!parsed.muted,
    };
  } catch {
    return { master: 0.85, bgm: 0.8, sfx: 0.9, muted: false };
  }
}

class RetroAudio {
  private ctx: AudioContext | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private masterGain: GainNode | null = null;
  private bgmGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private bgmFilter: BiquadFilterNode | null = null;
  private bgmTimer: number | null = null;
  private currentTrack: BgmTrackId | null = null;
  private bgmStep = 0;
  private unlockBound = false;
  private userUnlocked = false;
  private settings: AudioVolumeSettings = loadSavedAudioSettings();
  private listeners: Set<(s: AudioVolumeSettings) => void> = new Set();

  public get muted(): boolean {
    return this.settings.muted;
  }

  public set muted(flag: boolean) {
    this.setMuted(flag);
  }

  constructor() {
    this.bindGestureUnlock();
  }

  private persistSettings() {
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(AUDIO_SETTINGS_STORAGE_KEY, JSON.stringify(this.settings));
      } catch {
        // Ignore storage quota errors
      }
    }
    const snapshot = { ...this.settings };
    this.listeners.forEach((fn) => fn(snapshot));
  }

  public subscribe(listener: (s: AudioVolumeSettings) => void): () => void {
    this.listeners.add(listener);
    listener({ ...this.settings });
    return () => {
      this.listeners.delete(listener);
    };
  }

  public getSettings(): AudioVolumeSettings {
    return { ...this.settings };
  }

  private applyGains() {
    if (!this.ctx || !this.masterGain || !this.bgmGain || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const masterTarget = this.settings.muted ? 0.0001 : Math.max(0.0001, this.settings.master);
    const bgmTarget = Math.max(0.0001, Math.min(1.45, 0.65 * BASE_GAIN_BOOST * this.settings.bgm));
    const sfxTarget = Math.max(0.0001, Math.min(1.65, 1.0 * BASE_GAIN_BOOST * this.settings.sfx));
    this.masterGain.gain.setTargetAtTime(masterTarget, now, 0.03);
    this.bgmGain.gain.setTargetAtTime(bgmTarget, now, 0.03);
    this.sfxGain.gain.setTargetAtTime(sfxTarget, now, 0.03);
  }

  public setMasterVolume(v: number) {
    this.settings.master = clamp01(v);
    if (this.settings.master > 0 && this.settings.muted) {
      this.settings.muted = false;
      if (this.currentTrack && this.bgmTimer === null && this.userUnlocked) this.startBgmLoop();
    }
    this.applyGains();
    this.persistSettings();
  }

  public setBgmVolume(v: number) {
    this.settings.bgm = clamp01(v);
    this.applyGains();
    this.persistSettings();
  }

  public setSfxVolume(v: number) {
    this.settings.sfx = clamp01(v);
    this.applyGains();
    this.persistSettings();
  }

  public toggleMute(): boolean {
    this.setMuted(!this.settings.muted);
    return this.settings.muted;
  }

  private bindGestureUnlock() {
    if (typeof window === 'undefined' || this.unlockBound) return;
    this.unlockBound = true;
    const cleanup = () => {
      window.removeEventListener('pointerdown', unlock, true);
      window.removeEventListener('touchstart', unlock, true);
      window.removeEventListener('keydown', unlock, true);
      window.removeEventListener('click', unlock, true);
    };
    const unlock = () => {
      this.userUnlocked = true;
      if (this.settings.muted) return;
      const ctx = this.ensureContext(true);
      if (!ctx) return;
      if (ctx.state === 'running') {
        if (this.currentTrack && this.bgmTimer === null) {
          this.startBgmLoop();
        }
        cleanup();
      } else if (ctx.state === 'suspended') {
        ctx.resume().then(() => {
          if (ctx.state === 'running') {
            if (this.currentTrack && !this.settings.muted && this.bgmTimer === null) {
              this.startBgmLoop();
            }
            cleanup();
          }
        }).catch(() => {});
      }
    };
    // Use capture phase so audio unlocks BEFORE any button's React onClick SFX fires
    window.addEventListener('pointerdown', unlock, { passive: true, capture: true });
    window.addEventListener('touchstart', unlock, { passive: true, capture: true });
    window.addEventListener('keydown', unlock, { passive: true, capture: true });
    window.addEventListener('click', unlock, { passive: true, capture: true });
  }

  private ensureContext(fromGesture = false): AudioContext | null {
    if (this.settings.muted) return null;
    if (!this.userUnlocked && !fromGesture) {
      const hasActivation =
        typeof navigator !== 'undefined' &&
        (navigator as Navigator & { userActivation?: { hasBeenActive?: boolean } }).userActivation
          ?.hasBeenActive;
      if (!hasActivation) return null;
      this.userUnlocked = true;
    }
    if (!this.ctx && typeof window !== 'undefined') {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended' && (this.userUnlocked || fromGesture)) {
      this.ctx.resume().catch(() => {});
    }
    if (this.ctx && !this.masterGain) {
      // DynamicsCompressor protects the +50% boosted mix from clipping/distortion
      this.compressor = this.ctx.createDynamicsCompressor();
      this.compressor.threshold.value = -14;
      this.compressor.knee.value = 18;
      this.compressor.ratio.value = 6;
      this.compressor.attack.value = 0.004;
      this.compressor.release.value = 0.14;
      this.compressor.connect(this.ctx.destination);

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = Math.max(0.0001, this.settings.master);
      this.masterGain.connect(this.compressor);

      this.bgmFilter = this.ctx.createBiquadFilter();
      this.bgmFilter.type = 'lowpass';
      this.bgmFilter.frequency.value = 3000;

      this.bgmGain = this.ctx.createGain();
      this.bgmGain.gain.value = Math.max(0.0001, Math.min(1.45, 0.65 * BASE_GAIN_BOOST * this.settings.bgm));
      this.bgmFilter.connect(this.bgmGain);
      this.bgmGain.connect(this.masterGain);

      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = Math.max(0.0001, Math.min(1.65, 1.0 * BASE_GAIN_BOOST * this.settings.sfx));
      this.sfxGain.connect(this.masterGain);
    }
    return this.ctx;
  }

  public setMuted(flag: boolean) {
    this.settings.muted = flag;
    if (flag) {
      this.stopBgmTimer();
      this.applyGains();
    } else if (this.userUnlocked) {
      const ctx = this.ensureContext(true);
      if (ctx) {
        this.applyGains();
      }
      if (this.currentTrack) {
        this.startBgmLoop();
      }
    }
    this.persistSettings();
  }

  public setBgmTrack(track: BgmTrackId | null) {
    if (track === this.currentTrack) {
      if (track && !this.settings.muted && this.userUnlocked && this.bgmTimer === null) {
        this.startBgmLoop();
      }
      return;
    }
    this.currentTrack = track;
    this.bgmStep = 0;
    this.stopBgmTimer();
    if (track && !this.settings.muted && this.userUnlocked) {
      this.startBgmLoop();
    }
  }

  public stopBgm() {
    this.currentTrack = null;
    this.stopBgmTimer();
  }

  private stopBgmTimer() {
    if (this.bgmTimer !== null && typeof window !== 'undefined') {
      window.clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }
  }

  private startBgmLoop() {
    if (typeof window === 'undefined' || !this.currentTrack || this.settings.muted || !this.userUnlocked) return;
    this.stopBgmTimer();
    const spec = BGM_TRACKS[this.currentTrack];
    if (!spec) return;

    const stepMs = Math.round((60 / spec.bpm / 2) * 1000); // 8th-note steps
    this.playBgmStep();
    this.bgmTimer = window.setInterval(() => {
      this.playBgmStep();
    }, stepMs);
  }

  private playBgmVoice(
    midi: number,
    durationSec: number,
    type: OscillatorType,
    vol: number
  ) {
    if (midi <= 0 || !this.ctx || !this.bgmFilter || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(midiToFreq(midi), now);

    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(vol, now + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, now + Math.max(0.05, durationSec));

    osc.connect(g);
    g.connect(this.bgmFilter);
    osc.start(now);
    osc.stop(now + durationSec + 0.02);
  }

  private playBgmDrum(hit: 'k' | 's' | 'h' | '') {
    if (!hit || !this.ctx || !this.bgmGain || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    if (hit === 'k') {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(118, now);
      osc.frequency.exponentialRampToValueAtTime(38, now + 0.09);
      g.gain.setValueAtTime(0.065, now);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.1);
      osc.connect(g);
      g.connect(this.bgmGain);
      osc.start(now);
      osc.stop(now + 0.11);
    } else {
      const dur = hit === 's' ? 0.07 : 0.03;
      const bufSize = Math.floor(this.ctx.sampleRate * dur);
      const buf = this.ctx.createBuffer(1, bufSize, this.ctx.sampleRate);
      const ch = buf.getChannelData(0);
      for (let i = 0; i < bufSize; i++) ch[i] = Math.random() * 2 - 1;
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      const filt = this.ctx.createBiquadFilter();
      filt.type = 'highpass';
      filt.frequency.setValueAtTime(hit === 's' ? 1200 : 4200, now);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(hit === 's' ? 0.03 : 0.015, now);
      g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
      src.connect(filt);
      filt.connect(g);
      g.connect(this.bgmGain);
      src.start(now);
      src.stop(now + dur + 0.01);
    }
  }

  private playBgmStep() {
    if (this.settings.muted || !this.currentTrack || this.settings.bgm <= 0.001 || !this.userUnlocked) return;
    const ctx = this.ensureContext();
    if (!ctx || ctx.state !== 'running') return;

    const spec = BGM_TRACKS[this.currentTrack];
    if (!spec) return;

    if (this.bgmFilter) {
      this.bgmFilter.frequency.setTargetAtTime(spec.filterHz, ctx.currentTime, 0.08);
    }

    const idx = this.bgmStep % spec.lead.length;
    const stepSec = 60 / spec.bpm / 2;

    const leadNote = spec.lead[idx] || 0;
    const bassNote = spec.bass[idx % spec.bass.length] || 0;
    const arpNote = spec.arp[idx % spec.arp.length] || 0;
    const drumHit = spec.drums ? spec.drums[idx % spec.drums.length] : '';

    if (leadNote > 0) {
      this.playBgmVoice(leadNote, stepSec * 1.65, spec.leadType, spec.leadVol);
    }
    if (bassNote > 0) {
      this.playBgmVoice(bassNote, stepSec * 1.4, spec.bassType, spec.bassVol);
    }
    if (arpNote > 0) {
      this.playBgmVoice(arpNote, stepSec * 0.85, spec.arpType, spec.arpVol);
    }
    if (drumHit) {
      this.playBgmDrum(drumHit);
    }

    this.bgmStep = (this.bgmStep + 1) % 1024;
  }

  private playTone(
    freqStart: number,
    freqEnd: number,
    duration: number,
    type: OscillatorType = 'square',
    gainPeak = 0.08,
    delay = 0
  ) {
    if (this.settings.sfx <= 0.001 || !this.userUnlocked) return;
    const ctx = this.ensureContext();
    if (!ctx || ctx.state !== 'running' || !this.sfxGain) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, now);
    if (freqEnd !== freqStart) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + duration);
    }

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainPeak, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  private playNoise(duration: number, gainPeak = 0.07, highpass = 600, delay = 0) {
    if (this.settings.sfx <= 0.001 || !this.userUnlocked) return;
    const ctx = this.ensureContext();
    if (!ctx || ctx.state !== 'running' || !this.sfxGain) return;

    const now = ctx.currentTime + delay;
    const bufferSize = Math.floor(ctx.sampleRate * duration);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.setValueAtTime(highpass, now);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(gainPeak, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);
    noise.start(now);
    noise.stop(now + duration + 0.01);
  }

  step() {
    this.playTone(135 + Math.random() * 30, 75, 0.045, 'triangle', 0.045);
  }

  slash() {
    this.playNoise(0.09, 0.08, 1200);
    this.playTone(360, 120, 0.1, 'sawtooth', 0.06);
  }

  crit() {
    this.playNoise(0.12, 0.11, 1400);
    this.playTone(580, 180, 0.14, 'sawtooth', 0.09);
    this.playTone(880, 440, 0.12, 'square', 0.07, 0.04);
  }

  hit() {
    this.playTone(150, 55, 0.11, 'sawtooth', 0.08);
    this.playNoise(0.06, 0.07, 300);
  }

  guardClang() {
    // Crisp metallic shield parry / block deflection clang
    this.playNoise(0.07, 0.1, 2200, 0);
    this.playTone(940, 620, 0.14, 'triangle', 0.095, 0);
    this.playTone(1420, 1180, 0.18, 'sine', 0.065, 0.015);
    this.playTone(460, 290, 0.11, 'square', 0.045, 0);
  }

  magic() {
    this.playTone(320, 760, 0.18, 'sine', 0.07);
    this.playTone(480, 960, 0.2, 'triangle', 0.05, 0.05);
  }

  heal() {
    this.playTone(440, 554, 0.12, 'sine', 0.06, 0);
    this.playTone(554, 659, 0.12, 'sine', 0.06, 0.08);
    this.playTone(659, 880, 0.22, 'triangle', 0.065, 0.16);
  }

  potion() {
    this.playTone(260, 420, 0.08, 'sine', 0.05, 0);
    this.playTone(340, 560, 0.1, 'sine', 0.055, 0.07);
  }

  chestOpen() {
    this.playTone(220, 190, 0.08, 'triangle', 0.06, 0);
    this.playTone(523, 523, 0.1, 'square', 0.05, 0.09);
    this.playTone(659, 659, 0.1, 'square', 0.05, 0.17);
    this.playTone(784, 1046, 0.22, 'triangle', 0.07, 0.25);
  }

  lockFail() {
    this.playTone(240, 110, 0.14, 'sawtooth', 0.07);
    this.playNoise(0.08, 0.06, 1800, 0.04);
  }

  coin() {
    this.playTone(987, 1318, 0.08, 'square', 0.045, 0);
    this.playTone(1318, 1567, 0.14, 'triangle', 0.05, 0.06);
  }

  portal() {
    this.playTone(220, 660, 0.26, 'sine', 0.06);
    this.playTone(330, 880, 0.28, 'triangle', 0.05, 0.06);
  }

  baseLevelUp() {
    // Golden triumphant ascending brass/chime fanfare
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
    notes.forEach((n, i) => {
      const dur = i === notes.length - 1 ? 0.42 : 0.11;
      const delay = i * 0.08;
      this.playTone(n, n, dur, 'triangle', 0.09, delay);
      this.playTone(n * 0.5, n * 0.5, dur, 'square', 0.038, delay);
    });
  }

  jobLevelUp() {
    // Crystalline cyan harmonic mastery arpeggio
    const notes = [587.33, 739.99, 880.0, 1174.66];
    notes.forEach((n, i) => {
      const dur = i === notes.length - 1 ? 0.38 : 0.1;
      const delay = i * 0.075;
      this.playTone(n, n * 1.005, dur, 'sine', 0.085, delay);
      this.playTone(n * 1.5, n * 1.5, dur * 0.8, 'triangle', 0.04, delay + 0.02);
    });
  }

  levelUp() {
    this.baseLevelUp();
  }

  uiClick() {
    this.playTone(520, 640, 0.035, 'triangle', 0.035);
  }

  error() {
    this.playTone(180, 120, 0.12, 'sawtooth', 0.06);
  }

  campfire() {
    this.playNoise(0.18, 0.05, 900);
    this.playTone(330, 440, 0.18, 'sine', 0.05, 0.05);
  }

  minePick() {
    // Crisp metallic pickaxe strike + stone shatter crunch
    this.playTone(1180, 620, 0.09, 'triangle', 0.09, 0);
    this.playTone(1760, 1240, 0.07, 'square', 0.04, 0.01);
    this.playNoise(0.11, 0.07, 1900, 0.02);
    this.playTone(1480, 1980, 0.1, 'triangle', 0.05, 0.09);
  }

  harvestBush() {
    // Soft leafy rustle + gentle botanical chime
    this.playNoise(0.12, 0.045, 2400, 0);
    this.playTone(660, 880, 0.09, 'sine', 0.05, 0.04);
    this.playTone(880, 1175, 0.12, 'triangle', 0.05, 0.09);
  }
}

export const audio = new RetroAudio();
