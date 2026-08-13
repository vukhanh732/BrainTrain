-- Extend every game-id constraint for the Typing Flow game. These constraints were created
-- inline by earlier migrations, so PostgreSQL assigned the conventional table_column_check names.

alter table public.game_sessions
  drop constraint if exists game_sessions_game_id_check;
alter table public.game_sessions
  add constraint game_sessions_game_id_check check (
    game_id in ('quick_fire', 'recall_sprint', 'stroop_test', 'matrix_puzzle', 'go_no_go', 'typing_flow')
  );

alter table public.user_stats
  drop constraint if exists user_stats_game_id_check;
alter table public.user_stats
  add constraint user_stats_game_id_check check (
    game_id in ('quick_fire', 'recall_sprint', 'stroop_test', 'matrix_puzzle', 'go_no_go', 'typing_flow')
  );

alter table public.game_settings
  drop constraint if exists game_settings_game_id_check;
alter table public.game_settings
  add constraint game_settings_game_id_check check (
    game_id in ('quick_fire', 'recall_sprint', 'stroop_test', 'matrix_puzzle', 'go_no_go', 'typing_flow')
  );

alter table public.daily_quest_templates
  drop constraint if exists daily_quest_templates_target_game_check;
alter table public.daily_quest_templates
  add constraint daily_quest_templates_target_game_check check (
    target_game is null or target_game in (
      'quick_fire', 'recall_sprint', 'stroop_test', 'matrix_puzzle', 'go_no_go', 'typing_flow'
    )
  );
