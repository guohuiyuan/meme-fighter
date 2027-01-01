export const maps = [
  { name: '月夜擂台', size: '中', width: 920 },
  { name: '朱雀神社', size: '小', width: 680 },
  { name: '极光冰港', size: '大', width: 1330 },
  { name: '霓虹天街', size: '超大', width: 1700 },
]
export const mapId = (n) => (Number.isInteger(n) && maps[n] ? n : 0)
export const teamColors = ['#67e5a3', '#ff6955', '#ffcf3b', '#fff8e3']
export const teamNames = ['绿队', '红队', '金队', '白队']
