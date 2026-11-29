import { TargetJdEditor } from './TargetJdEditor';
import { lazy, Suspense, useRef, useState, type CSSProperties, type FormEvent } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Link, useParams } from 'react-router-dom';
import {
  Check,
  Download,
  Eye,
  FileJson,
  FilePenLine,
  History,
  LayoutTemplate,
  ListChecks,
  Printer,
  RefreshCw,
  Save,
  Send,
  SlidersHorizontal,
} from 'lucide-react';
import { builtInSections, labels, type Locale, type ResumeData } from '@personal-resume/protocol';
import {
  api,
  binary,
  download,
  pendingProposalsPath,
  saveJson,
  type AiProposal,
  type Draft,
  type Profile,
  type Template,
  type Version,
  type WorkspaceTag,
} from './api';
import {
  ConfirmationPrompt,
  Dialog,
  EmptyState,
  ErrorMessage,
  Loading,
  Pill,
  Popover,
  Title,
  type Confirmation,
} from './components';
import { Preview } from './ResumePreview';
import { ChoiceCheck } from './forms';
import { ResumeFields } from './ResumeFields';
import { AvatarEditor } from './profile';
import { TagFilter } from './TemplateTools';
import { useAction, useResource, useLocalizedText, useTranslate, useWorkspace } from './state';
import { useEditorGuard } from './use-editor-guard';

const AiProposalsDrawer = lazy(() => import('./AiProposalsDrawer'));
const CopilotSidebar = lazy(() => import('./CopilotSidebar'));

export function StudioPage() {
  const { id: resumeId } = useParams();
  const { id, language } = useWorkspace();
  const t = useTranslate();
  const localized = useLocalizedText();
  const path = `/resumes/${resumeId}`;
  const resource = useResource<Draft>(path);
  const proposals = useResource<AiProposal[]>(
    pendingProposalsPath('resume', resumeId ?? ''),
    !!resumeId,
  );
  const [showProposals, setShowProposals] = useState(false);
  const [tab, setTab] = useState<'content' | 'template' | 'settings'>('content');
  const [view, setView] = useState<'edit' | 'preview'>('edit');
  const [tags, setTags] = useState<string[]>([]);
  const [dialog, setDialog] = useState<'sync' | 'publish'>();
  const tagList = useResource<WorkspaceTag[]>('/tags', tab === 'template');
  const templates = useResource<Template[]>(
    '/templates?' + new URLSearchParams({ tags: tags.join(',') }),
    tab === 'template',
  );
  const profile = useResource<Profile>('/profile', dialog === 'sync');
  const health = useResource<{ playwrightReady: boolean }>('/health');
  const client = useQueryClient();
  const [showCopilot, setShowCopilot] = useState(false);
  const action = useAction();
  const [draft, setDraft] = useState<Draft>();
  const [guides, setGuides] = useState(false);
  const [templateChoice, setTemplateChoice] = useState<string>();
  const [feedback, setFeedback] = useState('');
  const [syncKeys, setSyncKeys] = useState<string[]>([]);
  const [label, setLabel] = useState('');
  const [note, setNote] = useState('');
  const [confirmation, setConfirmation] = useState<Confirmation>();
  const print = useRef<HTMLIFrameElement>(null);
  const value = draft ?? resource.data;

  async function save(current: Draft) {
    const next = await api<Draft>(path, id, 'PUT', {
      data: current.data,
      locale: current.locale,
      title: current.title,
      targetRole: current.targetRole,
      templateId: templateChoice,
      includePageNumbers: current.includePageNumbers,
    });
    client.setQueryData([id, path], next);
    setDraft(undefined);
    setTemplateChoice(undefined);
    await client.invalidateQueries({ queryKey: [id, '/resumes'], exact: true });
    return next;
  }

  const saveEdits =
    draft && !action.pending
      ? () =>
          void action.run(async () => {
            await save(draft);
            setFeedback(t('Draft saved'));
          })
      : undefined;
  useEditorGuard(!!draft, saveEdits);

  if (resource.isPending) return <Loading />;
  if (!value)
    return <ErrorMessage message={resource.error?.message} retry={() => void resource.refetch()} />;

  const pages = value.includePageNumbers ?? value.template.page.pagination.showPageNumbers;
  const customSections = new Map(
    [...value.data.customSections, ...(profile.data?.data.customSections ?? [])].map((section) => [
      `custom:${section.id}`,
      section.title,
    ]),
  );
  const sections = ['basics', ...builtInSections, ...customSections.keys()];
  const tabs = [
    { id: 'content', label: t('Content'), Icon: ListChecks },
    { id: 'template', label: t('Change template'), Icon: LayoutTemplate },
    { id: 'settings', label: t('Language and page'), Icon: SlidersHorizontal },
  ] as const;

  function change(data: ResumeData) {
    setFeedback('');
    setDraft((current) => ({ ...(current ?? value!), data }));
  }

  function openDialog(next: typeof dialog) {
    action.clearError();
    setDialog(next);
  }

  function sync(strategy: 'merge-sections' | 'overwrite-all') {
    if (!value) return;
    void action.run(async () => {
      if (draft) await save(value);
      const next = await api<Draft>(`${path}/sync-profile`, id, 'POST', {
        strategy,
        sections: syncKeys,
      });
      client.setQueryData([id, path], next);
      setDraft(undefined);
      setSyncKeys([]);
      await client.invalidateQueries({ queryKey: [id, '/resumes'], exact: true });
      setFeedback(t('Profile synced'));
      setDialog(undefined);
    });
  }

  function publish(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!value) return;
    void action.run(async () => {
      if (draft) await save(value);
      const version = await api<Version>(`${path}/versions`, id, 'POST', {
        versionLabel: label.trim(),
        note: note.trim(),
        includePageNumbers: pages,
      });
      client.setQueryData<Draft>(
        [id, path],
        (current) => current && { ...current, versionCount: current.versionCount + 1 },
      );
      await Promise.all([
        client.invalidateQueries({ queryKey: [id, `${path}/versions`] }),
        client.invalidateQueries({ queryKey: [id, '/resumes'], exact: true }),
      ]);
      setLabel('');
      setNote('');
      setDialog(undefined);
      setFeedback(`${t('Published version')} v${version.versionNumber}`);
    });
  }

  return (
    <>
      <Title
        title={value.title.trim() || t('New résumé')}
        description={value.targetRole || undefined}
      >
        <button
          className="button"
          disabled={!saveEdits}
          onClick={saveEdits}
          data-pin-mobile={!!draft || action.pending || undefined}
          aria-keyshortcuts="Meta+S Control+S"
        >
          <Save size={17} />
          {t('Save draft')}
        </button>
        <button
          className="button primary"
          disabled={action.pending || health.data?.playwrightReady === false}
          onClick={() =>
            void action.run(async () => {
              if (draft) await save(value);
              download(
                await binary(`${path}/export/pdf`, id, 'POST', { includePageNumbers: pages }),
                value.title + '.pdf',
              );
            })
          }
        >
          <Download size={17} />
          {t('Export PDF')}
        </button>
        <Popover label={t('More actions')} iconOnly>
          <button
            className="menu-item"
            onClick={() => {
              setView('preview');
              requestAnimationFrame(() =>
                requestAnimationFrame(() => print.current?.contentWindow?.print()),
              );
            }}
          >
            <Printer size={17} />
            {t('Print résumé')}
          </button>
          <button
            className="menu-item"
            onClick={() =>
              saveJson(
                {
                  data: value.data,
                  template: value.template,
                  locale: value.locale,
                  includePageNumbers: pages,
                },
                value.title + '.json',
              )
            }
          >
            <FileJson size={17} />
            {t('Export JSON')}
          </button>
        </Popover>
        <button
          className="button"
          type="button"
          aria-expanded={showCopilot}
          onClick={() => setShowCopilot((open) => !open)}
        >
          AI Copilot
        </button>
      </Title>
      {showCopilot && (
        <Suspense fallback={<Loading />}>
          <CopilotSidebar
            contextType="resume"
            resumeId={value.id}
            unsaved={!!draft}
            onClose={() => setShowCopilot(false)}
          />
        </Suspense>
      )}

      <div className="studio-status">
        <div className="editor-meta" role="status">
          <Pill tone="accent">
            <LayoutTemplate size={14} />
            {localized(value.template.meta.nameZh, value.template.meta.nameEn)}
          </Pill>
          <span className={draft ? 'unsaved-text' : 'saved-text'}>
            {!draft && <Check size={15} aria-hidden="true" />}
            {draft ? t('You have unsaved changes') : feedback || t('Draft saved')}
          </span>
        </div>
        <div className="actions">
          <button
            className="button button-quiet button-small"
            onClick={() => setShowProposals(true)}
          >
            {localized('待审提案', 'Pending proposals')} ({proposals.data?.length ?? 0})
          </button>
          <Link className="button button-quiet button-small" to={`${path}/versions`}>
            <History size={16} />
            {t('Version history')}
          </Link>
          <button
            className="button button-tinted button-small"
            disabled={action.pending}
            onClick={() => openDialog('publish')}
          >
            <Send size={16} />
            {t('Publish version')}
          </button>
        </div>
      </div>
      <TargetJdEditor key={value.id} resumeId={value.id} />
      {showProposals && (
        <Suspense fallback={<Loading />}>
          <AiProposalsDrawer
            resumeId={value.id}
            unsaved={!!draft}
            onClose={() => setShowProposals(false)}
          />
        </Suspense>
      )}
      {health.data?.playwrightReady === false && (
        <p className="alert alert-info">{t('Save as PDF through Print résumé in More actions.')}</p>
      )}
      {!dialog && <ErrorMessage message={action.error} />}
      <div className="studio-view-switch segmented" role="group" aria-label={t('Studio view')}>
        <button className="button" aria-pressed={view === 'edit'} onClick={() => setView('edit')}>
          <FilePenLine size={16} />
          {t('Edit')}
        </button>
        <button
          className="button"
          aria-pressed={view === 'preview'}
          onClick={() => setView('preview')}
        >
          <Eye size={16} />
          {t('Preview')}
        </button>
      </div>

      <div className="editor-split studio" data-view={view}>
        <div className="studio-controls">
          <header className="panel studio-panel-bar">
            <div className="segmented" role="group" aria-label={t('Editor mode')}>
              {tabs.map(({ id, label, Icon }) => (
                <button
                  key={id}
                  className="button"
                  type="button"
                  aria-pressed={tab === id}
                  onClick={() => setTab(id)}
                >
                  <Icon size={16} />
                  {label}
                </button>
              ))}
            </div>
            {tab === 'content' && (
              <div className="studio-sync-row">
                <span className="muted">
                  {value.isProfileOutdated
                    ? t('Profile updates are available')
                    : t('Edits here apply to this résumé')}
                </span>
                <button
                  className="button button-quiet button-small"
                  disabled={action.pending}
                  onClick={() => openDialog('sync')}
                >
                  <RefreshCw size={15} />
                  {t('Sync profile')}
                </button>
              </div>
            )}
          </header>
          <div hidden={tab !== 'content'}>
            <fieldset disabled={action.pending} className="editor-lock">
              <ResumeFields
                compact
                data={value.data}
                change={change}
                avatar={
                  <AvatarEditor
                    name={value.data.basics.name}
                    avatar={value.data.basics.avatar}
                    change={(avatar) =>
                      change({ ...value.data, basics: { ...value.data.basics, avatar } })
                    }
                  />
                }
              />
            </fieldset>
          </div>
          {tab === 'template' && (
            <section className="panel section-panel">
              <h2>{t('Choose a layout')}</h2>
              <TagFilter tags={tagList.data ?? []} selected={tags} change={setTags} />
              {templates.isPending && <Loading />}
              <ErrorMessage
                message={templates.error?.message || tagList.error?.message}
                retry={() => {
                  void templates.refetch();
                  void tagList.refetch();
                }}
              />
              {templates.data?.length === 0 && (
                <EmptyState icon={<LayoutTemplate size={22} />} title={t('No matching templates')}>
                  <button className="button" onClick={() => setTags([])}>
                    {t('Clear filters')}
                  </button>
                </EmptyState>
              )}
              <div className="template-choices">
                {templates.data?.map((template) => (
                  <button
                    type="button"
                    className="option-card template-option"
                    disabled={action.pending}
                    key={template.id}
                    aria-pressed={template.id === value.templateId}
                    onClick={() => {
                      setFeedback('');
                      setTemplateChoice(template.id);
                      setDraft({
                        ...value,
                        templateId: template.id,
                        template: template.definition,
                      });
                    }}
                  >
                    <span
                      className="template-swatch"
                      style={
                        {
                          '--preview-accent': template.definition.tokens.colors.primary,
                        } as CSSProperties
                      }
                    >
                      <LayoutTemplate size={18} aria-hidden="true" />
                    </span>
                    <strong>{localized(template.nameZh, template.nameEn)}</strong>
                    <ChoiceCheck checked={template.id === value.templateId} />
                  </button>
                ))}
              </div>
            </section>
          )}
          {tab === 'settings' && (
            <section className="panel section-panel">
              <h2>{t('Document settings')}</h2>
              <fieldset className="editor-lock form-stack" disabled={action.pending}>
                <div className="field-grid">
                  <label>
                    {t('Résumé name')}
                    <input
                      maxLength={200}
                      value={value.title}
                      onChange={(event) => setDraft({ ...value, title: event.target.value })}
                    />
                  </label>
                  <label>
                    {t('Target role')}
                    <input
                      maxLength={200}
                      value={value.targetRole}
                      onChange={(event) => setDraft({ ...value, targetRole: event.target.value })}
                    />
                  </label>
                </div>
                <label>
                  {t('Rendering language')}
                  <select
                    value={value.locale}
                    onChange={(event) => {
                      const locale = event.target.value as Locale;
                      setDraft({ ...value, locale, data: { ...value.data, locale } });
                    }}
                  >
                    <option value="zh-CN">中文</option>
                    <option value="en-US">English</option>
                  </select>
                </label>
                <div className="display-options">
                  <label className="checkbox setting-row">
                    <span>{t('Page break guides')}</span>
                    <input
                      type="checkbox"
                      checked={guides}
                      onChange={(event) => setGuides(event.target.checked)}
                    />
                  </label>
                  <label className="checkbox setting-row">
                    <span>{t('Page numbers')}</span>
                    <input
                      type="checkbox"
                      checked={pages}
                      onChange={(event) =>
                        setDraft({ ...value, includePageNumbers: event.target.checked })
                      }
                    />
                  </label>
                  {value.includePageNumbers != null && (
                    <button
                      type="button"
                      className="button button-quiet button-small"
                      onClick={() => setDraft({ ...value, includePageNumbers: null })}
                    >
                      {t('Use template page numbering')}
                    </button>
                  )}
                </div>
              </fieldset>
            </section>
          )}
        </div>
        <div className="studio-preview sticky-preview">
          <Preview
            data={value.data}
            template={value.template}
            locale={value.locale}
            guides={guides}
            pageNumbers={pages}
            printRef={print}
          />
        </div>
      </div>

      {dialog === 'sync' && (
        <Dialog
          title={t('Sync profile')}
          description={t('Select sections to update. The rest of the draft stays as it is.')}
          onDismiss={() => {
            if (!action.pending) setDialog(undefined);
          }}
        >
          <div className="dialog-body form-stack">
            {profile.isPending && <Loading />}
            <ErrorMessage message={profile.error?.message} retry={() => void profile.refetch()} />
            {profile.data && (
              <div className="sync-options">
                {sections.map((key) => (
                  <label className="checkbox" key={key}>
                    <input
                      type="checkbox"
                      disabled={action.pending}
                      checked={syncKeys.includes(key)}
                      onChange={(event) =>
                        setSyncKeys(
                          event.target.checked
                            ? [...syncKeys, key]
                            : syncKeys.filter((item) => item !== key),
                        )
                      }
                    />
                    {(labels[language] as Record<string, string>)[key] ??
                      customSections.get(key) ??
                      t('Basics')}
                  </label>
                ))}
              </div>
            )}
            <ErrorMessage message={action.error} />
          </div>
          <div className="dialog-actions sync-actions">
            <button
              className="button button-quiet danger-text"
              disabled={!profile.data || action.pending}
              onClick={() =>
                setConfirmation({
                  title: t('Replace all draft content?'),
                  description: t(
                    'All content in this résumé will be replaced by the current profile.',
                  ),
                  action: t('Replace all'),
                  danger: true,
                  accept: () => sync('overwrite-all'),
                })
              }
            >
              {t('Replace all')}
            </button>
            <button
              className="button primary"
              disabled={!profile.data || !syncKeys.length || action.pending}
              onClick={() => sync('merge-sections')}
            >
              {t('Sync selected sections')}
            </button>
          </div>
        </Dialog>
      )}
      {dialog === 'publish' && (
        <Dialog
          title={t('Publish version')}
          description={t(
            'Keep a snapshot of the current content and layout for comparison or re-export.',
          )}
          onDismiss={() => {
            if (!action.pending) setDialog(undefined);
          }}
        >
          <form onSubmit={publish}>
            <fieldset className="editor-lock dialog-body form-stack" disabled={action.pending}>
              <label>
                {t('Version label')}
                <input
                  data-autofocus
                  maxLength={200}
                  value={label}
                  placeholder={t('For example: First application')}
                  onChange={(event) => setLabel(event.target.value)}
                />
              </label>
              <label>
                {t('Release note')}
                <textarea
                  maxLength={1000}
                  rows={3}
                  value={note}
                  onChange={(event) => setNote(event.target.value)}
                />
              </label>
              <ErrorMessage message={action.error} />
            </fieldset>
            <div className="dialog-actions">
              <button
                type="button"
                className="button"
                disabled={action.pending}
                onClick={() => setDialog(undefined)}
              >
                {t('Cancel')}
              </button>
              <button className="button primary" disabled={action.pending}>
                <Send size={16} />
                {t('Confirm publication')}
              </button>
            </div>
          </form>
        </Dialog>
      )}
      <ConfirmationPrompt confirmation={confirmation} dismiss={() => setConfirmation(undefined)} />
    </>
  );
}
