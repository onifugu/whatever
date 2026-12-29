// Platform coordinates are in world pixels. All tops are one-way surfaces.
window.Meteor = window.Meteor || {};
(() => {
  const p = (x, y, w, kind = 'rock', extra = {}) => ({ x, y, w, h: Math.round(w * .48 + 10), kind, ...extra });
  const levels = [
    {
      name: 'ECHO BELT', subtitle: 'The outer debris field', color: '#a784ff',
      platforms: [
        p(0, 200, 115, 'start'), p(151, 184, 54), p(244, 198, 49),
        p(330, 177, 58), p(421, 191, 85, 'checkpoint'),
        p(541, 174, 49, 'moving', { range: 10, rate: 1.4 }),
        p(627, 188, 45, 'fade'), p(709, 172, 56),
        p(803, 187, 95, 'goal')
      ]
    },
    {
      name: 'ION RIFT', subtitle: 'Unstable ion currents', color: '#5ecbff',
      platforms: [
        p(0, 207, 92, 'start'), p(129, 188, 43), p(211, 173, 42, 'fade'),
        p(290, 188, 43, 'moving', { range: 9, rate: 1.7 }),
        p(371, 169, 75, 'checkpoint'), p(486, 184, 40, 'fade'),
        p(566, 166, 40, 'moving', { range: 9, rate: 1.9 }),
        p(648, 181, 39), p(727, 159, 43, 'fade'), p(808, 177, 85, 'goal')
      ]
    },
    {
      name: 'XENOS REACH', subtitle: 'The alien perimeter', color: '#69f6b1',
      platforms: [
        p(0, 209, 86, 'start'), p(123, 190, 36, 'fade'),
        p(197, 173, 37, 'moving', { range: 8, rate: 2 }),
        p(273, 189, 36), p(347, 168, 38, 'fade'),
        p(424, 183, 67, 'checkpoint'), p(531, 162, 35, 'moving', { range: 8, rate: 2.1 }),
        p(605, 179, 34, 'fade'), p(678, 157, 35),
        p(751, 176, 36, 'moving', { range: 8, rate: 2.2 }),
        p(825, 157, 83, 'goal')
      ]
    }
  ];
  Meteor.levels = levels;
  Meteor.platformX = (p, time) => p.x + (p.kind === 'moving' ? Math.sin(time * p.rate) * p.range : 0);
})();
