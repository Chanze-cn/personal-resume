import type { TemplateProtocol } from '@personal-resume/protocol';
import type { RenderOptions } from './index.js';

const kebab = (key: string) => key.replace(/[A-Z]/g, (char) => '-' + char.toLowerCase());
const font = (value: string) => (/^[\p{L}\p{N}\s,"'_-]+$/u.test(value) ? value : 'sans-serif');
const spacing = (value: string) =>
  /^-?\d*\.?\d+(?:em|rem|px|pt)?$/.test(value) ? value : 'normal';

export function documentCss(template: TemplateProtocol, options: RenderOptions) {
  const { page, tokens, declarative: config } = template;
  const { colors, typography: t, spacing: s, shape } = tokens;
  const { top, right, bottom, left } = page.marginMm;
  const height = page.size === 'A4' ? 297 : 279.4;
  const width = page.size === 'A4' ? 210 : 215.9;
  const padding = config?.header.paddingPx;
  const heading = config?.sectionHeading;
  const colorCss = Object.entries(colors)
    .map(([key, value]) => `--color-${kebab(key)}:${value}`)
    .join(';');
  const pageNumber =
    (options.includePageNumbers ?? page.pagination.showPageNumbers)
      ? `@${page.pagination.pageNumberPosition}{content:${page.pagination.pageNumberFormat
          .split(/(\{page\}|\{total\})/)
          .map((part) =>
            part === '{page}'
              ? 'counter(page)'
              : part === '{total}'
                ? 'counter(pages)'
                : `"${[...part].map((char) => '\\' + char.codePointAt(0)!.toString(16) + ' ').join('')}"`,
          )
          .join(' ')};font:9pt sans-serif}`
      : '';
  const fontFaces = (options.fonts ?? [])
    .filter(
      ({ family, data }) => /^[\p{L}\p{N} _-]{1,80}$/u.test(family) && /^[a-z0-9+/=]+$/i.test(data),
    )
    .map(
      ({ family, data }) =>
        `@font-face{font-family:"${family}";src:url("data:font/woff2;base64,${data}") format("woff2");font-display:swap}`,
    )
    .join('\n');
  return `
${fontFaces}
@page{size:${page.size} portrait;margin:${top}mm ${right}mm ${bottom}mm ${left}mm;${pageNumber}}
*{box-sizing:border-box}
html,body{margin:0;background:${page.backgroundColor};print-color-adjust:exact;-webkit-print-color-adjust:exact}
body{overflow-wrap:anywhere}
.resume-root{
  ${colorCss};
  --font-heading:${font(t.fontFamilyHeading)};--font-body:${font(t.fontFamilyBody)};--font-sans:var(--font-body);--font-mono:${font(t.fontFamilyMono)};
  --text-name:${t.nameSizePt}pt;--text-headline:${t.headlineSizePt}pt;--text-section-title:${t.sectionTitleSizePt}pt;
  --text-item-title:${t.itemTitleSizePt}pt;--text-body:${t.bodySizePt}pt;--text-meta:${t.metaSizePt}pt;
  --line-height:${t.lineHeight};--space-section:${s.sectionGapPx}px;--space-item:${s.itemGapPx}px;
  --space-paragraph:${s.paragraphGapPx}px;--space-bullet:${s.bulletGapPx}px;--space-column:${s.columnGapPx}px;
  --radius:${shape.borderRadiusPx}px;--divider:${shape.dividerWidthPx}px ${shape.dividerStyle} var(--color-border);
  color:var(--color-text-primary);font:var(--text-body)/var(--line-height) var(--font-body);padding:${s.containerPaddingPx}px;
}
@media screen {
  .resume-root{width:${width}mm;min-height:${height}mm;margin:auto;border-style:solid;border-color:transparent;border-width:${top}mm ${right}mm ${bottom}mm ${left}mm;
  ${options.showPageBreakGuides ? `background:repeating-linear-gradient(to bottom,transparent 0,transparent calc(${height - top - bottom}mm - 1px),#9ca3af calc(${height - top - bottom}mm - 1px),#9ca3af ${height - top - bottom}mm)` : ''}}
}
h1,h2,h3,p,ul,ol{margin:0} h1,h2,h3{font-family:var(--font-heading);font-weight:${t.headingWeight}}
h1{font-size:var(--text-name);line-height:1.13;letter-spacing:${spacing(t.letterSpacingHeading)}}
h3{font-size:var(--text-item-title)} p+ p,p+ul,ul+p{margin-top:var(--space-paragraph)}
a{color:inherit;text-decoration:underline;text-underline-offset:2px}
ul,ol{padding-inline-start:1.3em} li+li{margin-top:var(--space-bullet)}
.resume-section ul{list-style-type:${({ dash: '"–  "', arrow: '"▸  "' } as Record<string, string>)[config?.sections.bulletStyle ?? ''] ?? config?.sections.bulletStyle ?? 'disc'}}
.resume-header{display:flex;align-items:center;justify-content:space-between;gap:16px;margin-bottom:var(--space-section);
 padding:${padding ? [padding.top, padding.right, padding.bottom, padding.left].map((value) => value + 'px').join(' ') : '0'}}
.resume-header.avatar-right img{order:1} .resume-header.avatar-top,.resume-header.sidebar-profile,.resume-header.centered{flex-direction:column;text-align:center}
.resume-header.centered .contacts{justify-content:center}.resume-header.with-border{border-bottom:var(--divider)}
.resume-header.bg-surface{background:var(--color-surface)} .resume-header.bg-accent-tint{background:var(--color-accent)}
.resume-header.bg-primary-solid,.resume-header.banner-solid{background:var(--color-primary);color:white}
.resume-header.banner-solid{margin-bottom:0}
.avatar{width:${shape.avatarSizePx}px;height:${shape.avatarSizePx}px;object-fit:cover;flex:none;border-radius:${{ circle: '50%', rounded: '8px', square: '0' }[shape.avatarRadius]}}
.headline{font-size:var(--text-headline);margin-top:4px}
.contacts{display:flex;gap:3px 8px;flex-wrap:wrap;margin-top:6px;font-size:var(--text-meta)}
.contacts.stacked{flex-direction:column;text-align:start}.contacts.grid-2col{display:grid;grid-template-columns:repeat(2,minmax(0,1fr))}
.columns{display:grid;grid-template-columns:minmax(0,1fr) ${config?.layout.sidebarWidthPercent ?? 30}%;align-items:${config?.layout.sidebarFullHeight ? 'stretch' : 'start'}}
.two-column-left .columns{grid-template-columns:${config?.layout.sidebarWidthPercent ?? 30}% minmax(0,1fr)}
.columns main,.columns aside{padding:var(--space-column);min-width:0}
.columns aside{background:var(--color-sidebar-bg);color:var(--color-sidebar-text);--color-primary:var(--color-sidebar-text);--color-text-muted:var(--color-sidebar-muted);
${config?.layout.sidebarFullHeight ? `min-height:${height - top - bottom}mm` : ''}}
.editorial-split .resume-section{display:grid;grid-template-columns:${config?.layout.sidebarWidthPercent ?? 22}% minmax(0,1fr);gap:var(--space-column);align-items:start}
.resume-section{margin-bottom:var(--space-section)}
.resume-section-heading{position:relative;color:var(--color-primary);font-size:var(--text-section-title);
 margin:0 0 ${heading?.marginBottomPx ?? 8}px;padding-bottom:${heading?.paddingBottomPx ?? 4}px;
 text-transform:${heading?.uppercase ? 'uppercase' : 'none'};letter-spacing:${spacing(t.letterSpacingHeading)}}
.resume-section-heading.underline,.resume-section-heading.underline-accent,.resume-section-heading.uppercase-divider{border-bottom:var(--divider)}
.resume-section-heading.uppercase-divider{text-transform:uppercase}
.resume-section-heading.underline-accent:after{content:"";position:absolute;left:0;bottom:-1px;width:32px;height:2px;background:currentColor}
.resume-section-heading.left-bar{border-left:${heading?.accentWidthPx ?? 3}px solid currentColor;padding-left:8px}
.resume-section-heading.pill-badge{display:table;padding:3px 9px;background:var(--color-badge-bg);color:var(--color-badge-text);border-radius:20px}
.entry+.entry{margin-top:var(--space-item)}.entry{display:flow-root}
.entry time,time,small{color:var(--color-text-muted);font-size:var(--text-meta)}.entry.date-right>time{float:right;margin-left:6px}
.entry.date-below{display:flex;flex-direction:column}.entry.date-below>time{order:1}
.entry.left-date-column,.entry.date-left-col{display:grid;grid-template-columns:7em minmax(0,1fr);gap:8px}
.entry.left-date-column .entry-content,.entry.date-left-col .entry-content{grid-column:2}
.entry.compact-inline h3,.entry.compact-inline .subtitle{display:inline;margin-right:5px}
.entry.timeline{border-left:1px solid var(--color-border);padding-left:12px;position:relative}
.entry.timeline:before{content:"";position:absolute;left:-3px;top:.55em;width:5px;height:5px;border-radius:50%;background:var(--color-primary)}
.entry.card,.summary.highlight-box{border:var(--divider);padding:8px;border-radius:var(--radius)}
.summary.left-quote{border-left:2px solid var(--color-primary);padding:6px 10px;background:var(--color-accent)}
.tags,.skill-items{display:flex;flex-wrap:wrap;gap:4px;margin-top:4px}
.tags span,.skills.tag-pills .skill-items span{background:var(--color-badge-bg);color:var(--color-badge-text);border-radius:12px;padding:1px 6px}
.tags.outlined span{border:var(--divider);background:none;color:inherit}
.tags.plain-text span{background:none;color:inherit;padding:0}
.tags.mono-chip span{font-family:var(--font-mono);border-radius:var(--radius)}
.skills.progress-bars .skill-items{display:grid}.skills progress{display:block;width:100%;height:.5em;accent-color:var(--color-secondary)}
.skills.grid-2col .skill-items{display:grid;grid-template-columns:repeat(2,minmax(0,1fr))}
.skills{columns:${config?.sections.skills.columns ?? 1}}
.custom-list.two-column-row li{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,2fr);gap:8px}
.custom-list.key-value-inline{padding:0;list-style:none}.custom-list.key-value-inline strong{margin-right:.5em}
@media print{
  ${page.pagination.avoidBreakInsideItems ? '.entry,.resume-header,article{break-inside:avoid}' : ''}
  ${page.pagination.keepHeadingWithNext ? 'h2,h3{break-after:avoid}' : ''}
}`;
}
