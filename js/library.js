/* Ready-made sets, sorted by the reason you open the app, not by yoga style. Kept few on purpose.
   Each one is put together by the engine, so it still respects injuries and sore spots. m: method, f: areas to aim for. */
const LIBRARY = {
  area: [['hip', ['Hông cứng', 'Stiff hips'], { hip: 1.4, quad: .4 }], ['ham', ['Đùi sau căng', 'Tight hamstrings'], { ham: 1.4, calf: .5 }], ['low', ['Lưng dưới mỏi', 'Tired lower back'], { low: 1.4, hip: .5 }], ['sho', ['Vai nặng', 'Heavy shoulders'], { sho: 1.4, tsp: .8 }], ['quad', ['Đùi trước căng', 'Tight front thighs'], { quad: 1.4, hip: .4 }], ['tsp', ['Lưng trên gù', 'Rounded upper back'], { tsp: 1.4, sho: .5 }], ['calf', ['Bắp chân, cổ chân', 'Calves and ankles'], { calf: 1.3, ankle: 1.2 }]].map(([id, n, f]) => ({ id: 'a-' + id, n, m: 'y', mins: 12, f })),
  sleep: [
    { id: 's-mind', n: ['Đầu còn chạy', 'Mind still racing'], s: ['Chỉ thở, hơi ra dài dần', 'Breath only, longer on the way out'], m: 'p', mins: 12 },
    { id: 's-late', n: ['Tập về muộn', 'Late finish'], s: ['Nằm yên, quét từng phần cơ thể', 'Lie still, scan the body'], m: 'n', mins: 12 },
    { id: 's-hard', n: ['Sau ngày rất nặng', 'After a brutal day'], s: ['Gối và sàn giữ hết', 'Pillows and floor hold you'], m: 'r', mins: 12 },
    { id: 's-eve', n: ['Đêm trước trận', 'Night before a game'], s: ['Ngắn, không kéo giãn', 'Short, no stretching'], m: 'p', mins: 6 }],
  day: [
    { id: 'd-prime', n: ['Ngay trước khi tập', 'Right before training'], s: ['Động, không giữ lâu', 'Moving, no long holds'], m: 'w', mins: 10 },
    { id: 'd-off', n: ['Ngày nghỉ', 'Day off'], s: ['Đứng, ngồi, nằm. Cả người', 'Standing, seated, lying. Full body'], m: 'h', mins: 30 }],
  sport: k => ({ id: 'k-' + k, kind: k, m: 'y', mins: 12, f: Object.assign({}, KINDS[k].ar) }), first: ['gyml', 'run', 'ball', 'gymu', 'foot', 'racket']
};
/* Real photos. A set listed here shows photos/<id>.jpg; the others show the 3D body in the apartment. */
const PHOTOS = ['a-calf', 'a-ham', 'a-hip', 'a-low', 'a-quad', 'a-sho', 'a-tsp', 'd-off', 'd-prime', 'k-ball', 'k-foot', 'k-gyml', 'k-gymu', 'k-racket', 'k-run', 's-eve', 's-hard', 's-late', 's-mind'];
/* sports with no photo of their own borrow the closest one, so no card falls back to the 3D body */
const PHOTO_OF = { 'k-gym': 'a-low', 'k-hiit': 'd-off', 'k-pilates': 'a-hip', 'k-swim': 'a-sho', 'k-bike': 'a-quad', 'k-volley': 'k-gymu', 'k-tennis': 'k-racket', 'k-box': 'a-tsp', 'k-dance': 'a-quad', 'k-climb': 'a-sho', 'k-walk': 'a-calf', 'k-other': 'a-ham' };
const photoOf = id => PHOTOS.includes(id) ? id : PHOTO_OF[id] || '';
/* how far to lift each photo on a card (percent), so the words never cover the body */
const LIFT = { 'd-off': 6, 'k-gyml': 4, 'k-run': 15, 'k-ball': 7, 'k-gymu': 15, 'k-foot': 16, 'k-racket': 18, 'a-hip': 15, 'a-ham': 13, 'a-low': 6, 'a-sho': 15, 'a-quad': 10, 'a-tsp': 13, 'a-calf': 12 };
