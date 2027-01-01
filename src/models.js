export const heroStats = Object.freeze({ hp: 1500, mp: 600, speed: 240, power: 1 })
// Original Text Arena snapshot (eefd1a8). Ratings set badges and prices only.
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
  const grade = rating >= 1500 ? 'SS' : rating >= 1480 ? 'S' : rating >= 1450 ? 'A' : 'B'
  return { family, rating, grade }
})
export const rank = (id) => models[id]?.grade
