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

async function request(
  path: string,
  id?: string,
  method = 'GET',
  data?: unknown,
  signal?: AbortSignal,
) {
  const headers = new Headers();
  if (id) headers.set('X-User-Id', id);
  if (data !== undefined && !(data instanceof FormData))
    headers.set('Content-Type', 'application/json');
  const response = await fetch('/api/v1' + path, {
    method,
    headers,
    signal,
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

export interface TargetJd {
  id: string;
  resumeId: string;
  companyName: string;
  roleTitle: string;
  rawText: string;
  parsedJson: Partial<
    Record<'mustHaveSkills' | 'niceToHaveSkills' | 'implicitPainPoints' | 'skillClusters', string[]>
  >;
  createdAt: string;
  updatedAt: string;
}
export interface AiProposal {
  id: string;
  targetType: 'profile' | 'resume' | 'template';
  targetId: string;
  baseHash: string;
  patch: Record<string, unknown>;
  diff: Difference['changes'];
  rationale: string;
  status: 'pending' | 'applied' | 'rejected';
  createdAt: string;
  resolvedAt: string | null;
}
export const pendingProposalsPath = (targetType: AiProposal['targetType'], targetId: string) =>
  '/proposals?' + new URLSearchParams({ targetType, targetId, status: 'pending' });
export interface EvidenceNote {
  id: string;
  relatedSection: string;
  relatedItemId: string | null;
  factSummary: string;
  metricSource: string;
  verifiedByUser: boolean;
  createdAt: string;
}
export interface ParsedDocument {
  format: 'pdf' | 'docx' | 'md' | 'txt';
  charCount: number;
  truncated: boolean;
  paragraphs: string[];
  rawText: string;
}

export interface AiStatus {
  configured: boolean;
  provider: string;
  model: string;
  localOffline: boolean;
  piiRedaction: boolean;
}
export type ChatMessage = { role: 'user' | 'assistant'; content: string };
export type QuickAction =
  'elicit' | 'analyze-jd' | 'optimize-layout' | 'red-team-audit' | 'interview-prep';
type ChatInput = {
  contextType: 'profile' | 'resume';
  resumeId?: string;
  messages: ChatMessage[];
  quickAction?: QuickAction;
};
export type AiChatEvent =
  | { event: 'session_meta'; data: Omit<AiStatus, 'configured'> }
  | { event: 'text_delta'; data: { delta: string } }
  | { event: 'tool_start' | 'tool_result'; data: { toolName: string; summary: string } }
  | { event: 'subagent_start' | 'subagent_done'; data: { agent: string } }
  | {
      event: 'proposal_created';
      data: {
        proposalId: string;
        targetType: AiProposal['targetType'];
        targetId: string;
        rationale: string;
        diffCount: number;
      };
    }
  | { event: 'error'; data: { code: string; message: string } }
  | { event: 'done'; data: { stepsUsed: number } };

export function aiStatus(id: string) {
  return api<AiStatus>('/ai/status', id);
}

export async function streamAiChat(
  id: string,
  input: ChatInput,
  signal: AbortSignal,
  receive: (event: AiChatEvent) => void,
) {
  const response = await request('/ai/chat', id, 'POST', input, signal);
  const { readAiChat } = await import('./ai-chat-stream');
  await readAiChat(response, signal, receive);
}
