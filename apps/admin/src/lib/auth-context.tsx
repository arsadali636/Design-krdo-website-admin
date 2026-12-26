"use client";

import type { AuthMeResponse, Permission } from "@designkardo/shared-types";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useEffect } from "react";
import { adminApi, ApiError, setUnauthorizedHandler } from "./api-client";

interface AuthContextValue {
  user: AuthMeResponse | null;
  isLoading: boolean;
  error: Error | null;
  hasPermission: (perm: Permission) => boolean;
  logout: () => Promise<void>;
  refreshSession: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const queryClient = useQueryClient();
  const router = useRouter();

  const { data, isLoading, error } = useQuery({
    queryKey: ["auth", "me"],
    queryFn: async () => {
      try {
        const me = await adminApi.auth.me();
        if (me.role !== "ADMIN") {
          throw new ApiError(403, "Administrator access required");
        }
        return me;
      } catch (err) {
        if (err instanceof ApiError && (err.statusCode === 401 || err.statusCode === 403)) {
          return null;
        }
        throw err;
      }
    },
    retry: false,
    staleTime: 60_000,
  });

  const hasPermission = useCallback(
    (perm: Permission) => Boolean(data?.permissions.includes(perm)),
    [data],
  );

  const logout = useCallback(async () => {
    try {
      await adminApi.auth.logout();
    } finally {
      queryClient.setQueryData(["auth", "me"], null);
      queryClient.clear();
      router.replace("/login");
    }
  }, [queryClient, router]);

  const refreshSession = useCallback(async () => {
    await queryClient.invalidateQueries({ queryKey: ["auth", "me"] });
  }, [queryClient]);

  useEffect(() => {
    setUnauthorizedHandler(() => {
      queryClient.setQueryData(["auth", "me"], null);
      router.replace("/login");
    });
    return () => setUnauthorizedHandler(null);
  }, [queryClient, router]);

  return (
    <AuthContext.Provider
      value={{
        user: data ?? null,
        isLoading,
        error: error instanceof Error ? error : null,
        hasPermission,
        logout,
        refreshSession,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used inside AuthProvider");
  }
  return ctx;
}
