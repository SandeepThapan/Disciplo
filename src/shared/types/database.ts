export type ThemePreference = 'system' | 'light' | 'dark';

export type UserRole = 'user' | 'admin';

export type HabitCategory =
  | 'health'
  | 'fitness'
  | 'mindset'
  | 'learning'
  | 'work'
  | 'general';

export type HabitType = 'boolean' | 'quantitative';

export type HabitFrequencyType = 'daily' | 'specific_days' | 'weekly_target';

export type RoutineTimeOfDay = 'morning' | 'afternoon' | 'evening' | 'anytime';

export type ActivityCategory =
  | 'work'
  | 'study'
  | 'health'
  | 'home'
  | 'social'
  | 'rest'
  | 'other';

export type TaskPriority = 'low' | 'medium' | 'high' | 'urgent';

export type TaskStatus = 'pending' | 'in_progress' | 'completed' | 'canceled';

export type FocusMode = 'pomodoro' | 'deep_work' | 'short_break' | 'long_break';

export type FocusSessionStatus = 'running' | 'completed' | 'abandoned';

export type ReminderTargetType = 'habit' | 'routine' | 'task' | 'general';

export type SocialPlatform =
  | 'instagram'
  | 'tiktok'
  | 'youtube'
  | 'x'
  | 'reddit'
  | 'facebook'
  | 'snapchat'
  | 'other';

export type UsageLogSource =
  | 'manual'
  | 'android_usage_stats'
  | 'ios_screen_time'
  | 'browser_extension';

export type ExpenseGroupCategory =
  | 'trip'
  | 'home'
  | 'couple'
  | 'friends'
  | 'work'
  | 'general';

export type ExpenseCategory =
  | 'food'
  | 'travel'
  | 'rent'
  | 'utilities'
  | 'shopping'
  | 'entertainment'
  | 'health'
  | 'general';

export type ExpenseSplitType = 'equal' | 'exact' | 'percentage';

export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string;
          username: string | null;
          full_name: string | null;
          avatar_url: string | null;
          timezone: string;
          day_start_hour: number;
          daily_focus_goal_minutes: number;
          theme_preference: ThemePreference;
          role: UserRole;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          username?: string | null;
          full_name?: string | null;
          avatar_url?: string | null;
          timezone?: string;
          day_start_hour?: number;
          daily_focus_goal_minutes?: number;
          theme_preference?: ThemePreference;
          role?: UserRole;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          username?: string | null;
          full_name?: string | null;
          avatar_url?: string | null;
          timezone?: string;
          day_start_hour?: number;
          daily_focus_goal_minutes?: number;
          theme_preference?: ThemePreference;
          role?: UserRole;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      habits: {
        Row: {
          id: string;
          user_id: string;
          title: string;
          description: string | null;
          category: HabitCategory;
          color: string;
          icon: string;
          habit_type: HabitType;
          target_value: number;
          unit: string | null;
          frequency_type: HabitFrequencyType;
          scheduled_days: number[];
          weekly_target_count: number;
          sort_order: number;
          is_archived: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          title: string;
          description?: string | null;
          category?: HabitCategory;
          color?: string;
          icon?: string;
          habit_type?: HabitType;
          target_value?: number;
          unit?: string | null;
          frequency_type?: HabitFrequencyType;
          scheduled_days?: number[];
          weekly_target_count?: number;
          sort_order?: number;
          is_archived?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          title?: string;
          description?: string | null;
          category?: HabitCategory;
          color?: string;
          icon?: string;
          habit_type?: HabitType;
          target_value?: number;
          unit?: string | null;
          frequency_type?: HabitFrequencyType;
          scheduled_days?: number[];
          weekly_target_count?: number;
          sort_order?: number;
          is_archived?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      habit_logs: {
        Row: {
          id: string;
          user_id: string;
          habit_id: string;
          log_date: string;
          completed_value: number;
          is_completed: boolean;
          note: string | null;
          logged_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          habit_id: string;
          log_date: string;
          completed_value?: number;
          is_completed?: boolean;
          note?: string | null;
          logged_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          habit_id?: string;
          log_date?: string;
          completed_value?: number;
          is_completed?: boolean;
          note?: string | null;
          logged_at?: string;
        };
        Relationships: [];
      };
      habit_streaks: {
        Row: {
          habit_id: string;
          user_id: string;
          current_streak: number;
          longest_streak: number;
          last_completed_date: string | null;
          updated_at: string;
        };
        Insert: {
          habit_id: string;
          user_id: string;
          current_streak?: number;
          longest_streak?: number;
          last_completed_date?: string | null;
          updated_at?: string;
        };
        Update: {
          habit_id?: string;
          user_id?: string;
          current_streak?: number;
          longest_streak?: number;
          last_completed_date?: string | null;
          updated_at?: string;
        };
        Relationships: [];
      };
      routines: {
        Row: {
          id: string;
          user_id: string;
          title: string;
          description: string | null;
          time_of_day: RoutineTimeOfDay;
          start_time: string | null;
          scheduled_days: number[];
          is_active: boolean;
          sort_order: number;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          title: string;
          description?: string | null;
          time_of_day?: RoutineTimeOfDay;
          start_time?: string | null;
          scheduled_days?: number[];
          is_active?: boolean;
          sort_order?: number;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          title?: string;
          description?: string | null;
          time_of_day?: RoutineTimeOfDay;
          start_time?: string | null;
          scheduled_days?: number[];
          is_active?: boolean;
          sort_order?: number;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      routine_steps: {
        Row: {
          id: string;
          user_id: string;
          routine_id: string;
          habit_id: string | null;
          title: string;
          estimated_minutes: number;
          sort_order: number;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          routine_id: string;
          habit_id?: string | null;
          title: string;
          estimated_minutes?: number;
          sort_order?: number;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          routine_id?: string;
          habit_id?: string | null;
          title?: string;
          estimated_minutes?: number;
          sort_order?: number;
          created_at?: string;
        };
        Relationships: [];
      };
      routine_step_logs: {
        Row: {
          id: string;
          user_id: string;
          routine_id: string;
          routine_step_id: string;
          log_date: string;
          completed_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          routine_id: string;
          routine_step_id: string;
          log_date: string;
          completed_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          routine_id?: string;
          routine_step_id?: string;
          log_date?: string;
          completed_at?: string;
        };
        Relationships: [];
      };
      tasks: {
        Row: {
          id: string;
          user_id: string;
          routine_id: string | null;
          title: string;
          description: string | null;
          due_date: string | null;
          priority: TaskPriority;
          status: TaskStatus;
          estimated_pomodoros: number;
          completed_at: string | null;
          sort_order: number;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          routine_id?: string | null;
          title: string;
          description?: string | null;
          due_date?: string | null;
          priority?: TaskPriority;
          status?: TaskStatus;
          estimated_pomodoros?: number;
          completed_at?: string | null;
          sort_order?: number;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          routine_id?: string | null;
          title?: string;
          description?: string | null;
          due_date?: string | null;
          priority?: TaskPriority;
          status?: TaskStatus;
          estimated_pomodoros?: number;
          completed_at?: string | null;
          sort_order?: number;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      daily_activities: {
        Row: {
          id: string;
          user_id: string;
          title: string;
          category: ActivityCategory;
          activity_date: string;
          start_time: string | null;
          duration_minutes: number | null;
          details: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          title: string;
          category?: ActivityCategory;
          activity_date: string;
          start_time?: string | null;
          duration_minutes?: number | null;
          details?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          title?: string;
          category?: ActivityCategory;
          activity_date?: string;
          start_time?: string | null;
          duration_minutes?: number | null;
          details?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      notes: {
        Row: {
          id: string;
          user_id: string;
          title: string;
          body: string;
          is_pinned: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          title?: string;
          body?: string;
          is_pinned?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          title?: string;
          body?: string;
          is_pinned?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      focus_sessions: {
        Row: {
          id: string;
          user_id: string;
          task_id: string | null;
          habit_id: string | null;
          mode: FocusMode;
          planned_duration_sec: number;
          actual_duration_sec: number;
          status: FocusSessionStatus;
          session_date: string;
          started_at: string;
          ended_at: string | null;
          note: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          task_id?: string | null;
          habit_id?: string | null;
          mode?: FocusMode;
          planned_duration_sec: number;
          actual_duration_sec?: number;
          status?: FocusSessionStatus;
          session_date: string;
          started_at?: string;
          ended_at?: string | null;
          note?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          task_id?: string | null;
          habit_id?: string | null;
          mode?: FocusMode;
          planned_duration_sec?: number;
          actual_duration_sec?: number;
          status?: FocusSessionStatus;
          session_date?: string;
          started_at?: string;
          ended_at?: string | null;
          note?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
      reminders: {
        Row: {
          id: string;
          user_id: string;
          target_type: ReminderTargetType;
          target_id: string | null;
          title: string;
          body: string | null;
          reminder_time: string;
          days_of_week: number[];
          is_enabled: boolean;
          timezone: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          target_type?: ReminderTargetType;
          target_id?: string | null;
          title: string;
          body?: string | null;
          reminder_time: string;
          days_of_week?: number[];
          is_enabled?: boolean;
          timezone?: string;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          target_type?: ReminderTargetType;
          target_id?: string | null;
          title?: string;
          body?: string | null;
          reminder_time?: string;
          days_of_week?: number[];
          is_enabled?: boolean;
          timezone?: string;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      app_usage_limits: {
        Row: {
          id: string;
          user_id: string;
          platform: SocialPlatform;
          display_name: string;
          daily_limit_minutes: number;
          is_active: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          platform?: SocialPlatform;
          display_name: string;
          daily_limit_minutes?: number;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          platform?: SocialPlatform;
          display_name?: string;
          daily_limit_minutes?: number;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      app_usage_logs: {
        Row: {
          id: string;
          user_id: string;
          limit_id: string | null;
          platform: SocialPlatform;
          app_name: string;
          log_date: string;
          duration_minutes: number;
          source: UsageLogSource;
          note: string | null;
          logged_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          limit_id?: string | null;
          platform?: SocialPlatform;
          app_name: string;
          log_date: string;
          duration_minutes?: number;
          source?: UsageLogSource;
          note?: string | null;
          logged_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          limit_id?: string | null;
          platform?: SocialPlatform;
          app_name?: string;
          log_date?: string;
          duration_minutes?: number;
          source?: UsageLogSource;
          note?: string | null;
          logged_at?: string;
        };
        Relationships: [];
      };
      admin_audit_logs: {
        Row: {
          id: string;
          admin_user_id: string;
          action: string;
          target_user_id: string | null;
          metadata: Record<string, unknown>;
          created_at: string;
        };
        Insert: {
          id?: string;
          admin_user_id: string;
          action: string;
          target_user_id?: string | null;
          metadata?: Record<string, unknown>;
          created_at?: string;
        };
        Update: {
          id?: string;
          admin_user_id?: string;
          action?: string;
          target_user_id?: string | null;
          metadata?: Record<string, unknown>;
          created_at?: string;
        };
        Relationships: [];
      };
      expense_groups: {
        Row: {
          id: string;
          created_by: string;
          name: string;
          description: string | null;
          category: ExpenseGroupCategory;
          currency: string;
          is_archived: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          created_by: string;
          name: string;
          description?: string | null;
          category?: ExpenseGroupCategory;
          currency?: string;
          is_archived?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          created_by?: string;
          name?: string;
          description?: string | null;
          category?: ExpenseGroupCategory;
          currency?: string;
          is_archived?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      expense_group_members: {
        Row: {
          id: string;
          group_id: string;
          added_by: string;
          linked_user_id: string | null;
          display_name: string;
          email: string | null;
          is_self: boolean;
          created_at: string;
        };
        Insert: {
          id?: string;
          group_id: string;
          added_by: string;
          linked_user_id?: string | null;
          display_name: string;
          email?: string | null;
          is_self?: boolean;
          created_at?: string;
        };
        Update: {
          id?: string;
          group_id?: string;
          added_by?: string;
          linked_user_id?: string | null;
          display_name?: string;
          email?: string | null;
          is_self?: boolean;
          created_at?: string;
        };
        Relationships: [];
      };
      expenses: {
        Row: {
          id: string;
          created_by: string;
          group_id: string | null;
          title: string;
          category: ExpenseCategory;
          currency: string;
          amount_cents: number;
          split_type: ExpenseSplitType;
          paid_by_member_id: string | null;
          paid_by_name: string;
          expense_date: string;
          notes: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          created_by: string;
          group_id?: string | null;
          title: string;
          category?: ExpenseCategory;
          currency?: string;
          amount_cents: number;
          split_type?: ExpenseSplitType;
          paid_by_member_id?: string | null;
          paid_by_name: string;
          expense_date: string;
          notes?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          created_by?: string;
          group_id?: string | null;
          title?: string;
          category?: ExpenseCategory;
          currency?: string;
          amount_cents?: number;
          split_type?: ExpenseSplitType;
          paid_by_member_id?: string | null;
          paid_by_name?: string;
          expense_date?: string;
          notes?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      expense_splits: {
        Row: {
          id: string;
          expense_id: string;
          user_id: string;
          member_id: string | null;
          participant_name: string;
          share_cents: number;
          percentage: number | null;
        };
        Insert: {
          id?: string;
          expense_id: string;
          user_id: string;
          member_id?: string | null;
          participant_name: string;
          share_cents: number;
          percentage?: number | null;
        };
        Update: {
          id?: string;
          expense_id?: string;
          user_id?: string;
          member_id?: string | null;
          participant_name?: string;
          share_cents?: number;
          percentage?: number | null;
        };
        Relationships: [];
      };
      expense_settlements: {
        Row: {
          id: string;
          created_by: string;
          group_id: string | null;
          from_name: string;
          to_name: string;
          from_member_id: string | null;
          to_member_id: string | null;
          amount_cents: number;
          currency: string;
          settled_date: string;
          note: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          created_by: string;
          group_id?: string | null;
          from_name: string;
          to_name: string;
          from_member_id?: string | null;
          to_member_id?: string | null;
          amount_cents: number;
          currency?: string;
          settled_date: string;
          note?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          created_by?: string;
          group_id?: string | null;
          from_name?: string;
          to_name?: string;
          from_member_id?: string | null;
          to_member_id?: string | null;
          amount_cents?: number;
          currency?: string;
          settled_date?: string;
          note?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
      expense_friend_requests: {
        Row: {
          id: string;
          sender_id: string;
          sender_name: string;
          sender_email: string | null;
          recipient_id: string | null;
          recipient_email: string;
          recipient_name: string | null;
          group_id: string | null;
          status: 'pending' | 'accepted' | 'declined';
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          sender_id: string;
          sender_name?: string;
          sender_email?: string | null;
          recipient_id?: string | null;
          recipient_email: string;
          recipient_name?: string | null;
          group_id?: string | null;
          status?: 'pending' | 'accepted' | 'declined';
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          sender_id?: string;
          sender_name?: string;
          sender_email?: string | null;
          recipient_id?: string | null;
          recipient_email?: string;
          recipient_name?: string | null;
          group_id?: string | null;
          status?: 'pending' | 'accepted' | 'declined';
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      private_chat_threads: {
        Row: {
          id: string;
          requester_id: string;
          recipient_id: string;
          requester_name: string;
          requester_email: string | null;
          recipient_name: string;
          recipient_email: string | null;
          status: 'pending' | 'accepted' | 'declined';
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          requester_id: string;
          recipient_id: string;
          requester_name?: string;
          requester_email?: string | null;
          recipient_name?: string;
          recipient_email?: string | null;
          status?: 'pending' | 'accepted' | 'declined';
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          requester_id?: string;
          recipient_id?: string;
          requester_name?: string;
          requester_email?: string | null;
          recipient_name?: string;
          recipient_email?: string | null;
          status?: 'pending' | 'accepted' | 'declined';
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      private_chat_messages: {
        Row: {
          id: string;
          thread_id: string;
          sender_id: string;
          body: string;
          created_at: string;
          expires_at: string;
        };
        Insert: {
          id?: string;
          thread_id: string;
          sender_id: string;
          body: string;
          created_at?: string;
          expires_at?: string;
        };
        Update: {
          id?: string;
          thread_id?: string;
          sender_id?: string;
          body?: string;
          created_at?: string;
          expires_at?: string;
        };
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: {
      get_period_analytics: {
        Args: {
          p_start_date: string;
          p_end_date: string;
        };
        Returns: unknown;
      };
      accept_expense_friend_request: {
        Args: {
          p_request_id: string;
        };
        Returns: Database['public']['Tables']['expense_friend_requests']['Row'];
      };
      decline_expense_friend_request: {
        Args: {
          p_request_id: string;
        };
        Returns: Database['public']['Tables']['expense_friend_requests']['Row'];
      };
      search_user_by_email: {
        Args: {
          p_email: string;
        };
        Returns: Array<{
          user_id: string;
          email: string;
          display_name: string;
        }>;
      };
      respond_private_chat_request: {
        Args: {
          p_thread_id: string;
          p_accept: boolean;
        };
        Returns: Database['public']['Tables']['private_chat_threads']['Row'];
      };
      purge_expired_private_chats: {
        Args: Record<string, never>;
        Returns: number;
      };
      clear_private_chat_messages: {
        Args: {
          p_thread_id: string;
        };
        Returns: number;
      };
    };
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
}
