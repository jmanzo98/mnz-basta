import {
  makeDefaultSettings,
  RoomSettingsSchema,
  type RoomSettings,
  type RoomSettingsPatch,
  type RoomSnapshot,
} from '@basta/shared';

/**
 * Borrador editable de la configuración. `password: undefined` significa "sin cambios"
 * (solo al editar una sala existente, donde el servidor no revela la contraseña).
 */
export type SettingsDraft = Omit<RoomSettings, 'password'> & {
  password: string | null | undefined;
};

export function defaultDraft(): SettingsDraft {
  return makeDefaultSettings();
}

export function draftFromSnapshot(s: RoomSnapshot['settings']): SettingsDraft {
  const rest: Partial<RoomSnapshot['settings']> = { ...s };
  delete rest.hasPassword;
  return { ...(rest as Omit<RoomSnapshot['settings'], 'hasPassword'>), password: undefined };
}

export type DraftValidation =
  { ok: true; settings: RoomSettings } | { ok: false; issues: { path: string; message: string }[] };

export function validateDraft(d: SettingsDraft): DraftValidation {
  const r = RoomSettingsSchema.safeParse({ ...d, password: d.password ?? null });
  if (r.success) return { ok: true, settings: r.data };
  return {
    ok: false,
    issues: r.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
  };
}

export function draftToPatch(d: SettingsDraft): RoomSettingsPatch {
  const { password, ...rest } = d;
  return password === undefined ? rest : { ...rest, password };
}

/** Puntaje teórico máximo por ronda, para la vista previa. */
export function maxRoundPoints(d: SettingsDraft): number {
  const per = d.scoring.soloBonusEnabled
    ? Math.max(d.scoring.soloPoints, d.scoring.uniquePoints)
    : d.scoring.uniquePoints;
  return per * d.categories.length + (d.scoring.stopBonusEnabled ? d.scoring.stopBonusPoints : 0);
}
