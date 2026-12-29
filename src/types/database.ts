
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
            "ad_campaigns": {
                  Row: {
                    "alternate": string,"business_id": string,"context": string,"created_at": string | null,"days": number,"device": string,"hour_from": number,"hour_to": number,"id": string,"image": string,"note": string,"region": string,"slot": string,"starts": string,"status": string,"title": string,"url": string,"weekdays": (number)[]
                  }
                  ComputedFields: never
                  Insert: {
                    "alternate": string,"business_id": string,"context": string,"created_at"?: string | null,"days": number,"device": string,"hour_from": number,"hour_to": number,"id"?: string,"image": string,"note"?: string,"region": string,"slot": string,"starts": string,"status"?: string,"title": string,"url": string,"weekdays": (number)[]
                  }
                  Update: {
                    "alternate"?: string,"business_id"?: string,"context"?: string,"created_at"?: string | null,"days"?: number,"device"?: string,"hour_from"?: number,"hour_to"?: number,"id"?: string,"image"?: string,"note"?: string,"region"?: string,"slot"?: string,"starts"?: string,"status"?: string,"title"?: string,"url"?: string,"weekdays"?: (number)[]
                  }
                  Relationships: [
                    {
      foreignKeyName: "ad_campaigns_business_id_fkey"
      columns: ["business_id"]
isOneToOne: false
      referencedRelation: "businesses"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "ad_campaigns_slot_fkey"
      columns: ["slot"]
isOneToOne: false
      referencedRelation: "ad_rates"
      referencedColumns: ["id"]
    }
                  ]
                },"ad_events": {
                  Row: {
                    "business_id": string,"created_at": string,"id": number,"kind": string,"target": string,"variant": string,"visitor": string
                  }
                  ComputedFields: never
                  Insert: {
                    "business_id": string,"created_at"?: string,"id"?: never,"kind": string,"target": string,"variant": string,"visitor": string
                  }
                  Update: {
                    "business_id"?: string,"created_at"?: string,"id"?: never,"kind"?: string,"target"?: string,"variant"?: string,"visitor"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "ad_events_business_id_fkey"
      columns: ["business_id"]
isOneToOne: false
      referencedRelation: "businesses"
      referencedColumns: ["id"]
    }
                  ]
                },"ad_log": {
                  Row: {
                    "action": string,"actor": string | null,"business_id": string | null,"created_at": string | null,"detail": string,"id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "action": string,"actor"?: string | null,"business_id"?: string | null,"created_at"?: string | null,"detail": string,"id"?: string
                  }
                  Update: {
                    "action"?: string,"actor"?: string | null,"business_id"?: string | null,"created_at"?: string | null,"detail"?: string,"id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "ad_log_business_id_fkey"
      columns: ["business_id"]
isOneToOne: false
      referencedRelation: "businesses"
      referencedColumns: ["id"]
    }
                  ]
                },"ad_orders": {
                  Row: {
                    "allowance": number,"amount": number,"business_id": string,"campaign_id": string | null,"canceled": boolean | null,"charge": string | null,"created_at": string,"credit": number,"credit_source": string | null,"expires": string,"id": string,"invoice": string | null,"method": string,"paid_at": string | null,"pix": string | null,"rate": string,"status": string,"subscription": string | null,"valid_until": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "allowance"?: number,"amount": number,"business_id": string,"campaign_id"?: string | null,"canceled"?: boolean | null,"charge"?: string | null,"created_at"?: string,"credit"?: number,"credit_source"?: string | null,"expires"?: string,"id"?: string,"invoice"?: string | null,"method": string,"paid_at"?: string | null,"pix"?: string | null,"rate": string,"status"?: string,"subscription"?: string | null,"valid_until"?: string | null
                  }
                  Update: {
                    "allowance"?: number,"amount"?: number,"business_id"?: string,"campaign_id"?: string | null,"canceled"?: boolean | null,"charge"?: string | null,"created_at"?: string,"credit"?: number,"credit_source"?: string | null,"expires"?: string,"id"?: string,"invoice"?: string | null,"method"?: string,"paid_at"?: string | null,"pix"?: string | null,"rate"?: string,"status"?: string,"subscription"?: string | null,"valid_until"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "ad_orders_business_id_fkey"
      columns: ["business_id"]
isOneToOne: false
      referencedRelation: "businesses"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "ad_orders_campaign_id_fkey"
      columns: ["campaign_id"]
isOneToOne: false
      referencedRelation: "ad_campaigns"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "ad_orders_credit_source_fkey"
      columns: ["credit_source"]
isOneToOne: false
      referencedRelation: "ad_orders"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "ad_orders_rate_fkey"
      columns: ["rate"]
isOneToOne: false
      referencedRelation: "ad_rates"
      referencedColumns: ["id"]
    }
                  ]
                },"ad_partnerships": {
                  Row: {
                    "business_id": string,"created_at": string | null,"creator": string,"id": string,"proposal": string,"status": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "business_id": string,"created_at"?: string | null,"creator": string,"id"?: string,"proposal": string,"status"?: string | null
                  }
                  Update: {
                    "business_id"?: string,"created_at"?: string | null,"creator"?: string,"id"?: string,"proposal"?: string,"status"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "ad_partnerships_business_id_fkey"
      columns: ["business_id"]
isOneToOne: false
      referencedRelation: "businesses"
      referencedColumns: ["id"]
    }
                  ]
                },"ad_rates": {
                  Row: {
                    "capacity": number,"coupons": number,"credit": number,"discount": number,"enabled": boolean,"id": string,"label": string,"prices": (number)[],"products": number
                  }
                  ComputedFields: never
                  Insert: {
                    "capacity"?: number,"coupons"?: number,"credit"?: number,"discount"?: number,"enabled"?: boolean,"id": string,"label": string,"prices": (number)[],"products"?: number
                  }
                  Update: {
                    "capacity"?: number,"coupons"?: number,"credit"?: number,"discount"?: number,"enabled"?: boolean,"id"?: string,"label"?: string,"prices"?: (number)[],"products"?: number
                  }
                  Relationships: [
                    
                  ]
                },"admin_audit_logs": {
                  Row: {
                    "action": string,"actor_id": string | null,"created_at": string,"id": number,"metadata": NonNullable<Json>,"reason": string | null,"target_id": string | null,"target_type": string
                  }
                  ComputedFields: never
                  Insert: {
                    "action": string,"actor_id"?: string | null,"created_at"?: string,"id"?: never,"metadata"?: NonNullable<Json>,"reason"?: string | null,"target_id"?: string | null,"target_type": string
                  }
                  Update: {
                    "action"?: string,"actor_id"?: string | null,"created_at"?: string,"id"?: never,"metadata"?: NonNullable<Json>,"reason"?: string | null,"target_id"?: string | null,"target_type"?: string
                  }
                  Relationships: [
                    
                  ]
                },"app_releases": {
                  Row: {
                    "created_at": string,"created_by": string | null,"id": string,"items": (string)[],"published_at": string | null,"status": string,"title": string,"updated_at": string,"updated_by": string | null,"version": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by"?: string | null,"id"?: string,"items"?: (string)[],"published_at"?: string | null,"status"?: string,"title": string,"updated_at"?: string,"updated_by"?: string | null,"version": string
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string | null,"id"?: string,"items"?: (string)[],"published_at"?: string | null,"status"?: string,"title"?: string,"updated_at"?: string,"updated_by"?: string | null,"version"?: string
                  }
                  Relationships: [
                    
                  ]
                },"audience_age_checks": {
                  Row: {
                    "expires_at": string,"id": string,"provider_session": string | null,"return_path": string,"user_id": string | null,"verified_at": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "expires_at": string,"id"?: string,"provider_session"?: string | null,"return_path": string,"user_id"?: string | null,"verified_at"?: string | null
                  }
                  Update: {
                    "expires_at"?: string,"id"?: string,"provider_session"?: string | null,"return_path"?: string,"user_id"?: string | null,"verified_at"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"businesses": {
                  Row: {
                    "bio": string,"category": string,"cnpj": string,"contact": string,"cover": string,"created_at": string | null,"customer": string | null,"document": string,"id": string,"legal": string,"logo": string,"name": string,"note": string,"owner_id": string,"phone": string,"region": string,"site": string,"slug": string,"status": string,"storefront": boolean
                  }
                  ComputedFields: never
                  Insert: {
                    "bio": string,"category": string,"cnpj": string,"contact": string,"cover": string,"created_at"?: string | null,"customer"?: string | null,"document": string,"id"?: string,"legal": string,"logo": string,"name": string,"note"?: string,"owner_id": string,"phone": string,"region": string,"site": string,"slug": string,"status"?: string,"storefront"?: boolean
                  }
                  Update: {
                    "bio"?: string,"category"?: string,"cnpj"?: string,"contact"?: string,"cover"?: string,"created_at"?: string | null,"customer"?: string | null,"document"?: string,"id"?: string,"legal"?: string,"logo"?: string,"name"?: string,"note"?: string,"owner_id"?: string,"phone"?: string,"region"?: string,"site"?: string,"slug"?: string,"status"?: string,"storefront"?: boolean
                  }
                  Relationships: [
                    
                  ]
                },"commission_rules": {
                  Row: {
                    "applies_to_tips": boolean,"created_at": string,"decided_at": string | null,"decided_by": string | null,"decision_reason": string | null,"effective_from": string,"id": string,"proposed_by": string | null,"rate_bps": number,"reason": string,"status": Database["public"]['Enums']["commission_rule_status"],"version": number
                  }
                  ComputedFields: never
                  Insert: {
                    "applies_to_tips"?: boolean,"created_at"?: string,"decided_at"?: string | null,"decided_by"?: string | null,"decision_reason"?: string | null,"effective_from": string,"id"?: string,"proposed_by"?: string | null,"rate_bps": number,"reason": string,"status"?: Database["public"]['Enums']["commission_rule_status"],"version": number
                  }
                  Update: {
                    "applies_to_tips"?: boolean,"created_at"?: string,"decided_at"?: string | null,"decided_by"?: string | null,"decision_reason"?: string | null,"effective_from"?: string,"id"?: string,"proposed_by"?: string | null,"rate_bps"?: number,"reason"?: string,"status"?: Database["public"]['Enums']["commission_rule_status"],"version"?: number
                  }
                  Relationships: [
                    
                  ]
                },"consent_records": {
                  Row: {
                    "consent_type": string,"created_at": string,"granted": boolean,"id": string,"user_id": string,"version": string
                  }
                  ComputedFields: never
                  Insert: {
                    "consent_type": string,"created_at"?: string,"granted": boolean,"id"?: string,"user_id": string,"version": string
                  }
                  Update: {
                    "consent_type"?: string,"created_at"?: string,"granted"?: boolean,"id"?: string,"user_id"?: string,"version"?: string
                  }
                  Relationships: [
                    
                  ]
                },"conversations": {
                  Row: {
                    "created_at": string,"creator_id": string,"creator_unread": number,"fan_id": string,"fan_unread": number,"id": string,"last_message_at": string | null,"last_message_preview": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"creator_id": string,"creator_unread"?: number,"fan_id": string,"fan_unread"?: number,"id"?: string,"last_message_at"?: string | null,"last_message_preview"?: string
                  }
                  Update: {
                    "created_at"?: string,"creator_id"?: string,"creator_unread"?: number,"fan_id"?: string,"fan_unread"?: number,"id"?: string,"last_message_at"?: string | null,"last_message_preview"?: string
                  }
                  Relationships: [
                    
                  ]
                },"creator_commission_acceptances": {
                  Row: {
                    "accepted_at": string,"creator_id": string,"rule_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "accepted_at"?: string,"creator_id": string,"rule_id": string
                  }
                  Update: {
                    "accepted_at"?: string,"creator_id"?: string,"rule_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "creator_commission_acceptances_rule_id_fkey"
      columns: ["rule_id"]
isOneToOne: false
      referencedRelation: "commission_rules"
      referencedColumns: ["id"]
    }
                  ]
                },"creator_payout_accounts": {
                  Row: {
                    "created_at": string,"creator_id": string,"document_last4": string,"provider": string,"provider_account_id": string,"status": string,"updated_at": string,"wallet_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"creator_id": string,"document_last4": string,"provider": string,"provider_account_id": string,"status"?: string,"updated_at"?: string,"wallet_id": string
                  }
                  Update: {
                    "created_at"?: string,"creator_id"?: string,"document_last4"?: string,"provider"?: string,"provider_account_id"?: string,"status"?: string,"updated_at"?: string,"wallet_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"creator_pix_keys": {
                  Row: {
                    "creator_id": string,"key_type": string,"key_value": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "creator_id": string,"key_type": string,"key_value": string,"updated_at"?: string
                  }
                  Update: {
                    "creator_id"?: string,"key_type"?: string,"key_value"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"creator_verifications": {
                  Row: {
                    "appeal_text": string | null,"appealed_at": string | null,"birth_date": string,"created_at": string,"decided_at": string | null,"decided_by": string | null,"decision_reason": string | null,"document_back_path": string | null,"document_front_path": string,"id": string,"legal_name": string,"selfie_path": string,"status": Database["public"]['Enums']["verification_status"],"submitted_at": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "appeal_text"?: string | null,"appealed_at"?: string | null,"birth_date": string,"created_at"?: string,"decided_at"?: string | null,"decided_by"?: string | null,"decision_reason"?: string | null,"document_back_path"?: string | null,"document_front_path": string,"id"?: string,"legal_name": string,"selfie_path": string,"status"?: Database["public"]['Enums']["verification_status"],"submitted_at"?: string,"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "appeal_text"?: string | null,"appealed_at"?: string | null,"birth_date"?: string,"created_at"?: string,"decided_at"?: string | null,"decided_by"?: string | null,"decision_reason"?: string | null,"document_back_path"?: string | null,"document_front_path"?: string,"id"?: string,"legal_name"?: string,"selfie_path"?: string,"status"?: Database["public"]['Enums']["verification_status"],"submitted_at"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"entitlements": {
                  Row: {
                    "granted_at": string,"id": string,"kind": string,"order_id": string,"revoked_at": string | null,"target_id": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "granted_at"?: string,"id"?: string,"kind": string,"order_id": string,"revoked_at"?: string | null,"target_id": string,"user_id": string
                  }
                  Update: {
                    "granted_at"?: string,"id"?: string,"kind"?: string,"order_id"?: string,"revoked_at"?: string | null,"target_id"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "entitlements_order_id_fkey"
      columns: ["order_id"]
isOneToOne: true
      referencedRelation: "orders"
      referencedColumns: ["id"]
    }
                  ]
                },"event_rsvps": {
                  Row: {
                    "event_id": string,"participant_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "event_id": string,"participant_id": string
                  }
                  Update: {
                    "event_id"?: string,"participant_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "event_rsvps_event_id_fkey"
      columns: ["event_id"]
isOneToOne: false
      referencedRelation: "events"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "event_rsvps_participant_id_fkey"
      columns: ["participant_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "event_rsvps_participant_id_fkey"
      columns: ["participant_id"]
isOneToOne: false
      referencedRelation: "public_profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"events": {
                  Row: {
                    "admission": string,"banner_id": string | null,"city": string | null,"description": string,"id": string,"modality": string,"online_url": string | null,"organizer_id": string,"starts_at": string,"status": string,"ticket_url": string | null,"time_zone": string,"title": string,"venue": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "admission": string,"banner_id"?: string | null,"city"?: string | null,"description": string,"id"?: string,"modality": string,"online_url"?: string | null,"organizer_id": string,"starts_at": string,"status"?: string,"ticket_url"?: string | null,"time_zone": string,"title": string,"venue"?: string | null
                  }
                  Update: {
                    "admission"?: string,"banner_id"?: string | null,"city"?: string | null,"description"?: string,"id"?: string,"modality"?: string,"online_url"?: string | null,"organizer_id"?: string,"starts_at"?: string,"status"?: string,"ticket_url"?: string | null,"time_zone"?: string,"title"?: string,"venue"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "events_organizer_id_fkey"
      columns: ["organizer_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "events_organizer_id_fkey"
      columns: ["organizer_id"]
isOneToOne: false
      referencedRelation: "public_profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"feature_flags": {
                  Row: {
                    "description": string,"enabled": boolean,"key": string,"updated_at": string,"updated_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "description"?: string,"enabled"?: boolean,"key": string,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Update: {
                    "description"?: string,"enabled"?: boolean,"key"?: string,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"follows": {
                  Row: {
                    "created_at": string,"creator_id": string,"follower_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"creator_id": string,"follower_id": string
                  }
                  Update: {
                    "created_at"?: string,"creator_id"?: string,"follower_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"ledger_accounts": {
                  Row: {
                    "code": string,"created_at": string,"kind": string,"owner_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "code": string,"created_at"?: string,"kind": string,"owner_id"?: string | null
                  }
                  Update: {
                    "code"?: string,"created_at"?: string,"kind"?: string,"owner_id"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"ledger_entries": {
                  Row: {
                    "created_at": string,"id": number,"kind": string,"memo": string,"order_id": string | null,"payment_event_id": string | null,"withdrawal_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: never,"kind": string,"memo"?: string,"order_id"?: string | null,"payment_event_id"?: string | null,"withdrawal_id"?: string | null
                  }
                  Update: {
                    "created_at"?: string,"id"?: never,"kind"?: string,"memo"?: string,"order_id"?: string | null,"payment_event_id"?: string | null,"withdrawal_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "ledger_entries_order_id_fkey"
      columns: ["order_id"]
isOneToOne: false
      referencedRelation: "orders"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "ledger_entries_payment_event_id_fkey"
      columns: ["payment_event_id"]
isOneToOne: false
      referencedRelation: "payment_events"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "ledger_entries_withdrawal_id_fkey"
      columns: ["withdrawal_id"]
isOneToOne: false
      referencedRelation: "withdrawals"
      referencedColumns: ["id"]
    }
                  ]
                },"ledger_lines": {
                  Row: {
                    "account_code": string,"credit_cents": number,"debit_cents": number,"entry_id": number,"id": number
                  }
                  ComputedFields: never
                  Insert: {
                    "account_code": string,"credit_cents"?: number,"debit_cents"?: number,"entry_id": number,"id"?: never
                  }
                  Update: {
                    "account_code"?: string,"credit_cents"?: number,"debit_cents"?: number,"entry_id"?: number,"id"?: never
                  }
                  Relationships: [
                    {
      foreignKeyName: "ledger_lines_account_code_fkey"
      columns: ["account_code"]
isOneToOne: false
      referencedRelation: "ledger_accounts"
      referencedColumns: ["code"]
    },{
      foreignKeyName: "ledger_lines_entry_id_fkey"
      columns: ["entry_id"]
isOneToOne: false
      referencedRelation: "ledger_entries"
      referencedColumns: ["id"]
    }
                  ]
                },"message_broadcasts": {
                  Row: {
                    "body": string,"content_attestation_version": string | null,"content_attested_at": string | null,"created_at": string,"creator_id": string,"id": string,"price_cents": number | null,"recipients": number
                  }
                  ComputedFields: never
                  Insert: {
                    "body"?: string,"content_attestation_version"?: string | null,"content_attested_at"?: string | null,"created_at"?: string,"creator_id": string,"id": string,"price_cents"?: number | null,"recipients"?: number
                  }
                  Update: {
                    "body"?: string,"content_attestation_version"?: string | null,"content_attested_at"?: string | null,"created_at"?: string,"creator_id"?: string,"id"?: string,"price_cents"?: number | null,"recipients"?: number
                  }
                  Relationships: [
                    
                  ]
                },"message_media": {
                  Row: {
                    "creator_id": string,"duration_seconds": number | null,"height": number | null,"id": string,"kind": string,"message_id": string,"position": number,"poster_path": string | null,"storage_path": string,"width": number | null
                  }
                  ComputedFields: never
                  Insert: {
                    "creator_id": string,"duration_seconds"?: number | null,"height"?: number | null,"id"?: string,"kind": string,"message_id": string,"position"?: number,"poster_path"?: string | null,"storage_path": string,"width"?: number | null
                  }
                  Update: {
                    "creator_id"?: string,"duration_seconds"?: number | null,"height"?: number | null,"id"?: string,"kind"?: string,"message_id"?: string,"position"?: number,"poster_path"?: string | null,"storage_path"?: string,"width"?: number | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "message_media_message_id_fkey"
      columns: ["message_id"]
isOneToOne: false
      referencedRelation: "messages"
      referencedColumns: ["id"]
    }
                  ]
                },"messages": {
                  Row: {
                    "body": string,"broadcast_id": string | null,"content_attestation_version": string | null,"content_attested_at": string | null,"conversation_id": string,"created_at": string,"deleted_at": string | null,"delivered_at": string | null,"id": string,"pending_unread": boolean,"price_cents": number | null,"read_at": string | null,"sender_id": string,"voice_seconds": number | null
                  }
                  ComputedFields: never
                  Insert: {
                    "body"?: string,"broadcast_id"?: string | null,"content_attestation_version"?: string | null,"content_attested_at"?: string | null,"conversation_id": string,"created_at"?: string,"deleted_at"?: string | null,"delivered_at"?: string | null,"id": string,"pending_unread"?: boolean,"price_cents"?: number | null,"read_at"?: string | null,"sender_id": string,"voice_seconds"?: number | null
                  }
                  Update: {
                    "body"?: string,"broadcast_id"?: string | null,"content_attestation_version"?: string | null,"content_attested_at"?: string | null,"conversation_id"?: string,"created_at"?: string,"deleted_at"?: string | null,"delivered_at"?: string | null,"id"?: string,"pending_unread"?: boolean,"price_cents"?: number | null,"read_at"?: string | null,"sender_id"?: string,"voice_seconds"?: number | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "messages_broadcast_id_fkey"
      columns: ["broadcast_id"]
isOneToOne: false
      referencedRelation: "message_broadcasts"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "messages_conversation_id_fkey"
      columns: ["conversation_id"]
isOneToOne: false
      referencedRelation: "conversations"
      referencedColumns: ["id"]
    }
                  ]
                },"notification_prefs": {
                  Row: {
                    "email_account": boolean,"email_messages": boolean,"email_sales": boolean,"inapp_engagement": boolean,"inapp_new_posts": boolean,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "email_account"?: boolean,"email_messages"?: boolean,"email_sales"?: boolean,"inapp_engagement"?: boolean,"inapp_new_posts"?: boolean,"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "email_account"?: boolean,"email_messages"?: boolean,"email_sales"?: boolean,"inapp_engagement"?: boolean,"inapp_new_posts"?: boolean,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"notifications": {
                  Row: {
                    "actor_id": string | null,"body": string,"created_at": string,"email_status": string,"emailed_at": string | null,"id": number,"kind": string,"link": string,"read_at": string | null,"title": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "actor_id"?: string | null,"body"?: string,"created_at"?: string,"email_status"?: string,"emailed_at"?: string | null,"id"?: never,"kind": string,"link"?: string,"read_at"?: string | null,"title": string,"user_id": string
                  }
                  Update: {
                    "actor_id"?: string | null,"body"?: string,"created_at"?: string,"email_status"?: string,"emailed_at"?: string | null,"id"?: never,"kind"?: string,"link"?: string,"read_at"?: string | null,"title"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"orders": {
                  Row: {
                    "actual_fee_cents": number | null,"buyer_id": string,"commission_bps": number,"commission_cents": number,"commission_rule_id": string,"commission_rule_version": number,"created_at": string,"creator_id": string,"creator_net_cents": number,"description": string,"external_fees_cents": number,"gross_cents": number,"id": string,"idempotency_key": string,"kind": Database["public"]['Enums']["order_kind"],"method": string,"paid_at": string | null,"period_months": number,"promotion_id": string | null,"provider": string | null,"provider_ref": string | null,"provider_subscription_id": string | null,"renewal_of": string | null,"renewal_price_cents": number | null,"split_cents": number,"status": Database["public"]['Enums']["order_status"],"target_id": string,"tip_message": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "actual_fee_cents"?: number | null,"buyer_id": string,"commission_bps": number,"commission_cents": number,"commission_rule_id": string,"commission_rule_version": number,"created_at"?: string,"creator_id": string,"creator_net_cents": number,"description"?: string,"external_fees_cents"?: number,"gross_cents": number,"id"?: string,"idempotency_key": string,"kind": Database["public"]['Enums']["order_kind"],"method": string,"paid_at"?: string | null,"period_months"?: number,"promotion_id"?: string | null,"provider"?: string | null,"provider_ref"?: string | null,"provider_subscription_id"?: string | null,"renewal_of"?: string | null,"renewal_price_cents"?: number | null,"split_cents"?: number,"status"?: Database["public"]['Enums']["order_status"],"target_id": string,"tip_message"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "actual_fee_cents"?: number | null,"buyer_id"?: string,"commission_bps"?: number,"commission_cents"?: number,"commission_rule_id"?: string,"commission_rule_version"?: number,"created_at"?: string,"creator_id"?: string,"creator_net_cents"?: number,"description"?: string,"external_fees_cents"?: number,"gross_cents"?: number,"id"?: string,"idempotency_key"?: string,"kind"?: Database["public"]['Enums']["order_kind"],"method"?: string,"paid_at"?: string | null,"period_months"?: number,"promotion_id"?: string | null,"provider"?: string | null,"provider_ref"?: string | null,"provider_subscription_id"?: string | null,"renewal_of"?: string | null,"renewal_price_cents"?: number | null,"split_cents"?: number,"status"?: Database["public"]['Enums']["order_status"],"target_id"?: string,"tip_message"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "orders_commission_rule_id_fkey"
      columns: ["commission_rule_id"]
isOneToOne: false
      referencedRelation: "commission_rules"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "orders_promotion_id_fkey"
      columns: ["promotion_id"]
isOneToOne: false
      referencedRelation: "subscription_promotions"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "orders_renewal_of_fkey"
      columns: ["renewal_of"]
isOneToOne: false
      referencedRelation: "orders"
      referencedColumns: ["id"]
    }
                  ]
                },"package_items": {
                  Row: {
                    "duration_seconds": number | null,"height": number | null,"id": string,"kind": string,"position": number,"poster_path": string | null,"size_bytes": number | null,"storage_path": string,"version_id": string,"width": number | null
                  }
                  ComputedFields: never
                  Insert: {
                    "duration_seconds"?: number | null,"height"?: number | null,"id"?: string,"kind": string,"position"?: number,"poster_path"?: string | null,"size_bytes"?: number | null,"storage_path": string,"version_id": string,"width"?: number | null
                  }
                  Update: {
                    "duration_seconds"?: number | null,"height"?: number | null,"id"?: string,"kind"?: string,"position"?: number,"poster_path"?: string | null,"size_bytes"?: number | null,"storage_path"?: string,"version_id"?: string,"width"?: number | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "package_items_version_id_fkey"
      columns: ["version_id"]
isOneToOne: false
      referencedRelation: "package_versions"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "package_items_version_id_fkey"
      columns: ["version_id"]
isOneToOne: false
      referencedRelation: "public_packages"
      referencedColumns: ["version_id"]
    }
                  ]
                },"package_versions": {
                  Row: {
                    "audience": Database["public"]['Enums']["package_audience"],"category": string | null,"content_attestation_version": string | null,"content_attested_at": string | null,"cover_path": string | null,"created_at": string,"description": string,"id": string,"package_id": string,"price_cents": number,"published_at": string | null,"status": Database["public"]['Enums']["package_version_status"],"title": string,"version": number
                  }
                  ComputedFields: never
                  Insert: {
                    "audience"?: Database["public"]['Enums']["package_audience"],"category"?: string | null,"content_attestation_version"?: string | null,"content_attested_at"?: string | null,"cover_path"?: string | null,"created_at"?: string,"description"?: string,"id"?: string,"package_id": string,"price_cents": number,"published_at"?: string | null,"status"?: Database["public"]['Enums']["package_version_status"],"title": string,"version": number
                  }
                  Update: {
                    "audience"?: Database["public"]['Enums']["package_audience"],"category"?: string | null,"content_attestation_version"?: string | null,"content_attested_at"?: string | null,"cover_path"?: string | null,"created_at"?: string,"description"?: string,"id"?: string,"package_id"?: string,"price_cents"?: number,"published_at"?: string | null,"status"?: Database["public"]['Enums']["package_version_status"],"title"?: string,"version"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "package_versions_package_id_fkey"
      columns: ["package_id"]
isOneToOne: false
      referencedRelation: "packages"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "package_versions_package_id_fkey"
      columns: ["package_id"]
isOneToOne: false
      referencedRelation: "public_packages"
      referencedColumns: ["id"]
    }
                  ]
                },"packages": {
                  Row: {
                    "created_at": string,"creator_id": string,"current_version_id": string | null,"id": string,"published_at": string | null,"removed_reason": string | null,"status": Database["public"]['Enums']["package_status"],"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"creator_id": string,"current_version_id"?: string | null,"id": string,"published_at"?: string | null,"removed_reason"?: string | null,"status"?: Database["public"]['Enums']["package_status"],"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"creator_id"?: string,"current_version_id"?: string | null,"id"?: string,"published_at"?: string | null,"removed_reason"?: string | null,"status"?: Database["public"]['Enums']["package_status"],"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "packages_current_version_fk"
      columns: ["current_version_id"]
isOneToOne: false
      referencedRelation: "package_versions"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "packages_current_version_fk"
      columns: ["current_version_id"]
isOneToOne: false
      referencedRelation: "public_packages"
      referencedColumns: ["version_id"]
    }
                  ]
                },"payment_customers": {
                  Row: {
                    "cpf_last4": string,"created_at": string,"provider": string,"provider_customer_id": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "cpf_last4": string,"created_at"?: string,"provider": string,"provider_customer_id": string,"user_id": string
                  }
                  Update: {
                    "cpf_last4"?: string,"created_at"?: string,"provider"?: string,"provider_customer_id"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"payment_events": {
                  Row: {
                    "event_id": string,"id": string,"order_id": string | null,"payload": NonNullable<Json>,"provider": string,"received_at": string,"type": string
                  }
                  ComputedFields: never
                  Insert: {
                    "event_id": string,"id"?: string,"order_id"?: string | null,"payload"?: NonNullable<Json>,"provider": string,"received_at"?: string,"type": string
                  }
                  Update: {
                    "event_id"?: string,"id"?: string,"order_id"?: string | null,"payload"?: NonNullable<Json>,"provider"?: string,"received_at"?: string,"type"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "payment_events_order_id_fkey"
      columns: ["order_id"]
isOneToOne: false
      referencedRelation: "orders"
      referencedColumns: ["id"]
    }
                  ]
                },"payment_fee_settings": {
                  Row: {
                    "bps": number,"created_at": string,"created_by": string | null,"effective_from": string,"fixed_cents": number,"id": string,"method": string,"provider": string,"reason": string
                  }
                  ComputedFields: never
                  Insert: {
                    "bps"?: number,"created_at"?: string,"created_by"?: string | null,"effective_from"?: string,"fixed_cents"?: number,"id"?: string,"method": string,"provider": string,"reason"?: string
                  }
                  Update: {
                    "bps"?: number,"created_at"?: string,"created_by"?: string | null,"effective_from"?: string,"fixed_cents"?: number,"id"?: string,"method"?: string,"provider"?: string,"reason"?: string
                  }
                  Relationships: [
                    
                  ]
                },"permissions": {
                  Row: {
                    "description": string,"key": string
                  }
                  ComputedFields: never
                  Insert: {
                    "description": string,"key": string
                  }
                  Update: {
                    "description"?: string,"key"?: string
                  }
                  Relationships: [
                    
                  ]
                },"platform_feed_posts": {
                  Row: {
                    "body": string,"id": string,"media": NonNullable<Json>,"published_at": string,"title": string
                  }
                  ComputedFields: never
                  Insert: {
                    "body": string,"id": string,"media"?: NonNullable<Json>,"published_at"?: string,"title": string
                  }
                  Update: {
                    "body"?: string,"id"?: string,"media"?: NonNullable<Json>,"published_at"?: string,"title"?: string
                  }
                  Relationships: [
                    
                  ]
                },"platform_settings": {
                  Row: {
                    "description": string,"key": string,"updated_at": string,"updated_by": string | null,"value": NonNullable<Json>
                  }
                  ComputedFields: never
                  Insert: {
                    "description"?: string,"key": string,"updated_at"?: string,"updated_by"?: string | null,"value": NonNullable<Json>
                  }
                  Update: {
                    "description"?: string,"key"?: string,"updated_at"?: string,"updated_by"?: string | null,"value"?: NonNullable<Json>
                  }
                  Relationships: [
                    
                  ]
                },"post_comments": {
                  Row: {
                    "author_id": string,"body": string,"created_at": string,"id": string,"post_id": string,"status": Database["public"]['Enums']["comment_status"]
                  }
                  ComputedFields: never
                  Insert: {
                    "author_id": string,"body": string,"created_at"?: string,"id"?: string,"post_id": string,"status"?: Database["public"]['Enums']["comment_status"]
                  }
                  Update: {
                    "author_id"?: string,"body"?: string,"created_at"?: string,"id"?: string,"post_id"?: string,"status"?: Database["public"]['Enums']["comment_status"]
                  }
                  Relationships: [
                    {
      foreignKeyName: "post_comments_post_id_fkey"
      columns: ["post_id"]
isOneToOne: false
      referencedRelation: "feed_posts"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "post_comments_post_id_fkey"
      columns: ["post_id"]
isOneToOne: false
      referencedRelation: "posts"
      referencedColumns: ["id"]
    }
                  ]
                },"post_likes": {
                  Row: {
                    "created_at": string,"post_id": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"post_id": string,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"post_id"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "post_likes_post_id_fkey"
      columns: ["post_id"]
isOneToOne: false
      referencedRelation: "feed_posts"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "post_likes_post_id_fkey"
      columns: ["post_id"]
isOneToOne: false
      referencedRelation: "posts"
      referencedColumns: ["id"]
    }
                  ]
                },"post_media": {
                  Row: {
                    "created_at": string,"creator_id": string,"duration_seconds": number | null,"height": number | null,"id": string,"kind": string,"position": number,"post_id": string,"poster_path": string | null,"size_bytes": number | null,"storage_path": string,"width": number | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"creator_id": string,"duration_seconds"?: number | null,"height"?: number | null,"id"?: string,"kind"?: string,"position"?: number,"post_id": string,"poster_path"?: string | null,"size_bytes"?: number | null,"storage_path": string,"width"?: number | null
                  }
                  Update: {
                    "created_at"?: string,"creator_id"?: string,"duration_seconds"?: number | null,"height"?: number | null,"id"?: string,"kind"?: string,"position"?: number,"post_id"?: string,"poster_path"?: string | null,"size_bytes"?: number | null,"storage_path"?: string,"width"?: number | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "post_media_post_id_fkey"
      columns: ["post_id"]
isOneToOne: false
      referencedRelation: "feed_posts"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "post_media_post_id_fkey"
      columns: ["post_id"]
isOneToOne: false
      referencedRelation: "posts"
      referencedColumns: ["id"]
    }
                  ]
                },"posts": {
                  Row: {
                    "body": string,"content_attestation_version": string | null,"content_attested_at": string | null,"created_at": string,"creator_id": string,"id": string,"price_cents": number | null,"published_at": string | null,"removed_reason": string | null,"status": Database["public"]['Enums']["post_status"],"updated_at": string,"visibility": Database["public"]['Enums']["post_visibility"]
                  }
                  ComputedFields: never
                  Insert: {
                    "body"?: string,"content_attestation_version"?: string | null,"content_attested_at"?: string | null,"created_at"?: string,"creator_id": string,"id"?: string,"price_cents"?: number | null,"published_at"?: string | null,"removed_reason"?: string | null,"status"?: Database["public"]['Enums']["post_status"],"updated_at"?: string,"visibility"?: Database["public"]['Enums']["post_visibility"]
                  }
                  Update: {
                    "body"?: string,"content_attestation_version"?: string | null,"content_attested_at"?: string | null,"created_at"?: string,"creator_id"?: string,"id"?: string,"price_cents"?: number | null,"published_at"?: string | null,"removed_reason"?: string | null,"status"?: Database["public"]['Enums']["post_status"],"updated_at"?: string,"visibility"?: Database["public"]['Enums']["post_visibility"]
                  }
                  Relationships: [
                    
                  ]
                },"prd_ad_campaigns": {
                  Row: {
                    "alternate": string,"business_id": string,"context": string,"created_at": string | null,"days": number,"device": string,"hour_from": number,"hour_to": number,"id": string,"image": string,"note": string,"region": string,"slot": string,"starts": string,"status": string,"title": string,"url": string,"weekdays": (number)[]
                  }
                  ComputedFields: never
                  Insert: {
                    "alternate": string,"business_id": string,"context": string,"created_at"?: string | null,"days": number,"device": string,"hour_from": number,"hour_to": number,"id"?: string,"image": string,"note"?: string,"region": string,"slot": string,"starts": string,"status"?: string,"title": string,"url": string,"weekdays": (number)[]
                  }
                  Update: {
                    "alternate"?: string,"business_id"?: string,"context"?: string,"created_at"?: string | null,"days"?: number,"device"?: string,"hour_from"?: number,"hour_to"?: number,"id"?: string,"image"?: string,"note"?: string,"region"?: string,"slot"?: string,"starts"?: string,"status"?: string,"title"?: string,"url"?: string,"weekdays"?: (number)[]
                  }
                  Relationships: [
                    {
      foreignKeyName: "prd_ad_campaigns_business_id_fkey"
      columns: ["business_id"]
isOneToOne: false
      referencedRelation: "prd_businesses"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "prd_ad_campaigns_slot_fkey"
      columns: ["slot"]
isOneToOne: false
      referencedRelation: "prd_ad_rates"
      referencedColumns: ["id"]
    }
                  ]
                },"prd_ad_events": {
                  Row: {
                    "business_id": string,"created_at": string,"id": number,"kind": string,"target": string,"variant": string,"visitor": string
                  }
                  ComputedFields: never
                  Insert: {
                    "business_id": string,"created_at"?: string,"id"?: never,"kind": string,"target": string,"variant": string,"visitor": string
                  }
                  Update: {
                    "business_id"?: string,"created_at"?: string,"id"?: never,"kind"?: string,"target"?: string,"variant"?: string,"visitor"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "prd_ad_events_business_id_fkey"
      columns: ["business_id"]
isOneToOne: false
      referencedRelation: "prd_businesses"
      referencedColumns: ["id"]
    }
                  ]
                },"prd_ad_log": {
                  Row: {
                    "action": string,"actor": string | null,"business_id": string | null,"created_at": string | null,"detail": string,"id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "action": string,"actor"?: string | null,"business_id"?: string | null,"created_at"?: string | null,"detail": string,"id"?: string
                  }
                  Update: {
                    "action"?: string,"actor"?: string | null,"business_id"?: string | null,"created_at"?: string | null,"detail"?: string,"id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "prd_ad_log_business_id_fkey"
      columns: ["business_id"]
isOneToOne: false
      referencedRelation: "prd_businesses"
      referencedColumns: ["id"]
    }
                  ]
                },"prd_ad_orders": {
                  Row: {
                    "allowance": number,"amount": number,"business_id": string,"campaign_id": string | null,"canceled": boolean | null,"charge": string | null,"created_at": string,"credit": number,"credit_source": string | null,"expires": string,"id": string,"invoice": string | null,"method": string,"paid_at": string | null,"pix": string | null,"rate": string,"status": string,"subscription": string | null,"valid_until": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "allowance"?: number,"amount": number,"business_id": string,"campaign_id"?: string | null,"canceled"?: boolean | null,"charge"?: string | null,"created_at"?: string,"credit"?: number,"credit_source"?: string | null,"expires"?: string,"id"?: string,"invoice"?: string | null,"method": string,"paid_at"?: string | null,"pix"?: string | null,"rate": string,"status"?: string,"subscription"?: string | null,"valid_until"?: string | null
                  }
                  Update: {
                    "allowance"?: number,"amount"?: number,"business_id"?: string,"campaign_id"?: string | null,"canceled"?: boolean | null,"charge"?: string | null,"created_at"?: string,"credit"?: number,"credit_source"?: string | null,"expires"?: string,"id"?: string,"invoice"?: string | null,"method"?: string,"paid_at"?: string | null,"pix"?: string | null,"rate"?: string,"status"?: string,"subscription"?: string | null,"valid_until"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "prd_ad_orders_business_id_fkey"
      columns: ["business_id"]
isOneToOne: false
      referencedRelation: "prd_businesses"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "prd_ad_orders_campaign_id_fkey"
      columns: ["campaign_id"]
isOneToOne: false
      referencedRelation: "prd_ad_campaigns"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "prd_ad_orders_credit_source_fkey"
      columns: ["credit_source"]
isOneToOne: false
      referencedRelation: "prd_ad_orders"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "prd_ad_orders_rate_fkey"
      columns: ["rate"]
isOneToOne: false
      referencedRelation: "prd_ad_rates"
      referencedColumns: ["id"]
    }
                  ]
                },"prd_ad_partnerships": {
                  Row: {
                    "business_id": string,"created_at": string | null,"creator": string,"id": string,"proposal": string,"status": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "business_id": string,"created_at"?: string | null,"creator": string,"id"?: string,"proposal": string,"status"?: string | null
                  }
                  Update: {
                    "business_id"?: string,"created_at"?: string | null,"creator"?: string,"id"?: string,"proposal"?: string,"status"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "prd_ad_partnerships_business_id_fkey"
      columns: ["business_id"]
isOneToOne: false
      referencedRelation: "prd_businesses"
      referencedColumns: ["id"]
    }
                  ]
                },"prd_ad_rates": {
                  Row: {
                    "capacity": number,"coupons": number,"credit": number,"discount": number,"enabled": boolean,"id": string,"label": string,"prices": (number)[],"products": number
                  }
                  ComputedFields: never
                  Insert: {
                    "capacity"?: number,"coupons"?: number,"credit"?: number,"discount"?: number,"enabled"?: boolean,"id": string,"label": string,"prices": (number)[],"products"?: number
                  }
                  Update: {
                    "capacity"?: number,"coupons"?: number,"credit"?: number,"discount"?: number,"enabled"?: boolean,"id"?: string,"label"?: string,"prices"?: (number)[],"products"?: number
                  }
                  Relationships: [
                    
                  ]
                },"prd_businesses": {
                  Row: {
                    "bio": string,"category": string,"cnpj": string,"contact": string,"cover": string,"created_at": string | null,"customer": string | null,"document": string,"id": string,"legal": string,"logo": string,"name": string,"note": string,"owner_id": string,"phone": string,"region": string,"site": string,"slug": string,"status": string,"storefront": boolean
                  }
                  ComputedFields: never
                  Insert: {
                    "bio": string,"category": string,"cnpj": string,"contact": string,"cover": string,"created_at"?: string | null,"customer"?: string | null,"document": string,"id"?: string,"legal": string,"logo": string,"name": string,"note"?: string,"owner_id": string,"phone": string,"region": string,"site": string,"slug": string,"status"?: string,"storefront"?: boolean
                  }
                  Update: {
                    "bio"?: string,"category"?: string,"cnpj"?: string,"contact"?: string,"cover"?: string,"created_at"?: string | null,"customer"?: string | null,"document"?: string,"id"?: string,"legal"?: string,"logo"?: string,"name"?: string,"note"?: string,"owner_id"?: string,"phone"?: string,"region"?: string,"site"?: string,"slug"?: string,"status"?: string,"storefront"?: boolean
                  }
                  Relationships: [
                    
                  ]
                },"prd_shop_favorites": {
                  Row: {
                    "target": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "target": string,"user_id": string
                  }
                  Update: {
                    "target"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"prd_shop_items": {
                  Row: {
                    "active": boolean,"business_id": string,"code": string,"created_at": string | null,"description": string,"ends": string | null,"id": string,"image": string,"kind": string,"price": number,"title": string,"url": string
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"business_id": string,"code": string,"created_at"?: string | null,"description": string,"ends"?: string | null,"id"?: string,"image": string,"kind": string,"price": number,"title": string,"url": string
                  }
                  Update: {
                    "active"?: boolean,"business_id"?: string,"code"?: string,"created_at"?: string | null,"description"?: string,"ends"?: string | null,"id"?: string,"image"?: string,"kind"?: string,"price"?: number,"title"?: string,"url"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "prd_shop_items_business_id_fkey"
      columns: ["business_id"]
isOneToOne: false
      referencedRelation: "prd_businesses"
      referencedColumns: ["id"]
    }
                  ]
                },"pre_registrations": {
                  Row: {
                    "consented_at": string,"converted_user_id": string | null,"created_at": string | null,"email": string,"id": string,"imported_at": string | null,"imported_from": string | null,"instagram": string | null,"invited_at": string | null,"ip_hash": string | null,"lgpd_consent": boolean,"name": string,"profile_type": string,"referrer": string | null,"source": string | null,"utm_campaign": string | null,"utm_content": string | null,"utm_medium": string | null,"utm_source": string | null,"utm_term": string | null,"whatsapp": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "consented_at"?: string,"converted_user_id"?: string | null,"created_at"?: string | null,"email": string,"id"?: string,"imported_at"?: string | null,"imported_from"?: string | null,"instagram"?: string | null,"invited_at"?: string | null,"ip_hash"?: string | null,"lgpd_consent": boolean,"name": string,"profile_type": string,"referrer"?: string | null,"source"?: string | null,"utm_campaign"?: string | null,"utm_content"?: string | null,"utm_medium"?: string | null,"utm_source"?: string | null,"utm_term"?: string | null,"whatsapp"?: string | null
                  }
                  Update: {
                    "consented_at"?: string,"converted_user_id"?: string | null,"created_at"?: string | null,"email"?: string,"id"?: string,"imported_at"?: string | null,"imported_from"?: string | null,"instagram"?: string | null,"invited_at"?: string | null,"ip_hash"?: string | null,"lgpd_consent"?: boolean,"name"?: string,"profile_type"?: string,"referrer"?: string | null,"source"?: string | null,"utm_campaign"?: string | null,"utm_content"?: string | null,"utm_medium"?: string | null,"utm_source"?: string | null,"utm_term"?: string | null,"whatsapp"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"profiles": {
                  Row: {
                    "avatar_path": string | null,"banner_path": string | null,"bio": string,"categories": (string)[],"created_at": string,"creator_intent": boolean,"creator_type": string | null,"display_name": string,"dm_policy": string,"handle": string,"id": string,"links": (string)[],"socials": NonNullable<Json>,"status": Database["public"]['Enums']["account_status"],"subscription_price_cents": number | null,"updated_at": string,"visibility": Database["public"]['Enums']["profile_visibility"]
                  }
                  ComputedFields: never
                  Insert: {
                    "avatar_path"?: string | null,"banner_path"?: string | null,"bio"?: string,"categories"?: (string)[],"created_at"?: string,"creator_intent"?: boolean,"creator_type"?: string | null,"display_name"?: string,"dm_policy"?: string,"handle": string,"id": string,"links"?: (string)[],"socials"?: NonNullable<Json>,"status"?: Database["public"]['Enums']["account_status"],"subscription_price_cents"?: number | null,"updated_at"?: string,"visibility"?: Database["public"]['Enums']["profile_visibility"]
                  }
                  Update: {
                    "avatar_path"?: string | null,"banner_path"?: string | null,"bio"?: string,"categories"?: (string)[],"created_at"?: string,"creator_intent"?: boolean,"creator_type"?: string | null,"display_name"?: string,"dm_policy"?: string,"handle"?: string,"id"?: string,"links"?: (string)[],"socials"?: NonNullable<Json>,"status"?: Database["public"]['Enums']["account_status"],"subscription_price_cents"?: number | null,"updated_at"?: string,"visibility"?: Database["public"]['Enums']["profile_visibility"]
                  }
                  Relationships: [
                    
                  ]
                },"reports": {
                  Row: {
                    "created_at": string,"decided_at": string | null,"decided_by": string | null,"decision_reason": string | null,"details": string,"id": string,"reason": string,"reporter_id": string,"status": Database["public"]['Enums']["report_status"],"target_id": string,"target_type": Database["public"]['Enums']["report_target"]
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"decided_at"?: string | null,"decided_by"?: string | null,"decision_reason"?: string | null,"details"?: string,"id"?: string,"reason": string,"reporter_id": string,"status"?: Database["public"]['Enums']["report_status"],"target_id": string,"target_type": Database["public"]['Enums']["report_target"]
                  }
                  Update: {
                    "created_at"?: string,"decided_at"?: string | null,"decided_by"?: string | null,"decision_reason"?: string | null,"details"?: string,"id"?: string,"reason"?: string,"reporter_id"?: string,"status"?: Database["public"]['Enums']["report_status"],"target_id"?: string,"target_type"?: Database["public"]['Enums']["report_target"]
                  }
                  Relationships: [
                    
                  ]
                },"role_permissions": {
                  Row: {
                    "permission_key": string,"role": Database["public"]['Enums']["app_role"]
                  }
                  ComputedFields: never
                  Insert: {
                    "permission_key": string,"role": Database["public"]['Enums']["app_role"]
                  }
                  Update: {
                    "permission_key"?: string,"role"?: Database["public"]['Enums']["app_role"]
                  }
                  Relationships: [
                    {
      foreignKeyName: "role_permissions_permission_key_fkey"
      columns: ["permission_key"]
isOneToOne: false
      referencedRelation: "permissions"
      referencedColumns: ["key"]
    }
                  ]
                },"shop_favorites": {
                  Row: {
                    "target": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "target": string,"user_id": string
                  }
                  Update: {
                    "target"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"shop_items": {
                  Row: {
                    "active": boolean,"business_id": string,"code": string,"created_at": string | null,"description": string,"ends": string | null,"id": string,"image": string,"kind": string,"price": number,"title": string,"url": string
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"business_id": string,"code": string,"created_at"?: string | null,"description": string,"ends"?: string | null,"id"?: string,"image": string,"kind": string,"price": number,"title": string,"url": string
                  }
                  Update: {
                    "active"?: boolean,"business_id"?: string,"code"?: string,"created_at"?: string | null,"description"?: string,"ends"?: string | null,"id"?: string,"image"?: string,"kind"?: string,"price"?: number,"title"?: string,"url"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "shop_items_business_id_fkey"
      columns: ["business_id"]
isOneToOne: false
      referencedRelation: "businesses"
      referencedColumns: ["id"]
    }
                  ]
                },"sofia_config": {
                  Row: {
                    "daily_limit": number,"enabled": boolean,"id": boolean,"max_output_tokens": number,"model": string,"prompt_version": number,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "daily_limit"?: number,"enabled"?: boolean,"id"?: boolean,"max_output_tokens"?: number,"model"?: string,"prompt_version": number,"updated_at"?: string
                  }
                  Update: {
                    "daily_limit"?: number,"enabled"?: boolean,"id"?: boolean,"max_output_tokens"?: number,"model"?: string,"prompt_version"?: number,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "sofia_config_prompt_version_fkey"
      columns: ["prompt_version"]
isOneToOne: false
      referencedRelation: "sofia_prompt_versions"
      referencedColumns: ["id"]
    }
                  ]
                },"sofia_conversations": {
                  Row: {
                    "created_at": string,"creator_id": string,"id": string,"title": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"creator_id": string,"id"?: string,"title": string,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"creator_id"?: string,"id"?: string,"title"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "sofia_conversations_creator_id_fkey"
      columns: ["creator_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "sofia_conversations_creator_id_fkey"
      columns: ["creator_id"]
isOneToOne: false
      referencedRelation: "public_profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"sofia_knowledge": {
                  Row: {
                    "content": string,"id": number,"published": boolean,"source_path": string,"title": string
                  }
                  ComputedFields: never
                  Insert: {
                    "content": string,"id"?: never,"published"?: boolean,"source_path": string,"title": string
                  }
                  Update: {
                    "content"?: string,"id"?: never,"published"?: boolean,"source_path"?: string,"title"?: string
                  }
                  Relationships: [
                    
                  ]
                },"sofia_messages": {
                  Row: {
                    "content": string,"conversation_id": string,"created_at": string,"id": string,"request_id": string,"role": string,"status": string
                  }
                  ComputedFields: never
                  Insert: {
                    "content"?: string,"conversation_id": string,"created_at"?: string,"id"?: string,"request_id": string,"role": string,"status": string
                  }
                  Update: {
                    "content"?: string,"conversation_id"?: string,"created_at"?: string,"id"?: string,"request_id"?: string,"role"?: string,"status"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "sofia_messages_conversation_id_fkey"
      columns: ["conversation_id"]
isOneToOne: false
      referencedRelation: "sofia_conversations"
      referencedColumns: ["id"]
    }
                  ]
                },"sofia_prompt_versions": {
                  Row: {
                    "content": string,"created_at": string,"created_by": string | null,"id": number
                  }
                  ComputedFields: never
                  Insert: {
                    "content": string,"created_at"?: string,"created_by"?: string | null,"id"?: never
                  }
                  Update: {
                    "content"?: string,"created_at"?: string,"created_by"?: string | null,"id"?: never
                  }
                  Relationships: [
                    {
      foreignKeyName: "sofia_prompt_versions_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "sofia_prompt_versions_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "public_profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"sofia_usage": {
                  Row: {
                    "conversation_id": string | null,"created_at": string,"creator_id": string,"estimated_cost": number | null,"input_tokens": number | null,"output_tokens": number | null,"request_id": string,"status": string,"user_message_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "conversation_id"?: string | null,"created_at"?: string,"creator_id": string,"estimated_cost"?: number | null,"input_tokens"?: number | null,"output_tokens"?: number | null,"request_id": string,"status"?: string,"user_message_id"?: string | null
                  }
                  Update: {
                    "conversation_id"?: string | null,"created_at"?: string,"creator_id"?: string,"estimated_cost"?: number | null,"input_tokens"?: number | null,"output_tokens"?: number | null,"request_id"?: string,"status"?: string,"user_message_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "sofia_usage_conversation_id_fkey"
      columns: ["conversation_id"]
isOneToOne: false
      referencedRelation: "sofia_conversations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "sofia_usage_creator_id_fkey"
      columns: ["creator_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "sofia_usage_creator_id_fkey"
      columns: ["creator_id"]
isOneToOne: false
      referencedRelation: "public_profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "sofia_usage_user_message_id_fkey"
      columns: ["user_message_id"]
isOneToOne: false
      referencedRelation: "sofia_messages"
      referencedColumns: ["id"]
    }
                  ]
                },"subscription_cancellations": {
                  Row: {
                    "next_attempt_at": string,"provider_subscription_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "next_attempt_at"?: string,"provider_subscription_id": string
                  }
                  Update: {
                    "next_attempt_at"?: string,"provider_subscription_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"subscription_plans": {
                  Row: {
                    "active": boolean,"creator_id": string,"discount_bps": number,"months": number,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"creator_id": string,"discount_bps": number,"months": number,"updated_at"?: string
                  }
                  Update: {
                    "active"?: boolean,"creator_id"?: string,"discount_bps"?: number,"months"?: number,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"subscription_promotions": {
                  Row: {
                    "created_at": string,"creator_id": string,"discount_bps": number,"ended_at": string | null,"ends_at": string,"id": string,"max_redemptions": number | null,"message": string,"months": number,"redemptions": number
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"creator_id": string,"discount_bps": number,"ended_at"?: string | null,"ends_at": string,"id"?: string,"max_redemptions"?: number | null,"message"?: string,"months"?: number,"redemptions"?: number
                  }
                  Update: {
                    "created_at"?: string,"creator_id"?: string,"discount_bps"?: number,"ended_at"?: string | null,"ends_at"?: string,"id"?: string,"max_redemptions"?: number | null,"message"?: string,"months"?: number,"redemptions"?: number
                  }
                  Relationships: [
                    
                  ]
                },"subscriptions": {
                  Row: {
                    "cancel_at_period_end": boolean,"creator_id": string,"current_period_end": string,"expiry_notified_at": string | null,"fan_id": string,"id": string,"last_order_id": string | null,"period_months": number,"price_cents": number,"provider": string | null,"provider_subscription_id": string | null,"started_at": string,"status": Database["public"]['Enums']["subscription_status"],"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "cancel_at_period_end"?: boolean,"creator_id": string,"current_period_end": string,"expiry_notified_at"?: string | null,"fan_id": string,"id"?: string,"last_order_id"?: string | null,"period_months"?: number,"price_cents": number,"provider"?: string | null,"provider_subscription_id"?: string | null,"started_at"?: string,"status"?: Database["public"]['Enums']["subscription_status"],"updated_at"?: string
                  }
                  Update: {
                    "cancel_at_period_end"?: boolean,"creator_id"?: string,"current_period_end"?: string,"expiry_notified_at"?: string | null,"fan_id"?: string,"id"?: string,"last_order_id"?: string | null,"period_months"?: number,"price_cents"?: number,"provider"?: string | null,"provider_subscription_id"?: string | null,"started_at"?: string,"status"?: Database["public"]['Enums']["subscription_status"],"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "subscriptions_last_order_id_fkey"
      columns: ["last_order_id"]
isOneToOne: false
      referencedRelation: "orders"
      referencedColumns: ["id"]
    }
                  ]
                },"support_messages": {
                  Row: {
                    "body": string,"created_at": string,"from_sofia": boolean,"from_staff": boolean,"id": string,"support_route": string | null,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "body": string,"created_at"?: string,"from_sofia"?: boolean,"from_staff": boolean,"id": string,"support_route"?: string | null,"user_id": string
                  }
                  Update: {
                    "body"?: string,"created_at"?: string,"from_sofia"?: boolean,"from_staff"?: boolean,"id"?: string,"support_route"?: string | null,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "support_messages_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "support_threads"
      referencedColumns: ["user_id"]
    }
                  ]
                },"support_threads": {
                  Row: {
                    "awaiting_reply": boolean,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "awaiting_reply"?: boolean,"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "awaiting_reply"?: boolean,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "support_threads_user_id_fkey"
      columns: ["user_id"]
isOneToOne: true
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "support_threads_user_id_fkey"
      columns: ["user_id"]
isOneToOne: true
      referencedRelation: "public_profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"telegram_link_codes": {
                  Row: {
                    "code": string,"expires_at": string,"used_at": string | null,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "code": string,"expires_at"?: string,"used_at"?: string | null,"user_id": string
                  }
                  Update: {
                    "code"?: string,"expires_at"?: string,"used_at"?: string | null,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"telegram_links": {
                  Row: {
                    "linked_at": string,"telegram_user_id": number,"telegram_username": string | null,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "linked_at"?: string,"telegram_user_id": number,"telegram_username"?: string | null,"user_id": string
                  }
                  Update: {
                    "linked_at"?: string,"telegram_user_id"?: number,"telegram_username"?: string | null,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"telegram_members": {
                  Row: {
                    "last_action_by": string | null,"muted_until": string | null,"status": string,"telegram_user_id": number,"updated_at": string,"warnings": number
                  }
                  ComputedFields: never
                  Insert: {
                    "last_action_by"?: string | null,"muted_until"?: string | null,"status"?: string,"telegram_user_id": number,"updated_at"?: string,"warnings"?: number
                  }
                  Update: {
                    "last_action_by"?: string | null,"muted_until"?: string | null,"status"?: string,"telegram_user_id"?: number,"updated_at"?: string,"warnings"?: number
                  }
                  Relationships: [
                    
                  ]
                },"telegram_pending_deletes": {
                  Row: {
                    "chat_id": number,"delete_after": string,"message_id": number
                  }
                  ComputedFields: never
                  Insert: {
                    "chat_id": number,"delete_after": string,"message_id": number
                  }
                  Update: {
                    "chat_id"?: number,"delete_after"?: string,"message_id"?: number
                  }
                  Relationships: [
                    
                  ]
                },"telegram_recent_messages": {
                  Row: {
                    "id": number,"sent_at": string,"telegram_user_id": number,"text_hash": string
                  }
                  ComputedFields: never
                  Insert: {
                    "id"?: never,"sent_at"?: string,"telegram_user_id": number,"text_hash": string
                  }
                  Update: {
                    "id"?: never,"sent_at"?: string,"telegram_user_id"?: number,"text_hash"?: string
                  }
                  Relationships: [
                    
                  ]
                },"telegram_reported_messages": {
                  Row: {
                    "author_telegram_user_id": number,"author_user_id": string | null,"chat_id": number,"created_at": string,"has_media": boolean,"id": string,"message_id": number,"text": string
                  }
                  ComputedFields: never
                  Insert: {
                    "author_telegram_user_id": number,"author_user_id"?: string | null,"chat_id": number,"created_at"?: string,"has_media"?: boolean,"id"?: string,"message_id": number,"text"?: string
                  }
                  Update: {
                    "author_telegram_user_id"?: number,"author_user_id"?: string | null,"chat_id"?: number,"created_at"?: string,"has_media"?: boolean,"id"?: string,"message_id"?: number,"text"?: string
                  }
                  Relationships: [
                    
                  ]
                },"telegram_settings": {
                  Row: {
                    "allowed_domains": (string)[],"auto_mute_hours": number,"flood_repeat_limit": number,"flood_window_seconds": number,"id": boolean,"rules_text": string,"updated_at": string,"updated_by": string | null,"warn_limit": number,"welcome_text": string
                  }
                  ComputedFields: never
                  Insert: {
                    "allowed_domains"?: (string)[],"auto_mute_hours"?: number,"flood_repeat_limit"?: number,"flood_window_seconds"?: number,"id"?: boolean,"rules_text"?: string,"updated_at"?: string,"updated_by"?: string | null,"warn_limit"?: number,"welcome_text"?: string
                  }
                  Update: {
                    "allowed_domains"?: (string)[],"auto_mute_hours"?: number,"flood_repeat_limit"?: number,"flood_window_seconds"?: number,"id"?: boolean,"rules_text"?: string,"updated_at"?: string,"updated_by"?: string | null,"warn_limit"?: number,"welcome_text"?: string
                  }
                  Relationships: [
                    
                  ]
                },"telegram_updates_seen": {
                  Row: {
                    "seen_at": string,"update_id": number
                  }
                  ComputedFields: never
                  Insert: {
                    "seen_at"?: string,"update_id": number
                  }
                  Update: {
                    "seen_at"?: string,"update_id"?: number
                  }
                  Relationships: [
                    
                  ]
                },"user_blocks": {
                  Row: {
                    "blocked_id": string,"blocker_id": string,"created_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "blocked_id": string,"blocker_id": string,"created_at"?: string
                  }
                  Update: {
                    "blocked_id"?: string,"blocker_id"?: string,"created_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"user_roles": {
                  Row: {
                    "granted_at": string,"granted_by": string | null,"role": Database["public"]['Enums']["app_role"],"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "granted_at"?: string,"granted_by"?: string | null,"role": Database["public"]['Enums']["app_role"],"user_id": string
                  }
                  Update: {
                    "granted_at"?: string,"granted_by"?: string | null,"role"?: Database["public"]['Enums']["app_role"],"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"withdrawals": {
                  Row: {
                    "amount_cents": number,"creator_id": string,"decided_at": string | null,"decided_by": string | null,"decision_reason": string | null,"failure_reason": string | null,"fee_cents": number,"id": string,"paid_at": string | null,"pix_key_type": string,"pix_key_value": string,"provider": string | null,"provider_transfer_id": string | null,"requested_at": string,"status": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "amount_cents": number,"creator_id": string,"decided_at"?: string | null,"decided_by"?: string | null,"decision_reason"?: string | null,"failure_reason"?: string | null,"fee_cents"?: number,"id"?: string,"paid_at"?: string | null,"pix_key_type": string,"pix_key_value": string,"provider"?: string | null,"provider_transfer_id"?: string | null,"requested_at"?: string,"status"?: string,"updated_at"?: string
                  }
                  Update: {
                    "amount_cents"?: number,"creator_id"?: string,"decided_at"?: string | null,"decided_by"?: string | null,"decision_reason"?: string | null,"failure_reason"?: string | null,"fee_cents"?: number,"id"?: string,"paid_at"?: string | null,"pix_key_type"?: string,"pix_key_value"?: string,"provider"?: string | null,"provider_transfer_id"?: string | null,"requested_at"?: string,"status"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                }
          }
          Views: {
            "creator_balance": {
                  Row: {
                    "balance_cents": number | null,"creator_id": string | null,"entries": number | null
                  }
                  ComputedFields: never
                  Relationships: [
                    
                  ]
                },"feed_posts": {
                  Row: {
                    "avatar_path": string | null,"body": string,"comment_count": number | null,"creator_id": string,"creator_verified": boolean | null,"display_name": string,"handle": string,"id": string,"like_count": number | null,"liked_by_me": boolean | null,"media_count": number | null,"price_cents": number | null,"published_at": string | null,"unlocked": boolean | null,"video_count": number | null,"visibility": Database["public"]['Enums']["post_visibility"]
                  }
                  ComputedFields: never
                  Relationships: [
                    
                  ]
                },"public_packages": {
                  Row: {
                    "audience": Database["public"]['Enums']["package_audience"],"category": string | null,"cover_path": string | null,"creator_id": string,"description": string,"display_name": string,"handle": string,"id": string,"photo_count": number | null,"price_cents": number,"published_at": string | null,"title": string,"version": number,"version_id": string,"version_published_at": string | null,"video_count": number | null
                  }
                  ComputedFields: never
                  Relationships: [
                    
                  ]
                },"public_profiles": {
                  Row: {
                    "avatar_path": string | null,"banner_path": string | null,"bio": string,"categories": (string)[],"created_at": string,"creator_type": string | null,"display_name": string,"handle": string,"id": string,"is_creator": boolean | null,"is_verified": boolean | null,"links": (string)[],"socials": NonNullable<Json>,"subscription_price_cents": number | null
                  }
                  ComputedFields: never
                  Insert: {
                           "avatar_path"?: string | null,"banner_path"?: string | null,"bio"?: string | null,"categories"?: (string)[] | null,"created_at"?: string | null,"creator_type"?: string | null,"display_name"?: string | null,"handle"?: string | null,"id"?: string | null,"is_creator"?: never,"is_verified"?: never,"links"?: (string)[] | null,"socials"?: Json | null,"subscription_price_cents"?: number | null
                         }
                        Update: {
                           "avatar_path"?: string | null,"banner_path"?: string | null,"bio"?: string | null,"categories"?: (string)[] | null,"created_at"?: string | null,"creator_type"?: string | null,"display_name"?: string | null,"handle"?: string | null,"id"?: string | null,"is_creator"?: never,"is_verified"?: never,"links"?: (string)[] | null,"socials"?: Json | null,"subscription_price_cents"?: number | null
                         }
                        Relationships: [
                    
                  ]
                }
          }
          Functions: {
            "accept_commission_rule":
{ Args: { "p_rule_id": string }; Returns: undefined
                           },
"ad_book":
{ Args: { "bid": string,"campaign": string,"pay": string,"placement": string }; Returns: {
              "allowance": number,
"amount": number,
"business_id": string,
"campaign_id": string | null,
"canceled": boolean | null,
"charge": string | null,
"created_at": string,
"credit": number,
"credit_source": string | null,
"expires": string,
"id": string,
"invoice": string | null,
"method": string,
"paid_at": string | null,
"pix": string | null,
"rate": string,
"status": string,
"subscription": string | null,
"valid_until": string | null
            }
                          SetofOptions: {
        from: "*"
        to: "ad_orders"
        isOneToOne: true
        isSetofReturn: false
      } },
"ad_plan":
{ Args: { "bid": string }; Returns: {
              "capacity": number,
"coupons": number,
"credit": number,
"discount": number,
"enabled": boolean,
"id": string,
"label": string,
"prices": (number)[],
"products": number
            }
                          SetofOptions: {
        from: "*"
        to: "ad_rates"
        isOneToOne: true
        isSetofReturn: false
      } },
"ad_settle":
{ Args: { "gross": number,"payment": string,"ref": string,"result": string,"sub": string }; Returns: string
                           },
"ad_track":
{ Args: { "bid": string,"event": string,"item": string,"version": string,"who": string }; Returns: boolean
                           },
"admin_dashboard_counts":
{ Args: Record<PropertyKey, never>; Returns: {
              "audit_events_24h": number,"creators_total": number,"pending_verifications": number,"users_total": number
            }[]
                           },
"admin_get_user":
{ Args: { "p_user_id": string }; Returns: {
              "created_at": string,"creator_intent": boolean,"display_name": string,"email": string,"handle": string,"id": string,"last_sign_in_at": string,"roles": (Database["public"]['Enums']["app_role"])[],"status": Database["public"]['Enums']["account_status"]
            }[]
                           },
"admin_list_users":
{ Args: { "p_limit"?: number,"p_offset"?: number,"p_search"?: string }; Returns: {
              "created_at": string,"display_name": string,"email": string,"handle": string,"id": string,"roles": (Database["public"]['Enums']["app_role"])[],"status": Database["public"]['Enums']["account_status"],"total_count": number
            }[]
                           },
"admin_support_inbox":
{ Args: { "p_filter": string,"p_page": number,"p_size": number }; Returns: Json
                           },
"appeal_creator_verification":
{ Args: { "p_text": string,"p_verification_id": string }; Returns: undefined
                           },
"attach_order_charge":
{ Args: { "p_order_id": string,"p_provider": string,"p_provider_ref": string,"p_provider_subscription_id"?: string }; Returns: undefined
                           },
"attach_withdrawal_transfer":
{ Args: { "p_id": string,"p_provider": string,"p_transfer_id": string }; Returns: undefined
                           },
"audience_age_status":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"can_follow":
{ Args: { "p_creator_id": string }; Returns: boolean
                           },
"can_manage_events":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"can_view_post_media":
{ Args: { "p_post_id": string }; Returns: boolean
                           },
"cancel_event":
{ Args: { "p_event_id": string }; Returns: boolean
                           },
"cancel_subscription":
{ Args: { "p_creator_id": string }; Returns: string
                           },
"cancel_withdrawal":
{ Args: { "p_id": string }; Returns: undefined
                           },
"claim_signup_captcha":
{ Args: { "p_email": string,"p_signature": string }; Returns: string
                           },
"confirm_payment":
{ Args: { "p_event_id": string,"p_net_cents"?: number,"p_payload"?: Json,"p_provider": string,"p_provider_ref": string,"p_split_cents"?: number,"p_status": string }; Returns: string
                           },
"create_order":
{ Args: { "p_amount_cents": number,"p_idempotency_key": string,"p_kind": Database["public"]['Enums']["order_kind"],"p_method": string,"p_target_id": string }; Returns: string
                           },
"create_renewal_order":
{ Args: { "p_gross_cents"?: number,"p_provider": string,"p_provider_ref": string,"p_provider_subscription_id": string }; Returns: string
                           },
"create_subscription_order":
{ Args: { "p_creator_id": string,"p_idempotency_key": string,"p_method": string,"p_months": number,"p_use_promotion": boolean }; Returns: string
                           },
"creator_payout_summary":
{ Args: { "p_creator"?: string }; Returns: {
              "available_cents": number,"balance_cents": number,"held_cents": number,"hold_days_card": number,"hold_days_pix": number,"min_cents": number,"reserved_cents": number
            }[]
                           },
"creator_stats":
{ Args: { "p_creator_id": string }; Returns: {
              "followers": number,"likes": number,"photos": number,"posts": number,"videos": number
            }[]
                           },
"creator_subscription_options":
{ Args: { "p_creator": string }; Returns: {
              "monthly_cents": number,"months": number,"plan_discount_bps": number,"promo_cents": number,"promo_discount_bps": number,"promo_ends_at": string,"promo_id": string,"promo_left": number,"promo_message": string,"regular_cents": number
            }[]
                           },
"current_commission_rule":
{ Args: { "p_at"?: string }; Returns: {
              "applies_to_tips": boolean,
"created_at": string,
"decided_at": string | null,
"decided_by": string | null,
"decision_reason": string | null,
"effective_from": string,
"id": string,
"proposed_by": string | null,
"rate_bps": number,
"reason": string,
"status": Database["public"]['Enums']["commission_rule_status"],
"version": number
            }
                          SetofOptions: {
        from: "*"
        to: "commission_rules"
        isOneToOne: true
        isSetofReturn: false
      } },
"decide_commission_rule":
{ Args: { "p_approve": boolean,"p_reason": string,"p_rule_id": string }; Returns: undefined
                           },
"decide_creator_verification":
{ Args: { "p_reason": string,"p_status": Database["public"]['Enums']["verification_status"],"p_verification_id": string }; Returns: undefined
                           },
"decide_report":
{ Args: { "p_reason": string,"p_remove_target"?: boolean,"p_report_id": string,"p_status": Database["public"]['Enums']["report_status"] }; Returns: undefined
                           },
"decide_withdrawal":
{ Args: { "p_approve": boolean,"p_id": string,"p_reason": string }; Returns: {
              "amount_cents": number,
"creator_id": string,
"decided_at": string | null,
"decided_by": string | null,
"decision_reason": string | null,
"failure_reason": string | null,
"fee_cents": number,
"id": string,
"paid_at": string | null,
"pix_key_type": string,
"pix_key_value": string,
"provider": string | null,
"provider_transfer_id": string | null,
"requested_at": string,
"status": string,
"updated_at": string
            }
                          SetofOptions: {
        from: "*"
        to: "withdrawals"
        isOneToOne: true
        isSetofReturn: false
      } },
"delete_app_release_draft":
{ Args: { "p_id": string,"p_reason": string }; Returns: undefined
                           },
"delete_message":
{ Args: { "p_message_id": string }; Returns: undefined
                           },
"delete_package_draft":
{ Args: { "p_package_id": string }; Returns: string[]
                           },
"end_subscription_promotion":
{ Args: Record<PropertyKey, never>; Returns: undefined
                           },
"event_attendees":
{ Args: { "p_event_id": string }; Returns: {
              "display_name": string,"handle": string
            }[]
                           },
"event_organizer":
{ Args: { "p_event_id": string }; Returns: {
              "display_name": string,"handle": string
            }[]
                           },
"events_for_moderation":
{ Args: { "p_event_ids": (string)[] }; Returns: {
              "admission": string,
"banner_id": string | null,
"city": string | null,
"description": string,
"id": string,
"modality": string,
"online_url": string | null,
"organizer_id": string,
"starts_at": string,
"status": string,
"ticket_url": string | null,
"time_zone": string,
"title": string,
"venue": string | null
            }[]
                          SetofOptions: {
        from: "*"
        to: "events"
        isOneToOne: false
        isSetofReturn: true
      } },
"get_feature_flags":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"grant_role":
{ Args: { "p_reason": string,"p_role": Database["public"]['Enums']["app_role"],"p_user_id": string }; Returns: boolean
                           },
"handle_available":
{ Args: { "p_handle": string }; Returns: boolean
                           },
"has_active_subscription":
{ Args: { "p_creator_id": string }; Returns: boolean
                           },
"has_entitlement":
{ Args: { "p_kind": string,"p_target_id": string }; Returns: boolean
                           },
"has_permission":
{ Args: { "permission": string }; Returns: boolean
                           },
"has_role":
{ Args: { "check_role": Database["public"]['Enums']["app_role"] }; Returns: boolean
                           },
"import_lovable_pre_registrations":
{ Args: { "p_rows": Json }; Returns: number
                           },
"is_blocked_with":
{ Args: { "p_other": string }; Returns: boolean
                           },
"is_mfa_session":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"is_staff":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"log_verification_document_access":
{ Args: { "p_path": string,"p_verification_id": string }; Returns: undefined
                           },
"mark_conversation_read":
{ Args: { "p_conversation_id": string }; Returns: undefined
                           },
"mark_messages_delivered":
{ Args: { "p_ids": (string)[] }; Returns: undefined
                           },
"mark_messages_read":
{ Args: { "p_conversation_id": string,"p_ids": (string)[] }; Returns: undefined
                           },
"mark_notifications_read":
{ Args: { "p_ids"?: (number)[] }; Returns: undefined
                           },
"message_media_counts":
{ Args: { "p_conversation_id": string }; Returns: {
              "media_count": number,"message_id": string
            }[]
                           },
"message_media_for":
{ Args: { "p_message_id": string }; Returns: {
              "duration_seconds": number,"height": number,"kind": string,"position": number,"poster_path": string,"storage_path": string,"width": number
            }[]
                           },
"my_roles":
{ Args: Record<PropertyKey, never>; Returns: Database["public"]['Enums']["app_role"][]
                           },
"notify_expiring_subscriptions":
{ Args: { "p_days"?: number }; Returns: number
                           },
"package_items_for":
{ Args: { "p_version_id": string }; Returns: {
              "duration_seconds": number,"height": number,"kind": string,"position": number,"poster_path": string,"storage_path": string,"width": number
            }[]
                           },
"post_card_visible":
{ Args: { "p_post_id": string }; Returns: boolean
                           },
"post_media_for":
{ Args: { "p_post_id": string }; Returns: {
              "duration_seconds": number,"height": number,"kind": string,"position": number,"poster_path": string,"storage_path": string,"width": number
            }[]
                           },
"prd_ad_book":
{ Args: { "bid": string,"campaign": string,"pay": string,"placement": string }; Returns: {
              "allowance": number,
"amount": number,
"business_id": string,
"campaign_id": string | null,
"canceled": boolean | null,
"charge": string | null,
"created_at": string,
"credit": number,
"credit_source": string | null,
"expires": string,
"id": string,
"invoice": string | null,
"method": string,
"paid_at": string | null,
"pix": string | null,
"rate": string,
"status": string,
"subscription": string | null,
"valid_until": string | null
            }
                          SetofOptions: {
        from: "*"
        to: "prd_ad_orders"
        isOneToOne: true
        isSetofReturn: false
      } },
"prd_ad_book_free":
{ Args: { "bid": string,"campaign": string,"placement": string }; Returns: {
              "allowance": number,
"amount": number,
"business_id": string,
"campaign_id": string | null,
"canceled": boolean | null,
"charge": string | null,
"created_at": string,
"credit": number,
"credit_source": string | null,
"expires": string,
"id": string,
"invoice": string | null,
"method": string,
"paid_at": string | null,
"pix": string | null,
"rate": string,
"status": string,
"subscription": string | null,
"valid_until": string | null
            }
                          SetofOptions: {
        from: "*"
        to: "prd_ad_orders"
        isOneToOne: true
        isSetofReturn: false
      } },
"prd_ad_plan":
{ Args: { "bid": string }; Returns: {
              "capacity": number,
"coupons": number,
"credit": number,
"discount": number,
"enabled": boolean,
"id": string,
"label": string,
"prices": (number)[],
"products": number
            }
                          SetofOptions: {
        from: "*"
        to: "prd_ad_rates"
        isOneToOne: true
        isSetofReturn: false
      } },
"prd_ad_settle":
{ Args: { "gross": number,"payment": string,"ref": string,"result": string,"sub": string }; Returns: string
                           },
"prd_ad_track":
{ Args: { "bid": string,"event": string,"item": string,"version": string,"who": string }; Returns: boolean
                           },
"prepare_order_charge":
{ Args: { "p_order_id": string,"p_provider": string }; Returns: number
                           },
"propose_commission_rule":
{ Args: { "p_applies_to_tips": boolean,"p_effective_from": string,"p_rate_bps": number,"p_reason": string }; Returns: number
                           },
"publish_platform_feed_post":
{ Args: { "p_body": string,"p_id": string,"p_media"?: Json,"p_reason": string,"p_title": string }; Returns: undefined
                           },
"record_split_settlement":
{ Args: { "p_order_id": string,"p_split_cents": number }; Returns: string
                           },
"register_payout_account":
{ Args: { "p_account_id": string,"p_creator_id": string,"p_document_last4": string,"p_provider": string,"p_secret"?: Json,"p_status": string,"p_wallet_id": string }; Returns: undefined
                           },
"request_withdrawal":
{ Args: { "p_amount_cents": number }; Returns: string
                           },
"revoke_role":
{ Args: { "p_reason": string,"p_role": Database["public"]['Enums']["app_role"],"p_user_id": string }; Returns: boolean
                           },
"route_support_question":
{ Args: { "p_automatic": boolean,"p_body": string,"p_human_only": boolean,"p_id": string }; Returns: boolean
                           },
"save_app_release":
{ Args: { "p_id": string,"p_items": (string)[],"p_publish": boolean,"p_reason": string,"p_title": string,"p_version": string }; Returns: string
                           },
"save_event":
{ Args: { "p_admission": string,"p_city": string,"p_description": string,"p_event_id": string,"p_local_start": string,"p_modality": string,"p_online_url": string,"p_ticket_url": string,"p_time_zone": string,"p_title": string,"p_venue": string }; Returns: string
                           },
"save_event_with_banner":
{ Args: { "p_admission": string,"p_banner_id": string,"p_city": string,"p_description": string,"p_event_id": string,"p_local_start": string,"p_modality": string,"p_online_url": string,"p_ticket_url": string,"p_time_zone": string,"p_title": string,"p_venue": string }; Returns: {
              "event_id": string,"previous_banner": string
            }[]
                           },
"save_package":
{ Args: { "p_attested"?: boolean,"p_audience": Database["public"]['Enums']["package_audience"],"p_category": string,"p_cover_path": string,"p_description": string,"p_items": Json,"p_package_id": string,"p_price_cents": number,"p_publish": boolean,"p_title": string }; Returns: number
                           },
"send_admin_announcement":
{ Args: { "p_audience": string,"p_body": string,"p_reason": string,"p_request_id": string,"p_title": string }; Returns: number
                           },
"send_broadcast":
{ Args: { "p_attested"?: boolean,"p_body": string,"p_broadcast_id": string,"p_media"?: Json,"p_price_cents"?: number }; Returns: number
                           },
"send_message":
{ Args: { "p_attested"?: boolean,"p_body": string,"p_conversation_id": string,"p_media"?: Json,"p_message_id": string,"p_price_cents"?: number }; Returns: string
                           },
"send_support_message":
{ Args: { "p_body": string,"p_id": string,"p_user_id"?: string }; Returns: undefined
                           },
"send_support_question":
{ Args: { "p_automatic": boolean,"p_body": string,"p_id": string }; Returns: boolean
                           },
"send_voice_message":
{ Args: { "p_conversation_id": string,"p_message_id": string }; Returns: string
                           },
"set_account_status":
{ Args: { "p_reason": string,"p_status": Database["public"]['Enums']["account_status"],"p_user_id": string }; Returns: undefined
                           },
"set_event_rsvp":
{ Args: { "p_confirmed": boolean,"p_event_id": string }; Returns: undefined
                           },
"set_feature_flag":
{ Args: { "p_enabled": boolean,"p_key": string,"p_reason": string }; Returns: undefined
                           },
"set_notification_prefs":
{ Args: { "p_email_account": boolean,"p_email_messages": boolean,"p_email_sales": boolean,"p_inapp_engagement"?: boolean,"p_inapp_new_posts": boolean }; Returns: undefined
                           },
"set_package_status":
{ Args: { "p_package_id": string,"p_status": Database["public"]['Enums']["package_status"] }; Returns: undefined
                           },
"set_payment_fee":
{ Args: { "p_bps": number,"p_fixed_cents": number,"p_method": string,"p_provider": string,"p_reason": string }; Returns: undefined
                           },
"set_payout_pix_key":
{ Args: { "p_type": string,"p_value": string }; Returns: undefined
                           },
"set_subscription_plans":
{ Args: { "p_plans": Json }; Returns: undefined
                           },
"set_tip_message":
{ Args: { "p_message": string,"p_order_id": string }; Returns: undefined
                           },
"settle_withdrawal":
{ Args: { "p_fee_cents"?: number,"p_id": string,"p_reason"?: string,"p_status": string }; Returns: string
                           },
"sf_claim_disposal":
{ Args: { "p_hash": string }; Returns: {
              "path": string
            }[]
                           },
"sf_domain_blocked":
{ Args: { "p_domains": (string)[] }; Returns: boolean
                           },
"sf_pending_domains":
{ Args: Record<PropertyKey, never>; Returns: {
              "domain": string,"total": number
            }[]
                           },
"sf_redis_observe":
{ Args: { "p_reason": string }; Returns: string
                           },
"sf_review_domains":
{ Args: { "p_domains": (string)[],"p_state": string }; Returns: undefined
                           },
"sf_security_feed":
{ Args: Record<PropertyKey, never>; Returns: {
              "hits": number,"kind": string,"last_seen": string,"subject": string
            }[]
                           },
"sf_security_maintenance":
{ Args: Record<PropertyKey, never>; Returns: number
                           },
"sf_security_signal":
{ Args: { "p_kind": string,"p_subject": string }; Returns: undefined
                           },
"sf_stage_domains":
{ Args: { "p_domains": (string)[] }; Returns: undefined
                           },
"signal_chat_typing":
{ Args: { "p_conversation_id": string,"p_typing": boolean }; Returns: undefined
                           },
"sofia_admin_overview":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"sofia_admin_update":
{ Args: { "p_daily_limit": number,"p_enabled": boolean,"p_max_tokens": number,"p_model": string,"p_prompt": string,"p_reason": string }; Returns: undefined
                           },
"sofia_begin":
{ Args: { "p_creator": string,"p_message": string,"p_request": string }; Returns: Json
                           },
"sofia_cleanup":
{ Args: Record<PropertyKey, never>; Returns: undefined
                           },
"sofia_delete":
{ Args: { "p_conversation": string,"p_creator": string }; Returns: string
                           },
"sofia_finish":
{ Args: { "p_cost"?: number,"p_creator": string,"p_input_tokens"?: number,"p_output_tokens"?: number,"p_request": string,"p_status": string }; Returns: undefined
                           },
"sofia_reconcile":
{ Args: { "p_creator"?: string }; Returns: undefined
                           },
"sofia_reserve":
{ Args: { "p_conversation"?: string,"p_creator": string,"p_request": string,"p_retry"?: string }; Returns: Json
                           },
"sofia_support_reply":
{ Args: { "p_answer": string,"p_message": string }; Returns: boolean
                           },
"staff_can":
{ Args: { "permission": string }; Returns: boolean
                           },
"start_conversation":
{ Args: { "p_other_id": string }; Returns: string
                           },
"start_subscription_promotion":
{ Args: { "p_discount_bps": number,"p_ends_at": string,"p_max_redemptions"?: number,"p_message": string,"p_months": number }; Returns: string
                           },
"submit_creator_verification":
{ Args: { "p_birth_date": string,"p_depicted_consent": boolean,"p_document_back_path": string,"p_document_front_path": string,"p_legal_name": string,"p_rights_consent": boolean,"p_selfie_path": string }; Returns: string
                           },
"subscription_renewal_terms":
{ Args: { "p_order_id": string }; Returns: {
              "creator_net_cents": number,"renewal_cents": number
            }[]
                           },
"sync_chat_presence":
{ Args: { "p_contacts"?: (string)[],"p_visible"?: boolean }; Returns: {
              "online_ids": (string)[],"show_online": boolean
            }[]
                           },
"sync_conversation_presence":
{ Args: { "p_contact": string,"p_contacts": (string)[],"p_visible"?: boolean }; Returns: {
              "last_seen_at": string,"online_ids": (string)[],"show_online": boolean
            }[]
                           },
"telegram_consume_link_code":
{ Args: { "p_code": string,"p_telegram_user_id": number,"p_username": string }; Returns: string
                           },
"telegram_create_link_code":
{ Args: { "p_user": string }; Returns: string
                           },
"telegram_create_report":
{ Args: { "p_author_tg": number,"p_chat_id": number,"p_details": string,"p_has_media": boolean,"p_message_id": number,"p_reason": string,"p_reporter": string,"p_text": string }; Returns: string
                           },
"telegram_log_action":
{ Args: { "p_action": string,"p_actor": string,"p_metadata": Json,"p_reason": string,"p_target": string }; Returns: undefined
                           },
"telegram_user_for":
{ Args: { "p_telegram_user_id": number }; Returns: {
              "can_moderate": boolean,"status": Database["public"]['Enums']["account_status"],"user_id": string
            }[]
                           },
"update_platform_setting":
{ Args: { "p_key": string,"p_reason": string,"p_value": Json }; Returns: undefined
                           }
          }
          Enums: {
            "account_status": "active"|"blocked"|"deleted","app_role": "fan"|"creator"|"moderator"|"support"|"finance"|"admin_ops"|"super_admin","comment_status": "visible"|"removed","commission_rule_status": "pending_approval"|"approved"|"rejected","order_kind": "subscription"|"ppv"|"package"|"tip"|"message","order_status": "pending"|"paid"|"failed"|"cancelled"|"refunded"|"chargeback","package_audience": "all"|"subscribers","package_status": "draft"|"published"|"archived"|"removed","package_version_status": "draft"|"published"|"superseded","post_status": "draft"|"published"|"removed","post_visibility": "free"|"subscribers"|"ppv","profile_visibility": "public"|"followers"|"private","report_status": "open"|"resolved"|"dismissed","report_target": "post"|"comment"|"profile"|"message"|"telegram_message"|"event","subscription_status": "active"|"canceled"|"expired","verification_status": "pending"|"approved"|"rejected"|"suspended"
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
            "account_status": ["active", "blocked", "deleted"],"app_role": ["fan", "creator", "moderator", "support", "finance", "admin_ops", "super_admin"],"comment_status": ["visible", "removed"],"commission_rule_status": ["pending_approval", "approved", "rejected"],"order_kind": ["subscription", "ppv", "package", "tip", "message"],"order_status": ["pending", "paid", "failed", "cancelled", "refunded", "chargeback"],"package_audience": ["all", "subscribers"],"package_status": ["draft", "published", "archived", "removed"],"package_version_status": ["draft", "published", "superseded"],"post_status": ["draft", "published", "removed"],"post_visibility": ["free", "subscribers", "ppv"],"profile_visibility": ["public", "followers", "private"],"report_status": ["open", "resolved", "dismissed"],"report_target": ["post", "comment", "profile", "message", "telegram_message", "event"],"subscription_status": ["active", "canceled", "expired"],"verification_status": ["pending", "approved", "rejected", "suspended"]
          }
        }
} as const
