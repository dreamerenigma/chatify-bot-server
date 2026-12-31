import { handleMyBotsCommand, handleMyBotMenu, handleEditBotMenu } from './mybots.command.js';
import { createSession } from '../services/session.service.js';

export async function handleMyBotsCallback(context) {
  const { userId, callbackData } = context;
    const parts = callbackData.split(':');

  if (typeof callbackData !== 'string' || !callbackData.trim()) {
    throw new Error('Не передан callbackData.');
  }

  if (callbackData === 'mybots') {
    return handleMyBotsCommand({ userId });
  }

  if (parts[0] === 'mybot' && parts[1] === 'edit' && parts[2] === 'name' && parts.length === 4) {
    const targetBotId = parts[3];

    await createSession({ botId: context.botId, conversationId: context.conversationId, command: 'setname', step: 'waiting_for_name', data: { botId: targetBotId } });

    const menu = await handleEditBotMenu({ userId, botId: targetBotId });

    return {  ...menu, text: `${menu.text}\n\nSend me the new name for your bot.` };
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
