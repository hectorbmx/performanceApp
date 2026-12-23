export type AppWorkout = {
  version_id: number;
  title: string;
  format: 'training' | 'gym';
  training_mode?: string | null;
  goal: string;
  level: string;
  duration_minutes: number;
  cover_url: string;
  description?: string | null;
  sections?: Array<{ name: string; body_html: string; score?: AppWorkoutScore }>;
  exercises?: Array<{
    name: string;
    sets: number;
    reps_min: number;
    reps_max: number;
    target_rir?: number;
    rest_seconds?: number;
    notes?: string | null;
    demo_url?: string | null;
    score?: AppWorkoutScore;
  }>;
};

export type AppWorkoutScore = {
  enabled: boolean;
  result_type?: 'time' | 'weight' | 'distance' | 'reps' | 'rounds' | 'sets' | 'calories' | 'points' | 'note';
  unit?: string | null;
  leaderboard?: boolean;
};

export type AppWorkoutResult = {
  item_kind: 'section' | 'exercise';
  item_index: number;
  result_type: string;
  value: string | number;
  unit: string | null;
  notes: string | null;
  recorded_at: string;
};

export type DailyWorkoutDetailResponse = {
  date: string;
  timezone: string;
  workout: AppWorkout;
  results: AppWorkoutResult[];
};

export type DailyWorkoutResponse = {
  date: string;
  timezone: string;
  data: AppWorkout[];
};
