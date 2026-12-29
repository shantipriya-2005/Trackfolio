require('dotenv').config()

const express = require('express')
const cors = require('cors')
const multer = require('multer')
const path = require('path')
const crypto = require('crypto')
const bcrypt = require('bcryptjs')
const jwt = require('jsonwebtoken')
const { sendOTPEmail } = require('./emailService')

const { PrismaClient } = require('./generated/prisma')
const { PrismaPg } = require('@prisma/adapter-pg')
const {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
  DeleteObjectCommand
} = require('@aws-sdk/client-s3')

// ========================================
// DATABASE CONNECTION
// ========================================

const adapter = new PrismaPg({
  connectionString: process.env.DATABASE_URL
})

const prisma = new PrismaClient({ adapter })
// ========================================
// NEON OBJECT STORAGE
// ========================================

const s3 = new S3Client({
  region: process.env.AWS_REGION,
  endpoint: process.env.AWS_ENDPOINT_URL_S3,
  forcePathStyle: true,
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY
  }
})

const RESUME_BUCKET = 'careeros-resumes'

// ========================================
// EXPRESS CONFIGURATION
// ========================================

const app = express()
const PORT = process.env.PORT || 5000

app.use(cors())
app.use(express.json())

// ========================================
// UPLOAD FOLDER
// ========================================


// ========================================
// FILE UPLOAD CONFIGURATION
// ========================================

const storage = multer.memoryStorage()

const allowedExtensions = ['.pdf', '.doc', '.docx']

const upload = multer({
  storage,

  limits: {
    fileSize: 5 * 1024 * 1024
  },

  fileFilter: (req, file, callback) => {
    const extension = path.extname(file.originalname).toLowerCase()

    if (!allowedExtensions.includes(extension)) {
      return callback(
        new Error('Only PDF, DOC and DOCX files are allowed.')
      )
    }

    callback(null, true)
  }
})

// ========================================
// HELPER FUNCTIONS
// ========================================

function asyncHandler(handler) {
  return (req, res, next) => {
    Promise.resolve(handler(req, res, next)).catch(next)
  }
}

function getId(id) {
  const parsedId = Number(id)

  if (!Number.isInteger(parsedId) || parsedId <= 0) {
    return null
  }

  return parsedId
}
// Log useful SMTP diagnostics without exposing credentials or OTP values.
function logEmailError(context, error) {
  const describeCause = (cause) => ({
    name: cause?.name,
    code: cause?.code,
    syscall: cause?.syscall,
    address: cause?.address,
    port: cause?.port,
    message: cause?.message
  })

  console.error(`[${context}] Email delivery failed:`, {
    name: error?.name,
    code: error?.code,
    command: error?.command,
    responseCode: error?.responseCode,
    response: error?.response,
    message: error?.message,
    causes: Array.isArray(error?.errors)
      ? error.errors.map(describeCause)
      : undefined,
    cause: error?.cause ? describeCause(error.cause) : undefined
  })
}

// ========================================
// OTP SECURITY HELPERS
// ========================================

// Generate a cryptographically secure 6-digit OTP
function generateOTP() {
  return crypto.randomInt(100000, 1000000).toString()
}

// Hash OTP before storing it in the database
function hashOTP(otp) {
  return crypto
    .createHmac('sha256', process.env.JWT_SECRET)
    .update(otp)
    .digest('hex')
}
// Verify an OTP securely
function verifyOTP(enteredOTP, storedHash) {
  if (
    typeof enteredOTP !== 'string' ||
    typeof storedHash !== 'string' ||
    !/^\d{6}$/.test(enteredOTP)
  ) {
    return false
  }

  const enteredHash = Buffer.from(hashOTP(enteredOTP), 'hex')
  const savedHash = Buffer.from(storedHash, 'hex')

  return (
    enteredHash.length === savedHash.length &&
    crypto.timingSafeEqual(enteredHash, savedHash)
  )
}

// OTP expiration: 10 minutes
function getOTPExpiry() {
  return new Date(Date.now() + 10 * 60 * 1000)
}
function formatInterview(interview) {
  return {
    id: interview.id,
    applicationId: interview.applicationId,
    company: interview.application.company,
    role: interview.application.role,
    round: interview.round,
    date: interview.date,
    time: interview.time,
    type: interview.type,
    status: interview.status,
    meetingLink: interview.meetingLink,
    notes: interview.notes
  }
}

function formatReminder(reminder) {
  return {
    ...reminder,
    applicationId: reminder.applicationId ?? ''
  }
}

// ========================================
// JWT AUTHENTICATION MIDDLEWARE
// ========================================

function authenticateToken(req, res, next) {
  const authHeader = req.headers.authorization

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({
      message: 'Authentication required. Please log in.'
    })
  }

  const token = authHeader.split(' ')[1]

  if (!token) {
    return res.status(401).json({
      message: 'Authentication token missing.'
    })
  }

  if (!process.env.JWT_SECRET) {
    console.error('JWT_SECRET is not configured.')
    return res.status(500).json({
      message: 'Server authentication is not configured.'
    })
  }

  jwt.verify(token, process.env.JWT_SECRET, async (err, decoded) => {
    if (err) {
      return res.status(401).json({
        message: 'Invalid or expired token. Please log in again.'
      })
    }

    const userId = getId(decoded.userId)

    if (!userId) {
      return res.status(401).json({
        message: 'Invalid authentication token.'
      })
    }

    try {
      const user = await prisma.user.findUnique({
        where: { id: userId },
        select: {
          id: true,
          email: true,
          tokenVersion: true
        }
      })

      if (!user || decoded.tokenVersion !== user.tokenVersion) {
        return res.status(401).json({
          message: 'Your session is no longer valid. Please log in again.'
        })
      }

      req.user = {
        userId: user.id,
        email: user.email
      }

      next()
    } catch (error) {
      next(error)
    }
  })
}

// ========================================
// HEALTH CHECK
// ========================================

app.get('/api/health', (req, res) => {
  res.json({
    message: 'Trackfolio backend is running!',
    status: 'OK'
  })
})

// ========================================
// AUTHENTICATION ROUTES
// These routes are public.
// ========================================

// USER REGISTRATION


app.post('/api/auth/register', asyncHandler(async (req, res) => {
  const { name, email, password } = req.body

  if (!name || !email || !password) {
    return res.status(400).json({
      message: 'Name, email and password are required.'
    })
  }

  if (
    typeof name !== 'string' ||
    typeof email !== 'string' ||
    typeof password !== 'string'
  ) {
    return res.status(400).json({
      message: 'Invalid input.'
    })
  }

  const normalizedName = name.trim()
  const normalizedEmail = email.trim().toLowerCase()

  if (!normalizedName) {
    return res.status(400).json({
      message: 'Name cannot be empty.'
    })
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
    return res.status(400).json({
      message: 'Please enter a valid email address.'
    })
  }

  if (password.length < 8) {
    return res.status(400).json({
      message: 'Password must contain at least 8 characters.'
    })
  }

  if (!process.env.JWT_SECRET) {
    throw new Error('JWT_SECRET is not configured.')
  }

  const existingUser = await prisma.user.findUnique({
    where: { email: normalizedEmail }
  })

  if (existingUser) {
    return res.status(409).json({
      message: 'This email is already registered.'
    })
  }

  const passwordHash = await bcrypt.hash(password, 12)
  const otp = generateOTP()

  const user = await prisma.user.create({
    data: {
      name: normalizedName,
      email: normalizedEmail,
      passwordHash,
      isVerified: false,
      emailVerificationOTP: hashOTP(otp),
      emailVerificationExpiry: getOTPExpiry(),
      emailVerificationAttempts: 0,
      emailVerificationSentAt: new Date()
    }
  })

  try {
    await sendOTPEmail(user.email, otp, 'verification')
  } catch (error) {
    await prisma.user.update({
      where: { id: user.id },
      data: {
        emailVerificationOTP: null,
        emailVerificationExpiry: null,
        emailVerificationSentAt: null
      }
    })

   logEmailError('Registration verification', error)

    return res.status(503).json({
      message: 'Unable to send verification email. Please try again later.'
    })
  }

  return res.status(201).json({
    message: 'Account created! Please check your email for the verification OTP.',
    requiresVerification: true,
    email: user.email
  })
}))


// ========================================
// VERIFY EMAIL OTP
// ========================================

app.post('/api/auth/verify-email', asyncHandler(async (req, res) => {
  const { email, otp } = req.body

  if (
    typeof email !== 'string' ||
    typeof otp !== 'string' ||
    !/^\d{6}$/.test(otp)
  ) {
    return res.status(400).json({
      message: 'Please provide a valid email and six-digit OTP.'
    })
  }

  const normalizedEmail = email.trim().toLowerCase()

  const user = await prisma.user.findUnique({
    where: { email: normalizedEmail }
  })

  if (!user) {
    return res.status(400).json({
      message: 'Invalid email or OTP.'
    })
  }

  if (user.isVerified) {
    return res.status(400).json({
      message: 'This email is already verified.'
    })
  }

  if (
    !user.emailVerificationOTP ||
    !user.emailVerificationExpiry ||
    user.emailVerificationExpiry <= new Date()
  ) {
    return res.status(400).json({
      message: 'OTP has expired. Please request a new one.'
    })
  }

  if (user.emailVerificationAttempts >= 5) {
    return res.status(429).json({
      message: 'Too many incorrect attempts. Please request a new OTP.'
    })
  }

  if (!verifyOTP(otp, user.emailVerificationOTP)) {
    const attempts = user.emailVerificationAttempts + 1

    await prisma.user.update({
      where: { id: user.id },
      data: {
        emailVerificationAttempts: attempts,
        ...(attempts >= 5 && {
          emailVerificationOTP: null,
          emailVerificationExpiry: null
        })
      }
    })

    return res.status(400).json({
      message: attempts >= 5
        ? 'Too many incorrect attempts. Please request a new OTP.'
        : `Incorrect OTP. ${5 - attempts} attempts remaining.`
    })
  }

  await prisma.user.update({
    where: { id: user.id },
    data: {
      isVerified: true,
      emailVerificationOTP: null,
      emailVerificationExpiry: null,
      emailVerificationAttempts: 0,
      emailVerificationSentAt: null
    }
  })

  return res.json({
    message: 'Email verified successfully! You can now log in.'
  })
}))


// ========================================
// RESEND EMAIL VERIFICATION OTP
// ========================================

app.post('/api/auth/resend-verification', asyncHandler(async (req, res) => {
  const { email } = req.body

  if (typeof email !== 'string' || !email.trim()) {
    return res.status(400).json({
      message: 'Please provide a valid email address.'
    })
  }

  const normalizedEmail = email.trim().toLowerCase()

  const user = await prisma.user.findUnique({
    where: { email: normalizedEmail }
  })

  // Generic response avoids revealing account status.
  const genericResponse = {
    message: 'If an unverified account exists, a verification email will be sent.'
  }

  if (!user || user.isVerified) {
    return res.json(genericResponse)
  }

  // Allow only one resend every 60 seconds.
  if (user.emailVerificationSentAt) {
    const elapsed = Date.now() - user.emailVerificationSentAt.getTime()

    if (elapsed < 60 * 1000) {
      return res.status(429).json({
        message: 'Please wait before requesting another OTP.',
        retryAfterSeconds: Math.ceil((60000 - elapsed) / 1000)
      })
    }
  }

  const otp = generateOTP()

  await prisma.user.update({
    where: { id: user.id },
    data: {
      emailVerificationOTP: hashOTP(otp),
      emailVerificationExpiry: getOTPExpiry(),
      emailVerificationAttempts: 0,
      emailVerificationSentAt: new Date()
    }
  })

  try {
    await sendOTPEmail(user.email, otp, 'verification')
  } catch (error) {
    await prisma.user.update({
      where: { id: user.id },
      data: {
        emailVerificationOTP: null,
        emailVerificationExpiry: null,
        emailVerificationSentAt: null
      }
    })

    logEmailError('Verification resend', error)

    return res.status(503).json({
      message: 'Unable to send verification email. Please try again later.'
    })
  }

  return res.json(genericResponse)
}))


// ========================================
// FORGOT PASSWORD — SEND OTP
// ========================================

app.post('/api/auth/forgot-password', asyncHandler(async (req, res) => {
  const { email } = req.body

  if (typeof email !== 'string' || !email.trim()) {
    return res.status(400).json({
      message: 'Please provide a valid email address.'
    })
  }

  const normalizedEmail = email.trim().toLowerCase()

  const genericResponse = {
    message: 'If an eligible account exists, a password reset OTP will be sent.'
  }

  const user = await prisma.user.findUnique({
    where: { email: normalizedEmail }
  })

  if (!user || !user.isVerified) {
    return res.json(genericResponse)
  }

  // Resend cooldown: 60 seconds
  if (user.passwordResetSentAt) {
    const elapsed = Date.now() - user.passwordResetSentAt.getTime()

    if (elapsed < 60000) {
      return res.status(429).json({
        message: 'Please wait before requesting another OTP.',
        retryAfterSeconds: Math.ceil((60000 - elapsed) / 1000)
      })
    }
  }

  const otp = generateOTP()

  await prisma.user.update({
    where: { id: user.id },
    data: {
      passwordResetOTP: hashOTP(otp),
      passwordResetExpiry: getOTPExpiry(),
      passwordResetAttempts: 0,
      passwordResetSentAt: new Date()
    }
  })

  try {
    await sendOTPEmail(user.email, otp, 'reset')
  } catch (error) {
    await prisma.user.update({
      where: { id: user.id },
      data: {
        passwordResetOTP: null,
        passwordResetExpiry: null,
        passwordResetSentAt: null
      }
    })

    logEmailError('Password reset', error)

    return res.status(503).json({
      message: 'Unable to send reset email. Please try again later.'
    })
  }

  return res.json(genericResponse)
}))


// ========================================
// RESET PASSWORD — VERIFY OTP AND UPDATE
// ========================================

app.post('/api/auth/reset-password', asyncHandler(async (req, res) => {
  const { email, otp, newPassword } = req.body

  if (
    typeof email !== 'string' ||
    typeof otp !== 'string' ||
    typeof newPassword !== 'string'
  ) {
    return res.status(400).json({
      message: 'Email, OTP and new password are required.'
    })
  }

  const normalizedEmail = email.trim().toLowerCase()

  if (!/^\d{6}$/.test(otp)) {
    return res.status(400).json({
      message: 'Please enter a valid six-digit OTP.'
    })
  }

  if (newPassword.length < 8) {
    return res.status(400).json({
      message: 'Password must contain at least 8 characters.'
    })
  }

  const user = await prisma.user.findUnique({
    where: { email: normalizedEmail }
  })

  if (!user || !user.isVerified) {
    return res.status(400).json({
      message: 'Invalid or expired reset request.'
    })
  }

  if (
    !user.passwordResetOTP ||
    !user.passwordResetExpiry ||
    user.passwordResetExpiry <= new Date()
  ) {
    return res.status(400).json({
      message: 'Reset OTP has expired. Please request a new one.'
    })
  }

  if (user.passwordResetAttempts >= 5) {
    return res.status(429).json({
      message: 'Too many incorrect attempts. Please request a new OTP.'
    })
  }

  if (!verifyOTP(otp, user.passwordResetOTP)) {
    const attempts = user.passwordResetAttempts + 1

    await prisma.user.update({
      where: { id: user.id },
      data: {
        passwordResetAttempts: attempts,
        ...(attempts >= 5 && {
          passwordResetOTP: null,
          passwordResetExpiry: null
        })
      }
    })

    return res.status(400).json({
      message: attempts >= 5
        ? 'Too many incorrect attempts. Please request a new OTP.'
        : `Incorrect OTP. ${5 - attempts} attempts remaining.`
    })
  }

  const passwordHash = await bcrypt.hash(newPassword, 12)

  await prisma.user.update({
    where: { id: user.id },
    data: {
      passwordHash,
      tokenVersion: {
        increment: 1
      },
      passwordResetOTP: null,
      passwordResetExpiry: null,
      passwordResetAttempts: 0,
      passwordResetSentAt: null
    }
  })

  return res.json({
    message: 'Password reset successful! All existing sessions have been invalidated. Please log in with your new password.'
  })
}))


// USER LOGIN

app.post('/api/auth/login', asyncHandler(async (req, res) => {
  const { email, password } = req.body

  if (!email || !password) {
    return res.status(400).json({
      message: 'Email and password are required.'
    })
  }

  if (
    typeof email !== 'string' ||
    typeof password !== 'string'
  ) {
    return res.status(400).json({
      message: 'Invalid input.'
    })
  }

  const normalizedEmail = email.trim().toLowerCase()

  if (!process.env.JWT_SECRET) {
    throw new Error('JWT_SECRET is not configured.')
  }

  const user = await prisma.user.findUnique({
    where: {
      email: normalizedEmail
    }
  })

  if (!user) {
    return res.status(401).json({
      message: 'Invalid email or password.'
    })
  }

  const passwordMatches = await bcrypt.compare(
    password,
    user.passwordHash
  )

  if (!passwordMatches) {
    return res.status(401).json({
      message: 'Invalid email or password.'
    })
  }
if (!user.isVerified) {
  return res.status(403).json({
    message: 'Please verify your email before logging in.',
    requiresVerification: true,
    email: user.email
  })
}

  const token = jwt.sign(
    {
      userId: user.id,
      email: user.email,
      tokenVersion: user.tokenVersion
    },
    process.env.JWT_SECRET,
    {
      expiresIn: '1d'
    }
  )

  res.json({
    message: 'Login successful!',
    token,
    user: {
      id: user.id,
      name: user.name,
      email: user.email
    }
  })
}))

// ========================================
// PROTECT ALL REMAINING API ROUTES
// Every route below this line requires a JWT.
// ========================================

app.use('/api', authenticateToken)

// ========================================

// ========================================
// ========================================
// SETTINGS: DELETE ACCOUNT
// ========================================

app.delete('/api/settings/delete-account', asyncHandler(async (req, res) => {
  const { currentPassword } = req.body

  if (typeof currentPassword !== 'string' || !currentPassword) {
    return res.status(400).json({
      message: 'Current password is required.'
    })
  }

  const user = await prisma.user.findUnique({
    where: { id: req.user.userId },
    include: {
      resumes: true
    }
  })

  if (!user) {
    return res.status(404).json({
      message: 'User account not found.'
    })
  }

  const passwordMatches = await bcrypt.compare(
    currentPassword,
    user.passwordHash
  )

  if (!passwordMatches) {
    return res.status(400).json({
      message: 'Your current password is incorrect.'
    })
  }

  // Delete resume files from Neon Object Storage
  const storageResults = await Promise.allSettled(
    user.resumes.map(resume =>
      s3.send(new DeleteObjectCommand({
        Bucket: RESUME_BUCKET,
        Key: resume.fileName
      }))
    )
  )

  const failedDeletes = storageResults.filter(
    result => result.status === 'rejected'
  )

  if (failedDeletes.length > 0) {
    console.error(
      `${failedDeletes.length} resume files could not be deleted.`
    )
  }

  // Delete user and related database records
  await prisma.user.delete({
    where: { id: req.user.userId }
  })

  return res.json({
    message: 'Your account has been permanently deleted.'
  })
}))
// SETTINGS: GET PROFILE
// ========================================

app.get('/api/settings/profile', asyncHandler(async (req, res) => {
  const user = await prisma.user.findUnique({
    where: { id: req.user.userId },
    select: {
      id: true,
      name: true,
      email: true,
      createdAt: true
    }
  })

  if (!user) {
    return res.status(404).json({ message: 'User account not found.' })
  }

  res.json(user)
}))

// ========================================
// SETTINGS: UPDATE PROFILE
// ========================================

app.put('/api/settings/profile', asyncHandler(async (req, res) => {
  const name = typeof req.body.name === 'string' ? req.body.name.trim() : ''
  const email = typeof req.body.email === 'string'
    ? req.body.email.trim().toLowerCase()
    : ''

  if (name.length < 2 || name.length > 60) {
    return res.status(400).json({
      message: 'Name must be between 2 and 60 characters.'
    })
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return res.status(400).json({
      message: 'Please enter a valid email address.'
    })
  }

  try {
    const user = await prisma.user.update({
      where: { id: req.user.userId },
      data: { name, email },
      select: {
        id: true,
        name: true,
        email: true,
        createdAt: true
      }
    })

    res.json({
      message: 'Profile updated successfully.',
      user
    })
  } catch (error) {
    if (error.code === 'P2002') {
      return res.status(409).json({
        message: 'This email address is already registered.'
      })
    }

    throw error
  }
}))

// ========================================
// SETTINGS: CHANGE PASSWORD
// ========================================

app.put('/api/settings/password', asyncHandler(async (req, res) => {
  const { currentPassword, newPassword } = req.body

  if (!currentPassword || !newPassword) {
    return res.status(400).json({
      message: 'Current password and new password are required.'
    })
  }

  if (typeof newPassword !== 'string' || newPassword.length < 8) {
    return res.status(400).json({
      message: 'New password must contain at least 8 characters.'
    })
  }

  const user = await prisma.user.findUnique({
    where: { id: req.user.userId }
  })

  if (!user) {
    return res.status(404).json({ message: 'User account not found.' })
  }

  const passwordMatches = await bcrypt.compare(
    currentPassword,
    user.passwordHash
  )

  if (!passwordMatches) {
    return res.status(400).json({
      message: 'Your current password is incorrect.'
    })
  }

  const samePassword = await bcrypt.compare(
    newPassword,
    user.passwordHash
  )

  if (samePassword) {
    return res.status(400).json({
      message: 'Your new password must be different from your current password.'
    })
  }

  const passwordHash = await bcrypt.hash(newPassword, 12)

  await prisma.user.update({
    where: { id: req.user.userId },
    data: {
      passwordHash,
      tokenVersion: {
        increment: 1
      }
    }
  })

  res.json({
    message: 'Password changed successfully. Please log in again.'
  })
}))
// ========================================

// GET ALL DATA FOR LOGGED-IN USER

// ========================================

app.get('/api/data', asyncHandler(async (req, res) => {
  const userId = req.user.userId

  const [
    applications,
    interviews,
    reminders,
    resumes
  ] = await Promise.all([
    prisma.application.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' }
    }),

    prisma.interview.findMany({
      where: { userId },
      include: { application: true },
      orderBy: { createdAt: 'desc' }
    }),

    prisma.reminder.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' }
    }),

    prisma.resume.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' }
    })
  ])

  res.json({
    applications,
    interviews: interviews.map(formatInterview),
    reminders: reminders.map(formatReminder),
    resumes
  })
}))

// ========================================
// APPLICATION ROUTES
// ========================================

// GET APPLICATIONS

app.get('/api/applications', asyncHandler(async (req, res) => {
  const applications = await prisma.application.findMany({
    where: {
      userId: req.user.userId
    },
    orderBy: {
      createdAt: 'desc'
    }
  })

  res.json(applications)
}))

// CREATE APPLICATION

app.post('/api/applications', asyncHandler(async (req, res) => {
  const { company, role, type, status, date, notes } = req.body

  if (!company || !role || !type || !date) {
    return res.status(400).json({
      message: 'Company, role, type and date are required.'
    })
  }

  const application = await prisma.application.create({
    data: {
      userId: req.user.userId,
      company,
      role,
      type,
      status: status || 'Applied',
      date,
      notes: notes || ''
    }
  })

  res.status(201).json(application)
}))

// UPDATE APPLICATION

app.put('/api/applications/:id', asyncHandler(async (req, res) => {
  const id = getId(req.params.id)
  const userId = req.user.userId

  if (!id) {
    return res.status(400).json({
      message: 'Invalid application ID.'
    })
  }

  const existing = await prisma.application.findFirst({
    where: {
      id,
      userId
    }
  })

  if (!existing) {
    return res.status(404).json({
      message: 'Application not found.'
    })
  }

  const { company, role, type, status, date, notes } = req.body

  const application = await prisma.application.update({
    where: { id },
    data: {
      ...(company !== undefined && { company }),
      ...(role !== undefined && { role }),
      ...(type !== undefined && { type }),
      ...(status !== undefined && { status }),
      ...(date !== undefined && { date }),
      ...(notes !== undefined && { notes })
    }
  })

  res.json(application)
}))

// DELETE APPLICATION

app.delete('/api/applications/:id', asyncHandler(async (req, res) => {
  const id = getId(req.params.id)
  const userId = req.user.userId

  if (!id) {
    return res.status(400).json({
      message: 'Invalid application ID.'
    })
  }

  const application = await prisma.application.findFirst({
    where: {
      id,
      userId
    }
  })

  if (!application) {
    return res.status(404).json({
      message: 'Application not found.'
    })
  }

  await prisma.application.delete({
    where: { id }
  })

  res.json({
    message: 'Application deleted successfully.'
  })
}))

// ========================================
// INTERVIEW ROUTES
// ========================================

// GET INTERVIEWS

app.get('/api/interviews', asyncHandler(async (req, res) => {
  const interviews = await prisma.interview.findMany({
    where: {
      userId: req.user.userId
    },
    include: {
      application: true
    },
    orderBy: {
      createdAt: 'desc'
    }
  })

  res.json(interviews.map(formatInterview))
}))

// CREATE INTERVIEW

app.post('/api/interviews', asyncHandler(async (req, res) => {
  const userId = req.user.userId

  const {
    applicationId,
    round,
    date,
    time,
    type,
    status,
    meetingLink,
    notes
  } = req.body

  const parsedApplicationId = getId(applicationId)

  if (!parsedApplicationId || !round || !date || !time) {
    return res.status(400).json({
      message: 'Valid application, round, date and time are required.'
    })
  }

  const application = await prisma.application.findFirst({
    where: {
      id: parsedApplicationId,
      userId
    }
  })

  if (!application) {
    return res.status(400).json({
      message: 'Valid application, round, date and time are required.'
    })
  }

  const interview = await prisma.interview.create({
    data: {
      userId,
      applicationId: parsedApplicationId,
      round,
      date,
      time,
      type: type || 'Online',
      status: status || 'Scheduled',
      meetingLink: meetingLink || '',
      notes: notes || ''
    },
    include: {
      application: true
    }
  })

  res.status(201).json(formatInterview(interview))
}))

// UPDATE INTERVIEW

app.put('/api/interviews/:id', asyncHandler(async (req, res) => {
  const id = getId(req.params.id)
  const userId = req.user.userId

  if (!id) {
    return res.status(400).json({
      message: 'Invalid interview ID.'
    })
  }

  const existing = await prisma.interview.findFirst({
    where: {
      id,
      userId
    }
  })

  if (!existing) {
    return res.status(404).json({
      message: 'Interview not found.'
    })
  }

  const {
    applicationId,
    round,
    date,
    time,
    type,
    status,
    meetingLink,
    notes
  } = req.body

  const parsedApplicationId = applicationId !== undefined
    ? getId(applicationId)
    : existing.applicationId

  if (!parsedApplicationId) {
    return res.status(400).json({
      message: 'Valid job application is required.'
    })
  }

  const application = await prisma.application.findFirst({
    where: {
      id: parsedApplicationId,
      userId
    }
  })

  if (!application) {
    return res.status(400).json({
      message: 'Valid job application is required.'
    })
  }

  const interview = await prisma.interview.update({
    where: { id },
    data: {
      applicationId: parsedApplicationId,
      ...(round !== undefined && { round }),
      ...(date !== undefined && { date }),
      ...(time !== undefined && { time }),
      ...(type !== undefined && { type }),
      ...(status !== undefined && { status }),
      ...(meetingLink !== undefined && { meetingLink }),
      ...(notes !== undefined && { notes })
    },
    include: {
      application: true
    }
  })

  res.json(formatInterview(interview))
}))

// DELETE INTERVIEW

app.delete('/api/interviews/:id', asyncHandler(async (req, res) => {
  const id = getId(req.params.id)

  if (!id) {
    return res.status(400).json({
      message: 'Invalid interview ID.'
    })
  }

  const interview = await prisma.interview.findFirst({
    where: {
      id,
      userId: req.user.userId
    }
  })

  if (!interview) {
    return res.status(404).json({
      message: 'Interview not found.'
    })
  }

  await prisma.interview.delete({
    where: { id }
  })

  res.json({
    message: 'Interview deleted successfully.'
  })
}))

// ========================================
// REMINDER ROUTES
// ========================================

// GET REMINDERS

app.get('/api/reminders', asyncHandler(async (req, res) => {
  const reminders = await prisma.reminder.findMany({
    where: {
      userId: req.user.userId
    },
    orderBy: {
      createdAt: 'desc'
    }
  })

  res.json(reminders.map(formatReminder))
}))

// CREATE REMINDER

app.post('/api/reminders', asyncHandler(async (req, res) => {
  const userId = req.user.userId

  const {
    title,
    category,
    date,
    time,
    applicationId,
    notes
  } = req.body

  if (!title || !date) {
    return res.status(400).json({
      message: 'Reminder title and date are required.'
    })
  }

  const parsedApplicationId = applicationId
    ? getId(applicationId)
    : null

  if (applicationId && !parsedApplicationId) {
    return res.status(400).json({
      message: 'Linked application does not exist.'
    })
  }

  if (parsedApplicationId) {
    const application = await prisma.application.findFirst({
      where: {
        id: parsedApplicationId,
        userId
      }
    })

    if (!application) {
      return res.status(400).json({
        message: 'Linked application does not exist.'
      })
    }
  }

  const reminder = await prisma.reminder.create({
    data: {
      userId,
      title,
      category: category || 'Other',
      date,
      time: time || '',
      applicationId: parsedApplicationId,
      notes: notes || ''
    }
  })

  res.status(201).json(formatReminder(reminder))
}))

// UPDATE REMINDER

app.put('/api/reminders/:id', asyncHandler(async (req, res) => {
  const id = getId(req.params.id)
  const userId = req.user.userId

  if (!id) {
    return res.status(400).json({
      message: 'Invalid reminder ID.'
    })
  }

  const existing = await prisma.reminder.findFirst({
    where: {
      id,
      userId
    }
  })

  if (!existing) {
    return res.status(404).json({
      message: 'Reminder not found.'
    })
  }

  const {
    title,
    category,
    date,
    time,
    applicationId,
    notes
  } = req.body

  let parsedApplicationId = existing.applicationId

  if (applicationId !== undefined) {
    parsedApplicationId = applicationId
      ? getId(applicationId)
      : null

    if (applicationId && !parsedApplicationId) {
      return res.status(400).json({
        message: 'Linked application does not exist.'
      })
    }
  }

  if (parsedApplicationId) {
    const application = await prisma.application.findFirst({
      where: {
        id: parsedApplicationId,
        userId
      }
    })

    if (!application) {
      return res.status(400).json({
        message: 'Linked application does not exist.'
      })
    }
  }

  const reminder = await prisma.reminder.update({
    where: { id },
    data: {
      ...(title !== undefined && { title }),
      ...(category !== undefined && { category }),
      ...(date !== undefined && { date }),
      ...(time !== undefined && { time }),
      ...(applicationId !== undefined && {
        applicationId: parsedApplicationId
      }),
      ...(notes !== undefined && { notes })
    }
  })

  res.json(formatReminder(reminder))
}))

// DELETE REMINDER

app.delete('/api/reminders/:id', asyncHandler(async (req, res) => {
  const id = getId(req.params.id)

  if (!id) {
    return res.status(400).json({
      message: 'Invalid reminder ID.'
    })
  }

  const reminder = await prisma.reminder.findFirst({
    where: {
      id,
      userId: req.user.userId
    }
  })

  if (!reminder) {
    return res.status(404).json({
      message: 'Reminder not found.'
    })
  }

  await prisma.reminder.delete({
    where: { id }
  })

  res.json({
    message: 'Reminder deleted successfully.'
  })
}))

// ========================================
// RESUME ROUTES
// ========================================

// GET RESUMES

app.get('/api/resumes', asyncHandler(async (req, res) => {
  const resumes = await prisma.resume.findMany({
    where: {
      userId: req.user.userId
    },
    orderBy: {
      createdAt: 'desc'
    }
  })

  res.json(resumes)
}))

// UPLOAD RESUME

app.post(
  '/api/resumes',
  upload.single('resume'),
  asyncHandler(async (req, res) => {
    if (!req.file) {
      return res.status(400).json({
        message: 'Please select a resume file.'
      })
    }

    const { title, version, targetRole, notes } = req.body

    if (!title || !version || !targetRole) {
      return res.status(400).json({
        message: 'Title, version and target role are required.'
      })
    }

    const extension = path.extname(req.file.originalname).toLowerCase()
    const objectKey = `resumes/${req.user.userId}/${crypto.randomUUID()}${extension}`

    let createdResumeId = null

    try {
      // Upload file to Neon Object Storage
      await s3.send(new PutObjectCommand({
        Bucket: RESUME_BUCKET,
        Key: objectKey,
        Body: req.file.buffer,
        ContentType: req.file.mimetype
      }))

      // Save resume details in PostgreSQL
      const resume = await prisma.resume.create({
        data: {
          userId: req.user.userId,
          title,
          version,
          targetRole,
          notes: notes || '',
          fileName: objectKey,
          originalName: req.file.originalname,
          fileUrl: ''
        }
      })

      createdResumeId = resume.id

      const updatedResume = await prisma.resume.update({
        where: {
          id: resume.id
        },
        data: {
          fileUrl: `/api/resumes/${resume.id}/download`
        }
      })

      res.status(201).json(updatedResume)

    } catch (error) {
      // Clean up if the database operation fails
      if (createdResumeId !== null) {
        await prisma.resume.deleteMany({
          where: {
            id: createdResumeId,
            userId: req.user.userId
          }
        }).catch(() => {})
      }

      await s3.send(new DeleteObjectCommand({
        Bucket: RESUME_BUCKET,
        Key: objectKey
      })).catch(() => {})

      throw error
    }
  })
)
// DOWNLOAD RESUME — AUTHENTICATED AND OWNER-ONLY

app.get('/api/resumes/:id/download', asyncHandler(async (req, res) => {
  const id = getId(req.params.id)

  if (!id) {
    return res.status(400).json({
      message: 'Invalid resume ID.'
    })
  }

  const resume = await prisma.resume.findFirst({
    where: {
      id,
      userId: req.user.userId
    }
  })

  if (!resume) {
    return res.status(404).json({
      message: 'Resume not found.'
    })
  }

  // Download newer resumes from Neon Object Storage
  try {
    const result = await s3.send(new GetObjectCommand({
      Bucket: RESUME_BUCKET,
      Key: resume.fileName
    }))

    res.setHeader(
      'Content-Type',
      result.ContentType || 'application/octet-stream'
    )

    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${path.basename(resume.originalName).replace(/["\\]/g, '_')}"`
    )

    result.Body.pipe(res)

  } catch (error) {
    console.error('Resume download error:', error)

    if (!res.headersSent) {
      res.status(404).json({
        message: 'Resume file not found in storage.'
      })
    }
  }
}))
// UPDATE RESUME DETAILS

app.put('/api/resumes/:id', asyncHandler(async (req, res) => {
  const id = getId(req.params.id)
  const userId = req.user.userId

  if (!id) {
    return res.status(400).json({
      message: 'Invalid resume ID.'
    })
  }

  const existing = await prisma.resume.findFirst({
    where: {
      id,
      userId
    }
  })

  if (!existing) {
    return res.status(404).json({
      message: 'Resume not found.'
    })
  }

  const { title, version, targetRole, notes } = req.body

  const resume = await prisma.resume.update({
    where: { id },
    data: {
      ...(title !== undefined && { title }),
      ...(version !== undefined && { version }),
      ...(targetRole !== undefined && { targetRole }),
      ...(notes !== undefined && { notes })
    }
  })

  res.json(resume)
}))

// DELETE RESUME

app.delete('/api/resumes/:id', asyncHandler(async (req, res) => {
  const id = getId(req.params.id)

  if (!id) {
    return res.status(400).json({
      message: 'Invalid resume ID.'
    })
  }

  const resume = await prisma.resume.findFirst({
    where: {
      id,
      userId: req.user.userId
    }
  })

  if (!resume) {
    return res.status(404).json({
      message: 'Resume not found.'
    })
  }

  // Delete file from Neon Object Storage
await s3.send(new DeleteObjectCommand({
  Bucket: RESUME_BUCKET,
  Key: resume.fileName
}))

  await prisma.resume.delete({
    where: { id }
  })

  res.json({
    message: 'Resume deleted successfully.'
  })
}))

// ========================================
// ERROR HANDLING
// ========================================

app.use((err, req, res, next) => {
  console.error(err)

  if (err instanceof multer.MulterError) {
    return res.status(400).json({
      message: err.code === 'LIMIT_FILE_SIZE'
        ? 'File must be 5 MB or smaller.'
        : err.message
    })
  }

  if (
    err.message === 'Only PDF, DOC and DOCX files are allowed.'
  ) {
    return res.status(400).json({
      message: err.message
    })
  }

  if (err.code === 'P2002') {
    return res.status(409).json({
      message: 'This record already exists.'
    })
  }

  res.status(500).json({
    message: 'Something went wrong.'
  })
})

// ========================================
// START SERVER
// ========================================

const server = app.listen(PORT, '0.0.0.0', () => {
  console.log(`Trackfolio backend running at http://localhost:${PORT}`)
})

// ========================================
// GRACEFUL SHUTDOWN
// ========================================

async function shutdown() {
  console.log('\nShutting down Trackfolio backend...')

  server.close(async () => {
    await prisma.$disconnect()
    console.log('Database connection closed.')
    process.exit(0)
  })
}

process.on('SIGINT', shutdown)
process.on('SIGTERM', shutdown)