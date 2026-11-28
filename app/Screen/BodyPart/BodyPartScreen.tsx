import React, { useState, useCallback, useMemo, useEffect } from "react";
import {
  FlatList,
  RefreshControl,
  StyleSheet,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { useLocalSearchParams, useRouter } from "expo-router";
import AsyncStorage from "@react-native-async-storage/async-storage";

import PremiumUnlockModal from "@/components/PremiumUnlockModal";
import SkeletonPulse from "@/components/SkeletonPulse";
import UnlockCountdown from "@/components/UnlockCountdown";
import { createThemedStyles } from "@/constants/responsive";
import { ExerciseType, useDataStore } from "@/store/dataStore";
import {
  Feather,
  FontAwesome5,
  Fontisto,
  MaterialCommunityIcons,
} from "@expo/vector-icons";
import { Image } from "expo-image";

// ====================== MAIN SCREEN ======================
const BodyPartScreen = () => {
  const [searchText, setSearchText] = useState("");
  const [refreshing, setRefreshing] = useState(false);
  const [unlockMap, setUnlockMap] = useState<Record<number, number>>({});
  const [modalVisible, setModalVisible] = useState(false);
  const [selectedPremium, setSelectedPremium] = useState<ExerciseType | null>(
    null,
  );

  const router = useRouter();
  const { name } = useLocalSearchParams();
  const { exercises, exercisesLoading, fetchExercises } = useDataStore();
  const styles = useStyles();

  // Load unlocks
  useEffect(() => {
    (async () => {
      try {
        const raw = await AsyncStorage.getItem("premium_unlocks");
        if (raw) {
          const storedUnlocks = JSON.parse(raw) as Record<number, number>;
          const activeUnlocks = Object.fromEntries(
            Object.entries(storedUnlocks).filter(
              ([, expiry]) => typeof expiry === "number" && expiry > Date.now(),
            ),
          );
          setUnlockMap(activeUnlocks);
        }
      } catch (e) {
        console.error("Failed to load unlocks:", e);
      }
    })();
  }, []);

  const handleUnlockExpired = useCallback((id: number, expiry: number) => {
    setUnlockMap((current) => {
      if (current[id] !== expiry) return current;

      const next = { ...current };
      delete next[id];
      AsyncStorage.setItem("premium_unlocks", JSON.stringify(next)).catch(
        (error) => console.error("Failed to persist expired unlock:", error),
      );
      return next;
    });
  }, []);

  // Fetch data
  useEffect(() => {
    if (name) fetchExercises(name as string);
  }, [name, fetchExercises]);

  const filteredParts = useMemo(() => {
    let sorted = [...exercises].sort(
      (a, b) =>
        getDifficultyOrder(a.difficulty) - getDifficultyOrder(b.difficulty),
    );

    if (!searchText.trim()) return sorted;

    const search = searchText.toLowerCase();
    return sorted.filter((item) =>
      [item.name, item.body_part, item.target].some((field) =>
        field?.toLowerCase().includes(search),
      ),
    );
  }, [searchText, exercises]);

  const handleDetails = useCallback(
    (item: ExerciseType) => {
      const expiry = unlockMap[item.id];
      const now = Date.now();

      if (isPremiumDifficulty(item.difficulty) && (!expiry || expiry <= now)) {
        if (expiry) {
          handleUnlockExpired(item.id, expiry);
        }
        setSelectedPremium(item);
        setModalVisible(true);
        return;
      }

      router.push({
        pathname: "/Screen/ExerciseDetails/ExerciseDetailsScreen",
        params: { exercisesDetails: item.id },
      });
    },
    [handleUnlockExpired, unlockMap, router],
  );

  const startUnlock = useCallback(
    async (item: ExerciseType) => {
      const expiry = Date.now() + 30 * 60 * 1000; //30 min acess
      const nextMap = { ...unlockMap, [item.id]: expiry };

      setUnlockMap(nextMap);
      await AsyncStorage.setItem("premium_unlocks", JSON.stringify(nextMap));
      setModalVisible(false);
    },
    [unlockMap],
  );

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    if (name) await fetchExercises(name as string, true);
    setRefreshing(false);
  }, [name, fetchExercises]);

  const renderItem = useCallback(
    ({ item }: { item: ExerciseType }) => {
      const premium = isPremiumDifficulty(item.difficulty);
      return premium ? (
        <PremiumCard
          item={item}
          onPress={handleDetails}
          unlockMap={unlockMap}
          onUnlockExpired={handleUnlockExpired}
          styles={styles}
        />
      ) : (
        <RegularCard item={item} onPress={handleDetails} styles={styles} />
      );
    },
    [handleDetails, handleUnlockExpired, unlockMap, styles],
  );

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.screen}>
        <View style={styles.headingContainerRow}>
          <Text style={styles.headingTextWithBack}>{name}</Text>
          <TouchableOpacity
            onPress={() => router.back()}
            style={styles.backBtn}
          >
            <Feather name="chevron-left" size={30} color="#32CD32" />
          </TouchableOpacity>
        </View>

        <View style={styles.searchBarContainer}>
          <View style={styles.searchBarInner}>
            <Feather
              name="search"
              size={22}
              color="#32CD32"
              style={{ marginRight: 8 }}
            />
            <TextInput
              placeholder="Search by name, body part, or target..."
              placeholderTextColor="#888"
              value={searchText}
              onChangeText={setSearchText}
              style={styles.searchInput}
            />
          </View>
        </View>

        {exercisesLoading ? (
          <ScrollView contentContainerStyle={styles.listContent}>
            <SkeletonPulse>
              {Array.from({ length: 5 }, (_, index) => (
                <View key={index} style={styles.skeletonCard}>
                  <View style={styles.skeletonImage} />
                  <View style={styles.cardInfo}>
                    <View style={styles.skeletonLine} />
                    <View style={styles.skeletonLineShort} />
                    <View style={styles.skeletonLineTarget} />
                  </View>
                </View>
              ))}
            </SkeletonPulse>
          </ScrollView>
        ) : (
          <FlatList
            data={filteredParts}
            renderItem={renderItem}
            keyExtractor={(item) => item.id.toString()}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.listContent}
            refreshControl={
              <RefreshControl
                refreshing={refreshing}
                onRefresh={onRefresh}
                colors={["#32CD32"]}
              />
            }
            removeClippedSubviews={true}
            initialNumToRender={6}
            windowSize={5}
            maxToRenderPerBatch={4}
            updateCellsBatchingPeriod={50}
            ListEmptyComponent={
              <View style={styles.emptyState}>
                <FontAwesome5 name="dumbbell" size={45} color="#32CD32" />
                <Text style={styles.emptyTitle}>No Data Found</Text>
                <Text style={styles.emptySubtitle}>
                  No exercises found. Try searching with a different keyword.
                </Text>
              </View>
            }
          />
        )}
      </View>

      <PremiumUnlockModal
        visible={modalVisible}
        onRequestClose={() => setModalVisible(false)}
        onWatch={() => selectedPremium && startUnlock(selectedPremium)}
      />
    </SafeAreaView>
  );
};

// ====================== MEMOIZED CARDS ======================
const PremiumCard = React.memo(
  ({
    item,
    onPress,
    unlockMap,
    onUnlockExpired,
    styles,
  }: {
    item: ExerciseType;
    onPress: (item: ExerciseType) => void;
    unlockMap: Record<number, number>;
    onUnlockExpired: (id: number, expiry: number) => void;
    styles: any;
  }) => {
    return (
      <TouchableOpacity
        activeOpacity={0.85}
        onPress={() => onPress(item)}
        style={styles.premiumCardWrap}
      >
        <LinearGradient
          colors={["#0a1f0a", "#173617", "#112b11"]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.premiumCard}
        >
          {renderImage(item, true, styles)}
          {renderCardInfo(item, true, styles, unlockMap, onUnlockExpired)}
        </LinearGradient>
      </TouchableOpacity>
    );
  },
);
PremiumCard.displayName = "PremiumCard";

const RegularCard = React.memo(
  ({
    item,
    onPress,
    styles,
  }: {
    item: ExerciseType;
    onPress: (item: ExerciseType) => void;
    styles: any;
  }) => (
    <TouchableOpacity
      style={styles.rowCard}
      onPress={() => onPress(item)}
      activeOpacity={0.9}
    >
      {renderImage(item, false, styles)}
      {renderCardInfo(item, false, styles)}
      <View style={styles.chevronWrap}>
        <Feather name="chevron-right" size={20} color="#666" />
      </View>
    </TouchableOpacity>
  ),
);
RegularCard.displayName = "RegularCard";

// ====================== IMAGE & INFO HELPERS ======================
const renderImage = (item: ExerciseType, premium: boolean, styles: any) => (
  <View style={premium ? styles.rowImageWrapPremium : styles.rowImageWrap}>
    <Image
      source={
        item.thumbnail_url || item.gif_url
          ? { uri: item.thumbnail_url || item.gif_url }
          : `https://placehold.co/70x70/32CD32/000?text=${encodeURIComponent(item.name)}`
      }
      style={premium ? styles.rowImagePremium : styles.rowImage}
      autoplay={false}
      contentFit="cover"
      allowDownscaling
      placeholder={{ blurhash: "L6PZfSi_.AyE_3t7t7R**0o#DgR4" }}
      transition={100}
      cachePolicy="disk"
      recyclingKey={String(item.id)}
    />
  </View>
);

const renderCardInfo = (
  item: ExerciseType,
  premium: boolean,
  styles: any,
  unlockMap?: Record<number, number>,
  onUnlockExpired?: (id: number, expiry: number) => void,
) => (
  <View style={styles.cardInfo}>
    <View style={styles.cardTopRow}>
      <Text style={styles.rowName} numberOfLines={2}>
        {item.name}
      </Text>
      {premium && (
        <View style={styles.premiumBadge}>
          <MaterialCommunityIcons name="crown" size={16} color="#32CD32" />
          <Text style={styles.premiumBadgeText}>PREMIUM</Text>
        </View>
      )}
    </View>

    <View style={styles.cardTopRow}>
      {!!item.difficulty && (
        <Text style={styles.rowBodyPart}>{item.difficulty}</Text>
      )}
      {premium &&
        (unlockMap?.[item.id] && unlockMap[item.id] > Date.now() ? (
          <View style={styles.chevronWrap}>
            <Feather name="clock" size={14} color="#32CD32" />
            <UnlockCountdown
              expiresAt={unlockMap[item.id]}
              onExpire={() => onUnlockExpired?.(item.id, unlockMap[item.id])}
              style={styles.unlockTimerText}
            />
          </View>
        ) : (
          <View style={styles.chevronWrap}>
            <Fontisto name="locked" size={18} color="#32CD32" />
          </View>
        ))}
    </View>

    {!!item.target && (
      <Text style={styles.rowTarget}>Target: {item.target}</Text>
    )}
  </View>
);

// ====================== STYLES ======================
const useStyles = createThemedStyles((_, responsive) => {
  const {
    spacing,
    radius,
    fontSizes,
    wp,
    ms,
    isSmallPhone,
    containerMaxWidth,
  } = responsive;

  // Reduced image size for smaller cards
  const imageSize = isSmallPhone ? wp(48) : wp(55);

  return StyleSheet.create({
    safeArea: { flex: 1, backgroundColor: "#000" },
    screen: { flex: 1, backgroundColor: "#000" },
    headingContainerRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      marginBottom: spacing.xs,
    },
    backBtn: {
      position: "absolute",
      left: spacing.md,
      padding: spacing.xs,
      zIndex: 1,
    },
    headingTextWithBack: {
      fontSize: isSmallPhone ? fontSizes.lg : fontSizes.xl,
      fontWeight: "800",
      textTransform: "capitalize",
      backgroundColor: "#000",
      width: "100%",
      textAlign: "center",
      padding: spacing.sm,
      color: "#32CD32",
    },
    searchBarContainer: {
      paddingHorizontal: spacing.md,
      paddingTop: spacing.sm,
      paddingBottom: spacing.md,
      zIndex: 10,
    },
    searchBarInner: {
      flexDirection: "row",
      alignItems: "center",
      backgroundColor: "#222",
      borderRadius: radius.lg,
      paddingHorizontal: spacing.md,
      height: ms(44),
    },
    searchInput: { flex: 1, color: "#fff", fontSize: fontSizes.md },

    listContent: {
      paddingHorizontal: spacing.md,
      paddingBottom: spacing.xl,
      alignSelf: "center",
      width: "100%",
      maxWidth: containerMaxWidth,
    },

    // Regular Card - Smaller
    rowCard: {
      flexDirection: "row",
      backgroundColor: "#1a1a1a",
      borderRadius: radius.lg,
      padding: spacing.sm, // Reduced padding
      marginBottom: spacing.md,
      alignItems: "center",
    },
    skeletonCard: {
      flexDirection: "row",
      backgroundColor: "#1a1a1a",
      borderRadius: radius.lg,
      padding: spacing.sm,
      marginBottom: spacing.md,
      alignItems: "center",
    },
    skeletonImage: {
      width: imageSize,
      height: imageSize,
      borderRadius: radius.md,
      backgroundColor: "#303030",
      marginRight: spacing.md,
    },
    skeletonLine: {
      width: "78%",
      height: ms(15),
      borderRadius: radius.sm,
      backgroundColor: "#303030",
      marginBottom: spacing.sm,
    },
    skeletonLineShort: {
      width: "45%",
      height: ms(12),
      borderRadius: radius.sm,
      backgroundColor: "#303030",
      marginBottom: spacing.sm,
    },
    skeletonLineTarget: {
      width: "62%",
      height: ms(11),
      borderRadius: radius.sm,
      backgroundColor: "#303030",
    },

    // Premium Card - Smaller
    premiumCardWrap: {
      borderRadius: radius.lg,
      marginBottom: spacing.md,
      overflow: "hidden",
      borderWidth: 1,
      borderColor: "rgba(50, 205, 50, 0.6)",
      shadowColor: "#32CD32",
      shadowOpacity: 0.5,
      shadowRadius: 10,
      elevation: 6,
    },
    premiumCard: {
      flexDirection: "row",
      alignItems: "center",
      padding: spacing.sm, // Reduced padding
    },

    rowImageWrap: {
      width: imageSize,
      height: imageSize,
      borderRadius: radius.md,
      overflow: "hidden",
      marginRight: spacing.md,
    },
    rowImageWrapPremium: {
      width: imageSize,
      height: imageSize,
      borderRadius: radius.md,
      overflow: "hidden",
      marginRight: spacing.md,
      backgroundColor: "#fff",
      padding: 4,
    },
    rowImage: { width: "100%", height: "100%", backgroundColor: "#1a1a1a" },
    rowImagePremium: { width: "100%", height: "100%", borderRadius: radius.sm },

    cardInfo: { flex: 1 },
    cardTopRow: {
      flexDirection: "row",
      alignItems: "flex-start",
      justifyContent: "space-between",
    },
    rowName: {
      fontSize: fontSizes.md,
      fontWeight: "700",
      color: "#fff",
      marginBottom: spacing.xxs,
      flex: 1,
    },
    premiumBadge: { flexDirection: "row", alignItems: "center", gap: 4 },
    premiumBadgeText: {
      fontSize: fontSizes.xs,
      fontWeight: "800",
      color: "#32CD32",
    },
    rowBodyPart: {
      fontSize: fontSizes.sm,
      color: "#32CD32",
      fontWeight: "600",
      marginBottom: spacing.xxs,
    },
    rowTarget: { fontSize: fontSizes.sm, color: "#999" },
    chevronWrap: {
      flexDirection: "row",
      alignItems: "center",
      gap: spacing.xxs,
      marginRight: spacing.lg,
    },
    unlockTimerText: {
      color: "#32CD32",
      fontSize: fontSizes.xs,
      fontWeight: "700",
    },
    // emptyState: {
    //   flex: 1,
    //   justifyContent: "center",
    //   alignItems: "center",
    //   backgroundColor: "#000",
    // },
    emptyListContent: {
      flexGrow: 1,
      justifyContent: "center",
    },

    emptyState: {
      flex: 1,
      justifyContent: "center",
      alignItems: "center",
      paddingHorizontal: spacing.xl,
    },

    emptyTitle: {
      fontSize: fontSizes.lg,
      fontWeight: "700",
      color: "#fff",
      marginTop: spacing.md,
    },

    emptySubtitle: {
      fontSize: fontSizes.sm,
      color: "#888",
      textAlign: "center",
      marginTop: spacing.xs,
      lineHeight: 20,
    },
  });
});

const getDifficultyOrder = (difficulty?: string) => {
  switch (difficulty?.toLowerCase()) {
    case "beginner":
      return 1;
    case "intermediate":
      return 2;
    case "advanced":
      return 3;
    default:
      return 4;
  }
};

const isPremiumDifficulty = (difficulty?: string) => {
  const d = difficulty?.toLowerCase();
  return d === "intermediate" || d === "advanced";
};

export default BodyPartScreen;
