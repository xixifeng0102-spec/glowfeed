/**
 * useChat Hook
 *
 * Manages a chat session with the GlowFeed AI assistant.
 * Handles session creation, message history, and sending messages.
 */
import { useState, useCallback } from "react";
import {
  createChatSession,
  sendChatMessage,
} from "../lib/api";
import type { ChatMessage } from "../types";

interface ChatState {
  /** All messages in the current session (oldest first) */
  messages: ChatMessage[];
  /** True while the assistant is generating a response */
  sending: boolean;
  /** True during initial session creation */
  loading: boolean;
  /** Error message if something goes wrong */
  error: string | null;
  /** The current session ID */
  sessionId: string | null;
  /** Initialize a new chat session */
  startSession: () => Promise<void>;
  /** Send a user message and get the assistant reply */
  send: (message: string) => Promise<void>;
  /** Clear visible messages and start a fresh session (DB records persist) */
  clearChat: () => Promise<void>;
}

export function useChat(): ChatState {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [sending, setSending] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sessionId, setSessionId] = useState<string | null>(null);

  /**
   * Create a new chat session with the backend.
   * Should be called when the user opens the chat screen.
   */
  const startSession = useCallback(async () => {
    console.log("[useChat] starting session...");
    try {
      setLoading(true);
      setError(null);
      setMessages([]);

      const session = await createChatSession();
      console.log("[useChat] session created: id=%s", session.session_id);
      setSessionId(session.session_id);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Failed to start chat";
      console.error("[useChat] startSession failed:", message);
      setError(message);
    } finally {
      setLoading(false);
    }
  }, []);

  /**
   * Send a user message to the current chat session.
   * Optimistically adds the user message to the list, then appends
   * the assistant reply once it arrives.
   */
  const send = useCallback(
    async (text: string) => {
      if (!sessionId) {
        console.warn("[useChat] send() called with no active session");
        setError("No active chat session");
        return;
      }

      if (!text.trim()) return;

      console.log("[useChat] sending message to session=%s", sessionId);

      // Optimistically add the user message
      const userMessage: ChatMessage = {
        role: "user",
        content: text.trim(),
        created_at: new Date().toISOString(),
      };
      setMessages((prev) => [...prev, userMessage]);

      try {
        setSending(true);
        setError(null);

        // Send to backend and get assistant reply
        const reply = await sendChatMessage(sessionId, text.trim());

        console.log("[useChat] received reply");
        // Add the assistant's reply to the message list
        setMessages((prev) => [...prev, reply]);
      } catch (err) {
        const message =
          err instanceof Error ? err.message : "Failed to send message";
        console.error("[useChat] send failed:", message);
        setError(message);
      } finally {
        setSending(false);
      }
    },
    [sessionId]
  );

  /**
   * Clear visible chat messages and start a fresh session.
   * DB records are NOT deleted — they persist for RAG.
   */
  const clearChat = useCallback(async () => {
    console.log("[useChat] clearing chat...");
    setMessages([]);
    setSessionId(null);
    setError(null);
    await startSession();
  }, [startSession]);

  return {
    messages,
    sending,
    loading,
    error,
    sessionId,
    startSession,
    send,
    clearChat,
  };
}
