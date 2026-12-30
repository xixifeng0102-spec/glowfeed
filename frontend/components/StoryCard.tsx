/**
 * StoryCard Component
 *
 * Displays a single story in the feed as a pressable card.
 * Shows the image, title, source, category, summary preview,
 * time-ago label, and emoji reaction preview.
 *
 * The Motion Engineer will add scale/opacity animations via
 * onPressIn / onPressOut — those props are passed through.
 */
import React, { useMemo } from "react";
import { View, Text, Image, Pressable, StyleSheet } from "react-native";
import { COLORS, SPACING, FONTS } from "../lib/constants";
import type { Story } from "../types";

interface StoryCardProps {
  /** The story data to render */
  story: Story;
  /** Navigate to the story detail screen */
  onPress: () => void;
  /** Called when the user begins pressing (for animations) */
  onPressIn?: () => void;
  /** Called when the user releases (for animations) */
  onPressOut?: () => void;
}

export default function StoryCard({
  story,
  onPress,
  onPressIn,
  onPressOut,
}: StoryCardProps) {
  // Compute "time ago" label from the published date
  const timeAgo = useMemo(
    () => (story.published_at ? formatTimeAgo(story.published_at) : ""),
    [story.published_at],
  );

  // Use the plain summary as a preview, truncated to ~100 chars
  const summaryPreview = story.summary_plain
    ? story.summary_plain.length > 100
      ? story.summary_plain.slice(0, 100) + "..."
      : story.summary_plain
    : null;

  return (
    <Pressable
      onPress={onPress}
      onPressIn={onPressIn}
      onPressOut={onPressOut}
      style={styles.card}
      testID={`story-card-${story.id}`}
    >
      {/* Story image (if available) */}
      {story.image_url ? (
        <Image
          source={{ uri: story.image_url }}
          style={styles.image}
          resizeMode="cover"
        />
      ) : null}

      <View style={styles.content}>
        {/* Source and time row */}
        <View style={styles.metaRow}>
          {story.source ? (
            <Text style={styles.source}>{story.source}</Text>
          ) : null}
          {timeAgo ? <Text style={styles.time}>{timeAgo}</Text> : null}
        </View>

        {/* Title */}
        <Text
          style={styles.title}
          numberOfLines={2}
          accessible={true}
          accessibilityLabel={story.title}
          testID={`story-title-${story.id}`}
        >
          {story.title}
        </Text>

        {/* Category chip */}
        {story.category ? (
          <View style={styles.categoryChip}>
            <Text style={styles.categoryText}>
              {formatCategory(story.category)}
            </Text>
          </View>
        ) : null}

        {/* Summary preview */}
        {summaryPreview ? (
          <Text style={styles.summary} numberOfLines={2}>
            {summaryPreview}
          </Text>
        ) : null}
      </View>
    </Pressable>
  );
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Format a category slug into a readable label. */
function formatCategory(slug: string): string {
  return slug
    .split("_")
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
}

/** Format an ISO date string into a human-readable "time ago" label. */
function formatTimeAgo(dateString: string): string {
  const now = Date.now();
  const date = new Date(dateString).getTime();
  const diffMs = now - date;
  const diffMin = Math.floor(diffMs / 60_000);
  const diffHr = Math.floor(diffMs / 3_600_000);
  const diffDay = Math.floor(diffMs / 86_400_000);

  if (diffMin < 1) return "Just now";
  if (diffMin < 60) return `${diffMin}m ago`;
  if (diffHr < 24) return `${diffHr}h ago`;
  if (diffDay < 7) return `${diffDay}d ago`;
  return new Date(dateString).toLocaleDateString();
}

// ---------------------------------------------------------------------------
// Styles
// ---------------------------------------------------------------------------

const styles = StyleSheet.create({
  card: {
    // Flat, minimal — no shadows, no border, no elevation
    backgroundColor: COLORS.cardBg,
    borderRadius: 12,
    marginHorizontal: SPACING.md,
    marginBottom: SPACING.md,
    overflow: "hidden",
  },
  image: {
    width: "100%",
    height: 180,
  },
  content: {
    padding: SPACING.md,
  },
  metaRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: SPACING.xs,
  },
  source: {
    color: COLORS.textSecondary,
    fontSize: 12,
    fontFamily: FONTS.regular,
    opacity: 0.6,
  },
  time: {
    color: COLORS.textSecondary,
    fontSize: 12,
    fontFamily: FONTS.regular,
    opacity: 0.6,
  },
  title: {
    // Headline-first: high weight, primary visual element
    color: COLORS.textPrimary,
    fontSize: 18,
    fontFamily: FONTS.semiBold,
    fontWeight: "700",
    lineHeight: 24,
    marginBottom: SPACING.sm,
  },
  categoryChip: {
    // Subdued: reduced visual weight
    alignSelf: "flex-start",
    paddingHorizontal: SPACING.sm,
    paddingVertical: 2,
    borderRadius: 6,
    marginBottom: SPACING.sm,
  },
  categoryText: {
    color: COLORS.textSecondary,
    fontSize: 11,
    fontFamily: FONTS.regular,
    opacity: 0.5,
  },
  summary: {
    color: COLORS.textSecondary,
    fontSize: 14,
    fontFamily: FONTS.regular,
    lineHeight: 20,
  },
});
