/**
 * Search Screen
 *
 * Allows users to search through news stories by keyword.
 * Provides a text input and shows matching results from the feed.
 */
import React, { useState, useCallback } from "react";
import {
  View,
  Text,
  TextInput,
  FlatList,
  StyleSheet,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { COLORS, FONTS, SPACING } from "../lib/constants";
import { useFeed } from "../hooks/useFeed";
import Header from "../components/Header";
import StoryCard from "../components/StoryCard";
import ScreenBackground from "../components/ScreenBackground";
import RefreshSpinner from "../components/RefreshSpinner";
import type { Story } from "../types";

export default function SearchScreen() {
  const router = useRouter();
  const [query, setQuery] = useState("");

  const { stories, loading } = useFeed([]);

  // Filter stories by search query (case-insensitive title match)
  const filteredStories = stories.filter((story) => {
    if (!query.trim()) return false;
    const q = query.toLowerCase();
    return (
      story.title.toLowerCase().includes(q) ||
      (story.summary_plain && story.summary_plain.toLowerCase().includes(q)) ||
      (story.source && story.source.toLowerCase().includes(q))
    );
  });

  /** Navigate to a story's detail screen */
  const openStory = useCallback(
    (storyId: string) => {
      router.push(`/story/${storyId}`);
    },
    [router]
  );

  /** Render a single story card */
  const renderStoryCard = useCallback(
    ({ item }: { item: Story }) => (
      <StoryCard story={item} onPress={() => openStory(item.id)} />
    ),
    [openStory]
  );

  /** Unique key for each story */
  const keyExtractor = useCallback((item: Story) => item.id, []);

  return (
    <ScreenBackground>
      <SafeAreaView style={styles.container} edges={["top"]}>
        <Header
          title="Search"
          leftAction={{
            label: "\u2190 Back",
            onPress: () => router.back(),
          }}
        />

        {/* Search input */}
        <View style={styles.searchBar}>
          <TextInput
            style={styles.searchInput}
            placeholder="Search stories..."
            placeholderTextColor={COLORS.textSecondary}
            value={query}
            onChangeText={setQuery}
            autoCapitalize="none"
            autoCorrect={false}
            returnKeyType="search"
          />
        </View>

        {/* Loading state */}
        {loading ? (
          <RefreshSpinner />
        ) : !query.trim() ? (
          /* Empty state — no query yet */
          <View style={styles.emptyContainer}>
            <Text style={styles.emptyTitle}>Find stories</Text>
            <Text style={styles.emptySubtitle}>
              Search by headline, source, or keyword.
            </Text>
          </View>
        ) : filteredStories.length === 0 ? (
          /* No results */
          <View style={styles.emptyContainer}>
            <Text style={styles.emptyTitle}>No results</Text>
            <Text style={styles.emptySubtitle}>
              Try a different search term.
            </Text>
          </View>
        ) : (
          <FlatList
            data={filteredStories}
            renderItem={renderStoryCard}
            keyExtractor={keyExtractor}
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
  searchBar: {
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
  },
  searchInput: {
    backgroundColor: COLORS.cardBg,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    borderRadius: 12,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm + 4,
    color: COLORS.textPrimary,
    fontSize: 16,
    fontFamily: FONTS.regular,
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
  emptyTitle: {
    color: COLORS.textPrimary,
    fontSize: 18,
    fontWeight: "700",
    fontFamily: FONTS.semiBold,
    marginBottom: SPACING.sm,
  },
  emptySubtitle: {
    color: COLORS.textSecondary,
    fontSize: 14,
    fontFamily: FONTS.regular,
    textAlign: "center",
    lineHeight: 20,
  },
});
