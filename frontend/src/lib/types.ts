export interface BusinessProfile {
  id: string;
  name: string;
  owner?: string;
  address?: string;
  phone?: string;
  tagline?: string;
  established?: string;
  persona_name?: string;
  persona_role?: string;
  persona_tone?: string;
  working_hours?: string;
  ballpark_pricing?: string;
  custom_instructions?: string;
}

export interface OverviewData {
  waha_status?: string;
  waha_me?: { pushName?: string; id?: string };
  total_chats?: number;
  total_leads?: number;
  qualified_leads?: number;
  upcoming_appointments?: number;
  whitelist_enabled?: boolean;
  whitelist_count?: number;
  active_business?: BusinessProfile;
  memory_stats?: {
    cag_tokens_saved?: number;
    cag_hits?: number;
    rag_documents?: number;
    mag_memories?: number;
  };
}

export interface WhitelistEntry {
  id: number;
  phone: string;
  label: string;
  created_at: string;
}

export interface WhitelistData {
  enabled: boolean;
  numbers: WhitelistEntry[];
}

export interface ChatSummary {
  chat_id: string;
  phone: string;
  contact_name?: string;
  language: string;
  last_message?: string;
  ai_enabled?: boolean;
}

export interface ChatMessage {
  id: number | string;
  direction: "inbound" | "outbound";
  msg_type: string;
  language: string;
  provider_info?: string;
  text_content: string;
}

export interface Lead {
  id: number | string;
  chat_id: string;
  name?: string;
  phone: string;
  language: string;
  property_type?: string;
  service_needed?: string;
  location?: string;
  budget_range?: string;
  status: string;
}

export interface Appointment {
  id: number;
  customer_name?: string;
  phone: string;
  visit_type?: string;
  location?: string;
  service_needed?: string;
  scheduled_date?: string;
  scheduled_time?: string;
  notes?: string;
  status: string;
}

export interface KeySlot {
  masked: string;
  in_cooldown: boolean;
  cooldown_remaining_sec?: number;
  requests: number;
  remaining_pct: number;
  units_used?: number;
  remaining_units?: number;
}

export interface KeyPool {
  provider: string;
  available_keys: number;
  total_keys: number;
  remaining_pct: number;
  total_remaining?: number;
  unit_label?: string;
  slots: KeySlot[];
}

export interface RagDocument {
  id: number;
  business_id: string;
  category: string;
  title: string;
  content: string;
}

export interface CagEntry {
  id: number;
  language: string;
  hits: number;
  tokens_saved: number;
  query_text: string;
  reply_text: string;
}

export interface MagFact {
  id: number;
  chat_id: string;
  fact_key: string;
  fact_value: string;
}

export interface Lesson {
  id: number;
  source: string;
  rule_text: string;
}

export interface CatalogItem {
  filename: string;
  business_id: string;
  title: string;
  url: string;
}

export interface RoomRedesignResult {
  vision_provider?: string;
  analysis?: string;
  recommendation?: string;
  matched_catalog_url?: string;
  matched_catalog_title?: string;
}

export interface SandboxResult {
  language: string;
  llm_provider: string;
  tts_provider?: string;
  reply: string;
  audio_ogg_base64?: string;
}

export interface PersonaFormState {
  persona_name: string;
  persona_role: string;
  persona_tone: string;
  working_hours: string;
  ballpark_pricing: string;
  custom_instructions: string;
}
