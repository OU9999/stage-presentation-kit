'use strict';

// Units are relative to a 112-unit disc. Pose is independent of the fill.
const colors = Object.freeze({
  blue:'#006aff', dark:'#262626', purple:'#924ef8',
  green:'#00ab44', white:'#e0e0e0', orange:'#f26d00'
});
const shapes = {
  closed:'M-12.5 0H12.5',
  round:'M0 -12a11 12 0 1 0 .01 0Z',
  happy:'M-12.7 11.6L-3 -11.7H3L12.7 11.6H7.2L0 -6.3L-7.2 11.6Z',
  cross:'M-14 0H14M0 -14V14',
  star:'M-9.5 0H9.5M-4.75 -8.5L4.75 8.5M-4.75 8.5L4.75 -8.5',
  pinch:'M-12 -12L12 -2.4V2.4L-12 12V6.8L5 0L-12 -6.8Z'
};
const poses = {
  squeeze:['pinch','pinch',5,10,-7,26],
  smile:['happy','happy',-9,-9,5,25],
  wink:['round','pinch',-14,8.5,14,24],
  plus:['cross','cross',-8,6,8,26],
  stars:['star','star',-1,1,1,28],
  rest:['closed','closed',-1,0,0,28],
  look:['round','round',-12,7,12,25]
};
// Time in ms from the first visible face, derived from the two session samples.
// The final character opens its eyes while the fill stays in place.
const intro = [
  [0, 'blue','squeeze',0,0], [1000,'dark','smile',0,-7],
  [1350,'purple','wink',0,16], [1700,'green','plus',0,6],
  [2000,'white','stars',0,0.5], [2350,'orange','rest',-1,0],
  [2800,'orange','look',-9,-1]
];

function face(tone, expression) {
  if (!Object.hasOwn(colors,tone) || !Object.hasOwn(poses,expression)) throw new Error('지원하지 않는 얼굴색 또는 표정');
  const [l,r,x,y,angle,gap] = poses[expression];
  // A flat terminal stays level in local coordinates even when the head tilts.
  const eye = (shape,side) => '<path d="'+shapes[shape]+'" '+
    (shape==='happy'||shape==='pinch'?'fill="'+(tone==='dark'?'white':'black')+'" stroke="none" ':'')+
    'transform="translate('+side*gap+' 0) scale('+(-side)+' 1)"/>';
  return '<svg class="face" data-face="'+tone+'" data-eyes="'+expression+'" viewBox="0 0 112 112" aria-hidden="true">'+
    '<circle cx="56" cy="56" r="56" fill="'+colors[tone]+'"/>'+
    '<g transform="translate('+(56+x)+' '+(56+y)+') rotate('+angle+')" stroke="'+(tone==='dark'?'white':'black')+
    '" stroke-width="'+(expression==='stars'?3.8:expression==='rest'?4.35:5)+'" stroke-linejoin="bevel" fill="none">'+
    eye(l,-1)+eye(r,1)+'</g></svg>';
}
function opening() {
  return '<div class="opening" hidden aria-hidden="true">'+intro.map(([at,tone,expression,x,y])=>
    '<div data-at="'+at+'" style="transform:translate('+x/112*100+'%,'+y/112*100+'%)">'+face(tone,expression)+'</div>'
  ).join('')+'</div>';
}
function crowd(cast=intro.slice(0,6).map(([,tone,expression])=>({tone,expression}))) {
  if(!Array.isArray(cast)||cast.length!==6) throw new Error('질문 가장자리의 얼굴 여섯 개를 지정하세요.');
  return '<div class="crowd" aria-hidden="true">'+cast.map(({tone,expression})=>face(tone,expression)).join('')+'</div>';
}
module.exports = {colors,face,opening,crowd,intro};
