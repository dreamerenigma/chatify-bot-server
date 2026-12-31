import test, { afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { db } from '../../src/config/firebase.js';
import { handleMyBotsCommand, handleMyBotMenu, handleEditBotMenu } from '../../src/commands/mybots.command.js';
import { handleMyBotsCallback } from '../../src/commands/mybots.callback.handler.js';
import { getCurrentSession, deleteSession } from '../../src/services/session.service.js';

const fixtures = [];

async function createBotFixture({name, username, ownerId, ownerType = 'user', isSystem = false}) {
  const botId = `test-${randomUUID()}`;
  const botRef = db.collection('Bots').doc(botId);

  await botRef.set({ id: botId, name, username, ownerId, ownerType, isSystem });

  fixtures.push(botRef);

  return botId;
}

afterEach(async () => {
  for (const botRef of fixtures.splice(0)) {
    await botRef.delete();
  }
});

test('handleMyBotsCommand returns an empty-state message when user has no bots', async () => {
  const result = await handleMyBotsCommand({ userId: `user-${randomUUID()}` });

  assert.match(result.text, /пока нет созданных ботов/i);
  assert.match(result.text, /\/newbot/);
});

test('handleMyBotsCommand returns only regular bots belonging to the user', async () => {
  const userId = `user-${randomUUID()}`;
  const anotherUserId = `user-${randomUUID()}`;

  await createBotFixture({ name: 'Weather Bot', username: 'weather_bot', ownerId: userId });
  await createBotFixture({ name: 'News Bot', username: 'news_bot', ownerId: userId });
  await createBotFixture({ name: 'Another User Bot', username: 'another_user_bot', ownerId: anotherUserId });
  await createBotFixture({ name: 'MasterBot', username: 'masterbot', ownerId: 'system', ownerType: 'system', isSystem: true });

  const result = await handleMyBotsCommand({ userId });

  assert.equal(result.text, 'Выберите бота из списка ниже:');

  const buttons = result.metadata.keyboard.buttons;

  assert.equal(buttons.length, 2);
  
  assert.deepEqual(buttons.map((button) => button.text).sort(), ['@news_bot', '@weather_bot'].sort());
  assert.deepEqual(buttons.map((button) => button.callbackData).sort(),buttons.map((button) => `mybot:${button.callbackData.split(':')[1]}`).sort());
});

test('handleMyBotMenu returns selected bot menu', async () => {
  const userId = `user-${randomUUID()}`;
  const botId = await createBotFixture({ name: 'Photo Cherry Bot', username: 'photo_cherry_bot', ownerId: userId });
  const result = await handleMyBotMenu({ userId, botId });

  assert.equal(result.text, 'Держите: Photo Cherry Bot\n@PhotoCherryBot.\nЧто бы вы хотели сделать со своим ботом?');

  const buttons = result.metadata.keyboard.buttons;

  assert.deepEqual(
    buttons.map((button) => button.text),
    [
      'API Token',
      'Edit Bot',
      'Bot Settings',
      'Payments',
      'Transfer Ownership',
      'Delete Bot',
      '« Back to Bot List',
    ]
  );

  assert.equal(buttons[0].callbackData, `mybot:token:${botId}`);
  assert.equal(buttons[1].callbackData, `mybot:edit:${botId}`);
  assert.equal(buttons[6].callbackData, 'mybots');
});

test('handleMyBotMenu does not allow access to another user bot', async () => {
  const ownerId = `user-${randomUUID()}`;
  const anotherUserId = `user-${randomUUID()}`;
  const botId = await createBotFixture({ name: 'Private Bot', username: 'private_bot', ownerId });

  await assert.rejects(() => handleMyBotMenu({ userId: anotherUserId, botId }), (error) => error.code === 'BOT_NOT_FOUND');
});

test('handleEditBotMenu returns bot editing menu', async () => {
  const userId = `user-${randomUUID()}`;
  const botId = await createBotFixture({ name: 'Photo Cherry Bot', username: 'photo_cherry_bot', ownerId: userId });
  const result = await handleEditBotMenu({ userId, botId });

  assert.equal(
    result.text,
    'Edit @PhotoCherryBot info.\n\n' +
    'Name: Photo Cherry Bot\n' +
    'About: 🚫\n' +
    'Description: 🚫\n' +
    'Description picture: 🚫 no description picture\n' +
    'Botpic: 🖼 has a botpic\n' +
    'Commands: no commands yet\n' +
    'Privacy Policy: 🚫'
  );

  const buttons = result.metadata.keyboard.buttons;

  assert.equal(buttons.length, 8);

  assert.deepEqual(
    buttons.map((button) => button.text),
    [
      'Edit Name',
      'Edit About',
      'Edit Description',
      'Edit Description Picture',
      'Edit Botpic',
      'Edit Commands',
      'Edit Privacy Policy',
      '« Back to Bot List',
    ]
  );

  assert.equal(buttons[7].callbackData, 'mybots');
});

test('handleMyBotsCallback opens bot editing menu', async () => {
  const userId = `user-${randomUUID()}`;
  const botId = await createBotFixture({ name: 'Photo Cherry Bot', username: 'photo_cherry_bot', ownerId: userId });
  const result = await handleMyBotsCallback({ userId, callbackData: `mybot:edit:${botId}` });

  assert.match(result.text, /^Edit @PhotoCherryBot info\./);
});

test('handleMyBotsCallback starts bot name editing session', async () => {
  const userId = `user-${randomUUID()}`;
  const botId = await createBotFixture({ name: 'Photo Cherry Bot', username: 'photo_cherry_bot', ownerId: userId });
  const masterBotId = `master-${randomUUID()}`;
  const conversationId = userId;

  try {
    const result = await handleMyBotsCallback({ userId, botId: masterBotId, conversationId, callbackData: `mybot:edit:name:${botId}` });

    assert.equal(result.text, 'OK. Send me the new name for your bot.');

    const session = await getCurrentSession(masterBotId, conversationId);

    assert.ok(session);
    assert.equal(session.command, 'setname');
    assert.equal(session.step, 'waiting_for_name');
    assert.deepEqual(session.data, { botId });
  } finally {
    await deleteSession(masterBotId, conversationId);
  }
});
