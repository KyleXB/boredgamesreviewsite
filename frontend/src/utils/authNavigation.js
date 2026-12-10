const NEVER_RETURN_TO = [
  '/login',
  '/register',
  '/forgot',
  '/profile',
  '/request-game'
]

export function getAuthReturnPath(candidate) {
  if (
    typeof candidate !== 'string' ||
    !candidate.startsWith('/') ||
    candidate.startsWith('//')
  ) {
    return '/'
  }

  const pathname = candidate.split(/[?#]/, 1)[0]

  if (
    NEVER_RETURN_TO.includes(pathname) ||
    pathname.startsWith('/moderation/')
  ) {
    return '/'
  }

  return candidate
}