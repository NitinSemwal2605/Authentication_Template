const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const cookieParser = require('cookie-parser');
const rateLimit = require('express-rate-limit');
const config = require('./config/vars');
const routes = require('./routes');
const { errorConverter, errorHandler } = require('./middlewares/error');
const ApiError = require('./utils/ApiError');

const app = express();

// Set security HTTP headers
app.use(helmet());

// Enable CORS with Credentials (essential for cross-origin cookie sharing)
app.use(
  cors({
    origin: true, // In production, replace with specific allowed domain(s)
    credentials: true,
  })
);

// Parse JSON request body
app.use(express.json());

// Parse urlencoded request body
app.use(express.urlencoded({ extended: true }));

// Parse cookie headers
app.use(cookieParser());

// Simple rate limiter to prevent DDoS & brute forcing login/register
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100, // Limit each IP to 100 requests per windowMs
  message: 'Too many requests from this IP, please try again after 15 minutes',
  standardHeaders: true,
  legacyHeaders: false,
});

if (config.env === 'production') {
  app.use('/auth', authLimiter);
}

// API Routes mount
app.use('/', routes);

// Send 404 error for any unknown API request
app.use((req, res, next) => {
  next(new ApiError(404, 'Route Not found'));
});

// Convert raw errors to ApiError
app.use(errorConverter);

// Standardized final error handler
app.use(errorHandler);

module.exports = app;
