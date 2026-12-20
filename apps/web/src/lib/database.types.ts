
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "graphql_public": {
          Tables: {
            [_ in never]: never
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "graphql":
{ Args: { "extensions"?: Json,"operationName"?: string,"query"?: string,"variables"?: Json }; Returns: Json
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        },"public": {
          Tables: {
            "concepts": {
                  Row: {
                    "category": string | null,"created_at": string,"id": string,"image_path": string | null,"profile_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "category"?: string | null,"created_at"?: string,"id"?: string,"image_path"?: string | null,"profile_id": string
                  }
                  Update: {
                    "category"?: string | null,"created_at"?: string,"id"?: string,"image_path"?: string | null,"profile_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "concepts_profile_id_fkey"
      columns: ["profile_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"profile_members": {
                  Row: {
                    "created_at": string,"profile_id": string,"role": Database["public"]['Enums']["member_role"],"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"profile_id": string,"role": Database["public"]['Enums']["member_role"],"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"profile_id"?: string,"role"?: Database["public"]['Enums']["member_role"],"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "profile_members_profile_id_fkey"
      columns: ["profile_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"profiles": {
                  Row: {
                    "avatar": string,"birth_year": number | null,"created_at": string,"default_language": Database["public"]['Enums']["language"],"display_name": string,"id": string,"languages": (Database["public"]['Enums']["language"])[],"owner_user_id": string,"pin_hash": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "avatar"?: string,"birth_year"?: number | null,"created_at"?: string,"default_language"?: Database["public"]['Enums']["language"],"display_name": string,"id"?: string,"languages"?: (Database["public"]['Enums']["language"])[],"owner_user_id"?: string,"pin_hash"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "avatar"?: string,"birth_year"?: number | null,"created_at"?: string,"default_language"?: Database["public"]['Enums']["language"],"display_name"?: string,"id"?: string,"languages"?: (Database["public"]['Enums']["language"])[],"owner_user_id"?: string,"pin_hash"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"quick_phrases": {
                  Row: {
                    "concept_id": string | null,"created_at": string,"id": string,"language": Database["public"]['Enums']["language"],"profile_id": string,"sort_order": number,"text": string
                  }
                  ComputedFields: never
                  Insert: {
                    "concept_id"?: string | null,"created_at"?: string,"id"?: string,"language": Database["public"]['Enums']["language"],"profile_id": string,"sort_order"?: number,"text": string
                  }
                  Update: {
                    "concept_id"?: string | null,"created_at"?: string,"id"?: string,"language"?: Database["public"]['Enums']["language"],"profile_id"?: string,"sort_order"?: number,"text"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "quick_phrases_concept_id_profile_id_fkey"
      columns: ["concept_id","profile_id"]
isOneToOne: false
      referencedRelation: "concepts"
      referencedColumns: ["id","profile_id"]
    },{
      foreignKeyName: "quick_phrases_profile_id_fkey"
      columns: ["profile_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"recordings": {
                  Row: {
                    "audio_path": string,"created_at": string,"duration_ms": number | null,"id": string,"language": Database["public"]['Enums']["language"] | null,"mime_type": string | null,"profile_id": string,"transcript_verbatim": string | null,"vocabulary_entry_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "audio_path": string,"created_at"?: string,"duration_ms"?: number | null,"id"?: string,"language"?: Database["public"]['Enums']["language"] | null,"mime_type"?: string | null,"profile_id": string,"transcript_verbatim"?: string | null,"vocabulary_entry_id"?: string | null
                  }
                  Update: {
                    "audio_path"?: string,"created_at"?: string,"duration_ms"?: number | null,"id"?: string,"language"?: Database["public"]['Enums']["language"] | null,"mime_type"?: string | null,"profile_id"?: string,"transcript_verbatim"?: string | null,"vocabulary_entry_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "recordings_profile_id_fkey"
      columns: ["profile_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "recordings_vocabulary_entry_id_profile_id_fkey"
      columns: ["vocabulary_entry_id","profile_id"]
isOneToOne: false
      referencedRelation: "vocabulary_entries"
      referencedColumns: ["id","profile_id"]
    }
                  ]
                },"substitution_rules": {
                  Row: {
                    "active": boolean,"created_at": string,"from_phoneme": string,"hits": number,"id": string,"languages": (Database["public"]['Enums']["language"])[],"misses": number,"position": Database["public"]['Enums']["rule_position"],"profile_id": string,"source": string,"to_phoneme": string
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"created_at"?: string,"from_phoneme": string,"hits"?: number,"id"?: string,"languages"?: (Database["public"]['Enums']["language"])[],"misses"?: number,"position"?: Database["public"]['Enums']["rule_position"],"profile_id": string,"source"?: string,"to_phoneme"?: string
                  }
                  Update: {
                    "active"?: boolean,"created_at"?: string,"from_phoneme"?: string,"hits"?: number,"id"?: string,"languages"?: (Database["public"]['Enums']["language"])[],"misses"?: number,"position"?: Database["public"]['Enums']["rule_position"],"profile_id"?: string,"source"?: string,"to_phoneme"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "substitution_rules_profile_id_fkey"
      columns: ["profile_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"utterances": {
                  Row: {
                    "candidates": NonNullable<Json>,"chosen_entry_id": string | null,"chosen_segments": Json | null,"chosen_text": string | null,"created_at": string,"id": string,"language_hint": Database["public"]['Enums']["language"] | null,"languages": (Database["public"]['Enums']["language"])[],"profile_id": string,"recording_id": string | null,"session_id": string | null,"transcript_verbatim": string | null,"was_corrected": boolean
                  }
                  ComputedFields: never
                  Insert: {
                    "candidates"?: NonNullable<Json>,"chosen_entry_id"?: string | null,"chosen_segments"?: Json | null,"chosen_text"?: string | null,"created_at"?: string,"id"?: string,"language_hint"?: Database["public"]['Enums']["language"] | null,"languages"?: (Database["public"]['Enums']["language"])[],"profile_id": string,"recording_id"?: string | null,"session_id"?: string | null,"transcript_verbatim"?: string | null,"was_corrected"?: boolean
                  }
                  Update: {
                    "candidates"?: NonNullable<Json>,"chosen_entry_id"?: string | null,"chosen_segments"?: Json | null,"chosen_text"?: string | null,"created_at"?: string,"id"?: string,"language_hint"?: Database["public"]['Enums']["language"] | null,"languages"?: (Database["public"]['Enums']["language"])[],"profile_id"?: string,"recording_id"?: string | null,"session_id"?: string | null,"transcript_verbatim"?: string | null,"was_corrected"?: boolean
                  }
                  Relationships: [
                    {
      foreignKeyName: "utterances_chosen_entry_id_profile_id_fkey"
      columns: ["chosen_entry_id","profile_id"]
isOneToOne: false
      referencedRelation: "vocabulary_entries"
      referencedColumns: ["id","profile_id"]
    },{
      foreignKeyName: "utterances_profile_id_fkey"
      columns: ["profile_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "utterances_recording_id_profile_id_fkey"
      columns: ["recording_id","profile_id"]
isOneToOne: false
      referencedRelation: "recordings"
      referencedColumns: ["id","profile_id"]
    }
                  ]
                },"vocabulary_entries": {
                  Row: {
                    "child_pronunciation_text": string | null,"concept_id": string | null,"created_at": string,"id": string,"is_favorite": boolean,"language": Database["public"]['Enums']["language"],"profile_id": string,"target_text": string,"updated_at": string,"usage_count": number
                  }
                  ComputedFields: never
                  Insert: {
                    "child_pronunciation_text"?: string | null,"concept_id"?: string | null,"created_at"?: string,"id"?: string,"is_favorite"?: boolean,"language": Database["public"]['Enums']["language"],"profile_id": string,"target_text": string,"updated_at"?: string,"usage_count"?: number
                  }
                  Update: {
                    "child_pronunciation_text"?: string | null,"concept_id"?: string | null,"created_at"?: string,"id"?: string,"is_favorite"?: boolean,"language"?: Database["public"]['Enums']["language"],"profile_id"?: string,"target_text"?: string,"updated_at"?: string,"usage_count"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "vocabulary_entries_concept_id_profile_id_fkey"
      columns: ["concept_id","profile_id"]
isOneToOne: false
      referencedRelation: "concepts"
      referencedColumns: ["id","profile_id"]
    },{
      foreignKeyName: "vocabulary_entries_profile_id_fkey"
      columns: ["profile_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "is_profile_member":
{ Args: { "p_profile_id": string,"p_roles"?: (Database["public"]['Enums']["member_role"])[] }; Returns: boolean
                           },
"storage_profile_id":
{ Args: { "object_name": string }; Returns: string
                           }
          }
          Enums: {
            "language": "ru"|"es"|"en","member_role": "owner"|"editor"|"viewer","rule_position": "any"|"start"|"middle"|"end"
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
      Row: infer R
    }
    ? R
    : never
  : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
  ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
  : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "graphql_public": {
          Enums: {
            
          }
        },"public": {
          Enums: {
            "language": ["ru", "es", "en"],"member_role": ["owner", "editor", "viewer"],"rule_position": ["any", "start", "middle", "end"]
          }
        }
} as const
