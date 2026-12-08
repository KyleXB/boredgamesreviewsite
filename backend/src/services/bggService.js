const { XMLParser } = require('fast-xml-parser')

const parser = new XMLParser({ ignoreAttributes: false, attributeNamePrefix: '@_' })
const BGG_API_TOKEN = process.env.BGG_API_TOKEN || ''
const USER_AGENT = 'BoredGamesReviewApp/1.0 (University of Southern Denmark Exam Project)'
const MAX_ATTEMPTS = 6

const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms))

function value(item, key) {
  const raw = item[key]?.['@_value']
  return raw === undefined ? null : raw
}

function numberValue(item, key, fallback = null) {
  const raw = value(item, key)
  if (raw === null) return fallback
  const parsed = Number(raw)
  return Number.isFinite(parsed) ? parsed : fallback
}

function transformItem(item) {
  const names = Array.isArray(item.name) ? item.name : item.name ? [item.name] : []
  const primaryName = names.find(name => name['@_type'] === 'primary') || names[0]
  const title = primaryName?.['@_value']?.trim()
  if (!title) throw new Error('BoardGameGeek returned a game without a title.')

  const links = item.link ? (Array.isArray(item.link) ? item.link : [item.link]) : []
  const genres = []
  const mechanics = []
  const themes = []
  let publisher = null

  for (const link of links) {
    const name = link['@_value']?.trim()
    if (!name) continue
    if (link['@_type'] === 'boardgamecategory') genres.push(name)
    if (link['@_type'] === 'boardgamemechanic') mechanics.push(name)
    if (link['@_type'] === 'boardgamefamily' && !/^(Components:|Digital:|Crowdfunding:)/.test(name)) themes.push(name)
    if (link['@_type'] === 'boardgamepublisher' && !publisher) publisher = name
  }

  const description = String(item.description || '').replace(/&#10;/g, '\n').replace(/&quot;/g, '"')
  const isExpansion = item['@_type'] === 'boardgameexpansion'

  return {
    title,
    description,
    publisher,
    bggId: Number(item['@_id']),
    yearPublished: numberValue(item, 'yearpublished'),
    minPlayers: numberValue(item, 'minplayers'),
    maxPlayers: numberValue(item, 'maxplayers'),
    minPlaytime: numberValue(item, 'minplaytime'),
    maxPlaytime: numberValue(item, 'maxplaytime'),
    minAge: numberValue(item, 'minage', 0),
    complexity: Number(item.statistics?.ratings?.averageweight?.['@_value']) || 0,
    image: item.image || null,
    thumbnail: item.thumbnail || null,
    isExpansion,
    genres: [...new Set(genres)],
    mechanics: [...new Set(mechanics)],
    themes: [...new Set(themes)],
  }
}

async function getGame(bggId) {
  const url = `https://boardgamegeek.com/xmlapi2/thing?id=${encodeURIComponent(bggId)}&stats=1`
  const headers = { 'User-Agent': USER_AGENT }
  if (BGG_API_TOKEN) headers.Authorization = `Bearer ${BGG_API_TOKEN}`

  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt += 1) {
    let response
    try {
      response = await fetch(url, { headers, signal: AbortSignal.timeout(15000) })
    } catch (error) {
      const wrapped = new Error('Could not reach BoardGameGeek. Please try again later.')
      wrapped.status = 502
      throw wrapped
    }

    if (response.status === 202 || response.status === 429 || response.status === 503) {
      if (attempt === MAX_ATTEMPTS - 1) break
      const retryAfter = Number(response.headers.get('retry-after'))
      await sleep(Number.isFinite(retryAfter) && retryAfter > 0 ? Math.min(retryAfter * 1000, 10000) : Math.min(1500 * (attempt + 1), 8000))
      continue
    }

    if (!response.ok) {
      const error = new Error(`BoardGameGeek returned HTTP ${response.status}.`)
      error.status = 502
      throw error
    }

    let parsed
    try {
      parsed = parser.parse(await response.text())
    } catch {
      const error = new Error('BoardGameGeek returned data that could not be read.')
      error.status = 502
      throw error
    }

    const items = parsed.items?.item
    const item = Array.isArray(items) ? items.find(entry => Number(entry['@_id']) === Number(bggId)) : items
    if (!item) {
      const error = new Error(`No BoardGameGeek game was found with ID ${bggId}.`)
      error.status = 404
      throw error
    }
    return transformItem(item)
  }

  const error = new Error('BoardGameGeek is still processing this lookup. Please try again shortly.')
  error.status = 503
  throw error
}

module.exports = { getGame }
