"use client";

import { useCallback, useEffect, useState } from "react";
import type { RealtimeChannel } from "@supabase/supabase-js";
import { getSupabaseClient } from "@/lib/supabase";
import type { AuditRow } from "@/lib/types";

const LOCAL_CACHE_KEY = "solubium_live_audits_v1";
const BROADCAST_CHANNEL_NAME = "solubium_audits";
const LOCAL_EVENT_NAME = "solubium:audit-published";
const MAX_ITEMS = 100;

function mergeAudits(existing: AuditRow[], incoming: AuditRow[]): AuditRow[] {
  const byId = new Map<string, AuditRow>();
  for (const item of [...incoming, ...existing]) {
    if (item && item.id && item.mint) {
      byId.set(item.id, item);
    }
  }
  return Array.from(byId.values())
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
    .slice(0, MAX_ITEMS);
}

export function readCachedAudits(): AuditRow[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(LOCAL_CACHE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? (parsed as AuditRow[]) : [];
  } catch {
    return [];
  }
}

export function broadcastLocalAudit(audit: AuditRow): void {
  if (typeof window === "undefined" || !audit?.id) return;

  try {
    const next = mergeAudits(readCachedAudits(), [audit]);
    window.localStorage.setItem(LOCAL_CACHE_KEY, JSON.stringify(next));
  } catch {
    // ignore storage quota errors
  }

  // Same-tab sync (BroadcastChannel does not deliver to the sender tab)
  try {
    window.dispatchEvent(new CustomEvent<AuditRow>(LOCAL_EVENT_NAME, { detail: audit }));
  } catch {
    // ignore
  }

  // Cross-tab sync on the same device
  try {
    const bc = new BroadcastChannel(BROADCAST_CHANNEL_NAME);
    bc.postMessage(audit);
    bc.close();
  } catch {
    // ignore if BroadcastChannel unsupported
  }
}

export interface LiveAuditsResult {
  audits: AuditRow[];
  connected: boolean;
  publishAudit: (audit: AuditRow) => void;
}

/**
 * Shared live-audits store:
 *  - localStorage cache + same-tab CustomEvent + cross-tab BroadcastChannel
 *  - Supabase Realtime INSERT subscription + polling fallback
 * Used by LiveFeed, Dashboard, and Home telemetry so every view stays in sync
 * without exposing internal database errors to end users.
 */
export function useLiveAudits(channelName: string = "audits-live-feed"): LiveAuditsResult {
  const [audits, setAudits] = useState<AuditRow[]>([]);
  const [connected, setConnected] = useState(false);

  useEffect(() => {
    let active = true;
    let pollId: number | undefined;
    let channel: RealtimeChannel | null = null;

    let bc: BroadcastChannel | null = null;
    try {
      bc = new BroadcastChannel(BROADCAST_CHANNEL_NAME);
    } catch {
      // ignore if BroadcastChannel unsupported
    }

    const applyIncoming = (incoming: AuditRow[]) => {
      if (!active || incoming.length === 0) return;
      setAudits((prev) => {
        const next = mergeAudits(prev, incoming);
        try {
          window.localStorage.setItem(LOCAL_CACHE_KEY, JSON.stringify(next));
        } catch {
          // ignore
        }
        return next;
      });
    };

    const cached = readCachedAudits();
    if (cached.length > 0) {
      applyIncoming(cached);
    }

    const handleLocalEvent = (ev: Event) => {
      const detail = (ev as CustomEvent<AuditRow>).detail;
      if (detail?.id) applyIncoming([detail]);
    };

    const handleStorage = (ev: StorageEvent) => {
      if (ev.key === LOCAL_CACHE_KEY && ev.newValue) {
        try {
          const parsed = JSON.parse(ev.newValue) as AuditRow[];
          if (Array.isArray(parsed)) applyIncoming(parsed);
        } catch {
          // ignore
        }
      }
    };

    window.addEventListener(LOCAL_EVENT_NAME, handleLocalEvent);
    window.addEventListener("storage", handleStorage);

    bc?.addEventListener("message", (ev: MessageEvent) => {
      const incoming = ev.data as AuditRow;
      if (incoming?.id) {
        applyIncoming([incoming]);
      }
    });

    const sb = getSupabaseClient();

    if (sb) {
      const fetchAudits = async () => {
        const { data, error } = await sb
          .from("audits")
          .select("*")
          .order("created_at", { ascending: false })
          .limit(MAX_ITEMS);

        if (!active) return;

        if (error) {
          // Never surface internal DB errors or table names in the UI
          if (process.env.NODE_ENV === "development") {
            console.warn("[Solubium] Remote audit sync unavailable.");
          }
          return;
        }

        if (data) {
          applyIncoming(data as AuditRow[]);
        }
      };

      void fetchAudits();

      channel = sb
        .channel(channelName)
        .on(
          "postgres_changes",
          { event: "INSERT", schema: "public", table: "audits" },
          (payload) => {
            const newRow = payload.new as AuditRow;
            if (newRow?.id) {
              applyIncoming([newRow]);
            }
          }
        )
        .subscribe((status) => {
          if (active) setConnected(status === "SUBSCRIBED");
        });

      pollId = window.setInterval(() => {
        void fetchAudits();
      }, 15000);
    }

    return () => {
      active = false;
      window.removeEventListener(LOCAL_EVENT_NAME, handleLocalEvent);
      window.removeEventListener("storage", handleStorage);
      if (pollId !== undefined) window.clearInterval(pollId);
      if (channel && sb) sb.removeChannel(channel);
      bc?.close();
    };
  }, [channelName]);

  const publishAudit = useCallback((audit: AuditRow) => {
    setAudits((prev) => mergeAudits(prev, [audit]));
    broadcastLocalAudit(audit);
  }, []);

  return { audits, connected, publishAudit };
}
