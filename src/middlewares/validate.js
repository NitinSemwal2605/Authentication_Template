const Joi = require('joi');
const ApiError = require('../utils/ApiError');

// Middleware builder function accepting a schema object
const validate = (schema) => (req, res, next) => {
  const validKeys = ['params', 'query', 'body'];
  const object = {};
  
  // Pick only valid schema targets present in the request
  validKeys.forEach((key) => {
    if (schema[key]) {
      object[key] = req[key];
    }
  });

  // Extract schemas corresponding to the picked keys
  const schemaObject = {};
  validKeys.forEach((key) => {
    if (schema[key]) {
      schemaObject[key] = Joi.compile(schema[key]);
    }
  });

  const { value, error } = Joi.object(schemaObject)
    .prefs({ errors: { label: 'key' }, abortEarly: false })
    .validate(object);

  if (error) {
    const errorMessage = error.details
      .map((details) => details.message)
      .join(', ');
    return next(new ApiError(400, errorMessage));
  }

  // Assign validated and converted values back to request
  Object.assign(req, value);
  return next();
};

module.exports = validate;
