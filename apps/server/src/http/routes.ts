import express, { type Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { z } from 'zod';
import {
  DEFAULT_AVATAR_ID,
  GuestIdSchema,
  GuestProfileSchema,
  SavedCategorySetSchema,
} from '@basta/shared';
import type { RoomManager } from '../game/RoomManager';
import type { Persistence } from '../persistence/Persistence';

const ProfileBody = GuestProfileSchema.pick({ nickname: true, avatarId: true });

export function createApiRouter(deps: { manager: RoomManager; persistence: Persistence }): Router {
  const { manager, persistence } = deps;
  const router = express.Router();

  router.use(
    rateLimit({ windowMs: 60_000, limit: 240, standardHeaders: true, legacyHeaders: false }),
  );

  router.get('/rooms', async (_req, res) => {
    res.json(await manager.listPublic());
  });

  router.post('/rooms/quick', async (_req, res) => {
    const code = await manager.quickPlay();
    if (!code) return void res.status(404).json({ error: 'No hay salas disponibles' });
    res.json({ code });
  });

  router.param('guestId', (_req, res, next, value: string) => {
    if (!GuestIdSchema.safeParse(value).success) {
      return void res.status(400).json({ error: 'guestId inválido' });
    }
    next();
  });

  router.get('/guests/:guestId/profile', async (req, res) => {
    const profile = await persistence.getProfile(String(req.params.guestId));
    if (!profile) return void res.status(404).json({ error: 'Perfil no encontrado' });
    res.json(profile);
  });

  router.put('/guests/:guestId/profile', async (req, res) => {
    const body = ProfileBody.safeParse(req.body);
    if (!body.success) return void res.status(400).json({ error: z.prettifyError(body.error) });
    res.json(await persistence.upsertProfile(String(req.params.guestId), body.data));
  });

  router.get('/guests/:guestId/category-sets', async (req, res) => {
    res.json(await persistence.listSets(String(req.params.guestId)));
  });

  router.post('/guests/:guestId/category-sets', async (req, res) => {
    const body = SavedCategorySetSchema.safeParse(req.body);
    if (!body.success) return void res.status(400).json({ error: z.prettifyError(body.error) });
    const guestId = String(req.params.guestId);
    if (!(await persistence.getProfile(guestId))) {
      await persistence.upsertProfile(guestId, {
        nickname: 'Invitado',
        avatarId: DEFAULT_AVATAR_ID,
      });
    }
    const saved = await persistence.saveSet(guestId, body.data);
    if (!saved) return void res.status(409).json({ error: 'Máximo de sets alcanzado' });
    res.status(201).json(saved);
  });

  router.delete('/guests/:guestId/category-sets/:name', async (req, res) => {
    const removed = await persistence.deleteSet(
      String(req.params.guestId),
      String(req.params.name),
    );
    res.status(removed ? 204 : 404).end();
  });

  return router;
}
