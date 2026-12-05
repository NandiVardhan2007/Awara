export interface UseCaseItem {
  id: string;
  sector: string;
  title: string;
  summary: string;
  sampleInput: string;
  sampleLanguage: string;
  aiReply: string;
  toolsTriggered: string[];
  customizeTip: string;
}

export interface GatewayOption {
  name: string;
  badge: string;
  description: string;
  pros: string[];
  endpointHint: string;
}

export interface ConfigItem {
  key: string;
  title: string;
  required: boolean;
  where: string;
  description: string;
  envVars: string[];
}

export const USE_CASES: UseCaseItem[] = [
  {
    id: "retail-showrooms",
    sector: "Retail & Showrooms",
    title: "Custom Quotes, Catalogs & Store Visits",
    summary:
      "Turn casual WhatsApp messages and room photos into instant ballpark estimates, visual catalog matches, and booked showroom appointments.",
    sampleInput: "Hi, need roller blinds for a 12x10 ft window. Can you send a quote and photo?",
    sampleLanguage: "English / Voice Note",
    aiReply:
      "For 120 sq.ft of roller blinds, ballpark pricing is Rs 10,200 to Rs 21,600 depending on fabric. Here is a catalog look and your PDF estimate—would you like a free measurement tomorrow?",
    toolsTriggered: ["Area Calculator", "Catalog Matcher", "PDF Quote Generator", "Slot Booking"],
    customizeTip: "Add your product catalog PNGs to backend/catalog/ and update pricing rules in knowledge_base.py.",
  },
  {
    id: "clinics-wellness",
    sector: "Clinics & Wellness",
    title: "Multilingual Patient Intake & Slot Booking",
    summary:
      "Handle appointment requests in English, Hindi, or Telugu, check open time slots before confirming, and send Android owner alerts.",
    sampleInput: "నమస్తే, రేపు ఉదయం 11 గంటలకు డాక్టర్ అపాయింట్‌మెంట్ దొరుకుతుందా?",
    sampleLanguage: "Telugu (Text or Voice)",
    aiReply:
      "నమస్తే అండి! రేపు ఉదయం 11:00 AM స్లాట్ ఖాళీగా ఉంది. మీ పేరు చెప్తే అపాయింట్‌మెంట్ బుక్ చేస్తాను.",
    toolsTriggered: ["Language Detection", "Slot Availability", "MAG Patient Memory", "Mobile Push Alert"],
    customizeTip: "Set clinic hours and consultation services in Persona Studio or knowledge_base.py.",
  },
  {
    id: "real-estate",
    sector: "Real Estate & Property",
    title: "Site Visits, Floorplan Q&A & Lead CRM",
    summary:
      "Capture property type, budget, and preferred neighborhood automatically from chats, sync leads to Google Sheets, and schedule property tours.",
    sampleInput: "Bhaiya 3BHK flat dekhna hai Downtown mein, budget 80L ke aas paas hai.",
    sampleLanguage: "Hinglish",
    aiReply:
      "Bilkul ji! Downtown mein 3BHK options available hain is budget mein. Kal subah 10 AM ya shaam 4 PM site visit rakhein?",
    toolsTriggered: ["Hinglish Detection", "Lead Signal Extractor", "Google Sheets Sync", "CRM Pipeline"],
    customizeTip: "Add project brochures and locality specs to the RAG tab in the Admin Studio.",
  },
  {
    id: "home-services",
    sector: "Home Services & Trades",
    title: "Voice-First Estimates & Technician Dispatch",
    summary:
      "Field customers often send quick voice notes while on-site. Awara transcribes them, calculates area costs, and books inspection slots.",
    sampleInput: "Voice note: Need false ceiling and lighting estimate for 400 sq.ft hall.",
    sampleLanguage: "Voice -> Voice (.ogg Opus)",
    aiReply:
      "Replies with a natural voice note quoting Rs 34,000–64,000 ballpark for 400 sq.ft and offers the next open inspection slot.",
    toolsTriggered: ["Sarvam / Groq STT", "Dimension Calculator", "Cartesia / Sarvam TTS"],
    customizeTip: "Adjust rate cards in ai_agent.py (estimate_room_dimensions_context) for your trade.",
  },
  {
    id: "hospitality",
    sector: "Hospitality & Dining",
    title: "Reservations, Amenity Q&A & Guest Memory",
    summary:
      "Remember returning guests via MAG memory, answer menu or booking questions instantly from CAG cache at zero LLM cost.",
    sampleInput: "Do you have outdoor seating for 6 people tonight at 8 PM?",
    sampleLanguage: "English",
    aiReply:
      "Yes, we have outdoor patio seating open at 8:00 PM tonight! Shall I reserve a table for 6 under your name?",
    toolsTriggered: ["CAG Semantic Cache", "MAG Guest Preferences", "Whitelist Gate"],
    customizeTip: "Seed common FAQs into RAG so CAG serves repeat questions in milliseconds.",
  },
  {
    id: "education",
    sector: "Education & Coaching",
    title: "Admissions, Fee PDFs & Counseling Slots",
    summary:
      "Answer parent and student questions in their preferred language, send branded fee/brochure PDFs, and hand off complex queries to staff.",
    sampleInput: "Please send the course fee structure PDF and available counseling times.",
    sampleLanguage: "English / Regional",
    aiReply:
      "Attached is our course estimate PDF. We have counseling slots open today at 3:00 PM and 5:00 PM—which works better?",
    toolsTriggered: ["PDF Generator", "Human Takeover Toggle", "RAG Knowledge Base"],
    customizeTip: "Use Human Takeover in Live Inbox whenever a counselor wants to reply directly.",
  },
];

export const GATEWAY_OPTIONS: GatewayOption[] = [
  {
    name: "Open-Source WAHA Server (Reference)",
    badge: "Included Default",
    description:
      "Self-hosted Node.js WhatsApp HTTP API running locally on port 3000. Great for zero-cost prototyping, QR pairing, and local voice-note testing.",
    pros: ["Runs locally with start.bat", "No Meta Business verification needed to test", "Supports @lid JID resolution"],
    endpointHint: "WAHA_BASE_URL=http://localhost:3000",
  },
  {
    name: "Official WhatsApp Cloud API",
    badge: "Production Scale",
    description:
      "Meta's hosted Graph API for verified businesses. Swap the webhook payload parser and outbound calls in waha_client.py to hit graph.facebook.com.",
    pros: ["Official Meta SLA & green-tick ready", "No browser/session daemon needed", "High-volume template messaging"],
    endpointHint: "POST /webhook/waha -> Cloud API Adapter",
  },
  {
    name: "Evolution API / Twilio / Baileys",
    badge: "Pluggable Alternative",
    description:
      "Any HTTP-based WhatsApp provider works. Awara only needs an inbound webhook for text/audio/image and outbound send_text / send_voice / send_file methods.",
    pros: ["Drop-in replacement in waha_client.py", "Keep the same FastAPI + Next.js + Android stack", "Multi-number routing ready"],
    endpointHint: "backend/app/waha_client.py",
  },
];

export const CONFIG_ITEMS: ConfigItem[] = [
  {
    key: "ai-keys",
    title: "1. AI & Voice Key Pools",
    required: true,
    where: ".env or Admin Studio -> AI Quota & Keys",
    description:
      "Add comma-separated API keys for automatic round-robin rotation and 429 cooldown fallback. One Gemini or Groq key is enough to start chatting.",
    envVars: ["GEMINI_API_KEYS", "GROQ_API_KEYS", "NVIDIA_API_KEYS", "SARVAM_API_KEYS", "CARTESIA_API_KEYS"],
  },
  {
    key: "whatsapp-conn",
    title: "2. WhatsApp Connection",
    required: true,
    where: ".env + waha/.env (or custom adapter)",
    description:
      "This repo uses the open-source WAHA server for instant QR linking, or you can connect Official WhatsApp Cloud API, Evolution API, or Twilio.",
    envVars: ["WAHA_BASE_URL", "WAHA_API_KEY", "WAHA_SESSION", "WAHA_WEBHOOK_SECRET"],
  },
  {
    key: "business-profile",
    title: "3. Business Persona & RAG Memory",
    required: true,
    where: "backend/app/knowledge_base.py & Studio UI",
    description:
      "Define your company name, services, pricing guidance, tone, and upload catalog documents so the AI answers from your real data.",
    envVars: ["ACTIVE_BUSINESS_ID"],
  },
  {
    key: "whitelist-security",
    title: "4. Whitelist Gate & Admin Auth",
    required: false,
    where: "Admin Studio -> Whitelist Gate & .env",
    description:
      "Prevent accidental replies to strangers while testing. Only whitelisted phone numbers receive automated replies when the gate is active.",
    envVars: ["ADMIN_API_TOKEN", "ADMIN_CORS_ORIGINS"],
  },
  {
    key: "sheets-mobile",
    title: "5. Google Sheets Sync & Android App",
    required: false,
    where: ".env & Header -> Connect to Mobile",
    description:
      "Push qualified leads to Google Sheets via Apps Script, and pair the Flutter Android app by scanning the QR code in the Admin Studio.",
    envVars: ["GOOGLE_SHEETS_WEBHOOK_URL", "DATABASE_PATH"],
  },
];
