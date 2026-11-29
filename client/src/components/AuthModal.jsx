import { useEffect, useMemo, useState } from 'react'
import api from '../api/axios'

export default function AuthModal({ isOpen, onClose, onAuthSuccess }) {
  const [mode, setMode] = useState('login') // 'login' | 'register'
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!isOpen) return
    setError('')
    setShowPassword(false)
  }, [isOpen, mode])

  const trimmedEmail = email.trim().toLowerCase()

  const emailChecks = useMemo(() => {
    const hasValidFormat = /^[a-z0-9._%+-]+@gmail\.com$/.test(trimmedEmail)
    const hasLocalPart = trimmedEmail.split('@')[0]?.length >= 3
    return {
      isGmail: hasValidFormat && hasLocalPart,
    }
  }, [trimmedEmail])

  const passwordChecks = useMemo(() => {
    return {
      minLength: password.length >= 8,
      hasUpper: /[A-Z]/.test(password),
      hasLower: /[a-z]/.test(password),
      hasNumber: /[0-9]/.test(password),
      hasSpecial: /[^A-Za-z0-9]/.test(password),
    }
  }, [password])

  const isPasswordStrong =
    passwordChecks.minLength &&
    passwordChecks.hasUpper &&
    passwordChecks.hasLower &&
    passwordChecks.hasNumber &&
    passwordChecks.hasSpecial

  if (!isOpen) return null

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')

    if (mode === 'register') {
      if (!emailChecks.isGmail) {
        setError('Please enter a valid Gmail address ending in @gmail.com.')
        return
      }
      if (!isPasswordStrong) {
        setError('Please complete all password security requirements before creating an account.')
        return
      }
    }

    setLoading(true)
    try {
      const endpoint = mode === 'login' ? '/auth/login' : '/auth/register'
      const payload =
        mode === 'login'
          ? { email: trimmedEmail, password }
          : { full_name: fullName.trim(), email: trimmedEmail, password }

      const { data } = await api.post(endpoint, payload)
      onAuthSuccess(data.user, data.token)
      setFullName('')
      setEmail('')
      setPassword('')
      setShowPassword(false)
      onClose()
    } catch (err) {
      const serverMsg = err.response?.data?.message || ''
      if (/duplicate|already exists|already registered|taken/i.test(serverMsg)) {
        setError('This Gmail address is already registered. Please sign in or use a different Gmail.')
      } else {
        setError(serverMsg || 'Authentication failed. Please try again.')
      }
    } finally {
      setLoading(false)
    }
  }

  const renderRequirement = (passed, label) => (
    <li
      className={`flex items-center gap-2 text-xs transition ${
        passed ? 'text-emerald-700 font-medium' : 'text-stone-500'
      }`}
    >
      <span
        className={`inline-flex items-center justify-center w-4 h-4 rounded-full text-[10px] font-bold border ${
          passed
            ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
            : 'bg-stone-100 text-stone-400 border-stone-300'
        }`}
      >
        {passed ? '✓' : '•'}
      </span>
      <span>{label}</span>
    </li>
  )

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 overflow-y-auto">
      <div className="bg-white border border-stone-200 rounded-2xl max-w-md w-full p-6 shadow-xl space-y-5 my-auto">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold text-stone-900">
              {mode === 'login' ? 'Sign In to AgriKonek' : 'Create Customer Account'}
            </h2>
            <p className="text-xs text-stone-500 mt-0.5">
              {mode === 'login'
                ? 'Access your account, orders, and role dashboard.'
                : 'Register as a customer. Head Admin can later promote emails to staff.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-xs font-medium text-stone-500 hover:text-stone-900 px-2 py-1 rounded-lg border border-stone-200"
          >
            Close
          </button>
        </div>

        {/* Mode Switcher */}
        <div className="grid grid-cols-2 bg-stone-100 p-1 rounded-xl text-xs font-semibold">
          <button
            type="button"
            onClick={() => {
              setMode('login')
              setError('')
            }}
            className={`py-2 rounded-lg transition ${
              mode === 'login'
                ? 'bg-white text-emerald-900 shadow-xs'
                : 'text-stone-600 hover:text-stone-900'
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('register')
              setError('')
            }}
            className={`py-2 rounded-lg transition ${
              mode === 'register'
                ? 'bg-white text-emerald-900 shadow-xs'
                : 'text-stone-600 hover:text-stone-900'
            }`}
          >
            Register
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          {mode === 'register' && (
            <div>
              <label className="block text-xs font-medium text-stone-700 mb-1">
                Full Name
              </label>
              <input
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Juan Dela Cruz"
                required
                className="w-full px-3 py-2 text-sm border border-stone-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-stone-700 mb-1">
              Email Address
            </label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@gmail.com"
              required
              className="w-full px-3 py-2 text-sm border border-stone-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-600"
            />
            {mode === 'register' && (
              <ul className="mt-2 bg-stone-50 border border-stone-200/80 rounded-xl px-3 py-2 space-y-1">
                {renderRequirement(
                  emailChecks.isGmail,
                  'Must be a valid Gmail address ending in @gmail.com'
                )}
                <li className="flex items-center gap-2 text-xs text-stone-500">
                  <span className="inline-flex items-center justify-center w-4 h-4 rounded-full text-[10px] font-bold border bg-stone-100 text-stone-400 border-stone-300">
                    i
                  </span>
                  <span>Duplicate or already-registered Gmail accounts are not allowed</span>
                </li>
              </ul>
            )}
          </div>

          <div>
            <label className="block text-xs font-medium text-stone-700 mb-1">
              Password
            </label>
            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                required
                className="w-full pl-3 pr-11 py-2 text-sm border border-stone-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                title={showPassword ? 'Hide password' : 'Show password'}
                className="absolute inset-y-0 right-0 px-3 flex items-center text-stone-500 hover:text-stone-800 transition"
              >
                {showPassword ? (
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="w-4 h-4"
                  >
                    <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" />
                    <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" />
                    <path d="M14.12 14.12a3 3 0 1 1-4.24-4.24" />
                    <line x1="1" y1="1" x2="23" y2="23" />
                  </svg>
                ) : (
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="w-4 h-4"
                  >
                    <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                    <circle cx="12" cy="12" r="3" />
                  </svg>
                )}
              </button>
            </div>

            {mode === 'register' && (
              <div className="mt-2 bg-stone-50 border border-stone-200/80 rounded-xl px-3 py-2.5 space-y-1.5">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-stone-500">
                  Password Requirements
                </p>
                <ul className="space-y-1">
                  {renderRequirement(passwordChecks.minLength, 'At least 8 characters')}
                  {renderRequirement(passwordChecks.hasUpper, 'At least 1 uppercase letter (A–Z)')}
                  {renderRequirement(passwordChecks.hasLower, 'At least 1 lowercase letter (a–z)')}
                  {renderRequirement(passwordChecks.hasNumber, 'At least 1 number (0–9)')}
                  {renderRequirement(
                    passwordChecks.hasSpecial,
                    'At least 1 special character (!@#$%^&*)'
                  )}
                </ul>
              </div>
            )}
          </div>

          {error && (
            <p className="text-xs text-red-600 bg-red-50 border border-red-200 rounded-xl px-3 py-2">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 text-sm font-semibold rounded-xl bg-emerald-800 text-white hover:bg-emerald-900 disabled:opacity-50 transition"
          >
            {loading
              ? 'Please wait...'
              : mode === 'login'
                ? 'Sign In'
                : 'Create Account'}
          </button>
        </form>
      </div>
    </div>
  )
}