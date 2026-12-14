// Checks a user's fields before anything touches the database. Each problem
// is reported against its field, so the sign-up form can show the message
// under the right input. Returns an empty object when everything is fine.

const EMAIL = /^[^\s@]+@lau\.edu$/

export function cleanSports(value) {
  const list = Array.isArray(value) ? value : String(value ?? '').split(',')
  return list.map((s) => String(s).trim()).filter(Boolean)
}

export function validateProfile({ name, phone, preferredSports }, { partial = false } = {}) {
  const errors = {}

  if (!partial || name !== undefined) {
    const value = String(name ?? '').trim()
    if (!value) errors.name = 'Enter your full name.'
    else if (!value.includes(' ')) errors.name = 'Enter your first and last name.'
    else if (value.length > 80) errors.name = 'Keep your name under 80 characters.'
  }

  if (phone !== undefined && String(phone).length > 30) {
    errors.phone = 'That phone number is too long.'
  }

  if (!partial || preferredSports !== undefined) {
    const sports = cleanSports(preferredSports)
    if (sports.length === 0) errors.preferredSports = 'Name at least one sport you play.'
    else if (sports.length > 10) errors.preferredSports = 'List at most 10 sports.'
  }

  return errors
}

export function validateRegistration(body) {
  const errors = validateProfile(body)

  const email = String(body.email ?? '')
    .trim()
    .toLowerCase()
  if (!email) errors.email = 'Enter your university email.'
  else if (!EMAIL.test(email)) errors.email = 'Use your @lau.edu address.'

  const password = body.password
  if (typeof password !== 'string' || password.length < 8) {
    errors.password = 'Choose a password of at least 8 characters.'
  } else if (password.length > 72) {
    // bcrypt only looks at the first 72 bytes; refuse rather than silently ignore.
    errors.password = 'Keep your password under 72 characters.'
  }

  return errors
}
