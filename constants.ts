
import { RoleType, Alignment } from './types';

export const MIN_PLAYERS = 5;
export const MAX_PLAYERS = 10;

export const ROLE_CONFIGS = {
  [RoleType.MAFIA]: {
    alignment: Alignment.EVIL,
    description: "Your goal is to eliminate civilians until your numbers equal theirs. You kill one person each night.",
    color: "text-red-500",
  },
  [RoleType.CIVILIAN]: {
    alignment: Alignment.GOOD,
    description: "Your goal is to find and eliminate all members of the Mafia. Discuss and vote during the day.",
    color: "text-blue-400",
  },
  [RoleType.DOCTOR]: {
    alignment: Alignment.GOOD,
    description: "You can choose one person to protect each night. If the Mafia targets them, they survive.",
    color: "text-green-400",
  },
  [RoleType.DETECTIVE]: {
    alignment: Alignment.GOOD,
    description: "You can investigate one person each night to find out their true alignment.",
    color: "text-purple-400",
  },
};

export const getMafiaCount = (playerCount: number): number => {
  if (playerCount >= 10) return 4;
  if (playerCount >= 7) return 3;
  return 2;
};
