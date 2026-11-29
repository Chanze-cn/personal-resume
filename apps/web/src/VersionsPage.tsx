import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  Clock3,
  CopyPlus,
  Download,
  FileJson,
  FilePenLine,
  GitCompareArrows,
  History,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import { labels } from '@personal-resume/protocol';
import { api, binary, download, type Difference, type Draft, type Version } from './api';
import {
  ConfirmationPrompt,
  EmptyState,
  ErrorMessage,
  Loading,
  Pill,
  Popover,
  Title,
  type Confirmation,
} from './components';
import { Preview } from './ResumePreview';
import { fieldLabel } from './forms';
import { useAction, useResource, useTranslate, useWorkspace } from './state';

function VersionDiff({ report }: { report?: Difference }) {
  const t = useTranslate();
  const language = useWorkspace((state) => state.language);
  if (!report) return null;
  const sectionLabels: Record<string, string> = labels[language];
  const chinese = language === 'zh-CN';
  const display = (value: unknown) =>
    value === undefined
      ? '—'
      : typeof value === 'string'
        ? value
        : typeof value === 'boolean'
          ? value
            ? t('Yes')
            : t('No')
          : JSON.stringify(value, null, 2);
  const title = (path: string) => {
    const [root, section, ...parts] = path.split('.');
    if (!section) return root === 'locale' ? t('Rendering language') : fieldLabel(path, chinese);
    const group =
      root === 'template'
        ? t('Template')
        : section === 'basics'
          ? t('Basics')
          : (sectionLabels[section] ?? fieldLabel(section, chinese));
    const key = parts.at(-1) ?? section;
    if (root === 'data' && key === section) return group;
    if (section === 'basics' && key === 'name') return `${group} · ${t('Full name')}`;
    return `${group} · ${key === '$order' ? t('Item order') : fieldLabel(key, chinese)}`;
  };
  if (!report.changes.length)
    return (
      <EmptyState icon={<GitCompareArrows size={26} />} title={t('These versions are identical')} />
    );
  return (
    <section className="panel diff-panel" aria-label={t('Version changes')}>
      <div className="diff-head">
        <strong>{t('Change details')}</strong>
        <span className="muted">
          {report.changes.length} {t('changes')}
        </span>
      </div>
      {report.changes.map((change) => (
        <div className="diff-row" key={change.path}>
          <header>
            <h3 title={change.path}>{title(change.path)}</h3>
            <Pill
              tone={
                change.kind === 'added'
                  ? 'success'
                  : change.kind === 'removed'
                    ? 'warning'
                    : 'accent'
              }
            >
              {change.kind === 'added'
                ? t('Added')
                : change.kind === 'removed'
                  ? t('Removed')
                  : t('Modified')}
            </Pill>
          </header>
          <div className="diff-values">
            <div className="diff-value previous">
              <span>{t('Comparison version')}</span>
              <pre className="diff-before">{display(change.before)}</pre>
            </div>
            <div className="diff-value current">
              <span>{t('Selected version')}</span>
              <pre className="diff-after">{display(change.after)}</pre>
            </div>
          </div>
        </div>
      ))}
    </section>
  );
}

export function VersionsPage() {
  const t = useTranslate();
  const { id, language } = useWorkspace();
  const { id: resumeId } = useParams();
  const draftPath = `/resumes/${resumeId}`;
  const path = draftPath + '/versions';
  const resume = useResource<Draft>(draftPath);
  const resource = useResource<Version[]>(path);
  const health = useResource<{ playwrightReady: boolean }>('/health');
  const [selected, setSelected] = useState('');
  const [from, setFrom] = useState('');
  const [confirmation, setConfirmation] = useState<Confirmation>();
  const client = useQueryClient();
  const action = useAction();
  const navigate = useNavigate();
  const versions = resource.data ?? [];
  const activeId = versions.some((item) => item.id === selected)
    ? selected
    : (versions[0]?.id ?? '');
  const snapshot = useResource<Version>(`/versions/${activeId}`, !!activeId);
  const diff = useResource<Difference>(
    `/versions/diff?${new URLSearchParams({ from, to: activeId })}`,
    !!from && !!activeId && from !== activeId,
  );
  const value = snapshot.data;
  const versionPath = `/versions/${activeId}`;
  const comparing = !!from && from !== activeId;

  function restore(mode: 'overwrite-draft' | 'create-new-draft') {
    void action.run(async () => {
      const draft = await api<Draft>(`${versionPath}/restore`, id, 'POST', { mode });
      client.setQueryData([id, `/resumes/${draft.id}`], draft);
      await client.invalidateQueries({ queryKey: [id, '/resumes'], exact: true });
      navigate(`/resumes/${draft.id}/studio`);
    });
  }

  return (
    <>
      <Title title={t('Version history')} description={resume.data?.title}>
        <Link className="button" to={draftPath + '/studio'}>
          <FilePenLine size={16} />
          {t('Continue editing')}
        </Link>
      </Title>
      <ErrorMessage message={action.error} />
      <ErrorMessage message={resource.error?.message} retry={() => void resource.refetch()} />
      {resource.isPending && <Loading />}
      {resource.data?.length === 0 && (
        <EmptyState
          icon={<History size={26} />}
          title={t('No published versions yet')}
          description={t('Publish in the studio to preview, compare, and export a snapshot here.')}
        >
          <Link to={draftPath + '/studio'} className="button primary">
            {t('Return to résumé studio')}
          </Link>
        </EmptyState>
      )}
      {!!versions.length && (
        <div className="version-grid">
          <aside className="panel versions-rail">
            <header>
              <History size={18} aria-hidden="true" />
              <h2>{t('Published versions')}</h2>
            </header>
            <ol className="timeline">
              {versions.map((version) => (
                <li key={version.id}>
                  <button
                    type="button"
                    aria-current={version.id === activeId || undefined}
                    onClick={() => {
                      setSelected(version.id);
                      if (from === version.id) setFrom('');
                    }}
                  >
                    <span className="version-number">v{version.versionNumber}</span>
                    <span className="timeline-copy">
                      <strong>{version.versionLabel}</strong>
                      <time dateTime={version.createdAt}>
                        {new Date(version.createdAt).toLocaleString(language)}
                      </time>
                    </span>
                  </button>
                </li>
              ))}
            </ol>
          </aside>
          <div className="version-detail">
            {snapshot.isPending && <Loading />}
            <ErrorMessage message={snapshot.error?.message} retry={() => void snapshot.refetch()} />
            {value && (
              <>
                <section className="panel version-overview">
                  <div className="version-overview-top">
                    <div className="version-title">
                      <Pill tone="accent">v{value.versionNumber}</Pill>
                      <h2>{value.versionLabel}</h2>
                    </div>
                    <div className="actions">
                      <button
                        className="button primary"
                        disabled={action.pending || health.data?.playwrightReady === false}
                        onClick={() =>
                          void action.run(async () =>
                            download(
                              await binary(`${versionPath}/export/pdf`, id, 'POST', {}),
                              `${value.versionLabel}.pdf`,
                            ),
                          )
                        }
                      >
                        <Download size={16} />
                        {t('Export PDF')}
                      </button>
                      <Popover label={t('Version actions')} iconOnly>
                        <button
                          className="menu-item"
                          disabled={action.pending}
                          onClick={() =>
                            void action.run(async () =>
                              download(
                                await binary(`${versionPath}/export/json`, id),
                                `${value.versionLabel}.json`,
                              ),
                            )
                          }
                        >
                          <FileJson size={16} />
                          {t('Export JSON')}
                        </button>
                        <button
                          className="menu-item"
                          disabled={action.pending}
                          onClick={() =>
                            setConfirmation({
                              title: t('Restore this snapshot to the draft?'),
                              description: t(
                                'The draft will use the content and layout of this version.',
                              ),
                              action: t('Restore draft'),
                              accept: () => restore('overwrite-draft'),
                            })
                          }
                        >
                          <RotateCcw size={16} />
                          {t('Restore draft')}
                        </button>
                        <button
                          className="menu-item"
                          disabled={action.pending}
                          onClick={() => restore('create-new-draft')}
                        >
                          <CopyPlus size={16} />
                          {t('Create draft from version')}
                        </button>
                        <button
                          className="menu-item danger-text"
                          disabled={action.pending}
                          onClick={() =>
                            setConfirmation({
                              title: t('Delete this snapshot?'),
                              description: t('This version cannot be recovered after deletion.'),
                              action: t('Delete version'),
                              danger: true,
                              accept: () =>
                                void action.run(async () => {
                                  await api(versionPath, id, 'DELETE');
                                  setFrom('');
                                  setSelected('');
                                  await Promise.all([
                                    client.invalidateQueries({ queryKey: [id, path] }),
                                    client.invalidateQueries({
                                      queryKey: [id, draftPath],
                                      exact: true,
                                    }),
                                    client.invalidateQueries({
                                      queryKey: [id, '/resumes'],
                                      exact: true,
                                    }),
                                  ]);
                                }),
                            })
                          }
                        >
                          <Trash2 size={16} />
                          {t('Delete version')}
                        </button>
                      </Popover>
                    </div>
                  </div>
                  <div className="version-metadata">
                    <span>
                      <Clock3 size={15} aria-hidden="true" />
                      <time dateTime={value.createdAt}>
                        {new Date(value.createdAt).toLocaleString(language)}
                      </time>
                    </span>
                    <span>{value.templateNameSnapshot}</span>
                    <span>{value.locale === 'zh-CN' ? '中文' : 'English'}</span>
                  </div>
                  {value.note && <p className="version-note">{value.note}</p>}
                  {versions.length > 1 && (
                    <label className="compare-picker">
                      <GitCompareArrows size={17} aria-hidden="true" />
                      <span>{t('Compare versions')}</span>
                      <select value={from} onChange={(event) => setFrom(event.target.value)}>
                        <option value="">{t('View snapshot')}</option>
                        {versions
                          .filter((item) => item.id !== activeId)
                          .map((item) => (
                            <option key={item.id} value={item.id}>
                              v{item.versionNumber} · {item.versionLabel}
                            </option>
                          ))}
                      </select>
                    </label>
                  )}
                </section>
                {comparing ? (
                  <>
                    {diff.isPending && <Loading />}
                    <ErrorMessage message={diff.error?.message} retry={() => void diff.refetch()} />
                    <VersionDiff report={diff.data} />
                  </>
                ) : (
                  <Preview
                    data={value.dataSnapshot}
                    template={value.templateSnapshot}
                    locale={value.locale}
                  />
                )}
              </>
            )}
          </div>
        </div>
      )}
      <ConfirmationPrompt confirmation={confirmation} dismiss={() => setConfirmation(undefined)} />
    </>
  );
}
