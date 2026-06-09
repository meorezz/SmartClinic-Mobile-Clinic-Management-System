import React, { createContext, useContext, useState, useCallback, useRef, useEffect } from 'react';
import { sendChatMessage, ChatMessage } from '@/services/chatService';

// ── Module-level cache (survives tab switches & remounts, resets on full app restart) ──
const cache: { messages: ChatMessage[]; showQuickReplies: boolean } = {
  messages: [],
  showQuickReplies: true,
};

const GREETING_ID = 'greeting';

interface ChatContextType {
  messages: ChatMessage[];
  isLoading: boolean;
  showQuickReplies: boolean;
  sendMessage: (text: string) => Promise<void>;
  resetChat: (patientName: string) => void;
  initGreeting: (patientName: string) => void;
}

const ChatContext = createContext<ChatContextType | null>(null);

function makeGreeting(patientName: string): ChatMessage {
  return {
    id: GREETING_ID,
    role: 'assistant',
    content: `Hi ${patientName}! 👋 I'm Reyna, your personal clinic assistant.\n\nI can help you with appointments, medical records, prescriptions, billing, and general health questions.\n\nHow can I help you today?`,
    timestamp: new Date(),
  };
}

export function ChatProvider({ children }: { children: React.ReactNode }) {
  // Initialise from module-level cache so state survives remounts
  const [messages, setMessagesState] = useState<ChatMessage[]>(cache.messages);
  const [isLoading, setIsLoading] = useState(false);
  const [showQuickReplies, setShowQuickRepliesState] = useState<boolean>(cache.showQuickReplies);
  const greetingInitialised = useRef(cache.messages.length > 0);
  const pendingGreetingName = useRef<string | null>(null);

  // Keep module-level cache in sync
  const setMessages = useCallback((updater: ChatMessage[] | ((prev: ChatMessage[]) => ChatMessage[])) => {
    setMessagesState((prev) => {
      const next = typeof updater === 'function' ? updater(prev) : updater;
      cache.messages = next;
      return next;
    });
  }, []);

  const setShowQuickReplies = useCallback((val: boolean) => {
    cache.showQuickReplies = val;
    setShowQuickRepliesState(val);
  }, []);

  // ── Init greeting (first load only) ──────────────────────────────────────
  const initGreeting = useCallback((patientName: string) => {
    if (greetingInitialised.current) return;
    greetingInitialised.current = true;
    pendingGreetingName.current = patientName;
    setMessages([makeGreeting(patientName)]);
  }, [setMessages]);

  // ── Send message ──────────────────────────────────────────────────────────
  const sendMessage = useCallback(async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || isLoading) return;

    setShowQuickReplies(false);

    const userMsg: ChatMessage = {
      id: Date.now().toString(),
      role: 'user',
      content: trimmed,
      timestamp: new Date(),
    };

    setMessages((prev) => {
      const updated = [...prev, userMsg];
      // Filter out greeting so it's never sent to the API
      const apiMessages = updated.filter((m) => m.id !== GREETING_ID);

      setIsLoading(true);
      sendChatMessage(apiMessages)
        .then((reply) => {
          const botMsg: ChatMessage = {
            id: (Date.now() + 1).toString(),
            role: 'assistant',
            content: reply,
            timestamp: new Date(),
          };
          setMessages((prev2) => [...prev2, botMsg]);
        })
        .catch((err: any) => {
          const detail = err?.message ? ` (${err.message})` : '';
          const errMsg: ChatMessage = {
            id: (Date.now() + 1).toString(),
            role: 'assistant',
            content: `Sorry, I'm having trouble connecting right now. Please check your connection and try again.${detail} 🔄`,
            timestamp: new Date(),
          };
          setMessages((prev2) => [...prev2, errMsg]);
        })
        .finally(() => setIsLoading(false));

      return updated;
    });
  }, [isLoading, setMessages, setShowQuickReplies]);

  // ── Reset chat ────────────────────────────────────────────────────────────
  const resetChat = useCallback((patientName: string) => {
    greetingInitialised.current = true;
    pendingGreetingName.current = patientName;
    setIsLoading(false);
    setShowQuickReplies(true);
    setMessages([makeGreeting(patientName)]);
  }, [setMessages, setShowQuickReplies]);

  return (
    <ChatContext.Provider value={{
      messages,
      isLoading,
      showQuickReplies,
      sendMessage,
      resetChat,
      initGreeting,
    }}>
      {children}
    </ChatContext.Provider>
  );
}

export function useChat() {
  const ctx = useContext(ChatContext);
  if (!ctx) throw new Error('useChat must be used within ChatProvider');
  return ctx;
}
