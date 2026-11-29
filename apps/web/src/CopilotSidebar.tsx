import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { X } from 'lucide-react';
import {
  aiStatus,
  pendingProposalsPath,
  streamAiChat,
  type AiChatEvent,
  type AiProposal,
  type ChatMessage,
  type QuickAction,
} from './api';
import { ProposalCard } from './AiProposalsDrawer';
import { ErrorMessage, Loading, Pill } from './components';
import { useLocalizedText, useResource, useWorkspace } from './state';
import './styles/copilot.css';

type ProposalEvent = Extract<AiChatEvent, { event: 'proposal_created' }>['data'];
const actions = [
  ['elicit', '深度挖掘量化', 'Quantify accomplishments'],
  ['analyze-jd', 'JD 差距分析', 'Analyze job fit'],
  ['optimize-layout', '测页控一页', 'Measure one-page fit'],
  ['red-team-audit', '红队盲审', 'Run blind review'],
  ['interview-prep', 'STAR 面试题库', 'Prepare STAR interviews'],
] as const;

function InlineProposal({ event, unsaved }: { event: ProposalEvent; unsaved: boolean }) {
  const t = useLocalizedText();
  const proposed = useResource<AiProposal[]>(
    pendingProposalsPath(event.targetType, event.targetId),
  );
  const item = proposed.data?.find(({ id }) => id === event.proposalId);
  if (proposed.error) return <ErrorMessage message={proposed.error.message} />;
  if (proposed.isPending) return <Loading />;
  if (!item) return <p>{t('该提案已处理。', 'This proposal has been resolved.')}</p>;
  return <ProposalCard proposal={item} disabled={unsaved} />;
}

export default function CopilotSidebar({
  contextType,
  resumeId,
  unsaved,
  onClose,
}: {
  contextType: 'profile' | 'resume';
  resumeId?: string;
  unsaved: boolean;
  onClose: () => void;
}) {
  const user = useWorkspace((state) => state.id);
  const t = useLocalizedText();
  const query = useQueryClient();
  const status = useQuery({ queryKey: [user, '/ai/status'], queryFn: () => aiStatus(user) });
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [field, setField] = useState('');
  const [running, setRunning] = useState(false);
  const [error, setError] = useState('');
  const [progress, setProgress] = useState('');
  const [proposals, setProposals] = useState<ProposalEvent[]>([]);
  const request = useRef<AbortController>();
  useEffect(() => () => request.current?.abort(), []);
  const privacy = !status.data?.configured
    ? t('未配置模型', 'Model not configured')
    : status.data.localOffline
      ? t('本地离线 Ollama', 'Local Ollama')
      : t('云端 · PII 已脱敏', 'Cloud · PII redacted');

  async function send(content: string, quickAction?: QuickAction) {
    if (!status.data?.configured || request.current || !content.trim()) return;
    const abort = new AbortController();
    request.current = abort;
    setField('');
    setRunning(true);
    setError('');
    setProgress('');
    const next = [...messages, { role: 'user' as const, content: content.trim() }];
    setMessages(next);
    let text = '';
    try {
      await streamAiChat(
        user,
        { contextType, resumeId, messages: next.slice(-30), quickAction },
        abort.signal,
        ({ event, data }) => {
          if (abort.signal.aborted) return;
          if (event === 'text_delta') {
            text += data.delta;
            setMessages([...next, { role: 'assistant', content: text }]);
          } else if (event === 'tool_start') {
            setProgress(t('正在执行 ', 'Running ') + data.toolName);
          } else if (event === 'tool_result') {
            setProgress('');
          } else if (event === 'subagent_start') {
            setProgress(t('正在运行独立审阅', 'Running an independent review'));
          } else if (event === 'subagent_done') {
            setProgress('');
          } else if (event === 'proposal_created') {
            void query.invalidateQueries({
              queryKey: [user, pendingProposalsPath(data.targetType, data.targetId)],
            });
            setProposals((items) => [...items, data]);
          } else if (event === 'error') {
            setError(data.message);
          }
        },
      );
    } catch (error) {
      if (!abort.signal.aborted)
        setError(error instanceof Error ? error.message : 'AI_CHAT_FAILED');
    } finally {
      if (request.current === abort) {
        request.current = undefined;
        if (!abort.signal.aborted) setProgress('');
        setRunning(false);
      }
    }
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    void send(field);
  }

  return (
    <aside className="copilot-sidebar" aria-label="AI Copilot">
      <header>
        <div>
          <h2>AI Copilot</h2>
          {status.isPending ? <Loading /> : <Pill tone="accent">{privacy}</Pill>}
        </div>
        <button
          type="button"
          className="icon-button"
          aria-label={t('关闭 Copilot', 'Close Copilot')}
          onClick={onClose}
        >
          <X size={18} />
        </button>
      </header>
      <ErrorMessage message={status.error?.message || error} />
      <div className="copilot-shortcuts">
        {actions.map(([action, zh, en]) => (
          <button
            className="button button-small"
            type="button"
            key={action}
            disabled={
              running ||
              !status.data?.configured ||
              (contextType === 'profile' && action !== 'elicit')
            }
            onClick={() => void send(t(zh, en), action)}
          >
            {t(zh, en)}
          </button>
        ))}
      </div>
      <div className="copilot-history" role="log" aria-label={t('对话', 'Conversation')}>
        {messages.map(({ role, content }, index) => (
          <p key={index} data-role={role}>
            {content}
          </p>
        ))}
        {progress && <small role="status">{progress}</small>}
        {unsaved && proposals.length > 0 && (
          <small>
            {t('保存当前编辑后可采纳提案。', 'Save the current edits before applying a proposal.')}
          </small>
        )}
        {proposals.map((event) => (
          <InlineProposal key={event.proposalId} event={event} unsaved={unsaved} />
        ))}
      </div>
      <form onSubmit={submit}>
        <label htmlFor="copilot-message">{t('消息', 'Message')}</label>
        <textarea
          id="copilot-message"
          rows={3}
          value={field}
          maxLength={10_000}
          onChange={(event) => setField(event.target.value)}
          disabled={!status.data?.configured}
        />
        <div className="actions">
          {running ? (
            <button type="button" className="button" onClick={() => request.current?.abort()}>
              {t('停止', 'Stop')}
            </button>
          ) : (
            <button className="button primary" disabled={!field.trim() || !status.data?.configured}>
              {t('发送', 'Send')}
            </button>
          )}
        </div>
      </form>
    </aside>
  );
}
