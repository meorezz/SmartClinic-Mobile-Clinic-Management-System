import React, { createContext, useContext, useState, useCallback, useRef } from 'react';
import { sendChatMessage, ChatMessage } from '@/services/chatService';

// ── Module-level cache ────────────────────────────────────────────────────────
const cache: { messages: ChatMessage[]; showQuickReplies: boolean } = {
  messages: [],
  showQuickReplies: true,
};

const GREETING_ID = 'greeting';

interface DoctorChatContextType {
  messages: ChatMessage[];
  isLoading: boolean;
  showQuickReplies: boolean;
  sendMessage: (text: string) => Promise<void>;
  resetChat: (doctorName: string, specialization: string) => void;
  initGreeting: (doctorName: string, specialization: string) => void;
}

const DoctorChatContext = createContext<DoctorChatContextType | null>(null);

function makeGreeting(doctorName: string): ChatMessage {
  return {
    id: GREETING_ID,
    role: 'assistant',
    content: `Good day, Dr. ${doctorName}! 👨‍⚕️ I'm Violet, your AI clinical assistant.\n\nI can help you with:\n• Managing today's appointments\n• Suggesting prescription medicines\n• Clinical decision support\n• Treatment planning\n\nHow can I assist you today?`,
    timestamp: new Date(),
  };
}

export function DoctorChatProvider({ children }: { children: React.ReactNode }) {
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
  const initGreeting = useCallback((doctorName: string, _specialization: string) => {
    if (greetingInitialised.current) return;
    greetingInitialised.current = true;
    setMessages([makeGreeting(doctorName)]);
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

    // Add user message and capture the updated list synchronously
    const updatedMessages = [...cache.messages, userMsg];
    setMessages(updatedMessages);

    const apiMessages = updatedMessages.filter((m) => m.id !== GREETING_ID);

    setIsLoading(true);
    try {
      const reply = await sendChatMessage(apiMessages);
      const botMsg: ChatMessage = {
        id: (Date.now() + 1).toString(),
        role: 'assistant',
        content: reply,
        timestamp: new Date(),
      };
      setMessages((prev) => [...prev, botMsg]);
    } catch (err: any) {
      const detail = err?.message ? ` (${err.message})` : '';
      const errMsg: ChatMessage = {
        id: (Date.now() + 1).toString(),
        role: 'assistant',
        content: `Sorry, I'm having trouble connecting right now. Please try again.${detail} 🔄`,
        timestamp: new Date(),
      };
      setMessages((prev) => [...prev, errMsg]);
    } finally {
      setIsLoading(false);
    }
  }, [isLoading, setMessages, setShowQuickReplies]);

  // ── Reset chat ────────────────────────────────────────────────────────────
  const resetChat = useCallback((doctorName: string, _specialization: string) => {
    greetingInitialised.current = true;
    setIsLoading(false);
    setShowQuickReplies(true);
    setMessages([makeGreeting(doctorName)]);
  }, [setMessages, setShowQuickReplies]);

  return (
    <DoctorChatContext.Provider value={{
      messages,
      isLoading,
      showQuickReplies,
      sendMessage,
      resetChat,
      initGreeting,
    }}>
      {children}
    </DoctorChatContext.Provider>
  );
}

export function useDoctorChat() {
  const ctx = useContext(DoctorChatContext);
  if (!ctx) throw new Error('useDoctorChat must be used within DoctorChatProvider');
  return ctx;
}
