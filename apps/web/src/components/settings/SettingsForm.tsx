import { EASY_LETTERS, LETTERS, LIMITS, type Letter } from '@basta/shared';
import { Clock, Layers, ListChecks, Settings2, Trophy } from 'lucide-react';
import { useState } from 'react';
import { cn } from '../../lib/cn';
import { useT } from '../../lib/i18n';
import { maxRoundPoints, validateDraft, type SettingsDraft } from '../../lib/settingsDraft';
import { Collapsible } from '../ui/Collapsible';
import { Input } from '../ui/Input';
import { NumberField, Segmented, Switch } from './fields';
import { CategoriesSection } from './CategoriesSection';

interface Props {
  value: SettingsDraft;
  onChange: (next: SettingsDraft) => void;
  /** La sala ya existe y tiene contraseña (no se puede leer, solo reemplazar o quitar). */
  existingPassword?: boolean;
}

export function SettingsForm({ value, onChange, existingPassword = false }: Props) {
  const t = useT();
  const set = (patch: Partial<SettingsDraft>) => onChange({ ...value, ...patch });
  const [pwEnabled, setPwEnabled] = useState(existingPassword || !!value.password);
  const validation = validateDraft(value);

  const letterSet = new Set<Letter>(value.letters);
  const toggleLetter = (l: Letter) => {
    const next = letterSet.has(l) ? value.letters.filter((x) => x !== l) : [...value.letters, l];
    set({ letters: LETTERS.filter((x) => next.includes(x)) });
  };
  const unlimited = value.roundSeconds === null;

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_320px]" data-testid="settings-form">
      <div className="space-y-3">
        <Collapsible title={t('settings.general')} testId="section-general" defaultOpen>
          <div className="space-y-4">
            <Input
              label={t('settings.name')}
              data-testid="settings-name"
              maxLength={LIMITS.roomNameMax}
              value={value.name}
              onChange={(e) => set({ name: e.target.value })}
            />
            <div className="space-y-1.5">
              <span className="text-sm font-medium" id="vis-label">
                {t('settings.visibility')}
              </span>
              <div>
                <Segmented
                  label={t('settings.visibility')}
                  value={value.visibility}
                  onChange={(visibility) => set({ visibility })}
                  options={[
                    {
                      value: 'public',
                      label: t('settings.public'),
                      testId: 'settings-visibility-public',
                    },
                    {
                      value: 'private',
                      label: t('settings.private'),
                      testId: 'settings-visibility-private',
                    },
                  ]}
                />
              </div>
              <p className="text-xs text-muted">
                {value.visibility === 'public'
                  ? t('settings.publicHint')
                  : t('settings.privateHint')}
              </p>
            </div>
            <Switch
              label={t('settings.usePassword')}
              testId="settings-use-password"
              checked={pwEnabled}
              onChange={(on) => {
                setPwEnabled(on);
                set({ password: on ? (existingPassword ? undefined : '') : null });
              }}
            />
            {pwEnabled && (
              <Input
                label={t('settings.password')}
                type="text"
                autoComplete="off"
                data-testid="settings-password"
                maxLength={LIMITS.passwordMax}
                placeholder={existingPassword ? t('settings.passwordUnchanged') : ''}
                value={value.password ?? ''}
                onChange={(e) =>
                  set({
                    password:
                      e.target.value === '' && existingPassword ? undefined : e.target.value,
                  })
                }
              />
            )}
            <div className="grid gap-4 sm:grid-cols-2">
              <NumberField
                label={t('settings.maxPlayers')}
                testId="settings-max-players"
                min={LIMITS.players.min}
                max={LIMITS.players.max}
                value={value.maxPlayers}
                onChange={(maxPlayers) => set({ maxPlayers })}
              />
              <NumberField
                label={t('settings.maxSpectators')}
                testId="settings-max-spectators"
                min={0}
                max={LIMITS.spectatorsMax}
                value={value.maxSpectators}
                onChange={(maxSpectators) => set({ maxSpectators })}
              />
            </div>
            <Switch
              label={t('settings.profanity')}
              hint={t('settings.profanityHint')}
              testId="settings-profanity"
              checked={value.profanityFilter}
              onChange={(profanityFilter) => set({ profanityFilter })}
            />
          </div>
        </Collapsible>

        <Collapsible
          title={t('settings.categories')}
          summary={t('settings.categoriesSummary', { n: value.categories.length })}
          testId="section-categories"
        >
          <CategoriesSection
            value={value.categories}
            onChange={(categories) => set({ categories })}
          />
        </Collapsible>

        <Collapsible
          title={t('settings.letters')}
          summary={t('settings.lettersSummary', { n: value.letters.length })}
          testId="section-letters"
        >
          <div className="space-y-4">
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                data-testid="letters-preset-all"
                onClick={() => set({ letters: [...LETTERS] })}
                className="rounded-[10px] border-2 border-text/40 px-3 py-1.5 text-sm hover:bg-border/40"
              >
                {t('settings.presetAll')}
              </button>
              <button
                type="button"
                data-testid="letters-preset-easy"
                onClick={() => set({ letters: [...EASY_LETTERS] })}
                className="rounded-[10px] border-2 border-text/40 px-3 py-1.5 text-sm hover:bg-border/40"
              >
                {t('settings.presetEasy')}
              </button>
            </div>
            <div className="grid grid-cols-7 gap-1.5 sm:grid-cols-9">
              {LETTERS.map((l) => (
                <button
                  key={l}
                  type="button"
                  aria-pressed={letterSet.has(l)}
                  data-testid={`letter-${l}`}
                  onClick={() => toggleLetter(l)}
                  className={cn(
                    'h-10 rounded-xl border font-display text-base font-bold transition',
                    letterSet.has(l)
                      ? 'border-accent bg-accent/10 text-accent'
                      : 'border-border text-muted line-through opacity-60',
                  )}
                >
                  {l}
                </button>
              ))}
            </div>
          </div>
        </Collapsible>

        <Collapsible
          title={t('settings.time')}
          summary={unlimited ? t('settings.noLimit') : `${value.roundSeconds}s`}
          testId="section-time"
        >
          <div className="space-y-4">
            <Switch
              label={t('settings.noLimit')}
              hint={t('settings.noLimitHint')}
              testId="settings-unlimited"
              checked={unlimited}
              onChange={(on) => set({ roundSeconds: on ? null : 90 })}
            />
            {!unlimited && (
              <NumberField
                label={t('settings.roundSeconds')}
                testId="settings-round-seconds"
                min={LIMITS.roundSeconds.min}
                max={LIMITS.roundSeconds.max}
                step={5}
                value={value.roundSeconds ?? 90}
                onChange={(roundSeconds) => set({ roundSeconds })}
              />
            )}
            <div className="space-y-1.5">
              <span className="text-sm font-medium">{t('settings.voteMode')}</span>
              <div>
                <Segmented
                  label={t('settings.voteMode')}
                  value={value.voteMode}
                  onChange={(voteMode) => set({ voteMode })}
                  options={[
                    {
                      value: 'open',
                      label: t('settings.voteOpen'),
                      testId: 'settings-vote-open',
                    },
                    {
                      value: 'anonymous',
                      label: t('settings.voteAnonymous'),
                      testId: 'settings-vote-anonymous',
                    },
                  ]}
                />
              </div>
              <p className="text-xs text-muted">
                {value.voteMode === 'anonymous'
                  ? t('settings.voteAnonymousHint')
                  : t('settings.voteOpenHint')}
              </p>
            </div>
            <NumberField
              label={t('settings.voteSeconds')}
              testId="settings-vote-seconds"
              min={LIMITS.voteSeconds.min}
              max={LIMITS.voteSeconds.max}
              step={5}
              value={value.voteSeconds}
              onChange={(voteSeconds) => set({ voteSeconds })}
            />
            <div className="space-y-2">
              <span className="text-sm font-medium">{t('settings.endMode')}</span>
              <div>
                <Segmented
                  label={t('settings.endMode')}
                  value={value.end.mode}
                  onChange={(mode) =>
                    set({
                      end:
                        mode === 'rounds'
                          ? { mode, rounds: Math.min(5, value.letters.length || 5) }
                          : { mode, targetPoints: 200 },
                    })
                  }
                  options={[
                    {
                      value: 'rounds',
                      label: t('settings.byRounds'),
                      testId: 'settings-end-rounds',
                    },
                    {
                      value: 'points',
                      label: t('settings.byPoints'),
                      testId: 'settings-end-points',
                    },
                  ]}
                />
              </div>
              {value.end.mode === 'rounds' ? (
                <NumberField
                  label={t('settings.rounds')}
                  testId="settings-rounds"
                  min={LIMITS.rounds.min}
                  max={LIMITS.rounds.max}
                  value={value.end.rounds}
                  onChange={(rounds) => set({ end: { mode: 'rounds', rounds } })}
                />
              ) : (
                <NumberField
                  label={t('settings.targetPoints')}
                  testId="settings-target-points"
                  min={LIMITS.targetPoints.min}
                  max={LIMITS.targetPoints.max}
                  step={10}
                  value={value.end.targetPoints}
                  onChange={(targetPoints) => set({ end: { mode: 'points', targetPoints } })}
                />
              )}
            </div>
          </div>
        </Collapsible>

        <Collapsible title={t('settings.scoring')} testId="section-scoring">
          <div className="space-y-3">
            <div className="grid gap-4 sm:grid-cols-2">
              <NumberField
                label={t('settings.uniquePoints')}
                testId="scoring-unique"
                min={0}
                max={100}
                value={value.scoring.uniquePoints}
                onChange={(n) => set({ scoring: { ...value.scoring, uniquePoints: n } })}
              />
              <NumberField
                label={t('settings.duplicatePoints')}
                testId="scoring-duplicate"
                min={0}
                max={100}
                value={value.scoring.duplicatePoints}
                onChange={(n) => set({ scoring: { ...value.scoring, duplicatePoints: n } })}
              />
            </div>
            <Switch
              label={t('settings.soloBonus')}
              testId="scoring-solo-enabled"
              checked={value.scoring.soloBonusEnabled}
              onChange={(v) => set({ scoring: { ...value.scoring, soloBonusEnabled: v } })}
            />
            {value.scoring.soloBonusEnabled && (
              <NumberField
                label={t('settings.soloPoints')}
                testId="scoring-solo"
                min={0}
                max={200}
                value={value.scoring.soloPoints}
                onChange={(n) => set({ scoring: { ...value.scoring, soloPoints: n } })}
              />
            )}
            <Switch
              label={t('settings.stopBonus')}
              testId="scoring-stop-bonus-enabled"
              checked={value.scoring.stopBonusEnabled}
              onChange={(v) => set({ scoring: { ...value.scoring, stopBonusEnabled: v } })}
            />
            {value.scoring.stopBonusEnabled && (
              <NumberField
                label={t('settings.stopBonusPoints')}
                testId="scoring-stop-bonus"
                min={0}
                max={100}
                value={value.scoring.stopBonusPoints}
                onChange={(n) => set({ scoring: { ...value.scoring, stopBonusPoints: n } })}
              />
            )}
            <Switch
              label={t('settings.stopPenalty')}
              testId="scoring-stop-penalty-enabled"
              checked={value.scoring.stopPenaltyEnabled}
              onChange={(v) => set({ scoring: { ...value.scoring, stopPenaltyEnabled: v } })}
            />
            {value.scoring.stopPenaltyEnabled && (
              <NumberField
                label={t('settings.stopPenaltyPoints')}
                testId="scoring-stop-penalty"
                min={0}
                max={100}
                value={value.scoring.stopPenaltyPoints}
                onChange={(n) => set({ scoring: { ...value.scoring, stopPenaltyPoints: n } })}
              />
            )}
          </div>
        </Collapsible>
      </div>

      <aside className="lg:sticky lg:top-4 lg:self-start" aria-label={t('settings.preview')}>
        <div className="card space-y-3 p-5" data-testid="settings-preview">
          <h3 className="font-semibold">{t('settings.preview')}</h3>
          <ul className="space-y-2 text-sm">
            <PreviewRow
              icon={Settings2}
              text={`${value.name || '—'} · ${value.visibility === 'public' ? t('settings.public') : t('settings.private')}`}
            />
            <PreviewRow
              icon={Layers}
              text={t('settings.previewPlayers', { n: value.maxPlayers })}
            />
            <PreviewRow
              icon={ListChecks}
              text={t('settings.previewCats', {
                n: value.categories.length,
                letters: value.letters.length,
              })}
            />
            <PreviewRow
              icon={Clock}
              text={
                (unlimited ? t('settings.noLimit') : `${value.roundSeconds}s`) +
                ' · ' +
                (value.end.mode === 'rounds'
                  ? t(value.end.rounds === 1 ? 'settings.previewRound' : 'settings.previewRounds', {
                      n: value.end.rounds,
                    })
                  : t('settings.previewPoints', { n: value.end.targetPoints }))
              }
            />
            <PreviewRow
              icon={Trophy}
              text={t('settings.previewMax', { n: maxRoundPoints(value) })}
            />
          </ul>
          {!validation.ok && (
            <div
              role="alert"
              data-testid="settings-errors"
              className="rounded-[10px] bg-danger/10 p-3 text-xs text-danger"
            >
              <p className="mb-1 font-semibold">{t('settings.invalid')}</p>
              <ul className="list-inside list-disc">
                {validation.issues.slice(0, 5).map((i, idx) => (
                  <li key={idx}>
                    {i.path ? `${i.path}: ` : ''}
                    {i.message}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </aside>
    </div>
  );
}

function PreviewRow({ icon: Icon, text }: { icon: typeof Clock; text: string }) {
  return (
    <li className="flex items-start gap-2">
      <Icon className="mt-0.5 h-4 w-4 shrink-0 text-muted" aria-hidden />
      <span>{text}</span>
    </li>
  );
}
