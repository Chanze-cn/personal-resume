import { z } from 'zod';

export const ResumeDataSchema = z
  .object({
    schemaVersion: z.literal('1.0'),
    locale: z.enum(['zh-CN', 'en-US']),
    sectionOrder: z.array(
      z
        .string()
        .regex(
          /^(summary|work|projects|education|skills|certifications|awards|languages|publications|custom:[a-zA-Z0-9_-]{1,40})$/u,
        ),
    ),
    sectionMeta: z.record(
      z
        .object({
          visible: z.boolean(),
          title: z
            .string()
            .refine((value) => [...value].length <= 80, 'Expected length <= 80')
            .optional(),
        })
        .strict(),
    ),
    basics: z
      .object({
        name: z
          .string()
          .refine((value) => [...value].length >= 1, 'Expected length >= 1')
          .refine((value) => [...value].length <= 100, 'Expected length <= 100'),
        headline: z
          .string()
          .refine((value) => [...value].length <= 160, 'Expected length <= 160')
          .optional(),
        avatar: z
          .string()
          .refine((value) => [...value].length <= 2000000, 'Expected length <= 2000000')
          .optional(),
        email: z
          .string()
          .refine((value) => [...value].length <= 160, 'Expected length <= 160')
          .optional(),
        phone: z
          .string()
          .refine((value) => [...value].length <= 60, 'Expected length <= 60')
          .optional(),
        location: z
          .string()
          .refine((value) => [...value].length <= 120, 'Expected length <= 120')
          .optional(),
        website: z
          .string()
          .refine((value) => [...value].length <= 300, 'Expected length <= 300')
          .optional(),
        yearsOfExperience: z
          .string()
          .refine((value) => [...value].length <= 60, 'Expected length <= 60')
          .optional(),
        birthDate: z
          .string()
          .refine((value) => [...value].length <= 40, 'Expected length <= 40')
          .optional(),
        jobStatus: z
          .string()
          .refine((value) => [...value].length <= 80, 'Expected length <= 80')
          .optional(),
        expectedSalary: z
          .string()
          .refine((value) => [...value].length <= 80, 'Expected length <= 80')
          .optional(),
        links: z
          .array(
            z
              .object({
                id: z.string().refine((value) => [...value].length >= 1, 'Expected length >= 1'),
                platform: z.enum([
                  'github',
                  'linkedin',
                  'blog',
                  'portfolio',
                  'behance',
                  'dribbble',
                  'other',
                ]),
                label: z
                  .string()
                  .refine((value) => [...value].length <= 120, 'Expected length <= 120'),
                url: z
                  .string()
                  .refine((value) => [...value].length <= 500, 'Expected length <= 500'),
                visible: z.boolean(),
              })
              .strict(),
          )
          .optional(),
        customFields: z
          .array(
            z
              .object({
                id: z.string().refine((value) => [...value].length >= 1, 'Expected length >= 1'),
                label: z
                  .string()
                  .refine((value) => [...value].length >= 1, 'Expected length >= 1')
                  .refine((value) => [...value].length <= 60, 'Expected length <= 60'),
                value: z
                  .string()
                  .refine((value) => [...value].length <= 200, 'Expected length <= 200'),
                icon: z
                  .string()
                  .refine((value) => [...value].length <= 40, 'Expected length <= 40')
                  .optional(),
                visible: z.boolean(),
              })
              .strict(),
          )
          .optional(),
      })
      .strict(),
    summary: z
      .object({
        content: z.string().refine((value) => [...value].length <= 3000, 'Expected length <= 3000'),
        highlights: z
          .array(z.string().refine((value) => [...value].length <= 80, 'Expected length <= 80'))
          .optional(),
      })
      .strict(),
    work: z.array(
      z
        .object({
          id: z.string().refine((value) => [...value].length >= 1, 'Expected length >= 1'),
          visible: z.boolean(),
          company: z
            .string()
            .refine((value) => [...value].length >= 1, 'Expected length >= 1')
            .refine((value) => [...value].length <= 150, 'Expected length <= 150'),
          position: z
            .string()
            .refine((value) => [...value].length >= 1, 'Expected length >= 1')
            .refine((value) => [...value].length <= 150, 'Expected length <= 150'),
          department: z
            .string()
            .refine((value) => [...value].length <= 120, 'Expected length <= 120')
            .optional(),
          employmentType: z
            .enum(['full-time', 'internship', 'part-time', 'freelance', 'contract'])
            .optional(),
          location: z
            .string()
            .refine((value) => [...value].length <= 100, 'Expected length <= 100')
            .optional(),
          startDate: z.string().refine((value) => [...value].length <= 30, 'Expected length <= 30'),
          endDate: z
            .string()
            .refine((value) => [...value].length <= 30, 'Expected length <= 30')
            .optional(),
          isCurrent: z.boolean(),
          summary: z
            .string()
            .refine((value) => [...value].length <= 1500, 'Expected length <= 1500')
            .optional(),
          highlights: z.array(
            z.string().refine((value) => [...value].length <= 1000, 'Expected length <= 1000'),
          ),
          tags: z
            .array(z.string().refine((value) => [...value].length <= 50, 'Expected length <= 50'))
            .optional(),
        })
        .strict(),
    ),
    projects: z.array(
      z
        .object({
          id: z.string().refine((value) => [...value].length >= 1, 'Expected length >= 1'),
          visible: z.boolean(),
          name: z
            .string()
            .refine((value) => [...value].length >= 1, 'Expected length >= 1')
            .refine((value) => [...value].length <= 160, 'Expected length <= 160'),
          role: z
            .string()
            .refine((value) => [...value].length <= 120, 'Expected length <= 120')
            .optional(),
          organization: z
            .string()
            .refine((value) => [...value].length <= 120, 'Expected length <= 120')
            .optional(),
          startDate: z
            .string()
            .refine((value) => [...value].length <= 30, 'Expected length <= 30')
            .optional(),
          endDate: z
            .string()
            .refine((value) => [...value].length <= 30, 'Expected length <= 30')
            .optional(),
          isCurrent: z.boolean().optional(),
          url: z
            .string()
            .refine((value) => [...value].length <= 500, 'Expected length <= 500')
            .optional(),
          summary: z
            .string()
            .refine((value) => [...value].length <= 1500, 'Expected length <= 1500')
            .optional(),
          highlights: z.array(
            z.string().refine((value) => [...value].length <= 1000, 'Expected length <= 1000'),
          ),
          techStack: z
            .array(z.string().refine((value) => [...value].length <= 50, 'Expected length <= 50'))
            .optional(),
        })
        .strict(),
    ),
    education: z.array(
      z
        .object({
          id: z.string().refine((value) => [...value].length >= 1, 'Expected length >= 1'),
          visible: z.boolean(),
          institution: z
            .string()
            .refine((value) => [...value].length >= 1, 'Expected length >= 1')
            .refine((value) => [...value].length <= 160, 'Expected length <= 160'),
          degree: z.string().refine((value) => [...value].length <= 80, 'Expected length <= 80'),
          major: z.string().refine((value) => [...value].length <= 120, 'Expected length <= 120'),
          location: z
            .string()
            .refine((value) => [...value].length <= 100, 'Expected length <= 100')
            .optional(),
          startDate: z.string().refine((value) => [...value].length <= 30, 'Expected length <= 30'),
          endDate: z
            .string()
            .refine((value) => [...value].length <= 30, 'Expected length <= 30')
            .optional(),
          isCurrent: z.boolean().optional(),
          gpa: z
            .string()
            .refine((value) => [...value].length <= 60, 'Expected length <= 60')
            .optional(),
          courses: z
            .array(z.string().refine((value) => [...value].length <= 80, 'Expected length <= 80'))
            .optional(),
          highlights: z
            .array(z.string().refine((value) => [...value].length <= 600, 'Expected length <= 600'))
            .optional(),
        })
        .strict(),
    ),
    skills: z.array(
      z
        .object({
          id: z.string().refine((value) => [...value].length >= 1, 'Expected length >= 1'),
          visible: z.boolean(),
          category: z
            .string()
            .refine((value) => [...value].length >= 1, 'Expected length >= 1')
            .refine((value) => [...value].length <= 80, 'Expected length <= 80'),
          items: z.array(
            z
              .object({
                name: z
                  .string()
                  .refine((value) => [...value].length >= 1, 'Expected length >= 1')
                  .refine((value) => [...value].length <= 80, 'Expected length <= 80'),
                level: z.enum(['expert', 'proficient', 'familiar', 'beginner']).optional(),
                score: z.number().finite().min(0).max(100).optional(),
                detail: z
                  .string()
                  .refine((value) => [...value].length <= 200, 'Expected length <= 200')
                  .optional(),
              })
              .strict(),
          ),
        })
        .strict(),
    ),
    certifications: z.array(
      z
        .object({
          id: z.string().refine((value) => [...value].length >= 1, 'Expected length >= 1'),
          visible: z.boolean(),
          name: z
            .string()
            .refine((value) => [...value].length >= 1, 'Expected length >= 1')
            .refine((value) => [...value].length <= 160, 'Expected length <= 160'),
          issuer: z
            .string()
            .refine((value) => [...value].length <= 120, 'Expected length <= 120')
            .optional(),
          date: z
            .string()
            .refine((value) => [...value].length <= 30, 'Expected length <= 30')
            .optional(),
          credentialId: z
            .string()
            .refine((value) => [...value].length <= 100, 'Expected length <= 100')
            .optional(),
          url: z
            .string()
            .refine((value) => [...value].length <= 500, 'Expected length <= 500')
            .optional(),
        })
        .strict(),
    ),
    awards: z.array(
      z
        .object({
          id: z.string().refine((value) => [...value].length >= 1, 'Expected length >= 1'),
          visible: z.boolean(),
          title: z
            .string()
            .refine((value) => [...value].length >= 1, 'Expected length >= 1')
            .refine((value) => [...value].length <= 160, 'Expected length <= 160'),
          issuer: z
            .string()
            .refine((value) => [...value].length <= 120, 'Expected length <= 120')
            .optional(),
          date: z
            .string()
            .refine((value) => [...value].length <= 30, 'Expected length <= 30')
            .optional(),
          summary: z
            .string()
            .refine((value) => [...value].length <= 600, 'Expected length <= 600')
            .optional(),
        })
        .strict(),
    ),
    languages: z.array(
      z
        .object({
          id: z.string().refine((value) => [...value].length >= 1, 'Expected length >= 1'),
          visible: z.boolean(),
          language: z
            .string()
            .refine((value) => [...value].length >= 1, 'Expected length >= 1')
            .refine((value) => [...value].length <= 60, 'Expected length <= 60'),
          fluency: z.string().refine((value) => [...value].length <= 80, 'Expected length <= 80'),
          certification: z
            .string()
            .refine((value) => [...value].length <= 100, 'Expected length <= 100')
            .optional(),
        })
        .strict(),
    ),
    publications: z.array(
      z
        .object({
          id: z.string().refine((value) => [...value].length >= 1, 'Expected length >= 1'),
          visible: z.boolean(),
          title: z
            .string()
            .refine((value) => [...value].length >= 1, 'Expected length >= 1')
            .refine((value) => [...value].length <= 240, 'Expected length <= 240'),
          publisher: z
            .string()
            .refine((value) => [...value].length <= 160, 'Expected length <= 160')
            .optional(),
          date: z
            .string()
            .refine((value) => [...value].length <= 30, 'Expected length <= 30')
            .optional(),
          authors: z
            .string()
            .refine((value) => [...value].length <= 240, 'Expected length <= 240')
            .optional(),
          url: z
            .string()
            .refine((value) => [...value].length <= 500, 'Expected length <= 500')
            .optional(),
          summary: z
            .string()
            .refine((value) => [...value].length <= 800, 'Expected length <= 800')
            .optional(),
        })
        .strict(),
    ),
    customSections: z.array(
      z
        .object({
          id: z.string().regex(/^[a-zA-Z0-9_-]{1,40}$/u),
          title: z
            .string()
            .refine((value) => [...value].length >= 1, 'Expected length >= 1')
            .refine((value) => [...value].length <= 80, 'Expected length <= 80'),
          visible: z.boolean(),
          type: z.enum(['timeline', 'list', 'tags', 'richtext']),
          timelineItems: z
            .array(
              z
                .object({
                  id: z.string().refine((value) => [...value].length >= 1, 'Expected length >= 1'),
                  visible: z.boolean(),
                  title: z
                    .string()
                    .refine((value) => [...value].length >= 1, 'Expected length >= 1')
                    .refine((value) => [...value].length <= 160, 'Expected length <= 160'),
                  subtitle: z
                    .string()
                    .refine((value) => [...value].length <= 160, 'Expected length <= 160')
                    .optional(),
                  location: z
                    .string()
                    .refine((value) => [...value].length <= 100, 'Expected length <= 100')
                    .optional(),
                  startDate: z
                    .string()
                    .refine((value) => [...value].length <= 30, 'Expected length <= 30')
                    .optional(),
                  endDate: z
                    .string()
                    .refine((value) => [...value].length <= 30, 'Expected length <= 30')
                    .optional(),
                  isCurrent: z.boolean().optional(),
                  url: z
                    .string()
                    .refine((value) => [...value].length <= 500, 'Expected length <= 500')
                    .optional(),
                  summary: z
                    .string()
                    .refine((value) => [...value].length <= 1200, 'Expected length <= 1200')
                    .optional(),
                  highlights: z
                    .array(
                      z
                        .string()
                        .refine((value) => [...value].length <= 800, 'Expected length <= 800'),
                    )
                    .optional(),
                  tags: z
                    .array(
                      z
                        .string()
                        .refine((value) => [...value].length <= 50, 'Expected length <= 50'),
                    )
                    .optional(),
                })
                .strict(),
            )
            .optional(),
          listItems: z
            .array(
              z
                .object({
                  id: z.string().refine((value) => [...value].length >= 1, 'Expected length >= 1'),
                  visible: z.boolean(),
                  label: z
                    .string()
                    .refine((value) => [...value].length >= 1, 'Expected length >= 1')
                    .refine((value) => [...value].length <= 160, 'Expected length <= 160'),
                  value: z
                    .string()
                    .refine((value) => [...value].length <= 1000, 'Expected length <= 1000')
                    .optional(),
                  date: z
                    .string()
                    .refine((value) => [...value].length <= 40, 'Expected length <= 40')
                    .optional(),
                  url: z
                    .string()
                    .refine((value) => [...value].length <= 500, 'Expected length <= 500')
                    .optional(),
                })
                .strict(),
            )
            .optional(),
          tagGroups: z
            .array(
              z
                .object({
                  id: z.string().refine((value) => [...value].length >= 1, 'Expected length >= 1'),
                  visible: z.boolean(),
                  groupName: z
                    .string()
                    .refine((value) => [...value].length <= 80, 'Expected length <= 80')
                    .optional(),
                  tags: z.array(
                    z.string().refine((value) => [...value].length <= 60, 'Expected length <= 60'),
                  ),
                })
                .strict(),
            )
            .optional(),
          markdownContent: z
            .string()
            .refine((value) => [...value].length <= 5000, 'Expected length <= 5000')
            .optional(),
        })
        .strict(),
    ),
  })
  .strict();

export type ResumeData = z.infer<typeof ResumeDataSchema>;
