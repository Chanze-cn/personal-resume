import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate } from 'react-router-dom';
import {
  CalendarDays,
  Copy,
  FilePenLine,
  Files,
  History,
  LayoutTemplate,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import { api, type Draft, type Template } from './api';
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
import { CreateResumeDialog } from './CreateResumeDialog';
import { useAction, useResource, useTranslate, useWorkspace } from './state';

export function ResumesPage() {
  const t = useTranslate();
  const { id, language } = useWorkspace();
  const drafts = useResource<Draft[]>('/resumes');
  const templates = useResource<Template[]>('/templates');
  const client = useQueryClient();
  const navigate = useNavigate();
  const action = useAction();
  const [creating, setCreating] = useState(false);
  const [search, setSearch] = useState('');
  const [confirmation, setConfirmation] = useState<Confirmation>();
  const keyword = search.trim().toLocaleLowerCase(language);
  const results = drafts.data?.filter((draft) =>
    [draft.title, draft.targetRole, draft.templateName].some((value) =>
      value.toLocaleLowerCase(language).includes(keyword),
    ),
  );

  function open(draft: Draft) {
    void client.invalidateQueries({ queryKey: [id, '/resumes'] });
    navigate(`/resumes/${draft.id}/studio`);
  }

  return (
    <>
      <Title
        title={t('My résumés')}
        description={t('Manage drafts, layouts and published versions for each role.')}
      >
        <Link className="button" to="/templates">
          <LayoutTemplate size={17} />
          {t('Browse templates')}
        </Link>
        <button className="button primary" onClick={() => setCreating(true)}>
          <Plus size={18} />
          {t('New résumé')}
        </button>
      </Title>
      <ErrorMessage message={action.error} />
      <ErrorMessage message={drafts.error?.message} retry={() => void drafts.refetch()} />
      <ErrorMessage message={templates.error?.message} retry={() => void templates.refetch()} />
      {drafts.isPending && <Loading />}
      {drafts.data?.length === 0 && (
        <EmptyState
          icon={<Files size={26} />}
          title={t('No résumés yet')}
          description={t('Start with your profile and tailor the first draft to a role.')}
        >
          <button className="button primary" onClick={() => setCreating(true)}>
            <Plus size={17} />
            {t('Create your first résumé')}
          </button>
        </EmptyState>
      )}
      {!!drafts.data?.length && (
        <div className="list-toolbar">
          <span className="muted" aria-live="polite">
            {results?.length} {t('résumés')}
          </span>
          <label className="search-field">
            <Search size={17} aria-hidden="true" />
            <input
              type="search"
              aria-label={t('Search résumés')}
              value={search}
              placeholder={t('Search by name or target role')}
              onChange={(event) => setSearch(event.target.value)}
            />
          </label>
        </div>
      )}
      {drafts.data?.length !== 0 && results?.length === 0 && (
        <EmptyState icon={<Search size={24} />} title={t('No résumés found')}>
          <button className="button" onClick={() => setSearch('')}>
            {t('Clear search')}
          </button>
        </EmptyState>
      )}

      <div className="draft-grid">
        {results?.map((draft) => (
          <article className="draft-card" key={draft.id}>
            <header className="draft-card-top">
              <span className="section-emblem">
                <FilePenLine size={22} aria-hidden="true" />
              </span>
              <div className="draft-chip-row">
                {draft.isProfileOutdated && <Pill tone="warning">{t('Profile updated')}</Pill>}
                <Pill>{draft.locale === 'zh-CN' ? '中文' : 'English'}</Pill>
              </div>
              <Popover label={t('Résumé actions')} iconOnly>
                <Link className="menu-item" to={`/resumes/${draft.id}/versions`}>
                  <History size={16} />
                  {t('Version history')}
                </Link>
                <button
                  className="menu-item"
                  disabled={action.pending}
                  onClick={() =>
                    void action.run(async () => {
                      open(
                        await api<Draft>('/resumes', id, 'POST', {
                          title: `${draft.title} · ${t('Copy')}`.slice(0, 200),
                          targetRole: draft.targetRole,
                          fromDraftId: draft.id,
                        }),
                      );
                    })
                  }
                >
                  <Copy size={16} />
                  {t('Duplicate résumé')}
                </button>
                <button
                  className="menu-item danger-text"
                  disabled={action.pending}
                  onClick={() =>
                    setConfirmation({
                      title: t('Delete this résumé?'),
                      description: t(
                        'The draft and all of its published versions will be permanently deleted.',
                      ),
                      action: t('Delete résumé'),
                      danger: true,
                      accept: () =>
                        void action.run(async () => {
                          await api(`/resumes/${draft.id}`, id, 'DELETE');
                          await client.invalidateQueries({ queryKey: [id, '/resumes'] });
                        }),
                    })
                  }
                >
                  <Trash2 size={16} />
                  {t('Delete résumé')}
                </button>
              </Popover>
            </header>
            <div className="draft-card-body">
              <h2>
                <Link to={`/resumes/${draft.id}/studio`}>{draft.title}</Link>
              </h2>
              {draft.targetRole && <p>{draft.targetRole}</p>}
              <div className="draft-template">
                <LayoutTemplate size={16} aria-hidden="true" />
                {draft.templateName}
              </div>
            </div>
            <footer className="draft-card-footer">
              <div className="draft-date">
                <CalendarDays size={15} aria-hidden="true" />
                <time dateTime={draft.updatedAt}>
                  {new Date(draft.updatedAt).toLocaleDateString(language)}
                </time>
              </div>
              <Link
                className="button button-quiet button-small"
                to={`/resumes/${draft.id}/versions`}
              >
                <History size={15} />
                {draft.versionCount} {t('versions')}
              </Link>
              <Link
                className="button button-tinted button-small"
                to={`/resumes/${draft.id}/studio`}
              >
                {t('Edit')}
              </Link>
            </footer>
          </article>
        ))}
      </div>

      {creating && (
        <CreateResumeDialog
          templates={templates.data ?? []}
          dismiss={() => setCreating(false)}
          created={(draft) => {
            setCreating(false);
            open(draft);
          }}
        />
      )}
      <ConfirmationPrompt confirmation={confirmation} dismiss={() => setConfirmation(undefined)} />
    </>
  );
}
