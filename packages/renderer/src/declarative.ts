import type { Locale, ResumeData, TemplateProtocol } from '@personal-resume/protocol';
import {
  dateRange,
  escape,
  formatDate,
  inlineImage,
  link,
  markdown,
  skillPercent,
  visibleItems,
  type ResolvedSection,
} from './content.js';

type Config = NonNullable<TemplateProtocol['declarative']>;
type Item = {
  title: string;
  subtitle?: string;
  detail?: string;
  date?: string;
  url?: string;
  summary?: string;
  highlights?: string[];
  tags?: string[];
};
const compact = (...values: (string | undefined | false)[]) => values.filter(Boolean).join(' · ');
const tags = (values?: string[], style = 'subtle-pill') =>
  values?.length
    ? `<div class="tags ${style}">${values.map((value) => `<span>${escape(value)}</span>`).join('')}</div>`
    : '';
const bullets = (values?: string[]) =>
  values?.length ? `<ul>${values.map((value) => `<li>${markdown(value)}</li>`).join('')}</ul>` : '';

function entry(
  item: Item,
  variant = 'classic-two-line',
  datePosition = 'right',
  tagStyle?: string,
) {
  return `<article class="entry ${variant} date-${datePosition}">
    ${item.date ? `<time>${escape(item.date)}</time>` : ''}
    <div class="entry-content"><h3>${link(item.title, item.url)}</h3>
    ${item.subtitle ? `<div class="subtitle">${escape(item.subtitle)}</div>` : ''}
    ${item.detail ? `<small>${escape(item.detail)}</small>` : ''}
    ${item.summary ? `<p>${markdown(item.summary)}</p>` : ''}
    ${bullets(item.highlights)}${tags(item.tags, tagStyle)}</div></article>`;
}

function header(resume: ResumeData, config: Config['header'], supportsAvatar: boolean) {
  const b = resume.basics;
  const info = [
    ['✉', b.email, b.email && `mailto:${b.email}`],
    ['☎', b.phone, b.phone && `tel:${b.phone}`],
    ['⌖', b.location],
    ['↗', b.website, b.website],
    ['', b.yearsOfExperience],
    ['', config.showBirthDate ? b.birthDate : undefined],
    ['', config.showJobStatus ? b.jobStatus : undefined],
    ['', config.showExpectedSalary ? b.expectedSalary : undefined],
    ...visibleItems(b.links ?? []).map((item) => ['↗', item.label, item.url]),
    ...visibleItems(b.customFields ?? []).map((item) => ['', `${item.label}: ${item.value}`]),
  ].flatMap(([icon, value, url]) =>
    value ? [`<span>${config.showIcons && icon ? `${icon} ` : ''}${link(value, url)}</span>`] : [],
  );
  const separator =
    config.contactLayout === 'inline-wrap'
      ? `<span class="contact-separator">${escape(config.contactSeparator)}</span>`
      : '';
  const avatar =
    b.avatar &&
    (inlineImage.test(b.avatar) ||
      /^\/api\/v1\/assets\/[a-z0-9_-]+\/[a-z0-9_.-]+$/.test(b.avatar)) &&
    config.showAvatar &&
    supportsAvatar &&
    config.variant !== 'minimal-ats'
      ? `<img class="avatar" alt="" src="${escape(b.avatar)}">`
      : '';
  return `<header class="resume-header ${config.variant} avatar-${config.avatarPosition} bg-${config.backgroundStyle}${config.bottomBorder ? ' with-border' : ''}">
  ${avatar}<div><h1>${escape(b.name)}</h1>${config.showHeadline && b.headline ? `<p class="headline">${escape(b.headline)}</p>` : ''}
  <div class="contacts ${config.contactLayout}">${info.join(separator)}</div></div></header>`;
}

function renderCustomSection(
  value: ResumeData['customSections'][number],
  config: Config['sections'] | undefined,
  locale: Locale,
) {
  const custom = config?.genericCustom;
  switch (value.type) {
    case 'timeline':
      return visibleItems(value.timelineItems ?? [])
        .map((item) =>
          entry(
            {
              ...item,
              detail: item.location,
              date: dateRange(
                item.startDate,
                item.endDate,
                item.isCurrent,
                config?.dateFormat,
                locale,
              ),
            },
            custom?.timelineVariant,
          ),
        )
        .join('');
    case 'list':
      return `<ul class="custom-list ${custom?.listVariant ?? 'key-value-inline'}">${visibleItems(
        value.listItems ?? [],
      )
        .map(
          (item) =>
            `<li><strong>${link(item.label, item.url)}</strong><span>${markdown(item.value)} <time>${escape(formatDate(item.date, config?.dateFormat))}</time></span></li>`,
        )
        .join('')}</ul>`;
    case 'tags':
      return visibleItems(value.tagGroups ?? [])
        .map(
          (group) =>
            `<div class="entry"><strong>${escape(group.groupName)}</strong>${tags(group.tags, custom?.tagsVariant === 'grouped-list' ? 'plain-text' : undefined)}</div>`,
        )
        .join('');
    case 'richtext':
      return markdown(value.markdownContent, true);
  }
}

export function renderSection(
  section: ResolvedSection,
  resume: ResumeData,
  locale: Locale,
  config?: Config,
) {
  const s = config?.sections;
  const dates = (item: { startDate?: string; endDate?: string; isCurrent?: boolean }) =>
    dateRange(item.startDate, item.endDate, item.isCurrent, s?.dateFormat, locale);
  let content = '';
  switch (section.key) {
    case 'summary':
      content = `<div class="summary ${s?.summary.variant ?? ''}">${markdown(resume.summary.content, true)}
      ${s?.summary.showHighlights === false ? '' : tags(resume.summary.highlights)}</div>`;
      break;
    case 'work':
      content = visibleItems(resume.work)
        .map((item) =>
          entry(
            {
              ...item,
              title: s?.work.boldPrimaryField === 'position' ? item.position : item.company,
              subtitle: s?.work.boldPrimaryField === 'position' ? item.company : item.position,
              detail: compact(
                s?.work.showDepartment !== false && item.department,
                s?.work.showLocation !== false && item.location,
              ),
              date: dates(item),
              tags: s?.work.showTags === false ? undefined : item.tags,
            },
            s?.work.variant,
            s?.work.datePosition,
            s?.work.tagStyle,
          ),
        )
        .join('');
      break;
    case 'projects':
      content = visibleItems(resume.projects)
        .map((item) =>
          entry(
            {
              ...item,
              title: item.name,
              subtitle: compact(s?.projects.showRole !== false && item.role, item.organization),
              date: dates(item),
              url: s?.projects.showUrl === false ? undefined : item.url,
              tags: s?.projects.showTechStack === false ? undefined : item.techStack,
            },
            s?.projects.variant,
            s?.projects.datePosition,
            s?.projects.tagStyle,
          ),
        )
        .join('');
      break;
    case 'education':
      content = visibleItems(resume.education)
        .map((item) =>
          entry(
            {
              ...item,
              title: item.institution,
              subtitle: compact(item.degree, item.major),
              detail: compact(
                item.location,
                s?.education.showGpa !== false && item.gpa && `GPA ${item.gpa}`,
              ),
              date: dates(item),
              tags: s?.education.showCourses === false ? undefined : item.courses,
            },
            s?.education.variant,
            s?.education.datePosition,
          ),
        )
        .join('');
      break;
    case 'skills':
      content = `<div class="skills ${s?.skills.variant ?? 'grouped-list'}">${visibleItems(
        resume.skills,
      )
        .filter((group) => group.items.length)
        .map(
          (group) =>
            `<div class="entry"><strong>${escape(group.category)}</strong><div class="skill-items">${group.items
              .map(
                (item) =>
                  `<span title="${escape(item.detail)}">${escape(item.name)}${s?.skills.showProficiency && (item.level || item.score !== undefined) ? ` · ${skillPercent(item.level, item.score)}%` : ''}
          ${s?.skills.variant === 'progress-bars' ? `<progress max="100" value="${skillPercent(item.level, item.score)}"></progress>` : ''}</span>`,
              )
              .join('')}</div></div>`,
        )
        .join('')}</div>`;
      break;
    case 'certifications':
      content = visibleItems(resume.certifications)
        .map((item) =>
          entry({
            ...item,
            title: item.name,
            subtitle: compact(item.issuer, item.credentialId),
            date: formatDate(item.date, s?.dateFormat),
          }),
        )
        .join('');
      break;
    case 'awards':
      content = visibleItems(resume.awards)
        .map((item) =>
          entry({ ...item, subtitle: item.issuer, date: formatDate(item.date, s?.dateFormat) }),
        )
        .join('');
      break;
    case 'languages':
      content = visibleItems(resume.languages)
        .map((item) =>
          entry(
            { title: item.language, subtitle: compact(item.fluency, item.certification) },
            'compact-inline',
          ),
        )
        .join('');
      break;
    case 'publications':
      content = visibleItems(resume.publications)
        .map((item) =>
          entry({
            ...item,
            subtitle: compact(item.authors, item.publisher),
            date: formatDate(item.date, s?.dateFormat),
          }),
        )
        .join('');
      break;
    default:
      content = renderCustomSection(
        section.data as ResumeData['customSections'][number],
        s,
        locale,
      );
  }
  const configHeading = config?.sectionHeading;
  return `<section class="resume-section" data-section="${escape(section.key)}"><h2 class="resume-section-heading ${configHeading?.variant ?? 'underline'}">
  ${configHeading?.showIcon ? '<span aria-hidden="true">◇</span> ' : ''}${escape(section.title)}</h2><div class="section-content">${content}</div></section>`;
}

export function renderDeclarative(
  resume: ResumeData,
  template: TemplateProtocol,
  locale: Locale,
  sections: ResolvedSection[],
) {
  const config = template.declarative!;
  const { layout } = config;
  const nameplate = header(resume, config.header, template.meta.capabilities.supportsAvatar);
  const render = (items: ResolvedSection[]) =>
    items.map((section) => renderSection(section, resume, locale, config)).join('');
  if (layout.type === 'single-column' || layout.type === 'editorial-split')
    return `${nameplate}<main>${render(sections)}</main>`;
  const aside = sections.filter(
    (section) =>
      layout.sidebarSections.includes(section.key) ||
      (!layout.mainSections.includes(section.key) && layout.unassignedSectionTarget === 'sidebar'),
  );
  const placement = layout.type === 'top-banner-two-column' ? 'top' : layout.headerPlacement;
  const main = `<main>${placement === 'main' ? nameplate : ''}${render(sections.filter((section) => !aside.includes(section)))}</main>`;
  const sidebar = `<aside>${placement === 'sidebar' ? nameplate : ''}${render(aside)}</aside>`;
  return `${placement === 'top' ? nameplate : ''}<div class="columns">${layout.type === 'two-column-left' ? sidebar + main : main + sidebar}</div>`;
}
