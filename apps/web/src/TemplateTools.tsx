import { useState } from 'react';
import {
  BookOpen,
  BriefcaseBusiness,
  Check,
  Copy,
  Palette,
  Plus,
  Signal,
  Tags,
  Trash2,
} from 'lucide-react';
import type { WorkspaceTag } from './api';
import { api } from './api';
import { ConfirmationPrompt, Dialog, ErrorMessage, Popover, type Confirmation } from './components';
import { useAction, useLocalizedText, useTranslate, useWorkspace } from './state';
import guide from '../../../docs/03-template-protocol-standard.md?raw';

export const templateExamples: unknown[] = [
  ...guide.matchAll(/```json\n(\{[\s\S]*?\n\})\n```/g),
].map((match) => JSON.parse(match[1]!));

export function ProtocolHelp({ dismiss }: { dismiss: () => void }) {
  const t = useTranslate();
  const action = useAction();
  const [copied, setCopied] = useState(false);
  const example = JSON.stringify(templateExamples[0], null, 2);
  const prompt = guide
    .slice(guide.indexOf('请严格按照 Personal Resume'))
    .split('> ```')[0]!
    .replace(/^> /gm, '')
    .trim();
  const copy = (value: string) =>
    void action.run(async () => {
      await navigator.clipboard.writeText(value);
      setCopied(true);
    });

  return (
    <Dialog title={t('Template protocol guide')} onDismiss={dismiss} wide>
      <div className="dialog-body form-stack">
        <div className="actions">
          <button className="button" onClick={() => copy(example)}>
            <Copy size={16} />
            {t('Copy JSON example')}
          </button>
          <button className="button" onClick={() => copy(prompt)}>
            <Copy size={16} />
            {t('Copy AI prompt')}
          </button>
          {copied && (
            <span className="saved-text" role="status">
              <Check size={16} />
              {t('Copied')}
            </span>
          )}
        </div>
        <ErrorMessage message={action.error} />
        <pre className="protocol-source">{guide}</pre>
      </div>
    </Dialog>
  );
}

export function GuideButton({ className = 'button button-quiet' }: { className?: string }) {
  const t = useTranslate();
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className={className} onClick={() => setOpen(true)}>
        <BookOpen size={16} />
        {t('Template protocol guide')}
      </button>
      {open && <ProtocolHelp dismiss={() => setOpen(false)} />}
    </>
  );
}

export function TagFilter({
  tags,
  selected,
  change,
}: {
  tags: WorkspaceTag[];
  selected: string[];
  change: (tags: string[]) => void;
}) {
  const t = useTranslate();
  const localized = useLocalizedText();
  const groups = [
    { id: 'role', label: t('Role'), Icon: BriefcaseBusiness },
    { id: 'style', label: t('Style'), Icon: Palette },
    { id: 'stage', label: t('Career stage'), Icon: Signal },
  ];
  return (
    <div className="tag-filter">
      {groups.map(({ id, label, Icon }) => {
        const choices = tags.filter((tag) => tag.category === id);
        const count = choices.filter((tag) => selected.includes(tag.id)).length;
        return (
          <Popover
            key={id}
            label={count ? `${label} · ${count}` : label}
            closeOnAction={false}
            align="start"
            icon={<Icon size={16} aria-hidden="true" />}
            className={`tag-popover${count ? ' filters-active' : ''}`}
          >
            <div className="tag-options">
              {choices.map((tag) => (
                <label key={tag.id} className="checkbox tag-option">
                  <input
                    type="checkbox"
                    checked={selected.includes(tag.id)}
                    onChange={(event) =>
                      change(
                        event.target.checked
                          ? [...selected, tag.id]
                          : selected.filter((item) => item !== tag.id),
                      )
                    }
                  />
                  {localized(tag.nameZh, tag.nameEn)}
                </label>
              ))}
              {!choices.length && <p className="muted">{t('No tags available')}</p>}
            </div>
          </Popover>
        );
      })}
    </div>
  );
}

export function TagManager({
  tags,
  change,
  dismiss,
}: {
  tags: WorkspaceTag[];
  change: (removed?: string) => Promise<void>;
  dismiss: () => void;
}) {
  const t = useTranslate();
  const localized = useLocalizedText();
  const id = useWorkspace((state) => state.id);
  const action = useAction();
  const [confirmation, setConfirmation] = useState<Confirmation>();
  const personal = tags.filter((tag) => tag.source === 'user');
  return (
    <>
      <Dialog
        title={t('Manage custom tags')}
        description={t('Organize templates with your own role, style or career-stage tags.')}
        onDismiss={() => {
          if (!action.pending) dismiss();
        }}
      >
        <div className="dialog-body form-stack">
          <form
            className="form-stack"
            onSubmit={(event) => {
              event.preventDefault();
              const form = event.currentTarget;
              const values = Object.fromEntries(new FormData(form));
              void action.run(async () => {
                await api('/tags', id, 'POST', values);
                form.reset();
                await change();
              });
            }}
          >
            <div className="field-grid">
              <label>
                {t('Chinese name')}
                <input name="nameZh" required maxLength={80} />
              </label>
              <label>
                {t('English name')}
                <input name="nameEn" required maxLength={80} />
              </label>
              <label>
                {t('Category')}
                <select name="category">
                  <option value="role">{t('Role')}</option>
                  <option value="style">{t('Style')}</option>
                  <option value="stage">{t('Career stage')}</option>
                </select>
              </label>
              <label>
                {t('Color')}
                <input name="color" type="color" defaultValue="#5744d2" />
              </label>
            </div>
            <button className="button primary fit" disabled={action.pending}>
              <Plus size={16} />
              {t('Add tag')}
            </button>
          </form>
          <ErrorMessage message={action.error} />
          <div className="managed-tags">
            {personal.length ? (
              personal.map((tag) => (
                <div key={tag.id}>
                  <Tags size={16} aria-hidden="true" />
                  <strong>{localized(tag.nameZh, tag.nameEn)}</strong>
                  <button
                    className="icon-button button-quiet remove-item"
                    disabled={action.pending}
                    type="button"
                    aria-label={`${t('Delete tag')} · ${localized(tag.nameZh, tag.nameEn)}`}
                    onClick={() =>
                      setConfirmation({
                        title: t('Delete this tag?'),
                        description: t('The tag will also be removed from its templates.'),
                        action: t('Delete tag'),
                        danger: true,
                        accept: () =>
                          void action.run(async () => {
                            await api(`/tags/${encodeURIComponent(tag.id)}`, id, 'DELETE');
                            await change(tag.id);
                          }),
                      })
                    }
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              ))
            ) : (
              <p className="muted">{t('No custom tags yet')}</p>
            )}
          </div>
        </div>
        <div className="dialog-actions">
          <button type="button" className="button" disabled={action.pending} onClick={dismiss}>
            {t('Done')}
          </button>
        </div>
      </Dialog>
      <ConfirmationPrompt confirmation={confirmation} dismiss={() => setConfirmation(undefined)} />
    </>
  );
}
