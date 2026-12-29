const nodemailer = require("nodemailer");

const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST,
  port: Number(process.env.SMTP_PORT),
  secure: process.env.SMTP_SECURE === "true",
  auth: {
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS
  }
});

async function sendWithBrevo(email, subject, textContent, htmlContent) {
  const apiKey = process.env.BREVO_API_KEY;
  const senderEmail = process.env.BREVO_SENDER_EMAIL;
  const senderName = process.env.BREVO_SENDER_NAME || "Trackfolio";

  if (!apiKey) throw new Error("BREVO_API_KEY is not configured.");
  if (!senderEmail) throw new Error("BREVO_SENDER_EMAIL is not configured.");

  const response = await fetch("https://api.brevo.com/v3/smtp/email", {
    method: "POST",
    headers: {
      "api-key": apiKey,
      "accept": "application/json",
      "content-type": "application/json"
    },
    body: JSON.stringify({
      sender: { name: senderName, email: senderEmail },
      to: [{ email }],
      subject,
      textContent,
      htmlContent
    }),
    signal: AbortSignal.timeout(20000)
  });

  const result = await response.json().catch(() => ({}));
  if (!response.ok) {
    const detail = result?.message || result?.code || `HTTP ${response.status}`;
    const error = new Error(`Brevo email API failed: ${detail}`);
    error.code = "BREVO_API_ERROR";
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

  const textContent = `${heading}\n\n${message}\n\nYour OTP is: ${otp}\n\nThis OTP expires in 10 minutes. Do not share it with anyone.`;
  const htmlContent = `
    <div style="font-family:Arial,sans-serif;max-width:500px;margin:auto;padding:24px;">
      <h2>${heading}</h2>
      <p>${message}</p>
      <h1 style="letter-spacing:8px;">${otp}</h1>
      <p>This OTP expires in 10 minutes.</p>
      <p>Do not share this code with anyone.</p>
      <p>— Trackfolio Team</p>
    </div>
  `;

  // On Render Free, use Brevo's HTTPS API instead of blocked outbound SMTP.
  if (process.env.BREVO_API_KEY) {
    return sendWithBrevo(email, subject, textContent, htmlContent);
  }

  // Preserve Gmail SMTP for local development or hosts that permit SMTP.
  if (!process.env.SMTP_HOST || !process.env.SMTP_USER || !process.env.SMTP_PASS) {
    throw new Error("Email is not configured. Set BREVO_API_KEY and BREVO_SENDER_EMAIL, or configure SMTP_*.");
  }

  return transporter.sendMail({
    from: `"Trackfolio" <${process.env.SMTP_USER}>`,
    to: email,
    subject,
    text: textContent,
    html: htmlContent
  });
}

module.exports = { sendOTPEmail };
