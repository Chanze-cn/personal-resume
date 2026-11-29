import { create } from 'zustand';
import { useQuery } from '@tanstack/react-query';
import { useRef, useState } from 'react';
import type { Locale } from '@personal-resume/protocol';
import { api } from './api';
import { useTranslation } from 'react-i18next';
import i18n, { type MessageKey } from './i18n';

export const useWorkspace = create<{
  id: string;
  language: Locale;
  dirty: boolean;
  setDirty: (dirty: boolean) => void;
  select: (id: string, language?: Locale) => void;
  setLanguage: (language: Locale) => void;
}>((set) => ({
  dirty: false,
  setDirty(dirty) {
    set({ dirty });
  },
  id: localStorage.getItem('activeUserId') ?? '',
  language: localStorage.getItem('interfaceLocale') === 'en-US' ? 'en-US' : 'zh-CN',
  select(id, language) {
    localStorage.setItem('activeUserId', id);
    if (language) localStorage.setItem('interfaceLocale', language);
    set((state) => ({ id, language: language ?? state.language }));
  },
  setLanguage(language) {
    localStorage.setItem('interfaceLocale', language);
    set({ language });
  },
}));

export function useTranslate(): (message: MessageKey) => string {
  const locale = useWorkspace((state) => state.language);
  const { t } = useTranslation('translation', { i18n, lng: locale });
  return (message) => t(message, { defaultValue: message });
}

export function useLocalizedText(): (chinese: string, english: string) => string {
  const locale = useWorkspace((state) => state.language);
  return (chinese, english) => (locale === 'zh-CN' ? chinese : english);
}

export function useResource<T>(path: string, enabled = true) {
  const id = useWorkspace((state) => state.id);
  return useQuery({
    queryKey: [id, path],
    queryFn: () => api<T>(path, id),
    enabled: !!id && enabled,
  });
}

export function useAction() {
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);
  const busy = useRef(false);
  async function run<T>(action: () => Promise<T>) {
    if (busy.current) return;
    busy.current = true;
    setPending(true);
    setError('');
    try {
      return await action();
    } catch (error) {
      setError(error instanceof Error ? error.message : String(error));
    } finally {
      busy.current = false;
      setPending(false);
    }
  }
  return { run, error, pending, clearError: () => setError('') };
}
