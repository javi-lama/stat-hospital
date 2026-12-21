
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "public": {
          Tables: {
            "daily_clinical_logs": {
                  Row: {
                    "bh_completed": boolean | null,"created_at": string | null,"evo_author": string | null,"evo_completed": boolean | null,"id": string,"log_date": string,"patient_id": string
                  }
                  Insert: {
                    "bh_completed"?: boolean | null,"created_at"?: string | null,"evo_author"?: string | null,"evo_completed"?: boolean | null,"id"?: string,"log_date": string,"patient_id": string
                  }
                  Update: {
                    "bh_completed"?: boolean | null,"created_at"?: string | null,"evo_author"?: string | null,"evo_completed"?: boolean | null,"id"?: string,"log_date"?: string,"patient_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "daily_clinical_logs_patient_id_fkey"
      columns: ["patient_id"]
isOneToOne: false
      referencedRelation: "patients"
      referencedColumns: ["id"]
    }
                  ]
                },"daily_tracking": {
                  Row: {
                    "assigned_md": string | null,"bh_done": boolean,"evos_done": boolean,"id": string,"patient_id": string,"tracking_date": string,"updated_at": string,"ward_id": string
                  }
                  Insert: {
                    "assigned_md"?: string | null,"bh_done"?: boolean,"evos_done"?: boolean,"id"?: string,"patient_id": string,"tracking_date": string,"updated_at"?: string,"ward_id": string
                  }
                  Update: {
                    "assigned_md"?: string | null,"bh_done"?: boolean,"evos_done"?: boolean,"id"?: string,"patient_id"?: string,"tracking_date"?: string,"updated_at"?: string,"ward_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "daily_tracking_patient_id_fkey"
      columns: ["patient_id"]
isOneToOne: false
      referencedRelation: "patients"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "daily_tracking_ward_id_fkey"
      columns: ["ward_id"]
isOneToOne: false
      referencedRelation: "wards"
      referencedColumns: ["id"]
    }
                  ]
                },"patients": {
                  Row: {
                    "admission_date": string,"bed_number": string,"created_at": string,"deleted_at": string | null,"diagnosis": string | null,"id": string,"status": Database["public"]['Enums']["patient_status"] | null,"ward_id": string
                  }
                  Insert: {
                    "admission_date"?: string,"bed_number": string,"created_at"?: string,"deleted_at"?: string | null,"diagnosis"?: string | null,"id"?: string,"status"?: Database["public"]['Enums']["patient_status"] | null,"ward_id": string
                  }
                  Update: {
                    "admission_date"?: string,"bed_number"?: string,"created_at"?: string,"deleted_at"?: string | null,"diagnosis"?: string | null,"id"?: string,"status"?: Database["public"]['Enums']["patient_status"] | null,"ward_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "patients_ward_id_fkey"
      columns: ["ward_id"]
isOneToOne: false
      referencedRelation: "wards"
      referencedColumns: ["id"]
    }
                  ]
                },"profiles": {
                  Row: {
                    "created_at": string,"first_name": string | null,"id": string,"last_name": string | null,"role": Database["public"]['Enums']["user_role"],"ward_id": string | null
                  }
                  Insert: {
                    "created_at"?: string,"first_name"?: string | null,"id": string,"last_name"?: string | null,"role"?: Database["public"]['Enums']["user_role"],"ward_id"?: string | null
                  }
                  Update: {
                    "created_at"?: string,"first_name"?: string | null,"id"?: string,"last_name"?: string | null,"role"?: Database["public"]['Enums']["user_role"],"ward_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "profiles_ward_id_fkey"
      columns: ["ward_id"]
isOneToOne: false
      referencedRelation: "wards"
      referencedColumns: ["id"]
    }
                  ]
                },"system_alerts": {
                  Row: {
                    "acknowledged_at": string | null,"alert_type": string,"created_at": string,"id": string,"message": string,"metadata": Json | null,"severity": string
                  }
                  Insert: {
                    "acknowledged_at"?: string | null,"alert_type": string,"created_at"?: string,"id"?: string,"message": string,"metadata"?: Json | null,"severity": string
                  }
                  Update: {
                    "acknowledged_at"?: string | null,"alert_type"?: string,"created_at"?: string,"id"?: string,"message"?: string,"metadata"?: Json | null,"severity"?: string
                  }
                  Relationships: [
                    
                  ]
                },"tasks": {
                  Row: {
                    "category": string | null,"created_at": string,"deleted_at": string | null,"description": string,"due_date": string,"id": string,"is_completed": boolean | null,"patient_id": string,"steps": Json | null,"type": Database["public"]['Enums']["task_type"],"ward_id": string,"workflow_type": string | null
                  }
                  Insert: {
                    "category"?: string | null,"created_at"?: string,"deleted_at"?: string | null,"description": string,"due_date"?: string,"id"?: string,"is_completed"?: boolean | null,"patient_id": string,"steps"?: Json | null,"type"?: Database["public"]['Enums']["task_type"],"ward_id": string,"workflow_type"?: string | null
                  }
                  Update: {
                    "category"?: string | null,"created_at"?: string,"deleted_at"?: string | null,"description"?: string,"due_date"?: string,"id"?: string,"is_completed"?: boolean | null,"patient_id"?: string,"steps"?: Json | null,"type"?: Database["public"]['Enums']["task_type"],"ward_id"?: string,"workflow_type"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "tasks_patient_id_fkey"
      columns: ["patient_id"]
isOneToOne: false
      referencedRelation: "patients"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "tasks_ward_id_fkey"
      columns: ["ward_id"]
isOneToOne: false
      referencedRelation: "wards"
      referencedColumns: ["id"]
    }
                  ]
                },"tasks_archive": {
                  Row: {
                    "archive_reason": string,"archived_at": string,"created_at": string,"deleted_at": string | null,"description": string,"due_date": string | null,"id": string,"is_completed": boolean | null,"patient_id": string,"steps": Json | null,"type": string,"ward_id": string | null
                  }
                  Insert: {
                    "archive_reason": string,"archived_at"?: string,"created_at": string,"deleted_at"?: string | null,"description": string,"due_date"?: string | null,"id": string,"is_completed"?: boolean | null,"patient_id": string,"steps"?: Json | null,"type": string,"ward_id"?: string | null
                  }
                  Update: {
                    "archive_reason"?: string,"archived_at"?: string,"created_at"?: string,"deleted_at"?: string | null,"description"?: string,"due_date"?: string | null,"id"?: string,"is_completed"?: boolean | null,"patient_id"?: string,"steps"?: Json | null,"type"?: string,"ward_id"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"wards": {
                  Row: {
                    "created_at": string | null,"id": string,"name": string
                  }
                  Insert: {
                    "created_at"?: string | null,"id"?: string,"name": string
                  }
                  Update: {
                    "created_at"?: string | null,"id"?: string,"name"?: string
                  }
                  Relationships: [
                    
                  ]
                }
          }
          Views: {
            "v_system_health": {
                  Row: {
                    "active_tasks": number | null,"archived_tasks": number | null,"last_archive_run": string | null,"pending_alerts": number | null
                  }
                  Relationships: [
                    
                  ]
                }
          }
          Functions: {
            "archive_old_tasks":
{ Args: Record<PropertyKey, never>; Returns: number
                           },
"check_task_health":
{ Args: Record<PropertyKey, never>; Returns: undefined
                           },
"clear_ward_day":
{ Args: { "p_due_date": string,"p_ward_id": string }; Returns: {
              "cleared_count": number,"deleted_at": string
            }[]
                           },
"discharge_bed":
{ Args: { "p_patient_id": string }; Returns: string
                           },
"import_pending_tasks":
{ Args: { "p_target_date": string,"p_ward_id": string }; Returns: {
              "already_there": number,"imported": number
            }[]
                           },
"import_previous_assignments":
{ Args: { "p_target_date": string,"p_ward_id": string }; Returns: number
                           },
"is_valid_task_steps":
{ Args: { "p_steps": Json }; Returns: boolean
                           },
"lima_today":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"move_patient_bed":
{ Args: { "p_patient_id": string,"p_target_bed_number": string }; Returns: boolean
                           },
"restore_bed":
{ Args: { "p_patient_id": string }; Returns: string
                           },
"undo_discharge_bed":
{ Args: { "p_new_patient_id": string,"p_previous_patient_id": string }; Returns: string
                           }
          }
          Enums: {
            "patient_status": "stable"|"critical"|"discharge_ready","task_type": "lab"|"imaging"|"admin"|"procedure"|"consult"|"paperwork"|"supervision","user_role": "resident"|"attending"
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
  "public": {
          Enums: {
            "patient_status": ["stable", "critical", "discharge_ready"],"task_type": ["lab", "imaging", "admin", "procedure", "consult", "paperwork", "supervision"],"user_role": ["resident", "attending"]
          }
        }
} as const
