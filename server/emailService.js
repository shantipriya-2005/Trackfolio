const nodemailer = require("nodemailer");

const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST,
  port: Number(process.env.SMTP_PORT),
  secure: process.env.SMTP_SECURE === "true",
  auth: {
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS
  },
  connectionTimeout: 15000,
  greetingTimeout: 15000,
  socketTimeout: 20000
});

async function sendWithResend(email, subject, text, html) {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) throw new Error("RESEND_API_KEY is not configured.");

  // Resend's shared test sender can only deliver to the email address
  // registered with the Resend account. Use a verified custom-domain
  // sender in RESEND_FROM_EMAIL for general recipients.
  const from = process.env.RESEND_FROM_EMAIL || "Trackfolio <onboarding@resend.dev>";

  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({ from, to: [email], subject, text, html }),
    signal: AbortSignal.timeout(20000)
  });

  const result = await response.json().catch(() => ({}));
  if (!response.ok) {
    const detail = result?.message || result?.name || `HTTP ${response.status}`;
    const error = new Error(`Resend email delivery failed: ${detail}`);
    error.code = "RESEND_API_ERROR";
    error.responseCode = response.status;
    throw error;
  }

  return result;
}

async function sendOTPEmail(email, otp, purpose = "verification") {
  const isReset = purpose === "reset";

  const subject = isReset
    ? "Trackfolio - Password Reset OTP"
    : "Trackfolio - Email Verification";

  const heading = isReset
    ? "Password Reset"
    : "Verify Your Email";

  const message = isReset
    ? "Use the following OTP to reset your Trackfolio password:"
    : "Use the following OTP to verify your Trackfolio email address:";

  const text = `${heading}\n\n${message}\n\nYour OTP is: ${otp}\n\nThis OTP expires in 10 minutes. Do not share it with anyone.`;
  const html = `
    <div style="font-family:Arial,sans-serif;max-width:500px;margin:auto;padding:24px;">
      <h2>${heading}</h2>
      <p>${message}</p>
      <h1 style="letter-spacing:8px;">${otp}</h1>
      <p>This OTP expires in 10 minutes.</p>
      <p>Do not share this code with anyone.</p>
      <p>— Trackfolio Team</p>
    </div>
  `;

  // Prefer HTTPS email delivery when a Resend API key is configured.
  // Otherwise retain the original Gmail SMTP implementation.
  if (process.env.RESEND_API_KEY) {
    return sendWithResend(email, subject, text, html);
  }

  if (!process.env.SMTP_HOST || !process.env.SMTP_USER || !process.env.SMTP_PASS) {
    throw new Error("Email is not configured. Set RESEND_API_KEY or the SMTP_* variables.");
  }

  return transporter.sendMail({
    from: `"Trackfolio" <${process.env.SMTP_USER}>`,
    to: email,
    subject,
    text,
    html
  });
}

module.exports = { sendOTPEmail };
