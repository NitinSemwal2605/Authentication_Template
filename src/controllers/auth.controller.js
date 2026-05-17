const crypto = require('crypto');
const User = require('../models/user.model');
const ApiError = require('../utils/ApiError');
const catchAsync = require('../utils/catchAsync');
const userService = require('../services/user.service');
const tokenService = require('../services/token.service');
const sessionService = require('../services/session.service');

/**
 * Register User
 */
const register = catchAsync(async (req, res) => {
  const { email, password, role } = req.body;
  const user = await userService.createUser(email, password, role);

  res.status(201).json({
    message: 'User registered successfully',
    user,
  });
});



/**
 * Login User & Establish Session
 */
const login = catchAsync(async (req, res) => {
  const { email, password } = req.body;

  // Retrieve user to verify password credentials
  const user = await User.findOne({ email });
  if (!user || !(await user.isPasswordMatch(password))) {
    throw new ApiError(401, 'Invalid email or password');
  }

  // Create unique session ID and tokens
  const sessionId = crypto.randomBytes(16).toString('hex');
  const accessToken = tokenService.generateAccessToken(user, sessionId);
  const refreshToken = tokenService.generateRefreshToken(user, sessionId);
  const tokenHash = tokenService.hashToken(refreshToken);

  // Store metadata inside Redis session
  const ip = req.headers['x-forwarded-for'] || req.socket.remoteAddress || '127.0.0.1';
  await sessionService.createSession(user.id, sessionId, tokenHash, ip, req.headers['user-agent']);

  tokenService.setRefreshTokenCookie(res, refreshToken);
  res.json({
    accessToken,
    user,
  });
});




/**
 * Refresh Access Token & Rotate Refresh Token (with reuse detection)
 */
const refresh = catchAsync(async (req, res) => {
  const { refreshToken } = req.cookies;
  if (!refreshToken) {
    throw new ApiError(401, 'Refresh token is missing');
  }

  let decoded;
  try {
    decoded = tokenService.verifyRefreshToken(refreshToken);
  } catch (err) {
    throw new ApiError(401, 'Invalid or expired refresh token');
  }

  const { userId, sessionId } = decoded;
  const tokenHash = tokenService.hashToken(refreshToken);

  // Perform session verification and trigger automatic reuse revocation if breach is detected
  const session = await sessionService.verifySessionToken(userId, sessionId, tokenHash);
  if (!session) {
    res.clearCookie('refreshToken');
    throw new ApiError(401, 'Breach detected. Refresh token has already been used or invalidated.');
  }

  const user = await userService.getUserById(userId);

  // Generate rotated tokens
  const newAccessToken = tokenService.generateAccessToken(user, sessionId);
  const newRefreshToken = tokenService.generateRefreshToken(user, sessionId);
  const newHash = tokenService.hashToken(newRefreshToken);

  // Update session token hash in Redis
  await sessionService.updateSession(userId, sessionId, newHash);

  tokenService.setRefreshTokenCookie(res, newRefreshToken);
  res.json({
    accessToken: newAccessToken,
  });
});




/**
 * Logout Current Session
 */
const logout = catchAsync(async (req, res) => {
  const { refreshToken } = req.cookies;
  if (refreshToken) {
    try {
      const decoded = tokenService.verifyRefreshToken(refreshToken);
      await sessionService.revokeSession(decoded.userId, decoded.sessionId);
    } catch (err) {
      // Silently ignore expired/invalid cookies on logout
    }
  }

  res.clearCookie('refreshToken');
  res.status(204).end();
});



/**
 * Logout All Sessions (Revoke All Devices)
 */
const logoutAll = catchAsync(async (req, res) => {
  await sessionService.revokeAllSessions(req.user.id);
  res.clearCookie('refreshToken');
  res.status(204).end();
});



/**
 * Get All Active Sessions for User
 */
const getSessions = catchAsync(async (req, res) => {
  const sessions = await sessionService.getUserSessions(req.user.id, req.user.sessionId);
  res.json(sessions);
});


/**
 * Revoke Specific Session
 */
const revokeSession = catchAsync(async (req, res) => {
  const { sessionId } = req.params;
  const userId = req.user.id;

  const session = await sessionService.getSession(userId, sessionId);
  if (!session) {
    throw new ApiError(404, 'Session not found or already inactive');
  }

  await sessionService.revokeSession(userId, sessionId);
  res.status(204).end();
});


/**
 * Get Current User Profile
 */
const getProfile = catchAsync(async (req, res) => {
  const user = await userService.getUserById(req.user.id);
  res.json(user);
});


module.exports = {
  register,
  login,
  refresh,
  logout,
  logoutAll,
  getSessions,
  revokeSession,
  getProfile,
};
