/**
 * Feed Screen
 *
 * The main feed of positive news stories.
 * Features:
 * - Horizontal scrolling topic filter chips
 * - FlatList with StoryCards and cursor-based pagination
 * - Pull-to-refresh
 * - Empty state when no stories match filters
 * - Navigation to story detail, search, and profile
 *
 * FlatList is optimized with windowSize, removeClippedSubviews,
 * and maxToRenderPerBatch for smooth scrolling performance.
 */
import React, { useCallback, useRef, useState } from "react";
import {
  View,
  Text,
  FlatList,
  ScrollView,
  RefreshControl,
  StyleSheet,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter, useFocusEffect } from "expo-router";
import { COLORS, SPACING, TOPICS } from "../lib/constants";
import { useFeed } from "../hooks/useFeed";
import { getMe } from "../lib/api";
import Header from "../components/Header";
import StoryCard from "../components/StoryCard";
import TopicChip from "../components/TopicChip";
import RefreshSpinner from "../components/RefreshSpinner";
import ScreenBackground from "../components/ScreenBackground";
import type { Story } from "../types";

export default function FeedScreen() {
  const router = useRouter();

  // Blocked keywords loaded from user preferences — used for local filtering.
  const [blockedKeywords, setBlockedKeywords] = useState<string[]>([]);

  const {
    stories,
    loading,
    loadingMore,
    refreshing,
    error,
    hasMore,
    selectedTopics,
    loadMore,
    refresh,
    setTopics,
  } = useFeed(blockedKeywords);

  // Reload blocked keywords (and stories) every time this screen gains focus.
  // This ensures changes made in Settings are reflected instantly.
  const isFirstFocus = useRef(true);
  useFocusEffect(
    useCallback(() => {
      // Load user's blocked keywords
      getMe()
        .then((user) => setBlockedKeywords(user.blocked_keywords ?? []))
        .catch(() => {});

      if (isFirstFocus.current) {
        isFirstFocus.current = false;
        return;
      }
      refresh();
    }, [refresh]),
  );

  /**
   * Toggle a topic in the filter.
   * If already selected, remove it; otherwise add it.
   */
  const toggleTopic = useCallback(
    (topic: string) => {
      if (selectedTopics.includes(topic)) {
        setTopics(selectedTopics.filter((t) => t !== topic));
      } else {
        setTopics([...selectedTopics, topic]);
      }
    },
    [selectedTopics, setTopics],
  );

  /** Navigate to a story's detail screen */
  const openStory = useCallback(
    (storyId: string) => {
      router.push(`/story/${storyId}`);
    },
    [router],
  );

  /** Render a single story card */
  const renderStoryCard = useCallback(
    ({ item }: { item: Story }) => (
      <StoryCard
        story={item}
        onPress={() => openStory(item.id)}
        // onPressIn / onPressOut left for Motion Engineer to hook up animations
      />
    ),
    [openStory],
  );

  /** Unique key for each story */
  const keyExtractor = useCallback((item: Story) => item.id, []);

  /** Footer component — shows spinner while loading more pages */
  const renderFooter = useCallback(() => {
    if (loadingMore) {
      return <RefreshSpinner size="small" />;
    }
    return null;
  }, [loadingMore]);

  /** Empty state shown when no stories are available */
  const renderEmpty = useCallback(() => {
    if (loading) return null;

    return (
      <View style={styles.emptyContainer}>
        <Text style={styles.emptyEmoji}>{"\uD83C\uDF1F"}</Text>
        <Text style={styles.emptyTitle}>No stories yet</Text>
        <Text style={styles.emptySubtitle}>
          {selectedTopics.length > 0
            ? "Try removing some filters to see more stories."
            : "Pull down to refresh and check for new stories."}
        </Text>
      </View>
    );
  }, [loading, selectedTopics.length]);

  return (
    <ScreenBackground>
      <SafeAreaView style={styles.container} edges={["top"]}>
        <Header
          title="Feed"
          leftAction={{
            label: "Search",
            onPress: () => router.push("/search"),
          }}
          rightAction={{
            label: "Profile",
            onPress: () => router.push("/profile"),
          }}
        />

        {/* Topic filter chips — horizontal scroll */}
        <View style={styles.filterContainer}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.filterScroll}
          >
            {TOPICS.map((topic) => (
              <TopicChip
                key={topic}
                label={topic}
                selected={selectedTopics.includes(topic)}
                onPress={() => toggleTopic(topic)}
              />
            ))}
          </ScrollView>
        </View>

        {/* Error banner */}
        {error ? (
          <View style={styles.errorBanner}>
            <Text style={styles.errorText}>{error}</Text>
          </View>
        ) : null}

        {/* Initial loading state */}
        {loading && stories.length === 0 ? (
          <RefreshSpinner />
        ) : (
          <FlatList
            data={stories}
            renderItem={renderStoryCard}
            keyExtractor={keyExtractor}
            // Pull-to-refresh
            refreshControl={
              <RefreshControl
                refreshing={refreshing}
                onRefresh={refresh}
                tintColor={COLORS.accent}
              />
            }
            // Infinite scroll — load more when near the end
            onEndReached={hasMore ? loadMore : undefined}
            onEndReachedThreshold={0.5}
            // Footer shows loading spinner during pagination
            ListFooterComponent={renderFooter}
            // Empty state
            ListEmptyComponent={renderEmpty}
            // Performance optimizations
            windowSize={7}
            maxToRenderPerBatch={5}
            removeClippedSubviews={true}
            initialNumToRender={5}
            // Spacing
            contentContainerStyle={styles.listContent}
            showsVerticalScrollIndicator={false}
          />
        )}
      </SafeAreaView>
    </ScreenBackground>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "transparent",
  },
  filterContainer: {
    paddingVertical: SPACING.sm,
  },
  filterScroll: {
    paddingHorizontal: SPACING.md,
  },
  errorBanner: {
    backgroundColor: COLORS.error + "20",
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    marginHorizontal: SPACING.md,
    borderRadius: 8,
    marginBottom: SPACING.sm,
  },
  errorText: {
    color: COLORS.error,
    fontSize: 13,
    textAlign: "center",
  },
  listContent: {
    paddingTop: SPACING.sm,
    paddingBottom: SPACING.xl * 2,
  },
  emptyContainer: {
    alignItems: "center",
    paddingVertical: SPACING.xl * 3,
    paddingHorizontal: SPACING.xl,
  },
  emptyEmoji: {
    fontSize: 48,
    marginBottom: SPACING.md,
  },
  emptyTitle: {
    color: COLORS.textPrimary,
    fontSize: 18,
    fontWeight: "700",
    marginBottom: SPACING.sm,
  },
  emptySubtitle: {
    color: COLORS.textSecondary,
    fontSize: 14,
    textAlign: "center",
    lineHeight: 20,
  },
});
