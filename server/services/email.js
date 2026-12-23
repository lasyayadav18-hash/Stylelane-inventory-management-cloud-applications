import nodemailer from 'nodemailer';
import { config } from '../config.js';

let transporter = null;

function getTransporter() {
  if (!config.smtpEnabled) return null;
  if (!transporter) {
    transporter = nodemailer.createTransport({
      host: config.smtpHost,
      port: config.smtpPort,
      secure: config.smtpSecure,
      auth: {
        user: config.smtpUser,
        pass: config.smtpPass,
      },
    });
  }
  return transporter;
}

/**
 * Sends an email via SMTP when configured in .env.
 * Falls back safely to structured server logging in local dev mode (never throws to break user flow).
 */
export async function sendEmail({ to, subject, html, text }) {
  const tx = getTransporter();
  if (!tx) {
    console.log(`[StyleLane Email - Dev Log] To: ${to} | Subject: ${subject}`);
    return { sent: false, mode: 'console_log' };
  }
  try {
    const info = await tx.sendMail({
      from: config.smtpFrom,
      to,
      subject,
      html,
      text: text || subject,
    });
    return { sent: true, mode: 'smtp', messageId: info.messageId };
  } catch (err) {
    console.error('[StyleLane Email Error]:', err.message);
    return { sent: false, mode: 'smtp_error', error: err.message };
  }
}

export async function sendPasswordResetEmail({ to, name, resetUrl }) {
  const fullUrl = resetUrl.startsWith('http') ? resetUrl : `${config.clientUrl}${resetUrl}`;
  const html = `
    <div style="font-family:Arial,sans-serif;max-width:560px;margin:0 auto;border:1px solid #EAE1D3;border-radius:6px;overflow:hidden;">
      <div style="background:#111111;padding:24px;text-align:center;">
        <h1 style="margin:0;color:#C5A059;letter-spacing:3px;">STYLELANE</h1>
      </div>
      <div style="padding:28px;background:#FAF8F5;color:#111111;">
        <p>Hello ${name || 'there'},</p>
        <p>We received a request to reset your StyleLane password. Click the button below within 1 hour:</p>
        <p style="text-align:center;margin:28px 0;">
          <a href="${fullUrl}" style="background:#C5A059;color:#111111;padding:12px 24px;text-decoration:none;font-weight:bold;border-radius:4px;">Reset Password</a>
        </p>
        <p style="font-size:12px;color:#666;">If you did not request this, you can safely ignore this email.</p>
      </div>
    </div>
  `;
  return sendEmail({ to, subject: 'Reset Your StyleLane Password', html, text: `Reset your password: ${fullUrl}` });
}

export async function sendOrderConfirmationEmail({ to, name, orderNumber, totalAmount, trackingNumber }) {
  const html = `
    <div style="font-family:Arial,sans-serif;max-width:560px;margin:0 auto;border:1px solid #EAE1D3;border-radius:6px;overflow:hidden;">
      <div style="background:#111111;padding:24px;text-align:center;">
        <h1 style="margin:0;color:#C5A059;letter-spacing:3px;">STYLELANE</h1>
      </div>
      <div style="padding:28px;background:#FAF8F5;color:#111111;">
        <h2 style="margin-top:0;">Order Confirmed: ${orderNumber}</h2>
        <p>Thank you for shopping with StyleLane, ${name || 'valued guest'}.</p>
        <p><strong>Total Amount:</strong> ₹${Number(totalAmount || 0).toLocaleString('en-IN')}</p>
        <p><strong>Tracking Number:</strong> ${trackingNumber}</p>
        <p style="font-size:12px;color:#666;margin-top:20px;">Track your order anytime under My Account → Orders & Returns.</p>
      </div>
    </div>
  `;
  return sendEmail({ to, subject: `StyleLane Order Confirmed — ${orderNumber}`, html });
}
