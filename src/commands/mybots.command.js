import { getUserBots, getBotById, getBotToken, regenerateBotToken } from '../services/bot.service.js';

function toCamelCase(username) {
  return username.split(/[_\-\s]+/).map((part) => part.charAt(0).toUpperCase() + part.slice(1).toLowerCase()).join('');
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

export async function handleBotSettingsMenu(context) {
  const { userId, botId } = context;
  const bot = await getBotById(userId, botId);
  const username = toCamelCase(bot.username);

  return {
    text: `Settings for [@${username}](https://go.chatify.inputstudios.ru/${username}).`,
    metadata: {
      keyboard: {
        type: 'inline',
        columns: 2,
        buttons: [
          {
            text: 'Inline Mode',
            callbackData: `mybot:settings:inline:${bot.id}`,
            colSpan: 2,
          },
          {
            text: 'Secretary Mode',
            callbackData: `mybot:settings:secretary:${bot.id}`,
            colSpan: 2,
          },
          {
            text: 'Allow Groups?',
            callbackData: `mybot:settings:groups:${bot.id}`,
          },
          {
            text: 'Group Privacy',
            callbackData: `mybot:settings:group_privacy:${bot.id}`,
          },
          {
            text: 'Group Admin Rights',
            callbackData: `mybot:settings:group_admins:${bot.id}`,
          },
          {
            text: 'Channel Admin Rights',
            callbackData: `mybot:settings:channel_admins:${bot.id}`,
          },
          {
            text: 'Payments',
            callbackData: `mybot:settings:payments:${bot.id}`,
          },
          {
            text: 'Domain',
            callbackData: `mybot:settings:domain:${bot.id}`,
          },
          {
            text: 'Menu Button',
            callbackData: `mybot:settings:menu_button:${bot.id}`,
            colSpan: 2,
          },
          {
            text: 'Configure Mini App',
            callbackData: `mybot:settings:mini_app:${bot.id}`,
            colSpan: 2,
          },
          {
            text: 'Paid Broadcast',
            callbackData: `mybot:settings:paid_broadcast:${bot.id}`,
            colSpan: 2,
          },
          {
            text: '« Back to Bot',
            callbackData: `mybot:edit:${bot.id}`,
            colSpan: 2,
          },
        ],
      },
    },
  };
}

export async function handleBotTokenMenu(context) {
  const { userId, botId, regenerate = false } = context;
  const bot = await getBotById(userId, botId);
  const username = toCamelCase(bot.username);
  const backButton = {
    text: '« Back to Bot',
    callbackData: `mybot:${bot.id}`,
  };

  if (regenerate) {
    const { token } = await regenerateBotToken(userId, botId);

    return {
      text:
        `Token for the bot ${bot.name}\n` +
        `[@${username}](https://go.chatify.inputstudios.ru/${username}):\n\n` +
        `has been revoked. New token is:\n\n` +
        `${token}`,
      metadata: {
        keyboard: {
          type: 'inline',
          columns: 1,
          buttons: [backButton],
        },
      },
    };
  }

  let token;

  try {
    ({ token } = await getBotToken(userId, botId));
  } catch (error) {
    if (error.code !== 'BOT_TOKEN_NOT_INITIALIZED') {
      throw error;
    }

    return {
      text:
        `API Token for ${bot.name}\n` +
        `[@${username}](https://go.chatify.inputstudios.ru/${username}):\n\n` +
        `Your current token was created before encrypted token storage was introduced and cannot be displayed again.\n\n` +
        `Generate a new token to continue.`,
      metadata: {
        keyboard: {
          type: 'inline',
          columns: 1,
          buttons: [
            {
              text: 'Generate new token',
              callbackData: `mybot:token:revoke:${bot.id}`,
            },
            backButton,
          ],
        },
      },
    };
  }

  return {
    text:
      `API Token for ${bot.name}\n` +
      `[@${username}](https://go.chatify.inputstudios.ru/${username}):\n\n` +
      `${token}\n\n` +
      `⚠️ **WARNING**: Anyone can use this token to control your bot. ` +
      `**Your account** will be held responsible if the bot violates the Terms of Service.`,
    metadata: {
      keyboard: {
        type: 'inline',
        columns: 1,
        buttons: [
          {
            text: 'Revoke current token',
            callbackData: `mybot:token:revoke:${bot.id}`,
          },
          backButton,
        ],
      },
    },
  };
}
