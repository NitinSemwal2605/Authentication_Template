const { createClient } = require('redis');
const config = require('./vars');

const redisClient = createClient({
  url: config.redis.url,
});

redisClient.on('connect', () => {
  console.log('Redis client connecting...');
});

redisClient.on('ready', () => {
  console.log('Redis Client Connected and Ready');
});

redisClient.on('error', (err) => {
  console.error(`Redis error: ${err}`);
});

redisClient.on('end', () => {
  console.log('Redis client connection closed');
});



// Helper functions for session management
const getSessionKey = (userId, sessionId) => `user:sessions:${userId}:${sessionId}`;
const getUserSessionsPattern = (userId) => `user:sessions:${userId}:*`;

/**
 * Save session data to Redis
 * @param {string} userId
 * @param {string} sessionId
 * @param {object} sessionData
 * @param {number} ttlSeconds
 */
const setSession = async (userId, sessionId, sessionData, ttlSeconds) => {
  const key = getSessionKey(userId, sessionId);
  await redisClient.set(key, JSON.stringify(sessionData), {
    EX: ttlSeconds,
  });
};





/**
 * Retrieve session data from Redis
 * @param {string} userId
 * @param {string} sessionId
 * @returns {Promise<object|null>}
 */
const getSession = async (userId, sessionId) => {
  const key = getSessionKey(userId, sessionId);
  const data = await redisClient.get(key);
  return data ? JSON.parse(data) : null;
};

/**
 * Delete a specific session
 * @param {string} userId
 * @param {string} sessionId
 */
const deleteSession = async (userId, sessionId) => {
  const key = getSessionKey(userId, sessionId);
  await redisClient.del(key);
};

/**
 * Get all active sessions for a user
 * @param {string} userId
 * @returns {Promise<Array<object>>}
 */
const getUserSessions = async (userId) => {
  const pattern = getUserSessionsPattern(userId);
  const keys = await redisClient.keys(pattern);
  if (keys.length === 0) return [];

  // Fetch all sessions in parallel
  const sessionsData = await redisClient.mGet(keys);
  return sessionsData
    .map((data) => (data ? JSON.parse(data) : null))
    .filter(Boolean);
};

/**
 * Revoke all active sessions for a user
 * @param {string} userId
 */
const deleteAllUserSessions = async (userId) => {
  const pattern = getUserSessionsPattern(userId);
  const keys = await redisClient.keys(pattern);
  if (keys.length > 0) {
    await redisClient.del(keys);
  }
};

module.exports = {
  redisClient,
  setSession,
  getSession,
  deleteSession,
  getUserSessions,
  deleteAllUserSessions,
};
