import { useState, type ReactNode } from 'react';
import { Check, ChevronDown, Plus, Trash2 } from 'lucide-react';
import { arrayMove } from '@dnd-kit/sortable';
import resumeSchema from '../../../schemas/resume-data.v1.schema.json';
import templateSchema from '../../../schemas/template-protocol.v1.schema.json';
import { SortableItem, SortableList } from './Sortable';
import { useTranslate, useWorkspace } from './state';

export const customFields = {
  timeline: 'timelineItems',
  list: 'listItems',
  tags: 'tagGroups',
  richtext: 'markdownContent',
} as const;

export type Schema = {
  $ref?: string;
  type?: string;
  const?: unknown;
  enum?: unknown[];
  default?: unknown;
  properties?: Record<string, Schema>;
  items?: Schema;
  required?: string[];
  minimum?: number;
  maximum?: number;
  maxLength?: number;
  minLength?: number;
};
export const resumeFields = resumeSchema.properties as unknown as Record<string, Schema>;
export const templateFields = templateSchema.properties as unknown as Record<string, Schema>;
const resolve = (schema: Schema): Schema =>
  schema.$ref
    ? templateSchema.$defs[schema.$ref.split('/').at(-1) as keyof typeof templateSchema.$defs]
    : schema;
const dictionary: Record<string, string> = {
  basics: '基本信息',
  name: '名称',
  headline: '职业头衔',
  avatar: '头像',
  email: '邮箱',
  phone: '电话',
  location: '地点',
  website: '个人主页',
  yearsOfExperience: '工作年限',
  birthDate: '出生年月',
  jobStatus: '求职状态',
  expectedSalary: '期望薪资',
  links: '社交链接',
  customFields: '自定义信息项',
  visible: '显示',
  title: '标题',
  label: '标签',
  value: '内容',
  icon: '图标',
  platform: '平台',
  url: '链接',
  company: '公司',
  position: '职位',
  content: '正文',
  highlights: '业绩要点',
  department: '部门',
  employmentType: '工作性质',
  startDate: '开始日期',
  endDate: '结束日期',
  isCurrent: '至今',
  summary: '简介',
  tags: '标签',
  role: '角色',
  organization: '组织',
  techStack: '技术栈',
  institution: '学校',
  degree: '学位',
  major: '专业',
  courses: '课程',
  items: '条目',
  category: '分组',
  level: '熟练度',
  score: '分数',
  detail: '说明',
  issuer: '颁发机构',
  date: '日期',
  credentialId: '证书编号',
  language: '语言',
  fluency: '流利程度',
  certification: '认证',
  publisher: '出版机构',
  authors: '作者',
  type: '类型',
  timelineItems: '经历',
  listItems: '列表条目',
  tagGroups: '标签组',
  groupName: '组名',
  markdownContent: 'Markdown 正文',
  subtitle: '副标题',
  customSections: '自定义模块',
  layout: '布局',
  header: '页眉',
  sectionHeading: '区块标题',
  sections: '区块样式',
  colors: '配色',
  typography: '字体',
  spacing: '间距',
  shape: '外观',
  page: '页面',
  pagination: '分页',
  marginMm: '页边距',
  primary: '主色',
  secondary: '辅助色',
  accent: '强调色',
  tokens: '设计参数',
  variant: '样式',
  mode: '模式',
  top: '上',
  bottom: '下',
  left: '左',
  right: '右',
  sectionTitle: '区块名称',
  custom: '自定义模块',
  heading: '标题',
  layoutType: '栏位布局',
  fontFamilyBody: '正文字体',
  fontFamilyHeading: '标题字体',
  nameSizePt: '姓名字号（pt）',
  bodySizePt: '正文字号（pt）',
  lineHeight: '行高',
  size: '纸张尺寸',
  orientation: '页面方向',
  textPrimary: '主文字',
  textSecondary: '次要文字',
  textMuted: '弱强调文字',
  border: '边框',
  surface: '面板底色',
  sidebarBg: '侧栏背景',
  sidebarText: '侧栏文字',
  sidebarMuted: '侧栏辅助文字',
  badgeBg: '标签背景',
  badgeText: '标签文字',
  backgroundColor: '页面底色',
  showAvatar: '显示头像',
  headerPlacement: '页眉位置',
  sidebarSections: '侧栏模块',
  mainSections: '主栏模块',
  showPageNumbers: '显示页码',
  pageNumberPosition: '页码位置',
  pageNumberFormat: '页码格式',
  nameZh: '中文名称',
  nameEn: '英文名称',
  descriptionZh: '中文简介',
  descriptionEn: '英文简介',
};
export function fieldLabel(key: string, chinese: boolean) {
  return (
    (chinese && dictionary[key]) ||
    key.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/^./, (char) => char.toUpperCase())
  );
}

function seed(input: Schema, key = ''): unknown {
  const schema = resolve(input);
  if (schema.const !== undefined) return schema.const;
  if (schema.enum) return schema.enum[0];
  if (schema.type === 'boolean') return key === 'visible';
  if (schema.type === 'number' || schema.type === 'integer') return schema.minimum ?? 0;
  if (schema.type === 'array') return [];
  if (schema.type === 'object')
    return Object.fromEntries(
      (schema.required ?? []).map((name) => [name, seed(schema.properties![name]!, name)]),
    );
  return key === 'id' ? crypto.randomUUID() : '';
}

function entryName(item: unknown): string {
  if (!item || typeof item !== 'object') return '';
  const record = item as Record<string, unknown>;
  for (const key of [
    'title',
    'company',
    'institution',
    'name',
    'label',
    'category',
    'language',
    'groupName',
  ]) {
    const value = record[key];
    if (typeof value === 'string' && value.trim()) return value;
  }
  return '';
}

function EntryEditor({
  title,
  hidden,
  children,
}: {
  title: string;
  hidden: boolean;
  children: ReactNode;
}) {
  const t = useTranslate();
  const [open, setOpen] = useState(!title);
  return (
    <details
      className="entry-editor"
      open={open}
      onToggle={(event) => setOpen(event.currentTarget.open)}
    >
      <summary>
        <strong>{title || t('New entry')}</strong>
        {hidden && <small>{t('Hidden')}</small>}
        <ChevronDown size={16} aria-hidden="true" />
      </summary>
      <div className="entry-fields">{children}</div>
    </details>
  );
}

export function Field({
  name,
  schema: input,
  value,
  onChange,
  label,
}: {
  name: string;
  schema: Schema;
  value: unknown;
  onChange: (value: unknown) => void;
  label?: string;
}) {
  const t = useTranslate();
  const chinese = useWorkspace((state) => state.language) === 'zh-CN';
  const schema = resolve(input);
  const title = label ?? fieldLabel(name, chinese);
  if (schema.const !== undefined || name === 'id' || name === 'avatar') return null;

  if (schema.type === 'object' && schema.properties) {
    const object = (value ?? {}) as Record<string, unknown>;
    return (
      <div className="field-grid">
        {Object.entries(schema.properties).map(([key, child]) => {
          if (key === 'id' || key === 'avatar' || child.const !== undefined) return null;
          if (
            name === 'custom' &&
            Object.values(customFields).some((field) => field === key) &&
            customFields[object.type as keyof typeof customFields] !== key
          )
            return null;
          const field = (
            <Field
              name={key}
              schema={child}
              value={object[key]}
              onChange={(next) => onChange({ ...object, [key]: next })}
            />
          );
          if (child.type === 'object')
            return (
              <fieldset className="nested-fields" key={key}>
                <legend>{fieldLabel(key, chinese)}</legend>
                {field}
              </fieldset>
            );
          return (
            <div
              className={
                child.type === 'array' || (child.maxLength ?? 0) >= 600 ? 'field-wide' : ''
              }
              key={key}
            >
              {field}
            </div>
          );
        })}
      </div>
    );
  }

  if (schema.type === 'array' && schema.items) {
    const list: unknown[] = Array.isArray(value) ? value : [];
    const itemSchema = schema.items;
    const complex = itemSchema.type === 'object';
    const ids = list.map((item, index) =>
      item && typeof item === 'object' && 'id' in item ? String(item.id) : `item-${index}`,
    );
    return (
      <fieldset className={`array-fields${complex ? ' array-cards' : ''}`}>
        <legend>{title}</legend>
        <div className="array-list">
          <SortableList ids={ids} move={(from, to) => onChange(arrayMove(list, from, to))}>
            {list.map((item, index) => {
              const field = (
                <Field
                  name={complex ? 'item' : name}
                  schema={itemSchema}
                  value={item}
                  onChange={(next) => onChange(list.map((old, i) => (i === index ? next : old)))}
                />
              );
              return (
                <SortableItem id={ids[index]!} key={ids[index]!} className="array-row">
                  <div className="sortable-content">
                    {complex ? (
                      <EntryEditor
                        title={entryName(item)}
                        hidden={
                          !!item &&
                          typeof item === 'object' &&
                          'visible' in item &&
                          item.visible === false
                        }
                      >
                        {field}
                      </EntryEditor>
                    ) : (
                      field
                    )}
                  </div>
                  <button
                    type="button"
                    className="icon-button button-quiet remove-item"
                    aria-label={t('Remove item')}
                    onClick={() => onChange(list.filter((_, i) => i !== index))}
                  >
                    <Trash2 size={16} aria-hidden="true" />
                  </button>
                </SortableItem>
              );
            })}
          </SortableList>
        </div>
        <button
          type="button"
          className="button button-quiet add-item"
          onClick={() => onChange([...list, seed(itemSchema)])}
        >
          <Plus size={16} aria-hidden="true" />
          {t('Add item')}
        </button>
      </fieldset>
    );
  }

  if (schema.enum)
    return (
      <label>
        {title}
        <select
          value={String(value ?? '')}
          onChange={(event) => {
            const next = schema.enum?.find((item) => String(item) === event.target.value);
            onChange(next);
          }}
        >
          <option value="" disabled>
            {t('Select')}
          </option>
          {schema.enum.map((item) => (
            <option key={String(item)} value={String(item)}>
              {String(item)}
            </option>
          ))}
        </select>
      </label>
    );

  if (schema.type === 'boolean')
    return (
      <label className="checkbox">
        <input
          type="checkbox"
          checked={value === true}
          onChange={(event) => onChange(event.target.checked)}
        />
        {title}
      </label>
    );

  if (schema.type === 'number' || schema.type === 'integer')
    return (
      <label>
        {title}
        <input
          type="number"
          value={typeof value === 'number' ? value : ''}
          min={schema.minimum}
          max={schema.maximum}
          step={schema.type === 'integer' ? 1 : 'any'}
          onChange={(event) =>
            onChange(event.target.value === '' ? undefined : event.target.valueAsNumber)
          }
        />
      </label>
    );

  if ((schema.maxLength ?? 0) >= 600 || name.startsWith('description'))
    return (
      <label>
        {title}
        <textarea
          value={String(value ?? '')}
          maxLength={schema.maxLength}
          rows={4}
          onChange={(event) => onChange(event.target.value)}
        />
      </label>
    );

  if (input.$ref?.endsWith('/hexColor')) {
    const hex = String(value ?? '');
    const rgb = /^#[a-f\d]{3}$/i.test(hex)
      ? '#' + [...hex.slice(1)].map((digit) => digit.repeat(2)).join('')
      : /^#[a-f\d]{6}([a-f\d]{2})?$/i.test(hex)
        ? hex.slice(0, 7)
        : '#ffffff';
    return (
      <label>
        {title}
        <span className="color-field">
          <input
            type="color"
            aria-label={title}
            value={rgb}
            onChange={(event) => onChange(event.target.value)}
          />
          <input
            value={hex}
            maxLength={9}
            aria-label={`${title} HEX`}
            onChange={(event) => onChange(event.target.value)}
          />
        </span>
      </label>
    );
  }

  const inputMode =
    name === 'email'
      ? 'email'
      : name === 'phone'
        ? 'tel'
        : name === 'website' || name === 'url'
          ? 'url'
          : undefined;
  return (
    <label>
      {title}
      <input
        value={String(value ?? '')}
        maxLength={schema.maxLength}
        inputMode={inputMode}
        onChange={(event) => onChange(event.target.value)}
      />
    </label>
  );
}

export function ChoiceCheck({ checked }: { checked: boolean }) {
  return (
    <span className={`choice-check${checked ? ' is-checked' : ''}`} aria-hidden="true">
      {checked && <Check size={14} />}
    </span>
  );
}
