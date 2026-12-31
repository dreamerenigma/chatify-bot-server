import { Router } from 'express';
import { requireAuth } from '../config/middleware/auth.js';
import {getUserBots, getBotById, getPublicBotByUsername, createBot, updateBot, deleteBot, addBotUser } from '../services/bot.service.js';

const router = Router();

router.get('/username/:username', async (req, res) => {
  try {
    const bot = await getPublicBotByUsername(req.params.username);

    return res.json({ status: 'ok', bot });
  } catch (error) {
    return handleError(error, res);
  }
});

router.use(requireAuth);

function handleError(error, res) {
  if (error.code === 'BOT_NOT_FOUND') {
    return res.status(404).json({ error: 'bot_not_found', message: 'Бот не найден.' });
  }

  if (error.code === 'USERNAME_TAKEN') {
    return res.status(409).json({ error: 'username_taken', message: error.message });
  }

  if (error.code === 'VALIDATION_ERROR' || error.code === 'SYSTEM_BOT_FORBIDDEN') {
    return res.status(400).json({ error: error.code.toLowerCase(), message: error.message });
  }

  console.error('Bots API error:', error.message);

  return res.status(500).json({ error: 'internal_server_error', message: 'Не удалось выполнить операцию с ботом.' });
}

router.get('/', async (req, res) => {
  try {
    const bots = await getUserBots(req.user.uid);
    return res.json({ status: 'ok', bots });
  } catch (error) {
    return handleError(error, res);
  }
});

router.get('/:botId', async (req, res) => {
  try {
    const bot = await getBotById(req.user.uid, req.params.botId);
    return res.json({ status: 'ok', bot });
  } catch (error) {
    return handleError(error, res);
  }
});

router.post('/', async (req, res) => {
  try {
    const bot = await createBot(req.user.uid, req.body ?? {});
    return res.status(201).json({ status: 'ok', bot });
  } catch (error) {
    return handleError(error, res);
  }
});

router.patch('/:botId', async (req, res) => {
  try {
    const bot = await updateBot(req.user.uid, req.params.botId, req.body ?? {});

    return res.json({ status: 'ok', bot });
  } catch (error) {
    return handleError(error, res);
  }
});

router.delete('/:botId', async (req, res) => {
  try {
    await deleteBot(req.user.uid, req.params.botId);
    return res.status(204).end();
  } catch (error) {
    return handleError(error, res);
  }
});

router.post('/:botId/add-user', async (req, res) => {
  try {
    const bot = await addBotUser(req.user.uid, req.params.botId);

    return res.json({ status: 'ok', bot });
  } catch (error) {
    return handleError(error, res);
  }
});

export default router;
