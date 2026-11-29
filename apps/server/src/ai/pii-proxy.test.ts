import { expect, it } from 'vitest';
import { createPiiRedactionSession } from './pii-proxy.js';

it('TC-AI-012 redacts overlapping values and restores split tokens losslessly', () => {
  const session = createPiiRedactionSession({
    name: '张三',
    phone: '+86 12345678',
    email: 'fixture@example.test',
    location: '北京',
    website: 'https://example.test',
    birthDate: '1999-01-01',
    links: [
      {
        id: 'portfolio',
        visible: true,
        platform: 'portfolio',
        label: 'Portfolio',
        url: 'https://example.test/portfolio',
      },
    ],
  });
  expect(
    session.redact(
      '张三 +86 12345678 fixture@example.test 北京 https://example.test https://example.test/portfolio 1999-01-01',
    ),
  ).toBe('[CANDIDATE_NAME] [PHONE_1] [EMAIL_1] [LOCATION_1] [WEBSITE_1] [LINK_1] [BIRTH_DATE]');
  const restore = session.createRestoreStream();
  expect(restore.push('您好，[CAN')).toBe('您好，');
  expect(restore.push('DIDATE_')).toBe('');
  expect(restore.push('NAME]！ [EMAIL')).toBe('张三！ ');
  expect(restore.push('_1], [NOT_A_TOKEN]')).toBe('fixture@example.test, [NOT_A_TOKEN]');
  expect(restore.push(' [CANDI')).toBe(' ');
  expect(restore.flush()).toBe('[CANDI');
  const empty = createPiiRedactionSession({ name: '' });
  expect(empty.redact('plain')).toBe('plain');
  expect(empty.createRestoreStream().push('[CANDIDATE_NAME]')).toBe('[CANDIDATE_NAME]');
});
