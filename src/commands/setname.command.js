import { updateBot } from '../services/bot.service.js';
import { deleteSession } from '../services/session.service.js';

export async function handleSetNameCommand(context) {
  const { botId, conversationId, userId, text, session } = context;

  if (!session || session.command !== 'setname') {
    return {
      text: 'Сценарий изменения имени не найден. Попробуйте ещё раз.',
    };
  }

  if (session.step === 'waiting_for_name') {
    const name = typeof text === 'string' ? text.trim() : '';

    if (name.length < 3 || name.length > 64) {
      return {
        text: 'Название должно содержать от 3 до 64 символов. Попробуйте ещё раз.',
      };
    }

    const targetBotId = session.data?.botId;

    if (typeof targetBotId !== 'string' || !targetBotId.trim()) {
      await deleteSession(botId, conversationId);

      return {
        text: 'Не удалось определить бота. Попробуйте начать редактирование заново.',
      };
    }

    const updatedBot = await updateBot(userId, targetBotId, { name });

    await deleteSession(botId, conversationId);

    return {
      text: `Имя вашего бота успешно изменено на "${updatedBot.name}".`,
    };
  }

  return {
    text: 'Сценарий изменения имени находится в неизвестном состоянии. Используйте /cancel и попробуйте снова.',
  };
}
