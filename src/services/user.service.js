const User = require('../models/user.model');
const ApiError = require('../utils/ApiError');

/**
 * Register a new user in the database
 * @param {string} email
 * @param {string} password
 * @param {string} role
 * @returns {Promise<User>}
 */
const createUser = async (email, password, role) => {
  if (await User.isEmailTaken(email)) {
    throw new ApiError(400, 'Email is already registered');
  }
  return User.create({ email, password, role });
};

/**
 * Fetch a user profile by ID
 * @param {string} id
 * @returns {Promise<User>}
 */
const getUserById = async (id) => {
  const user = await User.findById(id);
  if (!user) {
    throw new ApiError(404, 'User not found');
  }
  return user;
};

module.exports = {
  createUser,
  getUserById,
};
