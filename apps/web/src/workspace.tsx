import { Suspense, lazy, useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Link,
  Navigate,
  NavLink,
  Route,
  Routes,
  useBlocker,
  useLocation,
  useNavigate,
  useParams,
} from 'react-router-dom';
import {
  Check,
  ChevronDown,
  ChevronRight,
  ContactRound,
  FilePenLine,
  Files,
  HardDrive,
  Languages,
  LayoutTemplate,
  Plus,
  UserRound,
} from 'lucide-react';
import { api, type User } from './api';
import { ConfirmDialog, ErrorMessage, Loading, Popover } from './components';
import { ProfilePage } from './profile';
import { ResumesPage } from './resumes';
import { StudioPage } from './StudioPage';
import { VersionsPage } from './VersionsPage';
import { TemplatesPage } from './templates';
import { useAction, useTranslate, useWorkspace } from './state';

const TemplateEditorPage = lazy(() => import('./template-editor'));

function Brand() {
  const t = useTranslate();
  return (
    <Link className="brand" to="/profile">
      <span className="brand-icon">
        <FilePenLine size={20} aria-hidden="true" />
      </span>
      <span>{t('Résumé Studio')}</span>
    </Link>
  );
}

function UserAvatar({ user }: { user: User }) {
  return (
    <span className="user-avatar" aria-hidden="true">
      {Array.from(user.displayName.trim())[0]?.toUpperCase() || <UserRound size={15} />}
    </span>
  );
}

function Onboarding({ users, select }: { users: User[]; select: (user: User) => void }) {
  const t = useTranslate();
  const language = useWorkspace((state) => state.language);
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [locale, setLocale] = useState(language);
  const [demo, setDemo] = useState(true);
  const action = useAction();

  return (
    <div className="onboarding">
      <div className="onboarding-art">
        <div className="onboarding-copy">
          <HardDrive size={21} aria-hidden="true" />
          <h2>{t('Your personal résumé space')}</h2>
          <p>{t('Organize your experience locally and keep a separate résumé for every role.')}</p>
        </div>
        <div className="onboarding-paper paper-back" aria-hidden="true" />
        <div className="onboarding-paper paper-front" aria-hidden="true">
          <span />
          <span />
          <span />
          <span />
          <span />
        </div>
      </div>
      <div className="onboarding-options">
        {!!users.length && (
          <section className="existing-users">
            <h2>{t('Open a workspace')}</h2>
            <div className="workspace-list">
              {users.map((user) => (
                <button
                  type="button"
                  className="workspace-user"
                  key={user.id}
                  onClick={() => select(user)}
                >
                  <UserAvatar user={user} />
                  <span>
                    <strong>{user.displayName}</strong>
                    <small>{user.id}</small>
                  </span>
                </button>
              ))}
            </div>
          </section>
        )}
        <section className="onboarding-form">
          <h1>{t('Create a local workspace')}</h1>
          <form
            className="form-stack"
            onSubmit={(event) => {
              event.preventDefault();
              void action.run(async () => {
                const user = await api<User>('/users', undefined, 'POST', {
                  displayName: name.trim(),
                  id: slug.trim() || undefined,
                  preferredLocale: locale,
                  seedDemoProfile: demo,
                });
                select(user);
              });
            }}
          >
            <label>
              {t('Display name')}
              <input
                autoComplete="nickname"
                required
                maxLength={80}
                value={name}
                onChange={(event) => setName(event.target.value)}
              />
            </label>
            <label>
              {t('Preferred language')}
              <select
                value={locale}
                onChange={(event) => setLocale(event.target.value as typeof locale)}
              >
                <option value="zh-CN">中文</option>
                <option value="en-US">English</option>
              </select>
            </label>
            <details className="disclosure">
              <summary>
                {t('Advanced settings')}
                <ChevronDown size={15} aria-hidden="true" />
              </summary>
              <label>
                {t('User ID (optional)')}
                <input
                  value={slug}
                  pattern={String.raw`[a-z0-9][a-z0-9_\x2d]{1,38}[a-z0-9]`}
                  title={t('Use 3–40 lowercase letters, numbers, hyphens, or underscores.')}
                  onChange={(event) => setSlug(event.target.value)}
                />
              </label>
            </details>
            <label className="checkbox sample-choice">
              <input
                type="checkbox"
                checked={demo}
                onChange={(event) => setDemo(event.target.checked)}
              />
              {t('Load a sample profile')}
            </label>
            <ErrorMessage message={action.error} />
            <button
              className="button primary onboarding-submit"
              disabled={action.pending || !name.trim()}
            >
              <Plus size={17} />
              {t('Create workspace')}
            </button>
          </form>
        </section>
      </div>
    </div>
  );
}

function TemplateEditorRoute() {
  const { id } = useParams();
  return (
    <Suspense fallback={<Loading />}>
      <TemplateEditorPage key={id} />
    </Suspense>
  );
}

function StudioRoute() {
  const { id } = useParams();
  return <StudioPage key={id} />;
}

function VersionsRoute() {
  const { id } = useParams();
  return <VersionsPage key={id} />;
}

export function App() {
  const t = useTranslate();
  const { id, language, select, setLanguage, setDirty } = useWorkspace();
  const users = useQuery({ queryKey: ['users'], queryFn: () => api<User[]>('/users') });
  const client = useQueryClient();
  const navigate = useNavigate();
  const location = useLocation();
  const active = users.data?.find((user) => user.id === id);
  const [switchTarget, setSwitchTarget] = useState<User>();
  const onboarding = location.pathname === '/onboarding' || (!active && !users.isPending);

  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);

  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      useWorkspace.getState().dirty && currentLocation.pathname !== nextLocation.pathname,
  );

  function switchUser(user: User) {
    setDirty(false);
    client.clear();
    select(user.id, user.preferredLocale);
    navigate('/profile', { replace: true });
  }

  function requestSwitch(user: User) {
    if (user.id === id && !onboarding) return;
    if (useWorkspace.getState().dirty) setSwitchTarget(user);
    else switchUser(user);
  }

  const navigation = [
    { path: '/profile', label: t('Profile'), Icon: ContactRound },
    { path: '/templates', label: t('Templates'), Icon: LayoutTemplate },
    { path: '/resumes', label: t('Resumes'), Icon: Files },
  ];
  const current = navigation.find((item) => location.pathname.startsWith(item.path));
  const child = location.pathname.endsWith('/edit')
    ? t('Customize template')
    : location.pathname.endsWith('/studio')
      ? t('Edit résumé')
      : location.pathname.endsWith('/versions')
        ? t('Version history')
        : undefined;

  return (
    <div className={`app-layout${onboarding ? ' app-onboarding' : ''}`}>
      <a href="#workspace-content" className="skip-link">
        {t('Skip to content')}
      </a>
      {!onboarding && (
        <aside className="app-sidebar">
          <Brand />
          <nav className="primary-nav" aria-label={t('Main navigation')}>
            {navigation.map(({ path, label, Icon }) => (
              <NavLink key={path} to={path}>
                <Icon size={19} strokeWidth={1.8} aria-hidden="true" />
                <span>{label}</span>
              </NavLink>
            ))}
          </nav>
          <div className="sidebar-foot">
            <HardDrive size={16} aria-hidden="true" />
            <span>{t('Stored on this device')}</span>
          </div>
        </aside>
      )}
      <div className="app-main">
        <header className="workspace-bar">
          {onboarding ? (
            <Brand />
          ) : (
            <div className="breadcrumbs">
              {current && child ? (
                <>
                  <Link to={current.path}>{current.label}</Link>
                  <ChevronRight size={14} aria-hidden="true" />
                  <span>{child}</span>
                </>
              ) : (
                <span>{t('Personal workspace')}</span>
              )}
            </div>
          )}
          <div className="account-tools">
            <button
              className="button button-quiet language-button"
              type="button"
              aria-label={
                language === 'zh-CN'
                  ? t('Switch interface to English')
                  : t('Switch interface to Chinese')
              }
              onClick={() => setLanguage(language === 'zh-CN' ? 'en-US' : 'zh-CN')}
            >
              <Languages size={17} aria-hidden="true" />
              <span>{language === 'zh-CN' ? 'EN' : '中文'}</span>
            </button>
            {!!users.data?.length && (
              <Popover
                label={t('Switch user')}
                className="user-menu"
                displayLabel={active?.displayName}
                icon={active ? <UserAvatar user={active} /> : <UserRound size={17} />}
              >
                <div className="menu-heading">{active?.displayName ?? t('Choose workspace')}</div>
                {users.data.map((user) => (
                  <button
                    type="button"
                    className="menu-item"
                    key={user.id}
                    onClick={() => requestSwitch(user)}
                  >
                    <UserAvatar user={user} />
                    <span className="menu-text">{user.displayName}</span>
                    {user.id === id && <Check size={15} aria-label={t('Current workspace')} />}
                  </button>
                ))}
                <div className="menu-divider" />
                <Link className="menu-item" to="/onboarding">
                  <Plus size={17} />
                  {t('New local user')}
                </Link>
              </Popover>
            )}
          </div>
        </header>
        <main className="shell" id="workspace-content" key={id} tabIndex={-1}>
          {users.isPending ? (
            <Loading />
          ) : users.isError ? (
            <ErrorMessage message={users.error.message} retry={() => void users.refetch()} />
          ) : (
            <Routes>
              <Route
                path="/onboarding"
                element={<Onboarding users={users.data} select={switchUser} />}
              />
              {!active ? (
                <Route path="*" element={<Navigate to="/onboarding" replace />} />
              ) : (
                <>
                  <Route path="/profile" element={<ProfilePage />} />
                  <Route path="/templates" element={<TemplatesPage />} />
                  <Route path="/templates/:id/edit" element={<TemplateEditorRoute />} />
                  <Route path="/resumes" element={<ResumesPage />} />
                  <Route path="/resumes/:id/studio" element={<StudioRoute />} />
                  <Route path="/resumes/:id/versions" element={<VersionsRoute />} />
                  <Route path="*" element={<Navigate to="/profile" replace />} />
                </>
              )}
            </Routes>
          )}
        </main>
      </div>
      {(blocker.state === 'blocked' || switchTarget) && (
        <ConfirmDialog
          onDismiss={() => {
            setSwitchTarget(undefined);
            if (blocker.state === 'blocked') blocker.reset();
          }}
          confirmation={{
            title: t('You have unsaved changes'),
            description: t('Leaving will discard your edits. Cancel to save them first.'),
            action: t('Discard changes and leave'),
            danger: true,
            accept: () => {
              if (switchTarget) {
                setSwitchTarget(undefined);
                switchUser(switchTarget);
              } else if (blocker.state === 'blocked') blocker.proceed();
            },
          }}
        />
      )}
    </div>
  );
}
