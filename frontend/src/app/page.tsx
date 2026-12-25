"use client";
import {
  QueryClient,
  QueryClientProvider,
  useQuery,
} from "@tanstack/react-query";
import { useState, useEffect } from "react";
import { Login } from "@/features/login";
import { Workspace } from "@/features/workspace";
import { useUI, useText } from "@/stores/ui";
import { api, ApiError } from "@/lib/api";
import type { Profile } from "@/types/data";
import "./workspace.css";
import "./interactions.css";

function Session() {
  const { km, dark } = useUI(),
    t = useText();
  const profile = useQuery({
    queryKey: ["profile"],
    queryFn: () => api<Profile>("businesses"),
  });
  const { refetch } = profile;
  useEffect(() => {
    const end = () => location.reload();
    window.addEventListener("session-ended", end);
    return () => window.removeEventListener("session-ended", end);
  }, []);
  useEffect(() => {
    document.documentElement.lang = km ? "km" : "en";
  }, [km]);
  return (
    <div
      className="shell portal min-h-screen"
      data-theme={dark ? "dark" : "light"}
    >
      {profile.isPending ? (
        <div className="loading" />
      ) : profile.error instanceof ApiError && profile.error.status === 401 ? (
        <Login done={() => void refetch()} />
      ) : !profile.data ? (
        <button onClick={() => refetch()}>
          {t("Connection failed · Retry", "ការតភ្ជាប់បរាជ័យ · សាកម្ដងទៀត")}
        </button>
      ) : (
        <Workspace profile={profile.data} />
      )}
    </div>
  );
}
export default function Home() {
  const [client] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            retry: false,
            staleTime: 20000,
            refetchOnWindowFocus: false,
          },
        },
      }),
  );
  return (
    <QueryClientProvider client={client}>
      <Session />
    </QueryClientProvider>
  );
}
