import { handleMyBotsCommand, handleMyBotMenu, handleEditBotMenu, handleBotTokenMenu, handleBotSettingsMenu } from './mybots.command.js';
import { createSession } from '../services/session.service.js';

export async function handleMyBotsCallback(context) {
  const { userId, callbackData } = context;

  if (typeof callbackData !== 'string' || !callbackData.trim()) {
    throw new Error('Не передан callbackData.');
  }

  const parts = callbackData.split(':');

  if (callbackData === 'mybots') {
    return handleMyBotsCommand({ userId });
  }

  if (parts[0] === 'mybot' && parts[1] === 'edit' && parts[2] === 'name' && parts.length === 4) {
    const targetBotId = parts[3];

    await createSession({ botId: context.botId, conversationId: context.conversationId, command: 'setname', step: 'waiting_for_name', data: { botId: targetBotId } });

    return { text: 'OK. Send me the new name for your bot.' };
  }

  if (parts[0] === 'mybot' && parts[1] === 'settings' && parts.length === 3) {
    return handleBotSettingsMenu({
      userId,
      botId: parts[2],
    });
  }

  if (parts[0] === 'mybot' && parts[1] === 'token' && parts[2] === 'revoke' && parts.length === 4) {
    const botId = parts[3];

    return handleBotTokenMenu({ userId, botId, regenerate: true });
  }

  if (parts[0] === 'mybot' && parts[1] === 'token' && parts.length === 3) {
    return handleBotTokenMenu({
      userId,
      botId: parts[2],
    });
  }

  if (parts[0] === 'mybot' && parts[1] === 'edit' && parts.length === 3) {
    return handleEditBotMenu({
      userId,
      botId: parts[2],
    });
  }

  if (parts[0] === 'mybot' && parts.length === 2) {
    return handleMyBotMenu({
      userId,
      botId: parts[1],
    });
  }

  throw new Error('Неизвестное действие inline-кнопки.');
}
