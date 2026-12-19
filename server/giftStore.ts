import type { GiftGameState, GiftPackage } from '../src/types/gift.ts';

export interface GiftTurn {
  guess: string;
  wrongCount: number;
}

export interface GiftStore {
  save(pkg: GiftPackage): string | Promise<string>;
  start(code: string): GiftGameState | null | Promise<GiftGameState | null>;
  turn(id: string, action: GiftTurn): GiftGameState | null | Promise<GiftGameState | null>;
  close?(): void;
}
