// Creates (or updates) the site's admin account:
//   e-mail:   admin@admin.com
//   username: admin
//   role:     ADMIN  (everything moderators can do, plus making users moderators)
//
// Run from the backend folder:   npm run create-admin
// You'll be asked to type the password (it isn't shown while you type).
// Running it again for an existing admin account sets a new password.
const readline = require('readline')
const bcrypt = require('bcryptjs')
const prisma = require('../prismaClient')

const EMAIL = 'admin@admin.com'
const USERNAME = 'admin'

// Same rules as the sign-up page
function passwordProblem(password) {
  if (password.length < 8) return 'Password must be at least 8 characters long.'
  if (!/\d/.test(password)) return 'Password must contain at least 1 number.'
  if (!/[A-Z]/.test(password)) return 'Password must contain at least 1 capital letter.'
  return null
}

// Ask for passwords without showing what's typed. Lines are queued, so
// pasted or piped answers aren't lost between the two questions.
let rl = null
let muted = false
const pendingLines = []
const waiting = []

function setupReader() {
  rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: Boolean(process.stdin.isTTY) })
  rl._writeToOutput = (text) => {
    if (!muted) return rl.output.write(text)
    if (/[\r\n]/.test(text)) return
    rl.output.write('*'.repeat(text.length))
  }
  rl.on('line', (line) => {
    const next = waiting.shift()
    if (next) next(line)
    else pendingLines.push(line)
  })
  rl.on('close', () => {
    while (waiting.length) waiting.shift()(null) // input ended
  })
}

async function askHidden(question) {
  if (!rl) setupReader()
  process.stdout.write(question)
  muted = true
  const answer = pendingLines.length
    ? pendingLines.shift()
    : await new Promise((resolve) => waiting.push(resolve))
  muted = false
  process.stdout.write('\n')
  if (answer === null) throw new Error('No password was entered.')
  return answer
}

async function main() {
  const byEmail = await prisma.user.findUnique({ where: { email: EMAIL } })
  const byUsername = await prisma.user.findUnique({ where: { username: USERNAME } })

  if (byEmail && byUsername && byEmail.id !== byUsername.id) {
    throw new Error(`"${EMAIL}" and the username "${USERNAME}" belong to two different accounts. Rename one of them first.`)
  }
  const existing = byEmail || byUsername

  console.log(existing
    ? `An account "${existing.username}" (${existing.email}) already exists. It will be made an admin and get a new password.`
    : `Creating the admin account ${USERNAME} (${EMAIL}).`)

  const password = await askHidden('Password for the admin account: ')
  const problem = passwordProblem(password)
  if (problem) throw new Error(problem)
  const repeat = await askHidden('Repeat the password: ')
  if (repeat !== password) throw new Error('The passwords do not match.')

  const passwordHash = await bcrypt.hash(password, 10)
  const data = { email: EMAIL, username: USERNAME, passwordHash, role: 'ADMIN', isBanned: false }

  const user = existing
    ? await prisma.user.update({ where: { id: existing.id }, data })
    : await prisma.user.create({ data })

  console.log(`Done. Log in as "${user.username}" or "${user.email}" with the password you just typed.`)
}

main()
  .catch((error) => {
    console.error('Could not create the admin account:', error.message)
    process.exitCode = 1
  })
  .finally(() => {
    if (rl) rl.close()
    return prisma.$disconnect()
  })
