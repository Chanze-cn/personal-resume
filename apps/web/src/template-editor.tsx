import { useEffect, useMemo, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useParams } from 'react-router-dom';
import { Braces, Check, ChevronDown, Eye, FilePenLine, Paintbrush, Save } from 'lucide-react';
import CodeMirror from '@uiw/react-codemirror';
import { json as jsonLanguage } from '@codemirror/lang-json';
import { css } from '@codemirror/lang-css';
import { html } from '@codemirror/lang-html';
import {
  TemplateProtocolSchema,
  type ResumeData,
  type TemplateProtocol,
} from '@personal-resume/protocol';
import { api, type Profile, type Template, type WorkspaceTag } from './api';
import { ErrorMessage, Loading, Pill, Title } from './components';
import { Preview } from './ResumePreview';
import { Field, templateFields } from './forms';
import { useAction, useResource, useLocalizedText, useTranslate, useWorkspace } from './state';
import { GuideButton, TagFilter } from './TemplateTools';
import { templateFieldLint, templateIssues, templateJsonLint } from './template-lint';
import { TemplateQuickStyles } from './TemplateQuickStyles';
import { useEditorGuard } from './use-editor-guard';

export default function TemplateEditorPage() {
  const t = useTranslate();
  const localized = useLocalizedText();
  const { id, language } = useWorkspace();
  const params = useParams();
  const path = `/templates/${params.id}`;
  const resource = useResource<Template>(path);
  const profile = useResource<Profile>('/profile');
  const [sample, setSample] = useState(false);
  const demo = useResource<ResumeData>(`/profile/demo?locale=${language}`, sample);
  const tags = useResource<WorkspaceTag[]>('/tags');
  const client = useQueryClient();
  const action = useAction();
  const [tab, setTab] = useState<'visual' | 'code'>('visual');
  const [codeTab, setCodeTab] = useState<'json' | 'handlebars' | 'css'>('json');
  const [view, setView] = useState<'edit' | 'preview'>('edit');
  const [draft, setDraft] = useState<TemplateProtocol>();
  const [raw, setRaw] = useState<string>();
  const [lastValid, setLastValid] = useState<TemplateProtocol>();
  const definition = draft ?? resource.data?.definition;
  const data = sample ? demo.data : profile.data?.data;
  const issues = useMemo(() => (definition ? templateIssues(definition) : []), [definition]);
  const rawIssues = useMemo(() => {
    if (raw === undefined) return [];
    try {
      return templateIssues(JSON.parse(raw));
    } catch {
      return [{ path: [], message: t('Invalid JSON. Check the brackets and commas.') }];
    }
  }, [raw, language]);
  const dirty = !!draft || raw !== undefined;
  const invalid = !!issues.length || !!rawIssues.length;
  const previewTemplate = definition && !issues.length ? definition : lastValid;

  useEffect(() => {
    if (definition && !issues.length) setLastValid(definition);
  }, [definition, issues]);

  const save =
    definition && dirty && !invalid && !action.pending
      ? () =>
          void action.run(async () => {
            const updated = await api<Template>(path, id, 'PUT', {
              definition,
              tagIds: definition.meta.recommendedTags,
            });
            client.setQueryData([id, path], updated);
            setDraft(undefined);
            setRaw(undefined);
            await client.invalidateQueries({
              predicate: (query) =>
                query.queryKey[0] === id &&
                String(query.queryKey[1]).startsWith('/templates') &&
                query.queryKey[1] !== path,
            });
          })
      : undefined;
  useEditorGuard(dirty, save);

  if (resource.isPending || profile.isPending) return <Loading />;
  if (!definition || !resource.data)
    return <ErrorMessage message={resource.error?.message} retry={() => void resource.refetch()} />;

  const changePart = (key: keyof TemplateProtocol, value: unknown) => {
    setDraft({ ...definition, [key]: value });
    setRaw(undefined);
  };
  const activeCodeTab =
    definition.mode === 'declarative' && codeTab === 'handlebars' ? 'json' : codeTab;
  const error = (rawIssues.length ? rawIssues : issues)
    .map((issue) => [issue.path.join('.'), issue.message].filter(Boolean).join(' · '))
    .join('\n');
  const visualSections: { key: keyof TemplateProtocol; title: string; summary: string }[] = [
    { key: 'tokens', title: t('Colors and type'), summary: t('Colors, typography and spacing') },
    { key: 'page', title: t('Page setup'), summary: t('Paper, margins and pagination') },
    ...(definition.mode === 'declarative'
      ? [
          {
            key: 'declarative' as const,
            title: t('Layout and sections'),
            summary: t('Columns, headers and section order'),
          },
        ]
      : []),
  ];

  return (
    <>
      <Title
        title={localized(resource.data.nameZh, resource.data.nameEn)}
        description={t('Customize the layout and check changes in the live preview.')}
      >
        <GuideButton className="button" />
        <button
          className="button primary"
          disabled={!save}
          onClick={save}
          data-pin-mobile={dirty || action.pending || undefined}
          aria-keyshortcuts="Meta+S Control+S"
        >
          <Save size={17} />
          {action.pending ? t('Saving…') : t('Save template')}
        </button>
      </Title>
      <div className="editor-meta" role="status">
        <Pill tone="accent">
          {definition.mode === 'declarative' ? t('Declarative template') : 'HTML / CSS'}
        </Pill>
        {dirty ? (
          <span className="unsaved-text">{t('You have unsaved changes')}</span>
        ) : (
          resource.data.source !== 'system' && (
            <span className="saved-text">
              <Check size={15} />
              {t('Saved on this device')}
            </span>
          )
        )}
      </div>
      {resource.data.source === 'system' && (
        <div className="alert alert-info">
          {t('Saving creates a personal version. You can restore the system preset later.')}
        </div>
      )}
      <ErrorMessage message={action.error} />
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
      <div className="editor-split template-editor" data-view={view}>
        <section className="panel template-editor-controls">
          <div
            className="segmented template-editor-tabs"
            role="group"
            aria-label={t('Editor mode')}
          >
            <button
              className="button"
              type="button"
              aria-pressed={tab === 'visual'}
              disabled={!!rawIssues.length}
              onClick={() => setTab('visual')}
            >
              <Paintbrush size={17} />
              {t('Visual settings')}
            </button>
            <button
              className="button"
              type="button"
              aria-pressed={tab === 'code'}
              onClick={() => setTab('code')}
            >
              <Braces size={17} />
              {t('Code')}
            </button>
          </div>
          <ErrorMessage message={error} />
          {!!rawIssues.length && (
            <div className="invalid-code-actions">
              <button className="button button-small" onClick={() => setRaw(undefined)}>
                {t('Discard invalid JSON')}
              </button>
            </div>
          )}
          {tab === 'visual' ? (
            <fieldset disabled={action.pending} className="editor-lock template-visual">
              <TemplateQuickStyles definition={definition} change={changePart} />
              <details className="config-group">
                <summary>
                  <span>
                    <strong>{t('Template details')}</strong>
                    <small>{t('Name, description and tags')}</small>
                  </span>
                  <ChevronDown size={17} />
                </summary>
                <div className="config-content">
                  <div className="field-grid">
                    {(['nameZh', 'nameEn', 'descriptionZh', 'descriptionEn'] as const).map(
                      (key) => (
                        <Field
                          key={key}
                          name={key}
                          schema={templateFields.meta!.properties![key]!}
                          value={definition.meta[key]}
                          onChange={(value) =>
                            changePart('meta', { ...definition.meta, [key]: value })
                          }
                        />
                      ),
                    )}
                  </div>
                  <TagFilter
                    tags={tags.data ?? []}
                    selected={definition.meta.recommendedTags}
                    change={(recommendedTags) =>
                      changePart('meta', { ...definition.meta, recommendedTags })
                    }
                  />
                </div>
              </details>
              {visualSections.map(({ key, title, summary }) => (
                <details key={key} className="config-group">
                  <summary>
                    <span>
                      <strong>{title}</strong>
                      <small>{summary}</small>
                    </span>
                    <ChevronDown size={17} />
                  </summary>
                  <div className="config-content">
                    <Field
                      name={key}
                      schema={templateFields[key]!}
                      value={definition[key]}
                      onChange={(value) => changePart(key, value)}
                    />
                  </div>
                </details>
              ))}
            </fieldset>
          ) : (
            <div className="template-code">
              <div className="code-tabs" role="group" aria-label={t('Code files')}>
                <button
                  type="button"
                  className="button button-small"
                  aria-pressed={activeCodeTab === 'json'}
                  onClick={() => setCodeTab('json')}
                >
                  JSON
                </button>
                {definition.mode === 'custom-html' && (
                  <button
                    type="button"
                    className="button button-small"
                    aria-pressed={activeCodeTab === 'handlebars'}
                    disabled={!!rawIssues.length}
                    onClick={() => setCodeTab('handlebars')}
                  >
                    Handlebars
                  </button>
                )}
                <button
                  type="button"
                  className="button button-small"
                  aria-pressed={activeCodeTab === 'css'}
                  disabled={!!rawIssues.length}
                  onClick={() => setCodeTab('css')}
                >
                  CSS
                </button>
              </div>
              {activeCodeTab === 'json' && (
                <div className="code-field">
                  <h3>{t('Template JSON')}</h3>
                  <CodeMirror
                    value={raw ?? JSON.stringify(definition, null, 2)}
                    editable={!action.pending}
                    height="400px"
                    extensions={[jsonLanguage(), templateJsonLint]}
                    onChange={(value) => {
                      setRaw(value);
                      try {
                        const parsed = TemplateProtocolSchema.safeParse(JSON.parse(value));
                        if (parsed.success && !templateIssues(parsed.data).length)
                          setDraft(parsed.data);
                      } catch {
                        /* keep the last valid layout */
                      }
                    }}
                  />
                </div>
              )}
              {activeCodeTab === 'handlebars' && definition.customHtml && (
                <div className="code-field">
                  <h3>Handlebars</h3>
                  <CodeMirror
                    value={definition.customHtml.htmlTemplate}
                    height="400px"
                    editable={!action.pending}
                    extensions={[
                      html(),
                      templateFieldLint(['customHtml', 'htmlTemplate'], (htmlTemplate) =>
                        templateIssues({
                          ...definition,
                          customHtml: { ...definition.customHtml, htmlTemplate },
                        }),
                      ),
                    ]}
                    onChange={(htmlTemplate) =>
                      changePart('customHtml', { ...definition.customHtml, htmlTemplate })
                    }
                  />
                </div>
              )}
              {activeCodeTab === 'css' && (
                <>
                  {definition.mode === 'custom-html' && definition.customHtml && (
                    <div className="code-field">
                      <h3>{t('Template CSS')}</h3>
                      <CodeMirror
                        value={definition.customHtml.css}
                        height="280px"
                        editable={!action.pending}
                        extensions={[
                          css(),
                          templateFieldLint(['customHtml', 'css'], (css) =>
                            templateIssues({
                              ...definition,
                              customHtml: { ...definition.customHtml, css },
                            }),
                          ),
                        ]}
                        onChange={(value) =>
                          changePart('customHtml', { ...definition.customHtml, css: value })
                        }
                      />
                    </div>
                  )}
                  <div className="code-field">
                    <h3>{t('Additional CSS')}</h3>
                    <CodeMirror
                      value={definition.customCss ?? ''}
                      height="200px"
                      editable={!action.pending}
                      extensions={[
                        css(),
                        templateFieldLint(['customCss'], (customCss) =>
                          templateIssues({ ...definition, customCss }),
                        ),
                      ]}
                      onChange={(value) => changePart('customCss', value)}
                    />
                  </div>
                </>
              )}
            </div>
          )}
        </section>
        <div className="sticky-preview">
          {(sample ? demo.isPending : profile.isPending) && <Loading />}
          <ErrorMessage
            message={sample ? demo.error?.message : profile.error?.message}
            retry={() => void (sample ? demo.refetch() : profile.refetch())}
          />
          {data && previewTemplate && (
            <Preview
              data={data}
              template={previewTemplate}
              locale={language}
              controls={
                <select
                  aria-label={t('Preview content')}
                  value={sample ? 'sample' : 'profile'}
                  onChange={(event) => setSample(event.target.value === 'sample')}
                >
                  <option value="profile">{t('My profile')}</option>
                  <option value="sample">{t('Sample profile')}</option>
                </select>
              }
            />
          )}
        </div>
      </div>
    </>
  );
}
