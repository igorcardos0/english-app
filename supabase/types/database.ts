
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "public": {
          Tables: {
            "achievements": {
                  Row: {
                    "code": string,"created_at": string,"description_pt": string,"sort_order": number,"title_pt": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "code": string,"created_at"?: string,"description_pt": string,"sort_order": number,"title_pt": string,"updated_at"?: string
                  }
                  Update: {
                    "code"?: string,"created_at"?: string,"description_pt"?: string,"sort_order"?: number,"title_pt"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"ai_usage": {
                  Row: {
                    "count": number,"day": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "count"?: number,"day": string,"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "count"?: number,"day"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "ai_usage_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"audit_log": {
                  Row: {
                    "action": string,"actor_id": string | null,"created_at": string,"details": NonNullable<Json>,"id": number,"target_id": string | null,"target_type": string
                  }
                  ComputedFields: never
                  Insert: {
                    "action": string,"actor_id"?: string | null,"created_at"?: string,"details"?: NonNullable<Json>,"id"?: never,"target_id"?: string | null,"target_type": string
                  }
                  Update: {
                    "action"?: string,"actor_id"?: string | null,"created_at"?: string,"details"?: NonNullable<Json>,"id"?: never,"target_id"?: string | null,"target_type"?: string
                  }
                  Relationships: [
                    
                  ]
                },"bans": {
                  Row: {
                    "created_at": string,"created_by": string | null,"expires_at": string | null,"id": string,"kind": Database["public"]['Enums']["ban_kind"],"reason": string,"revoked_at": string | null,"revoked_by": string | null,"starts_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by"?: string | null,"expires_at"?: string | null,"id"?: string,"kind": Database["public"]['Enums']["ban_kind"],"reason": string,"revoked_at"?: string | null,"revoked_by"?: string | null,"starts_at"?: string,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string | null,"expires_at"?: string | null,"id"?: string,"kind"?: Database["public"]['Enums']["ban_kind"],"reason"?: string,"revoked_at"?: string | null,"revoked_by"?: string | null,"starts_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "bans_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "bans_revoked_by_fkey"
      columns: ["revoked_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "bans_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"blocks": {
                  Row: {
                    "blocked_id": string,"blocker_id": string,"created_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "blocked_id": string,"blocker_id"?: string,"created_at"?: string
                  }
                  Update: {
                    "blocked_id"?: string,"blocker_id"?: string,"created_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "blocks_blocked_id_fkey"
      columns: ["blocked_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "blocks_blocker_id_fkey"
      columns: ["blocker_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"chat_members": {
                  Row: {
                    "joined_at": string,"room_id": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "joined_at"?: string,"room_id": string,"user_id": string
                  }
                  Update: {
                    "joined_at"?: string,"room_id"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "chat_members_room_id_fkey"
      columns: ["room_id"]
isOneToOne: false
      referencedRelation: "chat_rooms"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "chat_members_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"chat_reads": {
                  Row: {
                    "last_read_at": string,"room_id": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "last_read_at"?: string,"room_id": string,"user_id": string
                  }
                  Update: {
                    "last_read_at"?: string,"room_id"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "chat_reads_room_id_fkey"
      columns: ["room_id"]
isOneToOne: false
      referencedRelation: "chat_rooms"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "chat_reads_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"chat_rooms": {
                  Row: {
                    "class_id": string | null,"created_at": string,"created_by": string | null,"direct_key": string | null,"id": string,"kind": Database["public"]['Enums']["room_kind"]
                  }
                  ComputedFields: never
                  Insert: {
                    "class_id"?: string | null,"created_at"?: string,"created_by"?: string | null,"direct_key"?: string | null,"id"?: string,"kind": Database["public"]['Enums']["room_kind"]
                  }
                  Update: {
                    "class_id"?: string | null,"created_at"?: string,"created_by"?: string | null,"direct_key"?: string | null,"id"?: string,"kind"?: Database["public"]['Enums']["room_kind"]
                  }
                  Relationships: [
                    {
      foreignKeyName: "chat_rooms_class_id_fkey"
      columns: ["class_id"]
isOneToOne: true
      referencedRelation: "classes"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "chat_rooms_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"class_join_attempts": {
                  Row: {
                    "attempted_at": string,"id": number,"success": boolean,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "attempted_at"?: string,"id"?: never,"success"?: boolean,"user_id": string
                  }
                  Update: {
                    "attempted_at"?: string,"id"?: never,"success"?: boolean,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "class_join_attempts_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"class_members": {
                  Row: {
                    "class_id": string,"joined_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "class_id": string,"joined_at"?: string,"user_id": string
                  }
                  Update: {
                    "class_id"?: string,"joined_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "class_members_class_id_fkey"
      columns: ["class_id"]
isOneToOne: false
      referencedRelation: "classes"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "class_members_user_id_fkey"
      columns: ["user_id"]
isOneToOne: true
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"classes": {
                  Row: {
                    "created_at": string,"created_by": string | null,"emblem_color": string,"emblem_symbol": string,"id": string,"invite_code": string,"name": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by"?: string | null,"emblem_color": string,"emblem_symbol": string,"id"?: string,"invite_code": string,"name": string,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string | null,"emblem_color"?: string,"emblem_symbol"?: string,"id"?: string,"invite_code"?: string,"name"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "classes_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"content_reports": {
                  Row: {
                    "created_at": string,"details": string | null,"game_type": string | null,"id": string,"reason": Database["public"]['Enums']["content_report_reason"],"reporter_id": string | null,"resolution_note": string | null,"resolved_at": string | null,"resolved_by": string | null,"sentence_id": string | null,"stage_id": string | null,"status": Database["public"]['Enums']["report_status"],"word_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"details"?: string | null,"game_type"?: string | null,"id"?: string,"reason": Database["public"]['Enums']["content_report_reason"],"reporter_id"?: string | null,"resolution_note"?: string | null,"resolved_at"?: string | null,"resolved_by"?: string | null,"sentence_id"?: string | null,"stage_id"?: string | null,"status"?: Database["public"]['Enums']["report_status"],"word_id"?: string | null
                  }
                  Update: {
                    "created_at"?: string,"details"?: string | null,"game_type"?: string | null,"id"?: string,"reason"?: Database["public"]['Enums']["content_report_reason"],"reporter_id"?: string | null,"resolution_note"?: string | null,"resolved_at"?: string | null,"resolved_by"?: string | null,"sentence_id"?: string | null,"stage_id"?: string | null,"status"?: Database["public"]['Enums']["report_status"],"word_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "content_reports_game_type_fkey"
      columns: ["game_type"]
isOneToOne: false
      referencedRelation: "game_types"
      referencedColumns: ["code"]
    },{
      foreignKeyName: "content_reports_reporter_id_fkey"
      columns: ["reporter_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "content_reports_resolved_by_fkey"
      columns: ["resolved_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "content_reports_sentence_id_fkey"
      columns: ["sentence_id"]
isOneToOne: false
      referencedRelation: "sentences"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "content_reports_stage_id_fkey"
      columns: ["stage_id"]
isOneToOne: false
      referencedRelation: "stages"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "content_reports_word_id_fkey"
      columns: ["word_id"]
isOneToOne: false
      referencedRelation: "words"
      referencedColumns: ["id"]
    }
                  ]
                },"daily_stats": {
                  Row: {
                    "active_seconds": number,"created_at": string,"day": string,"games_completed": number,"games_failed": number,"perfect_games": number,"updated_at": string,"user_id": string,"xp": number
                  }
                  ComputedFields: never
                  Insert: {
                    "active_seconds"?: number,"created_at"?: string,"day": string,"games_completed"?: number,"games_failed"?: number,"perfect_games"?: number,"updated_at"?: string,"user_id": string,"xp"?: number
                  }
                  Update: {
                    "active_seconds"?: number,"created_at"?: string,"day"?: string,"games_completed"?: number,"games_failed"?: number,"perfect_games"?: number,"updated_at"?: string,"user_id"?: string,"xp"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "daily_stats_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"game_sessions": {
                  Row: {
                    "completed_at": string | null,"correct": number | null,"duration_seconds": number | null,"game_type": string,"id": string,"items": number | null,"local_day": string | null,"mode": Database["public"]['Enums']["session_mode"],"perfect": boolean,"reject_reason": string | null,"stage_id": string | null,"started_at": string,"status": Database["public"]['Enums']["session_status"],"user_id": string,"wrong": number | null,"xp_awarded": number
                  }
                  ComputedFields: never
                  Insert: {
                    "completed_at"?: string | null,"correct"?: number | null,"duration_seconds"?: number | null,"game_type": string,"id"?: string,"items"?: number | null,"local_day"?: string | null,"mode": Database["public"]['Enums']["session_mode"],"perfect"?: boolean,"reject_reason"?: string | null,"stage_id"?: string | null,"started_at"?: string,"status"?: Database["public"]['Enums']["session_status"],"user_id": string,"wrong"?: number | null,"xp_awarded"?: number
                  }
                  Update: {
                    "completed_at"?: string | null,"correct"?: number | null,"duration_seconds"?: number | null,"game_type"?: string,"id"?: string,"items"?: number | null,"local_day"?: string | null,"mode"?: Database["public"]['Enums']["session_mode"],"perfect"?: boolean,"reject_reason"?: string | null,"stage_id"?: string | null,"started_at"?: string,"status"?: Database["public"]['Enums']["session_status"],"user_id"?: string,"wrong"?: number | null,"xp_awarded"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "game_sessions_game_type_fkey"
      columns: ["game_type"]
isOneToOne: false
      referencedRelation: "game_types"
      referencedColumns: ["code"]
    },{
      foreignKeyName: "game_sessions_stage_id_fkey"
      columns: ["stage_id"]
isOneToOne: false
      referencedRelation: "stages"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "game_sessions_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"game_types": {
                  Row: {
                    "active": boolean,"code": string,"created_at": string,"max_items": number,"min_apt": number,"min_items": number,"min_seconds": number,"min_seconds_per_item": number,"name_pt": string,"review_allowed": boolean,"review_min_items": number | null,"sort_order": number,"updated_at": string,"uses_sentences": boolean
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"code": string,"created_at"?: string,"max_items": number,"min_apt": number,"min_items": number,"min_seconds": number,"min_seconds_per_item": number,"name_pt": string,"review_allowed"?: boolean,"review_min_items"?: number | null,"sort_order": number,"updated_at"?: string,"uses_sentences"?: boolean
                  }
                  Update: {
                    "active"?: boolean,"code"?: string,"created_at"?: string,"max_items"?: number,"min_apt"?: number,"min_items"?: number,"min_seconds"?: number,"min_seconds_per_item"?: number,"name_pt"?: string,"review_allowed"?: boolean,"review_min_items"?: number | null,"sort_order"?: number,"updated_at"?: string,"uses_sentences"?: boolean
                  }
                  Relationships: [
                    
                  ]
                },"levels": {
                  Row: {
                    "cefr": string,"code": string,"created_at": string,"description": string | null,"id": string,"position": number,"published": boolean,"title": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "cefr": string,"code": string,"created_at"?: string,"description"?: string | null,"id"?: string,"position": number,"published"?: boolean,"title": string,"updated_at"?: string
                  }
                  Update: {
                    "cefr"?: string,"code"?: string,"created_at"?: string,"description"?: string | null,"id"?: string,"position"?: number,"published"?: boolean,"title"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"messages": {
                  Row: {
                    "body": string,"client_id": string | null,"created_at": string,"deleted_at": string | null,"deleted_by": string | null,"id": string,"room_id": string,"sender_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "body": string,"client_id"?: string | null,"created_at"?: string,"deleted_at"?: string | null,"deleted_by"?: string | null,"id"?: string,"room_id": string,"sender_id"?: string | null
                  }
                  Update: {
                    "body"?: string,"client_id"?: string | null,"created_at"?: string,"deleted_at"?: string | null,"deleted_by"?: string | null,"id"?: string,"room_id"?: string,"sender_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "messages_deleted_by_fkey"
      columns: ["deleted_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "messages_room_id_fkey"
      columns: ["room_id"]
isOneToOne: false
      referencedRelation: "chat_rooms"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "messages_sender_id_fkey"
      columns: ["sender_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"moderated_messages": {
                  Row: {
                    "deleted_at": string,"deleted_by": string | null,"message_id": string,"original_body": string,"reason": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "deleted_at"?: string,"deleted_by"?: string | null,"message_id": string,"original_body": string,"reason"?: string | null
                  }
                  Update: {
                    "deleted_at"?: string,"deleted_by"?: string | null,"message_id"?: string,"original_body"?: string,"reason"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "moderated_messages_deleted_by_fkey"
      columns: ["deleted_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "moderated_messages_message_id_fkey"
      columns: ["message_id"]
isOneToOne: true
      referencedRelation: "messages"
      referencedColumns: ["id"]
    }
                  ]
                },"profanity_terms": {
                  Row: {
                    "created_at": string,"id": string,"lang": string,"term": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"lang": string,"term": string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"lang"?: string,"term"?: string
                  }
                  Relationships: [
                    
                  ]
                },"profiles": {
                  Row: {
                    "adult_confirmed": boolean,"avatar_key": string,"created_at": string,"daily_goal_minutes": number,"display_name": string,"id": string,"onboarded_at": string | null,"role": Database["public"]['Enums']["app_role"],"suspended_until": string | null,"terms_accepted_at": string,"terms_version": string,"timezone": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "adult_confirmed": boolean,"avatar_key"?: string,"created_at"?: string,"daily_goal_minutes"?: number,"display_name": string,"id": string,"onboarded_at"?: string | null,"role"?: Database["public"]['Enums']["app_role"],"suspended_until"?: string | null,"terms_accepted_at": string,"terms_version": string,"timezone"?: string,"updated_at"?: string
                  }
                  Update: {
                    "adult_confirmed"?: boolean,"avatar_key"?: string,"created_at"?: string,"daily_goal_minutes"?: number,"display_name"?: string,"id"?: string,"onboarded_at"?: string | null,"role"?: Database["public"]['Enums']["app_role"],"suspended_until"?: string | null,"terms_accepted_at"?: string,"terms_version"?: string,"timezone"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"push_subscriptions": {
                  Row: {
                    "auth_key": string,"created_at": string,"endpoint": string,"failure_count": number,"id": string,"last_success_at": string | null,"p256dh": string,"user_agent": string | null,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "auth_key": string,"created_at"?: string,"endpoint": string,"failure_count"?: number,"id"?: string,"last_success_at"?: string | null,"p256dh": string,"user_agent"?: string | null,"user_id": string
                  }
                  Update: {
                    "auth_key"?: string,"created_at"?: string,"endpoint"?: string,"failure_count"?: number,"id"?: string,"last_success_at"?: string | null,"p256dh"?: string,"user_agent"?: string | null,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "push_subscriptions_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"reports": {
                  Row: {
                    "created_at": string,"details": string | null,"id": string,"message_id": string | null,"message_snapshot": string | null,"reason": Database["public"]['Enums']["report_reason"],"reported_user_id": string | null,"reporter_id": string | null,"resolution_note": string | null,"resolved_at": string | null,"resolved_by": string | null,"status": Database["public"]['Enums']["report_status"]
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"details"?: string | null,"id"?: string,"message_id"?: string | null,"message_snapshot"?: string | null,"reason": Database["public"]['Enums']["report_reason"],"reported_user_id"?: string | null,"reporter_id"?: string | null,"resolution_note"?: string | null,"resolved_at"?: string | null,"resolved_by"?: string | null,"status"?: Database["public"]['Enums']["report_status"]
                  }
                  Update: {
                    "created_at"?: string,"details"?: string | null,"id"?: string,"message_id"?: string | null,"message_snapshot"?: string | null,"reason"?: Database["public"]['Enums']["report_reason"],"reported_user_id"?: string | null,"reporter_id"?: string | null,"resolution_note"?: string | null,"resolved_at"?: string | null,"resolved_by"?: string | null,"status"?: Database["public"]['Enums']["report_status"]
                  }
                  Relationships: [
                    {
      foreignKeyName: "reports_message_id_fkey"
      columns: ["message_id"]
isOneToOne: false
      referencedRelation: "messages"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "reports_reported_user_id_fkey"
      columns: ["reported_user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "reports_reporter_id_fkey"
      columns: ["reporter_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "reports_resolved_by_fkey"
      columns: ["resolved_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"sentences": {
                  Row: {
                    "created_at": string,"en": string,"id": string,"key": string,"position": number,"pt": string,"published": boolean,"stage_id": string,"target_word_id": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"en": string,"id"?: string,"key": string,"position": number,"pt": string,"published"?: boolean,"stage_id": string,"target_word_id"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"en"?: string,"id"?: string,"key"?: string,"position"?: number,"pt"?: string,"published"?: boolean,"stage_id"?: string,"target_word_id"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "sentences_stage_id_fkey"
      columns: ["stage_id"]
isOneToOne: false
      referencedRelation: "stages"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "sentences_target_word_id_fkey"
      columns: ["target_word_id"]
isOneToOne: false
      referencedRelation: "words"
      referencedColumns: ["id"]
    }
                  ]
                },"settings": {
                  Row: {
                    "ai_daily_limit": number,"ai_tutor_enabled": boolean,"chat_max_length": number,"chat_max_per_day": number,"chat_max_per_minute": number,"default_daily_goal_minutes": number,"id": number,"season_end": string,"season_name": string,"season_start": string,"updated_at": string,"updated_by": string | null,"xp_daily_cap": number,"xp_game_base": number,"xp_game_cap": number,"xp_per_correct": number,"xp_perfect_bonus": number
                  }
                  ComputedFields: never
                  Insert: {
                    "ai_daily_limit"?: number,"ai_tutor_enabled"?: boolean,"chat_max_length"?: number,"chat_max_per_day"?: number,"chat_max_per_minute"?: number,"default_daily_goal_minutes"?: number,"id"?: number,"season_end": string,"season_name": string,"season_start": string,"updated_at"?: string,"updated_by"?: string | null,"xp_daily_cap"?: number,"xp_game_base"?: number,"xp_game_cap"?: number,"xp_per_correct"?: number,"xp_perfect_bonus"?: number
                  }
                  Update: {
                    "ai_daily_limit"?: number,"ai_tutor_enabled"?: boolean,"chat_max_length"?: number,"chat_max_per_day"?: number,"chat_max_per_minute"?: number,"default_daily_goal_minutes"?: number,"id"?: number,"season_end"?: string,"season_name"?: string,"season_start"?: string,"updated_at"?: string,"updated_by"?: string | null,"xp_daily_cap"?: number,"xp_game_base"?: number,"xp_game_cap"?: number,"xp_per_correct"?: number,"xp_perfect_bonus"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "settings_updated_by_fkey"
      columns: ["updated_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"stage_crossword_entries": {
                  Row: {
                    "created_at": string,"direction": string,"number": number,"stage_id": string,"start_col": number,"start_row": number,"word_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"direction": string,"number": number,"stage_id": string,"start_col": number,"start_row": number,"word_id": string
                  }
                  Update: {
                    "created_at"?: string,"direction"?: string,"number"?: number,"stage_id"?: string,"start_col"?: number,"start_row"?: number,"word_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "stage_crossword_entries_stage_word_fkey"
      columns: ["stage_id","word_id"]
isOneToOne: true
      referencedRelation: "stage_words"
      referencedColumns: ["stage_id","word_id"]
    }
                  ]
                },"stage_progress": {
                  Row: {
                    "completed_at": string | null,"created_at": string,"game_types_completed": (string)[],"stage_id": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "completed_at"?: string | null,"created_at"?: string,"game_types_completed"?: (string)[],"stage_id": string,"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "completed_at"?: string | null,"created_at"?: string,"game_types_completed"?: (string)[],"stage_id"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "stage_progress_stage_id_fkey"
      columns: ["stage_id"]
isOneToOne: false
      referencedRelation: "stages"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "stage_progress_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"stage_words": {
                  Row: {
                    "position": number,"stage_id": string,"word_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "position": number,"stage_id": string,"word_id": string
                  }
                  Update: {
                    "position"?: number,"stage_id"?: string,"word_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "stage_words_stage_id_fkey"
      columns: ["stage_id"]
isOneToOne: false
      referencedRelation: "stages"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "stage_words_word_id_fkey"
      columns: ["word_id"]
isOneToOne: false
      referencedRelation: "words"
      referencedColumns: ["id"]
    }
                  ]
                },"stages": {
                  Row: {
                    "created_at": string,"id": string,"key": string,"level_id": string,"position": number,"published": boolean,"title": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"key": string,"level_id": string,"position": number,"published"?: boolean,"title": string,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"key"?: string,"level_id"?: string,"position"?: number,"published"?: boolean,"title"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "stages_level_id_fkey"
      columns: ["level_id"]
isOneToOne: false
      referencedRelation: "levels"
      referencedColumns: ["id"]
    }
                  ]
                },"streak_reminders": {
                  Row: {
                    "created_at": string,"day": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"day": string,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"day"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "streak_reminders_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"streaks": {
                  Row: {
                    "created_at": string,"current": number,"freezes": number,"last_active_date": string | null,"longest": number,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"current"?: number,"freezes"?: number,"last_active_date"?: string | null,"longest"?: number,"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"current"?: number,"freezes"?: number,"last_active_date"?: string | null,"longest"?: number,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "streaks_user_id_fkey"
      columns: ["user_id"]
isOneToOne: true
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"user_achievements": {
                  Row: {
                    "achievement_code": string,"context": NonNullable<Json>,"unlocked_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "achievement_code": string,"context"?: NonNullable<Json>,"unlocked_at"?: string,"user_id": string
                  }
                  Update: {
                    "achievement_code"?: string,"context"?: NonNullable<Json>,"unlocked_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "user_achievements_achievement_code_fkey"
      columns: ["achievement_code"]
isOneToOne: false
      referencedRelation: "achievements"
      referencedColumns: ["code"]
    },{
      foreignKeyName: "user_achievements_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"user_stats": {
                  Row: {
                    "created_at": string,"games_completed": number,"messages_sent": number,"perfect_games": number,"stages_completed": number,"updated_at": string,"user_id": string,"words_learned": number,"xp_total": number
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"games_completed"?: number,"messages_sent"?: number,"perfect_games"?: number,"stages_completed"?: number,"updated_at"?: string,"user_id": string,"words_learned"?: number,"xp_total"?: number
                  }
                  Update: {
                    "created_at"?: string,"games_completed"?: number,"messages_sent"?: number,"perfect_games"?: number,"stages_completed"?: number,"updated_at"?: string,"user_id"?: string,"words_learned"?: number,"xp_total"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "user_stats_user_id_fkey"
      columns: ["user_id"]
isOneToOne: true
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"word_progress": {
                  Row: {
                    "box": number,"created_at": string,"last_seen_at": string,"learned_at": string | null,"next_review_date": string,"times_correct": number,"times_wrong": number,"user_id": string,"word_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "box"?: number,"created_at"?: string,"last_seen_at"?: string,"learned_at"?: string | null,"next_review_date": string,"times_correct"?: number,"times_wrong"?: number,"user_id": string,"word_id": string
                  }
                  Update: {
                    "box"?: number,"created_at"?: string,"last_seen_at"?: string,"learned_at"?: string | null,"next_review_date"?: string,"times_correct"?: number,"times_wrong"?: number,"user_id"?: string,"word_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "word_progress_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "word_progress_word_id_fkey"
      columns: ["word_id"]
isOneToOne: false
      referencedRelation: "words"
      referencedColumns: ["id"]
    }
                  ]
                },"words": {
                  Row: {
                    "created_at": string,"crossword_clue": string,"distractors_en": (string)[],"distractors_pt": (string)[],"emoji": string | null,"en": string,"example_en": string,"example_pt": string,"id": string,"key": string,"part_of_speech": Database["public"]['Enums']["part_of_speech"],"pt": string,"published": boolean,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"crossword_clue": string,"distractors_en": (string)[],"distractors_pt": (string)[],"emoji"?: string | null,"en": string,"example_en": string,"example_pt": string,"id"?: string,"key": string,"part_of_speech": Database["public"]['Enums']["part_of_speech"],"pt": string,"published"?: boolean,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"crossword_clue"?: string,"distractors_en"?: (string)[],"distractors_pt"?: (string)[],"emoji"?: string | null,"en"?: string,"example_en"?: string,"example_pt"?: string,"id"?: string,"key"?: string,"part_of_speech"?: Database["public"]['Enums']["part_of_speech"],"pt"?: string,"published"?: boolean,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "admin_ban_user":
{ Args: { "p_reason": string,"p_user_id": string }; Returns: undefined
                           },
"admin_create_class":
{ Args: { "p_emblem_color": string,"p_emblem_symbol": string,"p_name": string }; Returns: Json
                           },
"admin_delete_message":
{ Args: { "p_message_id": string,"p_reason"?: string }; Returns: undefined
                           },
"admin_delete_user":
{ Args: { "p_reason"?: string,"p_user_id": string }; Returns: undefined
                           },
"admin_lift_suspension":
{ Args: { "p_user_id": string }; Returns: undefined
                           },
"admin_list_classes":
{ Args: Record<PropertyKey, never>; Returns: {
              "created_at": string,"emblem_color": string,"emblem_symbol": string,"id": string,"invite_code": string,"members": number,"name": string
            }[]
                           },
"admin_list_users":
{ Args: { "p_class_id"?: string,"p_limit"?: number,"p_no_class"?: boolean,"p_offset"?: number,"p_order"?: string,"p_role"?: Database["public"]['Enums']["app_role"],"p_search"?: string,"p_status"?: string }; Returns: {
              "avatar_key": string,"banned": boolean,"class_id": string,"class_name": string,"created_at": string,"current_streak": number,"display_name": string,"email": string,"id": string,"last_active_date": string,"last_sign_in_at": string,"role": Database["public"]['Enums']["app_role"],"suspended_until": string,"total_count": number,"xp_total": number
            }[]
                           },
"admin_list_xp_anomalies":
{ Args: { "p_days"?: number }; Returns: {
              "completed_games": number,"days_at_cap": number,"display_name": string,"median_time_ratio": number,"reason": string,"user_id": string
            }[]
                           },
"admin_move_users":
{ Args: { "p_class_id": string,"p_reason"?: string,"p_user_ids": (string)[] }; Returns: number
                           },
"admin_regenerate_invite_code":
{ Args: { "p_class_id": string,"p_reason"?: string }; Returns: string
                           },
"admin_resolve_content_report":
{ Args: { "p_id": string,"p_note"?: string,"p_status": Database["public"]['Enums']["report_status"] }; Returns: undefined
                           },
"admin_resolve_report":
{ Args: { "p_note"?: string,"p_report_id": string,"p_status": Database["public"]['Enums']["report_status"] }; Returns: undefined
                           },
"admin_restore_message":
{ Args: { "p_message_id": string }; Returns: undefined
                           },
"admin_set_published":
{ Args: { "p_entity": string,"p_id": string,"p_published": boolean,"p_reason"?: string }; Returns: undefined
                           },
"admin_set_role":
{ Args: { "p_reason"?: string,"p_role": Database["public"]['Enums']["app_role"],"p_user_id": string }; Returns: undefined
                           },
"admin_suspend_user":
{ Args: { "p_reason": string,"p_until": string,"p_user_id": string }; Returns: undefined
                           },
"admin_unban_user":
{ Args: { "p_user_id": string }; Returns: undefined
                           },
"admin_update_class":
{ Args: { "p_class_id": string,"p_emblem_color": string,"p_emblem_symbol": string,"p_name": string }; Returns: Json
                           },
"admin_update_settings":
{ Args: { "p_patch": Json,"p_reason"?: string }; Returns: Json
                           },
"app_period_bounds":
{ Args: { "p_period": string }; Returns: {
              "end_day": string,"start_day": string
            }[]
                           },
"app_today":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"assert_active_user":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"assert_admin":
{ Args: Record<PropertyKey, never>; Returns: undefined
                           },
"award_achievement":
{ Args: { "p_code": string,"p_context"?: Json,"p_user_id": string }; Returns: boolean
                           },
"award_weekly_class_champions":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"calc_game_xp":
{ Args: { "p_base": number,"p_cap": number,"p_correct": number,"p_items": number,"p_per_correct": number,"p_perfect_bonus": number,"p_wrong": number }; Returns: number
                           },
"can_access_room":
{ Args: { "p_room": string }; Returns: boolean
                           },
"claim_streak_reminder_targets":
{ Args: Record<PropertyKey, never>; Returns: {
              "auth_key": string,"current_streak": number,"endpoint": string,"p256dh": string,"subscription_id": string,"user_id": string
            }[]
                           },
"class_to_jsonb":
{ Args: { "p_class_id": string }; Returns: Json
                           },
"clean_user_text":
{ Args: { "p_allow_newline"?: boolean,"p_text": string }; Returns: string
                           },
"complete_game_session":
{ Args: { "p_correct": number,"p_items": number,"p_session_id": string,"p_word_results"?: Json,"p_wrong": number }; Returns: Json
                           },
"consume_ai_quota":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"contains_contact_info":
{ Args: { "p_text": string }; Returns: boolean
                           },
"contains_profanity":
{ Args: { "p_text": string }; Returns: boolean
                           },
"delete_my_account":
{ Args: Record<PropertyKey, never>; Returns: undefined
                           },
"delete_user_cascade":
{ Args: { "p_action": string,"p_details"?: Json,"p_user_id": string }; Returns: undefined
                           },
"display_name_error":
{ Args: { "p_name": string }; Returns: string
                           },
"due_reviews":
{ Args: { "p_limit"?: number }; Returns: {
              "box": number,"crossword_clue": string,"distractors_en": (string)[],"distractors_pt": (string)[],"emoji": string,"en": string,"example_en": string,"example_pt": string,"key": string,"next_review_date": string,"part_of_speech": Database["public"]['Enums']["part_of_speech"],"pt": string,"word_id": string
            }[]
                           },
"generate_invite_code":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"get_home_summary":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"get_my_chat_rooms":
{ Args: Record<PropertyKey, never>; Returns: {
              "class_id": string,"kind": Database["public"]['Enums']["room_kind"],"last_message_at": string,"last_message_preview": string,"last_message_sender_id": string,"other_avatar_key": string,"other_display_name": string,"other_user_id": string,"room_id": string,"title": string,"unread_count": number
            }[]
                           },
"get_or_create_direct_room":
{ Args: { "p_other": string }; Returns: string
                           },
"get_public_profile":
{ Args: { "p_profile_id": string }; Returns: {
              "achievements": (string)[],"avatar_key": string,"blocked_by_me": boolean,"class_emblem_color": string,"class_emblem_symbol": string,"class_id": string,"class_name": string,"display_name": string,"id": string,"level": number
            }[]
                           },
"get_public_profiles":
{ Args: { "p_ids": (string)[] }; Returns: {
              "avatar_key": string,"display_name": string,"id": string
            }[]
                           },
"get_ranking":
{ Args: { "p_limit"?: number,"p_mode"?: string,"p_my_class_only"?: boolean,"p_period": string,"p_scope": string }; Returns: {
              "avatar_key": string,"emblem_color": string,"emblem_symbol": string,"entity_id": string,"is_me": boolean,"members": number,"name": string,"rank": number,"xp": number
            }[]
                           },
"get_stage_content":
{ Args: { "p_stage_id": string }; Returns: Json
                           },
"get_study_path":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"is_admin":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"is_banned":
{ Args: { "p_user_id": string }; Returns: boolean
                           },
"join_class_by_code":
{ Args: { "p_code": string }; Returns: Json
                           },
"leave_class":
{ Args: Record<PropertyKey, never>; Returns: undefined
                           },
"leitner_interval_days":
{ Args: { "p_box": number }; Returns: number
                           },
"level_for_xp":
{ Args: { "p_xp": number }; Returns: number
                           },
"mark_room_read":
{ Args: { "p_room_id": string }; Returns: string
                           },
"my_class_id":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"normalize_audit_reason":
{ Args: { "p_reason": string }; Returns: string
                           },
"normalize_chat_text":
{ Args: { "p_text": string }; Returns: string
                           },
"purge_expired_data":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"record_push_results":
{ Args: { "p_failed"?: (string)[],"p_gone"?: (string)[],"p_ok"?: (string)[] }; Returns: Json
                           },
"report_content":
{ Args: { "p_details"?: string,"p_game_type": string,"p_reason": Database["public"]['Enums']["content_report_reason"],"p_sentence_id": string,"p_stage_id": string,"p_word_id": string }; Returns: string
                           },
"report_message":
{ Args: { "p_details"?: string,"p_message_id": string,"p_reason": Database["public"]['Enums']["report_reason"] }; Returns: string
                           },
"report_rate_limited":
{ Args: { "p_user_id": string }; Returns: boolean
                           },
"report_user":
{ Args: { "p_details"?: string,"p_reason": Database["public"]['Enums']["report_reason"],"p_user_id": string }; Returns: string
                           },
"save_push_subscription":
{ Args: { "p_auth_key": string,"p_endpoint": string,"p_p256dh": string,"p_user_agent"?: string }; Returns: string
                           },
"search_public_profiles":
{ Args: { "p_limit"?: number,"p_query": string }; Returns: {
              "avatar_key": string,"display_name": string,"id": string
            }[]
                           },
"stage_crossword_layout":
{ Args: { "p_stage_id": string }; Returns: Json
                           },
"stage_game_compat":
{ Args: { "p_stage_ids": (string)[] }; Returns: {
              "apt": number,"compatible": boolean,"game_type": string,"min_apt": number,"sort_order": number,"stage_id": string
            }[]
                           },
"start_game_session":
{ Args: { "p_game_type": string,"p_mode"?: Database["public"]['Enums']["session_mode"],"p_stage_id": string }; Returns: Json
                           },
"streak_display":
{ Args: { "p_current": number,"p_freezes": number,"p_last_active_date": string,"p_today": string }; Returns: number
                           },
"streak_next":
{ Args: { "p_current": number,"p_freezes": number,"p_last_active_date": string,"p_longest": number,"p_today": string }; Returns: Record<string, unknown>
                           },
"study_path_rows":
{ Args: { "p_user_id": string }; Returns: {
              "completed": boolean,"game_types_completed": (string)[],"games_completed": number,"level_cefr": string,"level_code": string,"level_description": string,"level_id": string,"level_position": number,"level_title": string,"ord": number,"stage_id": string,"stage_key": string,"stage_position": number,"stage_title": string,"unlocked": boolean
            }[]
                           },
"time_window_achievement":
{ Args: { "p_ts": string }; Returns: string
                           },
"write_audit":
{ Args: { "p_action": string,"p_details"?: Json,"p_target_id": string,"p_target_type": string }; Returns: undefined
                           },
"xp_for_level":
{ Args: { "p_level": number }; Returns: number
                           }
          }
          Enums: {
            "app_role": "student"|"admin","ban_kind": "suspension"|"ban","content_report_reason": "wrong_translation"|"typo"|"bad_example"|"bad_image"|"offensive"|"other","part_of_speech": "noun"|"verb"|"adjective"|"adverb"|"pronoun"|"preposition"|"conjunction"|"interjection"|"determiner"|"numeral"|"phrase","report_reason": "harassment"|"spam"|"scam"|"hate"|"sexual"|"other","report_status": "open"|"resolved"|"dismissed","room_kind": "general"|"class"|"direct","session_mode": "stage"|"review"|"free","session_status": "started"|"completed"|"failed"|"rejected"|"expired"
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
            "app_role": ["student", "admin"],"ban_kind": ["suspension", "ban"],"content_report_reason": ["wrong_translation", "typo", "bad_example", "bad_image", "offensive", "other"],"part_of_speech": ["noun", "verb", "adjective", "adverb", "pronoun", "preposition", "conjunction", "interjection", "determiner", "numeral", "phrase"],"report_reason": ["harassment", "spam", "scam", "hate", "sexual", "other"],"report_status": ["open", "resolved", "dismissed"],"room_kind": ["general", "class", "direct"],"session_mode": ["stage", "review", "free"],"session_status": ["started", "completed", "failed", "rejected", "expired"]
          }
        }
} as const
