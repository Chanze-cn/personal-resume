import { useState } from 'react';
import { Check, Copy, Sparkles } from 'lucide-react';
import type { Locale } from '@personal-resume/protocol';
import { coldStartPrompt } from './cold-start-prompt';
import { Dialog, ErrorMessage } from './components';
import { useAction, useTranslate, useWorkspace } from './state';

export function ColdStartPromptDialog({ dismiss }: { dismiss: () => void }) {
  const t = useTranslate();
  const language = useWorkspace((state) => state.language);
  const action = useAction();
  const [promptLocale, setPromptLocale] = useState<Locale>(language);
  const [copied, setCopied] = useState(false);
  const prompt = coldStartPrompt(promptLocale);

  const switchLocale = (next: Locale) => {
    setPromptLocale(next);
    setCopied(false);
  };

  const copyPrompt = () =>
    void action.run(async () => {
      await navigator.clipboard.writeText(prompt);
      setCopied(true);
    });

  return (
    <Dialog title={t('Cold-start material prompt')} onDismiss={dismiss} wide>
      <div className="dialog-body form-stack">
        <p className="muted">
          {t(
            'Copy this universal prompt to any AI Agent to organize your projects, challenges, solutions, and outcomes from repos, notes, or Q&A.',
          )}
        </p>
        <div className="actions prompt-toolbar">
          <button type="button" className="button primary" onClick={copyPrompt}>
            <Copy size={16} aria-hidden="true" />
            {t('Copy prompt')}
          </button>
          <div className="actions" role="group" aria-label={t('Prompt language')}>
            <button
              type="button"
              className={`button button-small${promptLocale === 'zh-CN' ? ' primary' : ' button-quiet'}`}
              aria-pressed={promptLocale === 'zh-CN'}
              onClick={() => switchLocale('zh-CN')}
            >
              中文
            </button>
            <button
              type="button"
              className={`button button-small${promptLocale === 'en-US' ? ' primary' : ' button-quiet'}`}
              aria-pressed={promptLocale === 'en-US'}
              onClick={() => switchLocale('en-US')}
            >
              English
            </button>
          </div>
          {copied && (
            <span className="saved-text" role="status">
              <Check size={16} aria-hidden="true" />
              {t('Copied')}
            </span>
          )}
        </div>
        <ErrorMessage message={action.error} />
        <pre className="protocol-source prompt-source">{prompt}</pre>
      </div>
      <div className="dialog-actions">
        <button type="button" className="button" onClick={dismiss}>
          {t('Done')}
        </button>
      </div>
    </Dialog>
  );
}

export function ColdStartPromptButton({
  className = 'button button-quiet',
  label = 'AI material prompt',
}: {
  className?: string;
  label?: 'AI material prompt' | 'Get AI prompt';
}) {
  const t = useTranslate();
  const [open, setOpen] = useState(false);

  return (
    <>
      <button type="button" className={className} onClick={() => setOpen(true)}>
        <Sparkles size={16} aria-hidden="true" />
        {t(label)}
      </button>
      {open && <ColdStartPromptDialog dismiss={() => setOpen(false)} />}
    </>
  );
}

export function ColdStartBanner() {
  const t = useTranslate();
  return (
    <section className="panel cold-start-banner" aria-label={t('Cold-start material prompt')}>
      <div className="cold-start-copy">
        <strong>
          {t('Starting from scratch? Let an AI Agent organize your raw career material first.')}
        </strong>
        <p className="muted">
          {t(
            'Send a universal prompt to any AI Agent to distill your projects, responsibilities, challenges, and solutions before filling in this profile.',
          )}
        </p>
      </div>
      <ColdStartPromptButton className="button" label="Get AI prompt" />
    </section>
  );
}
