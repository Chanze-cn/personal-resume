import { lazy, Suspense, useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { ArchiveIcon, Check, Download, ImagePlus, Settings2, UserRound } from 'lucide-react';
import type { ResumeData } from '@personal-resume/protocol';
import { api, binary, saveJson, type Archive, type Profile } from './api';
import {
  ConfirmationPrompt,
  Dialog,
  ErrorMessage,
  ImportFile,
  Loading,
  Pill,
  Title,
  type Confirmation,
} from './components';
import { ResumeFields } from './ResumeFields';
import { ColdStartBanner, ColdStartPromptButton } from './ColdStartPrompt';
import { useAction, useResource, useTranslate, useWorkspace } from './state';
import { useEditorGuard } from './use-editor-guard';

export function AvatarEditor({
  avatar,
  name,
  change,
}: {
  avatar?: string;
  name: string;
  change: (avatar?: string) => void;
}) {
  const id = useWorkspace((state) => state.id);
  const t = useTranslate();
  const action = useAction();
  const [src, setSrc] = useState('');
  useEffect(() => {
    let canceled = false;
    let url = '';
    setSrc('');
    if (avatar?.startsWith(`/api/v1/assets/${id}/`)) {
      void binary(avatar.slice(7), id)
        .then((blob) => {
          if (!canceled) {
            url = URL.createObjectURL(blob);
            setSrc(url);
          }
        })
        .catch(() => {});
    } else if (avatar && /^data:image\/(png|jpeg|webp|gif);base64,/i.test(avatar)) {
      setSrc(avatar);
    }
    return () => {
      canceled = true;
      if (url) URL.revokeObjectURL(url);
    };
  }, [avatar, id]);

  return (
    <div className="avatar-editor">
      <div className="avatar-preview">
        {src ? (
          <img src={src} alt={t('Avatar')} />
        ) : (
          <span aria-hidden="true">
            {Array.from(name.trim())[0]?.toUpperCase() || <UserRound size={25} />}
          </span>
        )}
      </div>
      <div className="avatar-copy">
        <strong>{t('Profile photo')}</strong>
        <small>{t('Optional · PNG, JPG or WebP, up to 5 MB')}</small>
      </div>
      <div className="actions avatar-actions">
        <label className="button file-picker">
          <ImagePlus size={16} aria-hidden="true" />
          {action.pending ? t('Uploading…') : avatar ? t('Change photo') : t('Upload photo')}
          <input
            className="sr-only"
            type="file"
            accept="image/png,image/jpeg,image/webp"
            disabled={action.pending}
            onChange={(event) => {
              const image = event.target.files?.[0];
              event.target.value = '';
              if (!image) return;
              void action.run(async () => {
                const form = new FormData();
                form.set('file', image);
                change((await api<{ url: string }>('/assets/avatar', id, 'POST', form)).url);
              });
            }}
          />
        </label>
        {avatar && (
          <button type="button" className="button button-quiet" onClick={() => change(undefined)}>
            {t('Remove')}
          </button>
        )}
      </div>
      <ErrorMessage message={action.error} />
    </div>
  );
}

const CopilotSidebar = lazy(() => import('./CopilotSidebar'));

export function ProfilePage() {
  const t = useTranslate();
  const { id, language } = useWorkspace();
  const profile = useResource<Profile>('/profile');
  const [managing, setManaging] = useState(false);
  const archives = useResource<Archive[]>('/profile/archives', managing);
  const client = useQueryClient();
  const [showCopilot, setShowCopilot] = useState(false);
  const action = useAction();
  const [edited, setEdited] = useState<ResumeData>();
  const [archive, setArchive] = useState(true);
  const [archiveNote, setArchiveNote] = useState('');
  const [confirmation, setConfirmation] = useState<Confirmation>();
  const data = edited ?? profile.data?.data;

  function save(method: string, path: string, payload?: unknown) {
    return action.run(async () => {
      const next = await api<Profile>(path, id, method, payload);
      client.setQueryData([id, '/profile'], next);
      setEdited(undefined);
      setArchiveNote('');
      await Promise.all([
        client.invalidateQueries({ queryKey: [id, '/profile/archives'] }),
        client.invalidateQueries({ queryKey: [id, '/resumes'] }),
      ]);
      return next;
    });
  }

  const saveEdits =
    data && edited && !action.pending
      ? () => {
          void save('PUT', '/profile', { data, createArchive: archive, archiveNote });
        }
      : undefined;
  useEditorGuard(!!edited, saveEdits);

  if (profile.isPending) return <Loading />;
  if (!data)
    return <ErrorMessage message={profile.error?.message} retry={() => void profile.refetch()} />;
  const revision = profile.data?.revision;
  function replace(input: {
    title: string;
    description: string;
    action: string;
    path: string;
    payload?: unknown;
  }) {
    setConfirmation({
      ...input,
      accept: () => {
        void save('POST', input.path, input.payload).then((result) => {
          if (result) setManaging(false);
        });
      },
    });
  }

  return (
    <>
      <Title
        title={t('Master profile')}
        description={t(
          'Keep your experience and contact details in one place. New résumés start here.',
        )}
      >
        <ColdStartPromptButton />
        <button className="button" onClick={() => setManaging(true)}>
          <Settings2 size={17} />
          {t('Manage profile')}
        </button>
        <button
          className="button primary"
          disabled={!saveEdits}
          onClick={saveEdits}
          data-pin-mobile={!!edited || action.pending || undefined}
          aria-keyshortcuts="Meta+S Control+S"
        >
          <Check size={17} />
          {action.pending ? t('Saving…') : t('Save profile')}
        </button>
        <button
          className="button"
          type="button"
          aria-expanded={showCopilot}
          onClick={() => setShowCopilot((open) => !open)}
        >
          AI Copilot
        </button>
      </Title>
      {showCopilot && (
        <Suspense fallback={<Loading />}>
          <CopilotSidebar
            contextType="profile"
            unsaved={!!edited}
            onClose={() => setShowCopilot(false)}
          />
        </Suspense>
      )}

      <div className="editor-meta" role="status">
        <Pill>
          {t('Profile revision')} {revision}
        </Pill>
        <span className={edited ? 'unsaved-text' : 'saved-text'}>
          {edited ? t('You have unsaved changes') : t('Saved on this device')}
        </span>
      </div>
      {data.work.length === 0 && data.projects.length === 0 && <ColdStartBanner />}
      {!managing && <ErrorMessage message={action.error} />}
      <fieldset className="editor-lock" disabled={action.pending}>
        <ResumeFields
          data={data}
          change={setEdited}
          avatar={
            <AvatarEditor
              name={data.basics.name}
              avatar={data.basics.avatar}
              change={(avatar) =>
                setEdited((previous) => {
                  const current = previous ?? data;
                  return { ...current, basics: { ...current.basics, avatar } };
                })
              }
            />
          }
        />
      </fieldset>

      {managing && (
        <Dialog
          title={t('Manage profile')}
          onDismiss={() => {
            if (!action.pending) setManaging(false);
          }}
          wide
        >
          <div className="dialog-body profile-management">
            <section className="management-section">
              <header>
                <ArchiveIcon size={19} aria-hidden="true" />
                <h3>{t('Profile archives')}</h3>
              </header>
              <label className="checkbox">
                <input
                  type="checkbox"
                  checked={archive}
                  onChange={(event) => setArchive(event.target.checked)}
                />
                {t('Archive the previous revision when saving')}
              </label>
              {archive && (
                <label>
                  {t('Next archive note (optional)')}
                  <input
                    maxLength={1000}
                    value={archiveNote}
                    onChange={(event) => setArchiveNote(event.target.value)}
                  />
                </label>
              )}
              {archives.isPending && <Loading />}
              <ErrorMessage
                message={archives.error?.message}
                retry={() => void archives.refetch()}
              />
              {archives.data?.length === 0 && (
                <p className="muted">
                  {t('No archives yet. Save an edit to keep a revision here.')}
                </p>
              )}
              {!!archives.data?.length && (
                <ul className="archive-list">
                  {archives.data.map((item) => (
                    <li key={item.id}>
                      <div>
                        <strong>
                          {t('Revision')} {item.profileRevision}
                        </strong>
                        <time dateTime={item.createdAt}>
                          {new Date(item.createdAt).toLocaleString(language)}
                        </time>
                        {item.note && <p>{item.note}</p>}
                      </div>
                      <button
                        className="button button-small"
                        disabled={action.pending}
                        onClick={() =>
                          replace({
                            title: t('Restore this archive?'),
                            description: t(
                              'The saved profile will be archived first. Unsaved edits will be replaced.',
                            ),
                            action: t('Restore profile'),
                            path: `/profile/archives/${item.id}/restore`,
                          })
                        }
                      >
                        {t('Restore')}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </section>
            <section className="management-section">
              <h3>{t('Import and export')}</h3>
              <div className="actions">
                <button className="button" onClick={() => saveJson(data, 'profile.json')}>
                  <Download size={16} />
                  {t('Export JSON')}
                </button>
                <ImportFile
                  title={t('Import JSON')}
                  onRead={(input) =>
                    replace({
                      title: t('Import this profile?'),
                      description: t(
                        'Importing replaces this profile and archives the saved version.',
                      ),
                      action: t('Import profile'),
                      path: '/profile/import-json',
                      payload: { data: input },
                    })
                  }
                />
                <button
                  className="button button-quiet"
                  disabled={action.pending}
                  onClick={() =>
                    replace({
                      title: t('Load the sample profile?'),
                      description: t(
                        'The sample replaces this profile and archives the saved version.',
                      ),
                      action: t('Load sample'),
                      path: '/profile/import-demo',
                      payload: { locale: language },
                    })
                  }
                >
                  {t('Load sample')}
                </button>
              </div>
            </section>
            <ErrorMessage message={action.error} />
          </div>
          <div className="dialog-actions">
            <button className="button" disabled={action.pending} onClick={() => setManaging(false)}>
              {t('Done')}
            </button>
          </div>
        </Dialog>
      )}
      <ConfirmationPrompt confirmation={confirmation} dismiss={() => setConfirmation(undefined)} />
    </>
  );
}
