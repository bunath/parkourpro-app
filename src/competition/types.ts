import type { Competition } from "../domain";
import type { Group } from "../components/TeamBuilder";
export interface Setup { type: "chase" | "speed"; name: string; groups: Group[]; solo: boolean; duration: number; rounds: number | null; firstChat: number; rules: string; penalty: number; order: "auto" | "manual" }
export type Finish = (competition: Competition) => void;

