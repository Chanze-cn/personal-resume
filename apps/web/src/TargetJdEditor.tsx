import { useQueryClient } from '@tanstack/react-query';
import { api, type TargetJd } from './api';
import { ErrorMessage, Loading } from './components';
import { useAction, useLocalizedText, useResource, useWorkspace } from './state';

export function TargetJdEditor({ resumeId }: { resumeId: string }) {
  const t = useLocalizedText();
  const id = useWorkspace((state) => state.id);
  const client = useQueryClient();
  const action = useAction();
  const path = '/resumes/' + resumeId + '/jd';
  const resource = useResource<TargetJd | null>(path);
  const jd = resource.data;
  return (
    <details className="card">
      <summary>{t('目标岗位 JD', 'Target job description')}</summary>
      {resource.isPending && <Loading />}
      <ErrorMessage message={resource.error?.message || action.error} />
      {jd !== undefined && (
        <form
          key={jd?.updatedAt ?? 'new'}
          className="field-stack"
          onSubmit={(event) => {
            event.preventDefault();
            const form = new FormData(event.currentTarget);
            void action.run(async () => {
              const saved = await api<TargetJd>(path, id, 'PUT', {
                companyName: form.get('companyName'),
                roleTitle: form.get('roleTitle'),
                rawText: form.get('rawText'),
                parsedJson: jd?.parsedJson,
              });
              client.setQueryData([id, path], saved);
            });
          }}
        >
          <label>
            {t('公司', 'Company')}
            <input name="companyName" defaultValue={jd?.companyName} maxLength={200} />
          </label>
          <label>
            {t('岗位', 'Role')}
            <input name="roleTitle" defaultValue={jd?.roleTitle} maxLength={200} />
          </label>
          <label>
            {t('岗位描述', 'Job description')}
            <textarea
              name="rawText"
              defaultValue={jd?.rawText}
              required
              maxLength={100000}
              rows={5}
            />
          </label>
          <div className="actions">
            <button className="button" disabled={action.pending}>
              {t('保存 JD', 'Save JD')}
            </button>
            {jd && (
              <button
                type="button"
                className="button"
                disabled={action.pending}
                onClick={() =>
                  void action.run(async () => {
                    await api(path, id, 'DELETE');
                    client.setQueryData([id, path], null);
                  })
                }
              >
                {t('移除 JD', 'Remove JD')}
              </button>
            )}
          </div>
        </form>
      )}
    </details>
  );
}
