// Dados de teste do Início/Perfil (não é importado pelo app).
/** Formato de get_home_summary() para um aluno novo (campos do retorno da função; valores de teste). */
export const NEW_STUDENT_ROW = {
  profile: {
    id: "u",
    display_name: "Ana",
    avatar_key: "avatar-01",
    role: "student",
    daily_goal_minutes: 10,
    onboarded_at: "x",
  },
  moderation: { suspended_until: null },
  streak: { current: 0, longest: 0, freezes: 0, played_today: false, at_risk: false },
  today: { xp: 0, daily_cap: 300, minutes: 0, goal_minutes: 10, goal_reached: false },
  xp: { total: 0, level: 1, level_xp_start: 0, next_level_xp: 100, xp_to_next: 100 },
  continue: {
    level_id: "l1",
    level_code: "A1-1",
    level_position: 1,
    level_title: "Primeiros passos",
    stage_id: "s1",
    stage_key: "l1-s01",
    stage_position: 1,
    stage_title: "Comida",
    games_completed: 0,
    games_required: 3,
  },
  reviews_due: 0,
  class: null,
  achievements: [],
  season: { name: null, start: null, end: null },
};
