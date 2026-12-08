// IGRONITY SDK v1.4 type declarations.
export {};

declare global {
  interface Window {
    IgronitySDK?: IgronitySDK;
  }
}

type IgronityPlayer = {
  id: string;
  displayName: string;
  isGuest: boolean;
  locale: string;
};

type IgronityContext = {
  gameSlug: string | null;
  player: IgronityPlayer | null;
  capabilities: string[];
};

type IgronityCompletionMetrics = {
  merges?: number;
  bestCombo?: number;
  maxTile?: number;
  wordsFound?: number;
  stars?: number;
  seconds?: number;
  level?: number;
  hintsUsed?: number;
  levelScore?: number;
  mode?: "campaign" | "daily";
  language?: "ru" | "en";
};

type IgronitySDK = {
  version: string;
  ready: Promise<IgronityContext>;
  cloud: {
    load<T = unknown>(slot?: string): Promise<T | null>;
    save<T = unknown>(data: T, slot?: string, version?: number): Promise<{ version: number; updatedAt: string }>;
  };
  leaderboards: {
    submit(value: number, board?: string): Promise<{ accepted: boolean }>;
    get(board?: string, limit?: number): Promise<Array<{ displayName: string; value: number }>>;
  };
  achievements: {
    unlock(code: string): Promise<{ title: string; unlocked: boolean; xpReward: number; xp: number; level: number }>;
  };
  ads: {
    isAvailable(format?: "interstitial" | "rewarded"): Promise<boolean>;
    showInterstitial(placement?: string): Promise<{ shown: boolean; rewarded: false; reason?: string }>;
    showRewarded(placement?: string): Promise<{ shown: boolean; rewarded: boolean; reason?: string }>;
  };
  game: {
    ready(): Promise<{ accepted: boolean }>;
    gameplayStart(): Promise<{ accepted: boolean }>;
    gameplayStop(): Promise<{ accepted: boolean }>;
    complete(result?: { score?: number; leaderboard?: string; metrics?: IgronityCompletionMetrics }): Promise<{ accepted: boolean }>;
    error(message: string): Promise<{ accepted: boolean }>;
  };
  host: {
    on(event: string, listener: (payload: Record<string, unknown>) => void): () => void;
    onPause(listener: (payload: Record<string, unknown>) => void): () => void;
    onResume(listener: (payload: Record<string, unknown>) => void): () => void;
    onExitRequest(listener: (payload: Record<string, unknown>) => void): () => void;
  };
};
