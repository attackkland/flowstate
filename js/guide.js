/* What is said, and when. The rule behind all of it: words early, then silence, then a warning before anything changes.
   A cue is {u: seconds into the stay, x: the line, k: '' | 'hush' | 'back'}. An empty line in a hush clears the screen. */
const FROM = {
  tired: [['Cạn pin', 'Empty'], ['Cạn pin thì làm phần tối thiểu. Nằm xuống là tính rồi.', 'Running on empty? Do the minimum. Lying down counts.']],
  wired: [['Đầu chưa tắt', 'Mind still on'], ['Đầu còn chạy thì cứ để chạy. Bạn chỉ cần một điểm để bám.', 'Let the mind run. You only need one point to hold.']],
  sore: [['Ê cơ', 'Sore'], ['Ê là dấu vết của việc đã làm. Đêm nay đi nhẹ.', 'Soreness is proof of work. Go light tonight.']],
  heavy: [['Ngày tệ', 'Bad day'], ['Ngày tệ cũng phải kết thúc. Nó kết thúc ở đây.', 'Bad days end too. This one ends here.']],
  ok: [['Ổn', 'Good'], ['Ổn thì giữ cho ổn. Bắt đầu.', 'Good. Keep it that way. Begin.']]
};
/* where the body is clearest at the end, and what it is like there */
const WHERE = { legs: ['Chân', 'Legs'], hips: ['Hông', 'Hips'], back: ['Lưng', 'Back'], belly: ['Bụng', 'Belly'], chest: ['Ngực', 'Chest'], neck: ['Vai, cổ', 'Shoulders, neck'], face: ['Mặt, đầu', 'Face, head'], all: ['Cả người', 'All of me'], none: ['Chưa rõ', 'Not sure'] };
const HOW = { warm: ['ấm', 'warm'], heavy: ['nặng', 'heavy'], light: ['nhẹ', 'light'], open: ['rộng ra', 'open'], calm: ['yên', 'quiet'], tight: ['còn căng', 'still tight'] };

const GUIDE = (() => {
  const HUSH = [['Giờ im. Buổi tập vẫn chạy.', 'Silence now. The session is still running.'], ['Im tiếp.', 'Silence again.']];
  const BACK = [['Còn một hơi nữa.', 'One more breath.'], ['Hơi cuối ở đây.', 'Last breath here.'], ['Sắp đổi thế.', 'Change coming up.']];
  const NOTICE = [['Chỗ nào ấm hơn?', 'Where is it warmer?'], ['Đầu đi đâu rồi? Quay lại chỗ chạm sàn.', 'Where did your mind go? Back to what touches the floor.'], ['Nhả hàm.', 'Unlock the jaw.'], ['Độ căng đang tăng, giảm, hay đứng yên?', 'Is the tension rising, falling or holding?'], ['Hơi ra vừa rồi dài hay ngắn?', 'Was that exhale long or short?'], ['Quá tầm thì lùi. Lùi đúng lúc là kỹ năng.', 'Too much? Back off. Knowing when is a skill.']];
  const OTHER = [['Bên này khác bên kia ở đâu?', 'How is this side different?'], ['Đổi bên. Đừng ép cho bằng.', 'Other side. Do not force it to match.'], ['Bên nào chặt hơn? Ghi nhớ lại.', 'Which side is tighter? Remember it.']];
  /* one thought to rest in. Written for this app; used once the body has settled */
  const THOUGHT = [['Cơ không mạnh lên lúc tập. Nó mạnh lên lúc nghỉ.', 'Muscle does not grow in training. It grows at rest.'], ['Giữ được mà không gồng. Đó là kiểm soát.', 'Holding without bracing. That is control.'], ['Căng là dữ liệu, không phải lỗi.', 'Tension is data, not a fault.'], ['Lúc muốn thoát ra là lúc hiệp này bắt đầu.', 'The moment you want out is when this set begins.'], ['Không ai xem hiệp này. Nên nó mới thật.', 'Nobody is watching this set. That is why it is real.'], ['Nhanh thì ai cũng làm được. Chậm mới khó.', 'Anyone can go fast. Slow is harder.'], ['Hết việc phải chứng minh rồi.', 'Nothing left to prove today.'], ['Ngày mai bắt đầu từ đêm nay.', 'Tomorrow starts tonight.'], ['Thở ra dài hơn. Đó là chân phanh.', 'Longer exhale. That is the brake.'], ['Nghỉ là một kỹ năng. Kỹ năng thì phải lặp lại.', 'Rest is a skill. Skills need reps.']];
  const day = () => Math.floor((Date.now() - new Date().getTimezoneOffset() * 6e4) / 864e5);
  /* where this shape is usually felt: a question, not a target */
  const felt = id => { const a = POSE[id].ar, k = Object.keys(a).filter(x => SHORT[x] && a[x] >= .5).sort((x, y) => a[y] - a[x]).slice(0, 2); return k.length ? t(`Căng thường nằm ở ${k.map(x => tx(SHORT[x])).join(' và ')}. Bạn thì ở đâu?`, `Most feel this in the ${k.map(x => tx(SHORT[x])).join(' and ')}. Where is yours?`) : ''; };
  const bedOn = () => STORE.s.main.bed !== 'none', pick = (a, i) => tx(a[i % a.length]);

  /* arriving: from the outside in. First what holds you, then what touches you, then the breath */
  function arrive(s, P, S) {
    const lie = s.id !== 'sit', f = FROM[P.from], soft = P.from === 'heavy' || P.from === 'wired', L = [];
    L.push(t('Thở ra một hơi dài. Xả hết.', 'One long breath out. Empty it.')); if (f) L.push(tx(f[1]));
    L.push(lie ? t('Lưng trên sàn. Điểm nào nặng nhất?', 'Back on the floor. Where is it heaviest?') : t('Hông trên sàn. Bên nào nặng hơn?', 'Hips on the floor. Which side is heavier?'));
    if (S >= 75) L.push(t('Áo chạm da ở đâu? Chọn một điểm.', 'Where does the shirt touch your skin? Pick one point.'));
    if (soft) L.push(bedOn() ? t('Nghe tiếng nền. Bám vào đó.', 'Hear the sound behind my voice. Hold on to it.') : t('Nghe căn phòng. Tiếng nào xa nhất?', 'Listen to the room. What is the farthest sound?'));
    else { if (S >= 55) L.push(t('Khí vào mát. Khí ra ấm.', 'Cool air in. Warm air out.')); if (S >= 85) L.push(t('Hơi thở tự dài ra thì để nó dài.', 'If the breath gets longer on its own, let it.')); }
    L.push(t('Một từ cho hôm nay. Rồi để nó lại đây.', 'One word for today. Then leave it here.')); return L;
  }
  const scan = () => [t('Để sàn giữ hết sức nặng.', 'Give the floor all your weight.'), t('Nhả trán. Nhả hàm.', 'Forehead off. Jaw off.'), t('Vai nặng. Tay mở.', 'Shoulders heavy. Hands open.'), t('Bụng mềm. Hông nặng. Chân nặng.', 'Belly soft. Hips heavy. Legs heavy.')];
  /* the one thought of the practice waits until the body is already quiet */
  function meaning(steps) { let best = -1, v = -1; const n = steps.length; steps.forEach((s, i) => { if (s.k !== 'pose' || POSE[s.id].kind === 'flow' || (i && steps[i - 1].id === s.id)) return; const m = s.br - Math.abs(i / n - .55) * 12 + (POSE[s.id].pos === 'stand' || POSE[s.id].pos === 'lunge' ? -6 : 0); if (m > v) { v = m; best = i; } }); return best; }

  /* the line spoken as you come to rest in a step that is not a posture */
  function entry(s, W) { if (s.k === 'rest') return tx(W.in); if (s.k === 'close') return s.id === 'tada' ? t('Đứng yên. Hai bàn chân bám sàn.', 'Stand still. Both feet grip the floor.') : t('Ngồi dậy chậm. Hai tay trước ngực.', 'Sit up slowly. Hands at the chest.'); if (s.k === 'nidra') return ''; return ''; }

  function cues(P, s, S, W) {
    const i = P.i, n = P.s.steps.length, prev = P.s.steps[i - 1], late = i > n * .55, T0 = AUDIO.talk() || 2, T = Math.min(3, T0 + (P.from === 'wired' && AUDIO.talk() ? 1 : 0)), e = PLAYER.week(), out = [];
    const put = (L, u, gap, cap) => { for (const x of L) { if (!x) continue; if (out.length && u > cap) break; out.push({ u, x, k: '' }); u += Math.max(AUDIO.secs(x) + 4, gap); } return u; };
    if (s.k === 'nidra') { const L = NIDRA.map(tx), g = S / (L.length + .2); return L.map((x, k) => ({ u: k * g, x, k: '' })); }
    if (s.k === 'arrive') { const L = arrive(s, P, S); put(L, 0, S * .96 / L.length, S); return out; }
    if (s.k === 'close') { put(s.id === 'tada' ? [i ? '' : entry(s, W), t('Khớp đã ấm. Hơi thở đã ổn. Vào trận.', 'Joints warm. Breath steady. Game on.')] : [i ? '' : entry(s, W), t('Giữ lại một điều từ buổi này.', 'Keep one thing from this session.'), t('Xong. Cơ thể lo phần còn lại.', 'Done. Your body handles the rest.')], 0, S * .4, S); return out; }
    let L, cap = .42, lead = Math.max(11, P.s.bl || 10);
    if (s.k === 'rest') { L = scan(); if (T === 1) L = L.slice(0, 1); cap = .4; lead = 20; }
    else if (s.k === 'breath') {
      L = s.quiet ? [t('Bỏ hết kỹ thuật. Ngồi yên.', 'Drop the technique. Just sit.')] : s.pat === 'even' ? [t('Giờ hơi vào và hơi ra dài bằng nhau.', 'Now make in and out the same length.')] : s.pat === 'long' ? [t('Kéo dài hơi ra. Không cố, không nín.', 'Stretch the exhale. No strain, no holding.'), t('Hụt hơi thì về thở bình thường.', 'Short of air? Go back to normal breathing.')] : [i ? '' : tx((FROM[P.from] || [0, ['Ngồi vững. Chỉ quan sát hơi thở.', 'Sit steady. Just watch the breath.']])[1]), t('Nó vào bằng đường nào? Dừng ở đâu?', 'Where does it enter? Where does it pause?'), t('Để ý hơi thở mà thấy khó chịu thì chuyển sang nghe tiếng xung quanh.', 'If watching the breath bothers you, switch to the sounds around you.')]; cap = .6; if (!i && S < 45) L = L.slice(0, 2);
    } else {
      const c = tx(W.cue), again = prev && prev.id === s.id && prev.k === 'pose'; L = again ? (T === 3 ? [pick(OTHER, i), c[0]] : [pick(OTHER, i)]) : T === 1 ? c.slice(0, 1) : T === 2 && late ? c.slice(0, 2) : c.slice();
      if (POSE[s.id].kind === 'flow') cap = .7; const m = e[0] + '. ' + tx(e[1]) + '. ' + tx(e[2]);
      /* a long stay has room for more at the start: what you feel, how to ease it, then one thought */
      if (S >= 110 && T > 1) { const r = P.s.m === 'r', think = i === P.mean ? m : pick(THOUGHT, day() + i); L = again ? [L[0], T === 3 ? c[0] : '', T === 3 ? think : ''] : [c[0], r ? '' : felt(s.id), tx(W.easy) ? t('Hạ mức: ', 'Dial down: ') + tx(W.easy).charAt(0).toLowerCase() + tx(W.easy).slice(1) : '', c[1], T === 3 ? c[2] : '', think]; L = L.filter(Boolean); cap = T === 3 ? .6 : .5; }
      else if (i === P.mean) L = [c[0], m];
    }
    const back = S >= 50 && s.k !== 'breath' ? S - lead : S, end = put(L, 0, Math.min(22, Math.max(9, S * cap / L.length)), Math.min(back - 8, S * cap + 4)), quiet = back - end, flow = s.k === 'pose' && POSE[s.id].kind === 'flow';
    if (quiet >= 18 && !flow) {
      const first = P.hushAt == null || P.hushAt === i; if (first) P.hushAt = i; const x = s.k === 'rest' ? t('Hết việc. Giờ im lâu.', 'Work is done. Long silence now.') : first ? tx(HUSH[0]) : T === 3 ? tx(HUSH[1]) : ''; out.push({ u: end, x, k: 'hush' });
      if (T > 1 && s.k !== 'rest') for (let g = T === 3 ? 42 : 95, u = end + g, k = day() + i; u < back - 25; u += g + 5, k++) out.push({ u, x: pick(NOTICE, k), k: 'hush' });
    }
    if (back < S) out.push({ u: back, x: s.k === 'rest' ? (P.s.last ? t('Xong hiệp cuối. Muốn ngủ luôn thì cứ nằm.', 'Last set done. If sleep is there, stay down.') : t('Sắp trở lại. Chưa cần cử động.', 'Coming back soon. Do not move yet.')) : pick(BACK, i), k: 'back' }); return out;
  }
  /* how present the background should be at this moment */
  function bed(P, s) {
    if (!P.on) return [.3, 2]; if (P.ph === 'in') return !P.i ? [1, 6] : [.8, 5]; if (P.ph === 'set') return [.8, 4]; const c = P.cues[P.said] || { k: '' }, deep = c.k === 'hush' && P.u - c.u > (c.x ? AUDIO.secs(c.x) : 0);
    if (s.k === 'arrive') return [1, 4]; if (s.k === 'close') return [.5, 8]; if (s.k === 'nidra') return [P.u < P.stay * .25 ? .8 : .4, 20]; if (s.k === 'rest') return deep ? [0, 40] : c.k === 'back' ? [.4, 10] : [.55, 10]; if (s.k === 'breath') return s.quiet ? [.08, 20] : [.7, 8]; return deep ? [.25, 14] : c.k === 'back' ? [.6, 8] : [.7, 6];
  }
  return { cues, bed, meaning, entry };
})();
