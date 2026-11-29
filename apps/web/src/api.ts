import type { Locale, ResumeData, Tag, TemplateProtocol } from '@personal-resume/protocol';

export interface User {
  id: string;
  displayName: string;
  preferredLocale: Locale;
  avatarColor: string;
}
export interface Profile {
  revision: number;
  updatedAt: string;
  data: ResumeData;
}
export interface Archive {
  id: string;
  profileRevision: number;
  note: string;
  createdAt: string;
}
export interface Template {
  id: string;
  nameZh: string;
  nameEn: string;
  descriptionZh: string;
  descriptionEn: string;
  definition: TemplateProtocol;
  tagIds: string[];
  mode: TemplateProtocol['mode'];
  source: 'system' | 'user-override' | 'user-custom';
  canResetToPreset: boolean;
  canDelete: boolean;
}
export interface Draft {
  id: string;
  title: string;
  targetRole: string;
  locale: Locale;
  templateId: string;
  templateName: string;
  versionCount: number;
  includePageNumbers: boolean | null;
  isProfileOutdated: boolean;
  updatedAt: string;
  data: ResumeData;
  template: TemplateProtocol;
}
export interface Version {
  id: string;
  resumeId: string;
  versionNumber: number;
  versionLabel: string;
  locale: Locale;
  templateNameSnapshot: string;
  note: string;
  createdAt: string;
  dataSnapshot: ResumeData;
  templateSnapshot: TemplateProtocol;
}
export interface Difference {
  changes: {
    path: string;
    kind: 'added' | 'removed' | 'changed';
    before?: unknown;
    after?: unknown;
  }[];
}
export type WorkspaceTag = Tag & { source: 'system' | 'user' };

async function request(path: string, id?: string, method = 'GET', data?: unknown) {
  const headers = new Headers();
  if (id) headers.set('X-User-Id', id);
  if (data !== undefined && !(data instanceof FormData))
    headers.set('Content-Type', 'application/json');
  const response = await fetch('/api/v1' + path, {
    method,
    headers,
    body: data instanceof FormData ? data : data !== undefined ? JSON.stringify(data) : undefined,
  });
  if (!response.ok) {
    const result = await response.json().catch(() => null);
    const details = result?.error?.details;
    throw new Error(
      details?.length
        ? details
            .map(
              (issue: { path: (string | number)[]; message: string }) =>
                `${issue.path.join('.')} · ${issue.message}`,
            )
            .join('\n')
        : (result?.error?.code ?? response.statusText),
    );
  }
  return response;
}

export async function api<T>(
  path: string,
  id?: string,
  method = 'GET',
  data?: unknown,
): Promise<T> {
  return (await (await request(path, id, method, data)).json()).data as T;
}

export async function binary(path: string, id: string, method = 'GET', data?: unknown) {
  return (await request(path, id, method, data)).blob();
}
export function download(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export const saveJson = (input: unknown, filename: string) =>
  download(new Blob([JSON.stringify(input, null, 2)], { type: 'application/json' }), filename);
