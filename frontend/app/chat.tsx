/**
 * Chat Screen
 *
 * AI-powered chat about positive news.
 * Features:
 * - Auto-creates a new chat session on mount
 * - Message list with ChatBubble components
 * - Text input with send button
 * - Loading state while assistant responds
 * - Disclaimer about AI-generated content
 */
import React, { useState, useEffect, useRef, useCallback } from "react";
import {
  View,
  Text,
  TextInput,
  FlatList,
  Pressable,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  StyleSheet,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { COLORS, SPACING } from "../lib/constants";
import { useChat } from "../hooks/useChat";
import { useAuth } from "../hooks/useAuth";
import Header from "../components/Header";
import ChatBubble from "../components/ChatBubble";
import TypingIndicator from "../components/TypingIndicator";
import RefreshSpinner from "../components/RefreshSpinner";
import ScreenBackground from "../components/ScreenBackground";
import type { ChatMessage } from "../types";

export default function ChatScreen() {
  const router = useRouter();
  const { isGuest, signInWithGoogle } = useAuth();
  const { messages, sending, loading, error, startSession, send, clearChat } = useChat();
  const [googleLoading, setGoogleLoading] = useState(false);

  // Guest gate: show inline sign-in prompt instead of chat
  if (isGuest) {
    return (
      <ScreenBackground>
        <SafeAreaView style={styles.container} edges={["top"]}>
          <Header
            title="Chat"
            leftAction={{
              label: "\u2190 Back",
              onPress: () => router.back(),
            }}
          />
          <View style={styles.guestGate}>
            <Text style={styles.guestGateTitle}>AI Chat</Text>
            <Text style={styles.guestGateDescription}>
              Chat with AI about positive news. Sign in with Google to unlock this
              feature.
            </Text>
            <Pressable
              style={[styles.googleButton, googleLoading && styles.googleButtonDisabled]}
              onPress={async () => {
                setGoogleLoading(true);
                try { await signInWithGoogle(); } catch {} finally { setGoogleLoading(false); }
              }}
              disabled={googleLoading}
            >
              {googleLoading ? (
                <ActivityIndicator size="small" color="#1A1A1A" />
              ) : (
                <Text style={styles.googleButtonText}>Sign in with Google</Text>
              )}
            </Pressable>
          </View>
        </SafeAreaView>
      </ScreenBackground>
    );
  }
  const [inputText, setInputText] = useState("");

  // Ref to the FlatList for auto-scrolling to newest messages
  const flatListRef = useRef<FlatList<ChatMessage>>(null);

  // Create a chat session when the screen mounts
  useEffect(() => {
    startSession();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Auto-scroll to the bottom when new messages arrive
  useEffect(() => {
    if (messages.length > 0) {
      // Small delay so the FlatList has time to lay out the new item
      const timer = setTimeout(() => {
        flatListRef.current?.scrollToEnd({ animated: true });
      }, 100);
      return () => clearTimeout(timer);
    }
  }, [messages.length]);

  /** Send the current input as a message */
  const handleSend = useCallback(() => {
    if (!inputText.trim()) return;
    send(inputText);
    setInputText("");
  }, [inputText, send]);

  /** Render a single chat message */
  const renderMessage = useCallback(
    ({ item }: { item: ChatMessage }) => <ChatBubble message={item} />,
    []
  );

  /** Unique key for each message */
  const keyExtractor = useCallback(
    (_item: ChatMessage, index: number) => String(index),
    []
  );

  return (
    <ScreenBackground>
      <SafeAreaView style={styles.container} edges={["top"]}>
        <Header
          title="Chat"
          leftAction={{
            label: "\u2190 Back",
            onPress: () => router.back(),
          }}
          rightAction={
            messages.length > 0
              ? { label: "Clear", onPress: () => clearChat() }
              : undefined
          }
        />

      {/* Loading state — creating session */}
      {loading ? (
        <View style={styles.loadingContainer}>
          <RefreshSpinner />
          <Text style={styles.loadingText}>Starting chat session...</Text>
        </View>
      ) : null}

      {/* Error state */}
      {error ? (
        <View style={styles.errorContainer}>
          <Text style={styles.errorText}>{error}</Text>
        </View>
      ) : null}

      {/* Keyboard-avoiding wrapper for input */}
      <KeyboardAvoidingView
        style={styles.keyboardView}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        keyboardVerticalOffset={0}
      >
        {/* Message list */}
        <FlatList
          ref={flatListRef}
          data={messages}
          renderItem={renderMessage}
          keyExtractor={keyExtractor}
          contentContainerStyle={styles.messageList}
          showsVerticalScrollIndicator={false}
          // Welcome message when empty
          ListHeaderComponent={
            messages.length === 0 && !loading ? (
              <View style={styles.welcomeContainer}>
                <Text style={styles.welcomeEmoji}>{"\u2728"}</Text>
                <Text style={styles.welcomeTitle}>
                  Chat with GlowFeed AI
                </Text>
                <Text style={styles.welcomeSubtitle}>
                  Ask me anything about today's positive news!
                </Text>
              </View>
            ) : null
          }
          // Typing indicator when assistant is responding
          ListFooterComponent={
            sending ? <TypingIndicator /> : null
          }
        />

        {/* Disclaimer */}
        <Text style={styles.disclaimer}>
          AI-generated responses. May not always be accurate.
        </Text>

        {/* Input bar */}
        <View style={styles.inputBar}>
          <TextInput
            style={styles.textInput}
            placeholder="Ask about good news..."
            placeholderTextColor={COLORS.textSecondary}
            value={inputText}
            onChangeText={setInputText}
            onSubmitEditing={handleSend}
            returnKeyType="send"
            multiline
            maxLength={200}
            editable={!sending && !loading}
          />
          <Pressable
            style={[
              styles.sendButton,
              (!inputText.trim() || sending) && styles.sendButtonDisabled,
            ]}
            onPress={handleSend}
            disabled={!inputText.trim() || sending}
          >
            <Text style={styles.sendButtonText}>Send</Text>
          </Pressable>
        </View>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </ScreenBackground>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "transparent",
  },
  loadingContainer: {
    padding: SPACING.lg,
    alignItems: "center",
  },
  loadingText: {
    color: COLORS.textSecondary,
    fontSize: 14,
    marginTop: SPACING.sm,
  },
  errorContainer: {
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.sm,
  },
  errorText: {
    color: COLORS.error,
    fontSize: 13,
    textAlign: "center",
  },
  keyboardView: {
    flex: 1,
  },
  messageList: {
    paddingVertical: SPACING.md,
    flexGrow: 1,
  },
  welcomeContainer: {
    alignItems: "center",
    paddingVertical: SPACING.xl * 2,
    paddingHorizontal: SPACING.xl,
  },
  welcomeEmoji: {
    fontSize: 48,
    marginBottom: SPACING.md,
  },
  welcomeTitle: {
    color: COLORS.textPrimary,
    fontSize: 20,
    fontWeight: "700",
    marginBottom: SPACING.sm,
  },
  welcomeSubtitle: {
    color: COLORS.textSecondary,
    fontSize: 14,
    textAlign: "center",
    lineHeight: 20,
  },
  disclaimer: {
    color: COLORS.textSecondary,
    fontSize: 11,
    textAlign: "center",
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.xs,
  },
  inputBar: {
    flexDirection: "row",
    alignItems: "flex-end",
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    borderTopWidth: 1,
    borderTopColor: COLORS.cardBorder,
  },
  textInput: {
    flex: 1,
    backgroundColor: COLORS.cardBg,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    borderRadius: 20,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm + 2,
    color: COLORS.textPrimary,
    fontSize: 15,
    maxHeight: 100,
    marginRight: SPACING.sm,
  },
  sendButton: {
    backgroundColor: COLORS.accent,
    borderRadius: 20,
    paddingHorizontal: SPACING.md + 2,
    paddingVertical: SPACING.sm + 2,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 2,
  },
  sendButtonDisabled: {
    opacity: 0.4,
  },
  sendButtonText: {
    color: COLORS.textPrimary,
    fontSize: 14,
    fontWeight: "700",
  },
  guestGate: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: SPACING.xl,
  },
  guestGateTitle: {
    color: COLORS.textPrimary,
    fontSize: 20,
    fontWeight: "700",
    marginBottom: SPACING.sm,
  },
  guestGateDescription: {
    color: COLORS.textSecondary,
    fontSize: 14,
    textAlign: "center",
    lineHeight: 20,
    marginBottom: SPACING.xl,
  },
  googleButton: {
    backgroundColor: "#FFFFFF",
    borderRadius: 14,
    paddingVertical: 16,
    paddingHorizontal: SPACING.xl,
    alignItems: "center",
    width: "100%",
  },
  googleButtonDisabled: {
    opacity: 0.5,
  },
  googleButtonText: {
    color: "#1A1A1A",
    fontSize: 16,
    fontWeight: "600",
  },
});
