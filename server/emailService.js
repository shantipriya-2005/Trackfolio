async function sendOTPEmail(email, otp, purpose = "verification") {
  const apiKey = process.env.RESEND_API_KEY
  const fromEmail = process.env.RESEND_FROM_EMAIL

  if (!apiKey) {
    throw new Error("RESEND_API_KEY is not configured.")
  }

  if (!fromEmail) {
    throw new Error("RESEND_FROM_EMAIL is not configured.")
  }

  const isReset = purpose === "reset"

  const subject = isReset
    ? "Trackfolio - Password Reset OTP"
    : "Trackfolio - Email Verification"

  const heading = isReset
    ? "Password Reset"
    : "Verify Your Email"

  const message = isReset
    ? "Use the following OTP to reset your Trackfolio password:"
    : "Use the following OTP to verify your Trackfolio email address:"

  const text = `${heading}

${message}

Your OTP is: ${otp}

This OTP expires in 10 minutes. Do not share it with anyone.`

  const html = `
    <div style="font-family:Arial,sans-serif;max-width:500px;margin:auto;padding:24px;">
      <h2>${heading}</h2>
      <p>${message}</p>
      <h1 style="letter-spacing:8px;">${otp}</h1>
      <p>This OTP expires in 10 minutes.</p>
      <p>Do not share this code with anyone.</p>
      <p>— Trackfolio Team</p>
    </div>
  `

  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      from: fromEmail,
      to: [email],
      subject,
      text,
      html
    })
  })

  if (!response.ok) {
    const responseBody = await response.text()
    const error = new Error(`Resend API returned HTTP ${response.status}: ${responseBody}`)
    error.code = "RESEND_API_ERROR"
    error.responseCode = response.status
    throw error
  }

  return response.json()
}

module.exports = { sendOTPEmail }
