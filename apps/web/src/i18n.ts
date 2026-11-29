import { createInstance, type i18n as I18n } from 'i18next';
import { initReactI18next } from 'react-i18next';
import messages from './messages.zh-CN.json';

export type MessageKey = keyof typeof messages;

const i18n: I18n = createInstance();
void i18n.use(initReactI18next).init({
  lng: 'zh-CN',
  fallbackLng: 'en-US',
  supportedLngs: ['zh-CN', 'en-US'],
  resources: { 'zh-CN': { translation: messages }, 'en-US': { translation: {} } },
  keySeparator: false,
  nsSeparator: false,
  interpolation: { escapeValue: false },
  initImmediate: false,
  react: { useSuspense: false },
});

export const errorMessages: Record<string, MessageKey> = {
  FORBIDDEN_ASSET_ACCESS: 'Select a workspace and try again.',
  INVALID_USER_ID: 'Enter a valid local user ID.',
  USER_ALREADY_EXISTS: 'That user ID is already in use.',
  USER_CONTEXT_REQUIRED: 'Select a workspace and try again.',
  USER_NOT_FOUND: 'The selected workspace is unavailable.',
  RESUME_NOT_FOUND: 'The requested résumé was not found.',
  TEMPLATE_NOT_FOUND: 'The requested template was not found.',
  VERSION_NOT_FOUND: 'The requested version was not found.',
  TEMPLATE_IN_USE: "A draft is using this template. Change the draft's template first.",
  PAYLOAD_TOO_LARGE: 'The file is too large.',
  UNSUPPORTED_MEDIA_TYPE: 'Choose a PNG, JPG or WebP image.',
  PDF_ENGINE_UNAVAILABLE: 'PDF export is unavailable. Try printing the résumé instead.',
  INTERNAL_SERVER_ERROR: 'Something went wrong. Please try again.',
  VALIDATION_ERROR: 'Check the fields and try again.',
  SYSTEM_RESOURCE_READONLY: 'This preset is read-only.',
  'Failed to fetch': 'Could not connect to the local service.',
};

export default i18n;
