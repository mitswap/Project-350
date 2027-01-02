export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "17.2";
  };
  public: {
    Tables: {
      ai_cache: {
        Row: {
          created_at: string;
          expires_at: string;
          key: string;
          response: NonNullable<Json>;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          expires_at: string;
          key: string;
          response: NonNullable<Json>;
          user_id: string;
        };
        Update: {
          created_at?: string;
          expires_at?: string;
          key?: string;
          response?: NonNullable<Json>;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "ai_cache_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      ai_usage: {
        Row: {
          created_at: string;
          feature: string;
          id: string;
          input_tokens: number;
          latency_ms: number | null;
          model: string;
          output_tokens: number;
          status: Database["public"]["Enums"]["ai_call_status"];
          user_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          feature: string;
          id?: string;
          input_tokens?: number;
          latency_ms?: number | null;
          model: string;
          output_tokens?: number;
          status: Database["public"]["Enums"]["ai_call_status"];
          user_id?: string | null;
        };
        Update: {
          created_at?: string;
          feature?: string;
          id?: string;
          input_tokens?: number;
          latency_ms?: number | null;
          model?: string;
          output_tokens?: number;
          status?: Database["public"]["Enums"]["ai_call_status"];
          user_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "ai_usage_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      attempt_answers: {
        Row: {
          attempt_id: string;
          awarded_marks: number | null;
          exam_id: string;
          question_id: string;
          response: Json | null;
          student_id: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          attempt_id: string;
          awarded_marks?: number | null;
          exam_id: string;
          question_id: string;
          response?: Json | null;
          student_id: string;
          updated_at?: string;
        };
        Update: {
          attempt_id?: string;
          awarded_marks?: number | null;
          exam_id?: string;
          question_id?: string;
          response?: Json | null;
          student_id?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "attempt_answers_attempt_id_exam_id_fkey";
            columns: ["attempt_id", "exam_id"];
            isOneToOne: false;
            referencedRelation: "exam_attempts";
            referencedColumns: ["id", "exam_id"];
          },
          {
            foreignKeyName: "attempt_answers_attempt_id_student_id_fkey";
            columns: ["attempt_id", "student_id"];
            isOneToOne: false;
            referencedRelation: "exam_attempts";
            referencedColumns: ["id", "student_id"];
          },
          {
            foreignKeyName: "attempt_answers_question_id_exam_id_fkey";
            columns: ["question_id", "exam_id"];
            isOneToOne: false;
            referencedRelation: "exam_questions";
            referencedColumns: ["id", "exam_id"];
          },
          {
            foreignKeyName: "attempt_answers_student_id_fkey";
            columns: ["student_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      chapters: {
        Row: {
          created_at: string;
          id: string;
          owner_id: string;
          position: number;
          syllabus_id: string;
          title: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: string;
          owner_id: string;
          position?: number;
          syllabus_id: string;
          title: string;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          owner_id?: string;
          position?: number;
          syllabus_id?: string;
          title?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "chapters_owner_id_fkey";
            columns: ["owner_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "chapters_syllabus_id_owner_id_fkey";
            columns: ["syllabus_id", "owner_id"];
            isOneToOne: false;
            referencedRelation: "syllabi";
            referencedColumns: ["id", "owner_id"];
          },
        ];
      };
      chat_messages: {
        Row: {
          citations: NonNullable<Json>;
          content: string;
          created_at: string;
          id: string;
          owner_id: string;
          role: Database["public"]["Enums"]["chat_role"];
          stopped: boolean;
          thread_id: string;
        };
        ComputedFields: never;
        Insert: {
          citations?: NonNullable<Json>;
          content: string;
          created_at?: string;
          id?: string;
          owner_id: string;
          role: Database["public"]["Enums"]["chat_role"];
          stopped?: boolean;
          thread_id: string;
        };
        Update: {
          citations?: NonNullable<Json>;
          content?: string;
          created_at?: string;
          id?: string;
          owner_id?: string;
          role?: Database["public"]["Enums"]["chat_role"];
          stopped?: boolean;
          thread_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "chat_messages_owner_id_fkey";
            columns: ["owner_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "chat_messages_thread_id_owner_id_fkey";
            columns: ["thread_id", "owner_id"];
            isOneToOne: false;
            referencedRelation: "chat_threads";
            referencedColumns: ["id", "owner_id"];
          },
        ];
      };
      chat_threads: {
        Row: {
          created_at: string;
          id: string;
          owner_id: string;
          subject_id: string | null;
          title: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: string;
          owner_id: string;
          subject_id?: string | null;
          title: string;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          owner_id?: string;
          subject_id?: string | null;
          title?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "chat_threads_owner_id_fkey";
            columns: ["owner_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "chat_threads_subject_id_owner_id_fkey";
            columns: ["subject_id", "owner_id"];
            isOneToOne: false;
            referencedRelation: "subjects";
            referencedColumns: ["id", "owner_id"];
          },
        ];
      };
      classroom_members: {
        Row: {
          classroom_id: string;
          joined_at: string;
          student_id: string;
        };
        ComputedFields: never;
        Insert: {
          classroom_id: string;
          joined_at?: string;
          student_id: string;
        };
        Update: {
          classroom_id?: string;
          joined_at?: string;
          student_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "classroom_members_classroom_id_fkey";
            columns: ["classroom_id"];
            isOneToOne: false;
            referencedRelation: "classrooms";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "classroom_members_student_id_fkey";
            columns: ["student_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      classrooms: {
        Row: {
          created_at: string;
          id: string;
          join_code: string;
          name: string;
          teacher_id: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: string;
          join_code: string;
          name: string;
          teacher_id: string;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          join_code?: string;
          name?: string;
          teacher_id?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "classrooms_teacher_id_fkey";
            columns: ["teacher_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      document_chunks: {
        Row: {
          content: string;
          created_at: string;
          document_id: string;
          embedding: string | null;
          id: string;
          owner_id: string;
          page: number | null;
          position: number;
          search: unknown;
        };
        ComputedFields: never;
        Insert: {
          content: string;
          created_at?: string;
          document_id: string;
          embedding?: string | null;
          id?: string;
          owner_id: string;
          page?: number | null;
          position: number;
          search?: never;
        };
        Update: {
          content?: string;
          created_at?: string;
          document_id?: string;
          embedding?: string | null;
          id?: string;
          owner_id?: string;
          page?: number | null;
          position?: number;
          search?: never;
        };
        Relationships: [
          {
            foreignKeyName: "document_chunks_document_id_owner_id_fkey";
            columns: ["document_id", "owner_id"];
            isOneToOne: false;
            referencedRelation: "documents";
            referencedColumns: ["id", "owner_id"];
          },
          {
            foreignKeyName: "document_chunks_owner_id_fkey";
            columns: ["owner_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      documents: {
        Row: {
          attempts: number;
          classroom_id: string | null;
          created_at: string;
          draft: Json | null;
          error_code: string | null;
          extracted_text: string | null;
          file_name: string;
          id: string;
          indexed_at: string | null;
          kind: Database["public"]["Enums"]["document_kind"];
          mime_type: string | null;
          owner_id: string;
          page_count: number | null;
          processing_started_at: string | null;
          processing_token: string | null;
          sha256: string;
          size_bytes: number | null;
          source_text: string | null;
          status: Database["public"]["Enums"]["document_status"];
          storage_path: string | null;
          subject_id: string | null;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          attempts?: number;
          classroom_id?: string | null;
          created_at?: string;
          draft?: Json | null;
          error_code?: string | null;
          extracted_text?: string | null;
          file_name: string;
          id?: string;
          indexed_at?: string | null;
          kind: Database["public"]["Enums"]["document_kind"];
          mime_type?: string | null;
          owner_id: string;
          page_count?: number | null;
          processing_started_at?: string | null;
          processing_token?: string | null;
          sha256: string;
          size_bytes?: number | null;
          source_text?: string | null;
          status?: Database["public"]["Enums"]["document_status"];
          storage_path?: string | null;
          subject_id?: string | null;
          updated_at?: string;
        };
        Update: {
          attempts?: number;
          classroom_id?: string | null;
          created_at?: string;
          draft?: Json | null;
          error_code?: string | null;
          extracted_text?: string | null;
          file_name?: string;
          id?: string;
          indexed_at?: string | null;
          kind?: Database["public"]["Enums"]["document_kind"];
          mime_type?: string | null;
          owner_id?: string;
          page_count?: number | null;
          processing_started_at?: string | null;
          processing_token?: string | null;
          sha256?: string;
          size_bytes?: number | null;
          source_text?: string | null;
          status?: Database["public"]["Enums"]["document_status"];
          storage_path?: string | null;
          subject_id?: string | null;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "documents_classroom_id_owner_id_fkey";
            columns: ["classroom_id", "owner_id"];
            isOneToOne: false;
            referencedRelation: "classrooms";
            referencedColumns: ["id", "teacher_id"];
          },
          {
            foreignKeyName: "documents_owner_id_fkey";
            columns: ["owner_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "documents_subject_id_owner_id_fkey";
            columns: ["subject_id", "owner_id"];
            isOneToOne: false;
            referencedRelation: "subjects";
            referencedColumns: ["id", "owner_id"];
          },
        ];
      };
      exam_answer_keys: {
        Row: {
          answer: NonNullable<Json>;
          created_at: string;
          explanation: string | null;
          owner_id: string;
          question_id: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          answer: NonNullable<Json>;
          created_at?: string;
          explanation?: string | null;
          owner_id: string;
          question_id: string;
          updated_at?: string;
        };
        Update: {
          answer?: NonNullable<Json>;
          created_at?: string;
          explanation?: string | null;
          owner_id?: string;
          question_id?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "exam_answer_keys_owner_id_fkey";
            columns: ["owner_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "exam_answer_keys_question_id_owner_id_fkey";
            columns: ["question_id", "owner_id"];
            isOneToOne: false;
            referencedRelation: "exam_questions";
            referencedColumns: ["id", "owner_id"];
          },
        ];
      };
      exam_attempts: {
        Row: {
          deadline_at: string | null;
          exam_id: string;
          id: string;
          score: number | null;
          started_at: string;
          student_id: string;
          submitted_at: string | null;
        };
        ComputedFields: never;
        Insert: {
          deadline_at?: string | null;
          exam_id: string;
          id?: string;
          score?: number | null;
          started_at?: string;
          student_id: string;
          submitted_at?: string | null;
        };
        Update: {
          deadline_at?: string | null;
          exam_id?: string;
          id?: string;
          score?: number | null;
          started_at?: string;
          student_id?: string;
          submitted_at?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "exam_attempts_exam_id_fkey";
            columns: ["exam_id"];
            isOneToOne: false;
            referencedRelation: "exams";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "exam_attempts_student_id_fkey";
            columns: ["student_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      exam_questions: {
        Row: {
          created_at: string;
          difficulty: Database["public"]["Enums"]["difficulty"];
          exam_id: string;
          id: string;
          marks: number;
          options: Json | null;
          owner_id: string;
          position: number;
          prompt: string;
          topic_id: string | null;
          type: Database["public"]["Enums"]["question_type"];
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          difficulty: Database["public"]["Enums"]["difficulty"];
          exam_id: string;
          id?: string;
          marks: number;
          options?: Json | null;
          owner_id: string;
          position?: number;
          prompt: string;
          topic_id?: string | null;
          type: Database["public"]["Enums"]["question_type"];
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          difficulty?: Database["public"]["Enums"]["difficulty"];
          exam_id?: string;
          id?: string;
          marks?: number;
          options?: Json | null;
          owner_id?: string;
          position?: number;
          prompt?: string;
          topic_id?: string | null;
          type?: Database["public"]["Enums"]["question_type"];
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "exam_questions_exam_id_owner_id_fkey";
            columns: ["exam_id", "owner_id"];
            isOneToOne: false;
            referencedRelation: "exams";
            referencedColumns: ["id", "owner_id"];
          },
          {
            foreignKeyName: "exam_questions_owner_id_fkey";
            columns: ["owner_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "exam_questions_topic_id_fkey";
            columns: ["topic_id"];
            isOneToOne: false;
            referencedRelation: "topics";
            referencedColumns: ["id"];
          },
        ];
      };
      exams: {
        Row: {
          classroom_id: string | null;
          closes_at: string | null;
          created_at: string;
          duration_minutes: number | null;
          id: string;
          instructions: string | null;
          opens_at: string | null;
          owner_id: string;
          published_at: string | null;
          status: Database["public"]["Enums"]["exam_status"];
          title: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          classroom_id?: string | null;
          closes_at?: string | null;
          created_at?: string;
          duration_minutes?: number | null;
          id?: string;
          instructions?: string | null;
          opens_at?: string | null;
          owner_id: string;
          published_at?: string | null;
          status?: Database["public"]["Enums"]["exam_status"];
          title: string;
          updated_at?: string;
        };
        Update: {
          classroom_id?: string | null;
          closes_at?: string | null;
          created_at?: string;
          duration_minutes?: number | null;
          id?: string;
          instructions?: string | null;
          opens_at?: string | null;
          owner_id?: string;
          published_at?: string | null;
          status?: Database["public"]["Enums"]["exam_status"];
          title?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "exams_classroom_id_owner_id_fkey";
            columns: ["classroom_id", "owner_id"];
            isOneToOne: false;
            referencedRelation: "classrooms";
            referencedColumns: ["id", "teacher_id"];
          },
          {
            foreignKeyName: "exams_owner_id_fkey";
            columns: ["owner_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      extracted_questions: {
        Row: {
          body: string;
          chosen_topic: string | null;
          created_at: string;
          id: string;
          marks: number | null;
          matched_syllabus_id: string | null;
          number: string | null;
          outside_syllabus: boolean;
          owner_id: string;
          paper_id: string;
          position: number;
          type: Database["public"]["Enums"]["question_type"] | null;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          body: string;
          chosen_topic?: string | null;
          created_at?: string;
          id?: string;
          marks?: number | null;
          matched_syllabus_id?: string | null;
          number?: string | null;
          outside_syllabus?: boolean;
          owner_id: string;
          paper_id: string;
          position?: number;
          type?: Database["public"]["Enums"]["question_type"] | null;
          updated_at?: string;
        };
        Update: {
          body?: string;
          chosen_topic?: string | null;
          created_at?: string;
          id?: string;
          marks?: number | null;
          matched_syllabus_id?: string | null;
          number?: string | null;
          outside_syllabus?: boolean;
          owner_id?: string;
          paper_id?: string;
          position?: number;
          type?: Database["public"]["Enums"]["question_type"] | null;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "extracted_questions_matched_syllabus_id_fkey";
            columns: ["matched_syllabus_id"];
            isOneToOne: false;
            referencedRelation: "syllabi";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "extracted_questions_owner_id_fkey";
            columns: ["owner_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "extracted_questions_paper_id_owner_id_fkey";
            columns: ["paper_id", "owner_id"];
            isOneToOne: false;
            referencedRelation: "papers";
            referencedColumns: ["id", "owner_id"];
          },
        ];
      };
      flashcard_reviews: {
        Row: {
          due_on: string;
          flashcard_id: string;
          id: string;
          interval_days: number;
          owner_id: string;
          rating: number;
          reviewed_at: string;
        };
        ComputedFields: never;
        Insert: {
          due_on: string;
          flashcard_id: string;
          id?: string;
          interval_days: number;
          owner_id: string;
          rating: number;
          reviewed_at?: string;
        };
        Update: {
          due_on?: string;
          flashcard_id?: string;
          id?: string;
          interval_days?: number;
          owner_id?: string;
          rating?: number;
          reviewed_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "flashcard_reviews_flashcard_id_owner_id_fkey";
            columns: ["flashcard_id", "owner_id"];
            isOneToOne: false;
            referencedRelation: "flashcards";
            referencedColumns: ["id", "owner_id"];
          },
          {
            foreignKeyName: "flashcard_reviews_owner_id_fkey";
            columns: ["owner_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      flashcards: {
        Row: {
          back: string;
          created_at: string;
          front: string;
          id: string;
          owner_id: string;
          topic_id: string | null;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          back: string;
          created_at?: string;
          front: string;
          id?: string;
          owner_id: string;
          topic_id?: string | null;
          updated_at?: string;
        };
        Update: {
          back?: string;
          created_at?: string;
          front?: string;
          id?: string;
          owner_id?: string;
          topic_id?: string | null;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "flashcards_owner_id_fkey";
            columns: ["owner_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "flashcards_topic_id_fkey";
            columns: ["topic_id"];
            isOneToOne: false;
            referencedRelation: "topics";
            referencedColumns: ["id"];
          },
        ];
      };
      papers: {
        Row: {
          created_at: string;
          document_id: string | null;
          exam_name: string | null;
          id: string;
          owner_id: string;
          subject_id: string;
          updated_at: string;
          year: number | null;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          document_id?: string | null;
          exam_name?: string | null;
          id?: string;
          owner_id: string;
          subject_id: string;
          updated_at?: string;
          year?: number | null;
        };
        Update: {
          created_at?: string;
          document_id?: string | null;
          exam_name?: string | null;
          id?: string;
          owner_id?: string;
          subject_id?: string;
          updated_at?: string;
          year?: number | null;
        };
        Relationships: [
          {
            foreignKeyName: "papers_document_id_owner_id_fkey";
            columns: ["document_id", "owner_id"];
            isOneToOne: false;
            referencedRelation: "documents";
            referencedColumns: ["id", "owner_id"];
          },
          {
            foreignKeyName: "papers_owner_id_fkey";
            columns: ["owner_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "papers_subject_id_owner_id_fkey";
            columns: ["subject_id", "owner_id"];
            isOneToOne: false;
            referencedRelation: "subjects";
            referencedColumns: ["id", "owner_id"];
          },
        ];
      };
      profiles: {
        Row: {
          adult_confirmed_at: string;
          ai_notice_at: string | null;
          created_at: string;
          id: string;
          language: Database["public"]["Enums"]["app_language"];
          name: string;
          role: Database["public"]["Enums"]["user_role"];
          timezone: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          adult_confirmed_at: string;
          ai_notice_at?: string | null;
          created_at?: string;
          id: string;
          language?: Database["public"]["Enums"]["app_language"];
          name: string;
          role: Database["public"]["Enums"]["user_role"];
          timezone?: string;
          updated_at?: string;
        };
        Update: {
          adult_confirmed_at?: string;
          ai_notice_at?: string | null;
          created_at?: string;
          id?: string;
          language?: Database["public"]["Enums"]["app_language"];
          name?: string;
          role?: Database["public"]["Enums"]["user_role"];
          timezone?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      question_bank: {
        Row: {
          answer: NonNullable<Json>;
          created_at: string;
          difficulty: Database["public"]["Enums"]["difficulty"];
          id: string;
          options: Json | null;
          owner_id: string;
          prompt: string;
          status: Database["public"]["Enums"]["review_status"];
          topic_id: string | null;
          type: Database["public"]["Enums"]["question_type"];
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          answer: NonNullable<Json>;
          created_at?: string;
          difficulty: Database["public"]["Enums"]["difficulty"];
          id?: string;
          options?: Json | null;
          owner_id: string;
          prompt: string;
          status?: Database["public"]["Enums"]["review_status"];
          topic_id?: string | null;
          type: Database["public"]["Enums"]["question_type"];
          updated_at?: string;
        };
        Update: {
          answer?: NonNullable<Json>;
          created_at?: string;
          difficulty?: Database["public"]["Enums"]["difficulty"];
          id?: string;
          options?: Json | null;
          owner_id?: string;
          prompt?: string;
          status?: Database["public"]["Enums"]["review_status"];
          topic_id?: string | null;
          type?: Database["public"]["Enums"]["question_type"];
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "question_bank_owner_id_fkey";
            columns: ["owner_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "question_bank_topic_id_fkey";
            columns: ["topic_id"];
            isOneToOne: false;
            referencedRelation: "topics";
            referencedColumns: ["id"];
          },
        ];
      };
      question_topics: {
        Row: {
          confidence: number;
          confirmed: boolean;
          created_at: string;
          owner_id: string;
          question_id: string;
          topic_id: string;
        };
        ComputedFields: never;
        Insert: {
          confidence: number;
          confirmed?: boolean;
          created_at?: string;
          owner_id: string;
          question_id: string;
          topic_id: string;
        };
        Update: {
          confidence?: number;
          confirmed?: boolean;
          created_at?: string;
          owner_id?: string;
          question_id?: string;
          topic_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "question_topics_owner_id_fkey";
            columns: ["owner_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "question_topics_question_id_owner_id_fkey";
            columns: ["question_id", "owner_id"];
            isOneToOne: false;
            referencedRelation: "extracted_questions";
            referencedColumns: ["id", "owner_id"];
          },
          {
            foreignKeyName: "question_topics_topic_id_fkey";
            columns: ["topic_id"];
            isOneToOne: false;
            referencedRelation: "topics";
            referencedColumns: ["id"];
          },
        ];
      };
      routine_tasks: {
        Row: {
          created_at: string;
          ends_on: string | null;
          id: string;
          minutes: number | null;
          owner_id: string;
          position: number;
          repeat: Database["public"]["Enums"]["repeat_rule"];
          routine_id: string;
          starts_on: string;
          title: string;
          topic_id: string | null;
          updated_at: string;
          weekdays: number[];
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          ends_on?: string | null;
          id?: string;
          minutes?: number | null;
          owner_id: string;
          position?: number;
          repeat?: Database["public"]["Enums"]["repeat_rule"];
          routine_id: string;
          starts_on: string;
          title: string;
          topic_id?: string | null;
          updated_at?: string;
          weekdays?: number[];
        };
        Update: {
          created_at?: string;
          ends_on?: string | null;
          id?: string;
          minutes?: number | null;
          owner_id?: string;
          position?: number;
          repeat?: Database["public"]["Enums"]["repeat_rule"];
          routine_id?: string;
          starts_on?: string;
          title?: string;
          topic_id?: string | null;
          updated_at?: string;
          weekdays?: number[];
        };
        Relationships: [
          {
            foreignKeyName: "routine_tasks_owner_id_fkey";
            columns: ["owner_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "routine_tasks_routine_id_owner_id_fkey";
            columns: ["routine_id", "owner_id"];
            isOneToOne: false;
            referencedRelation: "routines";
            referencedColumns: ["id", "owner_id"];
          },
          {
            foreignKeyName: "routine_tasks_topic_id_fkey";
            columns: ["topic_id"];
            isOneToOne: false;
            referencedRelation: "topics";
            referencedColumns: ["id"];
          },
        ];
      };
      routines: {
        Row: {
          created_at: string;
          exam_date: string | null;
          id: string;
          minutes_per_day: number | null;
          owner_id: string;
          title: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          exam_date?: string | null;
          id?: string;
          minutes_per_day?: number | null;
          owner_id: string;
          title: string;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          exam_date?: string | null;
          id?: string;
          minutes_per_day?: number | null;
          owner_id?: string;
          title?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "routines_owner_id_fkey";
            columns: ["owner_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      subjects: {
        Row: {
          created_at: string;
          id: string;
          matching_error: string | null;
          matching_started_at: string | null;
          matching_token: string | null;
          name: string;
          owner_id: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: string;
          matching_error?: string | null;
          matching_started_at?: string | null;
          matching_token?: string | null;
          name: string;
          owner_id: string;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          matching_error?: string | null;
          matching_started_at?: string | null;
          matching_token?: string | null;
          name?: string;
          owner_id?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "subjects_owner_id_fkey";
            columns: ["owner_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      syllabi: {
        Row: {
          classroom_id: string | null;
          created_at: string;
          document_id: string | null;
          id: string;
          owner_id: string;
          published_at: string | null;
          status: Database["public"]["Enums"]["syllabus_status"];
          subject_id: string;
          updated_at: string;
          version: number;
        };
        ComputedFields: never;
        Insert: {
          classroom_id?: string | null;
          created_at?: string;
          document_id?: string | null;
          id?: string;
          owner_id: string;
          published_at?: string | null;
          status?: Database["public"]["Enums"]["syllabus_status"];
          subject_id: string;
          updated_at?: string;
          version?: number;
        };
        Update: {
          classroom_id?: string | null;
          created_at?: string;
          document_id?: string | null;
          id?: string;
          owner_id?: string;
          published_at?: string | null;
          status?: Database["public"]["Enums"]["syllabus_status"];
          subject_id?: string;
          updated_at?: string;
          version?: number;
        };
        Relationships: [
          {
            foreignKeyName: "syllabi_classroom_id_owner_id_fkey";
            columns: ["classroom_id", "owner_id"];
            isOneToOne: false;
            referencedRelation: "classrooms";
            referencedColumns: ["id", "teacher_id"];
          },
          {
            foreignKeyName: "syllabi_document_id_owner_id_fkey";
            columns: ["document_id", "owner_id"];
            isOneToOne: false;
            referencedRelation: "documents";
            referencedColumns: ["id", "owner_id"];
          },
          {
            foreignKeyName: "syllabi_owner_id_fkey";
            columns: ["owner_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "syllabi_subject_id_owner_id_fkey";
            columns: ["subject_id", "owner_id"];
            isOneToOne: false;
            referencedRelation: "subjects";
            referencedColumns: ["id", "owner_id"];
          },
        ];
      };
      task_completions: {
        Row: {
          created_at: string;
          done_on: string;
          owner_id: string;
          task_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          done_on: string;
          owner_id: string;
          task_id: string;
        };
        Update: {
          created_at?: string;
          done_on?: string;
          owner_id?: string;
          task_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "task_completions_owner_id_fkey";
            columns: ["owner_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "task_completions_task_id_owner_id_fkey";
            columns: ["task_id", "owner_id"];
            isOneToOne: false;
            referencedRelation: "routine_tasks";
            referencedColumns: ["id", "owner_id"];
          },
        ];
      };
      topic_stats: {
        Row: {
          computed_at: string;
          owner_id: string;
          papers_with_topic: number;
          score: number;
          stars: number;
          topic_id: string;
          total_marks: number | null;
          total_papers: number;
        };
        ComputedFields: never;
        Insert: {
          computed_at?: string;
          owner_id: string;
          papers_with_topic: number;
          score: number;
          stars: number;
          topic_id: string;
          total_marks?: number | null;
          total_papers: number;
        };
        Update: {
          computed_at?: string;
          owner_id?: string;
          papers_with_topic?: number;
          score?: number;
          stars?: number;
          topic_id?: string;
          total_marks?: number | null;
          total_papers?: number;
        };
        Relationships: [
          {
            foreignKeyName: "topic_stats_owner_id_fkey";
            columns: ["owner_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "topic_stats_topic_id_fkey";
            columns: ["topic_id"];
            isOneToOne: false;
            referencedRelation: "topics";
            referencedColumns: ["id"];
          },
        ];
      };
      topics: {
        Row: {
          chapter_id: string;
          created_at: string;
          description: string | null;
          id: string;
          owner_id: string;
          position: number;
          title: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          chapter_id: string;
          created_at?: string;
          description?: string | null;
          id?: string;
          owner_id: string;
          position?: number;
          title: string;
          updated_at?: string;
        };
        Update: {
          chapter_id?: string;
          created_at?: string;
          description?: string | null;
          id?: string;
          owner_id?: string;
          position?: number;
          title?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "topics_chapter_id_owner_id_fkey";
            columns: ["chapter_id", "owner_id"];
            isOneToOne: false;
            referencedRelation: "chapters";
            referencedColumns: ["id", "owner_id"];
          },
          {
            foreignKeyName: "topics_owner_id_fkey";
            columns: ["owner_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      ai_calls_today: { Args: { p_feature: string }; Returns: number };
      claim_ai_call: {
        Args: {
          p_feature: string;
          p_model: string;
          p_model_limit: number;
          p_user: string;
          p_user_limit: number;
        };
        Returns: Record<string, unknown>;
      };
      claim_document: {
        Args: { p_document: string; p_owner: string };
        Returns: {
          attempts: number;
          classroom_id: string | null;
          created_at: string;
          draft: Json | null;
          error_code: string | null;
          extracted_text: string | null;
          file_name: string;
          id: string;
          indexed_at: string | null;
          kind: Database["public"]["Enums"]["document_kind"];
          mime_type: string | null;
          owner_id: string;
          page_count: number | null;
          processing_started_at: string | null;
          processing_token: string | null;
          sha256: string;
          size_bytes: number | null;
          source_text: string | null;
          status: Database["public"]["Enums"]["document_status"];
          storage_path: string | null;
          subject_id: string | null;
          updated_at: string;
        }[];
        SetofOptions: {
          from: "*";
          to: "documents";
          isOneToOne: false;
          isSetofReturn: true;
        };
      };
      claim_matching: {
        Args: { p_owner: string; p_subject: string };
        Returns: string;
      };
      complete_onboarding: {
        Args: {
          p_is_adult: boolean;
          p_language: Database["public"]["Enums"]["app_language"];
          p_name: string;
          p_role: Database["public"]["Enums"]["user_role"];
          p_timezone: string;
        };
        Returns: undefined;
      };
      health_check: { Args: Record<PropertyKey, never>; Returns: boolean };
      save_chunks: {
        Args: { p_chunks: Json; p_document: string; p_owner: string };
        Returns: undefined;
      };
      save_matches: {
        Args: { p_matches: Json; p_owner: string; p_syllabus: string };
        Returns: number;
      };
      save_paper: {
        Args: { p_document: string; p_draft: Json };
        Returns: undefined;
      };
      save_syllabus: {
        Args: { p_document: string; p_draft: Json };
        Returns: string;
      };
      search_chunks: {
        Args: {
          p_embedding?: string;
          p_limit?: number;
          p_subject: string;
          p_terms: string[];
        };
        Returns: {
          content: string;
          document_id: string;
          exam_name: string;
          exam_year: number;
          file_name: string;
          id: string;
          kind: Database["public"]["Enums"]["document_kind"];
          owner_id: string;
          page: number;
        }[];
      };
      set_question_topic: {
        Args: { p_question: string; p_topic: string };
        Returns: undefined;
      };
    };
    Enums: {
      ai_call_status: "success" | "cached" | "error" | "quota_exceeded";
      app_language: "en" | "bn";
      chat_role: "user" | "assistant";
      difficulty: "easy" | "medium" | "hard";
      document_kind: "syllabus" | "paper" | "material";
      document_status:
        | "uploaded"
        | "extracting"
        | "structuring"
        | "review"
        | "ready"
        | "failed";
      exam_status: "draft" | "published" | "closed";
      question_type:
        "mcq" | "short" | "broad" | "true_false" | "fill_blank" | "scenario";
      repeat_rule: "once" | "daily" | "weekly";
      review_status: "draft" | "reviewed";
      syllabus_status: "draft" | "published" | "archived";
      user_role: "student" | "teacher";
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
      ai_call_status: ["success", "cached", "error", "quota_exceeded"],
      app_language: ["en", "bn"],
      chat_role: ["user", "assistant"],
      difficulty: ["easy", "medium", "hard"],
      document_kind: ["syllabus", "paper", "material"],
      document_status: [
        "uploaded",
        "extracting",
        "structuring",
        "review",
        "ready",
        "failed",
      ],
      exam_status: ["draft", "published", "closed"],
      question_type: [
        "mcq",
        "short",
        "broad",
        "true_false",
        "fill_blank",
        "scenario",
      ],
      repeat_rule: ["once", "daily", "weekly"],
      review_status: ["draft", "reviewed"],
      syllabus_status: ["draft", "published", "archived"],
      user_role: ["student", "teacher"],
    },
  },
} as const;
