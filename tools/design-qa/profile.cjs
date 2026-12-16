'use strict';
// Keep reference values independent from the shipped CSS and face renderer.
// See docs/design-qa.md for the measured examples and tolerances.
const devday = {
  id: 'devday-2026',
  roles:
    'statement poster speaker topics summary duo action cover comparison process timeline graph metric trend paired share magnitude chart matrix photo quote code document welcome terms steps copies returns start finish'.split(
      ' ',
    ),
  screens: [
    [1280, 720, 'stage'],
    [1920, 1080, 'stage'],
    [390, 844, 'read'],
    [1440, 1000, 'read'],
  ],
  minBody: { stage: 0.018, read: 14, caption: 0.014 },
  minWordGap: 0.075,
  minAxisGap: 0.004,
  positionTolerance: 0.0015,
  minSizeRatio: 1.25,
  eventMax: 0.65,
  centerTolerance: 0.012,
  readableWidth: 0.92,
  centerRoles: ['statement', 'topics', 'summary', 'action', 'quote', 'terms', 'duo', 'metric'],
  leaderRoles: ['action', 'metric', 'quote', 'start', 'finish'],
  fixedRoles: ['paired', 'trend', 'copies', 'returns'],
  tones: { blue: '#319cff', green: '#5eb771', orange: '#ff793c', purple: '#9066ff', neutral: '#acacb1' },
  defaults: ['blue', 'green', 'purple', 'orange'],
  discs: {
    blue: '#006aff',
    dark: '#262626',
    purple: '#924ef8',
    green: '#00ab44',
    white: '#e0e0e0',
    orange: '#f26d00',
  },
  neutral: ['#000000', '#ffffff', '#232326', '#45454b', '#0085e7'],
  intro: [
    [0, 'blue', 'squeeze', 500],
    [1000, 'dark', 'smile', 1140],
    [1350, 'purple', 'wink', 1550],
    [1700, 'green', 'plus', 1850],
    [2000, 'white', 'stars', 2150],
    [2350, 'orange', 'rest', 2500],
    [2800, 'orange', 'look', 2870],
  ].map(([at, tone, eyes, sample]) => ({ at, tone, eyes, sample })),
};
module.exports = { devday };
