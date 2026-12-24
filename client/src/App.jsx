import { useEffect, useState } from 'react'
import './App.css'

const SERVER = (import.meta.env.VITE_API_URL || 'https://careeros-backend-shantipriya.onrender.com').replace(/\/$/, '')
const API = `${SERVER}/api`

const careerMotivationQuotes = [
  'Every application is a step towards the right opportunity.',
  'Small progress today creates stronger possibilities tomorrow.',
  'Build your skills, trust your preparation, and keep moving forward.',
  'Your next opportunity starts with the effort you make today.',
  'Consistency turns career goals into real progress.',
  'Prepare with purpose. Apply with confidence.',
  'Every interview is a chance to learn and move closer.',
  'Keep learning. Your future is taking shape.',
  'Progress is built one thoughtful step at a time.',
  'Show up, keep improving, and let the results follow.',
  'A stronger career is built one step at a time.',
  'Make today count for the opportunities you want tomorrow.',
  'Your goals deserve your patience, effort, and attention.',
  'One thoughtful application can open a new door.',
  'Skills grow with practice. Confidence grows with action.',
  'Keep your focus on progress, not perfection.',
  'Every skill you build expands your possibilities.',
  'You are closer than you think. Keep taking the next step.',
  'Turn preparation into confidence and confidence into action.',
  'Your career is a journey. Make each step count.',
  'Be curious, stay consistent, and keep creating opportunities.',
  'The effort you invest today becomes the strength you use tomorrow.'
]

const pages = [
  'Dashboard',
  'My Applications',
  'Interviews',
  'Calendar',
  'My Resumes',
  'Analytics',
  'Settings'
]

const pageIcons = {
  Dashboard: '⌂',
  'My Applications': '▤',
  Interviews: '◷',
  Calendar: '▦',
  'My Resumes': '▧',
  Analytics: '⌁',
  Settings: '⚙'
}

const emptyApplication = {
  company: '', role: '', type: '', status: 'Applied', date: '', notes: ''
}

const emptyInterview = {
  applicationId: '', round: 'Technical', date: '', time: '',
  type: 'Online', status: 'Scheduled', meetingLink: '', notes: ''
}

const emptyReminder = {
  title: '', category: 'Application Deadline', date: '',
  time: '', applicationId: '', notes: ''
}

const emptyResume = {
  title: '', version: '', targetRole: '', notes: '', file: null
}

function localDate(date = new Date()) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

async function apiRequest(endpoint, options = {}) {
  const token = localStorage.getItem('careeros_token')
  const headers = { ...(options.headers || {}) }

  if (token) headers.Authorization = `Bearer ${token}`

  const response = await fetch(`${API}${endpoint}`, {
    ...options,
    headers
  })

  const result = await response.json().catch(() => ({}))

  if (response.status === 401 && !endpoint.startsWith('/auth/')) {
    localStorage.removeItem('careeros_token')
    localStorage.removeItem('careeros_user')
    window.location.reload()
    throw new Error('Your session has expired. Please log in again.')
  }

  if (!response.ok) {
  const error = new Error(result.message || 'Request failed.')
  error.status = response.status
  error.requiresVerification = result.requiresVerification || false
  error.email = result.email || ''
  throw error
}

  return result
}

function StatCard({ title, value, description }) {
  const numericValue = typeof value === 'number' ? value : null
  const [displayValue, setDisplayValue] = useState(
    numericValue === null ? value : 0
  )

  useEffect(() => {
    if (numericValue === null) {
      setDisplayValue(value)
      return
    }

    const reduceMotion = Boolean(
      window.matchMedia && window.matchMedia(
        '(prefers-reduced-motion: reduce)'
      ).matches
    )

    if (reduceMotion) {
      setDisplayValue(numericValue)
      return
    }

    let frameId
    const duration = 850
    const startTime = performance.now()

    function animate(now) {
      const progress = Math.min((now - startTime) / duration, 1)
      const easedProgress = 1 - Math.pow(1 - progress, 3)
      setDisplayValue(Math.round(numericValue * easedProgress))

      if (progress < 1) {
        frameId = requestAnimationFrame(animate)
      }
    }

    frameId = requestAnimationFrame(animate)
    return () => cancelAnimationFrame(frameId)
  }, [numericValue, value])

  return (
    <div className="stat-card">
      <h3>{title}</h3>
      <p className="stat-card-value" aria-live="off">{displayValue}</p>
      {description && <small>{description}</small>}
    </div>
  )
}

function App() {
  const [activePage, setActivePage] = useState('Dashboard')
  const [motivationQuote, setMotivationQuote] = useState(careerMotivationQuotes[0])

  useEffect(() => {
    if (activePage !== 'Dashboard') return

    const previousQuote = localStorage.getItem('careeros_last_motivation_quote')
    const availableQuotes = careerMotivationQuotes.filter(
      quote => quote !== previousQuote
    )
    const nextQuote = availableQuotes[
      Math.floor(Math.random() * availableQuotes.length)
    ] || careerMotivationQuotes[0]

    setMotivationQuote(nextQuote)
    localStorage.setItem('careeros_last_motivation_quote', nextQuote)
  }, [activePage])

  const [token, setToken] = useState(
    () => localStorage.getItem('careeros_token') || ''
  )

  const [currentUser, setCurrentUser] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('careeros_user') || 'null')
    } catch {
      return null
    }
  })

  const [authMode, setAuthMode] = useState('login')
  const [authData, setAuthData] = useState({
    name: '', email: '', password: ''
  })
  const [authLoading, setAuthLoading] = useState(false)
  const [authError, setAuthError] = useState('')
  const [authMessage, setAuthMessage] = useState('')
// Email verification and password recovery
const [authStage, setAuthStage] = useState('login')
const [verificationOTP, setVerificationOTP] = useState('')
const [recoveryOTP, setRecoveryOTP] = useState('')
const [recoveryPassword, setRecoveryPassword] = useState('')
const [recoveryEmail, setRecoveryEmail] = useState('')

  // Backend data
  const [applications, setApplications] = useState([])
  const [interviews, setInterviews] = useState([])
  const [reminders, setReminders] = useState([])
  const [resumes, setResumes] = useState([])

  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  // Application state
  const [showApplicationForm, setShowApplicationForm] = useState(false)
  const [editingApplicationId, setEditingApplicationId] = useState(null)
  const [applicationData, setApplicationData] = useState(emptyApplication)
  const [applicationSearch, setApplicationSearch] = useState('')
  const [applicationFilter, setApplicationFilter] = useState('All')

  // Interview state
  const [showInterviewForm, setShowInterviewForm] = useState(false)
  const [editingInterviewId, setEditingInterviewId] = useState(null)
  const [interviewData, setInterviewData] = useState(emptyInterview)
  const [interviewSearch, setInterviewSearch] = useState('')
  const [interviewFilter, setInterviewFilter] = useState('All')

  // Calendar and reminder state
  const [showReminderForm, setShowReminderForm] = useState(false)
  const [editingReminderId, setEditingReminderId] = useState(null)
  const [reminderData, setReminderData] = useState(emptyReminder)
  const [calendarDate, setCalendarDate] = useState(new Date())
  const [selectedCalendarDate, setSelectedCalendarDate] = useState(localDate())
  const [reminderFilter, setReminderFilter] = useState('All')

  // Resume state
  const [showResumeForm, setShowResumeForm] = useState(false)
  const [editingResumeId, setEditingResumeId] = useState(null)
  const [resumeData, setResumeData] = useState(emptyResume)

  // Settings state
  const [profileData, setProfileData] = useState({
    name: currentUser?.name || '',
    email: currentUser?.email || ''
  })
  const [profileLoading, setProfileLoading] = useState(false)
  const [profileSaving, setProfileSaving] = useState(false)
  const [passwordData, setPasswordData] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: ''
  })
  const [passwordSaving, setPasswordSaving] = useState(false)

  const [showDeleteModal, setShowDeleteModal] = useState(false)
  const [deletePassword, setDeletePassword] = useState('')
  const [deleteLoading, setDeleteLoading] = useState(false)
  const [deleteError, setDeleteError] = useState('')
  const [settingsMessage, setSettingsMessage] = useState('')
  const [settingsError, setSettingsError] = useState('')
  const [settingsTheme, setSettingsTheme] = useState(
    () => localStorage.getItem('careeros_theme') || 'light'
  )
  useEffect(() => {
  document.body.dataset.theme = settingsTheme
}, [settingsTheme])
  const [emailNotifications, setEmailNotifications] = useState(
    () => localStorage.getItem('careeros_notifications') !== 'false'
  )
  const today = localDate()

  // Load backend data
  async function loadData() {
    setLoading(true)
    setError('')

    try {
      const result = await apiRequest('/data')
      setApplications(result.applications || [])
      setInterviews(result.interviews || [])
      setReminders(result.reminders || [])
      setResumes(result.resumes || [])
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (token) {
      loadData()
    } else {
      setApplications([])
      setInterviews([])
      setReminders([])
      setResumes([])
      setLoading(false)
    }
  }, [token])

  // Authentication
 
async function handleAuthSubmit(event) {
  event.preventDefault()
  setAuthError('')
  setAuthMessage('')
  setAuthLoading(true)

  try {
    const endpoint = authMode === 'login'
      ? '/auth/login'
      : '/auth/register'

    const payload = authMode === 'login'
      ? { email: authData.email, password: authData.password }
      : authData

    const result = await apiRequest(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    })

    if (result.token) {
      localStorage.setItem('careeros_token', result.token)

      if (result.user) {
        localStorage.setItem(
          'careeros_user',
          JSON.stringify(result.user)
        )
        setCurrentUser(result.user)
      }

      setToken(result.token)
      setAuthData({ name: '', email: '', password: '' })
      setAuthStage('login')
    } else if (authMode === 'register' && result.requiresVerification) {
      setRecoveryEmail(result.email || authData.email)
      setVerificationOTP('')
      setAuthStage('verify')
      setAuthMessage(result.message)
      setAuthData({ name: '', email: '', password: '' })
    } else {
      throw new Error('Unexpected authentication response.')
    }
  }catch (err) {
  if (err.requiresVerification) {
    setRecoveryEmail(err.email || authData.email)
    setVerificationOTP('')
    setAuthStage('verify')
    setAuthMessage('Please verify your email to continue.')
    setAuthError('')
  } else {
    setAuthError(err.message || 'Authentication failed.')
  }
} finally {
    setAuthLoading(false)
  }
}


  // Verify email OTP
  async function handleVerifyEmail(event) {
    event.preventDefault()
    setAuthError('')
    setAuthMessage('')
    setAuthLoading(true)

    try {
      const result = await apiRequest('/auth/verify-email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: recoveryEmail,
          otp: verificationOTP
        })
      })

      setAuthStage('login')
      setAuthMode('login')
      setVerificationOTP('')
      setAuthMessage(result.message)
    } catch (err) {
      setAuthError(err.message || 'Email verification failed.')
    } finally {
      setAuthLoading(false)
    }
  }

  // Resend verification OTP
  async function handleResendVerification() {
    setAuthError('')
    setAuthMessage('')
    setAuthLoading(true)

    try {
      const result = await apiRequest('/auth/resend-verification', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: recoveryEmail })
      })

      setAuthMessage(result.message)
    } catch (err) {
      setAuthError(err.message || 'Unable to resend OTP.')
    } finally {
      setAuthLoading(false)
    }
  }

  // Request password reset OTP
  async function handleForgotPassword(event) {
    event.preventDefault()
    setAuthError('')
    setAuthMessage('')
    setAuthLoading(true)

    try {
      const result = await apiRequest('/auth/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: recoveryEmail })
      })

      setAuthStage('reset')
      setRecoveryOTP('')
      setRecoveryPassword('')
      setAuthMessage(result.message)
    } catch (err) {
      setAuthError(err.message || 'Unable to process password recovery.')
    } finally {
      setAuthLoading(false)
    }
  }

  // Reset password using OTP
  async function handleResetPassword(event) {
    event.preventDefault()
    setAuthError('')
    setAuthMessage('')
    setAuthLoading(true)

    try {
      const result = await apiRequest('/auth/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: recoveryEmail,
          otp: recoveryOTP,
          newPassword: recoveryPassword
        })
      })

      setAuthStage('login')
      setAuthMode('login')
      setRecoveryOTP('')
      setRecoveryPassword('')
      setAuthMessage(result.message)
    } catch (err) {
      setAuthError(err.message || 'Password reset failed.')
    } finally {
      setAuthLoading(false)
    }
  }


  // Load account profile when Settings is opened
  useEffect(() => {
    if (activePage !== 'Settings' || !token) return

    async function loadProfile() {
      setProfileLoading(true)
      setSettingsError('')
      setSettingsMessage('')

      try {
        const result = await apiRequest('/settings/profile')

        setProfileData({
          name: result.name || '',
          email: result.email || ''
        })

        setCurrentUser({
          id: result.id,
          name: result.name,
          email: result.email
        })

        localStorage.setItem('careeros_user', JSON.stringify({
          id: result.id,
          name: result.name,
          email: result.email
        }))
      } catch (err) {
        setSettingsError(err.message)
      } finally {
        setProfileLoading(false)
      }
    }

    loadProfile()
  }, [activePage, token])

  async function handleProfileSave(event) {
    event.preventDefault()
    setSettingsError('')
    setSettingsMessage('')
    setProfileSaving(true)

    try {
      const result = await apiRequest('/settings/profile', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(profileData)
      })

      setProfileData({
        name: result.user.name,
        email: result.user.email
      })

      setCurrentUser(result.user)
      localStorage.setItem('careeros_user', JSON.stringify(result.user))

      setSettingsMessage(result.message)
    } catch (err) {
      setSettingsError(err.message)
    } finally {
      setProfileSaving(false)
    }
  }

  async function handlePasswordChange(event) {
    event.preventDefault()
    setSettingsError('')
    setSettingsMessage('')

    if (passwordData.newPassword !== passwordData.confirmPassword) {
      setSettingsError('New password and confirmation do not match.')
      return
    }

    if (passwordData.newPassword.length < 8) {
      setSettingsError('New password must contain at least 8 characters.')
      return
    }

    setPasswordSaving(true)

    try {
      const result = await apiRequest('/settings/password', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          currentPassword: passwordData.currentPassword,
          newPassword: passwordData.newPassword
        })
      })

      setPasswordData({
        currentPassword: '',
        newPassword: '',
        confirmPassword: ''
      })

      setSettingsMessage(result.message)
    } catch (err) {
      setSettingsError(err.message)
    } finally {
      setPasswordSaving(false)
    }
  }

  function handleThemeChange(value) {
    setSettingsTheme(value)
    localStorage.setItem('careeros_theme', value)
    document.body.dataset.theme = value
  }

  function handleNotificationChange(value) {
    setEmailNotifications(value)
    localStorage.setItem('careeros_notifications', String(value))
  }
  async function handleDeleteAccount(event) {
    event.preventDefault()
    setDeleteError('')

    if (!deletePassword) {
      setDeleteError('Please enter your current password.')
      return
    }

    setDeleteLoading(true)

    try {
      await apiRequest('/settings/delete-account', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ currentPassword: deletePassword })
      })

      localStorage.removeItem('careeros_token')
      localStorage.removeItem('careeros_user')

      setToken('')
      setCurrentUser(null)
      setActivePage('Dashboard')
      setApplications([])
      setInterviews([])
      setReminders([])
      setResumes([])
      setDeletePassword('')
      setShowDeleteModal(false)
      setAuthMode('login')
      setAuthStage('login')
      setAuthError('')
      setAuthMessage('Your account has been permanently deleted.')
    } catch (err) {
      setDeleteError(err.message || 'Unable to delete your account.')
    } finally {
      setDeleteLoading(false)
    }
  }

  function handleLogout() {
    localStorage.removeItem('careeros_token')
    localStorage.removeItem('careeros_user')
    setToken('')
    setCurrentUser(null)
    setActivePage('Dashboard')
    setError('')
    setAuthError('')
    setAuthMessage('')
  }

  function showError(err) {
    setError(err.message || 'Something went wrong.')
  }

  // Application functions
  function handleApplicationChange(event) {
    const { name, value } = event.target
    setApplicationData(previous => ({ ...previous, [name]: value }))
  }

  async function handleApplicationSubmit(event) {
    event.preventDefault()

    try {
      const editing = editingApplicationId !== null

      await apiRequest(
        editing
          ? `/applications/${editingApplicationId}`
          : '/applications',
        {
          method: editing ? 'PUT' : 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(applicationData)
        }
      )

      closeApplicationForm()
      await loadData()
    } catch (err) {
      showError(err)
    }
  }

  function handleAddApplication() {
    setApplicationData(emptyApplication)
    setEditingApplicationId(null)
    setShowApplicationForm(true)
  }

  function handleEditApplication(app) {
    setApplicationData({
      company: app.company,
      role: app.role,
      type: app.type,
      status: app.status,
      date: app.date,
      notes: app.notes || ''
    })
    setEditingApplicationId(app.id)
    setShowApplicationForm(true)
  }

  function closeApplicationForm() {
    setApplicationData(emptyApplication)
    setEditingApplicationId(null)
    setShowApplicationForm(false)
  }

  async function handleDeleteApplication(id) {
    if (!window.confirm('Delete this application?')) return

    try {
      await apiRequest(`/applications/${id}`, { method: 'DELETE' })
      await loadData()
    } catch (err) {
      showError(err)
    }
  }

  const filteredApplications = applications.filter(app => {
    const search = applicationSearch.toLowerCase()

    return (
      (app.company || '').toLowerCase().includes(search) ||
      (app.role || '').toLowerCase().includes(search)
    ) && (
      applicationFilter === 'All' || app.status === applicationFilter
    )
  })

  // Interview functions
  function handleInterviewChange(event) {
    const { name, value } = event.target
    setInterviewData(previous => ({ ...previous, [name]: value }))
  }

  async function handleInterviewSubmit(event) {
    event.preventDefault()

    const payload = {
      ...interviewData,
      applicationId: Number(interviewData.applicationId)
    }

    try {
      const editing = editingInterviewId !== null

      await apiRequest(
        editing
          ? `/interviews/${editingInterviewId}`
          : '/interviews',
        {
          method: editing ? 'PUT' : 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        }
      )

      closeInterviewForm()
      await loadData()
    } catch (err) {
      showError(err)
    }
  }

  function handleAddInterview() {
    setInterviewData(emptyInterview)
    setEditingInterviewId(null)
    setShowInterviewForm(true)
  }

  function handleEditInterview(item) {
    setInterviewData({
      applicationId: String(item.applicationId),
      round: item.round,
      date: item.date,
      time: item.time,
      type: item.type,
      status: item.status,
      meetingLink: item.meetingLink || '',
      notes: item.notes || ''
    })
    setEditingInterviewId(item.id)
    setShowInterviewForm(true)
  }

  function closeInterviewForm() {
    setInterviewData(emptyInterview)
    setEditingInterviewId(null)
    setShowInterviewForm(false)
  }

  async function handleDeleteInterview(id) {
    if (!window.confirm('Delete this interview?')) return

    try {
      await apiRequest(`/interviews/${id}`, { method: 'DELETE' })
      await loadData()
    } catch (err) {
      showError(err)
    }
  }

  const filteredInterviews = interviews.filter(item => {
    const search = interviewSearch.toLowerCase()

    return (
      (item.company || '').toLowerCase().includes(search) ||
      (item.role || '').toLowerCase().includes(search)
    ) && (
      interviewFilter === 'All' || item.status === interviewFilter
    )
  })

  // Reminder functions
  function handleReminderChange(event) {
    const { name, value } = event.target
    setReminderData(previous => ({ ...previous, [name]: value }))
  }

  async function handleReminderSubmit(event) {
    event.preventDefault()

    const payload = {
      ...reminderData,
      applicationId: reminderData.applicationId
        ? Number(reminderData.applicationId)
        : ''
    }

    try {
      const editing = editingReminderId !== null

      await apiRequest(
        editing
          ? `/reminders/${editingReminderId}`
          : '/reminders',
        {
          method: editing ? 'PUT' : 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        }
      )

      closeReminderForm()
      await loadData()
    } catch (err) {
      showError(err)
    }
  }

  function handleAddReminder(date = selectedCalendarDate) {
    setReminderData({ ...emptyReminder, date })
    setEditingReminderId(null)
    setShowReminderForm(true)
  }

  function handleEditReminder(item) {
    setReminderData({
      title: item.title,
      category: item.category,
      date: item.date,
      time: item.time || '',
      applicationId: item.applicationId
        ? String(item.applicationId)
        : '',
      notes: item.notes || ''
    })
    setEditingReminderId(item.id)
    setShowReminderForm(true)
  }

  function closeReminderForm() {
    setReminderData(emptyReminder)
    setEditingReminderId(null)
    setShowReminderForm(false)
  }

  async function handleDeleteReminder(id) {
    if (!window.confirm('Delete this reminder?')) return

    try {
      await apiRequest(`/reminders/${id}`, { method: 'DELETE' })
      await loadData()
    } catch (err) {
      showError(err)
    }
  }

  // Calendar functions
  function changeCalendarMonth(amount) {
    setCalendarDate(previous =>
      new Date(
        previous.getFullYear(),
        previous.getMonth() + amount,
        1
      )
    )
  }

  function goToToday() {
    const date = new Date()
    setCalendarDate(date)
    setSelectedCalendarDate(localDate(date))
  }

  const year = calendarDate.getFullYear()
  const month = calendarDate.getMonth()
  const firstDay = new Date(year, month, 1).getDay()
  const daysInMonth = new Date(year, month + 1, 0).getDate()

  const calendarCells = [
    ...Array(firstDay).fill(null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1)
  ]

  while (calendarCells.length % 7 !== 0) {
    calendarCells.push(null)
  }

  function getEventsForDate(date) {
    const dayInterviews = interviews.filter(
      item => item.date === date && item.status !== 'Cancelled'
    )
    const dayReminders = reminders.filter(item => item.date === date)

    return [
      ...dayInterviews.map(item => ({
        id: `interview-${item.id}`,
        title: `${item.company} - ${item.round}`,
        kind: 'Interview'
      })),
      ...dayReminders.map(item => ({
        id: `reminder-${item.id}`,
        title: item.title,
        kind: 'Reminder'
      }))
    ]
  }

  const selectedDateInterviews = interviews.filter(
    item => item.date === selectedCalendarDate
  )

  const selectedDateReminders = reminders.filter(
    item => item.date === selectedCalendarDate
  )

  const upcomingReminders = reminders
    .filter(item => item.date >= today)
    .filter(item =>
      reminderFilter === 'All' || item.category === reminderFilter
    )
    .sort((a, b) =>
      `${a.date}T${a.time || ''}`.localeCompare(
        `${b.date}T${b.time || ''}`
      )
    )

  const upcomingInterviews = interviews
    .filter(item => item.status === 'Scheduled' && item.date >= today)
    .sort((a, b) =>
      `${a.date}T${a.time || ''}`.localeCompare(
        `${b.date}T${b.time || ''}`
      )
    )

  const completedInterviews = interviews.filter(
    item => item.status === 'Completed'
  )

  const cancelledInterviews = interviews.filter(
    item => item.status === 'Cancelled'
  )

  // Resume functions
  function handleResumeChange(event) {
    const { name, value, files } = event.target

    setResumeData(previous => ({
      ...previous,
      [name]: name === 'file' ? files[0] : value
    }))
  }

  async function handleResumeSubmit(event) {
    event.preventDefault()

    try {
      if (editingResumeId !== null) {
        await apiRequest(`/resumes/${editingResumeId}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            title: resumeData.title,
            version: resumeData.version,
            targetRole: resumeData.targetRole,
            notes: resumeData.notes
          })
        })
      } else {
        if (!resumeData.file) {
          throw new Error('Please select a resume file.')
        }

        const formData = new FormData()
        formData.append('title', resumeData.title)
        formData.append('version', resumeData.version)
        formData.append('targetRole', resumeData.targetRole)
        formData.append('notes', resumeData.notes)
        formData.append('resume', resumeData.file)

        await apiRequest('/resumes', {
          method: 'POST',
          body: formData
        })
      }

      closeResumeForm()
      await loadData()
    } catch (err) {
      showError(err)
    }
  }

  function handleAddResume() {
    setResumeData(emptyResume)
    setEditingResumeId(null)
    setShowResumeForm(true)
  }

  function handleEditResume(item) {
    setResumeData({
      title: item.title,
      version: item.version,
      targetRole: item.targetRole,
      notes: item.notes || '',
      file: null
    })
    setEditingResumeId(item.id)
    setShowResumeForm(true)
  }

  function closeResumeForm() {
    setResumeData(emptyResume)
    setEditingResumeId(null)
    setShowResumeForm(false)
  }

  async function handleDeleteResume(id) {
    if (!window.confirm('Delete this resume and its uploaded file?')) return

    try {
      await apiRequest(`/resumes/${id}`, { method: 'DELETE' })
      await loadData()
    } catch (err) {
      showError(err)
    }
  }

  async function handleDownloadResume(item) {
    try {
      const response = await fetch(`${SERVER}${item.fileUrl}`, {
        headers: {
          Authorization: `Bearer ${
            localStorage.getItem('careeros_token') || ''
          }`
        }
      })

      if (response.status === 401) {
        localStorage.removeItem('careeros_token')
        localStorage.removeItem('careeros_user')
        window.location.reload()
        return
      }

      if (!response.ok) {
        const result = await response.json().catch(() => ({}))
        throw new Error(result.message || 'Could not download this resume.')
      }

      const fileBlob = await response.blob()
      const fileUrl = URL.createObjectURL(fileBlob)
      const link = document.createElement('a')
      link.href = fileUrl
      link.download = item.originalName || 'resume'
      document.body.appendChild(link)
      link.click()
      link.remove()
      URL.revokeObjectURL(fileUrl)
    } catch (err) {
      showError(err)
    }
  }

  // Dashboard statistics
  const interviewCount = applications.filter(
    app => app.status === 'Interview'
  ).length

  const offerCount = applications.filter(
    app => app.status === 'Offer'
  ).length

  const rejectedCount = applications.filter(
    app => app.status === 'Rejected'
  ).length

  const monthName = calendarDate.toLocaleString('en-US', {
    month: 'long'
  })

  // ANALYTICS CALCULATIONS
  const totalApplications = applications.length

  const statusCounts = {
    Applied: applications.filter(app => app.status === 'Applied').length,
    Interview: applications.filter(app => app.status === 'Interview').length,
    Offer: applications.filter(app => app.status === 'Offer').length,
    Rejected: applications.filter(app => app.status === 'Rejected').length
  }

  const applicationTypes = [...new Set(
    applications.map(app => app.type).filter(Boolean)
  )].map(type => ({
    name: type,
    count: applications.filter(app => app.type === type).length
  }))

  const interviewStatusCounts = {
    Scheduled: interviews.filter(item => item.status === 'Scheduled').length,
    Completed: interviews.filter(item => item.status === 'Completed').length,
    Cancelled: interviews.filter(item => item.status === 'Cancelled').length
  }

  const responseRate = totalApplications
    ? Math.round(
        ((statusCounts.Interview + statusCounts.Offer) /
          totalApplications) * 100
      )
    : 0

  const offerRate = totalApplications
    ? Math.round((statusCounts.Offer / totalApplications) * 100)
    : 0

  const rejectionRate = totalApplications
    ? Math.round((statusCounts.Rejected / totalApplications) * 100)
    : 0

  const monthlyApplications = Array.from({ length: 6 }, (_, index) => {
    const date = new Date()
    date.setDate(1)
    date.setMonth(date.getMonth() - (5 - index))

    const monthKey = `${date.getFullYear()}-${String(
      date.getMonth() + 1
    ).padStart(2, '0')}`

    return {
      label: date.toLocaleString('en-US', { month: 'short' }),
      count: applications.filter(app =>
        (app.date || '').startsWith(monthKey)
      ).length
    }
  })

  const maxMonthlyApplications = Math.max(
    1,
    ...monthlyApplications.map(item => item.count)
  )

  const recentApplications = [...applications]
    .sort((a, b) => (b.date || '').localeCompare(a.date || ''))
    .slice(0, 5)

  const resumeRoleCounts = [...new Set(
    resumes.map(item => item.targetRole).filter(Boolean)
  )].map(role => ({
    role,
    count: resumes.filter(item => item.targetRole === role).length
  }))

  // Authentication screen
  if (!token) {
    return (
      <div className="auth-screen">
        <div className="auth-layout">
          <section className="auth-visual" aria-label="Trackfolio introduction">
            <div className="auth-visual-glow auth-glow-one" />
            <div className="auth-visual-glow auth-glow-two" />
            <div className="auth-sun" />

            <svg
              className="auth-ocean-art"
              viewBox="0 0 1100 760"
              preserveAspectRatio="xMidYMax slice"
              aria-hidden="true"
              focusable="false"
            >
              <defs>
                <linearGradient id="auth-wave-back" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#66D5D7" stopOpacity=".48" />
                  <stop offset="100%" stopColor="#0B7895" stopOpacity=".9" />
                </linearGradient>
                <linearGradient id="auth-wave-mid" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor="#B2F0E9" stopOpacity=".66" />
                  <stop offset="48%" stopColor="#22AFC0" stopOpacity=".76" />
                  <stop offset="100%" stopColor="#08617F" stopOpacity=".94" />
                </linearGradient>
                <linearGradient id="auth-wave-front" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#167E9A" />
                  <stop offset="100%" stopColor="#04354F" />
                </linearGradient>
                <linearGradient id="auth-wave-highlight" x1="0" y1="0" x2="1" y2="0">
                  <stop offset="0%" stopColor="#D5FFF7" stopOpacity="0" />
                  <stop offset="48%" stopColor="#C8FFF4" stopOpacity=".72" />
                  <stop offset="100%" stopColor="#8BE8E8" stopOpacity="0" />
                </linearGradient>
              </defs>

              <path
                className="auth-wave auth-wave-back"
                fill="url(#auth-wave-back)"
                d="M0 300 C170 210 265 275 410 230 C555 185 630 255 770 205 C900 158 1010 190 1100 145 L1100 760 L0 760 Z"
              />
              <path
                className="auth-wave auth-wave-middle"
                fill="url(#auth-wave-mid)"
                d="M0 390 C145 335 240 370 350 325 C495 265 580 345 710 295 C865 235 970 285 1100 230 L1100 760 L0 760 Z"
              />
              <path
                className="auth-wave auth-wave-front"
                fill="url(#auth-wave-front)"
                d="M0 480 C150 425 260 470 390 425 C535 375 660 455 790 395 C925 335 1010 380 1100 350 L1100 760 L0 760 Z"
              />
              <path
                className="auth-wave-line"
                fill="none"
                stroke="url(#auth-wave-highlight)"
                strokeWidth="5"
                d="M-30 402 C145 338 240 382 360 330 C505 268 580 355 720 300 C860 245 980 295 1135 220"
              />
              <path
                className="auth-wave-line auth-wave-line-two"
                fill="none"
                stroke="#B8F5F0"
                strokeOpacity=".25"
                strokeWidth="2"
                d="M-30 515 C140 460 250 500 405 455 C555 410 665 490 815 430 C945 380 1030 415 1135 385"
              />
            </svg>

            <div className="auth-visual-content">
              <div className="auth-brand">
                <span className="auth-brand-mark">T</span>
                <span>Trackfolio</span>
              </div>

              <div className="auth-hero-copy">
                <span className="auth-eyebrow">YOUR NEXT CHAPTER STARTS HERE</span>
                <h1>
                  Plan Today for a
                  <span>Better Tomorrow.</span>
                </h1>
                <p>Your career journey, all in one place.</p>
                <div className="auth-hero-rule">
                  <span />
                  <span />
                  <span />
                </div>
              </div>

              <div className="auth-visual-footer">
                <span>CAREER GOALS</span>
                <i />
                <span>APPLICATIONS</span>
                <i />
                <span>OPPORTUNITIES</span>
              </div>
            </div>
          </section>

          <section className="auth-form-side" aria-label="Account access">
            <div className="auth-form-wrap">
              <div className="auth-mobile-brand">
                <span className="auth-brand-mark">T</span>
                <span>Trackfolio</span>
              </div>

              
<div className="auth-card">
  <div className="auth-card-topline">
    <span className="auth-card-kicker">
      {authStage === 'verify' ? 'EMAIL VERIFICATION'
        : authStage === 'forgot' || authStage === 'reset' ? 'ACCOUNT RECOVERY'
        : authMode === 'login' ? 'WELCOME BACK' : 'GET STARTED'}
    </span>
    <span className="auth-card-dot" />
  </div>

  <div className="auth-card-heading">
    <h2>
      {authStage === 'verify' ? 'Verify your email'
        : authStage === 'forgot' ? 'Forgot password?'
        : authStage === 'reset' ? 'Reset your password'
        : authMode === 'login' ? 'Sign in' : 'Create your account'}
    </h2>
    <p>
      {authStage === 'verify' ? `Enter the 6-digit code sent to ${recoveryEmail}.`
        : authStage === 'forgot' ? 'Enter your registered email to receive a reset code.'
        : authStage === 'reset' ? 'Enter your OTP and choose a new password.'
        : authMode === 'login' ? 'Pick up where your career journey left off.'
        : 'Start organizing your next career move.'}
    </p>
  </div>

  {authError && (
    <p className="auth-feedback auth-feedback-error" role="alert">
      <span className="auth-feedback-icon">!</span>
      {authError}
    </p>
  )}

  {authMessage && (
    <p className="auth-feedback auth-feedback-success" role="status">
      <span className="auth-feedback-icon">✓</span>
      {authMessage}
    </p>
  )}

  {authStage === 'login' && (
    <>
      <div className="auth-tabs" role="tablist" aria-label="Authentication options">
        <button
          type="button"
          role="tab"
          aria-selected={authMode === 'login'}
          className={`auth-tab ${authMode === 'login' ? 'active' : ''}`}
          onClick={() => {
            setAuthMode('login')
            setAuthError('')
            setAuthMessage('')
          }}
        >
          Login
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={authMode === 'register'}
          className={`auth-tab ${authMode === 'register' ? 'active' : ''}`}
          onClick={() => {
            setAuthMode('register')
            setAuthError('')
            setAuthMessage('')
          }}
        >
          Create account
        </button>
      </div>

      <form className="auth-form" onSubmit={handleAuthSubmit}>
        {authMode === 'register' && (
          <div className="auth-field">
            <label htmlFor="auth-name">Full name</label>
            <input
              id="auth-name"
              type="text"
              value={authData.name}
              onChange={event => setAuthData(previous => ({
                ...previous, name: event.target.value
              }))}
              required
              placeholder="Enter your name"
              autoComplete="name"
            />
          </div>
        )}

        <div className="auth-field">
          <label htmlFor="auth-email">Email address</label>
          <input
            id="auth-email"
            type="email"
            value={authData.email}
            onChange={event => setAuthData(previous => ({
              ...previous, email: event.target.value
            }))}
            required
            placeholder="you@example.com"
            autoComplete="email"
          />
        </div>

        <div className="auth-field">
          <label htmlFor="auth-password">Password</label>
          <input
            id="auth-password"
            type="password"
            value={authData.password}
            onChange={event => setAuthData(previous => ({
              ...previous, password: event.target.value
            }))}
            required
            minLength={8}
            placeholder="Enter your password"
            autoComplete={authMode === 'login' ? 'current-password' : 'new-password'}
          />
        </div>

        {authMode === 'login' && (
          <button
            type="button"
            className="auth-text-button"
            onClick={() => {
              setRecoveryEmail(authData.email)
              setAuthStage('forgot')
              setAuthError('')
              setAuthMessage('')
            }}
          >
            Forgot password?
          </button>
        )}

        <button className="auth-submit" type="submit" disabled={authLoading}>
          <span>
            {authLoading ? 'Please wait...'
              : authMode === 'login' ? 'Login to Trackfolio' : 'Create account'}
          </span>
          <span className="auth-submit-arrow" aria-hidden="true">→</span>
        </button>
      </form>
    </>
  )}

  {authStage === 'verify' && (
    <form className="auth-form" onSubmit={handleVerifyEmail}>
      <div className="auth-field">
        <label htmlFor="verification-otp">6-digit verification code</label>
        <input
          id="verification-otp"
          type="text"
          inputMode="numeric"
          pattern="[0-9]{6}"
          maxLength={6}
          value={verificationOTP}
          onChange={event => setVerificationOTP(event.target.value.replace(/\D/g, ''))}
          required
          placeholder="Enter OTP"
          autoComplete="one-time-code"
        />
      </div>
      <button className="auth-submit" type="submit" disabled={authLoading}>
        <span>{authLoading ? 'Verifying...' : 'Verify email'}</span>
        <span className="auth-submit-arrow" aria-hidden="true">→</span>
      </button>
      <button type="button" className="auth-text-button" onClick={handleResendVerification} disabled={authLoading}>
        Resend verification code
      </button>
    </form>
  )}

  {authStage === 'forgot' && (
    <form className="auth-form" onSubmit={handleForgotPassword}>
      <div className="auth-field">
        <label htmlFor="recovery-email">Email address</label>
        <input
          id="recovery-email"
          type="email"
          value={recoveryEmail}
          onChange={event => setRecoveryEmail(event.target.value)}
          required
          placeholder="you@example.com"
          autoComplete="email"
        />
      </div>
      <button className="auth-submit" type="submit" disabled={authLoading}>
        <span>{authLoading ? 'Sending...' : 'Send reset code'}</span>
        <span className="auth-submit-arrow" aria-hidden="true">→</span>
      </button>
    </form>
  )}

  {authStage === 'reset' && (
    <form className="auth-form" onSubmit={handleResetPassword}>
      <div className="auth-field">
        <label htmlFor="recovery-otp">6-digit reset code</label>
        <input
          id="recovery-otp"
          type="text"
          inputMode="numeric"
          pattern="[0-9]{6}"
          maxLength={6}
          value={recoveryOTP}
          onChange={event => setRecoveryOTP(event.target.value.replace(/\D/g, ''))}
          required
          placeholder="Enter OTP"
          autoComplete="one-time-code"
        />
      </div>
      <div className="auth-field">
        <label htmlFor="recovery-password">New password</label>
        <input
          id="recovery-password"
          type="password"
          minLength={8}
          value={recoveryPassword}
          onChange={event => setRecoveryPassword(event.target.value)}
          required
          placeholder="At least 8 characters"
          autoComplete="new-password"
        />
      </div>
      <button className="auth-submit" type="submit" disabled={authLoading}>
        <span>{authLoading ? 'Resetting...' : 'Reset password'}</span>
        <span className="auth-submit-arrow" aria-hidden="true">→</span>
      </button>
    </form>
  )}

  {authStage !== 'login' && (
    <button
      type="button"
      className="auth-text-button"
      onClick={() => {
        setAuthStage('login')
        setAuthMode('login')
        setAuthError('')
        setAuthMessage('')
      }}
    >
      ← Back to login
    </button>
  )}

  <div className="auth-card-footer">
    <span className="auth-lock-icon" aria-hidden="true">⌑</span>
    <span>Secure sign-in powered by JWT authentication</span>
  </div>
</div>
              <p className="auth-side-note">
                A clearer path to your next opportunity.
              </p>
            </div>
          </section>
        </div>
      </div>
    )
  }

  // Main application
  return (
    <div className="dashboard">
      <aside className="sidebar">
        <div className="sidebar-brand">
          <span className="sidebar-brand-mark" aria-hidden="true">T</span>
          <div className="sidebar-brand-copy">
            <h2>Trackfolio</h2>
            <span>Your career journey, all in one place.</span>
          </div>
        </div>

        <div className="sidebar-nav-label">WORKSPACE</div>
        <nav aria-label="Main navigation">
          {pages.map(page => (
            <button
              key={page}
              type="button"
              className={activePage === page ? 'active' : ''}
              onClick={() => setActivePage(page)}
              aria-current={activePage === page ? 'page' : undefined}
            >
              <span className="nav-icon" aria-hidden="true">{pageIcons[page]}</span>
              <span className="nav-label">{page}</span>
              {activePage === page && <span className="nav-active-indicator" aria-hidden="true" />}
            </button>
          ))}
        </nav>

        <div className="sidebar-bottom">
          <div className="sidebar-bottom-caption">YOUR SPACE</div>
          <div className="sidebar-user-card">
            <span className="sidebar-user-avatar">
              {(currentUser?.name || 'T').trim().charAt(0).toUpperCase()}
            </span>
            <span className="sidebar-user-copy">
              <strong>{currentUser?.name || 'Trackfolio user'}</strong>
              <small>Personal workspace</small>
            </span>
            <span className="sidebar-user-status" title="Signed in" />
          </div>
        </div>
      </aside>

      <div className="main-content">
        <header className="app-topbar">
          <div className="topbar-copy">
            <div className="topbar-eyebrow">TRACKFOLIO <span>/</span> WORKSPACE</div>
            <h1>
              {activePage === 'Dashboard'
                ? 'Welcome to Trackfolio'
                : activePage}
            </h1>
            <p>Your career journey, all in one place.</p>
          </div>

          <div className="topbar-actions">
            <button
              type="button"
              className="theme-switch-button"
              onClick={() => handleThemeChange(settingsTheme === 'dark' ? 'light' : 'dark')}
              aria-label={`Switch to ${settingsTheme === 'dark' ? 'light' : 'dark'} mode`}
              aria-pressed={settingsTheme === 'dark'}
              title={`Switch to ${settingsTheme === 'dark' ? 'light' : 'dark'} mode`}
            >
              <span aria-hidden="true">{settingsTheme === 'dark' ? '☀' : '☾'}</span>
              {settingsTheme === 'dark' ? 'Light mode' : 'Dark mode'}
            </button>
            {currentUser?.name && (
              <span className="topbar-user">
                <span className="topbar-user-avatar">{currentUser.name.trim().charAt(0).toUpperCase()}</span>
                <span><small>Signed in as</small><strong>{currentUser.name}</strong></span>
              </span>
            )}
            <button
              type="button"
              className="topbar-logout"
              onClick={handleLogout}
            >
              Log out
            </button>
          </div>
        </header>

        {error && (
          <div className="notice-message error-message">
            {error}
            <button onClick={() => setError('')}>Dismiss</button>
          </div>
        )}

        {loading ? (
          <p className="loading-message">Loading your Trackfolio data...</p>
        ) : (
          <main key={activePage} className="dashboard-page-transition page-content">

            {/* DASHBOARD */}
            {activePage === 'Dashboard' && (
              <>
                <div className="section-heading dashboard-welcome">
                  <h2>Dashboard</h2>
                  <p>Welcome back! Let's manage your career journey.</p>
                  <div className={`dashboard-quote dashboard-quote-${settingsTheme}`} aria-live="polite">
                    <span className="dashboard-quote-symbol" aria-hidden="true">✦</span>
                    <p key={motivationQuote}>{motivationQuote}</p>
                  </div>
                </div>

                <div className="dashboard-overview">
                  <section className="stats-container">
                    <StatCard title="Total Applications" value={applications.length} />
                    <StatCard title="Interviews" value={interviewCount} />
                    <StatCard title="Offers" value={offerCount} />
                    <StatCard title="Rejected" value={rejectedCount} />
                  </section>

                  <div className="dashboard-content-grid">
                    <div className="dashboard-primary-column">
                      <section className="applications-section dashboard-panel dashboard-applications-panel">
                        <div className="panel-heading-row">
                          <div><span className="panel-eyebrow">YOUR PIPELINE</span><h2>Recent Applications</h2></div>
                          <span className="panel-count">{applications.length} total</span>
                        </div>
                  <div className="table-wrapper">
                    <table>
                      <thead>
                        <tr>
                          <th>Company</th>
                          <th>Role</th>
                          <th>Status</th>
                          <th>Date Applied</th>
                        </tr>
                      </thead>
                      <tbody>
                        {applications.length === 0 ? (
                          <tr>
                            <td colSpan="4" className="empty-message">
                              No applications added yet.
                            </td>
                          </tr>
                        ) : (
                          [...applications].reverse().slice(0, 5).map(app => (
                            <tr key={app.id}>
                              <td>{app.company}</td>
                              <td>{app.role}</td>
                              <td>
                                <span className={`status-badge ${app.status.toLowerCase()}`}>
                                  {app.status}
                                </span>
                              </td>
                              <td>{app.date}</td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </section>

                    </div>

                    <aside className="dashboard-side-column">
                      <section className="applications-section dashboard-panel dashboard-upcoming-panel">
                        <div className="panel-heading-row">
                          <div><span className="panel-eyebrow">NEXT ON YOUR CALENDAR</span><h2>Upcoming Interviews</h2></div>
                        </div>
                  {upcomingInterviews.length === 0 ? (
                    <p className="empty-message">No upcoming interviews.</p>
                  ) : (
                    <div className="upcoming-list">
                      {upcomingInterviews.slice(0, 5).map(item => (
                        <div className="upcoming-item" key={item.id}>
                          <div>
                            <h3>{item.company}</h3>
                            <p>{item.role} — {item.round}</p>
                          </div>
                          <div className="upcoming-date">
                            <strong>{item.date}</strong>
                            <span>{item.time}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </section>

                      <section className="applications-section dashboard-panel dashboard-reminders-panel">
                        <div className="panel-heading-row">
                          <div><span className="panel-eyebrow">DON’T MISS A STEP</span><h2>Upcoming Reminders</h2></div>
                        </div>
                  {upcomingReminders.length === 0 ? (
                    <p className="empty-message">No upcoming reminders.</p>
                  ) : (
                    <div className="upcoming-list">
                      {upcomingReminders.slice(0, 5).map(item => (
                        <div className="upcoming-item" key={item.id}>
                          <div>
                            <h3>{item.title}</h3>
                            <p>{item.category}</p>
                          </div>
                          <div className="upcoming-date">
                            <strong>{item.date}</strong>
                            <span>{item.time || 'Time not set'}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                      </section>
                    </aside>
                  </div>
                </div>
              </>
            )}

            {/* APPLICATIONS */}
            {activePage === 'My Applications' && (
              <section className="applications-page">
                <div className="applications-header">
                  <div>
                    <h2>My Job Applications</h2>
                    <p>Track and manage all your job applications.</p>
                  </div>
                  <button className="add-button" onClick={handleAddApplication}>
                    + Add Application
                  </button>
                </div>

                {showApplicationForm && (
                  <div className="form-card">
                    <h2>
                      {editingApplicationId !== null
                        ? 'Edit Application'
                        : 'Add New Application'}
                    </h2>

                    <form onSubmit={handleApplicationSubmit}>
                      <label>Company Name</label>
                      <input name="company" value={applicationData.company} onChange={handleApplicationChange} required placeholder="e.g. Google" />

                      <label>Job Role</label>
                      <input name="role" value={applicationData.role} onChange={handleApplicationChange} required placeholder="e.g. Software Engineer Intern" />

                      <label>Job Type</label>
                      <select name="type" value={applicationData.type} onChange={handleApplicationChange} required>
                        <option value="">Select job type</option>
                        <option>Internship</option>
                        <option>Full-time</option>
                        <option>Part-time</option>
                      </select>

                      <label>Status</label>
                      <select name="status" value={applicationData.status} onChange={handleApplicationChange}>
                        <option>Applied</option>
                        <option>Interview</option>
                        <option>Offer</option>
                        <option>Rejected</option>
                      </select>

                      <label>Date Applied</label>
                      <input type="date" name="date" value={applicationData.date} onChange={handleApplicationChange} required />

                      <label>Notes</label>
                      <textarea name="notes" value={applicationData.notes} onChange={handleApplicationChange} />

                      <div className="form-buttons">
                        <button type="button" className="cancel-button" onClick={closeApplicationForm}>Cancel</button>
                        <button className="add-button" type="submit">
                          {editingApplicationId !== null ? 'Update Application' : 'Save Application'}
                        </button>
                      </div>
                    </form>
                  </div>
                )}

                <div className="applications-toolbar">
                  <div className="list-view-heading">
                    <span className="panel-eyebrow">APPLICATION PIPELINE</span>
                    <strong>Manage your opportunities</strong>
                  </div>
                  <div className="filter-container">
                    <input
                    placeholder="Search company or job role..."
                    value={applicationSearch}
                    onChange={event => setApplicationSearch(event.target.value)}
                  />
                  <select value={applicationFilter} onChange={event => setApplicationFilter(event.target.value)}>
                    <option>All</option>
                    <option>Applied</option>
                    <option>Interview</option>
                    <option>Offer</option>
                    <option>Rejected</option>
                  </select>
                  </div>
                </div>

                <section className="applications-section applications-table-panel">
                  <div className="panel-heading-row">
                    <div><span className="panel-eyebrow">RECORDS</span><h2>All Applications</h2></div>
                    <span className="panel-count">{filteredApplications.length} results</span>
                  </div>
                  <div className="table-wrapper">
                    <table>
                      <thead>
                        <tr>
                          <th>Company</th>
                          <th>Role</th>
                          <th>Type</th>
                          <th>Status</th>
                          <th>Date</th>
                          <th>Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredApplications.length === 0 ? (
                          <tr><td colSpan="6" className="empty-message">No applications found.</td></tr>
                        ) : filteredApplications.map(app => (
                          <tr key={app.id}>
                            <td>{app.company}</td>
                            <td>{app.role}</td>
                            <td>{app.type}</td>
                            <td><span className={`status-badge ${app.status.toLowerCase()}`}>{app.status}</span></td>
                            <td>{app.date}</td>
                            <td className="action-buttons">
                              <button className="edit-button" onClick={() => handleEditApplication(app)}>Edit</button>
                              <button className="delete-button" onClick={() => handleDeleteApplication(app.id)}>Delete</button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </section>
              </section>
            )}

            {/* INTERVIEWS */}
            {activePage === 'Interviews' && (
              <section className="interviews-page">
                <div className="applications-header">
                  <div>
                    <h2>Interview Management</h2>
                    <p>Organize and track your interview process.</p>
                  </div>
                  <button className="add-button" disabled={!applications.length} onClick={handleAddInterview}>
                    + Add Interview
                  </button>
                </div>

                {!applications.length && (
                  <p className="notice-message">Add an application before scheduling an interview.</p>
                )}

                <section className="stats-container interview-stats">
                  <StatCard title="Total Interviews" value={interviews.length} />
                  <StatCard title="Upcoming" value={upcomingInterviews.length} />
                  <StatCard title="Completed" value={completedInterviews.length} />
                  <StatCard title="Cancelled" value={cancelledInterviews.length} />
                </section>

                {showInterviewForm && (
                  <div className="form-card">
                    <h2>{editingInterviewId !== null ? 'Edit Interview' : 'Schedule Interview'}</h2>
                    <form onSubmit={handleInterviewSubmit}>
                      <label>Job Application</label>
                      <select name="applicationId" value={interviewData.applicationId} onChange={handleInterviewChange} required>
                        <option value="">Choose an application</option>
                        {applications.map(app => (
                          <option key={app.id} value={app.id}>{app.company} — {app.role}</option>
                        ))}
                      </select>

                      <label>Interview Round</label>
                      <select name="round" value={interviewData.round} onChange={handleInterviewChange}>
                        <option>Online Assessment</option>
                        <option>Technical</option>
                        <option>HR</option>
                        <option>Managerial</option>
                        <option>Final Round</option>
                        <option>Other</option>
                      </select>

                      <label>Date</label>
                      <input type="date" name="date" value={interviewData.date} onChange={handleInterviewChange} required />

                      <label>Time</label>
                      <input type="time" name="time" value={interviewData.time} onChange={handleInterviewChange} required />

                      <label>Interview Type</label>
                      <select name="type" value={interviewData.type} onChange={handleInterviewChange}>
                        <option>Online</option>
                        <option>Offline</option>
                        <option>Telephonic</option>
                      </select>

                      <label>Status</label>
                      <select name="status" value={interviewData.status} onChange={handleInterviewChange}>
                        <option>Scheduled</option>
                        <option>Completed</option>
                        <option>Cancelled</option>
                      </select>

                      <label>Meeting Link</label>
                      <input type="url" name="meetingLink" value={interviewData.meetingLink} onChange={handleInterviewChange} placeholder="https://..." />

                      <label>Preparation Notes</label>
                      <textarea name="notes" value={interviewData.notes} onChange={handleInterviewChange} />

                      <div className="form-buttons">
                        <button type="button" className="cancel-button" onClick={closeInterviewForm}>Cancel</button>
                        <button type="submit" className="add-button">{editingInterviewId !== null ? 'Update Interview' : 'Save Interview'}</button>
                      </div>
                    </form>
                  </div>
                )}

                <div className="applications-toolbar">
                  <div className="list-view-heading">
                    <span className="panel-eyebrow">INTERVIEW TRACKER</span>
                    <strong>Rounds and follow-ups</strong>
                  </div>
                  <div className="filter-container">
                  <input placeholder="Search company or role..." value={interviewSearch} onChange={event => setInterviewSearch(event.target.value)} />
                  <select value={interviewFilter} onChange={event => setInterviewFilter(event.target.value)}>
                    <option>All</option>
                    <option>Scheduled</option>
                    <option>Completed</option>
                    <option>Cancelled</option>
                  </select>
                  </div>
                </div>

                <div className="interviews-overview-grid">
                  <section className="applications-section interview-table-panel">
                    <div className="panel-heading-row">
                      <div><span className="panel-eyebrow">ALL RECORDS</span><h2>All Interviews</h2></div>
                      <span className="panel-count">{filteredInterviews.length} results</span>
                    </div>
                  <div className="table-wrapper">
                    <table>
                      <thead>
                        <tr>
                          <th>Company</th><th>Role</th><th>Round</th><th>Date</th><th>Time</th><th>Type</th><th>Status</th><th>Meeting</th><th>Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredInterviews.length === 0 ? (
                          <tr><td colSpan="9" className="empty-message">No interviews found.</td></tr>
                        ) : filteredInterviews.map(item => (
                          <tr key={item.id}>
                            <td>{item.company}</td>
                            <td>{item.role}</td>
                            <td>{item.round}</td>
                            <td>{item.date}</td>
                            <td>{item.time}</td>
                            <td>{item.type}</td>
                            <td><span className={`status-badge ${item.status.toLowerCase()}`}>{item.status}</span></td>
                            <td>{item.meetingLink ? <a href={item.meetingLink} target="_blank" rel="noreferrer">Join</a> : '—'}</td>
                            <td className="action-buttons">
                              <button className="edit-button" onClick={() => handleEditInterview(item)}>Edit</button>
                              <button className="delete-button" onClick={() => handleDeleteInterview(item.id)}>Delete</button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </section>

                  <section className="applications-section interview-schedule-panel">
                    <div className="panel-heading-row">
                      <div><span className="panel-eyebrow">COMING UP</span><h2>Interview Schedule</h2></div>
                    </div>
                  <div className="upcoming-list">
                    {upcomingInterviews.length === 0 ? (
                      <p className="empty-message">No upcoming interviews.</p>
                    ) : upcomingInterviews.map(item => (
                      <div className="upcoming-item" key={item.id}>
                        <div><h3>{item.company}</h3><p>{item.role} — {item.round}</p></div>
                        <div className="upcoming-date"><strong>{item.date}</strong><span>{item.time}</span></div>
                      </div>
                    ))}
                  </div>
                  </section>
                </div>
              </section>
            )}

            {/* CALENDAR */}
            {activePage === 'Calendar' && (
              <section className="calendar-page">
                <div className="applications-header">
                  <div>
                    <h2>Calendar & Reminders</h2>
                    <p>Manage your career schedule and deadlines.</p>
                  </div>
                  <button className="add-button" onClick={() => handleAddReminder()}>
                    + Add Reminder
                  </button>
                </div>

                <div className="calendar-workspace-grid">
                  <div className="calendar-main-column">
                    <div className="calendar-navigation">
                  <div className="calendar-month">
                    <h2>{monthName} {year}</h2>
                    <p>Select a date to view its events.</p>
                  </div>
                  <div className="calendar-controls">
                    <button onClick={() => changeCalendarMonth(-1)}>←</button>
                    <button className="today-button" onClick={goToToday}>Today</button>
                    <button onClick={() => changeCalendarMonth(1)}>→</button>
                  </div>
                </div>

                <div className="calendar-card" key={`${year}-${month}`}>
                  <div className="calendar-grid calendar-weekdays">
                    {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(day => (
                      <div key={day}>{day}</div>
                    ))}
                  </div>

                  <div className="calendar-grid calendar-days">
                    {calendarCells.map((day, index) => {
                      if (!day) {
                        return <div className="calendar-day blank-day" key={`blank-${index}`} />
                      }

                      const date = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`
                      const events = getEventsForDate(date)

                      return (
                        <button
                          key={date}
                          className={`calendar-day ${date === today ? 'today' : ''} ${date === selectedCalendarDate ? 'selected-day' : ''}`}
                          onClick={() => setSelectedCalendarDate(date)}
                        >
                          <span className="day-number">{day}</span>
                          <div className="calendar-event-markers">
                            {events.slice(0, 2).map(event => (
                              <span key={event.id} className={`calendar-event ${event.kind.toLowerCase()}`}>
                                {event.kind}
                              </span>
                            ))}
                            {events.length > 2 && <small>+{events.length - 2} more</small>}
                          </div>
                        </button>
                      )
                    })}
                  </div>
                </div>

                    <div className="calendar-legend">
                      <span><i className="legend-dot interview-dot" /> Interviews</span>
                      <span><i className="legend-dot reminder-dot" /> Reminders</span>
                      <span><i className="legend-dot today-dot" /> Today</span>
                    </div>
                  </div>

                  <div className="calendar-side-column">
                    <section className="applications-section selected-date-panel">
                  <div className="selected-date-header">
                    <div>
                      <h2>Events on {selectedCalendarDate}</h2>
                      <p>Scheduled events for this date.</p>
                    </div>
                    <button className="add-button" onClick={() => handleAddReminder(selectedCalendarDate)}>
                      + Add for this date
                    </button>
                  </div>

                  {selectedDateInterviews.length === 0 && selectedDateReminders.length === 0 ? (
                    <p className="empty-message">No events scheduled for this date.</p>
                  ) : (
                    <div className="calendar-event-list">
                      {selectedDateInterviews.map(item => (
                        <div className="calendar-detail-item" key={`interview-${item.id}`}>
                          <div className="event-detail-main">
                            <span className="event-type-label interview-label">Interview</span>
                            <h3>{item.company} — {item.round}</h3>
                            <p>{item.role} · {item.type} · {item.status}</p>
                          </div>
                          <strong>{item.time}</strong>
                        </div>
                      ))}

                      {selectedDateReminders.map(item => (
                        <div className="calendar-detail-item" key={`reminder-${item.id}`}>
                          <div className="event-detail-main">
                            <span className="event-type-label reminder-label">Reminder</span>
                            <h3>{item.title}</h3>
                            <p>{item.category}</p>
                            {item.notes && <p>{item.notes}</p>}
                          </div>
                          <div className="event-actions">
                            <strong>{item.time || 'No time set'}</strong>
                            <button className="edit-button" onClick={() => handleEditReminder(item)}>Edit</button>
                            <button className="delete-button" onClick={() => handleDeleteReminder(item.id)}>Delete</button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                    </section>
                  </div>
                </div>

                {showReminderForm && (
                  <div className="form-card reminder-form">
                    <h2>{editingReminderId !== null ? 'Edit Reminder' : 'Add New Reminder'}</h2>
                    <form onSubmit={handleReminderSubmit}>
                      <label>Reminder Title</label>
                      <input name="title" value={reminderData.title} onChange={handleReminderChange} required placeholder="e.g. Submit Google application" />

                      <label>Category</label>
                      <select name="category" value={reminderData.category} onChange={handleReminderChange}>
                        <option>Application Deadline</option>
                        <option>Interview Preparation</option>
                        <option>Assessment</option>
                        <option>Follow-up</option>
                        <option>Other</option>
                      </select>

                      <label>Date</label>
                      <input type="date" name="date" value={reminderData.date} onChange={handleReminderChange} required />

                      <label>Time (optional)</label>
                      <input type="time" name="time" value={reminderData.time} onChange={handleReminderChange} />

                      <label>Link to Application (optional)</label>
                      <select name="applicationId" value={reminderData.applicationId} onChange={handleReminderChange}>
                        <option value="">No application linked</option>
                        {applications.map(app => (
                          <option key={app.id} value={app.id}>{app.company} — {app.role}</option>
                        ))}
                      </select>

                      <label>Notes</label>
                      <textarea name="notes" value={reminderData.notes} onChange={handleReminderChange} />

                      <div className="form-buttons">
                        <button type="button" className="cancel-button" onClick={closeReminderForm}>Cancel</button>
                        <button type="submit" className="add-button">
                          {editingReminderId !== null ? 'Update Reminder' : 'Save Reminder'}
                        </button>
                      </div>
                    </form>
                  </div>
                )}

                <section className="applications-section">
                  <div className="selected-date-header">
                    <div>
                      <h2>Upcoming Reminders</h2>
                      <p>Your pending career tasks and deadlines.</p>
                    </div>
                    <select className="reminder-filter" value={reminderFilter} onChange={event => setReminderFilter(event.target.value)}>
                      <option>All</option>
                      <option>Application Deadline</option>
                      <option>Interview Preparation</option>
                      <option>Assessment</option>
                      <option>Follow-up</option>
                      <option>Other</option>
                    </select>
                  </div>

                  {upcomingReminders.length === 0 ? (
                    <p className="empty-message">No upcoming reminders.</p>
                  ) : (
                    <div className="upcoming-list">
                      {upcomingReminders.map(item => (
                        <div className="upcoming-item" key={item.id}>
                          <div>
                            <h3>{item.title}</h3>
                            <p>{item.category}</p>
                            {item.applicationId && (
                              <p>
                                Linked to: {
                                  applications.find(app => app.id === item.applicationId)?.company ||
                                  'Unavailable application'
                                }
                              </p>
                            )}
                          </div>
                          <div className="upcoming-date">
                            <strong>{item.date}</strong>
                            <span>{item.time || 'Time not set'}</span>
                            <div className="action-buttons">
                              <button className="edit-button" onClick={() => handleEditReminder(item)}>Edit</button>
                              <button className="delete-button" onClick={() => handleDeleteReminder(item.id)}>Delete</button>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              </section>
            )}

            {/* RESUME MANAGER */}
            {activePage === 'My Resumes' && (
              <section className="resume-page">
                <div className="applications-header">
                  <div>
                    <h2>Resume Version Manager</h2>
                    <p>Store and organize different versions of your resume.</p>
                  </div>
                  <button className="add-button" onClick={handleAddResume}>
                    + Upload Resume
                  </button>
                </div>

                <section className="stats-container resume-stats">
                  <StatCard title="Total Resume Versions" value={resumes.length} />
                  <StatCard title="Target Roles" value={new Set(resumes.map(item => item.targetRole)).size} />
                  <StatCard title="Latest Upload" value={resumes.length ? 'Available' : '—'} />
                  <StatCard title="File Types" value={new Set(resumes.map(item => (item.originalName || '').split('.').pop().toUpperCase())).size} />
                </section>

                {showResumeForm && (
                  <div className="form-card">
                    <h2>{editingResumeId !== null ? 'Edit Resume Details' : 'Upload a Resume Version'}</h2>
                    <form onSubmit={handleResumeSubmit}>
                      <label>Resume Title</label>
                      <input name="title" value={resumeData.title} onChange={handleResumeChange} required placeholder="e.g. Software Engineer Resume" />

                      <label>Version</label>
                      <input name="version" value={resumeData.version} onChange={handleResumeChange} required placeholder="e.g. Version 1.0" />

                      <label>Target Role</label>
                      <input name="targetRole" value={resumeData.targetRole} onChange={handleResumeChange} required placeholder="e.g. Frontend Developer Intern" />

                      {editingResumeId === null && (
                        <>
                          <label>Resume File (PDF, DOC or DOCX; max 5 MB)</label>
                          <input type="file" name="file" accept=".pdf,.doc,.docx" onChange={handleResumeChange} required />
                        </>
                      )}

                      <label>Notes</label>
                      <textarea name="notes" value={resumeData.notes} onChange={handleResumeChange} placeholder="What changed in this version?" />

                      <div className="form-buttons">
                        <button type="button" className="cancel-button" onClick={closeResumeForm}>Cancel</button>
                        <button type="submit" className="add-button">
                          {editingResumeId !== null ? 'Update Details' : 'Upload Resume'}
                        </button>
                      </div>
                    </form>
                  </div>
                )}

                <section className="applications-section">
                  <h2>My Resume Versions ({resumes.length})</h2>
                  {resumes.length === 0 ? (
                    <p className="empty-message">No resumes uploaded yet. Upload your first resume version.</p>
                  ) : (
                    <div className="resume-grid">
                      {resumes.map(item => (
                        <div className="resume-card" key={item.id}>
                          <div className="resume-icon">PDF</div>
                          <h3>{item.title}</h3>
                          <p className="resume-version">{item.version}</p>
                          <p><strong>Target role:</strong> {item.targetRole}</p>
                          <p><strong>File:</strong> {item.originalName}</p>
                          <p><strong>Uploaded:</strong> {new Date(item.createdAt).toLocaleDateString()}</p>
                          {item.notes && <p className="resume-notes">{item.notes}</p>}

                          <div className="resume-actions">
                            <button type="button" className="resume-download" onClick={() => handleDownloadResume(item)}>
                              View / Download
                            </button>
                            <button className="edit-button" onClick={() => handleEditResume(item)}>Edit</button>
                            <button className="delete-button" onClick={() => handleDeleteResume(item.id)}>Delete</button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              </section>
            )}

            {/* ANALYTICS DASHBOARD */}
            {activePage === 'Analytics' && (
              <section className="analytics-page">
                <div className="section-heading">
                  <h2>Career Analytics</h2>
                  <p>Insights and statistics based on your Trackfolio activity.</p>
                </div>

                <section className="stats-container">
                  <StatCard
                    title="Total Applications"
                    value={totalApplications}
                    description="All recorded applications"
                  />
                  <StatCard
                    title="Response Rate"
                    value={`${responseRate}%`}
                    description="Interview and offer status"
                  />
                  <StatCard
                    title="Offer Rate"
                    value={`${offerRate}%`}
                    description="Offers / total applications"
                  />
                  <StatCard
                    title="Total Interviews"
                    value={interviews.length}
                    description="All interview rounds"
                  />
                </section>

                <div className="analytics-feature-grid">
                  <section className="applications-section analytics-status-panel">
                    <div className="panel-heading-row"><div><span className="panel-eyebrow">PIPELINE HEALTH</span><h2>Application Status</h2></div></div>
                  {totalApplications === 0 ? (
                    <p className="empty-message">
                      Add applications to see your status analytics.
                    </p>
                  ) : (
                    <div style={{
                      display: 'grid',
                      gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
                      gap: '16px'
                    }}>
                      {Object.entries(statusCounts).map(([status, count]) => (
                        <div key={status} style={{
                          padding: '18px',
                          borderRadius: '12px',
                          background: 'var(--analytics-panel)',
                          border: '1px solid var(--analytics-panel-border)'
                        }}>
                          <h3 style={{ margin: '0 0 10px', fontSize: '15px' }}>{status}</h3>
                          <p style={{
                            margin: '0 0 12px',
                            fontSize: '26px',
                            fontWeight: 700,
                            color: 'var(--analytics-text)'
                          }}>
                            {count}
                          </p>
                          <div style={{
                            height: '9px',
                            background: 'var(--analytics-track)',
                            borderRadius: '20px',
                            overflow: 'hidden'
                          }}>
                            <div
                              className="analytics-status-fill"
                              style={{
                                height: '100%',
                                width: `${(count / totalApplications) * 100}%`,
                                background: 'var(--analytics-bar)',
                                borderRadius: '20px'
                              }}
                            />
                          </div>
                          <small style={{ color: 'var(--analytics-muted)' }}>
                            {Math.round((count / totalApplications) * 100)}% of applications
                          </small>
                        </div>
                      ))}
                    </div>
                  )}
                </section>

                <section className="applications-section">
                  <h2>Applications Over the Last 6 Months</h2>
                  <p style={{ color: 'var(--analytics-muted)' }}>
                    Number of applications based on their application dates.
                  </p>

                  <div style={{
                    display: 'flex',
                    alignItems: 'flex-end',
                    justifyContent: 'space-around',
                    gap: '12px',
                    minHeight: '230px',
                    padding: '20px 10px',
                    borderBottom: '1px solid var(--analytics-panel-border)'
                  }}>
                    {monthlyApplications.map(item => (
                      <div key={item.label} style={{
                        flex: 1,
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        justifyContent: 'flex-end',
                        gap: '9px',
                        height: '200px'
                      }}>
                        <strong className="analytics-chart-count" style={{ color: 'var(--analytics-text)' }}>{item.count}</strong>
                        <div className="analytics-chart-bar" style={{
                          width: 'min(48px, 80%)',
                          height: `${Math.max(
                            item.count === 0 ? 3 : 12,
                            (item.count / maxMonthlyApplications) * 145
                          )}px`,
                          background: 'var(--analytics-bar)',
                          borderRadius: '7px 7px 0 0',
                          transition: 'height 0.3s ease'
                        }} />
                        <span className="analytics-chart-label" style={{ fontSize: '13px', color: 'var(--analytics-muted)' }}>
                          {item.label}
                        </span>
                      </div>
                    ))}
                  </div>
                </section>

                </div>

                <section className="applications-section analytics-interview-panel">
                  <div className="panel-heading-row"><div><span className="panel-eyebrow">CONVERSATION PROGRESS</span><h2>Interview Statistics</h2></div></div>
                  <div className="stats-container">
                    <StatCard title="Scheduled" value={interviewStatusCounts.Scheduled} />
                    <StatCard title="Completed" value={interviewStatusCounts.Completed} />
                    <StatCard title="Cancelled" value={interviewStatusCounts.Cancelled} />
                    <StatCard title="Completion Rate" value={
                      interviews.length
                        ? `${Math.round((interviewStatusCounts.Completed / interviews.length) * 100)}%`
                        : '0%'
                    } />
                  </div>
                </section>

                <section className="applications-section">
                  <h2>Application Type Breakdown</h2>
                  {applicationTypes.length === 0 ? (
                    <p className="empty-message">No application types to display.</p>
                  ) : (
                    <div className="table-wrapper">
                      <table>
                        <thead>
                          <tr>
                            <th>Application Type</th>
                            <th>Number</th>
                            <th>Percentage</th>
                          </tr>
                        </thead>
                        <tbody>
                          {applicationTypes.map(item => (
                            <tr key={item.name}>
                              <td>{item.name}</td>
                              <td>{item.count}</td>
                              <td>
                                {totalApplications
                                  ? Math.round((item.count / totalApplications) * 100)
                                  : 0}%
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </section>

                <section className="applications-section">
                  <h2>Resume Target Role Analysis</h2>
                  {resumeRoleCounts.length === 0 ? (
                    <p className="empty-message">Upload resumes to see your target role analysis.</p>
                  ) : (
                    <div className="table-wrapper">
                      <table>
                        <thead>
                          <tr>
                            <th>Target Role</th>
                            <th>Resume Versions</th>
                          </tr>
                        </thead>
                        <tbody>
                          {resumeRoleCounts.map(item => (
                            <tr key={item.role}>
                              <td>{item.role}</td>
                              <td>{item.count}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </section>

                <section className="applications-section">
                  <h2>Recent Application Activity</h2>
                  {recentApplications.length === 0 ? (
                    <p className="empty-message">No application activity yet.</p>
                  ) : (
                    <div className="table-wrapper">
                      <table>
                        <thead>
                          <tr>
                            <th>Company</th>
                            <th>Role</th>
                            <th>Status</th>
                            <th>Date Applied</th>
                          </tr>
                        </thead>
                        <tbody>
                          {recentApplications.map(app => (
                            <tr key={app.id}>
                              <td>{app.company}</td>
                              <td>{app.role}</td>
                              <td>
                                <span className={`status-badge ${app.status.toLowerCase()}`}>
                                  {app.status}
                                </span>
                              </td>
                              <td>{app.date}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </section>

                <section className="applications-section">
                  <h2>Overall Career Summary</h2>
                  <div className="stats-container">
                    <StatCard title="Applications" value={applications.length} />
                    <StatCard title="Interviews" value={interviews.length} />
                    <StatCard title="Reminders" value={reminders.length} />
                    <StatCard title="Resume Versions" value={resumes.length} />
                  </div>
                  <p style={{ color: 'var(--analytics-muted)', fontSize: '13px' }}>
                    Analytics are calculated from the data saved in your Trackfolio account.
                  </p>
                </section>
              </section>
            )}

            {/* SETTINGS */}
            {activePage === 'Settings' && (
              <section className="settings-page">
                <div className="section-heading">
                  <h2>Account Settings</h2>
                  <p>Manage your profile, security and preferences.</p>
                </div>

                {settingsMessage && (
                  <div className="settings-success">{settingsMessage}</div>
                )}

                {settingsError && (
                  <div className="settings-error">{settingsError}</div>
                )}

                {profileLoading ? (
                  <p className="loading-message">Loading account settings...</p>
                ) : (
                  <>
                    <div className="settings-grid">
                    <section className="settings-card">
                      <div className="settings-card-heading">
                        <div>
                          <h3>Profile Information</h3>
                          <p>Update the personal information linked to your account.</p>
                        </div>
                        <span className="settings-icon">01</span>
                      </div>

                      <form onSubmit={handleProfileSave} className="settings-form">
                        <div className="settings-field">
                          <label>Full Name</label>
                          <input
                            type="text"
                            value={profileData.name}
                            onChange={event => setProfileData({
                              ...profileData,
                              name: event.target.value
                            })}
                            minLength="2"
                            maxLength="60"
                            required
                          />
                        </div>

                        <div className="settings-field">
                          <label>Email Address</label>
                          <input
                            type="email"
                            value={profileData.email}
                            onChange={event => setProfileData({
                              ...profileData,
                              email: event.target.value
                            })}
                            required
                          />
                        </div>

                        <button type="submit" disabled={profileSaving}>
                          {profileSaving ? 'Saving...' : 'Save Profile'}
                        </button>
                      </form>
                    </section>

                    <section className="settings-card">
                      <div className="settings-card-heading">
                        <div>
                          <h3>Password & Security</h3>
                          <p>Change your password to keep your account secure.</p>
                        </div>
                        <span className="settings-icon">02</span>
                      </div>

                      <form onSubmit={handlePasswordChange} className="settings-form">
                        <div className="settings-field">
                          <label>Current Password</label>
                          <input
                            type="password"
                            value={passwordData.currentPassword}
                            onChange={event => setPasswordData({
                              ...passwordData,
                              currentPassword: event.target.value
                            })}
                            autoComplete="current-password"
                            required
                          />
                        </div>

                        <div className="settings-field">
                          <label>New Password</label>
                          <input
                            type="password"
                            value={passwordData.newPassword}
                            onChange={event => setPasswordData({
                              ...passwordData,
                              newPassword: event.target.value
                            })}
                            minLength="8"
                            autoComplete="new-password"
                            required
                          />
                          <small>Use at least 8 characters.</small>
                        </div>

                        <div className="settings-field">
                          <label>Confirm New Password</label>
                          <input
                            type="password"
                            value={passwordData.confirmPassword}
                            onChange={event => setPasswordData({
                              ...passwordData,
                              confirmPassword: event.target.value
                            })}
                            minLength="8"
                            autoComplete="new-password"
                            required
                          />
                        </div>

                        <button type="submit" disabled={passwordSaving}>
                          {passwordSaving ? 'Updating...' : 'Update Password'}
                        </button>
                      </form>
                    </section>

                    <section className="settings-card">
                      <div className="settings-card-heading">
                        <div>
                          <h3>App Preferences</h3>
                          <p>Choose how Trackfolio looks and handles preferences.</p>
                        </div>
                        <span className="settings-icon">03</span>
                      </div>

                      <div className="settings-preference">
                        <div>
                          <strong>Appearance</strong>
                          <p>Select your preferred application theme.</p>
                        </div>

                        <select
                          value={settingsTheme}
                          onChange={event => handleThemeChange(event.target.value)}
                        >
                          <option value="light">Light</option>
                          <option value="dark">Dark</option>
                        </select>
                      </div>

                      <div className="settings-preference">
                        <div>
                          <strong>Notification Preference</strong>
                          <p>Save your preference for future notification features.</p>
                        </div>

                        <label className="settings-toggle">
                          <input
                            type="checkbox"
                            checked={emailNotifications}
                            onChange={event => handleNotificationChange(event.target.checked)}
                          />
                          <span>{emailNotifications ? 'Enabled' : 'Disabled'}</span>
                        </label>
                      </div>

                      <p className="settings-note">
                        Notification preference is saved locally. Email and browser
                        notifications are not currently implemented.
                      </p>
                    </section>

                    <section className="settings-card">
                      <div className="settings-card-heading">
                        <div>
                          <h3>Account Information</h3>
                          <p>Overview of your Trackfolio account.</p>
                        </div>
                        <span className="settings-icon">04</span>
                      </div>

                      <div className="settings-account-row">
                        <span>Account name</span>
                        <strong>{currentUser?.name || profileData.name}</strong>
                      </div>

                      <div className="settings-account-row">
                        <span>Email address</span>
                        <strong>{currentUser?.email || profileData.email}</strong>
                      </div>

                      <div className="settings-account-row">
                        <span>Applications tracked</span>
                        <strong>{applications.length}</strong>
                      </div>

                      <div className="settings-account-row">
                        <span>Interviews tracked</span>
                        <strong>{interviews.length}</strong>
                      </div>

                      <div className="settings-account-row">
                        <span>Resume versions</span>
                        <strong>{resumes.length}</strong>
                      </div>
                    </section>

                    <section className="settings-card settings-logout-card">
                      <div>
                        <h3>Sign Out</h3>
                        <p>Sign out of your Trackfolio account on this device.</p>
                      </div>

                      <button
                        type="button"
                        className="settings-logout-button"
                        onClick={handleLogout}
                      >
                        Log Out
                      </button>
                    </section>
                    {/* DANGER ZONE */}
                    <section className="settings-card settings-danger-card">
                      <div className="settings-card-heading">
                        <div>
                          <h3>Danger Zone</h3>
                          <p>Permanent account deletion and data removal.</p>
                        </div>
                        <span className="settings-danger-icon">!</span>
                      </div>
                      <div className="settings-danger-content">
                        <div>
                          <h4>Delete your account</h4>
                          <p>
                            Permanently delete your Trackfolio account and its associated
                            applications, interviews, reminders, resume records and profile
                            information.
                          </p>
                          <small>This action cannot be undone.</small>
                        </div>
                        <button
                          type="button"
                          className="settings-delete-account-button"
                          onClick={() => {
                            setDeletePassword('')
                            setDeleteError('')
                            setShowDeleteModal(true)
                          }}
                        >
                          Delete Account
                        </button>
                      </div>
                    </section>
                    </div>

                    {/* DELETE ACCOUNT CONFIRMATION MODAL */}
                    {showDeleteModal && (
                      <div
                        className="delete-modal-overlay"
                        onMouseDown={event => {
                          if (event.target === event.currentTarget && !deleteLoading) {
                            setShowDeleteModal(false)
                            setDeleteError('')
                          }
                        }}
                      >
                        <section
                          className="delete-modal"
                          role="dialog"
                          aria-modal="true"
                          aria-labelledby="delete-modal-title"
                        >
                          <div className="delete-modal-icon">!</div>
                          <span className="delete-modal-eyebrow">PERMANENT ACTION</span>
                          <h2 id="delete-modal-title">Delete your account?</h2>
                          <p className="delete-modal-description">
                            Are you absolutely sure? Your Trackfolio account and
                            associated data will be permanently deleted.
                          </p>

                          <div className="delete-warning-box">
                            <strong>What will be deleted:</strong>
                            <ul>
                              <li>Your profile and account information</li>
                              <li>All saved job applications</li>
                              <li>Interview records and reminders</li>
                              <li>Resume records and uploaded files</li>
                            </ul>
                          </div>

                          <form onSubmit={handleDeleteAccount}>
                            <div className="settings-field delete-password-field">
                              <label htmlFor="delete-account-password">
                                Enter your current password to confirm
                              </label>
                              <input
                                id="delete-account-password"
                                type="password"
                                value={deletePassword}
                                onChange={event => {
                                  setDeletePassword(event.target.value)
                                  setDeleteError('')
                                }}
                                placeholder="Your current password"
                                autoComplete="current-password"
                                required
                                disabled={deleteLoading}
                              />
                            </div>

                            {deleteError && (
                              <p className="delete-modal-error" role="alert">
                                {deleteError}
                              </p>
                            )}

                            <div className="delete-modal-actions">
                              <button
                                type="button"
                                className="delete-modal-cancel"
                                onClick={() => {
                                  setShowDeleteModal(false)
                                  setDeletePassword('')
                                  setDeleteError('')
                                }}
                                disabled={deleteLoading}
                              >
                                Cancel
                              </button>
                              <button
                                type="submit"
                                className="delete-modal-confirm"
                                disabled={deleteLoading || !deletePassword}
                              >
                                {deleteLoading ? 'Deleting Account...' : 'Yes, Delete My Account'}
                              </button>
                            </div>
                          </form>
                        </section>
                      </div>
                    )}
                  </>
                )}
              </section>
            )}

          </main>
        )}
      </div>
    </div>
  )
}

export default App
