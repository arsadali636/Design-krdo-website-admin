"use client";

import type { AuthMeResponse } from "@designkardo/shared-types";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useEffect } from "react";
import { setWebUnauthorizedHandler, webApi, WebApiError } from "./api-client";

interface WebAuthContextValue {
  user: AuthMeResponse | null;
  isLoading: boolean;
  logout: () => Promise<void>;
  logoutAll: () => Promise<void>;
  setSessionUser: (user: AuthMeResponse | null) => void;
}

const WebAuthContext = createContext<WebAuthContextValue | null>(null);

export function WebAuthProvider({ children }: { children: React.ReactNode }) {
  const queryClient = useQueryClient();
  const router = useRouter();

  const { data, isLoading } = useQuery({
    queryKey: ["web", "auth", "me"],
    queryFn: async () => {
      try {
        return await webApi.auth.me();
      } catch (err) {
        if (err instanceof WebApiError && err.statusCode === 401) {
          return null;
        }
        throw err;
      }
    },
    retry: false,
    staleTime: 60_000,
  });

  useEffect(() => {
    setWebUnauthorizedHandler(() => {
      queryClient.setQueryData(["web", "auth", "me"], null);
      router.push("/login");
    });
    return () => setWebUnauthorizedHandler(null);
  }, [queryClient, router]);

  const setSessionUser = useCallback(
    (user: AuthMeResponse | null) => {
      queryClient.setQueryData(["web", "auth", "me"], user);
    },
    [queryClient],
  );

  const logout = useCallback(async () => {
    try {
      await webApi.auth.logout();
    } finally {
      queryClient.setQueryData(["web", "auth", "me"], null);
      queryClient.clear();
      router.push("/");
    }
  }, [queryClient, router]);

  const logoutAll = useCallback(async () => {
    try {
      await webApi.auth.logoutAll();
    } finally {
      queryClient.setQueryData(["web", "auth", "me"], null);
      queryClient.clear();
      router.push("/login");
    }
  }, [queryClient, router]);

  return (
    <WebAuthContext.Provider
      value={{
        user: data ?? null,
        isLoading,
        logout,
        logoutAll,
        setSessionUser,
      }}
    >
      {children}
    </WebAuthContext.Provider>
  );
}

export function useWebAuth(): WebAuthContextValue {
  const ctx = useContext(WebAuthContext);
  if (!ctx) {
    throw new Error("useWebAuth must be used inside WebAuthProvider");
  }
  return ctx;
}
