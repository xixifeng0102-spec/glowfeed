/**
 * Profile Screen
 *
 * Combines account info with settings/preferences.
 * Replaces the old standalone Settings screen as a top-level destination.
 *
 * Features:
 * - Topic preferences (multi-select chips)
 * - Blocked keywords management
 * - "No politics" toggle (always on by default)
 * - Account section (Google sign-in for guests)
 * - Save & Sign Out actions
 */
import React, { useState, useEffect, useCallback } from "react";
import {
  View,
  Text,
  TextInput,
  ScrollView,
  Pressable,
  Alert,
  ActivityIndicator,
  StyleSheet,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { COLORS, FONTS, SPACING, TOPICS } from "../lib/constants";
import { getMe, updatePreferences } from "../lib/api";
import { useAuth } from "../hooks/useAuth";
import Header from "../components/Header";
import TopicChip from "../components/TopicChip";
import RefreshSpinner from "../components/RefreshSpinner";
import ScreenBackground from "../components/ScreenBackground";

export default function ProfileScreen() {
  const router = useRouter();
  const { isGuest, signInWithGoogle, signOut } = useAuth();
  const [googleLoading, setGoogleLoading] = useState(false);

  // Loading states
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // User preferences (local state for editing)
  const [selectedTopics, setSelectedTopics] = useState<string[]>([]);
  const [blockedKeywords, setBlockedKeywords] = useState<string[]>([]);
  const [newKeyword, setNewKeyword] = useState("");
  const [noPolitics, setNoPolitics] = useState(true);

  // Load current preferences on mount
  useEffect(() => {
    async function loadPreferences() {
      try {
        setLoading(true);
        const user = await getMe();
        const prefs = user.topic_preferences;
        if (prefs && typeof prefs === "object") {
          setSelectedTopics(Object.keys(prefs));
        }
        setBlockedKeywords(user.blocked_keywords ?? []);
        const userSettings = user.settings as Record<string, unknown> | null;
        setNoPolitics(userSettings?.no_politics !== false);
      } catch {
        // If we can't load preferences, start with defaults
      } finally {
        setLoading(false);
      }
    }

    loadPreferences();
  }, []);

  /** Toggle a topic in the selection */
  const toggleTopic = useCallback((topic: string) => {
    setSelectedTopics((prev) =>
      prev.includes(topic)
        ? prev.filter((t) => t !== topic)
        : [...prev, topic]
    );
  }, []);

  /** Add a new blocked keyword */
  const addKeyword = useCallback(() => {
    const keyword = newKeyword.trim().toLowerCase();
    if (!keyword) return;

    if (blockedKeywords.includes(keyword)) {
      Alert.alert("Duplicate", "This keyword is already blocked.");
      return;
    }

    setBlockedKeywords((prev) => [...prev, keyword]);
    setNewKeyword("");
  }, [newKeyword, blockedKeywords]);

  /** Remove a blocked keyword by index */
  const removeKeyword = useCallback((index: number) => {
    setBlockedKeywords((prev) => prev.filter((_, i) => i !== index));
  }, []);

  /** Save preferences to the backend */
  const savePreferences = useCallback(async () => {
    try {
      setSaving(true);

      const topicMap: Record<string, unknown> = {};
      for (const t of selectedTopics) {
        topicMap[t] = true;
      }

      await updatePreferences({
        topic_preferences: topicMap,
        blocked_keywords: blockedKeywords,
        settings: { no_politics: noPolitics },
      });

      Alert.alert("Saved", "Your preferences have been updated.");
      router.back();
    } catch (err) {
      const message = err instanceof Error ? err.message : "Failed to save";
      Alert.alert("Error", message);
    } finally {
      setSaving(false);
    }
  }, [selectedTopics, blockedKeywords, noPolitics, router]);

  if (loading) {
    return (
      <ScreenBackground>
        <SafeAreaView style={styles.container} edges={["top"]}>
          <Header
            title="Profile"
            leftAction={{ label: "\u2190 Back", onPress: () => router.back() }}
          />
          <RefreshSpinner />
        </SafeAreaView>
      </ScreenBackground>
    );
  }

  return (
    <ScreenBackground>
      <SafeAreaView style={styles.container} edges={["top"]}>
        <Header
          title="Profile"
          leftAction={{ label: "\u2190 Back", onPress: () => router.back() }}
        />

        <ScrollView
          style={styles.scrollView}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          {/* ---- Account ---- */}
          {isGuest ? (
            <>
              <Text style={styles.sectionTitle}>Account</Text>
              <Text style={styles.sectionHint}>
                Sign in to unlock AI recaps and chat.
              </Text>
              <Pressable
                style={[
                  styles.accountGoogleButton,
                  googleLoading && styles.accountGoogleButtonDisabled,
                ]}
                onPress={async () => {
                  setGoogleLoading(true);
                  try {
                    await signInWithGoogle();
                  } catch {} finally {
                    setGoogleLoading(false);
                  }
                }}
                disabled={googleLoading}
              >
                {googleLoading ? (
                  <ActivityIndicator size="small" color="#1A1A1A" />
                ) : (
                  <Text style={styles.accountGoogleButtonText}>
                    Sign in with Google
                  </Text>
                )}
              </Pressable>
            </>
          ) : null}

          {/* ---- Topic Preferences ---- */}
          <Text style={styles.sectionTitle}>Topic Preferences</Text>
          <Text style={styles.sectionHint}>
            Select the topics you want to see in your feed.
          </Text>
          <View style={styles.chipContainer}>
            {TOPICS.map((topic) => (
              <TopicChip
                key={topic}
                label={topic}
                selected={selectedTopics.includes(topic)}
                onPress={() => toggleTopic(topic)}
              />
            ))}
          </View>

          {/* ---- Blocked Keywords ---- */}
          <Text style={styles.sectionTitle}>Blocked Keywords</Text>
          <Text style={styles.sectionHint}>
            Stories containing these words will be hidden.
          </Text>

          {/* Add keyword input */}
          <View style={styles.inputRow}>
            <TextInput
              style={styles.textInput}
              placeholder="Add keyword..."
              placeholderTextColor={COLORS.textSecondary}
              value={newKeyword}
              onChangeText={setNewKeyword}
              onSubmitEditing={addKeyword}
              returnKeyType="done"
              autoCapitalize="none"
            />
            <Pressable style={styles.addButton} onPress={addKeyword}>
              <Text style={styles.addButtonText}>Add</Text>
            </Pressable>
          </View>

          {/* Keyword list */}
          {blockedKeywords.map((keyword, index) => (
            <View key={keyword + index} style={styles.keywordRow}>
              <Text style={styles.keywordText}>{keyword}</Text>
              <Pressable onPress={() => removeKeyword(index)}>
                <Text style={styles.removeText}>Remove</Text>
              </Pressable>
            </View>
          ))}

          {/* ---- No Politics Toggle ---- */}
          <Pressable
            style={styles.toggleRow}
            onPress={() => setNoPolitics((prev) => !prev)}
          >
            <View style={styles.toggleInfo}>
              <Text style={styles.toggleLabel}>No Politics Mode</Text>
              <Text style={styles.toggleHint}>
                {noPolitics
                  ? "Political content is filtered out."
                  : "Political content will appear in your feed."}
              </Text>
            </View>
            <View
              style={[
                styles.toggleBadge,
                !noPolitics && styles.toggleBadgeOff,
              ]}
            >
              <Text
                style={[
                  styles.toggleBadgeText,
                  !noPolitics && styles.toggleBadgeTextOff,
                ]}
              >
                {noPolitics ? "ON" : "OFF"}
              </Text>
            </View>
          </Pressable>

          {/* ---- Save Button ---- */}
          <Pressable
            style={[styles.saveButton, saving && styles.saveButtonDisabled]}
            onPress={savePreferences}
            disabled={saving}
          >
            <Text style={styles.saveButtonText}>
              {saving ? "Saving..." : "Save Preferences"}
            </Text>
          </Pressable>

          {/* ---- Sign Out ---- */}
          <Pressable
            style={styles.signOutButton}
            onPress={() => {
              Alert.alert("Sign Out", "Are you sure you want to sign out?", [
                { text: "Cancel", style: "cancel" },
                {
                  text: "Sign Out",
                  style: "destructive",
                  onPress: async () => {
                    await signOut();
                    router.replace("/welcome");
                  },
                },
              ]);
            }}
          >
            <Text style={styles.signOutButtonText}>Sign Out</Text>
          </Pressable>
        </ScrollView>
      </SafeAreaView>
    </ScreenBackground>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "transparent",
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: SPACING.lg,
    paddingBottom: SPACING.xl * 3,
  },
  sectionTitle: {
    color: COLORS.accent,
    fontSize: 13,
    fontWeight: "700",
    fontFamily: FONTS.semiBold,
    textTransform: "uppercase",
    letterSpacing: 1,
    marginBottom: SPACING.xs,
    marginTop: SPACING.lg,
  },
  sectionHint: {
    color: COLORS.textSecondary,
    fontSize: 13,
    fontFamily: FONTS.regular,
    marginBottom: SPACING.md,
  },
  chipContainer: {
    flexDirection: "row",
    flexWrap: "wrap",
  },
  inputRow: {
    flexDirection: "row",
    marginBottom: SPACING.md,
  },
  textInput: {
    flex: 1,
    backgroundColor: COLORS.cardBg,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    borderRadius: 12,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm + 2,
    color: COLORS.textPrimary,
    fontSize: 15,
    fontFamily: FONTS.regular,
    marginRight: SPACING.sm,
  },
  addButton: {
    backgroundColor: COLORS.accent,
    borderRadius: 12,
    paddingHorizontal: SPACING.lg,
    justifyContent: "center",
    alignItems: "center",
  },
  addButtonText: {
    color: COLORS.textPrimary,
    fontSize: 14,
    fontWeight: "600",
    fontFamily: FONTS.semiBold,
  },
  keywordRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    backgroundColor: COLORS.cardBg,
    borderRadius: 10,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm + 2,
    marginBottom: SPACING.sm,
  },
  keywordText: {
    color: COLORS.textPrimary,
    fontSize: 15,
    fontFamily: FONTS.regular,
  },
  removeText: {
    color: COLORS.error,
    fontSize: 13,
    fontWeight: "500",
  },
  toggleRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    backgroundColor: COLORS.cardBg,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    borderRadius: 12,
    padding: SPACING.md,
    marginTop: SPACING.lg,
  },
  toggleInfo: {
    flex: 1,
    marginRight: SPACING.md,
  },
  toggleLabel: {
    color: COLORS.textPrimary,
    fontSize: 15,
    fontWeight: "600",
    fontFamily: FONTS.semiBold,
    marginBottom: SPACING.xs,
  },
  toggleHint: {
    color: COLORS.textSecondary,
    fontSize: 12,
    fontFamily: FONTS.regular,
  },
  toggleBadge: {
    backgroundColor: COLORS.success + "30",
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.xs + 2,
    borderRadius: 8,
  },
  toggleBadgeText: {
    color: COLORS.success,
    fontSize: 13,
    fontWeight: "700",
  },
  toggleBadgeOff: {
    backgroundColor: COLORS.textSecondary + "30",
  },
  toggleBadgeTextOff: {
    color: COLORS.textSecondary,
  },
  saveButton: {
    backgroundColor: COLORS.accent,
    borderRadius: 14,
    paddingVertical: SPACING.md,
    alignItems: "center",
    marginTop: SPACING.xl,
  },
  saveButtonDisabled: {
    opacity: 0.6,
  },
  saveButtonText: {
    color: COLORS.textPrimary,
    fontSize: 16,
    fontWeight: "700",
    fontFamily: FONTS.semiBold,
  },
  accountGoogleButton: {
    backgroundColor: "#FFFFFF",
    borderRadius: 14,
    paddingVertical: 16,
    alignItems: "center",
  },
  accountGoogleButtonDisabled: {
    opacity: 0.5,
  },
  accountGoogleButtonText: {
    color: "#1A1A1A",
    fontSize: 16,
    fontWeight: "600",
  },
  signOutButton: {
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.error,
    paddingVertical: SPACING.md,
    alignItems: "center",
    marginTop: SPACING.lg,
  },
  signOutButtonText: {
    color: COLORS.error,
    fontSize: 16,
    fontWeight: "600",
  },
});
