"use client";

import { useCallback, useEffect, useState } from "react";
import type { RealtimeChannel } from "@supabase/supabase-js";
import { getSupabaseClient } from "@/lib/supabase";
import type { AuditRow } from "@/lib/types";

const LOCAL_CACHE_KEY = "solubium_live_audits_v1";
const BROADCAST_CHANNEL_NAME = "solubium_audits";
const MAX_ITEMS = 100;

function mergeAudits(existing: AuditRow[], incoming: AuditRow[]): AuditRow[] {
  const byId = new Map<string, AuditRow>();
  for (const item of [...incoming, ...existing]) {
    if (item && item.id) {
      byId.set(item.id, item);
    }
  }
  return Array.from(byId.values())
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
    .slice(0, MAX_ITEMS);
}

export interface LiveAuditsResult {
  audits: AuditRow[];
  connected: boolean;
  dbPermissionError: boolean;
  publishAudit: (audit: AuditRow) => void;
}

/**
 * Shared live-audits store: localStorage cache + BroadcastChannel (same device)
 * + Supabase Realtime INSERT subscription + polling fallback.
 * Used by the LiveFeed and by the Dashboard so both stay in sync.
 *
 * @param channelName Realtime channel name (one per consumer instance).
 */
export function useLiveAudits(channelName: string = "audits-live-feed"): LiveAuditsResult {
  const [audits, setAudits] = useState<AuditRow[]>([]);
  const [connected, setConnected] = useState(false);
  const [dbPermissionError, setDbPermissionError] = useState(false);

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
      if (!active) return;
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

    try {
      const raw = window.localStorage.getItem(LOCAL_CACHE_KEY);
      if (raw) {
        const cached = JSON.parse(raw) as AuditRow[];
        if (Array.isArray(cached) && cached.length > 0) {
          applyIncoming(cached);
        }
      }
    } catch {
      // ignore
    }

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
          if (error.code === "42501" || error.message?.toLowerCase().includes("permission")) {
            setDbPermissionError(true);
          }
          return;
        }

        setDbPermissionError(false);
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
      }, 10000);
    }

    return () => {
      active = false;
      if (pollId !== undefined) window.clearInterval(pollId);
      if (channel && sb) sb.removeChannel(channel);
      bc?.close();
    };
  }, []);

  const publishAudit = useCallback((audit: AuditRow) => {
    setAudits((prev) => {
      const next = mergeAudits(prev, [audit]);
      try {
        window.localStorage.setItem(LOCAL_CACHE_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });

    try {
      const bc = new BroadcastChannel(BROADCAST_CHANNEL_NAME);
      bc.postMessage(audit);
      bc.close();
    } catch {
      // ignore if BroadcastChannel unsupported
    }
  }, []);

  return { audits, connected, dbPermissionError, publishAudit };
}
