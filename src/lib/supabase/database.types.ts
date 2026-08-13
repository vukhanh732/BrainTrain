/**
 * Hand-authored to match supabase/migrations/*.sql. Once a real Supabase project exists, replace
 * this file with the output of `supabase gen types typescript --linked > src/lib/supabase/database.types.ts`
 * so it stays authoritative — this version is a stand-in until then (see docs/SETUP.md).
 *
 * `Relationships: []` on every table and `Views`/`Functions` on the schema are required even
 * though we don't use them yet — postgrest-js's `GenericSchema` constraint silently degrades
 * every query to `never` if the shape doesn't match exactly.
 */

export type GameId =
  | "quick_fire"
  | "recall_sprint"
  | "stroop_test"
  | "matrix_puzzle"
  | "go_no_go"
  | "typing_flow";

export type SubscriptionStatus = "active" | "trialing" | "past_due" | "canceled";

export type QuestObjectiveType =
  | "personal_best"
  | "accuracy_threshold"
  | "score_threshold"
  | "category_count";

export interface Database {
  public: {
    Tables: {
      user_profiles: {
        Row: {
          user_id: string;
          display_name: string | null;
          show_on_leaderboard: boolean;
          brain_score: number;
          brain_elo: number;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          user_id: string;
          display_name?: string | null;
          show_on_leaderboard?: boolean;
          brain_score?: number;
          brain_elo?: number;
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["user_profiles"]["Insert"]>;
        Relationships: [];
      };
      subscriptions: {
        Row: {
          user_id: string;
          stripe_customer_id: string | null;
          stripe_subscription_id: string | null;
          status: SubscriptionStatus | null;
          plan: string | null;
          current_period_end: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          user_id: string;
          stripe_customer_id?: string | null;
          stripe_subscription_id?: string | null;
          status?: SubscriptionStatus | null;
          plan?: string | null;
          current_period_end?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["subscriptions"]["Insert"]>;
        Relationships: [];
      };
      game_sessions: {
        Row: {
          id: string;
          user_id: string;
          game_id: GameId;
          score: number;
          accuracy: number | null;
          duration_ms: number;
          difficulty_level: number;
          settings_used: Record<string, unknown>;
          played_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          game_id: GameId;
          score: number;
          accuracy?: number | null;
          duration_ms: number;
          difficulty_level: number;
          settings_used?: Record<string, unknown>;
          played_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["game_sessions"]["Insert"]>;
        Relationships: [];
      };
      user_stats: {
        Row: {
          user_id: string;
          game_id: GameId;
          best_score: number;
          last_score: number | null;
          difficulty_level: number;
          last_accuracy: number | null;
          updated_at: string;
        };
        Insert: {
          user_id: string;
          game_id: GameId;
          best_score?: number;
          last_score?: number | null;
          difficulty_level?: number;
          last_accuracy?: number | null;
          updated_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["user_stats"]["Insert"]>;
        Relationships: [];
      };
      user_streaks: {
        Row: {
          user_id: string;
          current_streak: number;
          longest_streak: number;
          last_active_date: string | null;
          streak_freezes_available: number;
          streak_freeze_used_on: string | null;
          freezes_reset_on: string;
          updated_at: string;
        };
        Insert: {
          user_id: string;
          current_streak?: number;
          longest_streak?: number;
          last_active_date?: string | null;
          streak_freezes_available?: number;
          streak_freeze_used_on?: string | null;
          freezes_reset_on?: string;
          updated_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["user_streaks"]["Insert"]>;
        Relationships: [];
      };
      game_settings: {
        Row: {
          user_id: string;
          game_id: GameId;
          settings: Record<string, unknown>;
          updated_at: string;
        };
        Insert: {
          user_id: string;
          game_id: GameId;
          settings?: Record<string, unknown>;
          updated_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["game_settings"]["Insert"]>;
        Relationships: [];
      };
      user_notification_settings: {
        Row: {
          user_id: string;
          email_reminders_enabled: boolean;
          reminder_time: string | null;
          timezone: string;
          unsubscribe_token: string;
          updated_at: string;
        };
        Insert: {
          user_id: string;
          email_reminders_enabled?: boolean;
          reminder_time?: string | null;
          timezone?: string;
          unsubscribe_token?: string;
          updated_at?: string;
        };
        Update: Partial<
          Database["public"]["Tables"]["user_notification_settings"]["Insert"]
        >;
        Relationships: [];
      };
      daily_quest_templates: {
        Row: {
          id: string;
          title: string;
          description: string;
          objective_type: QuestObjectiveType;
          target_game: GameId | null;
          target_value: number;
          created_at: string;
        };
        Insert: {
          id?: string;
          title: string;
          description: string;
          objective_type: QuestObjectiveType;
          target_game?: GameId | null;
          target_value: number;
          created_at?: string;
        };
        Update: Partial<
          Database["public"]["Tables"]["daily_quest_templates"]["Insert"]
        >;
        Relationships: [];
      };
      daily_quests: {
        Row: {
          date: string;
          quest_template_id: string;
        };
        Insert: {
          date: string;
          quest_template_id: string;
        };
        Update: Partial<Database["public"]["Tables"]["daily_quests"]["Insert"]>;
        Relationships: [];
      };
      user_daily_quest_progress: {
        Row: {
          user_id: string;
          date: string;
          progress_value: number;
          completed: boolean;
          completed_at: string | null;
        };
        Insert: {
          user_id: string;
          date: string;
          progress_value?: number;
          completed?: boolean;
          completed_at?: string | null;
        };
        Update: Partial<
          Database["public"]["Tables"]["user_daily_quest_progress"]["Insert"]
        >;
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: Record<string, never>;
  };
}
