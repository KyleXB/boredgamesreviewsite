require('dotenv').config()
const path = require('path')
const { PrismaClient } = require('@prisma/client')
const { PrismaBetterSqlite3 } = require('@prisma/adapter-better-sqlite3')

const DROP_PREFIXES = [
  'Admin:',
  'Players:',
  'Digital Implementations:',
  'Containers:',
  'Misc:',
  'Promotional:',
  'Crowdfunding:',
  'Components:',
  'Series:',
  'Category:',
  'Collectible:',
  'Mechanism:',
  'Country:',
  'Cities:',
  'Continents:',
  'Region:',
  'US States:',
  'Languages:',
  'Game:',
  'Versions:',
  'Organizations:',
  'Characters:',
  'Celebrities:',
  'Expansion',
  'Solitaire',
  'Two-Player',
  'Print & Play',
  '3D ',
  '4X ',
  'Traditional'
]

// Map BGG Genre names (boardgamecategory) -> clean Theme names
const GENRE_TO_THEME = {
  'Fantasy': 'Fantasy',
  'Science Fiction': 'Science Fiction',
  'Space Exploration': 'Space Exploration',
  'Horror': 'Horror',
  'Zombies': 'Horror',
  'Medieval': 'Medieval',
  'Ancient': 'Ancient History',
  'Renaissance': 'Historical',
  'Age of Reason': 'Historical',
  'Prehistoric': 'Prehistoric',
  'Arabian': 'Arabian / Middle East',
  'American West': 'American West',
  'Animals': 'Animals / Nature',
  'Environmental': 'Animals / Nature',
  'Farming': 'Farming / Nature',
  'Nautical': 'Nautical / Pirates',
  'Pirates': 'Nautical / Pirates',
  'Sports': 'Sports',
  'Racing': 'Racing / Vehicles',
  'Trains': 'Trains / Transportation',
  'Transportation': 'Trains / Transportation',
  'Aviation / Flight': 'Aviation / Flight',
  'City Building': 'City Building',
  'Civilization': 'Civilization',
  'Economic': 'Economy / Industry',
  'Industry / Manufacturing': 'Economy / Industry',
  'Political': 'Politics',
  'Murder / Mystery': 'Mystery / Crime',
  'Mafia': 'Mystery / Crime',
  'Spies / Secret Agents': 'Espionage',
  'Mythology': 'Mythology',
  'Religious': 'Mythology',
  'Music': 'Music / Arts',
  'Medical': 'Medical / Science',
  'Movies / TV / Radio theme': 'Pop Culture / Media',
  'Novel-based': 'Literature',
  'Comic Book / Strip': 'Superheroes / Comics',
  'Video Game Theme': 'Video Games',
  'World War II': 'War / Military',
  'World War I': 'War / Military',
  'Modern Warfare': 'War / Military',
  'Napoleonic': 'War / Military',
  'Civil War': 'War / Military',
  'American Civil War': 'War / Military',
  'American Revolutionary War': 'War / Military',
  'American Indian Wars': 'War / Military',
  'Pike and Shot': 'War / Military',
  'Post-Napoleonic': 'War / Military',
  'Vietnam War': 'War / Military',
  'Wargame': 'War / Military'
}

// Normalize surviving BGG family names -> clean Theme names
const FAMILY_NORMALIZE = {
  'Aliens / Extraterrestrials': 'Science Fiction',
  'Robots': 'Science Fiction',
  'Time Travel': 'Science Fiction',
  'Medieval Fantasy': 'Fantasy',
  'Dragons': 'Fantasy',
  'Wizards': 'Fantasy',
  'Witches': 'Fantasy',
  'Monsters': 'Horror',
  'Cthulhu Mythos': 'Horror',
  'Mystery / Crime': 'Mystery / Crime',
  'Burglary and Heists': 'Mystery / Crime',
  'Pirates': 'Nautical / Pirates',
  'Vikings': 'Vikings / Norse',
  'Superheroes': 'Superheroes / Comics',
  'Anime / Manga': 'Pop Culture / Media',
  'Movie Industry': 'Pop Culture / Media',
  'Food / Cooking': 'Food / Cooking',
  'Gardening': 'Farming / Nature',
  'Stock Market': 'Economy / Industry',
  'Oil / Gas / Petroleum': 'Economy / Industry',
  'Evolution': 'Medical / Science',
  'Archaeology / Paleontology': 'Ancient History',
  'Alternate History': 'Historical',
  'Colonial': 'Historical',
  'Fantasy Sports': 'Sports',
  'Auto Racing': 'Racing / Vehicles'
}

const KEYWORD_THEMES = [
  { theme: 'Fantasy', regex: /\b(fantasy|dragon|wizard|magic|mage|elf|elves|dwarf|dungeon|sorcer|spell)\b/i },
  { theme: 'Science Fiction', regex: /\b(sci-fi|science fiction|cyberpunk|robot|android|alien|galaxy|starship|future|futuristic)\b/i },
  { theme: 'Space Exploration', regex: /\b(space|planet|asteroid|cosmos|orbit|mars|moon|galactic)\b/i },
  { theme: 'Horror', regex: /\b(horror|zombie|vampire|ghost|haunted|cthulhu|monster|nightmare|undead)\b/i },
  { theme: 'Medieval', regex: /\b(medieval|knight|castle|kingdom|feudal|crusade|king|throne)\b/i },
  { theme: 'War / Military', regex: /\b(war|battle|combat|army|armies|regiment|troops|military|wwii|ww2|napoleon|tactical)\b/i },
  { theme: 'Mystery / Crime', regex: /\b(mystery|detective|murder|crime|heist|suspect|clue|investigat)\b/i },
  { theme: 'Animals / Nature', regex: /\b(animal|wildlife|bird|forest|nature|ecosystem|habitat|ocean|jungle)\b/i },
  { theme: 'Economy / Industry', regex: /\b(economy|economic|trade|trading|market|merchant|factory|industry|finance|stock)\b/i },
  { theme: 'Nautical / Pirates', regex: /\b(pirate|ship|fleet|naval|sea|sailing|voyage|island)\b/i },
  { theme: 'Trains / Transportation', regex: /\b(train|railroad|railway|locomotive|route|cargo|freight)\b/i },
  { theme: 'City Building', regex: /\b(city|cities|architect|build|urban|town|village)\b/i },
  { theme: 'Mythology', regex: /\b(myth|mythology|gods|olympus|norse|greek|egyptian|legend)\b/i },
  { theme: 'Sports', regex: /\b(sport|football|soccer|baseball|basketball|golf|racing|championship)\b/i }
]

function normalizeFamilyTheme(rawName) {
  if (!rawName) return null
  for (const prefix of DROP_PREFIXES) {
    if (rawName.startsWith(prefix)) return null
  }

  let clean = rawName
  if (clean.startsWith('Theme: ')) clean = clean.slice('Theme: '.length)
  else if (clean.startsWith('Creatures: ')) clean = clean.slice('Creatures: '.length)
  else if (clean.startsWith('Sports: ')) clean = clean.slice('Sports: '.length)
  else if (clean.startsWith('Ancient: ')) return 'Ancient History'
  else if (clean.startsWith('Mythology: ')) return 'Mythology'
  else if (clean.startsWith('War Battlespace: ')) return 'War / Military'
  else if (clean.startsWith('History: ')) return 'Historical'
  else if (clean.startsWith('Holidays: ')) return 'Holidays'
  else if (clean.includes(':')) {
    // Drop other hyper-specific BGG colon-prefixed families
    return null
  }

  clean = clean.trim()
  if (FAMILY_NORMALIZE[clean]) return FAMILY_NORMALIZE[clean]
  return clean
}

async function cleanDatabase(dbFile) {
  const dbPath = path.resolve(__dirname, '../../', dbFile)
  console.log(`\n=== Cleaning themes in ${dbPath} ===`)
  const adapter = new PrismaBetterSqlite3({ url: `file:${dbPath}` })
  const prisma = new PrismaClient({ adapter })

  try {
    const games = await prisma.game.findMany({
      include: {
        genres: { select: { name: true } },
        themes: { select: { id: true, name: true } }
      }
    })

    console.log(`Loaded ${games.length} games.`)

    // Compute clean theme set per game
    const gameThemeNames = new Map()
    const themeCounts = new Map()

    for (const game of games) {
      const set = new Set()

      // 1 & 2. Keep/normalize valid existing themes
      for (const t of game.themes) {
        const normalized = normalizeFamilyTheme(t.name)
        if (normalized) set.add(normalized)
      }

      // 3a. Map thematic genres into themes
      for (const g of game.genres) {
        if (GENRE_TO_THEME[g.name]) {
          set.add(GENRE_TO_THEME[g.name])
        }
      }

      // 3b. Keyword fallback if still empty
      if (set.size === 0) {
        const text = `${game.title || ''} ${game.description || ''}`
        for (const { theme, regex } of KEYWORD_THEMES) {
          if (regex.test(text)) set.add(theme)
        }
      }

      gameThemeNames.set(game.id, set)
      for (const name of set) {
        themeCounts.set(name, (themeCounts.get(name) || 0) + 1)
      }
    }

    // 4. Prune themes with fewer than 5 games
    const MIN_GAMES = 5
    const validThemes = new Set(
      [...themeCounts.entries()]
        .filter(([, count]) => count >= MIN_GAMES)
        .map(([name]) => name)
    )

    console.log(`Clean themes with >= ${MIN_GAMES} games: ${validThemes.size}`)

    // Wipe old theme links & Theme rows, then recreate clean ones
    await prisma.$transaction(async (tx) => {
      // Disconnect all themes from games via raw SQL on implicit join table _GameToTheme
      await tx.$executeRawUnsafe('DELETE FROM _GameToTheme')
      await tx.theme.deleteMany({})

      // Create all valid themes
      const themeIdByName = new Map()
      for (const name of [...validThemes].sort()) {
        const created = await tx.theme.create({ data: { name } })
        themeIdByName.set(name, created.id)
      }

      // Re-link games in batches
      for (const game of games) {
        const names = [...(gameThemeNames.get(game.id) || [])].filter((n) => validThemes.has(n))
        if (names.length === 0) continue
        await tx.game.update({
          where: { id: game.id },
          data: {
            themes: {
              connect: names.map((n) => ({ id: themeIdByName.get(n) }))
            }
          }
        })
      }
    }, { timeout: 60000 })

    const finalThemes = await prisma.theme.findMany({
      select: { name: true, _count: { select: { games: true } } },
      orderBy: { games: { _count: 'desc' } }
    })

    console.log(`Final theme count: ${finalThemes.length}`)
    console.log(finalThemes.map((t) => `  ${t.name} (${t._count.games})`).join('\n'))
  } finally {
    await prisma.$disconnect()
  }
}

async function main() {
  const args = process.argv.slice(2)
  const targets = args.length > 0 ? args : ['dev.db', 'seed.db']
  for (const target of targets) {
    await cleanDatabase(target)
  }
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
