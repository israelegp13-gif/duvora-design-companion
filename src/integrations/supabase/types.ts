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
      account_adjustments: {
        Row: {
          account_id: string
          couple_id: string
          created_at: string
          delta_cents: number
          id: string
          reason: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          account_id: string
          couple_id: string
          created_at?: string
          delta_cents: number
          id?: string
          reason?: string
          user_id?: string
        }
        Update: {
          account_id?: string
          couple_id?: string
          created_at?: string
          delta_cents?: number
          id?: string
          reason?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "account_adjustments_account_id_fkey"
            columns: ["account_id"]
            isOneToOne: false
            referencedRelation: "bank_accounts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "account_adjustments_couple_id_fkey"
            columns: ["couple_id"]
            isOneToOne: false
            referencedRelation: "couples"
            referencedColumns: ["id"]
          },
        ]
      }
      account_transfers: {
        Row: {
          amount_cents: number
          couple_id: string
          created_at: string
          description: string
          from_account_id: string
          id: string
          to_account_id: string
          transfer_date: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount_cents: number
          couple_id: string
          created_at?: string
          description?: string
          from_account_id: string
          id?: string
          to_account_id: string
          transfer_date: string
          user_id?: string
        }
        Update: {
          amount_cents?: number
          couple_id?: string
          created_at?: string
          description?: string
          from_account_id?: string
          id?: string
          to_account_id?: string
          transfer_date?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "account_transfers_couple_id_fkey"
            columns: ["couple_id"]
            isOneToOne: false
            referencedRelation: "couples"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "account_transfers_from_account_id_fkey"
            columns: ["from_account_id"]
            isOneToOne: false
            referencedRelation: "bank_accounts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "account_transfers_to_account_id_fkey"
            columns: ["to_account_id"]
            isOneToOne: false
            referencedRelation: "bank_accounts"
            referencedColumns: ["id"]
          },
        ]
      }
      alignment_meetings: {
        Row: {
          couple_id: string
          created_by: string
          meeting_date: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          couple_id: string
          created_by: string
          meeting_date: string
          updated_at?: string
        }
        Update: {
          couple_id?: string
          created_by?: string
          meeting_date?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "alignment_meetings_couple_id_fkey"
            columns: ["couple_id"]
            isOneToOne: true
            referencedRelation: "couples"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "alignment_meetings_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      aura_conversation_participants: {
        Row: {
          agreement: string
          answers: NonNullable<Json>
          completed_at: string | null
          conversation_id: string
          current_step: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          agreement?: string
          answers?: NonNullable<Json>
          completed_at?: string | null
          conversation_id: string
          current_step?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          agreement?: string
          answers?: NonNullable<Json>
          completed_at?: string | null
          conversation_id?: string
          current_step?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "aura_conversation_participants_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "aura_conversations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "aura_conversation_participants_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      aura_conversations: {
        Row: {
          audience: string
          completed_at: string | null
          context: NonNullable<Json>
          couple_id: string
          created_at: string
          created_by: string
          id: string
          message: string
          prompts: NonNullable<Json>
          status: string
          title: string
          topic: string
          trigger_key: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          audience: string
          completed_at?: string | null
          context?: NonNullable<Json>
          couple_id: string
          created_at?: string
          created_by: string
          id?: string
          message: string
          prompts: NonNullable<Json>
          status?: string
          title: string
          topic: string
          trigger_key: string
          updated_at?: string
        }
        Update: {
          audience?: string
          completed_at?: string | null
          context?: NonNullable<Json>
          couple_id?: string
          created_at?: string
          created_by?: string
          id?: string
          message?: string
          prompts?: NonNullable<Json>
          status?: string
          title?: string
          topic?: string
          trigger_key?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "aura_conversations_couple_id_fkey"
            columns: ["couple_id"]
            isOneToOne: false
            referencedRelation: "couples"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "aura_conversations_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      bank_accounts: {
        Row: {
          archived_at: string | null
          bank: string
          couple_id: string
          created_at: string
          created_by: string
          id: string
          initial_cents: number
          kind: string
          name: string
          owner_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          archived_at?: string | null
          bank: string
          couple_id: string
          created_at?: string
          created_by?: string
          id?: string
          initial_cents?: number
          kind: string
          name: string
          owner_id?: string | null
          updated_at?: string
        }
        Update: {
          archived_at?: string | null
          bank?: string
          couple_id?: string
          created_at?: string
          created_by?: string
          id?: string
          initial_cents?: number
          kind?: string
          name?: string
          owner_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "bank_accounts_couple_id_fkey"
            columns: ["couple_id"]
            isOneToOne: false
            referencedRelation: "couples"
            referencedColumns: ["id"]
          },
        ]
      }
      bank_statement_imports: {
        Row: {
          account_id: string
          bank_name: string
          closing_balance_cents: number
          couple_id: string
          created_at: string
          id: string
          period_end: string
          period_start: string
          statement_hash: string
          transaction_count: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          account_id: string
          bank_name: string
          closing_balance_cents: number
          couple_id: string
          created_at?: string
          id?: string
          period_end: string
          period_start: string
          statement_hash: string
          transaction_count?: number
          user_id?: string
        }
        Update: {
          account_id?: string
          bank_name?: string
          closing_balance_cents?: number
          couple_id?: string
          created_at?: string
          id?: string
          period_end?: string
          period_start?: string
          statement_hash?: string
          transaction_count?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "bank_statement_imports_account_id_fkey"
            columns: ["account_id"]
            isOneToOne: false
            referencedRelation: "bank_accounts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bank_statement_imports_couple_id_fkey"
            columns: ["couple_id"]
            isOneToOne: false
            referencedRelation: "couples"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bank_statement_imports_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      categories: {
        Row: {
          color: string
          couple_id: string | null
          created_at: string
          icon: string
          id: string
          name: string
          sort: number
          type: string
        }
        ComputedFields: never
        Insert: {
          color: string
          couple_id?: string | null
          created_at?: string
          icon: string
          id: string
          name: string
          sort?: number
          type: string
        }
        Update: {
          color?: string
          couple_id?: string | null
          created_at?: string
          icon?: string
          id?: string
          name?: string
          sort?: number
          type?: string
        }
        Relationships: [
          {
            foreignKeyName: "categories_couple_id_fkey"
            columns: ["couple_id"]
            isOneToOne: false
            referencedRelation: "couples"
            referencedColumns: ["id"]
          },
        ]
      }
      category_limits: {
        Row: {
          category_id: string
          couple_id: string
          limit_cents: number
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          category_id: string
          couple_id: string
          limit_cents: number
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          category_id?: string
          couple_id?: string
          limit_cents?: number
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "category_limits_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "category_limits_couple_id_fkey"
            columns: ["couple_id"]
            isOneToOne: false
            referencedRelation: "couples"
            referencedColumns: ["id"]
          },
        ]
      }
      couple_alignment: {
        Row: {
          answers: NonNullable<Json>
          completed_at: string | null
          consent_at: string | null
          current_step: string
          share_consent: boolean
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          answers?: NonNullable<Json>
          completed_at?: string | null
          consent_at?: string | null
          current_step?: string
          share_consent?: boolean
          updated_at?: string
          user_id: string
        }
        Update: {
          answers?: NonNullable<Json>
          completed_at?: string | null
          consent_at?: string | null
          current_step?: string
          share_consent?: boolean
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "couple_alignment_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      couple_members: {
        Row: {
          couple_id: string
          created_at: string
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          couple_id: string
          created_at?: string
          id?: string
          user_id: string
        }
        Update: {
          couple_id?: string
          created_at?: string
          id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "couple_members_couple_id_fkey"
            columns: ["couple_id"]
            isOneToOne: false
            referencedRelation: "couples"
            referencedColumns: ["id"]
          },
        ]
      }
      couples: {
        Row: {
          created_at: string
          id: string
          name: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          name?: string
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
        }
        Relationships: []
      }
      goal_contributions: {
        Row: {
          account_id: string | null
          amount_cents: number
          contribution_date: string
          couple_id: string
          created_at: string
          goal_id: string
          id: string
          note: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          account_id?: string | null
          amount_cents: number
          contribution_date?: string
          couple_id: string
          created_at?: string
          goal_id: string
          id?: string
          note?: string | null
          user_id: string
        }
        Update: {
          account_id?: string | null
          amount_cents?: number
          contribution_date?: string
          couple_id?: string
          created_at?: string
          goal_id?: string
          id?: string
          note?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "goal_contributions_account_id_fkey"
            columns: ["account_id"]
            isOneToOne: false
            referencedRelation: "bank_accounts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "goal_contributions_couple_id_fkey"
            columns: ["couple_id"]
            isOneToOne: false
            referencedRelation: "couples"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "goal_contributions_goal_id_fkey"
            columns: ["goal_id"]
            isOneToOne: false
            referencedRelation: "goals"
            referencedColumns: ["id"]
          },
        ]
      }
      goals: {
        Row: {
          completed_at: string | null
          couple_id: string
          created_at: string
          created_by: string
          current_cents: number
          icon: string
          id: string
          name: string
          owner_id: string | null
          scope: string
          target_cents: number
          target_date: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          completed_at?: string | null
          couple_id: string
          created_at?: string
          created_by: string
          current_cents?: number
          icon?: string
          id?: string
          name: string
          owner_id?: string | null
          scope: string
          target_cents: number
          target_date?: string | null
          updated_at?: string
        }
        Update: {
          completed_at?: string | null
          couple_id?: string
          created_at?: string
          created_by?: string
          current_cents?: number
          icon?: string
          id?: string
          name?: string
          owner_id?: string | null
          scope?: string
          target_cents?: number
          target_date?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "goals_couple_id_fkey"
            columns: ["couple_id"]
            isOneToOne: false
            referencedRelation: "couples"
            referencedColumns: ["id"]
          },
        ]
      }
      invitations: {
        Row: {
          accepted_at: string | null
          accepted_by: string | null
          couple_id: string
          created_at: string
          created_by: string
          expires_at: string
          id: string
          invitation_code: string
          status: string
        }
        ComputedFields: never
        Insert: {
          accepted_at?: string | null
          accepted_by?: string | null
          couple_id: string
          created_at?: string
          created_by: string
          expires_at?: string
          id?: string
          invitation_code: string
          status?: string
        }
        Update: {
          accepted_at?: string | null
          accepted_by?: string | null
          couple_id?: string
          created_at?: string
          created_by?: string
          expires_at?: string
          id?: string
          invitation_code?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "invitations_couple_id_fkey"
            columns: ["couple_id"]
            isOneToOne: false
            referencedRelation: "couples"
            referencedColumns: ["id"]
          },
        ]
      }
      notifications: {
        Row: {
          couple_id: string | null
          created_at: string
          id: string
          is_read: boolean
          message: string
          recipient_id: string
          related_entity_id: string | null
          related_entity_type: string | null
          sender_id: string | null
          title: string
          type: string
        }
        ComputedFields: never
        Insert: {
          couple_id?: string | null
          created_at?: string
          id?: string
          is_read?: boolean
          message: string
          recipient_id: string
          related_entity_id?: string | null
          related_entity_type?: string | null
          sender_id?: string | null
          title: string
          type: string
        }
        Update: {
          couple_id?: string | null
          created_at?: string
          id?: string
          is_read?: boolean
          message?: string
          recipient_id?: string
          related_entity_id?: string | null
          related_entity_type?: string | null
          sender_id?: string | null
          title?: string
          type?: string
        }
        Relationships: [
          {
            foreignKeyName: "notifications_aura_conversation_fkey"
            columns: ["related_entity_id"]
            isOneToOne: false
            referencedRelation: "aura_conversations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notifications_couple_id_fkey"
            columns: ["couple_id"]
            isOneToOne: false
            referencedRelation: "couples"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          avatar_url: string | null
          created_at: string
          email: string | null
          id: string
          name: string
          notify_enabled: boolean
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          created_at?: string
          email?: string | null
          id: string
          name?: string
          notify_enabled?: boolean
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          email?: string | null
          id?: string
          name?: string
          notify_enabled?: boolean
        }
        Relationships: []
      }
      recurrence_exceptions: {
        Row: {
          action: string
          couple_id: string
          created_at: string
          id: string
          moved_to_date: string | null
          occurrence_date: string
          transaction_id: string
        }
        ComputedFields: never
        Insert: {
          action: string
          couple_id: string
          created_at?: string
          id?: string
          moved_to_date?: string | null
          occurrence_date: string
          transaction_id: string
        }
        Update: {
          action?: string
          couple_id?: string
          created_at?: string
          id?: string
          moved_to_date?: string | null
          occurrence_date?: string
          transaction_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "recurrence_exceptions_couple_id_fkey"
            columns: ["couple_id"]
            isOneToOne: false
            referencedRelation: "couples"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "recurrence_exceptions_transaction_id_fkey"
            columns: ["transaction_id"]
            isOneToOne: false
            referencedRelation: "transactions"
            referencedColumns: ["id"]
          },
        ]
      }
      recurrence_occurrence_overrides: {
        Row: {
          account_id: string | null
          amount_cents: number
          category_id: string
          couple_id: string
          description: string
          id: string
          notes: string
          occurrence_date: string
          paid: boolean
          transaction_id: string
          type: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          account_id?: string | null
          amount_cents: number
          category_id: string
          couple_id: string
          description?: string
          id?: string
          notes?: string
          occurrence_date: string
          paid?: boolean
          transaction_id: string
          type: string
          updated_at?: string
        }
        Update: {
          account_id?: string | null
          amount_cents?: number
          category_id?: string
          couple_id?: string
          description?: string
          id?: string
          notes?: string
          occurrence_date?: string
          paid?: boolean
          transaction_id?: string
          type?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "recurrence_occurrence_overrides_account_id_fkey"
            columns: ["account_id"]
            isOneToOne: false
            referencedRelation: "bank_accounts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "recurrence_occurrence_overrides_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "recurrence_occurrence_overrides_couple_id_fkey"
            columns: ["couple_id"]
            isOneToOne: false
            referencedRelation: "couples"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "recurrence_occurrence_overrides_transaction_id_fkey"
            columns: ["transaction_id"]
            isOneToOne: false
            referencedRelation: "transactions"
            referencedColumns: ["id"]
          },
        ]
      }
      transactions: {
        Row: {
          account_id: string | null
          amount_cents: number
          category_id: string
          couple_id: string
          created_at: string
          description: string
          id: string
          installment_group_id: string | null
          installment_number: number | null
          installment_total: number | null
          is_recurring: boolean
          notes: string
          paid: boolean
          recurrence_type: string | null
          statement_fingerprint: string | null
          statement_import_id: string | null
          transaction_date: string
          type: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          account_id?: string | null
          amount_cents: number
          category_id: string
          couple_id: string
          created_at?: string
          description?: string
          id?: string
          installment_group_id?: string | null
          installment_number?: number | null
          installment_total?: number | null
          is_recurring?: boolean
          notes?: string
          paid?: boolean
          recurrence_type?: string | null
          statement_fingerprint?: string | null
          statement_import_id?: string | null
          transaction_date: string
          type: string
          updated_at?: string
          user_id: string
        }
        Update: {
          account_id?: string | null
          amount_cents?: number
          category_id?: string
          couple_id?: string
          created_at?: string
          description?: string
          id?: string
          installment_group_id?: string | null
          installment_number?: number | null
          installment_total?: number | null
          is_recurring?: boolean
          notes?: string
          paid?: boolean
          recurrence_type?: string | null
          statement_fingerprint?: string | null
          statement_import_id?: string | null
          transaction_date?: string
          type?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "transactions_account_id_fkey"
            columns: ["account_id"]
            isOneToOne: false
            referencedRelation: "bank_accounts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transactions_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transactions_couple_id_fkey"
            columns: ["couple_id"]
            isOneToOne: false
            referencedRelation: "couples"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transactions_statement_import_fkey"
            columns: ["statement_import_id"]
            isOneToOne: false
            referencedRelation: "bank_statement_imports"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      accept_invitation: { Args: { _code: string }; Returns: string }
      contribute_to_goal: {
        Args: {
          p_account_id: string
          p_amount_cents: number
          p_contribution_date?: string
          p_goal_id: string
          p_note?: string
        }
        Returns: {
          completed_at: string | null
          couple_id: string
          created_at: string
          created_by: string
          current_cents: number
          icon: string
          id: string
          name: string
          owner_id: string | null
          scope: string
          target_cents: number
          target_date: string | null
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "goals"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      couple_alignment_comparison: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      create_account_transfer: {
        Args: {
          p_amount_cents: number
          p_description?: string
          p_from_account_id: string
          p_to_account_id: string
        }
        Returns: string
      }
      create_aura_conversation: {
        Args: {
          p_audience: string
          p_context?: Json
          p_message: string
          p_prompts: Json
          p_title: string
          p_topic: string
          p_trigger_key: string
        }
        Returns: string
      }
      create_couple_category: {
        Args: {
          p_color: string
          p_icon: string
          p_id: string
          p_limit_cents?: number
          p_name: string
          p_type: string
        }
        Returns: {
          color: string
          couple_id: string | null
          created_at: string
          icon: string
          id: string
          name: string
          sort: number
          type: string
        }
        SetofOptions: {
          from: "*"
          to: "categories"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      create_goal_with_initial_contribution: {
        Args: {
          p_account_id?: string
          p_current_cents: number
          p_icon: string
          p_name: string
          p_scope: string
          p_target_cents: number
          p_target_date?: string
        }
        Returns: {
          completed_at: string | null
          couple_id: string
          created_at: string
          created_by: string
          current_cents: number
          icon: string
          id: string
          name: string
          owner_id: string | null
          scope: string
          target_cents: number
          target_date: string | null
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "goals"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      create_invitation: { Args: Record<PropertyKey, never>; Returns: string }
      disconnect_partner: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      ensure_couple: { Args: Record<PropertyKey, never>; Returns: string }
      fmt_brl: { Args: { c: number }; Returns: string }
      get_invitation: {
        Args: { _code: string }
        Returns: {
          inviter_avatar: string
          inviter_name: string
          reason: string
          valid: boolean
        }[]
      }
      import_bank_statement: {
        Args: {
          p_account_id: string
          p_bank_name: string
          p_closing_balance_cents: number
          p_period_end: string
          p_period_start: string
          p_statement_hash: string
          p_transactions: Json
        }
        Returns: Json
      }
      my_couple_id: { Args: Record<PropertyKey, never>; Returns: string }
      notify_partner: {
        Args: {
          _couple: string
          _msg: string
          _sender: string
          _title: string
          _type: string
        }
        Returns: undefined
      }
      save_aura_conversation_progress: {
        Args: {
          p_agreement?: string
          p_answers: Json
          p_completed?: boolean
          p_conversation_id: string
          p_current_step: number
        }
        Returns: undefined
      }
      schedule_alignment_meeting: { Args: { p_date: string }; Returns: string }
    }
    Enums: {
      [_ in never]: never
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
    Enums: {},
  },
} as const
