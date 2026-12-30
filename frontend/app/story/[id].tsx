/**
 * Story Detail Screen — Source-first, AI invisible.
 *
 * Layout (top to bottom):
 *   1. Source (clickable, opens original URL) + published date
 *   2. Large bold title
 *   3. Hero image (full-width, edge-to-edge)
 *   4. Category chip
 *   5. Full article body (content_extracted) in reader typography
 *   6. "Read Original Article" link
 *   7. Summary (collapsed by default, expandable)
 *   8. "Ask AI about this story" contextual chat button
 *   9. Emoji reaction bar + picker
 */
import React, { useState, useEffect, useCallback } from "react";
import {
  View,
  Text,
  ScrollView,
  Image,
  Pressable,
  Linking,
  StyleSheet,
  ActivityIndicator,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useLocalSearchParams, useRouter } from "expo-router";
import { COLORS, FONTS, SPACING } from "../../lib/constants";
import { getStory, getEmojiCounts, postEmoji } from "../../lib/api";
import Header from "../../components/Header";
import EmojiPicker from "../../components/EmojiPicker";
import RefreshSpinner from "../../components/RefreshSpinner";
import ScreenBackground from "../../components/ScreenBackground";
import type { StoryDetail } from "../../types";

/** Which summary style to display */
type SummaryMode = "plain" | "funny";

export default function StoryDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();

  // Story data
  const [story, setStory] = useState<StoryDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // On-demand summary generation state
  const [summaryGenerating, setSummaryGenerating] = useState(false);

  // Summary collapsed by default — AI is invisible until user asks
  const [summaryExpanded, setSummaryExpanded] = useState(false);

  // Summary mode toggle (only visible when expanded)
  const [summaryMode, setSummaryMode] = useState<SummaryMode>("plain");

  // Emoji state
  const [emojiCounts, setEmojiCounts] = useState<Record<string, number>>({});
  const [pickerVisible, setPickerVisible] = useState(false);

  // Fetch story details and emoji counts on mount
  useEffect(() => {
    if (!id) return;

    async function fetchData() {
      try {
        setLoading(true);
        setSummaryGenerating(false);
        setError(null);

        const [storyData, emojis] = await Promise.all([
          getStory(id!),
          getEmojiCounts(id!),
        ]);

        setStory(storyData);
        setEmojiCounts(emojis);

        // If the story has passing scores but no summary, the backend
        // tried to generate one on-demand. If it still came back null
        // (e.g. OpenAI timeout), show a generating state and retry once.
        if (
          !storyData.summary_plain &&
          storyData.positivity_score >= 0.7 &&
          storyData.politics_intensity <= 0.2
        ) {
          setSummaryGenerating(true);
          setTimeout(async () => {
            try {
              const retryData = await getStory(id!);
              if (retryData.summary_plain) {
                setStory(retryData);
              }
            } catch {
              // Silently fail — user still has the article content
            } finally {
              setSummaryGenerating(false);
            }
          }, 3000);
        }
      } catch (err) {
        const message = err instanceof Error ? err.message : "Failed to load story";
        setError(message);
      } finally {
        setLoading(false);
      }
    }

    fetchData();
  }, [id]);

  /**
   * Handle emoji selection from the picker.
   * Posts the emoji to the backend and updates the local count.
   */
  const handleEmojiSelect = useCallback(
    async (emoji: string) => {
      if (!id) return;

      setPickerVisible(false);

      try {
        await postEmoji(id, emoji);

        // Optimistically update the local count
        setEmojiCounts((prev) => ({
          ...prev,
          [emoji]: (prev[emoji] ?? 0) + 1,
        }));
      } catch {
        // Silently fail — not critical
      }
    },
    [id]
  );

  /** Open the original article URL in the device browser */
  const openOriginal = useCallback(() => {
    if (story?.url) {
      Linking.openURL(story.url);
    }
  }, [story?.url]);

  // Get the currently displayed summary text
  const summaryText =
    summaryMode === "funny"
      ? story?.summary_funny ?? story?.summary_plain ?? ""
      : story?.summary_plain ?? "";

  // Build a sorted list of top emoji reactions for the reaction bar
  const topEmojis = Object.entries(emojiCounts)
    .sort(([, a], [, b]) => b - a)
    .slice(0, 6);

  // Split extracted content into paragraphs for clean rendering.
  const paragraphs =
    story?.content_extracted
      ?.split(/\n+/)
      .map((p) => p.trim())
      .filter(Boolean) ?? [];

  return (
    <ScreenBackground>
      <SafeAreaView style={styles.container} edges={["top"]}>
        <Header
          title="Story"
          leftAction={{
            label: "\u2190 Back",
            onPress: () => router.back(),
          }}
        />

      {/* Loading state */}
      {loading ? <RefreshSpinner /> : null}

      {/* Error state */}
      {error ? (
        <View style={styles.errorContainer}>
          <Text style={styles.errorText}>{error}</Text>
        </View>
      ) : null}

      {/* Story content — source-first layout */}
      {story && !loading ? (
        <ScrollView
          style={styles.scrollView}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.body}>
            {/* 1. Source (clickable) + date — shown first */}
            <View style={styles.metaRow}>
              {story.source ? (
                <Pressable onPress={openOriginal}>
                  <Text style={styles.source}>{story.source}</Text>
                </Pressable>
              ) : null}
              {story.published_at ? (
                <Text style={styles.date}>
                  {formatPublishDate(story.published_at)}
                </Text>
              ) : null}
            </View>

            {/* 2. Large bold title */}
            <Text style={styles.title}>{story.title}</Text>
          </View>

          {/* 3. Hero image (full-width, edge-to-edge) */}
          {story.image_url ? (
            <Image
              source={{ uri: story.image_url }}
              style={styles.heroImage}
              resizeMode="cover"
            />
          ) : null}

          <View style={styles.body}>
            {/* 4. Category chip */}
            {story.category ? (
              <View style={styles.categoryChip}>
                <Text style={styles.categoryText}>
                  {story.category.replace(/_/g, " ")}
                </Text>
              </View>
            ) : null}

            {/* 5. Full article body — reader typography (shown first, before summary) */}
            {paragraphs.length > 0 ? (
              <View style={styles.articleSection}>
                <View style={styles.articleDivider} />
                {paragraphs.map((paragraph, index) => (
                  <Text key={index} style={styles.articleParagraph}>
                    {paragraph}
                  </Text>
                ))}
              </View>
            ) : null}

            {/* 6. Read Original Article link */}
            {story.url ? (
              <Pressable style={styles.linkButton} onPress={openOriginal}>
                <Text style={styles.linkText}>Read Original Article</Text>
              </Pressable>
            ) : null}

            {/* 7. Summary — collapsed by default, expandable on tap */}
            {story.summary_plain ? (
              <View style={styles.summarySection}>
                <Pressable
                  style={styles.summaryToggleBar}
                  onPress={() => setSummaryExpanded((prev) => !prev)}
                >
                  <Text style={styles.summaryToggleLabel}>Summary</Text>
                  <Text style={styles.summaryToggleArrow}>
                    {summaryExpanded ? "\u25B2" : "\u25BC"}
                  </Text>
                </Pressable>

                {summaryExpanded ? (
                  <View style={styles.summaryContent}>
                    {/* Mode toggle (plain / fun) */}
                    {story.summary_funny ? (
                      <View style={styles.summaryModeToggle}>
                        <Pressable
                          style={[
                            styles.modeButton,
                            summaryMode === "plain" && styles.modeButtonActive,
                          ]}
                          onPress={() => setSummaryMode("plain")}
                        >
                          <Text
                            style={[
                              styles.modeText,
                              summaryMode === "plain" && styles.modeTextActive,
                            ]}
                          >
                            Summary
                          </Text>
                        </Pressable>
                        <Pressable
                          style={[
                            styles.modeButton,
                            summaryMode === "funny" && styles.modeButtonActive,
                          ]}
                          onPress={() => setSummaryMode("funny")}
                        >
                          <Text
                            style={[
                              styles.modeText,
                              summaryMode === "funny" && styles.modeTextActive,
                            ]}
                          >
                            Fun Version
                          </Text>
                        </Pressable>
                      </View>
                    ) : null}

                    <Text style={styles.summaryText}>{summaryText}</Text>
                  </View>
                ) : null}
              </View>
            ) : summaryGenerating ? (
              <View style={styles.summarySection}>
                <View style={styles.generatingRow}>
                  <ActivityIndicator size="small" color={COLORS.accent} />
                  <Text style={styles.generatingText}>
                    Generating summary...
                  </Text>
                </View>
              </View>
            ) : null}

            {/* 8. Ask AI about this story — contextual chat */}
            <Pressable
              style={styles.askAiButton}
              onPress={() => router.push("/chat")}
            >
              <Text style={styles.askAiText}>Ask AI about this story</Text>
            </Pressable>

            {/* 9. Emoji reaction bar */}
            <View style={styles.emojiSection}>
              <Text style={styles.emojiLabel}>Reactions</Text>

              <View style={styles.emojiBar}>
                {topEmojis.map(([emoji, count]) => (
                  <View key={emoji} style={styles.emojiItem}>
                    <Text style={styles.emojiChar}>{emoji}</Text>
                    <Text style={styles.emojiCount}>{count}</Text>
                  </View>
                ))}

                {/* Add reaction button */}
                <Pressable
                  style={styles.addEmojiButton}
                  onPress={() => setPickerVisible(true)}
                >
                  <Text style={styles.addEmojiText}>+</Text>
                </Pressable>
              </View>
            </View>
          </View>
        </ScrollView>
      ) : null}

      {/* Emoji picker modal */}
        <EmojiPicker
          visible={pickerVisible}
          onSelect={handleEmojiSelect}
          onClose={() => setPickerVisible(false)}
          emojiCounts={emojiCounts}
        />
      </SafeAreaView>
    </ScreenBackground>
  );
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Format a publish date like "Feb 5, 2026 · 3:42 PM" */
function formatPublishDate(dateString: string): string {
  const date = new Date(dateString);
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }) + " \u00B7 " + date.toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
  });
}

// ---------------------------------------------------------------------------
// Styles — Source-first, AI invisible
// ---------------------------------------------------------------------------

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "transparent",
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: SPACING.xl * 2,
  },
  errorContainer: {
    padding: SPACING.xl,
    alignItems: "center",
  },
  errorText: {
    color: COLORS.error,
    fontSize: 14,
    textAlign: "center",
  },

  // Body padding (used for text sections, not for the hero image)
  body: {
    paddingHorizontal: SPACING.lg,
  },

  // 1. Source + date row
  metaRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: SPACING.md,
    marginBottom: SPACING.sm,
  },
  source: {
    color: COLORS.accent,
    fontSize: 13,
    fontWeight: "700",
    fontFamily: FONTS.semiBold,
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  date: {
    color: COLORS.textSecondary,
    fontSize: 13,
    fontFamily: FONTS.regular,
  },

  // 2. Title
  title: {
    color: COLORS.textPrimary,
    fontSize: 26,
    fontWeight: "800",
    fontFamily: FONTS.semiBold,
    lineHeight: 34,
    marginBottom: SPACING.md,
  },

  // 3. Hero image (edge-to-edge)
  heroImage: {
    width: "100%",
    height: 240,
    marginBottom: SPACING.md,
  },

  // 4. Category chip
  categoryChip: {
    alignSelf: "flex-start",
    backgroundColor: COLORS.accent + "20",
    paddingHorizontal: SPACING.sm + 2,
    paddingVertical: SPACING.xs,
    borderRadius: 8,
    marginBottom: SPACING.lg,
  },
  categoryText: {
    color: COLORS.accent,
    fontSize: 12,
    fontWeight: "600",
    textTransform: "capitalize",
  },

  // 5. Full article body — reader typography
  articleSection: {
    marginBottom: SPACING.lg,
  },
  articleDivider: {
    height: 1,
    backgroundColor: COLORS.cardBorder,
    marginBottom: SPACING.lg,
  },
  articleParagraph: {
    color: COLORS.textPrimary,
    fontSize: 16,
    fontFamily: FONTS.regular,
    lineHeight: 28,
    marginBottom: SPACING.lg,
  },

  // 6. Link button
  linkButton: {
    backgroundColor: COLORS.cardBg,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    borderRadius: 12,
    paddingVertical: SPACING.md,
    alignItems: "center",
    marginBottom: SPACING.lg,
  },
  linkText: {
    color: COLORS.accent,
    fontSize: 14,
    fontWeight: "600",
    fontFamily: FONTS.semiBold,
  },

  // 7. Summary section (collapsed by default)
  summarySection: {
    backgroundColor: COLORS.cardBg,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    borderRadius: 14,
    marginBottom: SPACING.lg,
    overflow: "hidden",
  },
  summaryToggleBar: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    padding: SPACING.md,
  },
  summaryToggleLabel: {
    color: COLORS.textSecondary,
    fontSize: 14,
    fontWeight: "600",
    fontFamily: FONTS.semiBold,
  },
  summaryToggleArrow: {
    color: COLORS.textSecondary,
    fontSize: 12,
  },
  summaryContent: {
    paddingHorizontal: SPACING.md,
    paddingBottom: SPACING.md,
  },
  summaryModeToggle: {
    flexDirection: "row",
    backgroundColor: COLORS.background,
    borderRadius: 10,
    padding: 3,
    marginBottom: SPACING.md,
  },
  modeButton: {
    flex: 1,
    paddingVertical: SPACING.sm,
    borderRadius: 8,
    alignItems: "center",
  },
  modeButtonActive: {
    backgroundColor: COLORS.accent,
  },
  modeText: {
    color: COLORS.textSecondary,
    fontSize: 14,
    fontWeight: "600",
  },
  modeTextActive: {
    color: COLORS.textPrimary,
  },
  summaryText: {
    color: COLORS.textPrimary,
    fontSize: 15,
    fontFamily: FONTS.regular,
    lineHeight: 24,
  },
  generatingRow: {
    flexDirection: "row",
    alignItems: "center",
    padding: SPACING.md,
  },
  generatingText: {
    color: COLORS.textSecondary,
    fontSize: 14,
    fontFamily: FONTS.regular,
    marginLeft: SPACING.sm,
  },

  // 8. Ask AI button
  askAiButton: {
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    borderRadius: 12,
    paddingVertical: SPACING.sm + 4,
    alignItems: "center",
    marginBottom: SPACING.lg,
  },
  askAiText: {
    color: COLORS.textSecondary,
    fontSize: 14,
    fontFamily: FONTS.regular,
  },

  // 9. Emoji section
  emojiSection: {
    marginTop: SPACING.sm,
  },
  emojiLabel: {
    color: COLORS.textSecondary,
    fontSize: 13,
    fontWeight: "600",
    fontFamily: FONTS.semiBold,
    marginBottom: SPACING.sm,
  },
  emojiBar: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
  },
  emojiItem: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: COLORS.cardBg,
    borderRadius: 16,
    paddingHorizontal: SPACING.sm + 2,
    paddingVertical: SPACING.xs + 2,
    marginRight: SPACING.sm,
    marginBottom: SPACING.sm,
  },
  emojiChar: {
    fontSize: 18,
    marginRight: SPACING.xs,
  },
  emojiCount: {
    color: COLORS.textSecondary,
    fontSize: 13,
    fontWeight: "500",
  },
  addEmojiButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: COLORS.cardBg,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: SPACING.sm,
  },
  addEmojiText: {
    color: COLORS.accent,
    fontSize: 20,
    fontWeight: "600",
  },
});
