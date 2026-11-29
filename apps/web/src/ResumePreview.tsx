import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
  type RefObject,
} from 'react';
import { useQuery } from '@tanstack/react-query';
import { Maximize, Minus, Plus } from 'lucide-react';
import { renderResumeHtml, type RenderFont } from '@personal-resume/renderer';
import type { Locale, ResumeData, TemplateProtocol } from '@personal-resume/protocol';
import { binary } from './api';
import { ErrorMessage, Pill } from './components';
import { useResource, useTranslate, useWorkspace } from './state';

export function Preview({
  data,
  template,
  locale,
  guides = false,
  pageNumbers,
  miniature = false,
  printRef,
  controls,
}: {
  data: ResumeData;
  template: TemplateProtocol;
  locale: Locale;
  guides?: boolean;
  pageNumbers?: boolean;
  miniature?: boolean;
  printRef?: RefObject<HTMLIFrameElement>;
  controls?: ReactNode;
}) {
  const id = useWorkspace((state) => state.id);
  const t = useTranslate();
  const { data: fonts } = useResource<RenderFont[]>('/fonts');
  const avatar = data.basics.avatar;
  const asset = useQuery({
    queryKey: [id, 'preview-avatar', avatar],
    enabled: !!id && !!avatar?.startsWith(`/api/v1/assets/${id}/`),
    staleTime: Infinity,
    queryFn: async () => {
      const image = await binary(avatar!.slice(7), id);
      return new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = reject;
        reader.readAsDataURL(image);
      });
    },
  });
  const frame = useRef<HTMLIFrameElement>(null);
  const viewport = useRef<HTMLDivElement>(null);
  const [result, setResult] = useState({ html: '', warnings: [] as string[] });
  const [available, setAvailable] = useState(0);
  const [height, setHeight] = useState(0);
  const [zoom, setZoom] = useState(0);
  const width = template.page.size === 'Letter' ? 816 : 793.7;
  const pageHeight = template.page.size === 'Letter' ? 1056 : 1122.5;
  const fit = Math.min(1, Math.max(available - 36, 0) / width);
  const scale = miniature ? Math.min(258, available * 0.76) / width : zoom || fit;
  const activeRef = printRef ?? frame;
  const measuredHeight = Math.max(height, pageHeight);
  const adjustZoom = (step: number) => {
    const next = Math.round((scale + step) * 10) / 10;
    setZoom(Math.min(1.5, Math.max(0.5, next)));
  };

  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => setAvailable(entry?.contentRect.width ?? 0));
    if (viewport.current) observer.observe(viewport.current);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(
      () => {
        const previewData = avatar?.startsWith('/api/v1/assets/')
          ? { ...data, basics: { ...data.basics, avatar: asset.data } }
          : data;
        try {
          setResult(
            renderResumeHtml(previewData, template, {
              locale,
              showPageBreakGuides: guides,
              includePageNumbers: pageNumbers,
              fonts,
            }),
          );
        } catch (error) {
          setResult((previous) => ({ ...previous, warnings: [String(error)] }));
        }
      },
      miniature ? 0 : 150,
    );
    return () => clearTimeout(timer);
  }, [data, template, locale, guides, pageNumbers, miniature, fonts, avatar, asset.data]);

  return (
    <div
      className={miniature ? 'mini-preview' : 'preview'}
      aria-hidden={miniature || undefined}
      style={
        miniature
          ? ({ '--preview-accent': template.tokens.colors.primary } as CSSProperties)
          : undefined
      }
    >
      {!miniature && (
        <div className="preview-tools">
          <div className="preview-heading">
            <strong>{t('Page preview')}</strong>
            <Pill>{template.page.size}</Pill>
          </div>
          <div className="preview-actions">
            {controls}
            <div className="zoom-controls" role="group" aria-label={t('Zoom')}>
              <button
                type="button"
                className="icon-button"
                aria-label={t('Zoom out')}
                disabled={scale <= 0.5}
                onClick={() => adjustZoom(-0.1)}
              >
                <Minus size={15} />
              </button>
              <output title={t('Current zoom')}>
                {scale ? `${Math.round(scale * 100)}%` : '—'}
              </output>
              <button
                type="button"
                className="icon-button"
                aria-label={t('Zoom in')}
                disabled={scale >= 1.5}
                onClick={() => adjustZoom(0.1)}
              >
                <Plus size={15} />
              </button>
              <button
                type="button"
                className="icon-button fit-button"
                aria-label={t('Fit width')}
                title={t('Fit width')}
                aria-pressed={zoom === 0}
                onClick={() => setZoom(0)}
              >
                <Maximize size={15} />
              </button>
            </div>
          </div>
        </div>
      )}
      {!miniature && <ErrorMessage message={result.warnings.join('\n')} />}
      <div className="preview-viewport" ref={viewport}>
        <div className="paper-tray">
          <div
            className="preview-paper"
            style={{ width: width * scale, height: measuredHeight * scale }}
          >
            <iframe
              title={t('Resume preview')}
              ref={activeRef}
              tabIndex={miniature ? -1 : undefined}
              loading={miniature ? 'lazy' : 'eager'}
              srcDoc={result.html}
              sandbox={printRef ? 'allow-same-origin allow-modals' : 'allow-same-origin'}
              style={{ width, height: measuredHeight, transform: `scale(${scale})` }}
              onLoad={() =>
                setHeight(
                  activeRef.current?.contentDocument
                    ?.querySelector('.resume-root')
                    ?.getBoundingClientRect().height ?? 0,
                )
              }
            />
          </div>
        </div>
      </div>
    </div>
  );
}
