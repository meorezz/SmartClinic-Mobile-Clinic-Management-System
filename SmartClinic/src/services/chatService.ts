import { API_ENDPOINTS } from '@/constants/api';
import { getToken } from '@/services/api';

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: Date;
}

export async function sendChatMessage(messages: ChatMessage[]): Promise<string> {
  const token = await getToken();

  const payload = messages.map((m) => ({
    role: m.role,
    content: m.content,
  }));

  const res = await fetch(API_ENDPOINTS.chat, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ messages: payload }),
  });

  const data = await res.json();

  if (!res.ok) {
    throw new Error(data.error || 'SmartBot is unavailable. Please try again.');
  }

  return data.message as string;
}
