const jwt = require('jsonwebtoken');
const config = require('../config/vars');
const ApiError = require('../utils/ApiError');
const redisHelpers = require('../config/redis');

/**
 * Middleware to authenticate requests via JWT access token, and optionally restrict by user roles.
 * @param {...string} requiredRoles - Roles allowed to access the route
 */
const auth = (...requiredRoles) => async (req, res, next) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return next(new ApiError(401, 'Please authenticate. Access token is required.'));
  }

  const token = authHeader.split(' ')[1];

  try {
    const payload = jwt.verify(token, config.jwt.secret);

    // Verify session is active in Redis (Instant session revocation)
    const session = await redisHelpers.getSession(payload.userId, payload.sessionId);
    if (!session) {
      return next(new ApiError(401, 'Session has been invalidated or expired. Please authenticate again.'));
    }
    
    // Attach decoded user payload to request
    req.user = {
      id: payload.userId,
      role: payload.role,
      sessionId: payload.sessionId,
    };

    // Role-based authorization if required
    if (requiredRoles.length > 0 && !requiredRoles.includes(payload.role)) {
      return next(new ApiError(403, 'Forbidden. You do not have permissions to perform this action.'));
    }

    next();
  } catch (error) {
    if (error.name === 'TokenExpiredError') {
      return next(new ApiError(401, 'Access token has expired.'));
    }
    return next(new ApiError(401, 'Invalid access token. Please authenticate again.'));
  }
};

module.exports = auth;
