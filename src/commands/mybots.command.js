import { getUserBots, getBotById } from '../services/bot.service.js';

function toCamelCase(username) {
  return username
    .split(/[_\-\s]+/)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1).toLowerCase())
    .join('');
}

export async function handleMyBotsCommand(context) {
  const { userId } = context;
  const bots = await getUserBots(userId);
  const regularBots = bots.filter((bot) => bot.isSystem !== true && bot.ownerType !== 'system');

  if (regularBots.length === 0) {
    return {
      text: 'У вас пока нет созданных ботов.\n\n' + 'Используйте /newbot, чтобы создать своего первого бота.' };
  }

  const buttons = regularBots.map((bot, index) => ({
    text: `@${bot.username}`,
    callbackData: `mybot:${bot.id}`,
    colSpan: regularBots.length % 2 !== 0 && index === regularBots.length - 1 ? 2 : 1,
  }));

  return {
    text: 'Выберите бота из списка ниже:',
    metadata: { keyboard: { type: 'inline', columns: 2, buttons } },
  };
}

export async function handleMyBotMenu(context) {
  const { userId, botId } = context;
  const bot = await getBotById(userId, botId);
  const username = toCamelCase(bot.username);

  return {
    text: `Держите: ${bot.name}\n[@${username}](https://go.chatify.inputstudios.ru/${username}).\nЧто бы вы хотели сделать со своим ботом?`,
    metadata: {
      keyboard: {
        type: 'inline',
        columns: 2,
        buttons: [
          {
            text: 'API Token',
            callbackData: `mybot:token:${bot.id}`,
          },
          {
            text: 'Edit Bot',
            callbackData: `mybot:edit:${bot.id}`,
          },
          {
            text: 'Bot Settings',
            callbackData: `mybot:settings:${bot.id}`,
          },
          {
            text: 'Payments',
            callbackData: `mybot:payments:${bot.id}`,
          },
          {
            text: 'Transfer Ownership',
            callbackData: `mybot:transfer:${bot.id}`,
          },
          {
            text: 'Delete Bot',
            callbackData: `mybot:delete:${bot.id}`,
          },
          {
            text: '« Back to Bot List',
            callbackData: 'mybots',
            colSpan: 2,
          },
        ],
      },
    },
  };
}

export async function handleEditBotMenu(context) {
  const { userId, botId } = context;
  const bot = await getBotById(userId, botId);
  const username = toCamelCase(bot.username);

  return {
    text:
      `Edit [@${username}](https://go.chatify.inputstudios.ru/${username}) info.\n\n` +
      `Name: ${bot.name}  \n` +
      `About: 🚫  \n` +
      `Description: 🚫  \n` +
      `Description picture: 🚫 no description picture  \n` +
      `Botpic: 🖼 has a botpic  \n` +
      `Commands: no commands yet  \n` +
      `Privacy Policy: 🚫`,
    metadata: {
      keyboard: {
        type: 'inline',
        columns: 2,
        buttons: [
          {
            text: 'Edit Name',
            callbackData: `mybot:edit:name:${bot.id}`,
          },
          {
            text: 'Edit About',
            callbackData: `mybot:edit:about:${bot.id}`,
          },
          {
            text: 'Edit Description',
            callbackData: `mybot:edit:description:${bot.id}`,
          },
          {
            text: 'Edit Description Picture',
            callbackData: `mybot:edit:description_picture:${bot.id}`,
          },
          {
            text: 'Edit Botpic',
            callbackData: `mybot:edit:botpic:${bot.id}`,
          },
          {
            text: 'Edit Commands',
            callbackData: `mybot:edit:commands:${bot.id}`,
          },
          {
            text: 'Edit Privacy Policy',
            callbackData: `mybot:edit:privacy_policy:${bot.id}`,
          },
          {
            text: '« Back to Bot List',
            callbackData: 'mybots',
          },
        ],
      },
    },
  };
}
