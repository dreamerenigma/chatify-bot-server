import { FieldValue } from 'firebase-admin/firestore';
import { db } from '../config/firebase.js';
import { syncBotSearchIndex, deleteBotSearchIndex } from './search-index.service.js';
import { createHash, randomBytes, createCipheriv, createDecipheriv } from 'node:crypto';

const bots = db.collection('Bots');
const editableFields = ['name', 'username', 'description', 'type', 'avatar', 'managedBotIds', 'platforms', 'capabilities', 'isActive'];

function createError(message, code) {
  const error = new Error(message);
  error.code = code;
  return error;
}

function getBotTokenEncryptionKey() {
  const key = process.env.BOT_TOKEN_ENCRYPTION_KEY;

  if (!key || !/^[0-9a-fA-F]{64}$/.test(key)) {
    throw createError('BOT_TOKEN_ENCRYPTION_KEY должен содержать 64 hex-символа.', 'TOKEN_ENCRYPTION_CONFIG_ERROR');
  }

  return Buffer.from(key, 'hex');
}

function encryptBotToken(token) {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', getBotTokenEncryptionKey(), iv);
  const encrypted = Buffer.concat([cipher.update(token, 'utf8'), cipher.final()]);

  return { algorithm: 'aes-256-gcm', iv: iv.toString('hex'), authTag: cipher.getAuthTag().toString('hex'), encryptedData: encrypted.toString('hex') };
}

function decryptBotToken(payload) {
  if (!payload || payload.algorithm !== 'aes-256-gcm' || typeof payload.iv !== 'string' || typeof payload.authTag !== 'string' || typeof payload.encryptedData !== 'string') {
    throw createError('Зашифрованный токен отсутствует или повреждён.', 'BOT_TOKEN_NOT_INITIALIZED');
  }

  try {
    const decipher = createDecipheriv('aes-256-gcm', getBotTokenEncryptionKey(), Buffer.from(payload.iv, 'hex'));

    decipher.setAuthTag(Buffer.from(payload.authTag, 'hex'));

    const decrypted = Buffer.concat([decipher.update(Buffer.from(payload.encryptedData, 'hex')), decipher.final()]);

    return decrypted.toString('utf8');
  } catch (error) {
    if (error.code === 'TOKEN_ENCRYPTION_CONFIG_ERROR') {
      throw error;
    }

    throw createError('Не удалось расшифровать токен бота.', 'BOT_TOKEN_DECRYPTION_ERROR');
  }
}

function normalizeUsername(value) {
  if (typeof value !== 'string') {
    throw createError( 'Поле username должно быть строкой.', 'VALIDATION_ERROR');
  }

  const username = value.trim().toLowerCase();

  if (!/^[a-z][a-z0-9_]{4,30}bot$/.test(username)) {
    throw createError('Некорректный username.', 'VALIDATION_ERROR');
  }

  return username;
}

function validateBotUpdates(input) {
  if (input === null || typeof input !== 'object' || Array.isArray(input)) {
    throw createError('Тело запроса должно быть объектом.', 'VALIDATION_ERROR');
  }

  const allowedFields = new Set(editableFields);

  for (const field of Object.keys(input)) {
    if (!allowedFields.has(field)) {
      throw createError( `Поле ${field} нельзя изменить.`,'VALIDATION_ERROR');
    }
  }

  const updates = {};

  for (const [field, value] of Object.entries(input)) {
    switch (field) {
      case 'name':
        if (typeof value !== 'string' || !value.trim()) {
          throw createError('Поле name должно быть непустой строкой.', 'VALIDATION_ERROR');
        }
        updates.name = value.trim();
        break;
      case 'username':
        updates.username = normalizeUsername(value);
        break;
      case 'description':
        if (typeof value !== 'string') {
          throw createError('Поле description должно быть строкой.', 'VALIDATION_ERROR');
        }
        updates.description = value;
        break;
      case 'type':
        if (typeof value !== 'string' || !value.trim()) {
          throw createError('Поле type должно быть непустой строкой.','VALIDATION_ERROR');
        }
        updates.type = value.trim();
        break;
      case 'avatar':
        if (value !== null && typeof value !== 'string') {
          throw createError('Поле avatar должно быть строкой или null.','VALIDATION_ERROR',);
        }
        updates.avatar = value;
        break;
      case 'managedBotIds':
      case 'platforms':
      case 'capabilities':
        if (!Array.isArray(value) || !value.every((item) => typeof item === 'string' && item.trim().length > 0)) {
          throw createError( `Поле ${field} должно быть массивом непустых строк.`, 'VALIDATION_ERROR');
        }
        updates[field] = value;
        break;
      case 'isActive':
        if (typeof value !== 'boolean') {
          throw createError('Поле isActive должно быть boolean.','VALIDATION_ERROR');
        }
        updates.isActive = value;
        break;
    }
  }

  if (Object.keys(updates).length === 0) {
    throw createError('Нет допустимых полей для обновления.','VALIDATION_ERROR');
  }

  return updates;
}

function toBot(document) {
  const { tokenHash, encryptedToken, ...data } = document.data();

  return { ...data, id: document.id };
}

function assertRegularBot(data) {
  if (data.isSystem === true || data.ownerType === 'system') {
    throw createError('Системные боты не поддерживаются этим API.', 'SYSTEM_BOT_FORBIDDEN');
  }
}

export async function getUserBots(uid) {
  const snapshot = await bots.where('ownerId', '==', uid).get();

  return snapshot.docs.map(toBot);
}

export async function getPublicBotByUsername(username) {
  const normalizedUsername = normalizeUsername(username);

  const usernameDocument = await db.collection('BotUsernames').doc(normalizedUsername).get();

  if (!usernameDocument.exists) {
    throw createError('Бот не найден.', 'BOT_NOT_FOUND');
  }

  const { botId } = usernameDocument.data();

  if (typeof botId !== 'string' || !botId) {
    throw createError('Бот не найден.', 'BOT_NOT_FOUND');
  }

  const botDocument = await bots.doc(botId).get();

  if (!botDocument.exists) {
    throw createError('Бот не найден.', 'BOT_NOT_FOUND');
  }

  const bot = toBot(botDocument);

  if (bot.username !== normalizedUsername || bot.isActive !== true) {
    throw createError('Бот не найден.', 'BOT_NOT_FOUND');
  }

  return {
    id: bot.id,
    name: bot.name,
    username: bot.username,
    description: bot.description,
    type: bot.type,
    role: bot.role,
    avatar: bot.avatar,
    ownerId: bot.ownerId,
    createdAt: bot.createdAt,
    managedBotIds: bot.managedBotIds ?? [],
    platforms: bot.platforms ?? [],
    capabilities: bot.capabilities ?? [],
    isActive: bot.isActive,
    isVerified: bot.isVerified,
    usersCount: bot.usersCount ?? 0,
  };
}

export async function regenerateBotToken(uid, botId) {
  if (typeof uid !== 'string' || !uid.trim()) {
    throw createError('Не передан идентификатор пользователя.', 'INVALID_USER_ID');
  }

  if (typeof botId !== 'string' || !botId.trim()) {
    throw createError('Не передан идентификатор бота.', 'INVALID_BOT_ID');
  }

  const botRef = bots.doc(botId);
  const secret = randomBytes(32).toString('hex');
  const token = `chatify_${botId}_${secret}`;
  const tokenHash = createHash('sha256').update(token).digest('hex');
  const encryptedToken = encryptBotToken(token);

  await db.runTransaction(async (transaction) => {
    const snapshot = await transaction.get(botRef);

    if (!snapshot.exists) {
      throw createError('Бот не найден.', 'BOT_NOT_FOUND');
    }

    const bot = snapshot.data();

    if (bot.ownerId !== uid || bot.isSystem === true || bot.ownerType === 'system') {
      throw createError('Бот не найден.', 'BOT_NOT_FOUND');
    }

    transaction.update(botRef, { tokenHash, encryptedToken, updatedAt: FieldValue.serverTimestamp() });
  });

  return { token };
}

export async function getBotToken(uid, botId) {
  if (typeof uid !== 'string' || !uid.trim()) {
    throw createError('Не передан идентификатор пользователя.', 'INVALID_USER_ID');
  }

  if (typeof botId !== 'string' || !botId.trim()) {
    throw createError('Не передан идентификатор бота.', 'INVALID_BOT_ID');
  }

  const document = await bots.doc(botId).get();

  if (!document.exists) {
    throw createError('Бот не найден.', 'BOT_NOT_FOUND');
  }

  const bot = document.data();

  if (bot.ownerId !== uid) {
    throw createError('Бот не найден.', 'BOT_NOT_FOUND');
  }

  assertRegularBot(bot);

  if (!bot.encryptedToken) {
    throw createError('Для этого бота ещё не сохранён зашифрованный токен. Выпустите новый токен.', 'BOT_TOKEN_NOT_INITIALIZED');
  }

  return { token: decryptBotToken(bot.encryptedToken) };
}

export async function getBotById(uid, botId) {
  const document = await bots.doc(botId).get();

  if (!document.exists) {
    throw createError('Бот не найден.', 'BOT_NOT_FOUND');
  }

  const data = document.data();
  const isOwner = data.ownerId === uid;
  const isSystemOrchestrator = data.isSystem === true && data.ownerId === 'system' && data.ownerType === 'system' && data.role === 'orchestrator';

  if (!isOwner && !isSystemOrchestrator) {
    throw createError('Бот не найден.', 'BOT_NOT_FOUND');
  }

  return toBot(document);
}

export async function createBot(uid, input) {
  if (typeof uid !== 'string' || !uid.trim()) {
    throw createError('Не указан владелец бота.', 'VALIDATION_ERROR');
  }

  if (!input || typeof input !== 'object') {
    throw createError('Некорректные данные бота.', 'VALIDATION_ERROR');
  }

  if (typeof input.name !== 'string' || input.name.trim().length < 3 || input.name.trim().length > 64) {
    throw createError('Название должно содержать от 3 до 64 символов.', 'VALIDATION_ERROR');
  }

  const name = input.name.trim();
  const username = normalizeUsername(input.username);
  const botRef = bots.doc();
  const usernameRef = db.collection('BotUsernames').doc(username);
  const secret = randomBytes(32).toString('hex');
  const token = `chatify_${botRef.id}_${secret}`;
  const tokenHash = createHash('sha256').update(token).digest('hex');
  const encryptedToken = encryptBotToken(token);

  const data = {
    id: botRef.id,
    name,
    username,
    description: '',
    type: 'general',
    role: 'standard',
    avatar: null,
    ownerId: uid,
    ownerType: 'user',
    managedBotIds: [],
    platforms: ['chatify'],
    capabilities: ['messaging'],
    isSystem: false,
    isActive: true,
    isVerified: false,
    usersCount: 0,
    tokenHash,
    encryptedToken,
    createdAt: FieldValue.serverTimestamp(),
    updatedAt: FieldValue.serverTimestamp(),
  };

  await db.runTransaction(async (transaction) => {
    const usernameDocument = await transaction.get(usernameRef);

    if (usernameDocument.exists) {
      throw createError( 'Этот username уже занят. Выберите другой.', 'USERNAME_TAKEN');
    }

    const existingBots = await transaction.get(bots.where('username', '==', username));

    if (!existingBots.empty) {
      throw createError('Этот username уже занят. Выберите другой.', 'USERNAME_TAKEN');
    }

    transaction.create(botRef, data);
    transaction.create(usernameRef, { botId: botRef.id, createdAt: FieldValue.serverTimestamp() });
  });

  const createdDocument = await botRef.get();
  const bot = toBot(createdDocument);

  await syncBotSearchIndex(bot);

  return { ...bot, token };
}

export async function addBotUser(uid, botId) {
  const botRef = bots.doc(botId);
  const botUserRef = db.collection('BotUsers').doc(`${botId}_${uid}`);

  await db.runTransaction(async (transaction) => {
    const botDocument = await transaction.get(botRef);

    if (!botDocument.exists) {
      throw createError('Бот не найден.', 'BOT_NOT_FOUND');
    }

    const botData = botDocument.data();
    
    if (botData.isActive !== true) {
      throw createError('Бот неактивен.', 'BOT_NOT_FOUND');
    }

    const botUserDocument = await transaction.get(botUserRef);

    if (botUserDocument.exists) {
      return;
    }

    transaction.create(botUserRef, { botId, userId: uid, addedAt: FieldValue.serverTimestamp() });
    transaction.update(botRef, { usersCount: FieldValue.increment(1) });
  });

  const updatedBot = await botRef.get();
  return toBot(updatedBot);
}

export async function updateBot(uid, botId, input) {
  assertRegularBot(input);

  const updates = validateBotUpdates(input);
  const botRef = bots.doc(botId);
  const usernames = db.collection('BotUsernames');

  await db.runTransaction(async (transaction) => {
    const document = await transaction.get(botRef);

    if (!document.exists) {
      throw createError('Бот не найден.', 'BOT_NOT_FOUND');
    }

    const current = document.data();

    if (current.ownerId !== uid || current.isSystem === true || current.ownerType === 'system') {
      throw createError('Бот не найден.', 'BOT_NOT_FOUND');
    }

    const hasUsernameUpdate = Object.hasOwn(updates, 'username');

    if (hasUsernameUpdate) {
      const nextUsername = normalizeUsername(updates.username);
      const currentUsername = current.username;

      updates.username = nextUsername;

      if (nextUsername !== currentUsername) {
        const newUsernameRef = usernames.doc(nextUsername);
        const newUsernameDocument = await transaction.get(newUsernameRef);

        if (newUsernameDocument.exists && newUsernameDocument.data().botId !== botId) {
          throw createError('Это имя пользователя уже занято.', 'USERNAME_TAKEN');
        }

        if (typeof currentUsername === 'string' && currentUsername) {
          const oldUsernameRef = usernames.doc(currentUsername);
          const oldUsernameDocument = await transaction.get(oldUsernameRef);

          if (oldUsernameDocument.exists && oldUsernameDocument.data().botId === botId) {
            transaction.delete(oldUsernameRef);
          }
        }

        transaction.set(newUsernameRef, { botId, createdAt: FieldValue.serverTimestamp() });
      }
    }

    transaction.update(botRef, updates);
  });

  const updatedBot = await getBotById(uid, botId);

  await syncBotSearchIndex(updatedBot);

  return updatedBot;
}

export async function deleteBot(uid, botId) {
  const botRef = bots.doc(botId);
  const usernames = db.collection('BotUsernames');

  await db.runTransaction(async (transaction) => {
    const document = await transaction.get(botRef);

    if (!document.exists) {
      throw createError('Бот не найден.', 'BOT_NOT_FOUND');
    }

    const data = document.data();

    if (data.ownerId !== uid || data.isSystem === true || data.ownerType === 'system') {
      throw createError('Бот не найден.', 'BOT_NOT_FOUND');
    }

    let usernameDocument = null;
    let usernameRef = null;

    if (typeof data.username === 'string' && data.username) {
      usernameRef = usernames.doc(data.username);
      usernameDocument = await transaction.get(usernameRef);
    }

    if (usernameDocument?.exists && usernameDocument.data().botId === botId) {
      transaction.delete(usernameRef);
    }

    transaction.delete(botRef);
  });

  await deleteBotSearchIndex(botId);
}
