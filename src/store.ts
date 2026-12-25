/** Lưu dữ liệu trên máy (localStorage). Không gửi đi đâu. */
import { solvedState, type Color, type CubeState } from './core/cube';
import type { StageId } from './core/solver';

export type Mode = 'step' | 'group' | 'stage' | 'journey';
export type Speed = 'slow' | 'mid' | 'fast';

export interface StageProgress {
  learned: boolean;
  practiced: number;
  helped: number; // hoàn thành có trợ giúp (có bị lạc / hoàn tác)
  independent: number; // hoàn thành không cần trợ giúp
  mistakes: number;
  selfFix: number;
  timeMs: number;
  stars: number;
}

export interface JournalEntry {
  t: number;
  type: 'start' | 'done-unit' | 'undo' | 'lost' | 'reenter' | 'stage-done' | 'path' | 'wrong-friend' | 'scramble';
  stage?: StageId;
  moves?: string;
  note?: string;
  state?: string;
}

export interface AppData {
  v: 1;
  cube: { state: Color[]; front: Color; right: Color; updatedAt: number };
  settings: { voice: boolean; mode: Mode; speed: Speed; guess?: boolean; level?: 'basic' | 'advanced'; fullColor?: boolean; practice?: boolean };
  progress: Partial<Record<StageId, StageProgress>>;
  journal: JournalEntry[];
  cleanStreak: number; // số nhóm liên tiếp làm đúng không cần trợ giúp (gợi ý Explorer)
  /** các mẹo đã làm xong (Bài tập → Mẹo Rubik) */
  tipsDone?: string[];
  /** các mẹo cần nhớ bé đã học (Túi mẹo) */
  memos?: string[];
  /** nhật ký các lần chơi Rubik ảo 7 tầng */
  virtLog?: VirtEntry[];
}

/** Một lần chơi Rubik ảo 7 tầng (anh Cường 24/12: "nhật ký lần chơi"). */
export interface VirtEntry {
  t: number; // lúc bắt đầu
  stage: StageId;
  result: 'done' | 'quit';
  moves: number; // số lượt bé xoay (cả lượt cô làm mẫu)
  ms: number;
  hints: number;
  checks: number;
  demos: number;
  undos: number;
}
export function logVirt(e: VirtEntry) {
  const d = load();
  d.virtLog = [...(d.virtLog ?? []), e].slice(-300);
  save(d);
}

const KEY = 'rubik-cua-bap:v1';

export function defaultData(): AppData {
  return {
    v: 1,
    cube: { state: [...solvedState()], front: 'G', right: 'R', updatedAt: Date.now() },
    settings: { voice: true, mode: 'step', speed: 'slow' },
    progress: {},
    journal: [],
    cleanStreak: 0,
  };
}

let cache: AppData | undefined;

export function load(): AppData {
  if (cache) return cache;
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const d = JSON.parse(raw) as AppData;
      if (d.v === 1 && Array.isArray(d.cube?.state) && d.cube.state.length === 54) return (cache = { ...defaultData(), ...d });
    }
  } catch {
    /* dữ liệu hỏng: dùng mặc định */
  }
  return (cache = defaultData());
}

export function save(d: AppData = load()) {
  cache = d;
  if (d.journal.length > 2000) d.journal = d.journal.slice(-2000);
  localStorage.setItem(KEY, JSON.stringify(d));
}

export function setCube(state: CubeState) {
  const d = load();
  d.cube.state = [...state];
  d.cube.updatedAt = Date.now();
  save(d);
}

export function log(e: Omit<JournalEntry, 't'>) {
  const d = load();
  d.journal.push({ t: Date.now(), ...e });
  save(d);
}

export function stageProgress(st: StageId): StageProgress {
  const d = load();
  return (d.progress[st] ??= { learned: false, practiced: 0, helped: 0, independent: 0, mistakes: 0, selfFix: 0, timeMs: 0, stars: 0 });
}

export function exportData(): string {
  return JSON.stringify(load(), null, 2);
}

export function importData(json: string) {
  const d = JSON.parse(json) as AppData;
  if (d.v !== 1 || !Array.isArray(d.cube?.state) || d.cube.state.length !== 54) throw new Error('File không đúng định dạng');
  save({ ...defaultData(), ...d });
}

export function resetData() {
  localStorage.removeItem(KEY);
  cache = undefined;
}

export const SPEED_MS: Record<Speed, number> = { slow: 1100, mid: 700, fast: 400 };
