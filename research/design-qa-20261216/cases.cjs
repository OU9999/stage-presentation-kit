'use strict';
// This answer key is consumed by the experiment only, never by the checker.
// The original, damaged, and repaired cases use the same file and browser entry.
const base = [
  ['type.size', 'action', '.action header p{font-size:9px!important}'],
  ['type.break', 'action', '.action br{display:none}'],
  ['type.space', 'poster', '.bill{word-spacing:-.18em}'],
  ['layout.lead', 'quote', '.quote h1{font-size:6cqw}'],
  ['layout.overlap', 'quote', '.quote blockquote{transform:translateY(-5cqw)}'],
  ['layout.align', 'statement', '.statement h1{transform:translateX(5cqw)}'],
  ['color.topic', 'topics', '.topics li:first-child span{background:#9066ff!important}'],
  ['color.palette', 'metric', '.metric .figure{color:#eb1d78!important}'],
  ['face.anchor', 'statement', '.crowd svg:first-child{transform:translateX(4cqw)}', 'base', true],
  ['chart.value', 'magnitude', 'swap-value'],
  ['chart.scale', 'magnitude', '.plot .bar:first-child{height:6%!important}'],
  ['chart.gap', 'trend', '.series .bound.ceiling{right:calc(100% + 4cqw)}'],
  ['graph.contact', 'process', '[data-edge-id]:first-of-type{transform:translateY(6cqw)}'],
  ['graph.event', 'process', '[data-node-id="node-1"] ellipse{rx:46px;ry:46px}'],
  ['graph.attach', 'process', '[data-observe-id="main-0"]{transform:translateX(8cqw)}'],
  ['motion.phase', 'paired', '[data-phase="before"] .point.after{visibility:visible!important}', 'before'],
  ['motion.anchor', 'paired', '[data-phase="before"] .rail{transform:translateX(5cqw)}', 'before'],
  [
    'motion.reduced',
    'action',
    '@media(prefers-reduced-motion: reduce){.action header p{display:none}}',
    'reduced',
  ],
];
// Different edits on a manuscript written only after locking the checker.
const fresh = [
  ['type.break', 'quote', '.quote br{display:none}'],
  ['layout.align', 'topics', '.topics h1{transform:translateX(-4cqw)}'],
  ['color.palette', 'action', '.action strong{color:#df2499!important}'],
  ['chart.scale', 'magnitude', '.plot .bar:last-child{height:4%!important}'],
  ['graph.contact', 'process', '[data-edge-id]:last-of-type{transform:translateY(-7cqw)}'],
  ['motion.phase', 'paired', '[data-phase="axes"] .point.before{visibility:visible!important}', 'axes'],
];
module.exports = { base, fresh };
