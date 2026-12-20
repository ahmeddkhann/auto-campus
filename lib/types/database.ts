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
      admissions: {
        Row: {
          address: string | null
          class_id: string
          date_of_birth: string | null
          documents: Json | null
          email: string | null
          father_name: string | null
          gender: string | null
          id: string
          mother_name: string | null
          phone: string | null
          previous_school: string | null
          rejection_reason: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          status: Database["public"]["Enums"]["admission_status"]
          student_name: string
          submitted_at: string
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          class_id: string
          date_of_birth?: string | null
          documents?: Json | null
          email?: string | null
          father_name?: string | null
          gender?: string | null
          id?: string
          mother_name?: string | null
          phone?: string | null
          previous_school?: string | null
          rejection_reason?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: Database["public"]["Enums"]["admission_status"]
          student_name: string
          submitted_at?: string
        }
        Update: {
          address?: string | null
          class_id?: string
          date_of_birth?: string | null
          documents?: Json | null
          email?: string | null
          father_name?: string | null
          gender?: string | null
          id?: string
          mother_name?: string | null
          phone?: string | null
          previous_school?: string | null
          rejection_reason?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: Database["public"]["Enums"]["admission_status"]
          student_name?: string
          submitted_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "admissions_class_id_fkey"
            columns: ["class_id"]
            isOneToOne: false
            referencedRelation: "classes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "admissions_reviewed_by_fkey"
            columns: ["reviewed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      ai_actions: {
        Row: {
          confirmed_at: string | null
          confirmed_by: string | null
          created_at: string
          error: string | null
          expires_at: string
          finished_at: string | null
          id: string
          input: Json
          preview: Json
          requested_by: string | null
          result: Json | null
          source: string
          status: string
          tool: string
        }
        ComputedFields: never
        Insert: {
          confirmed_at?: string | null
          confirmed_by?: string | null
          created_at?: string
          error?: string | null
          expires_at: string
          finished_at?: string | null
          id?: string
          input: Json
          preview?: Json
          requested_by?: string | null
          result?: Json | null
          source: string
          status?: string
          tool: string
        }
        Update: {
          confirmed_at?: string | null
          confirmed_by?: string | null
          created_at?: string
          error?: string | null
          expires_at?: string
          finished_at?: string | null
          id?: string
          input?: Json
          preview?: Json
          requested_by?: string | null
          result?: Json | null
          source?: string
          status?: string
          tool?: string
        }
        Relationships: [
          {
            foreignKeyName: "ai_actions_confirmed_by_fkey"
            columns: ["confirmed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ai_actions_requested_by_fkey"
            columns: ["requested_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      ai_provider_keys: {
        Row: {
          created_at: string
          encrypted_key: string
          last_four: string
          provider: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          encrypted_key: string
          last_four: string
          provider: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          created_at?: string
          encrypted_key?: string
          last_four?: string
          provider?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "ai_provider_keys_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      ai_settings: {
        Row: {
          admin_chat_enabled: boolean
          chatbot_enabled: boolean
          chatbot_webhook: string | null
          daily_limit_staff: number
          daily_limit_total: number
          daily_limit_visitor: number
          documents_enabled: boolean
          enabled: boolean
          id: string
          model_level: string
          n8n_webhook_url: string | null
          provider: string | null
          recommendations_enabled: boolean
          recommendations_webhook: string | null
          updated_at: string
          whatsapp_enabled: boolean
        }
        ComputedFields: never
        Insert: {
          admin_chat_enabled?: boolean
          chatbot_enabled?: boolean
          chatbot_webhook?: string | null
          daily_limit_staff?: number
          daily_limit_total?: number
          daily_limit_visitor?: number
          documents_enabled?: boolean
          enabled?: boolean
          id?: string
          model_level?: string
          n8n_webhook_url?: string | null
          provider?: string | null
          recommendations_enabled?: boolean
          recommendations_webhook?: string | null
          updated_at?: string
          whatsapp_enabled?: boolean
        }
        Update: {
          admin_chat_enabled?: boolean
          chatbot_enabled?: boolean
          chatbot_webhook?: string | null
          daily_limit_staff?: number
          daily_limit_total?: number
          daily_limit_visitor?: number
          documents_enabled?: boolean
          enabled?: boolean
          id?: string
          model_level?: string
          n8n_webhook_url?: string | null
          provider?: string | null
          recommendations_enabled?: boolean
          recommendations_webhook?: string | null
          updated_at?: string
          whatsapp_enabled?: boolean
        }
        Relationships: []
      }
      ai_usage: {
        Row: {
          cost_usd: number
          created_at: string
          feature: string
          id: string
          input_tokens: number
          model: string
          output_tokens: number
          provider: string
          user_id: string | null
          visitor_hash: string | null
        }
        ComputedFields: never
        Insert: {
          cost_usd?: number
          created_at?: string
          feature: string
          id?: string
          input_tokens?: number
          model: string
          output_tokens?: number
          provider: string
          user_id?: string | null
          visitor_hash?: string | null
        }
        Update: {
          cost_usd?: number
          created_at?: string
          feature?: string
          id?: string
          input_tokens?: number
          model?: string
          output_tokens?: number
          provider?: string
          user_id?: string | null
          visitor_hash?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "ai_usage_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      classes: {
        Row: {
          created_at: string
          id: string
          max_age: number | null
          min_age: number | null
          name: string
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          max_age?: number | null
          min_age?: number | null
          name: string
          sort_order: number
        }
        Update: {
          created_at?: string
          id?: string
          max_age?: number | null
          min_age?: number | null
          name?: string
          sort_order?: number
        }
        Relationships: []
      }
      document_pieces: {
        Row: {
          content: string
          content_hash: string
          document_id: string
          embedding: string | null
          id: number
          position: number
        }
        ComputedFields: never
        Insert: {
          content: string
          content_hash: string
          document_id: string
          embedding?: string | null
          id?: number
          position: number
        }
        Update: {
          content?: string
          content_hash?: string
          document_id?: string
          embedding?: string | null
          id?: number
          position?: number
        }
        Relationships: [
          {
            foreignKeyName: "document_pieces_document_id_fkey"
            columns: ["document_id"]
            isOneToOne: false
            referencedRelation: "school_documents"
            referencedColumns: ["id"]
          },
        ]
      }
      exam_marks: {
        Row: {
          created_at: string
          exam_id: string
          id: string
          obtained_marks: number
          student_id: string
          subject_id: string
          total_marks: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          exam_id: string
          id?: string
          obtained_marks: number
          student_id: string
          subject_id: string
          total_marks: number
        }
        Update: {
          created_at?: string
          exam_id?: string
          id?: string
          obtained_marks?: number
          student_id?: string
          subject_id?: string
          total_marks?: number
        }
        Relationships: [
          {
            foreignKeyName: "exam_marks_exam_id_fkey"
            columns: ["exam_id"]
            isOneToOne: false
            referencedRelation: "exams"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "exam_marks_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "exam_marks_subject_id_fkey"
            columns: ["subject_id"]
            isOneToOne: false
            referencedRelation: "subjects"
            referencedColumns: ["id"]
          },
        ]
      }
      exams: {
        Row: {
          academic_year: string | null
          created_at: string
          id: string
          section_id: string
          teacher_id: string
          title: string
        }
        ComputedFields: never
        Insert: {
          academic_year?: string | null
          created_at?: string
          id?: string
          section_id: string
          teacher_id: string
          title: string
        }
        Update: {
          academic_year?: string | null
          created_at?: string
          id?: string
          section_id?: string
          teacher_id?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "exams_section_id_fkey"
            columns: ["section_id"]
            isOneToOne: false
            referencedRelation: "sections"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "exams_teacher_id_fkey"
            columns: ["teacher_id"]
            isOneToOne: false
            referencedRelation: "teachers"
            referencedColumns: ["id"]
          },
        ]
      }
      fee_payments: {
        Row: {
          amount_paid: number
          created_at: string | null
          id: string
          payment_date: string
          received_by: string
          remarks: string | null
          student_fee_id: string
        }
        ComputedFields: never
        Insert: {
          amount_paid: number
          created_at?: string | null
          id?: string
          payment_date?: string
          received_by: string
          remarks?: string | null
          student_fee_id: string
        }
        Update: {
          amount_paid?: number
          created_at?: string | null
          id?: string
          payment_date?: string
          received_by?: string
          remarks?: string | null
          student_fee_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "fee_payments_received_by_fkey"
            columns: ["received_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fee_payments_student_fee_id_fkey"
            columns: ["student_fee_id"]
            isOneToOne: false
            referencedRelation: "student_fees"
            referencedColumns: ["id"]
          },
        ]
      }
      fee_structures: {
        Row: {
          academic_year: string
          amount: number
          class_id: string
          created_at: string | null
          fee_type: Database["public"]["Enums"]["fee_type"]
          id: string
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          academic_year: string
          amount: number
          class_id: string
          created_at?: string | null
          fee_type: Database["public"]["Enums"]["fee_type"]
          id?: string
          updated_at?: string | null
        }
        Update: {
          academic_year?: string
          amount?: number
          class_id?: string
          created_at?: string | null
          fee_type?: Database["public"]["Enums"]["fee_type"]
          id?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "fee_structures_class_id_fkey"
            columns: ["class_id"]
            isOneToOne: false
            referencedRelation: "classes"
            referencedColumns: ["id"]
          },
        ]
      }
      generated_papers: {
        Row: {
          created_at: string
          id: string
          questions: Json
          section_id: string | null
          source: string
          source_path: string | null
          subject_id: string | null
          teacher_id: string
          test_id: string | null
          title: string
          topic: string | null
          total_marks: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          questions?: Json
          section_id?: string | null
          source: string
          source_path?: string | null
          subject_id?: string | null
          teacher_id: string
          test_id?: string | null
          title: string
          topic?: string | null
          total_marks: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          questions?: Json
          section_id?: string | null
          source?: string
          source_path?: string | null
          subject_id?: string | null
          teacher_id?: string
          test_id?: string | null
          title?: string
          topic?: string | null
          total_marks?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "generated_papers_section_id_fkey"
            columns: ["section_id"]
            isOneToOne: false
            referencedRelation: "sections"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "generated_papers_subject_id_fkey"
            columns: ["subject_id"]
            isOneToOne: false
            referencedRelation: "subjects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "generated_papers_teacher_id_fkey"
            columns: ["teacher_id"]
            isOneToOne: false
            referencedRelation: "teachers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "generated_papers_test_id_fkey"
            columns: ["test_id"]
            isOneToOne: false
            referencedRelation: "tests"
            referencedColumns: ["id"]
          },
        ]
      }
      integration_keys: {
        Row: {
          created_at: string
          created_by: string | null
          key_hash: string
          last_four: string
          last_used_at: string | null
          name: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          key_hash: string
          last_four: string
          last_used_at?: string | null
          name: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          key_hash?: string
          last_four?: string
          last_used_at?: string | null
          name?: string
        }
        Relationships: [
          {
            foreignKeyName: "integration_keys_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      maintenance_costs: {
        Row: {
          amount: number
          category: string | null
          created_at: string | null
          description: string | null
          id: string
          month: number
          title: string
          updated_at: string | null
          year: number
        }
        ComputedFields: never
        Insert: {
          amount: number
          category?: string | null
          created_at?: string | null
          description?: string | null
          id?: string
          month: number
          title: string
          updated_at?: string | null
          year: number
        }
        Update: {
          amount?: number
          category?: string | null
          created_at?: string | null
          description?: string | null
          id?: string
          month?: number
          title?: string
          updated_at?: string | null
          year?: number
        }
        Relationships: []
      }
      otp_codes: {
        Row: {
          code: string
          created_at: string
          email: string
          expires_at: string
          id: string
          used: boolean
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string
          email: string
          expires_at: string
          id?: string
          used?: boolean
        }
        Update: {
          code?: string
          created_at?: string
          email?: string
          expires_at?: string
          id?: string
          used?: boolean
        }
        Relationships: []
      }
      parent_verifications: {
        Row: {
          attempts: number
          code_hash: string | null
          created_at: string
          expires_at: string
          id: string
          locked_until: string | null
          session_expires_at: string | null
          session_hash: string | null
          student_id: string | null
          verified_at: string | null
          visitor_hash: string
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          code_hash?: string | null
          created_at?: string
          expires_at: string
          id?: string
          locked_until?: string | null
          session_expires_at?: string | null
          session_hash?: string | null
          student_id?: string | null
          verified_at?: string | null
          visitor_hash: string
        }
        Update: {
          attempts?: number
          code_hash?: string | null
          created_at?: string
          expires_at?: string
          id?: string
          locked_until?: string | null
          session_expires_at?: string | null
          session_hash?: string | null
          student_id?: string | null
          verified_at?: string | null
          visitor_hash?: string
        }
        Relationships: [
          {
            foreignKeyName: "parent_verifications_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      principal: {
        Row: {
          avatar_url: string | null
          created_at: string | null
          email: string | null
          full_name: string
          id: string
          phone: string | null
          qualification: string | null
          salary: number
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          created_at?: string | null
          email?: string | null
          full_name: string
          id?: string
          phone?: string | null
          qualification?: string | null
          salary?: number
          updated_at?: string | null
        }
        Update: {
          avatar_url?: string | null
          created_at?: string | null
          email?: string | null
          full_name?: string
          id?: string
          phone?: string | null
          qualification?: string | null
          salary?: number
          updated_at?: string | null
        }
        Relationships: []
      }
      profiles: {
        Row: {
          avatar_url: string | null
          created_at: string
          email: string
          full_name: string
          id: string
          is_active: boolean
          phone: string | null
          role: Database["public"]["Enums"]["user_role"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          created_at?: string
          email: string
          full_name: string
          id: string
          is_active?: boolean
          phone?: string | null
          role: Database["public"]["Enums"]["user_role"]
          updated_at?: string
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          email?: string
          full_name?: string
          id?: string
          is_active?: boolean
          phone?: string | null
          role?: Database["public"]["Enums"]["user_role"]
          updated_at?: string
        }
        Relationships: []
      }
      salary_payments: {
        Row: {
          base_salary: number
          bonus: number
          created_at: string | null
          employee_id: string
          employee_type: string
          id: string
          month: number
          paid_at: string | null
          total_amount: number
          year: number
        }
        ComputedFields: never
        Insert: {
          base_salary: number
          bonus?: number
          created_at?: string | null
          employee_id: string
          employee_type: string
          id?: string
          month: number
          paid_at?: string | null
          total_amount: number
          year: number
        }
        Update: {
          base_salary?: number
          bonus?: number
          created_at?: string | null
          employee_id?: string
          employee_type?: string
          id?: string
          month?: number
          paid_at?: string | null
          total_amount?: number
          year?: number
        }
        Relationships: []
      }
      school_documents: {
        Row: {
          attempts: number
          audience: string
          created_at: string
          created_by: string | null
          deleted_at: string | null
          error: string | null
          file_hash: string | null
          file_name: string
          id: string
          locked_until: string | null
          next_try_at: string
          note: string | null
          pieces_done: number
          pieces_total: number
          ready_at: string | null
          replaces: string | null
          run_id: string | null
          size_bytes: number
          status: string
          title: string
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          audience?: string
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          error?: string | null
          file_hash?: string | null
          file_name: string
          id?: string
          locked_until?: string | null
          next_try_at?: string
          note?: string | null
          pieces_done?: number
          pieces_total?: number
          ready_at?: string | null
          replaces?: string | null
          run_id?: string | null
          size_bytes: number
          status?: string
          title: string
        }
        Update: {
          attempts?: number
          audience?: string
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          error?: string | null
          file_hash?: string | null
          file_name?: string
          id?: string
          locked_until?: string | null
          next_try_at?: string
          note?: string | null
          pieces_done?: number
          pieces_total?: number
          ready_at?: string | null
          replaces?: string | null
          run_id?: string | null
          size_bytes?: number
          status?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "school_documents_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "school_documents_replaces_fkey"
            columns: ["replaces"]
            isOneToOne: false
            referencedRelation: "school_documents"
            referencedColumns: ["id"]
          },
        ]
      }
      section_head_teachers: {
        Row: {
          appointed_by: string
          created_at: string | null
          duration: string | null
          expires_at: string | null
          id: string
          section_id: string
          teacher_id: string
          type: Database["public"]["Enums"]["head_teacher_type"]
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          appointed_by: string
          created_at?: string | null
          duration?: string | null
          expires_at?: string | null
          id?: string
          section_id: string
          teacher_id: string
          type?: Database["public"]["Enums"]["head_teacher_type"]
          updated_at?: string | null
        }
        Update: {
          appointed_by?: string
          created_at?: string | null
          duration?: string | null
          expires_at?: string | null
          id?: string
          section_id?: string
          teacher_id?: string
          type?: Database["public"]["Enums"]["head_teacher_type"]
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "section_head_teachers_appointed_by_fkey"
            columns: ["appointed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "section_head_teachers_section_id_fkey"
            columns: ["section_id"]
            isOneToOne: false
            referencedRelation: "sections"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "section_head_teachers_teacher_id_fkey"
            columns: ["teacher_id"]
            isOneToOne: false
            referencedRelation: "teachers"
            referencedColumns: ["id"]
          },
        ]
      }
      section_subjects: {
        Row: {
          created_at: string
          id: string
          section_id: string
          subject_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          section_id: string
          subject_id: string
        }
        Update: {
          created_at?: string
          id?: string
          section_id?: string
          subject_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "section_subjects_section_id_fkey"
            columns: ["section_id"]
            isOneToOne: false
            referencedRelation: "sections"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "section_subjects_subject_id_fkey"
            columns: ["subject_id"]
            isOneToOne: false
            referencedRelation: "subjects"
            referencedColumns: ["id"]
          },
        ]
      }
      sections: {
        Row: {
          capacity: number | null
          class_id: string
          created_at: string
          id: string
          name: string
        }
        ComputedFields: never
        Insert: {
          capacity?: number | null
          class_id: string
          created_at?: string
          id?: string
          name: string
        }
        Update: {
          capacity?: number | null
          class_id?: string
          created_at?: string
          id?: string
          name?: string
        }
        Relationships: [
          {
            foreignKeyName: "sections_class_id_fkey"
            columns: ["class_id"]
            isOneToOne: false
            referencedRelation: "classes"
            referencedColumns: ["id"]
          },
        ]
      }
      site_settings: {
        Row: {
          about_text: string | null
          accent_color: string
          address: string | null
          contact_email: string | null
          contact_phone: string | null
          custom_sections: NonNullable<Json>
          hero_image_url: string | null
          id: string
          logo_url: string | null
          meta_data: NonNullable<Json>
          primary_color: string
          school_name: string
          secondary_color: string
          social_links: NonNullable<Json>
          tagline: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          about_text?: string | null
          accent_color?: string
          address?: string | null
          contact_email?: string | null
          contact_phone?: string | null
          custom_sections?: NonNullable<Json>
          hero_image_url?: string | null
          id?: string
          logo_url?: string | null
          meta_data?: NonNullable<Json>
          primary_color?: string
          school_name?: string
          secondary_color?: string
          social_links?: NonNullable<Json>
          tagline?: string | null
          updated_at?: string
        }
        Update: {
          about_text?: string | null
          accent_color?: string
          address?: string | null
          contact_email?: string | null
          contact_phone?: string | null
          custom_sections?: NonNullable<Json>
          hero_image_url?: string | null
          id?: string
          logo_url?: string | null
          meta_data?: NonNullable<Json>
          primary_color?: string
          school_name?: string
          secondary_color?: string
          social_links?: NonNullable<Json>
          tagline?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      student_attendance: {
        Row: {
          created_at: string | null
          date: string
          id: string
          marked_by: string
          remarks: string | null
          section_id: string
          status: Database["public"]["Enums"]["attendance_status"]
          student_id: string
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          date: string
          id?: string
          marked_by: string
          remarks?: string | null
          section_id: string
          status: Database["public"]["Enums"]["attendance_status"]
          student_id: string
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          date?: string
          id?: string
          marked_by?: string
          remarks?: string | null
          section_id?: string
          status?: Database["public"]["Enums"]["attendance_status"]
          student_id?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "student_attendance_marked_by_fkey"
            columns: ["marked_by"]
            isOneToOne: false
            referencedRelation: "teachers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_attendance_section_id_fkey"
            columns: ["section_id"]
            isOneToOne: false
            referencedRelation: "sections"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_attendance_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      student_fees: {
        Row: {
          created_at: string | null
          due_date: string
          fee_structure_id: string | null
          fine_amount: number
          gross_amount: number
          id: string
          month: number
          net_amount: number
          reminded_at: string | null
          scholarship_discount: number
          status: Database["public"]["Enums"]["fee_status"]
          student_id: string
          updated_at: string | null
          vehicle_id: string | null
          year: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          due_date: string
          fee_structure_id?: string | null
          fine_amount?: number
          gross_amount: number
          id?: string
          month: number
          net_amount: number
          reminded_at?: string | null
          scholarship_discount?: number
          status?: Database["public"]["Enums"]["fee_status"]
          student_id: string
          updated_at?: string | null
          vehicle_id?: string | null
          year: number
        }
        Update: {
          created_at?: string | null
          due_date?: string
          fee_structure_id?: string | null
          fine_amount?: number
          gross_amount?: number
          id?: string
          month?: number
          net_amount?: number
          reminded_at?: string | null
          scholarship_discount?: number
          status?: Database["public"]["Enums"]["fee_status"]
          student_id?: string
          updated_at?: string | null
          vehicle_id?: string | null
          year?: number
        }
        Relationships: [
          {
            foreignKeyName: "student_fees_fee_structure_id_fkey"
            columns: ["fee_structure_id"]
            isOneToOne: false
            referencedRelation: "fee_structures"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_fees_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_fees_vehicle_id_fkey"
            columns: ["vehicle_id"]
            isOneToOne: false
            referencedRelation: "vehicles"
            referencedColumns: ["id"]
          },
        ]
      }
      student_fines: {
        Row: {
          amount: number
          created_at: string | null
          id: string
          imposed_by: string
          is_paid: boolean | null
          paid_at: string | null
          reason: string
          student_id: string
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string | null
          id?: string
          imposed_by: string
          is_paid?: boolean | null
          paid_at?: string | null
          reason: string
          student_id: string
          updated_at?: string | null
        }
        Update: {
          amount?: number
          created_at?: string | null
          id?: string
          imposed_by?: string
          is_paid?: boolean | null
          paid_at?: string | null
          reason?: string
          student_id?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "student_fines_imposed_by_fkey"
            columns: ["imposed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_fines_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      student_scholarships: {
        Row: {
          academic_year: string
          created_at: string | null
          granted_by: string
          id: string
          is_active: boolean | null
          reason: string | null
          scholarship_percent: number
          student_id: string
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          academic_year: string
          created_at?: string | null
          granted_by: string
          id?: string
          is_active?: boolean | null
          reason?: string | null
          scholarship_percent: number
          student_id: string
          updated_at?: string | null
        }
        Update: {
          academic_year?: string
          created_at?: string | null
          granted_by?: string
          id?: string
          is_active?: boolean | null
          reason?: string | null
          scholarship_percent?: number
          student_id?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "student_scholarships_granted_by_fkey"
            columns: ["granted_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_scholarships_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      student_subjects: {
        Row: {
          created_at: string
          id: string
          student_id: string
          subject_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          student_id: string
          subject_id: string
        }
        Update: {
          created_at?: string
          id?: string
          student_id?: string
          subject_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "student_subjects_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_subjects_subject_id_fkey"
            columns: ["subject_id"]
            isOneToOne: false
            referencedRelation: "subjects"
            referencedColumns: ["id"]
          },
        ]
      }
      students: {
        Row: {
          address: string | null
          admitted_at: string
          avatar_url: string | null
          created_at: string
          date_of_birth: string | null
          email: string | null
          father_name: string | null
          full_name: string
          gender: string | null
          guardian_email: string | null
          guardian_email_confirmed_at: string | null
          guardian_phone: string | null
          guardian_phone_confirmed_at: string | null
          id: string
          mother_name: string | null
          phone: string | null
          profile_id: string | null
          roll_number: string
          section_id: string
          status: Database["public"]["Enums"]["student_status"]
          updated_at: string
          uses_transport: boolean
          vehicle_id: string | null
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          admitted_at?: string
          avatar_url?: string | null
          created_at?: string
          date_of_birth?: string | null
          email?: string | null
          father_name?: string | null
          full_name: string
          gender?: string | null
          guardian_email?: string | null
          guardian_email_confirmed_at?: string | null
          guardian_phone?: string | null
          guardian_phone_confirmed_at?: string | null
          id?: string
          mother_name?: string | null
          phone?: string | null
          profile_id?: string | null
          roll_number: string
          section_id: string
          status?: Database["public"]["Enums"]["student_status"]
          updated_at?: string
          uses_transport?: boolean
          vehicle_id?: string | null
        }
        Update: {
          address?: string | null
          admitted_at?: string
          avatar_url?: string | null
          created_at?: string
          date_of_birth?: string | null
          email?: string | null
          father_name?: string | null
          full_name?: string
          gender?: string | null
          guardian_email?: string | null
          guardian_email_confirmed_at?: string | null
          guardian_phone?: string | null
          guardian_phone_confirmed_at?: string | null
          id?: string
          mother_name?: string | null
          phone?: string | null
          profile_id?: string | null
          roll_number?: string
          section_id?: string
          status?: Database["public"]["Enums"]["student_status"]
          updated_at?: string
          uses_transport?: boolean
          vehicle_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "students_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "students_section_id_fkey"
            columns: ["section_id"]
            isOneToOne: false
            referencedRelation: "sections"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "students_vehicle_id_fkey"
            columns: ["vehicle_id"]
            isOneToOne: false
            referencedRelation: "vehicles"
            referencedColumns: ["id"]
          },
        ]
      }
      subjects: {
        Row: {
          code: string | null
          created_at: string
          id: string
          name: string
        }
        ComputedFields: never
        Insert: {
          code?: string | null
          created_at?: string
          id?: string
          name: string
        }
        Update: {
          code?: string | null
          created_at?: string
          id?: string
          name?: string
        }
        Relationships: []
      }
      support_staff: {
        Row: {
          created_at: string | null
          designation: string | null
          full_name: string
          id: string
          phone: string | null
          salary: number
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          designation?: string | null
          full_name: string
          id?: string
          phone?: string | null
          salary?: number
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          designation?: string | null
          full_name?: string
          id?: string
          phone?: string | null
          salary?: number
          updated_at?: string | null
        }
        Relationships: []
      }
      teacher_attendance: {
        Row: {
          created_at: string | null
          date: string
          id: string
          marked_by: string
          remarks: string | null
          status: Database["public"]["Enums"]["attendance_status"]
          teacher_id: string
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          date: string
          id?: string
          marked_by: string
          remarks?: string | null
          status: Database["public"]["Enums"]["attendance_status"]
          teacher_id: string
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          date?: string
          id?: string
          marked_by?: string
          remarks?: string | null
          status?: Database["public"]["Enums"]["attendance_status"]
          teacher_id?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "teacher_attendance_marked_by_fkey"
            columns: ["marked_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "teacher_attendance_teacher_id_fkey"
            columns: ["teacher_id"]
            isOneToOne: false
            referencedRelation: "teachers"
            referencedColumns: ["id"]
          },
        ]
      }
      teacher_sections: {
        Row: {
          created_at: string
          id: string
          section_id: string
          teacher_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          section_id: string
          teacher_id: string
        }
        Update: {
          created_at?: string
          id?: string
          section_id?: string
          teacher_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "teacher_sections_section_id_fkey"
            columns: ["section_id"]
            isOneToOne: false
            referencedRelation: "sections"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "teacher_sections_teacher_id_fkey"
            columns: ["teacher_id"]
            isOneToOne: false
            referencedRelation: "teachers"
            referencedColumns: ["id"]
          },
        ]
      }
      teacher_subjects: {
        Row: {
          created_at: string
          id: string
          section_id: string
          subject_id: string
          teacher_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          section_id: string
          subject_id: string
          teacher_id: string
        }
        Update: {
          created_at?: string
          id?: string
          section_id?: string
          subject_id?: string
          teacher_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "teacher_subjects_section_id_fkey"
            columns: ["section_id"]
            isOneToOne: false
            referencedRelation: "sections"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "teacher_subjects_subject_id_fkey"
            columns: ["subject_id"]
            isOneToOne: false
            referencedRelation: "subjects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "teacher_subjects_teacher_id_fkey"
            columns: ["teacher_id"]
            isOneToOne: false
            referencedRelation: "teachers"
            referencedColumns: ["id"]
          },
        ]
      }
      teachers: {
        Row: {
          created_at: string
          employee_id: string | null
          id: string
          profile_id: string
          qualification: string | null
          salary: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          employee_id?: string | null
          id?: string
          profile_id: string
          qualification?: string | null
          salary?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          employee_id?: string | null
          id?: string
          profile_id?: string
          qualification?: string | null
          salary?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "teachers_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      test_marks: {
        Row: {
          created_at: string
          id: string
          obtained_marks: number
          remarks: string | null
          student_id: string
          test_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          obtained_marks: number
          remarks?: string | null
          student_id: string
          test_id: string
        }
        Update: {
          created_at?: string
          id?: string
          obtained_marks?: number
          remarks?: string | null
          student_id?: string
          test_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "test_marks_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "test_marks_test_id_fkey"
            columns: ["test_id"]
            isOneToOne: false
            referencedRelation: "tests"
            referencedColumns: ["id"]
          },
        ]
      }
      tests: {
        Row: {
          created_at: string
          id: string
          section_id: string
          subject_id: string
          teacher_id: string
          test_date: string | null
          title: string
          topic: string | null
          total_marks: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          section_id: string
          subject_id: string
          teacher_id: string
          test_date?: string | null
          title: string
          topic?: string | null
          total_marks: number
        }
        Update: {
          created_at?: string
          id?: string
          section_id?: string
          subject_id?: string
          teacher_id?: string
          test_date?: string | null
          title?: string
          topic?: string | null
          total_marks?: number
        }
        Relationships: [
          {
            foreignKeyName: "tests_section_id_fkey"
            columns: ["section_id"]
            isOneToOne: false
            referencedRelation: "sections"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tests_subject_id_fkey"
            columns: ["subject_id"]
            isOneToOne: false
            referencedRelation: "subjects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tests_teacher_id_fkey"
            columns: ["teacher_id"]
            isOneToOne: false
            referencedRelation: "teachers"
            referencedColumns: ["id"]
          },
        ]
      }
      vehicles: {
        Row: {
          capacity: number | null
          created_at: string
          id: string
          is_active: boolean
          monthly_fee: number
          name: string
          registration_number: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          capacity?: number | null
          created_at?: string
          id?: string
          is_active?: boolean
          monthly_fee?: number
          name: string
          registration_number?: string | null
          updated_at?: string
        }
        Update: {
          capacity?: number | null
          created_at?: string
          id?: string
          is_active?: boolean
          monthly_fee?: number
          name?: string
          registration_number?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      whatsapp_messages: {
        Row: {
          answer: string | null
          created_at: string
          message: string
          message_id: string
          phone: string
        }
        ComputedFields: never
        Insert: {
          answer?: string | null
          created_at?: string
          message: string
          message_id: string
          phone: string
        }
        Update: {
          answer?: string | null
          created_at?: string
          message?: string
          message_id?: string
          phone?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      claim_school_document: {
        Args: { p_run: string }
        Returns: Database["public"]["Tables"]["school_documents"]["Row"][]
      }
      delete_student: { Args: { p_student: string }; Returns: undefined }
      delete_teacher: { Args: { p_teacher: string }; Returns: string | null }
      finish_school_document: {
        Args: { p_document: string; p_run: string }
        Returns: undefined
      }
      get_teacher_id: { Args: Record<PropertyKey, never>; Returns: string }
      get_teacher_id_for_auth: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      get_user_role: {
        Args: Record<PropertyKey, never>
        Returns: Database["public"]["Enums"]["user_role"]
      }
      is_active_head_teacher: {
        Args: { p_section_id: string; p_teacher_id: string }
        Returns: boolean
      }
      is_admin: { Args: Record<PropertyKey, never>; Returns: boolean }
      reserve_school_document: {
        Args: {
          p_audience: string
          p_created_by: string
          p_file_name: string
          p_replaces?: string
          p_size: number
          p_title: string
        }
        Returns: string
      }
      save_document_pieces: {
        Args: {
          p_document: string
          p_note: string
          p_pieces: Json
          p_run: string
        }
        Returns: undefined
      }
      save_piece_vectors: {
        Args: { p_document: string; p_run: string; p_vectors: Json }
        Returns: undefined
      }
      search_school_documents: {
        Args: {
          p_audiences: string[]
          p_limit?: number
          p_owner?: string
          p_question: string
        }
        Returns: {
          content: string
          document_id: string
          piece_id: number
          ready_at: string
          similarity: number
          title: string
        }[]
      }
    }
    Enums: {
      admission_status: "pending" | "approved" | "rejected"
      attendance_status: "present" | "absent" | "leave"
      fee_status: "pending" | "paid" | "partial" | "overdue"
      fee_type: "tuition" | "transport"
      head_teacher_type: "permanent" | "temporary"
      student_status: "active" | "inactive" | "graduated"
      user_role: "admin" | "teacher" | "student"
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
      admission_status: ["pending", "approved", "rejected"],
      attendance_status: ["present", "absent", "leave"],
      fee_status: ["pending", "paid", "partial", "overdue"],
      fee_type: ["tuition", "transport"],
      head_teacher_type: ["permanent", "temporary"],
      student_status: ["active", "inactive", "graduated"],
      user_role: ["admin", "teacher", "student"],
    },
  },
} as const
