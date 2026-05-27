import { useEffect, useState, type Dispatch, type SetStateAction } from "react";
import { DEFAULT_BASE_URL, DEFAULT_MODEL, type AIType, type SideConfigInput } from "../gomoku/types";
import { readSharedLLMConfigBySide, writeSharedLLMConfigBySide } from "../shared-llm-config";

interface UseSharedSideLLMConfigParams {
  blackStorageKey: string;
  whiteStorageKey: string;
  defaultAiType?: AIType;
}

interface UseSharedSideLLMConfigResult {
  blackConfig: SideConfigInput;
  whiteConfig: SideConfigInput;
  setBlackConfig: Dispatch<SetStateAction<SideConfigInput>>;
  setWhiteConfig: Dispatch<SetStateAction<SideConfigInput>>;
  hydrated: boolean;
}

function makeEmptyConfig(aiType: AIType): SideConfigInput {
  return {
    aiType,
    apiUrl: DEFAULT_BASE_URL,
    model: DEFAULT_MODEL,
    apiKey: "",
  };
}

function normalizeSideConfig(value: unknown, defaultAiType: AIType): SideConfigInput | null {
  if (!value || typeof value !== "object") {
    return null;
  }

  const input = value as { apiUrl?: unknown; model?: unknown; apiKey?: unknown; aiType?: unknown };
  const rawAiType = typeof input.aiType === "string" ? input.aiType : defaultAiType;
  const aiType: AIType = rawAiType === "local" || rawAiType === "llm" ? rawAiType : defaultAiType;

  return {
    aiType,
    apiUrl: typeof input.apiUrl === "string" ? input.apiUrl : DEFAULT_BASE_URL,
    model: typeof input.model === "string" ? input.model : DEFAULT_MODEL,
    apiKey: typeof input.apiKey === "string" ? input.apiKey : "",
  };
}

function readStoredConfig(storageKey: string, defaultAiType: AIType): SideConfigInput | null {
  try {
    const raw = window.localStorage.getItem(storageKey);
    if (!raw) {
      return null;
    }
    return normalizeSideConfig(JSON.parse(raw), defaultAiType);
  } catch {
    return null;
  }
}

function writeStoredConfig(storageKey: string, config: SideConfigInput): void {
  try {
    window.localStorage.setItem(storageKey, JSON.stringify(config));
  } catch {
    // Ignore browser storage errors.
  }
}

export function useSharedSideLLMConfig(
  params: UseSharedSideLLMConfigParams,
): UseSharedSideLLMConfigResult {
  const defaultAiType = params.defaultAiType ?? "llm";

  const [blackConfig, setBlackConfig] = useState<SideConfigInput>(() => makeEmptyConfig(defaultAiType));
  const [whiteConfig, setWhiteConfig] = useState<SideConfigInput>(() => makeEmptyConfig(defaultAiType));
  const [hydrated, setHydrated] = useState<boolean>(false);

  useEffect(() => {
    const storedBlack = readStoredConfig(params.blackStorageKey, defaultAiType);
    const storedWhite = readStoredConfig(params.whiteStorageKey, defaultAiType);

    const sharedBlack = readSharedLLMConfigBySide("black", {
      ...storedBlack,
      aiType: storedBlack?.aiType || defaultAiType,
    });
    const sharedWhite = readSharedLLMConfigBySide("white", {
      ...storedWhite,
      aiType: storedWhite?.aiType || defaultAiType,
    });

    setBlackConfig(sharedBlack);
    setWhiteConfig(sharedWhite);
    setHydrated(true);
  }, [params.blackStorageKey, params.whiteStorageKey, defaultAiType]);

  useEffect(() => {
    if (!hydrated) {
      return;
    }

    writeSharedLLMConfigBySide("black", blackConfig);
    writeSharedLLMConfigBySide("white", whiteConfig);
    writeStoredConfig(params.blackStorageKey, blackConfig);
    writeStoredConfig(params.whiteStorageKey, whiteConfig);
  }, [
    blackConfig,
    hydrated,
    params.blackStorageKey,
    params.whiteStorageKey,
    whiteConfig,
  ]);

  return {
    blackConfig,
    whiteConfig,
    setBlackConfig,
    setWhiteConfig,
    hydrated,
  };
}
