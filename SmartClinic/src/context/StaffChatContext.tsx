import React, { createContext, useContext, useState, useCallback, useRef } from 'react';
import { sendChatMessage, ChatMessage } from '@/services/chatService';

// ── Module-level cache ────────────────────────────────────────────────────────
const cache: { messages: ChatMessage[]; showQuickReplies: boolean } = {
  messages: [],
  showQuickReplies: true,
};

const GREETING_ID = 'greeting';

interface StaffChatContextType {
  messages: ChatMessage[];
  isLoading: boolean;
  showQuickReplies: boolean;
  sendMessage: (text: string) => Promise<void>;
  resetChat: (staffName: string) => void;
  initGreeting: (staffName: string) => void;
}

const StaffChatContext = createContext<StaffChatContextType | null>(null);

function makeGreeting(staffName: string): ChatMessage {
  return {
    id: GREETING_ID,
    role: 'assistant',
    content: `Hello, ${staffName}! 🏥 I'm Balmond, your clinic operations AI.\n\nI can help you with:\n• Managing patient appointments\n• Patient list & records\n• Billing & invoices\n• Generating clinic reports\n\nWhat would you like to do today?`,
    timestamp: new Date(),
  };
}

export function StaffChatProvider({ children }: { children: React.ReactNode }) {
  const [messages, setMessagesState] = useState<ChatMessage[]>(cache.messages);
  const [isLoading, setIsLoading] = useState(false);
  const [showQuickReplies, setShowQuickRepliesState] = useState<boolean>(cache.showQuickReplies);
  const greetingInitialised = useRef(cache.messages.length > 0);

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
  const initGreeting = useCallback((staffName: string) => {
    if (greetingInitialised.current) return;
    greetingInitialised.current = true;
    setMessages([makeGreeting(staffName)]);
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
            content: `Sorry, I'm having trouble connecting right now. Please try again.${detail} 🔄`,
            timestamp: new Date(),
          };
          setMessages((prev2) => [...prev2, errMsg]);
        })
        .finally(() => setIsLoading(false));

      return updated;
    });
  }, [isLoading, setMessages, setShowQuickReplies]);

  // ── Reset chat ────────────────────────────────────────────────────────────
  const resetChat = useCallback((staffName: string) => {
    greetingInitialised.current = true;
    setIsLoading(false);
    setShowQuickReplies(true);
    setMessages([makeGreeting(staffName)]);
  }, [setMessages, setShowQuickReplies]);

  return (
    <StaffChatContext.Provider value={{
      messages,
      isLoading,
      showQuickReplies,
      sendMessage,
      resetChat,
      initGreeting,
    }}>
      {children}
    </StaffChatContext.Provider>
  );
}

export function useStaffChat() {
  const ctx = useContext(StaffChatContext);
  if (!ctx) throw new Error('useStaffChat must be used within StaffChatProvider');
  return ctx;
}
