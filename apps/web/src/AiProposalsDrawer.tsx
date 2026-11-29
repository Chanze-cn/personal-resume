import { useQueryClient } from '@tanstack/react-query';
import { api, pendingProposalsPath, type AiProposal } from './api';
import { Dialog, ErrorMessage, Loading } from './components';
import { useAction, useLocalizedText, useResource, useWorkspace } from './state';

function display(value: unknown) {
  return typeof value === 'string' ? value : JSON.stringify(value, null, 2);
}

export function ProposalCard({ proposal, disabled }: { proposal: AiProposal; disabled?: boolean }) {
  const t = useLocalizedText();
  const id = useWorkspace((state) => state.id);
  const client = useQueryClient();
  const action = useAction();
  const settle = (operation: 'apply' | 'reject') =>
    void action.run(async () => {
      await api('/proposals/' + proposal.id + '/' + operation, id, 'POST', {});
      await client.invalidateQueries({ queryKey: [id] });
    });
  return (
    <article className="card">
      {proposal.rationale && <p>{proposal.rationale}</p>}
      {proposal.diff.map((change) => (
        <section key={change.path} className="diff-entry" data-kind={change.kind}>
          <h3>{change.path}</h3>
          <div className="diff-grid">
            {change.kind !== 'added' && <pre className="diff-before">{display(change.before)}</pre>}
            {change.kind !== 'removed' && <pre className="diff-after">{display(change.after)}</pre>}
          </div>
        </section>
      ))}
      <ErrorMessage
        message={
          action.error === 'PROPOSAL_STALE'
            ? t('草稿已更新，此提案已过期。', 'The draft has changed and this proposal is stale.')
            : action.error
        }
      />
      <div className="actions">
        <button
          className="button primary"
          disabled={disabled || action.pending}
          onClick={() => settle('apply')}
        >
          {t('采纳', 'Apply')}
        </button>
        <button className="button" disabled={action.pending} onClick={() => settle('reject')}>
          {t('拒绝', 'Reject')}
        </button>
      </div>
    </article>
  );
}

export default function AiProposalsDrawer({
  resumeId,
  onClose,
  unsaved,
}: {
  resumeId: string;
  onClose: () => void;
  unsaved: boolean;
}) {
  const t = useLocalizedText();
  const proposals = useResource<AiProposal[]>(pendingProposalsPath('resume', resumeId));
  return (
    <Dialog title={t('待审提案', 'Pending proposals')} onDismiss={onClose}>
      {unsaved && (
        <p>{t('保存草稿后可采纳提案。', 'Save the draft before applying a proposal.')}</p>
      )}
      {proposals.isPending && <Loading />}
      <ErrorMessage message={proposals.error?.message} />
      {proposals.data?.length === 0 && <p>{t('暂无待审提案。', 'No pending proposals.')}</p>}
      {proposals.data?.map((proposal) => (
        <ProposalCard key={proposal.id} proposal={proposal} disabled={unsaved} />
      ))}
    </Dialog>
  );
}
