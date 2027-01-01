"use client";

import { useEffect } from "react";

export type DataSyncScope =
  | "dashboard"
  | "applications"
  | "admissions"
  | "registrations"
  | "students"
  | "teachers"
  | "courses"
  | "enrollments"
  | "payments"
  | "sessions"
  | "lessons"
  | "attendance"
  | "profile"
  | "all";

interface DataSyncMessage {
  scopes: DataSyncScope[];
  timestamp: number;
}

const EVENT_NAME = "itqan:data-changed";
const CHANNEL_NAME = "itqan-data-sync";

let sharedChannel: BroadcastChannel | null = null;

function getChannel(): BroadcastChannel | null {
  if (typeof window === "undefined" || typeof BroadcastChannel === "undefined") {
    return null;
  }
  if (!sharedChannel) {
    try {
      sharedChannel = new BroadcastChannel(CHANNEL_NAME);
    } catch {
      return null;
    }
  }
  return sharedChannel;
}

/**
 * Broadcasts a data mutation notification to the current tab and any other open
 * tabs/windows so dashboards, counters, and lists stay automatically synchronized.
 */
export function emitDataChanged(...scopes: DataSyncScope[]): void {
  if (typeof window === "undefined") return;
  const payload: DataSyncMessage = {
    scopes: scopes.length > 0 ? scopes : ["all"],
    timestamp: Date.now(),
  };

  window.dispatchEvent(new CustomEvent<DataSyncMessage>(EVENT_NAME, { detail: payload }));

  const channel = getChannel();
  if (channel) {
    try {
      channel.postMessage(payload);
    } catch {
      // Ignore BroadcastChannel errors (e.g., closed context)
    }
  }
}

function matchesScope(
  emitted: DataSyncScope[],
  interested: readonly DataSyncScope[]
): boolean {
  if (emitted.includes("all") || interested.includes("all")) return true;
  return emitted.some((s) => interested.includes(s));
}

/**
 * Subscribes a React component or hook to cross-view & cross-tab data changes
 * and invokes `onChange` whenever any matching scope is invalidated.
 */
export function useDataSyncListener(
  scopes: readonly DataSyncScope[],
  onChange: () => void,
  enabled = true
): void {
  const scopeKey = scopes.join(",");

  useEffect(() => {
    if (!enabled || typeof window === "undefined") return;
    const interested = scopeKey.split(",").filter(Boolean) as DataSyncScope[];
    if (interested.length === 0) return;

    let timer: number | undefined;
    const schedule = (msg?: DataSyncMessage) => {
      if (!msg || !matchesScope(msg.scopes || [], interested)) return;
      if (timer !== undefined) window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        onChange();
      }, 150);
    };

    const handleCustomEvent = (event: Event) => {
      schedule((event as CustomEvent<DataSyncMessage>).detail);
    };

    const handleBroadcast = (event: MessageEvent<DataSyncMessage>) => {
      schedule(event.data);
    };

    window.addEventListener(EVENT_NAME, handleCustomEvent);
    const channel = getChannel();
    channel?.addEventListener("message", handleBroadcast);

    return () => {
      if (timer !== undefined) window.clearTimeout(timer);
      window.removeEventListener(EVENT_NAME, handleCustomEvent);
      channel?.removeEventListener("message", handleBroadcast);
    };
  }, [scopeKey, onChange, enabled]);
}
