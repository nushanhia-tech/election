export type Position = "President" | "Secretary" | "Treasurer";

export const POSITIONS: Position[] = ["President", "Secretary", "Treasurer"];

export interface Candidate {
  id: string;
  position: Position;
  slot: 1 | 2;
  name: string;
  department: string;
  symbol: string;
  photo_url: string;
  card_theme: "charcoal" | "coral";
  created_at?: string;
}

export interface Student {
  id: string;
  admission_number: string;
  name: string;
  class_name: string;
  login_password: string;
  photo_url?: string;
  has_voted: boolean;
  voted_at: string | null;
  created_at?: string;
}

export interface CandidateVoteCount {
  candidateId: string;
  name: string;
  department: string;
  symbol: string;
  photo_url: string;
  slot: 1 | 2;
  votes: number;
  percentage: number;
}

export interface PositionResult {
  position: Position;
  totalVotes: number;
  candidates: CandidateVoteCount[];
}

export interface ClassCandidateVotes {
  candidateId: string;
  candidateName: string;
  position: Position;
  votes: number;
}

export interface ClassTurnout {
  className: string;
  totalStudents: number;
  votedStudents: number;
  turnoutPercent: number;
  candidateVotes: Record<string, number>;
}

export interface ElectionOverview {
  totalStudents: number;
  totalVotesCast: number;
  turnoutPercent: number;
  activeClassesCount: number;
  positions: PositionResult[];
  classBreakdown: ClassTurnout[];
  recentVoters: {
    admission_number: string;
    name: string;
    class_name: string;
    has_voted: boolean;
    voted_at: string | null;
  }[];
}
