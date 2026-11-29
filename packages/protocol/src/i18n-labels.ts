import type { ResumeData } from './resume-schema.js';

export type Locale = ResumeData['locale'];

export const labels = {
  'zh-CN': {
    summary: '个人优势',
    work: '工作经历',
    projects: '项目经历',
    education: '教育背景',
    skills: '专业技能',
    certifications: '证书资质',
    awards: '荣誉奖项',
    languages: '语言能力',
    publications: '论文与专利',
    present: '至今',
    email: '邮箱',
    phone: '电话',
    gpa: 'GPA',
    location: '地址',
    website: '个人主页',
    yearsOfExperience: '工作年限',
    birthDate: '出生年月',
    jobStatus: '求职状态',
    expectedSalary: '期望薪资',
  },
  'en-US': {
    summary: 'Professional Summary',
    work: 'Work Experience',
    projects: 'Projects',
    education: 'Education',
    skills: 'Skills',
    certifications: 'Certifications',
    awards: 'Honors & Awards',
    languages: 'Languages',
    publications: 'Publications & Patents',
    present: 'Present',
    email: 'Email',
    phone: 'Phone',
    gpa: 'GPA',
    location: 'Location',
    website: 'Website',
    yearsOfExperience: 'Experience',
    birthDate: 'Date of birth',
    jobStatus: 'Availability',
    expectedSalary: 'Expected salary',
  },
} as const satisfies Record<Locale, Record<string, string>>;

export const builtInSections = [
  'summary',
  'work',
  'projects',
  'education',
  'skills',
  'certifications',
  'awards',
  'languages',
  'publications',
] as const;

export type SectionKey = (typeof builtInSections)[number] | `custom:${string}`;
