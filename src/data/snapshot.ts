import rawSnapshot from "./generated-snapshot.json";
import type { HabitCell } from "../components/awesome-ui/HabitStreakGrid";

export interface BlogPostSnapshot {
  id: string;
  title: string;
  link: string;
  summary: string;
  pubDate: string;
  category: string;
}

export interface GithubProfileSnapshot {
  handle: string;
  publicRepos: number;
  followers: number;
  totalStars: number;
  yearlyContributions: number;
  currentStreak: number;
  bestStreak: number;
  windowDays: number;
  activeDays: number;
  cells: HabitCell[];
}

export interface ProfileSnapshot {
  syncedAt: string;
  github: GithubProfileSnapshot;
  blogPosts: BlogPostSnapshot[];
}

export const PROFILE_SNAPSHOT = rawSnapshot as ProfileSnapshot;
