const Joi = require('joi');

// Custom Joi helper for strong password validation
const passwordValidator = (value, helpers) => {
  if (value.length < 8) {
    return helpers.message('Password must be at least 8 characters long');
  }
  if (!value.match(/\d/) || !value.match(/[a-zA-Z]/)) {
    return helpers.message('Password must contain at least 1 letter and 1 number');
  }
  return value;
};

const register = {
  body: Joi.object().keys({
    email: Joi.string().required().email(),
    password: Joi.string().required().custom(passwordValidator),
    role: Joi.string().valid('user', 'admin').default('user'),
  }),
};

const login = {
  body: Joi.object().keys({
    email: Joi.string().required().email(),
    password: Joi.string().required(),
  }),
};

const revokeSession = {
  params: Joi.object().keys({
    sessionId: Joi.string().required().description('The target session ID to revoke'),
  }),
};

module.exports = {
  register,
  login,
  revokeSession,
};
