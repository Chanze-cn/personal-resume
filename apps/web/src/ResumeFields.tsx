import { useState, type ReactNode } from 'react';
import {
  Award,
  BookOpen,
  BriefcaseBusiness,
  ChevronDown,
  ContactRound,
  Eye,
  EyeOff,
  FolderKanban,
  GraduationCap,
  Languages,
  Layers3,
  ListTree,
  Medal,
  Plus,
  Settings2,
  Sparkles,
  TextQuote,
  type LucideIcon,
} from 'lucide-react';
import { arrayMove } from '@dnd-kit/sortable';
import { builtInSections, labels, type ResumeData } from '@personal-resume/protocol';
import { ConfirmationPrompt, Dialog, type Confirmation } from './components';
import { Field, customFields, resumeFields } from './forms';
import { SortableItem, SortableList } from './Sortable';
import { useTranslate, useWorkspace } from './state';

const sectionIcons: Record<string, LucideIcon> = {
  basics: ContactRound,
  summary: TextQuote,
  work: BriefcaseBusiness,
  projects: FolderKanban,
  education: GraduationCap,
  skills: Sparkles,
  certifications: Award,
  awards: Medal,
  languages: Languages,
  publications: BookOpen,
};

function BasicsFields({ data, change }: { data: ResumeData; change: (data: ResumeData) => void }) {
  const t = useTranslate();
  const render = (key: keyof ResumeData['basics']) => (
    <Field
      key={key}
      name={key}
      label={key === 'name' ? t('Full name') : undefined}
      schema={resumeFields.basics!.properties![key]!}
      value={data.basics[key]}
      onChange={(value) => change({ ...data, basics: { ...data.basics, [key]: value } })}
    />
  );
  return (
    <div className="basics-form">
      <section className="form-section">
        <h3>{t('Identity and contact')}</h3>
        <div className="field-grid basics-grid">
          {(['name', 'headline', 'email', 'phone', 'location', 'website'] as const).map(render)}
        </div>
      </section>
      <details className="disclosure form-disclosure">
        <summary>
          {t('More personal details')}
          <ChevronDown size={16} />
        </summary>
        <div className="field-grid basics-grid">
          {(['yearsOfExperience', 'jobStatus', 'expectedSalary', 'birthDate'] as const).map(render)}
        </div>
      </details>
      <details className="disclosure form-disclosure">
        <summary>
          {t('Social links and custom fields')}
          <ChevronDown size={16} />
        </summary>
        <div className="form-stack">
          {render('links')}
          {render('customFields')}
        </div>
      </details>
    </div>
  );
}

export function ResumeFields({
  data,
  change,
  avatar,
  compact = false,
}: {
  data: ResumeData;
  change: (data: ResumeData) => void;
  avatar?: ReactNode;
  compact?: boolean;
}) {
  const locale = useWorkspace((state) => state.language);
  const t = useTranslate();
  const [selected, setSelected] = useState('basics');
  const [ordering, setOrdering] = useState(false);
  const [adding, setAdding] = useState(false);
  const [customType, setCustomType] = useState<keyof typeof customFields>('timeline');
  const [customTitle, setCustomTitle] = useState('');
  const [confirmation, setConfirmation] = useState<Confirmation>();
  const keys = [
    ...new Set([
      ...data.sectionOrder,
      ...builtInSections,
      ...data.customSections.map((section) => 'custom:' + section.id),
    ]),
  ].filter(
    (key) =>
      !key.startsWith('custom:') ||
      data.customSections.some((section) => 'custom:' + section.id === key),
  );
  const active = keys.includes(selected) ? selected : 'basics';
  const custom = data.customSections.find((section) => 'custom:' + section.id === active);
  const title = (key: string) =>
    key === 'basics'
      ? t('Basics')
      : data.sectionMeta[key]?.title ||
        (labels[locale] as Record<string, string>)[key] ||
        data.customSections.find((section) => 'custom:' + section.id === key)?.title ||
        key;
  const visible = (key: string) =>
    data.sectionMeta[key]?.visible !== false &&
    data.customSections.find((section) => 'custom:' + section.id === key)?.visible !== false;
  const activeIcon = sectionIcons[active] ?? Layers3;
  const ActiveIcon = activeIcon;

  function choose(key: string) {
    setSelected(key);
    setOrdering(false);
  }

  function toggle(key: string) {
    const show = !visible(key);
    change({
      ...data,
      customSections: data.customSections.map((section) =>
        'custom:' + section.id === key ? { ...section, visible: show } : section,
      ),
      sectionMeta: { ...data.sectionMeta, [key]: { ...data.sectionMeta[key], visible: show } },
    });
  }

  function addSection() {
    const id = crypto.randomUUID();
    const key = 'custom:' + id;
    change({
      ...data,
      sectionOrder: [...keys, key],
      customSections: [
        ...data.customSections,
        {
          id,
          title: customTitle.trim(),
          type: customType,
          visible: true,
          [customFields[customType]]: customType === 'richtext' ? '' : [],
        },
      ],
    });
    setSelected(key);
    setCustomTitle('');
    setAdding(false);
    setOrdering(false);
  }

  const moduleList = () => (
    <>
      <nav className="section-menu" aria-label={t('Resume sections')}>
        <div className={`section-row basics-row${active === 'basics' ? ' is-current' : ''}`}>
          <button
            type="button"
            className="section-link"
            aria-current={active === 'basics' || undefined}
            onClick={() => choose('basics')}
          >
            <ContactRound size={17} />
            <span>{title('basics')}</span>
          </button>
        </div>
        <SortableList
          ids={keys}
          move={(from, to) => change({ ...data, sectionOrder: arrayMove(keys, from, to) })}
        >
          {keys.map((key) => {
            const Icon = sectionIcons[key] ?? Layers3;
            const show = visible(key);
            return (
              <SortableItem
                key={key}
                id={key}
                className={`section-row${active === key ? ' is-current' : ''}`}
              >
                <button
                  type="button"
                  className="section-link"
                  aria-current={active === key || undefined}
                  onClick={() => choose(key)}
                >
                  <Icon size={16} strokeWidth={1.8} />
                  <span>{title(key)}</span>
                </button>
                <button
                  type="button"
                  className={`icon-button visibility-button${show ? '' : ' is-hidden'}`}
                  aria-pressed={show}
                  aria-label={`${t('Show in résumé')} · ${title(key)}`}
                  title={show ? t('Hide in résumé') : t('Show in résumé')}
                  onClick={() => toggle(key)}
                >
                  {show ? <Eye size={15} /> : <EyeOff size={15} />}
                </button>
              </SortableItem>
            );
          })}
        </SortableList>
      </nav>
      <button
        type="button"
        className="button button-quiet new-section"
        onClick={() => {
          setOrdering(false);
          setAdding(true);
        }}
      >
        <Plus size={16} />
        {t('Add custom section')}
      </button>
    </>
  );

  return (
    <div className={`resume-fields${compact ? ' resume-fields-compact' : ''}`}>
      {!compact && (
        <aside className="section-rail">
          <div className="section-rail-heading">
            <h2>{t('Profile sections')}</h2>
            <ListTree size={17} aria-hidden="true" />
          </div>
          {moduleList()}
        </aside>
      )}
      <section className="section-editor" aria-label={title(active)}>
        <div className="compact-section-nav">
          <label className="sr-only" htmlFor={compact ? 'studio-section' : 'profile-section'}>
            {t('Edit section')}
          </label>
          <select
            id={compact ? 'studio-section' : 'profile-section'}
            value={active}
            onChange={(event) => choose(event.target.value)}
          >
            {['basics', ...keys].map((key) => (
              <option key={key} value={key}>
                {title(key)}
              </option>
            ))}
          </select>
          <button
            type="button"
            className="button icon-button"
            aria-label={t('Manage sections')}
            title={t('Manage sections')}
            onClick={() => setOrdering(true)}
          >
            <Settings2 size={18} />
          </button>
        </div>
        <header className="section-editor-heading" data-custom={custom ? true : undefined}>
          <span className="section-emblem">
            <ActiveIcon size={20} strokeWidth={1.8} aria-hidden="true" />
          </span>
          <div>
            <h2>{title(active)}</h2>
            {active === 'basics' && <p>{t('Used in the résumé header and contact details.')}</p>}
          </div>
          {custom && (
            <button
              type="button"
              className="button button-quiet"
              onClick={() =>
                setConfirmation({
                  title: t('Remove this custom section?'),
                  description: t('The section and its contents will be removed from this edit.'),
                  action: t('Remove section'),
                  danger: true,
                  accept: () => {
                    const sectionMeta = { ...data.sectionMeta };
                    delete sectionMeta[active];
                    change({
                      ...data,
                      sectionMeta,
                      customSections: data.customSections.filter((item) => item.id !== custom.id),
                      sectionOrder: keys.filter((key) => key !== active),
                    });
                    setSelected('basics');
                  },
                })
              }
            >
              {t('Remove section')}
            </button>
          )}
        </header>
        <div className="section-editor-body">
          {active === 'basics' ? (
            <>
              {avatar}
              <BasicsFields data={data} change={change} />
            </>
          ) : (
            <>
              {!custom && (
                <details className="disclosure section-title-disclosure">
                  <summary>
                    {t('Section title')}
                    <ChevronDown size={16} />
                  </summary>
                  <label>
                    {t('Custom section title')}
                    <input
                      maxLength={80}
                      value={data.sectionMeta[active]?.title ?? ''}
                      placeholder={title(active)}
                      onChange={(event) =>
                        change({
                          ...data,
                          sectionMeta: {
                            ...data.sectionMeta,
                            [active]: {
                              visible: data.sectionMeta[active]?.visible ?? true,
                              title: event.target.value,
                            },
                          },
                        })
                      }
                    />
                  </label>
                </details>
              )}
              {custom ? (
                <Field
                  name="custom"
                  schema={resumeFields.customSections!.items!}
                  value={custom}
                  onChange={(value) => {
                    const next = value as typeof custom;
                    const sectionMeta =
                      next.visible === custom.visible
                        ? data.sectionMeta
                        : {
                            ...data.sectionMeta,
                            [active]: { ...data.sectionMeta[active], visible: next.visible },
                          };
                    change({
                      ...data,
                      sectionMeta,
                      customSections: data.customSections.map((item) =>
                        item.id === custom.id ? next : item,
                      ),
                    });
                  }}
                />
              ) : (
                resumeFields[active] && (
                  <Field
                    name={active}
                    label={title(active)}
                    schema={resumeFields[active]}
                    value={data[active as keyof ResumeData]}
                    onChange={(value) => change({ ...data, [active]: value })}
                  />
                )
              )}
            </>
          )}
        </div>
      </section>
      {ordering && (
        <Dialog
          title={t('Manage sections')}
          description={t('Drag to reorder sections and use the eye icons to set visibility.')}
          onDismiss={() => setOrdering(false)}
        >
          <div className="dialog-body module-list-dialog">{moduleList()}</div>
          <div className="dialog-actions">
            <button type="button" className="button" onClick={() => setOrdering(false)}>
              {t('Done')}
            </button>
          </div>
        </Dialog>
      )}
      {adding && (
        <Dialog title={t('Add custom section')} onDismiss={() => setAdding(false)}>
          <form
            onSubmit={(event) => {
              event.preventDefault();
              addSection();
            }}
          >
            <div className="dialog-body form-stack">
              <label>
                {t('Section name')}
                <input
                  required
                  data-autofocus
                  maxLength={80}
                  value={customTitle}
                  onChange={(event) => setCustomTitle(event.target.value)}
                />
              </label>
              <label>
                {t('Section type')}
                <select
                  value={customType}
                  onChange={(event) =>
                    setCustomType(event.target.value as keyof typeof customFields)
                  }
                >
                  <option value="timeline">{t('Timeline')}</option>
                  <option value="list">{t('List')}</option>
                  <option value="tags">{t('Tags')}</option>
                  <option value="richtext">{t('Rich text')}</option>
                </select>
              </label>
            </div>
            <div className="dialog-actions">
              <button type="button" className="button" onClick={() => setAdding(false)}>
                {t('Cancel')}
              </button>
              <button className="button primary" disabled={!customTitle.trim()}>
                <Plus size={16} />
                {t('Add section')}
              </button>
            </div>
          </form>
        </Dialog>
      )}
      <ConfirmationPrompt confirmation={confirmation} dismiss={() => setConfirmation(undefined)} />
    </div>
  );
}
