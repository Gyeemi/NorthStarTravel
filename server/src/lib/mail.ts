import nodemailer from 'nodemailer';
import { config } from '../config.js';
import { logger } from './logger.js';

let transport: nodemailer.Transporter | null = null;
function getTransport() {
  if (!config.smtp.host) return null;
  transport ??= nodemailer.createTransport({
    host: config.smtp.host,
    port: config.smtp.port,
    secure: config.smtp.secure,
    auth: config.smtp.user ? { user: config.smtp.user, pass: config.smtp.pass } : undefined,
  });
  return transport;
}

export const mailConfigured = () => !!config.smtp.host;

/** Sends email via SMTP. If SMTP is not configured, the message is written to the server log instead. */
export async function sendMail(to: string, subject: string, text: string): Promise<boolean> {
  const t = getTransport();
  if (!t) {
    logger.warn({ to, subject, text }, 'SMTP not configured - email NOT sent (content logged below for the administrator)');
    return false;
  }
  try {
    await t.sendMail({ from: config.smtp.from, to, subject, text });
    return true;
  } catch (e) {
    logger.error({ err: e, to, subject }, 'failed to send email');
    return false;
  }
}
