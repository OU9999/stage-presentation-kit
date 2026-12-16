'use strict';
function drift(a, b) {
  const x = a.flat(),
    y = b.flat();
  if (x.length !== y.length) return null;
  return Math.max(0, ...x.map((v, i) => Math.abs(v - y[i])));
}
function checkMotion({ s, obs, style, deck, check }) {
  const steps = obs.states.filter((f) => f.n === s.n),
    end = s.settled;
  const tol = style.positionTolerance * s.width;
  for (const frame of steps) {
    const step = frame.step;
    if (step.startsWith('intro-')) {
      const { at, tone, eyes } = style.intro[+step.slice(6)];
      const [f] = frame.faces;
      check(
        'motion.intro',
        frame.faces.length === 1 &&
          f[0] === at &&
          f[1] === tone &&
          f[2] === eyes &&
          f[3] / s.width > 0.08 &&
          f[3] / s.width < 0.09,
        frame.faces,
        [at, tone, eyes],
        s.area,
        step,
      );
    } else if (step === 'reduced') {
      check(
        'motion.reduced',
        !frame.intro && !frame.active && frame.text === end.text && frame.points.every(Boolean),
        [frame.text, frame.active, frame.intro],
        [end.text, 0, false],
        s.area,
        step,
      );
    } else {
      const delta = drift(frame.coords, end.coords);
      const moved = frame.coords.find(
        (b, i) => end.coords[i] && b.some((v, j) => Math.abs(v - end.coords[i][j]) > tol),
      );
      const location = moved
        ? [moved[0], moved[1] - 8, moved[0] + moved[2], moved[1] + moved[3] + 8]
        : s.area;
      check('motion.anchor', delta !== null && delta <= tol, delta, tol, location, step);
      if (['axes', 'before', 'both'].includes(step)) {
        const expected = end.points.map((_, i) => step === 'both' || (step === 'before' && i % 2 === 0));
        check(
          'motion.phase',
          frame.phase === step && JSON.stringify(expected) === JSON.stringify(frame.points),
          frame.points,
          expected,
          s.chart.paired.flatMap((row) => row.points).find((p, i) => frame.points[i] !== expected[i])
            ?.value || s.area,
          step,
        );
      }
    }
  }
  if (s.n === 1)
    check(
      'motion.print',
      obs.print.controls === 0 && obs.print.stages === deck.scenes.length,
      obs.print,
      { stages: deck.scenes.length, controls: 0 },
      s.area,
      'print',
    );
}
module.exports = { checkMotion };
