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
    PostgrestVersion: "17.1"
  }
  public: {
    Tables: {
      access_invites: {
        Row: {
          created_at: string
          email: string
          role: Database["public"]["Enums"]["app_role"]
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          role?: Database["public"]["Enums"]["app_role"]
        }
        Update: {
          created_at?: string
          email?: string
          role?: Database["public"]["Enums"]["app_role"]
        }
        Relationships: []
      }
      employees: {
        Row: {
          active: boolean
          end_time: string
          id: string
          initial_pattern: string
          job: string
          lunch_time: string
          name: string
          regime: string
          rules: NonNullable<Json>
          sector: string
          start_time: string
          vacancy: boolean
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          end_time?: string
          id?: string
          initial_pattern?: string
          job: string
          lunch_time?: string
          name: string
          regime?: string
          rules?: NonNullable<Json>
          sector: string
          start_time?: string
          vacancy?: boolean
        }
        Update: {
          active?: boolean
          end_time?: string
          id?: string
          initial_pattern?: string
          job?: string
          lunch_time?: string
          name?: string
          regime?: string
          rules?: NonNullable<Json>
          sector?: string
          start_time?: string
          vacancy?: boolean
        }
        Relationships: []
      }
      entries: {
        Row: {
          amount: number
          category: string
          created_at: string
          created_by: string
          date: string
          days: number
          declaration_hours: number
          declaration_outcome: string
          employee_id: string | null
          end_date: string | null
          id: string
          notes: string
          quantity_kg: number
          review: string
        }
        ComputedFields: never
        Insert: {
          amount?: number
          category: string
          created_at?: string
          created_by?: string
          date: string
          days?: number
          declaration_hours?: number
          declaration_outcome?: string
          employee_id?: string | null
          end_date?: string | null
          id?: string
          notes?: string
          quantity_kg?: number
          review?: string
        }
        Update: {
          amount?: number
          category?: string
          created_at?: string
          created_by?: string
          date?: string
          days?: number
          declaration_hours?: number
          declaration_outcome?: string
          employee_id?: string | null
          end_date?: string | null
          id?: string
          notes?: string
          quantity_kg?: number
          review?: string
        }
        Relationships: [
          {
            foreignKeyName: "entries_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["id"]
          },
        ]
      }
      internal_meals: {
        Row: {
          business: string
          created_at: string
          created_by: string
          date: string
          id: string
          quantity: number
          unit_value: number
        }
        ComputedFields: never
        Insert: {
          business: string
          created_at?: string
          created_by?: string
          date: string
          id?: string
          quantity: number
          unit_value?: number
        }
        Update: {
          business?: string
          created_at?: string
          created_by?: string
          date?: string
          id?: string
          quantity?: number
          unit_value?: number
        }
        Relationships: []
      }
      convenience_sales: {
        Row: {
          amount: number
          created_at: string
          created_by: string
          date: string
          id: string
          item: string
          notes: string
          quantity: number
        }
        ComputedFields: never
        Insert: {
          amount?: number
          created_at?: string
          created_by?: string
          date: string
          id?: string
          item: string
          notes?: string
          quantity?: number
        }
        Update: {
          amount?: number
          created_at?: string
          created_by?: string
          date?: string
          id?: string
          item?: string
          notes?: string
          quantity?: number
        }
        Relationships: []
      }
      schedule_events: {
        Row: {
          created_at: string
          created_by: string | null
          employee_ids: NonNullable<Json>
          event_date: string
          id: string
          min_workers: number
          notes: string
          schedule_id: string
          sector: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          employee_ids?: NonNullable<Json>
          event_date: string
          id?: string
          min_workers?: number
          notes?: string
          schedule_id: string
          sector: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          employee_ids?: NonNullable<Json>
          event_date?: string
          id?: string
          min_workers?: number
          notes?: string
          schedule_id?: string
          sector?: string
        }
        Relationships: [
          {
            foreignKeyName: "schedule_events_schedule_id_fkey"
            columns: ["schedule_id"]
            isOneToOne: false
            referencedRelation: "schedules"
            referencedColumns: ["id"]
          },
        ]
      }
      schedules: {
        Row: {
          cells: NonNullable<Json>
          created_at: string
          id: string
          month: string
          status: string
        }
        ComputedFields: never
        Insert: {
          cells?: NonNullable<Json>
          created_at?: string
          id?: string
          month: string
          status?: string
        }
        Update: {
          cells?: NonNullable<Json>
          created_at?: string
          id?: string
          month?: string
          status?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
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
      add_schedule_events: {
        Args: { _cells: Json; _events: Json; _schedule_id: string }
        Returns: undefined
      }
      claim_access: {
        Args: Record<PropertyKey, never>
        Returns: Database["public"]["Enums"]["app_role"]
      }
      create_schedule_draft: {
        Args: { _cells: Json; _events: Json; _month: string }
        Returns: string
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      set_shift: {
        Args: {
          day_index: number
          employee: string
          schedule_id: string
          shift: string
        }
        Returns: undefined
      }
    }
    Enums: {
      app_role: "manager" | "assistant"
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
      app_role: ["manager", "assistant"],
    },
  },
} as const
