import rateLimit from 'express-rate-limit';
import { config } from '../config.js';

const make = (windowMs: number, limit: number, message: string) =>
  rateLimit({
    windowMs,
    limit,
    standardHeaders: true,
    legacyHeaders: false,
    skip: () => config.rateLimit.disabled,
    message: { error: message },
  });

export const apiLimiter = make(60_000, 600, 'Too many requests. Please slow down.');
export const loginLimiter = make(15 * 60_000, 20, 'Too many sign-in attempts. Please try again in 15 minutes.');
export const forgotLimiter = make(60 * 60_000, 8, 'Too many reset requests. Please try again later.');
export const enquiryLimiter = make(60 * 60_000, 10, 'Too many enquiries from this connection. Please try again later.');
export const hitLimiter = make(60_000, 120, 'Too many requests.');
export const uploadLimiter = make(60_000, 120, 'Too many uploads. Please wait a moment.');
