import { Paintbrush } from 'lucide-react';
import type { TemplateProtocol } from '@personal-resume/protocol';
import { Field, templateFields } from './forms';
import type { MessageKey } from './i18n';
import { useTranslate } from './state';

type Layout = NonNullable<TemplateProtocol['declarative']>['layout'];
const layoutLabels: Record<Layout['type'], MessageKey> = {
  'single-column': 'Single column',
  'two-column-left': 'Left sidebar',
  'two-column-right': 'Right sidebar',
  'top-banner-two-column': 'Banner with two columns',
  'editorial-split': 'Editorial split',
};

export function TemplateQuickStyles({
  definition,
  change,
}: {
  definition: TemplateProtocol;
  change: (key: keyof TemplateProtocol, value: unknown) => void;
}) {
  const t = useTranslate();
  const { tokens } = definition;
  const tokenFields = templateFields.tokens!.properties!;
  const declarative = definition.mode === 'declarative' ? definition.declarative : undefined;
  return (
    <section className="quick-styles">
      <h3>
        <Paintbrush size={17} aria-hidden="true" />
        {t('Quick styles')}
      </h3>
      <div className="field-grid">
        <Field
          name="primary"
          label={t('Accent color')}
          schema={tokenFields.colors!.properties!.primary!}
          value={tokens.colors.primary}
          onChange={(primary) =>
            change('tokens', { ...tokens, colors: { ...tokens.colors, primary } })
          }
        />
        <Field
          name="bodySizePt"
          label={t('Body size (pt)')}
          schema={tokenFields.typography!.properties!.bodySizePt!}
          value={tokens.typography.bodySizePt}
          onChange={(bodySizePt) =>
            change('tokens', { ...tokens, typography: { ...tokens.typography, bodySizePt } })
          }
        />
        {declarative && (
          <label className="field-wide">
            {t('Column layout')}
            <select
              value={declarative.layout.type}
              onChange={(event) =>
                change('declarative', {
                  ...declarative,
                  layout: { ...declarative.layout, type: event.target.value },
                })
              }
            >
              {(Object.keys(layoutLabels) as Layout['type'][]).map((type) => (
                <option key={type} value={type}>
                  {t(layoutLabels[type])}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>
    </section>
  );
}
