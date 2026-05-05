import { create } from 'zustand';

type ConnectionStatus = 'connecting' | 'connected' | 'disconnected' | 'error';
type Listener = (payload: unknown) => void;

export interface RealtimeStore {
  subscriptions: Map<string, Set<Listener>>;
  connectionStatus: ConnectionStatus;
  lastUpdate: Record<string, number>;

  subscribe: (channel: string, listener: Listener) => () => void;
  unsubscribe: (channel: string, listener: Listener) => void;
  setConnectionStatus: (status: ConnectionStatus) => void;
  recordUpdate: (channel: string) => void;
}

export const useRealtimeStore = create<RealtimeStore>()((set, get) => ({
  subscriptions: new Map(),
  connectionStatus: 'disconnected',
  lastUpdate: {},

  subscribe: (channel, listener) => {
    const subs = get().subscriptions;
    if (!subs.has(channel)) subs.set(channel, new Set());
    subs.get(channel)!.add(listener);
    set({ subscriptions: new Map(subs) });
    return () => get().unsubscribe(channel, listener);
  },

  unsubscribe: (channel, listener) => {
    const subs = get().subscriptions;
    subs.get(channel)?.delete(listener);
    if (subs.get(channel)?.size === 0) subs.delete(channel);
    set({ subscriptions: new Map(subs) });
  },

  setConnectionStatus: (connectionStatus) => set({ connectionStatus }),

  recordUpdate: (channel) => set((state) => ({
    lastUpdate: { ...state.lastUpdate, [channel]: Date.now() },
  })),
}));
