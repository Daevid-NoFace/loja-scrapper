import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "./client";
import type {
  AssistantSettings,
  CatalogoResponse,
  ComparadorResponse,
  ConfigResponse,
  HealthResponse,
  HistHit,
  Series,
  StatsResponse,
  Watch,
} from "../types";

export const useStores = () =>
  useQuery({ queryKey: ["stores"], queryFn: () => api<string[]>("/api/stores") });

export const useStats = () =>
  useQuery({ queryKey: ["stats"], queryFn: () => api<StatsResponse>("/api/stats") });

export const useHealth = () =>
  useQuery({ queryKey: ["health"], queryFn: () => api<HealthResponse>("/api/health") });

export const useCatalogo = (q: string, stores: string[], promos: boolean) =>
  useQuery({
    queryKey: ["catalogo", q, stores, promos],
    queryFn: () => {
      const p = new URLSearchParams();
      if (q) p.set("q", q);
      if (stores.length) p.set("stores", stores.join(","));
      if (promos) p.set("promos", "true");
      return api<CatalogoResponse>(`/api/catalogo?${p}`);
    },
  });

export const useComparador = (q: string) =>
  useQuery({
    queryKey: ["comparador", q],
    enabled: q.trim().length > 0,
    queryFn: () => api<ComparadorResponse>(`/api/comparador?q=${encodeURIComponent(q)}`),
  });

export const useHistSearch = (q: string) =>
  useQuery({
    queryKey: ["hist-search", q],
    enabled: q.trim().length > 0,
    queryFn: () => api<HistHit[]>(`/api/historico/search?q=${encodeURIComponent(q)}`),
  });

export const useHistSeries = (ids: number[]) =>
  useQuery({
    queryKey: ["hist-series", ids],
    enabled: ids.length > 0,
    queryFn: () =>
      api<{ series: Series[] }>(`/api/historico/series?ids=${ids.join(",")}`),
  });

export const useConfig = () =>
  useQuery({ queryKey: ["config"], queryFn: () => api<ConfigResponse>("/api/config") });

// ── mutations ────────────────────────────────────────────────────────────────

export function useStartScrape() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (stores: string[]) =>
      api("/api/scrape/start", { method: "POST", body: JSON.stringify({ stores }) }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["stats"] }),
  });
}

export function useStopScrape() {
  return useMutation({
    mutationFn: () => api("/api/scrape/stop", { method: "POST" }),
  });
}

export function usePutCategories() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: { store: string; disabled: string[] }) =>
      api("/api/config/categories", { method: "PUT", body: JSON.stringify(body) }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["config"] }),
  });
}

export function usePutSchedule() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: { hour: number; minute: number }) =>
      api<{ applied: string }>("/api/config/schedule", {
        method: "PUT",
        body: JSON.stringify(body),
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["config"] }),
  });
}

export const useAssistantSettings = () =>
  useQuery({
    queryKey: ["assistant-settings"],
    queryFn: () => api<AssistantSettings>("/api/assistant/settings"),
  });

export function usePutAssistantSettings() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: {
      provider_label: string;
      base_url: string;
      model: string;
      api_key?: string;
    }) =>
      api<AssistantSettings>("/api/assistant/settings", {
        method: "PUT",
        body: JSON.stringify(body),
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["assistant-settings"] }),
  });
}

export function useDeleteAssistantKey() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => api("/api/assistant/key", { method: "DELETE" }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["assistant-settings"] }),
  });
}

export function useTestAssistant() {
  return useMutation({
    mutationFn: () =>
      api<{ ok: boolean; error: string | null }>("/api/assistant/test", {
        method: "POST",
      }),
  });
}

export const useWatches = () =>
  useQuery({ queryKey: ["watches"], queryFn: () => api<Watch[]>("/api/watches") });

export function useAddWatch() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: {
      query: string;
      target_price?: number;
      target_unit_price?: number;
    }) => api<Watch>("/api/watches", { method: "POST", body: JSON.stringify(body) }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["watches"] }),
  });
}

export function useToggleWatch() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (v: { id: number; active: boolean }) =>
      api(`/api/watches/${v.id}`, { method: "PUT", body: JSON.stringify({ active: v.active }) }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["watches"] }),
  });
}

export function useDeleteWatch() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => api(`/api/watches/${id}`, { method: "DELETE" }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["watches"] }),
  });
}

export function useMaintenance(path: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body?: unknown) =>
      api(`/api/maintenance/${path}`, {
        method: "POST",
        body: body ? JSON.stringify(body) : undefined,
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["stats"] }),
  });
}
