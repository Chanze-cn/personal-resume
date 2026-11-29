import { useState, type CSSProperties } from 'react';
import { FilePlus2, LayoutTemplate } from 'lucide-react';
import { api, type Draft, type Template } from './api';
import { Dialog, ErrorMessage } from './components';
import { useAction, useLocalizedText, useTranslate, useWorkspace } from './state';

export function CreateResumeDialog({
  templates,
  initial,
  dismiss,
  created,
}: {
  templates: Template[];
  initial?: Template;
  dismiss: () => void;
  created: (draft: Draft) => void;
}) {
  const t = useTranslate();
  const localized = useLocalizedText();
  const { id, language } = useWorkspace();
  const action = useAction();
  const [name, setName] = useState('');
  const [role, setRole] = useState('');
  const [selected, setSelected] = useState(initial?.id ?? '');
  const template = templates.find((item) => item.id === selected) ?? initial ?? templates[0];

  return (
    <Dialog
      title={t('New résumé')}
      description={t('Create a separate draft from your profile and tailor it to the role.')}
      onDismiss={() => {
        if (!action.pending) dismiss();
      }}
    >
      <form
        onSubmit={(event) => {
          event.preventDefault();
          if (!template || !name.trim() || action.pending) return;
          void action.run(async () =>
            created(
              await api<Draft>('/resumes', id, 'POST', {
                title: name.trim(),
                targetRole: role.trim(),
                templateId: template.id,
                locale: language,
              }),
            ),
          );
        }}
      >
        <fieldset disabled={action.pending} className="editor-lock dialog-body form-stack">
          <label>
            {t('Résumé name')}
            <input
              data-autofocus
              required
              maxLength={200}
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder={t('For example: Product Manager · Spring applications')}
            />
          </label>
          <label>
            {t('Target role (optional)')}
            <input maxLength={200} value={role} onChange={(event) => setRole(event.target.value)} />
          </label>
          {initial ? (
            <div
              className="chosen-template"
              style={
                { '--preview-accent': initial.definition.tokens.colors.primary } as CSSProperties
              }
            >
              <LayoutTemplate size={19} aria-hidden="true" />
              <div>
                <small>{t('Selected template')}</small>
                <strong>{localized(initial.nameZh, initial.nameEn)}</strong>
              </div>
            </div>
          ) : (
            <label>
              {t('Template')}
              <select
                value={template?.id ?? ''}
                onChange={(event) => setSelected(event.target.value)}
              >
                {!templates.length && <option value="">{t('Loading templates…')}</option>}
                {templates.map((item) => (
                  <option key={item.id} value={item.id}>
                    {localized(item.nameZh, item.nameEn)}
                  </option>
                ))}
              </select>
            </label>
          )}
          <ErrorMessage message={action.error} />
        </fieldset>
        <div className="dialog-actions">
          <button type="button" className="button" onClick={dismiss} disabled={action.pending}>
            {t('Cancel')}
          </button>
          <button className="button primary" disabled={action.pending || !template || !name.trim()}>
            <FilePlus2 size={16} />
            {t('Create résumé')}
          </button>
        </div>
      </form>
    </Dialog>
  );
}
