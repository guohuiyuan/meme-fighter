// Offline Text Arena snapshot. The same family always shares a rating across costumes.
const ratings = {
  GPT: 1551,
  Gemini: 1531,
  Muse: 1514,
  Claude: 1504,
  Qwen: 1485,
  GLM: 1482,
  Kimi: 1481,
  MiMo: 1481,
  Grok: 1475,
  ERNIE: 1467,
  DeepSeek: 1464,
  Seed: 1457,
  MiniMax: 1455,
  Mistral: 1441,
  LongCat: 1400,
  Llama: 1327,
}
const families = [
  'DeepSeek',
  'Claude',
  'Qwen',
  'DeepSeek',
  'Grok',
  'GLM',
  'GPT',
  'ERNIE',
  'Kimi',
  'Seed',
  'MiniMax',
  'Gemini',
  'GPT',
  'DeepSeek',
  'MiMo',
  'MiMo',
  'LongCat',
  'Mistral',
  'Muse',
  'Llama',
]
export const models = families.map((family) => {
  const rating = ratings[family]
  const rank = rating >= 1500 ? 'SS' : rating >= 1480 ? 'S' : rating >= 1450 ? 'A' : 'B'
  // Compress the tails so differences in execution still matter.
  const factor = 1 + Math.tanh((rating - 1464) / 67) * 0.068
  return { family, rating, rank, factor }
})
export const rank = (id) => models[id].rank
