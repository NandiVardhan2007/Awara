import React, { useEffect, useState } from "react";
import { MessageSquare, Send } from "lucide-react";
import { api } from "@/lib/api";
import type { ChatMessage, ChatSummary } from "@/lib/types";
import { Badge, Button, Card, EmptyState, inputBaseClass } from "@/components/ui";

export function ChatsTab({
  chats,
  onRefresh,
  notify,
}: {
  chats: ChatSummary[];
  onRefresh: () => Promise<void>;
  notify: (msg: string) => void;
}) {
  const [selectedChat, setSelectedChat] = useState<ChatSummary | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [manualText, setManualText] = useState("");

  useEffect(() => {
    if (!selectedChat) return;
    const updated = chats.find((c) => c.chat_id === selectedChat.chat_id);
    if (updated && updated.ai_enabled !== selectedChat.ai_enabled) {
      setSelectedChat(updated);
    }
  }, [chats, selectedChat]);

  useEffect(() => {
    if (!selectedChat) return;
    const chatId = selectedChat.chat_id;
    const id = setInterval(() => {
      if (typeof document === "undefined" || document.visibilityState === "visible") {
        api.getMessages(chatId).then(setMessages).catch(() => {});
      }
    }, 5000);
    return () => clearInterval(id);
  }, [selectedChat?.chat_id]);

  const loadMessages = async (chat: ChatSummary) => {
    setSelectedChat(chat);
    try {
      setMessages(await api.getMessages(chat.chat_id));
    } catch (e) {
      notify(e instanceof Error ? e.message : "Failed to load messages");
    }
  };

  const handleTakeoverToggle = async () => {
    if (!selectedChat) return;
    const nextEnabled = !selectedChat.ai_enabled;
    try {
      await api.setTakeover(selectedChat.chat_id, nextEnabled);
      setSelectedChat({ ...selectedChat, ai_enabled: nextEnabled });
      await onRefresh();
      notify(nextEnabled ? "AI Auto-Reply enabled" : "Human Takeover active");
    } catch (e) {
      notify(e instanceof Error ? e.message : "Failed to toggle takeover");
    }
  };

  const handleManualSend = async () => {
    if (!selectedChat || !manualText.trim()) return;
    try {
      await api.sendManualMessage(selectedChat.chat_id, manualText);
      setManualText("");
      await loadMessages(selectedChat);
      notify("Message sent via WhatsApp");
    } catch (e) {
      notify(e instanceof Error ? e.message : "Failed to send message");
    }
  };

  return (
    <Card className="grid grid-cols-1 md:grid-cols-3 overflow-hidden min-h-[560px]">
      <div className="border-r border-[var(--border-subtle)] divide-y divide-[var(--border-subtle)] overflow-y-auto">
        {chats.length === 0 && (
          <EmptyState
            icon={MessageSquare}
            title="No Conversations Yet"
            description="Incoming WhatsApp messages and voice notes appear here."
          />
        )}
        {chats.map((c) => (
          <button
            key={c.chat_id}
            onClick={() => loadMessages(c)}
            className={`cursor-pointer w-full text-left p-4 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--accent-brass)] ${
              selectedChat?.chat_id === c.chat_id
                ? "bg-[var(--bg-subtle)] border-l-4 border-l-[var(--accent-brass)]"
                : "hover:bg-[var(--bg-subtle)]/60"
            }`}
          >
            <div className="flex justify-between items-center gap-2">
              <span className="font-semibold text-sm text-[var(--text-primary)] truncate">
                {c.contact_name || c.phone}
              </span>
              <Badge tone="neutral" className="font-mono uppercase">
                {c.language}
              </Badge>
            </div>
            <p className="text-xs text-[var(--text-secondary)] truncate mt-2">{c.last_message}</p>
          </button>
        ))}
      </div>

      <div className="md:col-span-2 flex flex-col">
        {selectedChat ? (
          <>
            <div className="p-4 border-b border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-4 bg-[var(--bg-subtle)]">
              <div className="space-y-0.5">
                <p className="font-semibold text-sm text-[var(--text-primary)]">
                  {selectedChat.contact_name || selectedChat.phone}
                </p>
                <p className="text-xs font-mono text-[var(--text-secondary)]">
                  {selectedChat.chat_id}
                </p>
              </div>
              <Button
                variant={selectedChat.ai_enabled ? "secondary" : "brass"}
                onClick={handleTakeoverToggle}
                className="min-h-[36px] text-xs"
              >
                {selectedChat.ai_enabled ? "AI Auto-Reply: ON" : "Human Takeover: ON"}
              </Button>
            </div>

            <div className="flex-1 p-6 space-y-4 overflow-y-auto max-h-[420px]">
              {messages.map((m) => (
                <div
                  key={m.id}
                  className={`max-w-[82%] p-4 rounded-2xl text-sm ${
                    m.direction === "outbound"
                      ? "ml-auto bg-[var(--bg-ink)] text-white"
                      : "bg-[var(--bg-subtle)] border border-[var(--border-subtle)] text-[var(--text-primary)]"
                  }`}
                >
                  <div className="text-xs font-mono opacity-75 mb-1 uppercase">
                    {m.msg_type} · {m.language}{" "}
                    {m.provider_info ? `· ${m.provider_info}` : ""}
                  </div>
                  <p className="leading-relaxed">{m.text_content}</p>
                </div>
              ))}
            </div>

            <div className="p-4 border-t border-[var(--border-subtle)] flex gap-2 bg-[var(--bg-surface)]">
              <input
                value={manualText}
                onChange={(e) => setManualText(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && handleManualSend()}
                placeholder="Type a WhatsApp reply..."
                className={inputBaseClass}
              />
              <Button variant="primary" onClick={handleManualSend} className="shrink-0">
                <Send className="w-4 h-4" />
                <span>Send</span>
              </Button>
            </div>
          </>
        ) : (
          <div className="flex-1 flex items-center justify-center">
            <EmptyState
              icon={MessageSquare}
              title="Select a Conversation"
              description="Pick a thread on the left to read messages or switch to human takeover."
            />
          </div>
        )}
      </div>
    </Card>
  );
}
