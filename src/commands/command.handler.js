import { getCommand } from './command.registry.js';
import { getCurrentSession, deleteSession } from '../services/session.service.js';

const COMMAND_PREFIX = '/';

function parseCommand(text) {
  if (typeof text !== 'string') {
    return null;
  }

  const trimmedText = text.trim();

  if (!trimmedText.startsWith(COMMAND_PREFIX)) {
    return null;
  }

  const [rawCommand] = trimmedText.split(/\s+/);
  const commandName = rawCommand.slice(COMMAND_PREFIX.length).split('@')[0].toLowerCase();

  if (!/^[a-z0-9_]+$/.test(commandName)) {
    return null;
  }

  return commandName;
}

export async function handleCommand({ botId, conversationId, userId, text }) {
  if (typeof botId !== 'string' || typeof conversationId !== 'string' || typeof userId !== 'string' || typeof text !== 'string' || !text.trim()) {
    return { handled: false };
  }

  const commandName = parseCommand(text);
  const session = await getCurrentSession(botId, conversationId);

  if (commandName === 'start') {
    if (session) {
      await deleteSession(botId, conversationId);
    }

    return {
      handled: true,
      response: { text: 'Привет! 👋 Добро пожаловать в Chatify.\n\nИспользуйте /newbot, чтобы создать своего первого бота, или /mybots, чтобы посмотреть существующих.' },
    };
  }

  if (commandName === 'cancel') {
    const command = getCommand('cancel');

    if (!command) {
      return {
        handled: true,
        response: { text: 'Команда /cancel временно недоступна.' },
      };
    }

    return {
      handled: true,
      response: await command.handler({ botId, conversationId, userId, text: text.trim(), session }),
    };
  }

  if (commandName) {
    const command = getCommand(commandName);

    if (!command) {
      return {
        handled: true,
        response: { text: `Команда /${commandName} не найдена.\n\nИспользуйте /newbot, чтобы создать нового бота.` },
      };
    }

    if (session) {
      await deleteSession(botId, conversationId);
    }

    return {
      handled: true,
      response: await command.handler({ botId, conversationId, userId, text: text.trim(), session: null }),
    };
  }

  if (session) {
    const command = getCommand(session.command);

    if (!command) {
      return {
        handled: true,
        response: { text: 'Активный сценарий больше не поддерживается. Используйте /cancel, чтобы завершить его.' },
      };
    }

    return {
      handled: true,
      response: await command.handler({ botId, conversationId, userId, text: text.trim(), session }),
    };
  }

  return { handled: false };
}
