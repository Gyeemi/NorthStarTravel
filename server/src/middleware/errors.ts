import { NextFunction, Request, Response } from 'express';
import { ZodError } from 'zod';
import multer from 'multer';
import { HttpError } from '../lib/util.js';
import { logger } from '../lib/logger.js';
import { config } from '../config.js';

export function notFoundApi(_req: Request, res: Response) {
  res.status(404).json({ error: 'Not found' });
}

export function errorHandler(err: any, req: Request, res: Response, _next: NextFunction) {
  if (err instanceof ZodError) {
    const fieldErrors: Record<string, string> = {};
    for (const i of err.issues) fieldErrors[i.path.join('.') || '_'] = i.message;
    return res.status(400).json({ error: Object.values(fieldErrors)[0] ?? 'Please check the form and try again.', fieldErrors });
  }
  if (err instanceof HttpError) return res.status(err.status).json({ error: err.message, details: err.details });
  if (err instanceof multer.MulterError) {
    const msg = err.code === 'LIMIT_FILE_SIZE' ? `File is too large (maximum ${config.storage.maxVideoMb} MB).` : err.code === 'LIMIT_FILE_COUNT' ? 'Too many files at once (maximum 20).' : 'Upload failed.';
    return res.status(err.code === 'LIMIT_FILE_SIZE' ? 413 : 400).json({ error: msg });
  }
  if (err?.type === 'entity.too.large') return res.status(413).json({ error: 'Request is too large.' });
  if (err?.type === 'entity.parse.failed') return res.status(400).json({ error: 'Malformed request body.' });
  if (err?.status && err.status >= 400 && err.status < 500) return res.status(err.status).json({ error: err.status === 404 ? 'Not found' : err.message });
  if (err?.code === '23503') return res.status(400).json({ error: 'A selected item (image, destination or package) no longer exists, or this item is still referenced elsewhere.' });
  if (err?.code === '23505') return res.status(409).json({ error: 'An item with the same unique value already exists.' });
  logger.error({ err, url: req.originalUrl, method: req.method }, 'unhandled error');
  res.status(500).json({ error: 'Something went wrong on our side. Please try again.' });
}
