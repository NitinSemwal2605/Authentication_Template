const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const config = require('../config/vars');

/**
 * Generate a secure SHA256 hash of a token
 * @param {string} token
 * @returns {string}
 */
const hashToken = (token) => {
  return crypto.createHash('sha256').update(token).digest('hex');
};

/**
 * Generate a short-lived Access Token
 * @param {object} user
 * @param {string} sessionId
 * @returns {string}
 */
const generateAccessToken = (user, sessionId) => {
  return jwt.sign(
    { userId: user.id, role: user.role, sessionId },
    config.jwt.secret,
    { expiresIn: `${config.jwt.accessExpirationMinutes}m` }
  );
};

/**
 * Generate a long-lived Refresh Token
 * @param {object} user
 * @param {string} sessionId
 * @returns {string}
 */
const generateRefreshToken = (user, sessionId) => {
  return jwt.sign(
    { userId: user.id, sessionId },
    config.jwt.refreshSecret,
    { expiresIn: `${config.jwt.refreshExpirationDays}d` }
  );
};

/**
 * Verify a refresh token signature and decode its payload
 * @param {string} token
 * @returns {object} The decoded payload
 */
const verifyRefreshToken = (token) => {
  return jwt.verify(token, config.jwt.refreshSecret);
};

/**
 * Append the refresh token to response as an HttpOnly, secure cookie
 * @param {object} res - Express response object
 * @param {string} token
 */
const setRefreshTokenCookie = (res, token) => {
  res.cookie('refreshToken', token, {
    httpOnly: true,
    secure: config.env === 'production',
    sameSite: 'strict',
    maxAge: config.jwt.refreshExpirationDays * 24 * 60 * 60 * 1000,
  });
};

module.exports = {
  hashToken,
  generateAccessToken,
  generateRefreshToken,
  verifyRefreshToken,
  setRefreshTokenCookie,
};
