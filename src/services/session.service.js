const { UAParser } = require('ua-parser-js');
const config = require('../config/vars');
const redisHelpers = require('../config/redis');

/**
 * Establish a new session card in Redis
 * @param {string} userId
 * @param {string} sessionId
 * @param {string} tokenHash
 * @param {string} ip
 * @param {string} userAgentHeader
 */
const createSession = async (userId, sessionId, tokenHash, ip, userAgentHeader) => {
  const parser = new UAParser(userAgentHeader);
  const uaResult = parser.getResult();
  
  const browser = uaResult.browser.name 
    ? `${uaResult.browser.name} ${uaResult.browser.version || ''}`.trim() 
    : 'Unknown';
  const os = uaResult.os.name 
    ? `${uaResult.os.name} ${uaResult.os.version || ''}`.trim() 
    : 'Unknown';
  const device = uaResult.device.type || 'Desktop';

  const sessionData = {
    sessionId,
    userId,
    refreshTokenHash: tokenHash,
    ip,
    userAgent: userAgentHeader || 'Unknown',
    browser,
    os,
    device,
    loginAt: new Date().toISOString(),
    lastActiveAt: new Date().toISOString(),
  };

  const ttlSeconds = config.jwt.refreshExpirationDays * 24 * 60 * 60;
  await redisHelpers.setSession(userId, sessionId, sessionData, ttlSeconds);
  return sessionData;
};

/**
 * Retrieve session metadata from Redis
 * @param {string} userId
 * @param {string} sessionId
 * @returns {Promise<object|null>}
 */
const getSession = async (userId, sessionId) => {
  return redisHelpers.getSession(userId, sessionId);
};

/**
 * Revoke/delete a specific session
 * @param {string} userId
 * @param {string} sessionId
 */
const revokeSession = async (userId, sessionId) => {
  await redisHelpers.deleteSession(userId, sessionId);
};

/**
 * Fetch and sanitize all active sessions for a user
 * @param {string} userId
 * @param {string} currentSessionId - Optional session ID to mark current session
 * @returns {Promise<Array<object>>}
 */
const getUserSessions = async (userId, currentSessionId = '') => {
  const sessions = await redisHelpers.getUserSessions(userId);
  return sessions.map((sess) => ({
    sessionId: sess.sessionId,
    ip: sess.ip,
    browser: sess.browser,
    os: sess.os,
    device: sess.device,
    loginAt: sess.loginAt,
    lastActiveAt: sess.lastActiveAt,
    isCurrentSession: sess.sessionId === currentSessionId,
  }));
};

/**
 * Wipe all sessions for a user
 * @param {string} userId
 */
const revokeAllSessions = async (userId) => {
  await redisHelpers.deleteAllUserSessions(userId);
};

/**
 * Update the refresh token hash and last active timestamp of an active session (for token rotation)
 * @param {string} userId
 * @param {string} sessionId
 * @param {string} newHash
 * @returns {Promise<object|null>}
 */
const updateSession = async (userId, sessionId, newHash) => {
  const session = await redisHelpers.getSession(userId, sessionId);
  if (!session) return null;
  
  session.refreshTokenHash = newHash;
  session.lastActiveAt = new Date().toISOString();
  
  const ttlSeconds = config.jwt.refreshExpirationDays * 24 * 60 * 60;
  await redisHelpers.setSession(userId, sessionId, session, ttlSeconds);
  return session;
};

/**
 * Verify session token validity and execute Reuse Detection (wipes everything on hijack)
 * @param {string} userId
 * @param {string} sessionId
 * @param {string} tokenHash - Hashed value of the refresh token provided
 * @returns {Promise<object|null>} The active session on success, null on expiration or mismatch/breach
 */
const verifySessionToken = async (userId, sessionId, tokenHash) => {
  const session = await redisHelpers.getSession(userId, sessionId);

  if (!session || session.refreshTokenHash !== tokenHash) {
    if (session) {
      // Replay attack / Hijack attempt!
      // Invalidate all sessions immediately to protect the user
      await redisHelpers.deleteAllUserSessions(userId);
    }
    return null;
  }

  return session;
};

module.exports = {
  createSession,
  updateSession,
  getSession,
  revokeSession,
  getUserSessions,
  revokeAllSessions,
  verifySessionToken,
};
