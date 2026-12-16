'use strict';
const { drawing, palette } = require('../devday.cjs');

// Enlarge one bound point, not the whole path. Project both adjoining arrows
// back onto their new ports and keep the eyes native to the editable drawing.
function expressionAt(scene, nodeId, expression) {
  const {elements} = scene;
  const byId = id => elements.find(e=>e.id===id);
  const node = byId(nodeId), dot = byId('dot-'+nodeId), label = byId('name-'+nodeId);
  if (!node || !dot || !label || !['smile','look'].includes(expression)) throw new Error('도식의 얼굴과 접점을 확인하세요.');
  const cx = node.x+node.width/2, cy = node.y+node.height/2, radius = 43;
  const delta = radius - node.width/2;
  for (const shape of [dot,node]) Object.assign(shape,{x:cx-radius,y:cy-radius,width:2*radius,height:2*radius});
  label.y += (label.y>cy?1:-1)*delta;
  for (const binding of node.boundElements) {
    const edge = byId(binding.id);
    const start = edge.startBinding.elementId === nodeId;
    const [fx,fy] = (start?edge.startBinding:edge.endBinding).fixedPoint;
    if (fy!==0.5 || (fx!==0 && fx!==1)) throw new Error('얼굴은 수평으로 연결된 노드에만 둘 수 있습니다.');
    const dx = delta*(fx*2-1), length = edge.points.at(-1)[0];
    if (start) edge.x += dx;
    const scale = (length+(start?-dx:dx))/length;
    if (!(scale>0)) throw new Error('도식의 접점 간격이 부족합니다.');
    edge.points = edge.points.map(([x,y]) => [x*scale,y]);
    edge.width = Math.abs(length*scale);
  }
  for (const side of [-1,1]) {
    const smiling = expression==='smile';
    const size = smiling?16:14;
    const eye = {...dot,id:'eye-'+nodeId+'-'+(side<0?'left':'right'),seed:dot.seed+side,
      x:cx+side*17-size/2,y:cy-size/2,width:size,height:size,
      strokeColor:palette.canvas,backgroundColor:'transparent',strokeWidth:4};
    if (smiling) Object.assign(eye,{type:'line',y:cy+7,height:14,points:[[0,0],[8,-14],[16,0]],startArrowhead:null,endArrowhead:null});
    elements.splice(elements.indexOf(label),0,eye);
  }
}
function refine(bytes, mark) {
  const scene = JSON.parse(bytes);
  for (const element of scene.elements) {
    if (element.type === 'arrow') element.strokeWidth *= .84;
    if (element.type === 'text') {
      const size = Math.round(element.fontSize*.92);
      element.y += (element.height-size*element.lineHeight)/2;
      element.height = size*element.lineHeight;
      element.fontSize = size;
    }
  }
  if (mark) expressionAt(scene,mark.node,mark.expression);
  return drawing(scene);
}
// A topic number belongs to the presentation's outline, not the local
// position on a path. A connecting step can carry ink without a number.
function flow(bytes, stops) {
  const scene=JSON.parse(bytes);
  const byId=id=>scene.elements.find(e=>e.id===id);
  const hasTopics=stops.some(stop=>stop.number);
  if(scene.elements.filter(e=>e.id.startsWith('dot-')).length!==stops.length)
    throw new Error('과정에 선언한 지점 수가 표와 다릅니다.');
  for(const [i,{number,ink}] of stops.entries()) {
    const dot=byId('dot-'+i), digit=byId('number-'+i);
    const old=dot.backgroundColor, color=palette[ink];
    dot.strokeColor=dot.backgroundColor=color;
    for(const label of [byId('main-'+i),byId('detail-'+i)]) {
      if(label.strokeColor===old) label.strokeColor=color;
    }
    if(number) {
      digit.text=digit.originalText=String(number);
      continue;
    }
    scene.elements.splice(scene.elements.indexOf(digit),1);
    if(!hasTopics)continue;
    // Keep the label and the path centred on the same event. A smaller
    // connector separates an intermediate event from a numbered topic.
    const x=dot.x+dot.width/2, y=dot.y+dot.height/2, radius=20;
    for(const shape of [dot,byId('node-'+i)]){
      Object.assign(shape,{x:x-radius,y:y-radius,width:radius*2,height:radius*2});
    }
  }
  for(const edge of scene.elements.filter(e=>e.type==='arrow')){
    const start=byId(edge.startBinding.elementId),end=byId(edge.endBinding.elementId);
    const x=start.x+start.width, y=start.y+start.height/2, width=end.x-x;
    if(width<=0||end.y+end.height/2!==y)throw new Error('과정의 수평 접점을 확인하세요.');
    Object.assign(edge,{x,y,width,height:0,points:[[0,0],[width,0]]});
  }
  return drawing(scene);
}
function graphInks(bytes, inks) {
  const scene=JSON.parse(bytes);
  const marks=scene.elements.filter(e=>e.id.endsWith('-disc'));
  if(marks.length!==inks.length)throw new Error('관계도 지점 수와 배색 수가 다릅니다.');
  const exchange=new Map(marks.map((e,i)=>[e.backgroundColor,palette[inks[i]]]));
  for(const e of scene.elements)for(const field of ['strokeColor','backgroundColor']){
    if(exchange.has(e[field]))e[field]=exchange.get(e[field]);
  }
  return drawing(scene);
}
module.exports = {refine,flow,graphInks};
