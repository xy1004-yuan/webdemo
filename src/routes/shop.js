import { Router } from 'express';
import { requireAuth } from '../auth.js';
import { buyItem, equipItem, getShopState, settlePendingDays } from '../economy.js';
import { ITEMS, SLOTS } from '../../public/js/shopCatalog.js';

export const shopRouter = Router();
shopRouter.use(requireAuth);

shopRouter.get('/shop', async (req, res) => {
  const settlement = await settlePendingDays(req.user.id);
  const state = await getShopState(req.user.id);
  res.json({ ...state, items: ITEMS, slots: SLOTS, settlement });
});

shopRouter.get('/settlement', async (req, res) => {
  const result = await settlePendingDays(req.user.id);
  res.json(result);
});

shopRouter.post('/shop/buy', async (req, res) => {
  await settlePendingDays(req.user.id);
  const result = await buyItem(req.user.id, req.body?.itemId);
  res.json(result);
});

shopRouter.post('/shop/equip', async (req, res) => {
  const result = await equipItem(req.user.id, req.body?.slot, req.body?.itemId ?? null);
  res.json(result);
});
