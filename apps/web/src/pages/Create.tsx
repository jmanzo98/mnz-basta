import { ArrowLeft } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { SettingsForm } from '../components/settings/SettingsForm';
import { Button } from '../components/ui/Button';
import { createRoom, errorMessage } from '../lib/connection';
import { loadProfile } from '../lib/guest';
import { useT } from '../lib/i18n';
import { defaultDraft, validateDraft, type SettingsDraft } from '../lib/settingsDraft';
import { toast } from '../store/toasts';

export default function Create() {
  const t = useT();
  const navigate = useNavigate();
  const [draft, setDraft] = useState<SettingsDraft>(() => {
    const nick = loadProfile().nickname.trim();
    return {
      ...defaultDraft(),
      ...(nick ? { name: t('create.roomOf', { name: nick }).slice(0, 40) } : {}),
    };
  });
  const [busy, setBusy] = useState(false);
  const validation = validateDraft(draft);

  async function submit() {
    if (!validation.ok) return;
    setBusy(true);
    const res = await createRoom(validation.settings);
    setBusy(false);
    if (res.ok) navigate(`/room/${res.data.snapshot.code}`, { replace: true });
    else toast.error(errorMessage(res));
  }

  return (
    <main className="mx-auto w-full max-w-5xl px-4 pb-28 pt-4">
      <Link
        to="/"
        className="mb-4 inline-flex items-center gap-1.5 text-sm text-muted hover:text-text"
        data-testid="create-back"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden />
        {t('common.back')}
      </Link>
      <h1 className="mb-6 text-2xl font-bold">{t('create.title')}</h1>
      <SettingsForm value={draft} onChange={setDraft} />
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-bg/90 px-4 py-3 backdrop-blur">
        <div className="mx-auto flex max-w-5xl justify-end">
          <Button
            size="lg"
            className="w-full sm:w-auto"
            data-testid="create-submit"
            disabled={!validation.ok}
            loading={busy}
            onClick={() => void submit()}
          >
            {t('create.submit')}
          </Button>
        </div>
      </div>
    </main>
  );
}
