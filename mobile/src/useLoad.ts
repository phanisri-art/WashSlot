import { useCallback, useEffect, useState } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import { api } from './api';

/** Loads `path` on mount and every time the screen regains focus. Pass null to skip. */
export function useLoad<T>(path: string | null) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async (isRefresh = false) => {
    if (path === null) return;
    if (isRefresh) setRefreshing(true); else setLoading(true);
    setError(null);
    try { setData(await api<T>(path)); }
    catch (e) { setError(e instanceof Error ? e.message : 'Something went wrong'); }
    finally { setLoading(false); setRefreshing(false); }
  }, [path]);

  useFocusEffect(useCallback(() => { void load(); }, [load]));
  useEffect(() => { setData(null); }, [path]);

  return { data, error, loading, refreshing, reload: () => load(false), refresh: () => load(true) };
}
