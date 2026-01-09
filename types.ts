
export enum RoleType {
  MAFIA = 'Mafia',
  CIVILIAN = 'Civilian',
  DOCTOR = 'Doctor',
  DETECTIVE = 'Detective'
}

export enum Alignment {
  EVIL = 'Evil',
  GOOD = 'Good'
}

export interface Player {
  id: string;
  name: string;
  role: RoleType;
  alignment: Alignment;
  isAlive: boolean;
  isProtected: boolean;
}

export enum GamePhase {
  LOBBY = 'LOBBY',
  ROLE_REVEAL = 'ROLE_REVEAL',
  NIGHT_TRANSITION = 'NIGHT_TRANSITION',
  NIGHT_MAFIA = 'NIGHT_MAFIA',
  NIGHT_DOCTOR = 'NIGHT_DOCTOR',
  NIGHT_DETECTIVE = 'NIGHT_DETECTIVE',
  DAY_TRANSITION = 'DAY_TRANSITION',
  DAY_DISCUSSION = 'DAY_DISCUSSION',
  DAY_VOTING = 'DAY_VOTING',
  GAME_OVER = 'GAME_OVER'
}

export interface GameState {
  players: Player[];
  phase: GamePhase;
  round: number;
  lastDeathId: string | null;
  mafiaTargetId: string | null;
  doctorTargetId: string | null;
  detectiveTargetId: string | null;
  history: string[];
  winner: Alignment | null;
}
