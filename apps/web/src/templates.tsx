import { useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate } from 'react-router-dom';
import {
  Braces,
  Copy,
  Eye,
  FilePenLine,
  LayoutTemplate,
  Plus,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Tags,
  Trash2,
  X,
} from 'lucide-react';
import {
  TemplateProtocolSchema,
  type ResumeData,
  type TemplateProtocol,
} from '@personal-resume/protocol';
import { api, type Draft, type Template, type WorkspaceTag } from './api';
import {
  ConfirmationPrompt,
  Dialog,
  EmptyState,
  ErrorMessage,
  ImportFile,
  Loading,
  Pill,
  Popover,
  Title,
  type Confirmation,
} from './components';
import { Preview } from './ResumePreview';
import type { MessageKey } from './i18n';
import { CreateResumeDialog } from './CreateResumeDialog';
import { GuideButton, TagFilter, TagManager, templateExamples } from './TemplateTools';
import { useAction, useResource, useLocalizedText, useTranslate, useWorkspace } from './state';

const presetDescriptions: Record<string, MessageKey> = {
  'tech-modern-clean':
    'A compact single column that highlights your tech stack and measurable results.',
  'tech-sidebar-pro':
    'A dark sidebar for skills, with room for experience and projects in the main column.',
  'product-executive':
    'A full-width banner and two columns for leadership experience and project outcomes.',
  'creative-editorial': 'Editorial spacing and a narrow label column for creative portfolios.',
  'finance-classic-ats':
    'A classic single column for finance, consulting and international applications.',
  'academic-campus-fresh':
    'Education, research and projects come first for graduate and academic applications.',
};

export function TemplatesPage() {
  const t = useTranslate();
  const localized = useLocalizedText();
  const { id, language } = useWorkspace();
  const client = useQueryClient();
  const navigate = useNavigate();
  const action = useAction();
  const tagList = useResource<WorkspaceTag[]>('/tags');
  const demo = useResource<ResumeData>(`/profile/demo?locale=${language}`);
  const [tags, setTags] = useState<string[]>([]);
  const [match, setMatch] = useState('any');
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');
  const [source, setSource] = useState('all');
  const [mode, setMode] = useState('');
  const [creating, setCreating] = useState(false);
  const [managingTags, setManagingTags] = useState(false);
  const [preview, setPreview] = useState<Template>();
  const [createFrom, setCreateFrom] = useState<Template>();
  const [confirmation, setConfirmation] = useState<Confirmation>();
  const path =
    '/templates?' + new URLSearchParams({ tags: tags.join(','), match, q: query, source, mode });
  const templates = useResource<Template[]>(path);
  const byId = new Map(tagList.data?.map((tag) => [tag.id, tag]));

  useEffect(() => {
    const timer = window.setTimeout(() => setQuery(search.trim()), 180);
    return () => clearTimeout(timer);
  }, [search]);

  const refresh = () =>
    client.invalidateQueries({
      predicate: (query) =>
        query.queryKey[0] === id && String(query.queryKey[1]).startsWith('/templates'),
    });

  function createTemplate(definition: unknown) {
    return action.run(async () => {
      const template = await api<Template>('/templates', id, 'POST', { definition });
      await refresh();
      setCreating(false);
      navigate(`/templates/${template.id}/edit`);
    });
  }

  function startTemplate(mode: TemplateProtocol['mode']) {
    const example = templateExamples
      .map((input) => TemplateProtocolSchema.parse(input))
      .find((item) => item.mode === mode);
    if (example)
      void createTemplate({
        ...example,
        meta: {
          ...example.meta,
          nameZh: '未命名模板',
          nameEn: 'Untitled template',
          recommendedTags: [],
        },
      });
  }

  function startResume(draft: Draft) {
    void client.invalidateQueries({ queryKey: [id, '/resumes'] });
    navigate(`/resumes/${draft.id}/studio`);
  }

  function clearFilters() {
    setSearch('');
    setQuery('');
    setTags([]);
    setMode('');
    setSource('all');
    setMatch('any');
  }

  function describe(template: Template) {
    const preset = presetDescriptions[template.id];
    return template.source === 'system' && preset
      ? t(preset)
      : localized(template.descriptionZh, template.descriptionEn);
  }

  const filtersActive = !!search || tags.length > 0 || !!mode || source !== 'all';
  return (
    <>
      <Title
        title={t('Template library')}
        description={t('Preview the layout and choose a template that fits your target role.')}
      >
        <ImportFile
          title={t('Import template')}
          onRead={(definition) => void createTemplate(definition)}
        />
        <button className="button primary" onClick={() => setCreating(true)}>
          <Plus size={18} />
          {t('New template')}
        </button>
      </Title>
      <section className="gallery-toolbar" aria-label={t('Filter templates')}>
        <div className="gallery-toolbar-main">
          <label className="search-field">
            <Search size={18} aria-hidden="true" />
            <input
              type="search"
              aria-label={t('Search templates')}
              placeholder={t('Search by name or style')}
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </label>
          <TagFilter tags={tagList.data ?? []} selected={tags} change={setTags} />
          <Popover
            label={t('More filters')}
            icon={<SlidersHorizontal size={16} />}
            closeOnAction={false}
            className={`extra-filters${mode || source !== 'all' ? ' filters-active' : ''}`}
          >
            <div className="form-stack">
              <label>
                {t('Template source')}
                <select value={source} onChange={(event) => setSource(event.target.value)}>
                  <option value="all">{t('All sources')}</option>
                  <option value="system">{t('System presets')}</option>
                  <option value="user">{t('Personal templates')}</option>
                </select>
              </label>
              <label>
                {t('Template mode')}
                <select value={mode} onChange={(event) => setMode(event.target.value)}>
                  <option value="">{t('All modes')}</option>
                  <option value="declarative">{t('Declarative')}</option>
                  <option value="custom-html">HTML / CSS</option>
                </select>
              </label>
            </div>
          </Popover>
        </div>
        {filtersActive && (
          <div className="active-filters">
            {tags.map((tag) => {
              const detail = byId.get(tag);
              return (
                <button
                  className="filter-chip"
                  key={tag}
                  onClick={() => setTags(tags.filter((item) => item !== tag))}
                >
                  {detail ? localized(detail.nameZh, detail.nameEn) : tag}
                  <X size={14} aria-hidden="true" />
                </button>
              );
            })}
            {tags.length >= 2 && (
              <select
                aria-label={t('Tag matching')}
                value={match}
                onChange={(event) => setMatch(event.target.value)}
              >
                <option value="any">{t('Match any tag')}</option>
                <option value="all">{t('Match all tags')}</option>
              </select>
            )}
            <button className="button button-quiet button-small" onClick={clearFilters}>
              {t('Clear filters')}
            </button>
          </div>
        )}
      </section>
      <div className="gallery-meta">
        <span className="muted" aria-live="polite">
          {templates.data ? `${templates.data.length} ${t('templates')}` : ''}
        </span>
        <div className="actions">
          <button
            type="button"
            className="button button-quiet button-small"
            onClick={() => setManagingTags(true)}
          >
            <Tags size={16} />
            {t('Manage tags')}
          </button>
          <GuideButton className="button button-quiet button-small" />
        </div>
      </div>
      <ErrorMessage message={!creating ? action.error : undefined} />
      <ErrorMessage message={templates.error?.message} retry={() => void templates.refetch()} />
      <ErrorMessage
        message={tagList.error?.message || demo.error?.message}
        retry={() => {
          void tagList.refetch();
          void demo.refetch();
        }}
      />
      {templates.isPending && <Loading />}
      {templates.data?.length === 0 && (
        <EmptyState
          icon={<LayoutTemplate size={25} />}
          title={t('No matching templates')}
          description={t('Try another search or remove a filter.')}
        >
          <button className="button" onClick={clearFilters}>
            {t('Clear filters')}
          </button>
        </EmptyState>
      )}

      <div className="template-grid">
        {templates.data?.map((template) => (
          <article className="template-card" key={template.id}>
            <div className="template-cover">
              {demo.data ? (
                <Preview
                  data={demo.data}
                  template={template.definition}
                  locale={language}
                  miniature
                />
              ) : (
                <div className="mini-preview mini-placeholder" aria-hidden="true">
                  <LayoutTemplate size={34} />
                </div>
              )}
              <button
                className="button button-small preview-template-button"
                type="button"
                disabled={!demo.data}
                onClick={() => setPreview(template)}
                aria-label={`${t('Preview template')} · ${localized(template.nameZh, template.nameEn)}`}
              >
                <Eye size={15} />
                {t('Preview')}
              </button>
            </div>
            <div className="template-card-body">
              <div className="template-card-title">
                <h2>{localized(template.nameZh, template.nameEn)}</h2>
                <Pill tone={template.source === 'system' ? 'neutral' : 'accent'}>
                  {template.source === 'system'
                    ? t('Preset')
                    : template.source === 'user-override'
                      ? t('Customized')
                      : t('Custom')}
                </Pill>
              </div>
              <p>{describe(template)}</p>
              <div className="template-card-tags">
                {template.tagIds.slice(0, 2).map((key) => {
                  const tag = byId.get(key);
                  return tag && <span key={key}>{localized(tag.nameZh, tag.nameEn)}</span>;
                })}
              </div>
            </div>
            <footer className="template-card-footer">
              <button className="button button-tinted" onClick={() => setCreateFrom(template)}>
                <Plus size={16} />
                {t('Use template')}
              </button>
              <Link className="button button-quiet" to={`/templates/${template.id}/edit`}>
                <FilePenLine size={16} />
                {t('Customize')}
              </Link>
              <Popover label={t('Template actions')} iconOnly>
                <button
                  className="menu-item"
                  disabled={action.pending}
                  onClick={() =>
                    void action.run(async () => {
                      const copy = await api<Template>(
                        `/templates/${template.id}/fork`,
                        id,
                        'POST',
                        {},
                      );
                      await refresh();
                      navigate(`/templates/${copy.id}/edit`);
                    })
                  }
                >
                  <Copy size={16} />
                  {t('Clone template')}
                </button>
                {template.canResetToPreset && (
                  <button
                    className="menu-item"
                    disabled={action.pending}
                    onClick={() =>
                      setConfirmation({
                        title: t('Restore the system preset?'),
                        description: t(
                          'Your customization will be removed and linked drafts will use the preset.',
                        ),
                        action: t('Reset preset'),
                        accept: () =>
                          void action.run(async () => {
                            await api(`/templates/${template.id}/reset`, id, 'POST', {});
                            await refresh();
                          }),
                      })
                    }
                  >
                    <RotateCcw size={16} />
                    {t('Reset preset')}
                  </button>
                )}
                {template.canDelete && (
                  <button
                    className="menu-item danger-text"
                    disabled={action.pending}
                    onClick={() =>
                      setConfirmation({
                        title: t('Delete this custom template?'),
                        description: t('This template cannot be recovered after deletion.'),
                        action: t('Delete template'),
                        danger: true,
                        accept: () =>
                          void action.run(async () => {
                            await api(`/templates/${template.id}`, id, 'DELETE');
                            await refresh();
                          }),
                      })
                    }
                  >
                    <Trash2 size={16} />
                    {t('Delete template')}
                  </button>
                )}
              </Popover>
            </footer>
          </article>
        ))}
      </div>
      {creating && (
        <Dialog
          title={t('New template')}
          description={t('Choose a starting format and refine it in the template editor.')}
          onDismiss={() => {
            if (!action.pending) setCreating(false);
          }}
        >
          <div className="dialog-body form-stack">
            <button
              className="option-card"
              disabled={action.pending}
              onClick={() => startTemplate('declarative')}
            >
              <span className="section-emblem">
                <LayoutTemplate size={21} />
              </span>
              <span>
                <strong>{t('Create declarative template')}</strong>
                <small>{t('Adjust colors, typography and layout with visual controls.')}</small>
              </span>
            </button>
            <button
              className="option-card"
              disabled={action.pending}
              onClick={() => startTemplate('custom-html')}
            >
              <span className="section-emblem">
                <Braces size={21} />
              </span>
              <span>
                <strong>{t('Create HTML template')}</strong>
                <small>{t('Build a layout with Handlebars and CSS.')}</small>
              </span>
            </button>
            <ErrorMessage message={action.error} />
          </div>
        </Dialog>
      )}
      {preview && demo.data && (
        <Dialog
          title={localized(preview.nameZh, preview.nameEn)}
          onDismiss={() => setPreview(undefined)}
          wide
        >
          <div className="dialog-body">
            <Preview data={demo.data} template={preview.definition} locale={language} />
          </div>
          <div className="dialog-actions">
            <Link className="button" to={`/templates/${preview.id}/edit`}>
              {t('Customize')}
            </Link>
            <button
              className="button primary"
              onClick={() => {
                setCreateFrom(preview);
                setPreview(undefined);
              }}
            >
              {t('Use template')}
            </button>
          </div>
        </Dialog>
      )}
      {createFrom && (
        <CreateResumeDialog
          templates={[createFrom]}
          initial={createFrom}
          dismiss={() => setCreateFrom(undefined)}
          created={startResume}
        />
      )}
      {managingTags && (
        <TagManager
          tags={tagList.data ?? []}
          dismiss={() => setManagingTags(false)}
          change={async (removed) => {
            if (removed) setTags((current) => current.filter((item) => item !== removed));
            await Promise.all([refresh(), client.invalidateQueries({ queryKey: [id, '/tags'] })]);
          }}
        />
      )}
      <ConfirmationPrompt confirmation={confirmation} dismiss={() => setConfirmation(undefined)} />
    </>
  );
}
