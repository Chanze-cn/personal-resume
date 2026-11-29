import { z } from 'zod';

export const TemplateProtocolSchema = z
  .object({
    protocolVersion: z.literal('1.0'),
    id: z.string().regex(/^[a-z0-9][a-z0-9-_]{2,63}$/u),
    mode: z.enum(['declarative', 'custom-html']),
    meta: z
      .object({
        nameZh: z
          .string()
          .refine((value) => [...value].length >= 1, 'Expected length >= 1')
          .refine((value) => [...value].length <= 80, 'Expected length <= 80'),
        nameEn: z
          .string()
          .refine((value) => [...value].length >= 1, 'Expected length >= 1')
          .refine((value) => [...value].length <= 80, 'Expected length <= 80'),
        descriptionZh: z
          .string()
          .refine((value) => [...value].length <= 400, 'Expected length <= 400'),
        descriptionEn: z
          .string()
          .refine((value) => [...value].length <= 400, 'Expected length <= 400'),
        author: z
          .string()
          .refine((value) => [...value].length >= 1, 'Expected length >= 1')
          .refine((value) => [...value].length <= 80, 'Expected length <= 80'),
        version: z.string().regex(/^[0-9]+\.[0-9]+\.[0-9]+$/u),
        supportedLocales: z
          .array(z.enum(['zh-CN', 'en-US']))
          .min(1)
          .refine((items) => new Set(items).size === items.length, 'Duplicate items'),
        recommendedTags: z
          .array(
            z
              .string()
              .refine((value) => [...value].length >= 1, 'Expected length >= 1')
              .refine((value) => [...value].length <= 60, 'Expected length <= 60'),
          )
          .refine((items) => new Set(items).size === items.length, 'Duplicate items'),
        capabilities: z
          .object({
            supportsAvatar: z.boolean(),
            supportsTwoColumn: z.boolean(),
            atsFriendly: z.boolean(),
            supportsCustomSections: z.boolean(),
          })
          .strict(),
      })
      .strict(),
    page: z
      .object({
        size: z.enum(['A4', 'Letter']),
        orientation: z.enum(['portrait']),
        marginMm: z
          .object({
            top: z.number().finite().min(0).max(35),
            right: z.number().finite().min(0).max(35),
            bottom: z.number().finite().min(0).max(35),
            left: z.number().finite().min(0).max(35),
          })
          .strict(),
        backgroundColor: z.string().regex(/^#([0-9A-Fa-f]{3}|[0-9A-Fa-f]{6}|[0-9A-Fa-f]{8})$/u),
        pagination: z
          .object({
            avoidBreakInsideItems: z.boolean(),
            keepHeadingWithNext: z.boolean(),
            showPageNumbers: z.boolean(),
            pageNumberPosition: z.enum(['bottom-left', 'bottom-center', 'bottom-right']),
            pageNumberFormat: z
              .string()
              .refine((value) => [...value].length <= 40, 'Expected length <= 40'),
          })
          .strict(),
      })
      .strict(),
    tokens: z
      .object({
        colors: z
          .object({
            primary: z.string().regex(/^#([0-9A-Fa-f]{3}|[0-9A-Fa-f]{6}|[0-9A-Fa-f]{8})$/u),
            secondary: z.string().regex(/^#([0-9A-Fa-f]{3}|[0-9A-Fa-f]{6}|[0-9A-Fa-f]{8})$/u),
            accent: z.string().regex(/^#([0-9A-Fa-f]{3}|[0-9A-Fa-f]{6}|[0-9A-Fa-f]{8})$/u),
            textPrimary: z.string().regex(/^#([0-9A-Fa-f]{3}|[0-9A-Fa-f]{6}|[0-9A-Fa-f]{8})$/u),
            textSecondary: z.string().regex(/^#([0-9A-Fa-f]{3}|[0-9A-Fa-f]{6}|[0-9A-Fa-f]{8})$/u),
            textMuted: z.string().regex(/^#([0-9A-Fa-f]{3}|[0-9A-Fa-f]{6}|[0-9A-Fa-f]{8})$/u),
            border: z.string().regex(/^#([0-9A-Fa-f]{3}|[0-9A-Fa-f]{6}|[0-9A-Fa-f]{8})$/u),
            surface: z.string().regex(/^#([0-9A-Fa-f]{3}|[0-9A-Fa-f]{6}|[0-9A-Fa-f]{8})$/u),
            sidebarBg: z.string().regex(/^#([0-9A-Fa-f]{3}|[0-9A-Fa-f]{6}|[0-9A-Fa-f]{8})$/u),
            sidebarText: z.string().regex(/^#([0-9A-Fa-f]{3}|[0-9A-Fa-f]{6}|[0-9A-Fa-f]{8})$/u),
            sidebarMuted: z.string().regex(/^#([0-9A-Fa-f]{3}|[0-9A-Fa-f]{6}|[0-9A-Fa-f]{8})$/u),
            badgeBg: z.string().regex(/^#([0-9A-Fa-f]{3}|[0-9A-Fa-f]{6}|[0-9A-Fa-f]{8})$/u),
            badgeText: z.string().regex(/^#([0-9A-Fa-f]{3}|[0-9A-Fa-f]{6}|[0-9A-Fa-f]{8})$/u),
          })
          .strict(),
        typography: z
          .object({
            fontFamilyHeading: z
              .string()
              .refine((value) => [...value].length >= 1, 'Expected length >= 1')
              .refine((value) => [...value].length <= 240, 'Expected length <= 240'),
            fontFamilyBody: z
              .string()
              .refine((value) => [...value].length >= 1, 'Expected length >= 1')
              .refine((value) => [...value].length <= 240, 'Expected length <= 240'),
            fontFamilyMono: z
              .string()
              .refine((value) => [...value].length >= 1, 'Expected length >= 1')
              .refine((value) => [...value].length <= 240, 'Expected length <= 240'),
            nameSizePt: z.number().finite().min(14).max(36),
            headlineSizePt: z.number().finite().min(8).max(20),
            sectionTitleSizePt: z.number().finite().min(9).max(18),
            itemTitleSizePt: z.number().finite().min(8).max(16),
            bodySizePt: z.number().finite().min(7.5).max(14),
            metaSizePt: z.number().finite().min(7).max(12),
            lineHeight: z.number().finite().min(1.15).max(2.0),
            headingWeight: z.union([
              z.literal(500),
              z.literal(600),
              z.literal(700),
              z.literal(800),
            ]),
            letterSpacingHeading: z
              .string()
              .refine((value) => [...value].length <= 20, 'Expected length <= 20'),
          })
          .strict(),
        spacing: z
          .object({
            sectionGapPx: z.number().finite().min(4).max(40),
            itemGapPx: z.number().finite().min(2).max(30),
            paragraphGapPx: z.number().finite().min(0).max(20),
            bulletGapPx: z.number().finite().min(0).max(16),
            columnGapPx: z.number().finite().min(0).max(48),
            containerPaddingPx: z.number().finite().min(0).max(48),
          })
          .strict(),
        shape: z
          .object({
            borderRadiusPx: z.number().finite().min(0).max(24),
            avatarRadius: z.enum(['circle', 'rounded', 'square']),
            avatarSizePx: z.number().finite().min(40).max(120),
            dividerStyle: z.enum(['solid', 'dashed', 'dotted', 'none']),
            dividerWidthPx: z.number().finite().min(0).max(4),
          })
          .strict(),
      })
      .strict(),
    declarative: z
      .object({
        layout: z
          .object({
            type: z.enum([
              'single-column',
              'two-column-left',
              'two-column-right',
              'top-banner-two-column',
              'editorial-split',
            ]),
            sidebarWidthPercent: z.number().finite().min(18).max(45),
            sidebarFullHeight: z.boolean(),
            headerPlacement: z.enum(['top', 'sidebar', 'main']),
            sidebarSections: z.array(z.string()),
            mainSections: z.array(z.string()),
            unassignedSectionTarget: z.enum(['main', 'sidebar']),
          })
          .strict(),
        header: z
          .object({
            variant: z.enum([
              'centered',
              'left-right-split',
              'banner-solid',
              'sidebar-profile',
              'minimal-ats',
            ]),
            showAvatar: z.boolean(),
            avatarPosition: z.enum(['left', 'right', 'top']),
            showHeadline: z.boolean(),
            showBirthDate: z.boolean(),
            showJobStatus: z.boolean(),
            showExpectedSalary: z.boolean(),
            showIcons: z.boolean(),
            contactLayout: z.enum(['inline-wrap', 'grid-2col', 'stacked']),
            contactSeparator: z
              .string()
              .refine((value) => [...value].length <= 6, 'Expected length <= 6'),
            backgroundStyle: z.enum(['none', 'surface', 'primary-solid', 'accent-tint']),
            bottomBorder: z.boolean(),
            paddingPx: z
              .object({
                top: z.number().finite().min(0).max(60),
                right: z.number().finite().min(0).max(60),
                bottom: z.number().finite().min(0).max(60),
                left: z.number().finite().min(0).max(60),
              })
              .strict(),
          })
          .strict(),
        sectionHeading: z
          .object({
            variant: z.enum([
              'underline',
              'underline-accent',
              'left-bar',
              'pill-badge',
              'uppercase-divider',
              'clean',
            ]),
            uppercase: z.boolean(),
            showIcon: z.boolean(),
            accentWidthPx: z.number().finite().min(1).max(8),
            paddingBottomPx: z.number().finite().min(0).max(16),
            marginBottomPx: z.number().finite().min(2).max(24),
          })
          .strict(),
        sections: z
          .object({
            dateFormat: z.enum(['YYYY.MM', 'YYYY/MM', 'YYYY-MM', 'MMM YYYY', 'YYYY年M月']),
            bulletStyle: z.enum(['disc', 'dash', 'arrow', 'square', 'none']),
            work: z
              .object({
                variant: z.enum([
                  'classic-two-line',
                  'compact-inline',
                  'timeline',
                  'card',
                  'left-date-column',
                ]),
                datePosition: z.enum(['right', 'below', 'left-col']),
                showLocation: z.boolean(),
                showDepartment: z.boolean(),
                showTags: z.boolean(),
                tagStyle: z.enum(['subtle-pill', 'outlined', 'mono-chip', 'plain-text']),
                boldPrimaryField: z.enum(['company', 'position']),
              })
              .strict(),
            projects: z
              .object({
                variant: z.enum([
                  'classic-two-line',
                  'compact-inline',
                  'timeline',
                  'card',
                  'left-date-column',
                ]),
                datePosition: z.enum(['right', 'below', 'left-col']),
                showRole: z.boolean(),
                showUrl: z.boolean(),
                showTechStack: z.boolean(),
                tagStyle: z.enum(['subtle-pill', 'outlined', 'mono-chip', 'plain-text']),
              })
              .strict(),
            education: z
              .object({
                variant: z.enum([
                  'classic-two-line',
                  'compact-inline',
                  'timeline',
                  'card',
                  'left-date-column',
                ]),
                datePosition: z.enum(['right', 'below', 'left-col']),
                showGpa: z.boolean(),
                showCourses: z.boolean(),
              })
              .strict(),
            skills: z
              .object({
                variant: z.enum(['grouped-list', 'tag-pills', 'progress-bars', 'grid-2col']),
                columns: z.number().finite().int().min(1).max(3),
                showProficiency: z.boolean(),
              })
              .strict(),
            summary: z
              .object({
                variant: z.enum(['plain', 'left-quote', 'highlight-box']),
                showHighlights: z.boolean(),
              })
              .strict(),
            genericCustom: z
              .object({
                timelineVariant: z.enum([
                  'classic-two-line',
                  'compact-inline',
                  'timeline',
                  'card',
                  'left-date-column',
                ]),
                listVariant: z.enum(['key-value-inline', 'two-column-row', 'bullet-list']),
                tagsVariant: z.enum(['tag-pills', 'grouped-list']),
              })
              .strict(),
          })
          .strict(),
      })
      .strict()
      .optional(),
    customHtml: z
      .object({
        engine: z.literal('handlebars'),
        htmlTemplate: z
          .string()
          .refine((value) => [...value].length >= 1, 'Expected length >= 1')
          .refine((value) => [...value].length <= 100000, 'Expected length <= 100000'),
        css: z.string().refine((value) => [...value].length <= 100000, 'Expected length <= 100000'),
        fallbackToGenericCustomSections: z.boolean(),
      })
      .strict()
      .optional(),
    customCss: z
      .string()
      .refine((value) => [...value].length <= 50000, 'Expected length <= 50000')
      .optional(),
  })
  .strict()
  .superRefine((value, ctx) => {
    const key = value.mode === 'declarative' ? 'declarative' : 'customHtml';
    if (!value[key])
      ctx.addIssue({ code: 'custom', path: [key], message: 'Required for this mode' });
  });

export type TemplateProtocol = z.infer<typeof TemplateProtocolSchema>;
