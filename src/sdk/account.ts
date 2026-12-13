import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useIsFocused } from 'expo-router';
import { useState } from 'react';
import { db } from './client';
import { queryClient } from './query';

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/** Keys of `next` whose values differ from `base`. Used to post only what the user changed. */
export function changed<T extends object>(next: Partial<T>, base: T): Partial<T> {
  return Object.fromEntries(Object.entries(next).filter(([k, v]) => !same(v, base[k as keyof T]))) as Partial<T>;
}

/**
 * One account settings form: the loaded value, a draft of the user's edits, and a save that sends only the edits.
 * Account forms stay in memory (not in the persisted cache) and load only while their screen is focused.
 */
export function useSettingsForm<T extends object>(
  key: string,
  load: (signal: AbortSignal) => Promise<T>,
  save: (changes: Partial<T>, current: T) => Promise<T>,
) {
  const qc = useQueryClient();
  const queryKey = ['account-form', key];
  const query = useQuery({ queryKey, queryFn: ({ signal }) => load(signal), enabled: useIsFocused() });
  const [draft, setDraft] = useState<Partial<T>>({});
  const edits = query.data ? changed(draft, query.data) : {};
  const mutation = useMutation({
    mutationFn: () => save(edits, query.data!),
    onSuccess: (fresh) => {
      qc.setQueryData(queryKey, fresh);
      setDraft({});
      invalidateOwnProfile();
    },
  });
  return {
    query,
    value: query.data && ({ ...query.data, ...draft } as T),
    set: (patch: Partial<T>) => {
      mutation.reset();
      setDraft((d) => ({ ...d, ...patch }));
    },
    dirty: Object.keys(edits).length > 0,
    save: () => mutation.mutate(),
    saving: mutation.isPending,
    saved: mutation.isSuccess,
    error: mutation.error,
  };
}

/** Your profile changed (details, photos, signature): your member page reloads when it next shows. */
export function invalidateOwnProfile() {
  const id = db.user?.id;
  if (!id) return;
  void queryClient.invalidateQueries({ queryKey: ['member', id] });
  void queryClient.invalidateQueries({ queryKey: ['member-about', id] });
}

export type SettingsForm<T extends object> = ReturnType<typeof useSettingsForm<T>>;
