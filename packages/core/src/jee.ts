export const JEE_SYLLABUS = {
  Physics: ["Units and Measurement", "Kinematics", "Laws of Motion", "Work, Energy and Power", "Rotational Motion",
    "Gravitation", "Thermodynamics", "Oscillations and Waves", "Electrostatics", "Current Electricity",
    "Magnetic Effects of Current", "EM Induction and AC", "Optics", "Modern Physics"],
  Chemistry: ["Mole Concept", "Atomic Structure", "Chemical Bonding", "Thermodynamics", "Equilibrium", "Electrochemistry",
    "Chemical Kinetics", "p-Block", "d and f Block", "Coordination Compounds", "GOC", "Hydrocarbons",
    "Organic Compounds with Oxygen", "Biomolecules"],
  Mathematics: ["Sets, Relations and Functions", "Complex Numbers", "Quadratic Equations", "Matrices and Determinants",
    "Permutations and Combinations", "Binomial Theorem", "Sequences and Series", "Limits and Continuity",
    "Differentiation", "Integration", "Differential Equations", "Coordinate Geometry", "Vectors and 3D", "Probability"],
} as const;

export type JeeSubject = keyof typeof JEE_SYLLABUS;

/** Default: JEE Main 2027 session 1 starts 20 Jan 2027 (editable by the user). */
export const DEFAULT_JEE_DATE = "2027-01-20";

export function daysUntil(isoDate: string, now: number): number {
  const t = new Date(isoDate + "T00:00:00").getTime();
  return Math.max(0, Math.ceil((t - now) / 864e5));
}

export const MOCK_TEST_MIN = 180;
export const MOCK_MAX_SCORE = 300;
