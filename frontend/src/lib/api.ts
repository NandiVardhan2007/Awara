import type {
  Appointment,
  BusinessProfile,
  CagEntry,
  CatalogItem,
  ChatMessage,
  ChatSummary,
  KeyPool,
  Lead,
  Lesson,
  MagFact,
  OverviewData,
  PersonaFormState,
  RagDocument,
  RoomRedesignResult,
  SandboxResult,
  WhitelistData,
  WhitelistEntry,
} from "./types";

export const API_BASE = process.env.NEXT_PUBLIC_BACKEND_URL || "http://localhost:8000";

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const isFormData = init?.body instanceof FormData;
  const headers = isFormData
    ? init?.headers
    : { "Content-Type": "application/json", ...init?.headers };

  const res = await fetch(`${API_BASE}${path}`, { ...init, headers });
  if (!res.ok) {
    let detail = `Request failed (${res.status})`;
    try {
      const err = await res.json();
      if (err?.detail) detail = err.detail;
    } catch {
      // Non-JSON error body
    }
    throw new Error(detail);
  }
  return res.json() as Promise<T>;
}

export const api = {
  getOverview: () => request<OverviewData>("/api/admin/overview"),
  getBusinesses: () =>
    request<{ profiles: BusinessProfile[]; active_id: string }>("/api/admin/businesses"),
  setActiveBusiness: (business_id: string) =>
    request("/api/admin/businesses/active", {
      method: "POST",
      body: JSON.stringify({ business_id }),
    }),
  updateBusinessPersona: (businessId: string, body: PersonaFormState) =>
    request(`/api/admin/businesses/${encodeURIComponent(businessId)}`, {
      method: "PUT",
      body: JSON.stringify(body),
    }),

  startWaha: () => request("/api/admin/waha/start", { method: "POST" }),
  getWahaQr: () => request<{ qr?: string | null }>("/api/admin/waha/qr"),

  getChats: () => request<ChatSummary[]>("/api/admin/chats"),
  getMessages: (chatId: string) =>
    request<ChatMessage[]>(`/api/admin/chats/${encodeURIComponent(chatId)}/messages`),
  setTakeover: (chatId: string, ai_enabled: boolean) =>
    request(`/api/admin/chats/${encodeURIComponent(chatId)}/takeover`, {
      method: "POST",
      body: JSON.stringify({ ai_enabled }),
    }),
  sendManualMessage: (chatId: string, text: string) =>
    request(`/api/admin/chats/${encodeURIComponent(chatId)}/send`, {
      method: "POST",
      body: JSON.stringify({ text }),
    }),

  getLeads: () => request<Lead[]>("/api/admin/leads"),
  updateLeadStatus: (chatId: string, status: string) =>
    request(`/api/admin/leads/${encodeURIComponent(chatId)}`, {
      method: "PATCH",
      body: JSON.stringify({ status }),
    }),

  getAppointments: () => request<Appointment[]>("/api/admin/appointments"),
  createAppointment: (body: Omit<Appointment, "id" | "status">) =>
    request("/api/admin/appointments", { method: "POST", body: JSON.stringify(body) }),
  updateAppointmentStatus: (id: number, status: string) =>
    request(`/api/admin/appointments/${id}`, {
      method: "PATCH",
      body: JSON.stringify({ status }),
    }),
  deleteAppointment: (id: number) =>
    request(`/api/admin/appointments/${id}`, { method: "DELETE" }),

  getKeys: () => request<KeyPool[]>("/api/admin/keys"),
  addKey: (provider: string, api_key: string) =>
    request("/api/admin/keys", {
      method: "POST",
      body: JSON.stringify({ provider, api_key }),
    }),

  getRagDocs: () => request<RagDocument[]>("/api/admin/memory/rag"),
  addRagDoc: (body: { business_id: string; title: string; category: string; content: string }) =>
    request("/api/admin/memory/rag", { method: "POST", body: JSON.stringify(body) }),
  deleteRagDoc: (id: number) =>
    request(`/api/admin/memory/rag/${id}`, { method: "DELETE" }),

  getCagEntries: () => request<CagEntry[]>("/api/admin/memory/cag"),
  deleteCagEntry: (id: number) =>
    request(`/api/admin/memory/cag/${id}`, { method: "DELETE" }),

  getMagFacts: () => request<MagFact[]>("/api/admin/memory/mag"),
  addMagFact: (body: { chat_id: string; fact_key: string; fact_value: string }) =>
    request("/api/admin/memory/mag", { method: "POST", body: JSON.stringify(body) }),
  deleteMagFact: (id: number) =>
    request(`/api/admin/memory/mag/${id}`, { method: "DELETE" }),

  getLessons: () => request<Lesson[]>("/api/admin/memory/lessons"),
  addLesson: (body: { business_id: string; rule_text: string }) =>
    request("/api/admin/memory/lessons", { method: "POST", body: JSON.stringify(body) }),
  deleteLesson: (id: number) =>
    request(`/api/admin/memory/lessons/${id}`, { method: "DELETE" }),

  getCatalog: () => request<CatalogItem[]>("/api/admin/catalog"),
  redesignRoom: (formData: FormData) =>
    request<RoomRedesignResult>("/api/admin/catalog/redesign", {
      method: "POST",
      body: formData,
    }),
  generateCatalogDesign: (prompt: string) =>
    request("/api/admin/catalog/generate", {
      method: "POST",
      body: JSON.stringify({ prompt }),
    }),

  getSheetsConfig: () => request<{ webhook_url?: string }>("/api/admin/sheets/config"),
  saveSheetsConfig: (webhook_url: string) =>
    request("/api/admin/sheets/config", {
      method: "POST",
      body: JSON.stringify({ webhook_url }),
    }),
  syncSheets: () =>
    request<{ leads_count: number; appointments_count: number }>("/api/admin/sheets/sync", {
      method: "POST",
    }),

  runSandbox: (body: { message: string; language: string | null; with_voice: boolean }) =>
    request<SandboxResult>("/api/admin/test-chat", {
      method: "POST",
      body: JSON.stringify(body),
    }),

  getWhitelist: () => request<WhitelistData>("/api/admin/whitelist"),
  toggleWhitelist: (enabled: boolean) =>
    request<{ enabled: boolean }>("/api/admin/whitelist/toggle", {
      method: "POST",
      body: JSON.stringify({ enabled }),
    }),
  addWhitelistNumber: (phone: string, label: string) =>
    request<WhitelistEntry>("/api/admin/whitelist", {
      method: "POST",
      body: JSON.stringify({ phone, label }),
    }),
  removeWhitelistNumber: (id: number) =>
    request<{ deleted: boolean }>(`/api/admin/whitelist/${id}`, {
      method: "DELETE",
    }),
  clearHistory: () =>
    request<{ status: string; deleted: Record<string, number> }>("/api/admin/history/clear", {
      method: "POST",
    }),

  getAppointmentSlots: (date: string) =>
    request<{ date: string; available: string[]; booked: string[] }>(
      `/api/admin/appointments/slots?date=${encodeURIComponent(date)}`
    ),
  sendQuotePdf: (body: {
    chat_id: string;
    customer_name: string;
    phone: string;
    service: string;
    area_sqft: number;
    rate_per_sqft: number;
    notes?: string;
  }) =>
    request<{ status: string; total: number; pdf_base64: string }>("/api/admin/quotes/send", {
      method: "POST",
      body: JSON.stringify(body),
    }),
  sendLeadFollowup: (chatId: string) =>
    request<{ status: string; reply: string; provider: string }>(
      `/api/admin/leads/${encodeURIComponent(chatId)}/followup`,
      { method: "POST" }
    ),

  connectMobile: () =>
    request<{ url: string; provider: string; qr_payload: string }>("/api/admin/mobile/connect", {
      method: "POST",
    }),
};
