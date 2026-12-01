export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.15"
  }
  public: {
    Tables: {
      alerts: {
        Row: {
          acknowledged_by: string | null
          category: string
          created_at: string
          detail: string
          endpoint: string | null
          evidence: NonNullable<Json>
          id: string
          is_demo: boolean
          occurred_at: string
          resolution_note: string | null
          resolved_by: string | null
          severity: Database["public"]["Enums"]["severity_level"]
          source_ip: string | null
          status: Database["public"]["Enums"]["alert_status"]
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          acknowledged_by?: string | null
          category: string
          created_at?: string
          detail?: string
          endpoint?: string | null
          evidence?: NonNullable<Json>
          id?: string
          is_demo?: boolean
          occurred_at?: string
          resolution_note?: string | null
          resolved_by?: string | null
          severity?: Database["public"]["Enums"]["severity_level"]
          source_ip?: string | null
          status?: Database["public"]["Enums"]["alert_status"]
          title: string
          updated_at?: string
        }
        Update: {
          acknowledged_by?: string | null
          category?: string
          created_at?: string
          detail?: string
          endpoint?: string | null
          evidence?: NonNullable<Json>
          id?: string
          is_demo?: boolean
          occurred_at?: string
          resolution_note?: string | null
          resolved_by?: string | null
          severity?: Database["public"]["Enums"]["severity_level"]
          source_ip?: string | null
          status?: Database["public"]["Enums"]["alert_status"]
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      api_requests: {
        Row: {
          anomaly_score: number
          created_at: string
          detector: string
          endpoint: string
          geo: string | null
          headers: NonNullable<Json>
          id: string
          ip: string
          is_demo: boolean
          metadata: NonNullable<Json>
          method: string
          occurred_at: string
          request_body: string | null
          response_time_ms: number
          status_code: number
          subject: string | null
          token_id: string | null
          token_valid: boolean | null
          user_agent: string | null
          verdict: Database["public"]["Enums"]["verdict_type"]
        }
        ComputedFields: never
        Insert: {
          anomaly_score?: number
          created_at?: string
          detector?: string
          endpoint: string
          geo?: string | null
          headers?: NonNullable<Json>
          id?: string
          ip: string
          is_demo?: boolean
          metadata?: NonNullable<Json>
          method: string
          occurred_at?: string
          request_body?: string | null
          response_time_ms?: number
          status_code: number
          subject?: string | null
          token_id?: string | null
          token_valid?: boolean | null
          user_agent?: string | null
          verdict?: Database["public"]["Enums"]["verdict_type"]
        }
        Update: {
          anomaly_score?: number
          created_at?: string
          detector?: string
          endpoint?: string
          geo?: string | null
          headers?: NonNullable<Json>
          id?: string
          ip?: string
          is_demo?: boolean
          metadata?: NonNullable<Json>
          method?: string
          occurred_at?: string
          request_body?: string | null
          response_time_ms?: number
          status_code?: number
          subject?: string | null
          token_id?: string | null
          token_valid?: boolean | null
          user_agent?: string | null
          verdict?: Database["public"]["Enums"]["verdict_type"]
        }
        Relationships: []
      }
      api_tokens: {
        Row: {
          created_at: string
          expires_at: string | null
          failures: number
          id: string
          ips: string[]
          is_demo: boolean
          issued_at: string
          last_seen_at: string | null
          state: Database["public"]["Enums"]["token_state"]
          subject: string | null
          token_id: string
          updated_at: string
          uses: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          expires_at?: string | null
          failures?: number
          id?: string
          ips?: string[]
          is_demo?: boolean
          issued_at?: string
          last_seen_at?: string | null
          state?: Database["public"]["Enums"]["token_state"]
          subject?: string | null
          token_id: string
          updated_at?: string
          uses?: number
        }
        Update: {
          created_at?: string
          expires_at?: string | null
          failures?: number
          id?: string
          ips?: string[]
          is_demo?: boolean
          issued_at?: string
          last_seen_at?: string | null
          state?: Database["public"]["Enums"]["token_state"]
          subject?: string | null
          token_id?: string
          updated_at?: string
          uses?: number
        }
        Relationships: []
      }
      audit_logs: {
        Row: {
          action: string
          actor_email: string | null
          actor_id: string | null
          created_at: string
          details: NonNullable<Json>
          id: string
          occurred_at: string
          target: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_email?: string | null
          actor_id?: string | null
          created_at?: string
          details?: NonNullable<Json>
          id?: string
          occurred_at?: string
          target?: string | null
        }
        Update: {
          action?: string
          actor_email?: string | null
          actor_id?: string | null
          created_at?: string
          details?: NonNullable<Json>
          id?: string
          occurred_at?: string
          target?: string | null
        }
        Relationships: []
      }
      blocked_ips: {
        Row: {
          active: boolean
          blocked_at: string
          created_at: string
          created_by: string | null
          expires_at: string | null
          geo: string | null
          hits: number
          id: string
          ip: string
          is_demo: boolean
          permanent: boolean
          reason: string
          source: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          blocked_at?: string
          created_at?: string
          created_by?: string | null
          expires_at?: string | null
          geo?: string | null
          hits?: number
          id?: string
          ip: string
          is_demo?: boolean
          permanent?: boolean
          reason: string
          source?: string
          updated_at?: string
        }
        Update: {
          active?: boolean
          blocked_at?: string
          created_at?: string
          created_by?: string | null
          expires_at?: string | null
          geo?: string | null
          hits?: number
          id?: string
          ip?: string
          is_demo?: boolean
          permanent?: boolean
          reason?: string
          source?: string
          updated_at?: string
        }
        Relationships: []
      }
      detection_settings: {
        Row: {
          active_model_id: string | null
          algorithm: string
          contamination: number
          created_at: string
          external_service_url: string | null
          features: string[]
          id: string
          last_evaluated_at: string | null
          last_trained_at: string | null
          ml_enabled: boolean
          ml_weight: number
          mode: string
          n_estimators: number
          notes: string | null
          sample_size: number
          score_threshold: number
          updated_at: string
          window_minutes: number
        }
        ComputedFields: never
        Insert: {
          active_model_id?: string | null
          algorithm?: string
          contamination?: number
          created_at?: string
          external_service_url?: string | null
          features?: string[]
          id?: string
          last_evaluated_at?: string | null
          last_trained_at?: string | null
          ml_enabled?: boolean
          ml_weight?: number
          mode?: string
          n_estimators?: number
          notes?: string | null
          sample_size?: number
          score_threshold?: number
          updated_at?: string
          window_minutes?: number
        }
        Update: {
          active_model_id?: string | null
          algorithm?: string
          contamination?: number
          created_at?: string
          external_service_url?: string | null
          features?: string[]
          id?: string
          last_evaluated_at?: string | null
          last_trained_at?: string | null
          ml_enabled?: boolean
          ml_weight?: number
          mode?: string
          n_estimators?: number
          notes?: string | null
          sample_size?: number
          score_threshold?: number
          updated_at?: string
          window_minutes?: number
        }
        Relationships: [
          {
            foreignKeyName: "detection_settings_active_model_id_fkey"
            columns: ["active_model_id"]
            isOneToOne: false
            referencedRelation: "ml_models"
            referencedColumns: ["id"]
          },
        ]
      }
      ingest_keys: {
        Row: {
          active: boolean
          created_at: string
          created_by: string | null
          events_received: number
          id: string
          key: string
          label: string
          last_used_at: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          created_by?: string | null
          events_received?: number
          id?: string
          key: string
          label?: string
          last_used_at?: string | null
          updated_at?: string
        }
        Update: {
          active?: boolean
          created_at?: string
          created_by?: string | null
          events_received?: number
          id?: string
          key?: string
          label?: string
          last_used_at?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      ml_models: {
        Row: {
          active: boolean
          algorithm: string
          contamination: number
          created_at: string
          feature_importance: NonNullable<Json>
          features: string[]
          id: string
          metrics: NonNullable<Json>
          model: NonNullable<Json>
          n_estimators: number
          sample_size: number
          score_cutoff: number
          trained_at: string
          trained_by: string | null
          training_ms: number
          training_samples: number
          version: number
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          algorithm?: string
          contamination?: number
          created_at?: string
          feature_importance?: NonNullable<Json>
          features?: string[]
          id?: string
          metrics?: NonNullable<Json>
          model?: NonNullable<Json>
          n_estimators?: number
          sample_size?: number
          score_cutoff?: number
          trained_at?: string
          trained_by?: string | null
          training_ms?: number
          training_samples?: number
          version: number
        }
        Update: {
          active?: boolean
          algorithm?: string
          contamination?: number
          created_at?: string
          feature_importance?: NonNullable<Json>
          features?: string[]
          id?: string
          metrics?: NonNullable<Json>
          model?: NonNullable<Json>
          n_estimators?: number
          sample_size?: number
          score_cutoff?: number
          trained_at?: string
          trained_by?: string | null
          training_ms?: number
          training_samples?: number
          version?: number
        }
        Relationships: []
      }
      profiles: {
        Row: {
          created_at: string
          email: string
          full_name: string | null
          id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          full_name?: string | null
          id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          email?: string
          full_name?: string | null
          id?: string
          updated_at?: string
        }
        Relationships: []
      }
      rate_limit_policies: {
        Row: {
          action: string
          block_minutes: number
          created_at: string
          enabled: boolean
          id: string
          per_day: number
          per_hour: number
          per_minute: number
          scope: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          action?: string
          block_minutes?: number
          created_at?: string
          enabled?: boolean
          id?: string
          per_day?: number
          per_hour?: number
          per_minute?: number
          scope: string
          updated_at?: string
        }
        Update: {
          action?: string
          block_minutes?: number
          created_at?: string
          enabled?: boolean
          id?: string
          per_day?: number
          per_hour?: number
          per_minute?: number
          scope?: string
          updated_at?: string
        }
        Relationships: []
      }
      security_logs: {
        Row: {
          actor: string | null
          actor_id: string | null
          channel: string
          created_at: string
          id: string
          ip: string | null
          is_demo: boolean
          message: string
          metadata: NonNullable<Json>
          occurred_at: string
          severity: Database["public"]["Enums"]["severity_level"]
        }
        ComputedFields: never
        Insert: {
          actor?: string | null
          actor_id?: string | null
          channel?: string
          created_at?: string
          id?: string
          ip?: string | null
          is_demo?: boolean
          message: string
          metadata?: NonNullable<Json>
          occurred_at?: string
          severity?: Database["public"]["Enums"]["severity_level"]
        }
        Update: {
          actor?: string | null
          actor_id?: string | null
          channel?: string
          created_at?: string
          id?: string
          ip?: string | null
          is_demo?: boolean
          message?: string
          metadata?: NonNullable<Json>
          occurred_at?: string
          severity?: Database["public"]["Enums"]["severity_level"]
        }
        Relationships: []
      }
      threats: {
        Row: {
          confidence: number
          created_at: string
          detector: string
          endpoint: string | null
          features: NonNullable<Json>
          id: string
          ip: string
          is_demo: boolean
          is_ml: boolean
          occurred_at: string
          reasons: string[]
          verdict: Database["public"]["Enums"]["verdict_type"]
        }
        ComputedFields: never
        Insert: {
          confidence?: number
          created_at?: string
          detector?: string
          endpoint?: string | null
          features?: NonNullable<Json>
          id?: string
          ip: string
          is_demo?: boolean
          is_ml?: boolean
          occurred_at?: string
          reasons?: string[]
          verdict?: Database["public"]["Enums"]["verdict_type"]
        }
        Update: {
          confidence?: number
          created_at?: string
          detector?: string
          endpoint?: string | null
          features?: NonNullable<Json>
          id?: string
          ip?: string
          is_demo?: boolean
          is_ml?: boolean
          occurred_at?: string
          reasons?: string[]
          verdict?: Database["public"]["Enums"]["verdict_type"]
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      dashboard_metrics: { Args: Record<PropertyKey, never>; Returns: Json }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_staff: { Args: { _user_id: string }; Returns: boolean }
      ml_model_summary: {
        Args: Record<PropertyKey, never>
        Returns: {
          active: boolean
          algorithm: string
          contamination: number
          feature_importance: Json
          features: string[]
          id: string
          metrics: Json
          n_estimators: number
          sample_size: number
          score_cutoff: number
          trained_at: string
          training_ms: number
          training_samples: number
          version: number
        }[]
      }
      ml_scoring_stats: { Args: Record<PropertyKey, never>; Returns: Json }
      request_rate: {
        Args: { _minutes?: number }
        Returns: {
          bucket: string
          errors: number
          requests: number
          suspicious: number
        }[]
      }
      status_distribution: {
        Args: Record<PropertyKey, never>
        Returns: {
          code: string
          count: number
        }[]
      }
      threat_categories: {
        Args: Record<PropertyKey, never>
        Returns: {
          name: string
          value: number
        }[]
      }
      top_clients: {
        Args: { _limit?: number }
        Returns: {
          geo: string
          ip: string
          max_score: number
          requests: number
          suspicious: number
        }[]
      }
      top_endpoints: {
        Args: { _limit?: number }
        Returns: {
          endpoint: string
          errors: number
          p95_ms: number
          requests: number
          suspicious: number
        }[]
      }
      traffic_by_hour: {
        Args: { _hours?: number }
        Returns: {
          blocked: number
          bucket: string
          errors: number
          requests: number
        }[]
      }
    }
    Enums: {
      alert_status: "open" | "acknowledged" | "resolved"
      app_role: "admin" | "analyst" | "user"
      severity_level: "low" | "medium" | "high" | "critical"
      token_state: "active" | "expired" | "revoked" | "blacklisted"
      verdict_type: "normal" | "suspicious"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      alert_status: ["open", "acknowledged", "resolved"],
      app_role: ["admin", "analyst", "user"],
      severity_level: ["low", "medium", "high", "critical"],
      token_state: ["active", "expired", "revoked", "blacklisted"],
      verdict_type: ["normal", "suspicious"],
    },
  },
} as const
