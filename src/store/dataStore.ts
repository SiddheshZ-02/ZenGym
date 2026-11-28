import { supabase } from "@/services/supabaseClient";
import {
  createApiCacheKey,
  dedupeApiRequest,
  isApiCacheFresh,
  readApiCache,
  writeApiCache,
} from "./apiCache";
import { Alert } from "react-native";
import { create } from "zustand";

// Lazy import to avoid require cycle
const getAuthStore = () => require("./authStore").useAuthStore;
const CATALOG_CACHE_MAX_AGE = 24 * 60 * 60 * 1000;
const WORKOUT_CACHE_MAX_AGE = 5 * 60 * 1000;

function getErrorMessage(error: unknown): string {
  if (
    typeof error === "object" &&
    error !== null &&
    "message" in error &&
    typeof error.message === "string"
  ) {
    return error.message;
  }
  return "Unexpected API error";
}

export interface BodyPartType {
  id: number;
  name: string;
  image_url?: string;
  // For backwards compatibility with local images
  image?: any;
}

export interface BreathingType {
  lift?: string;
  lower?: string;
}

export interface RecommendedSetsType {
  beginner?: string;
  intermediate?: string;
  advanced?: string;
}

export interface ExerciseType {
  id: number;
  name: string;
  gif_url?: string;
  thumbnail_url?: string;
  gifUrl?: any;
  category?: string;
  difficulty?: string;
  equipment?: string[];
  description?: string;
  target?: string;
  instructions?: string[];
  body_part?: string;
  bodyPart?: string;
  secondary_muscles?: string[];
  secondaryMuscles?: any;
  primary_muscles?: string[];
  common_mistakes?: string[];
  trainer_tips?: string[];
  breathing?: BreathingType;
  recommended_sets?: RecommendedSetsType;
  safety_notes?: string[];
}

export interface WorkoutExerciseType {
  id: number;
  name: string;
  gifUrl: any;
  category: string;
  difficulty: string;
  equipment: string[];
  description: string;
  target: string;
  instructions: string[];
  bodyPart: string;
  secondaryMuscles: string[];
  primaryMuscles: string[];
  commonMistakes: string[];
  trainerTips: string[];
  breathing: BreathingType;
  recommendedSets: RecommendedSetsType;
  safetyNotes: string[];
  dayOfWeek?: string;
}

interface DataState {
  bodyParts: BodyPartType[];
  exercises: ExerciseType[];
  bodyPartsLoading: boolean;
  exercisesLoading: boolean;
  activeExerciseQuery: string | null;
  workoutList: WorkoutExerciseType[];
  workoutListLoaded: boolean;
  workoutLoading: boolean;
  error: string | null;
  fetchBodyParts: (forceRefresh?: boolean) => Promise<void>;
  fetchExercises: (
    bodyPart?: string,
    forceRefresh?: boolean,
  ) => Promise<void>;
  fetchExerciseById: (
    id: number,
    forceRefresh?: boolean,
  ) => Promise<ExerciseType | null>;
  fetchWorkoutList: (forceRefresh?: boolean) => Promise<void>;
  addExerciseToWorkout: (exercise: ExerciseType, dayOfWeek?: string) => Promise<void>;
  removeExerciseFromWorkout: (exerciseId: number) => Promise<void>;
  setExerciseDay: (exerciseId: number, dayOfWeek: string) => Promise<void>;
}

export const useDataStore = create<DataState>((set, get) => ({
  bodyParts: [],
  exercises: [],
  bodyPartsLoading: false,
  exercisesLoading: false,
  activeExerciseQuery: null,
  workoutList: [],
  workoutListLoaded: false,
  workoutLoading: false,
  error: null,

  fetchBodyParts: async (forceRefresh = false) => {
    const cacheKey = createApiCacheKey("catalog", "body-parts");
    const cached = await readApiCache<BodyPartType[]>(cacheKey);

    if (cached) {
      set({ bodyParts: cached.value, bodyPartsLoading: false, error: null });
      if (!forceRefresh && isApiCacheFresh(cached, CATALOG_CACHE_MAX_AGE)) {
        return;
      }
    } else {
      set({ bodyPartsLoading: get().bodyParts.length === 0, error: null });
    }

    try {
      const bodyParts = await dedupeApiRequest(cacheKey, async () => {
        const { data, error } = await supabase
          .from("body_parts")
          .select("*")
          .order("name");

        if (error) throw error;
        const result = data || [];
        await writeApiCache(cacheKey, result);
        return result;
      });
      set({ bodyParts, bodyPartsLoading: false, error: null });
    } catch (error: any) {
      set({ error: getErrorMessage(error), bodyPartsLoading: false });
      console.error("Error fetching body parts:", error);
      Alert.alert(
        "Network Error",
        "Failed to load data. Please check your internet connection.",
      );
    }
  },

  fetchExercises: async (bodyPartName?: string, forceRefresh = false) => {
    const cacheKey = createApiCacheKey(
      "catalog",
      "exercises",
      bodyPartName ?? "all",
    );
    const hasMatchingData =
      get().activeExerciseQuery === cacheKey && get().exercises.length > 0;
    set({ activeExerciseQuery: cacheKey });

    const cached = await readApiCache<ExerciseType[]>(cacheKey);
    if (cached) {
      if (get().activeExerciseQuery === cacheKey) {
        set({ exercises: cached.value, exercisesLoading: false, error: null });
      }
      if (!forceRefresh && isApiCacheFresh(cached, CATALOG_CACHE_MAX_AGE)) {
        return;
      }
    } else if (get().activeExerciseQuery === cacheKey) {
      set({
        exercises: hasMatchingData ? get().exercises : [],
        exercisesLoading: !hasMatchingData,
        error: null,
      });
    }

    try {
      const exercises = await dedupeApiRequest(cacheKey, async () => {
        let query = supabase.from("exercises").select("*");

        if (bodyPartName) {
          query = query.eq("body_part", bodyPartName);
        }

        const { data, error } = await query.order("name");

        if (error) throw error;
        const result = data || [];
        await writeApiCache(cacheKey, result);
        return result;
      });
      if (get().activeExerciseQuery === cacheKey) {
        set({ exercises, exercisesLoading: false, error: null });
      }
    } catch (error: any) {
      if (get().activeExerciseQuery === cacheKey) {
        set({ error: getErrorMessage(error), exercisesLoading: false });
      }
      console.error("Error fetching exercises:", error);
      Alert.alert(
        "Network Error",
        "Failed to load exercises. Please check your internet connection.",
      );
    }
  },

  fetchExerciseById: async (id: number, forceRefresh = false) => {
    const existing = get().exercises.find((exercise) => exercise.id === id);
    if (existing && !forceRefresh) return existing;

    const cacheKey = createApiCacheKey("catalog", "exercise", String(id));
    const cached = await readApiCache<ExerciseType>(cacheKey);
    if (
      cached &&
      !forceRefresh &&
      isApiCacheFresh(cached, CATALOG_CACHE_MAX_AGE)
    ) {
      return cached.value;
    }

    const refreshExercise = async () => {
      try {
        return await dedupeApiRequest(cacheKey, async () => {
          const { data, error } = await supabase
            .from("exercises")
            .select("*")
            .eq("id", id)
            .single();

          if (error) throw error;
          await writeApiCache(cacheKey, data);
          return data;
        });
      } catch (error: any) {
        set({ error: getErrorMessage(error) });
        console.error("Error fetching exercise:", error);
        Alert.alert(
          "Network Error",
          "Failed to load exercise details. Please check your internet connection.",
        );
        throw error;
      }
    };

    if (!forceRefresh && cached) {
      void refreshExercise().catch(() => undefined);
      return cached.value;
    }

    if (!cached) set({ error: null });
    try {
      return await refreshExercise();
    } catch (error: any) {
      set({ error: getErrorMessage(error) });
      return cached?.value ?? null;
    }
  },

  fetchWorkoutList: async (forceRefresh = false) => {
    const user = getAuthStore().getState().user;
    if (!user) {
      set({
        workoutList: [],
        workoutListLoaded: false,
        workoutLoading: false,
      });
      return;
    }

    const cacheKey = createApiCacheKey("user", user.id, "workouts");
    const cached = await readApiCache<WorkoutExerciseType[]>(cacheKey);
    if (getAuthStore().getState().user?.id !== user.id) return;

    if (cached) {
      set({
        workoutList: cached.value,
        workoutLoading: false,
        workoutListLoaded: true,
      });
      if (!forceRefresh && isApiCacheFresh(cached, WORKOUT_CACHE_MAX_AGE)) {
        return;
      }
    } else {
      set({ workoutLoading: get().workoutList.length === 0 });
    }

    try {
      const mappedData = await dedupeApiRequest(cacheKey, async () => {
        const { data, error } = await supabase
          .from("user_workouts")
          .select(
            `
          exercise_id,
          day_of_week,
          exercises!inner (
            id,
            name,
            gif_url,
            category,
            difficulty,
            equipment,
            description,
            target,
            instructions,
            body_part,
            secondary_muscles,
            primary_muscles,
            common_mistakes,
            trainer_tips,
            breathing,
            recommended_sets,
            safety_notes
          )
        `,
          )
          .eq("user_id", user.id)
          .order("created_at", { ascending: false });

        if (error) throw error;

        const result = data.map((item: any) => ({
          id: item.exercises.id,
          name: item.exercises.name,
          gifUrl: item.exercises.gif_url,
          category: item.exercises.category || "",
          difficulty: item.exercises.difficulty || "",
          equipment: Array.isArray(item.exercises.equipment)
            ? item.exercises.equipment
            : [],
          description: item.exercises.description || "",
          target: item.exercises.target || "",
          instructions: Array.isArray(item.exercises.instructions)
            ? item.exercises.instructions
            : [],
          bodyPart: item.exercises.body_part || "",
          secondaryMuscles: Array.isArray(item.exercises.secondary_muscles)
            ? item.exercises.secondary_muscles
            : [],
          primaryMuscles: Array.isArray(item.exercises.primary_muscles)
            ? item.exercises.primary_muscles
            : [],
          commonMistakes: Array.isArray(item.exercises.common_mistakes)
            ? item.exercises.common_mistakes
            : [],
          trainerTips: Array.isArray(item.exercises.trainer_tips)
            ? item.exercises.trainer_tips
            : [],
          breathing: item.exercises.breathing || {},
          recommendedSets: item.exercises.recommended_sets || {},
          safetyNotes: Array.isArray(item.exercises.safety_notes)
            ? item.exercises.safety_notes
            : [],
          dayOfWeek: item.day_of_week,
        }));

        if (getAuthStore().getState().user?.id === user.id) {
          await writeApiCache(cacheKey, result);
        }
        return result;
      });
      if (getAuthStore().getState().user?.id !== user.id) return;
      set({
        workoutList: mappedData,
        workoutLoading: false,
        workoutListLoaded: true,
      });
    } catch (error: any) {
      console.error("Error fetching workout list:", error);
      if (getAuthStore().getState().user?.id === user.id) {
        set({ workoutLoading: false });
      }
      Alert.alert(
        "Network Error",
        "Failed to load your workouts. Please check your internet connection.",
      );
    }
  },

  addExerciseToWorkout: async (exercise: ExerciseType, dayOfWeek?: string) => {
    const user = getAuthStore().getState().user;
    if (!user) return;

    try {
      const { error } = await supabase.from("user_workouts").insert({
        user_id: user.id,
        exercise_id: exercise.id,
        day_of_week: dayOfWeek || null,
      });

      if (error) throw error;
      await get().fetchWorkoutList(true);
    } catch (error) {
      console.error("Error adding exercise to workout:", error);
      Alert.alert(
        "Network Error",
        "Failed to add exercise to workout. Please check your internet connection.",
      );
    }
  },

  setExerciseDay: async (exerciseId: number, dayOfWeek: string) => {
    const user = getAuthStore().getState().user;
    if (!user) return;

    try {
      const { error } = await supabase
        .from("user_workouts")
        .update({ day_of_week: dayOfWeek })
        .eq("user_id", user.id)
        .eq("exercise_id", exerciseId);

      if (error) throw error;
      await get().fetchWorkoutList(true);
    } catch (error) {
      console.error("Error setting exercise day:", error);
      Alert.alert(
        "Network Error",
        "Failed to update workout day. Please check your internet connection.",
      );
    }
  },

  removeExerciseFromWorkout: async (exerciseId: number) => {
    const user = getAuthStore().getState().user;
    if (!user) return;

    try {
      const { error } = await supabase
        .from("user_workouts")
        .delete()
        .eq("user_id", user.id)
        .eq("exercise_id", exerciseId);

      if (error) throw error;
      await get().fetchWorkoutList(true);
    } catch (error) {
      console.error("Error removing exercise from workout:", error);
      Alert.alert(
        "Network Error",
        "Failed to remove exercise from workout. Please check your internet connection.",
      );
    }
  },
}));