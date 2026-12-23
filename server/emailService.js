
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

  await transporter.sendMail({
    from: `"Trackfolio" <${process.env.SMTP_USER}>`,
    to: email,
    subject,
    text: `${heading}\n\n${message}\n\nYour OTP is: ${otp}\n\nThis OTP expires in 10 minutes. Do not share it with anyone.`,
    html: `
      <div style="font-family:Arial,sans-serif;max-width:500px;margin:auto;padding:24px;">
        <h2>${heading}</h2>
        <p>${message}</p>
        <h1 style="letter-spacing:8px;">${otp}</h1>
        <p>This OTP expires in 10 minutes.</p>
        <p>Do not share this code with anyone.</p>
        <p>— Trackfolio Team</p>
      </div>
    `
  });
}

module.exports = { sendOTPEmail };
