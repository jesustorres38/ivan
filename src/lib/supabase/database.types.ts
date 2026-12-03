export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type Database = {
  public: {
    Tables: {
      clients: {
        Row: {
          created_at: string;
          email: string | null;
          goal: string | null;
          id: string;
          level: Database["public"]["Enums"]["client_level"];
          name: string;
          start_date: string;
          status: Database["public"]["Enums"]["client_status"];
          trainer_id: string;
          updated_at: string;
          user_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          email?: string | null;
          goal?: string | null;
          id?: string;
          level?: Database["public"]["Enums"]["client_level"];
          name: string;
          start_date?: string;
          status?: Database["public"]["Enums"]["client_status"];
          trainer_id: string;
          updated_at?: string;
          user_id?: string | null;
        };
        Update: {
          created_at?: string;
          email?: string | null;
          goal?: string | null;
          id?: string;
          level?: Database["public"]["Enums"]["client_level"];
          name?: string;
          start_date?: string;
          status?: Database["public"]["Enums"]["client_status"];
          trainer_id?: string;
          updated_at?: string;
          user_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "clients_trainer_id_fkey";
            columns: ["trainer_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "clients_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: true;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      invitations: {
        Row: {
          client_id: string | null;
          created_at: string;
          email: string;
          expires_at: string;
          id: string;
          status: Database["public"]["Enums"]["invitation_status"];
          token_hash: string;
          type: Database["public"]["Enums"]["invitation_type"];
          used_at: string | null;
          user_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          client_id?: string | null;
          created_at?: string;
          email: string;
          expires_at: string;
          id?: string;
          status?: Database["public"]["Enums"]["invitation_status"];
          token_hash: string;
          type: Database["public"]["Enums"]["invitation_type"];
          used_at?: string | null;
          user_id?: string | null;
        };
        Update: {
          client_id?: string | null;
          created_at?: string;
          email?: string;
          expires_at?: string;
          id?: string;
          status?: Database["public"]["Enums"]["invitation_status"];
          token_hash?: string;
          type?: Database["public"]["Enums"]["invitation_type"];
          used_at?: string | null;
          user_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "invitations_client_id_fkey";
            columns: ["client_id"];
            isOneToOne: false;
            referencedRelation: "clients";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "invitations_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      notes: {
        Row: {
          body: string;
          client_id: string;
          created_at: string;
          id: string;
          session_id: string | null;
          trainer_id: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          body: string;
          client_id: string;
          created_at?: string;
          id?: string;
          session_id?: string | null;
          trainer_id: string;
          updated_at?: string;
        };
        Update: {
          body?: string;
          client_id?: string;
          created_at?: string;
          id?: string;
          session_id?: string | null;
          trainer_id?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "notes_client_id_trainer_id_fkey";
            columns: ["client_id", "trainer_id"];
            isOneToOne: false;
            referencedRelation: "clients";
            referencedColumns: ["id", "trainer_id"];
          },
          {
            foreignKeyName: "notes_session_id_client_id_fkey";
            columns: ["session_id", "client_id"];
            isOneToOne: false;
            referencedRelation: "training_sessions";
            referencedColumns: ["id", "client_id"];
          },
        ];
      };
      profiles: {
        Row: {
          created_at: string;
          display_name: string;
          id: string;
          locale: string;
          role: Database["public"]["Enums"]["user_role"];
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          display_name: string;
          id: string;
          locale?: string;
          role: Database["public"]["Enums"]["user_role"];
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          display_name?: string;
          id?: string;
          locale?: string;
          role?: Database["public"]["Enums"]["user_role"];
          updated_at?: string;
        };
        Relationships: [];
      };
      training_sessions: {
        Row: {
          client_id: string;
          created_at: string;
          date: string;
          duration_min: number;
          id: string;
          intensity: number | null;
          objective: string | null;
          to_improve: string | null;
          trainer_id: string;
          type: Database["public"]["Enums"]["session_type"];
          updated_at: string;
          went_well: string | null;
        };
        ComputedFields: never;
        Insert: {
          client_id: string;
          created_at?: string;
          date: string;
          duration_min: number;
          id?: string;
          intensity?: number | null;
          objective?: string | null;
          to_improve?: string | null;
          trainer_id: string;
          type: Database["public"]["Enums"]["session_type"];
          updated_at?: string;
          went_well?: string | null;
        };
        Update: {
          client_id?: string;
          created_at?: string;
          date?: string;
          duration_min?: number;
          id?: string;
          intensity?: number | null;
          objective?: string | null;
          to_improve?: string | null;
          trainer_id?: string;
          type?: Database["public"]["Enums"]["session_type"];
          updated_at?: string;
          went_well?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "training_sessions_client_id_trainer_id_fkey";
            columns: ["client_id", "trainer_id"];
            isOneToOne: false;
            referencedRelation: "clients";
            referencedColumns: ["id", "trainer_id"];
          },
        ];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      [_ in never]: never;
    };
    Enums: {
      client_level: "beginner" | "intermediate" | "advanced";
      client_status: "active" | "archived";
      invitation_status: "pending" | "used" | "revoked";
      invitation_type: "invite" | "recovery";
      session_type:
        "technique" | "sparring" | "physical" | "bag_mitts" | "other";
      user_role: "admin" | "trainer" | "client";
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">;

type DefaultSchema = DatabaseWithoutInternals[Extract<
  keyof Database,
  "public"
>];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    keyof DefaultSchema["Enums"] | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  public: {
    Enums: {
      client_level: ["beginner", "intermediate", "advanced"],
      client_status: ["active", "archived"],
      invitation_status: ["pending", "used", "revoked"],
      invitation_type: ["invite", "recovery"],
      session_type: ["technique", "sparring", "physical", "bag_mitts", "other"],
      user_role: ["admin", "trainer", "client"],
    },
  },
} as const;
