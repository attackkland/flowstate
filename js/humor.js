/* One light line a night, taken from an ordinary day: the office, the traffic, the message left on read.
   It teases the situation, never the person, the body or somebody who left. It stays quiet when something hurts, when last night was heavy, or when it is switched off under Me. */
const HUMOR = (() => {
  /* w: only on these weekdays (0 Sunday), end: last days of the month, s: only after this kind of training */
  const L = [
    ['Hông bạn vẫn đang họp. Cho nó tan làm.', 'Your hips are still in a meeting. Let them leave.', { w: [1, 2, 3, 4, 5] }],
    ['Sếp nói xem qua giúp anh. Vai bạn đã xem rất kỹ.', '“Quick look,” said the boss. Your shoulders took a long one.', { w: [1, 2, 3, 4, 5] }],
    ['Bồ đá thì đau tim. Bóng đá thì đau gối. Đêm nay mình lo cái gối.', 'Getting dumped hurts the heart. Football hurts the knee. Tonight we can do the knee.'],
    ['Email lúc 22:30 không phải email. Là lời nhắc đi ngủ.', 'An email at 10:30 pm is not an email. It is a bedtime reminder.', { w: [1, 2, 3, 4, 5] }],
    ['Không níu được ai thì níu mũi chân.', 'Cannot hold on to them? Hold on to your toes.'],
    ['Kẹt xe 40 phút, vai vẫn đang lái. Tắt máy xe đi.', 'Forty minutes of traffic and your shoulders are still driving. Park them.', { w: [1, 2, 3, 4, 5, 6] }],
    ['Bị seen thì thở ra. Vẫn seen. Thở thêm hơi nữa.', 'Left on read? Breathe out. Still on read? Once more.'],
    ['Cổ bạn cúi chào laptop cả ngày rồi. Nghỉ.', 'Your neck bowed to a laptop all day. At ease.', { w: [1, 2, 3, 4, 5] }],
    ['Mẹ hỏi bao giờ cưới. Đêm nay trả lời cái lưng trước.', 'Mum asked about the wedding again. Answer your back first.'],
    ['Buông cái hông trước. Người kia tính sau.', 'Let go of the hip first. The other one can wait.'],
    ['Một tập nữa thôi. Câu này bạn nói từ tập ba.', 'Just one more episode. You said that at episode three.'],
    ['Deadline cũng cần ngủ. Cho nó ngủ trước đi.', 'Deadlines need sleep too. Put yours to bed first.', { w: [0, 1, 2, 3, 4] }],
    ['Crush chưa rep. Cơ đùi sau thì lúc nào cũng phản hồi.', 'Your crush has not replied. Your hamstrings always do.'],
    ['Điện thoại còn 8%. Bạn chắc cũng tầm đó.', 'Phone at 8 percent. You are probably close.'],
    ['Thứ Hai xong rồi. Phần còn lại của tuần dễ thương hơn.', 'Monday is done. The rest of the week has better manners.', { w: [1], up: 1 }],
    ['Thứ Sáu mà nằm đây với app. Gu bạn ổn đấy.', 'Friday night, and you are here with an app. Good taste.', { w: [5], up: 1 }],
    ['Chủ nhật đang sợ thứ Hai. Cứ để hai đứa nó nói chuyện.', 'Sunday is scared of Monday. Let the two of them talk.', { w: [0], up: 1 }],
    ['Cuối tháng ví nhẹ. Hiệp cũng nhẹ cho hợp.', 'End of the month, light wallet. A light set to match.', { end: 1, up: 1 }],
    ['Hôm nay tập chân. Mai cầu thang sẽ nhắc lại.', 'Leg day today. Tomorrow the stairs will bring it up.', { s: 'gyml' }],
    ['Đẩy ngực cả buổi rồi. Trả ngực về chỗ cũ thôi.', 'You pushed your chest all session. Put it back where it was.', { s: 'gymu' }],
    ['Bóng vào hay không thì cổ chân vẫn phải tiếp đất.', 'In or out, the ankles still had to land that one.', { s: 'ball' }],
    ['Chạy 5 cây, tìm chỗ chụp hình 3 cây. Bắp chân tính đủ 8.', 'Five K of running, three of finding the photo spot. Your calves count eight.', { s: 'run' }],
    ['Kèo phủi thua hai bàn. Về kể là sân xấu.', 'Lost by two. Officially, it was the pitch.', { s: 'foot' }],
    ['Cầu ra ngoài một phân. Vai thì vào hết.', 'The shuttle was out by an inch. Your shoulder was all in.', { s: 'racket' }]];
  /* the same night always gives the same line, and a line stays away for at least nine nights once it has been said */
  const fits = (c = {}, d) => (!c.w || c.w.includes(d.getDay())) && (!c.end || new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate() - d.getDate() < 3);
  let memo = {};
  function line(d, kinds = []) {
    const day = Math.floor((+d - d.getTimezoneOffset() * 6e4) / 864e5), hot = L.filter(([, , c = {}]) => (c.s || c.up) && fits(c, d) && (!c.s || kinds.includes(c.s))); if (hot.length && day % 3 === 0) return tx(hot[day % hot.length]);
    if (memo.day === day) return memo.x ? tx(memo.x) : ''; const said = []; let x = null; for (let k = day % 1200; k >= 0; k--) { const e = new Date(d.getFullYear(), d.getMonth(), d.getDate() - k, 12), P = L.filter(l => !(l[2] || {}).s && !(l[2] || {}).up && fits(l[2], e) && !said.slice(-9).includes(l)); x = P[(day - k) * 5 % P.length]; said.push(x); if (said.length > 9) said.shift(); } memo = { day, x }; return x ? tx(x) : '';
  }
  return { line, all: L };
})();
