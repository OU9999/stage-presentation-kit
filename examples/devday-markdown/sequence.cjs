'use strict';

const { renderExcalidraw } = require('../../lib/excalidraw.cjs');
const { PERSONAL_PALETTE } = require('../../lib/personal-palette.cjs');
const devday = require('./devday.cjs');

// Native, grouped text and shapes with bidirectional Excalidraw bindings.
// The diagram occupies the lower half of the same 1600×900 stage as the heading.
function sequence(title, { rows, kind, chosen }, style = 'personal') {
  const themed = style === 'devday';
  const c = themed ? devday.palette : PERSONAL_PALETTE;
  const process = kind === 'process';
  const elements = [];
  function add(id, type, x, y, width, height, attrs, group) {
    const n = elements.length + 1;
    const item = {
      id, type, x, y, width, height, angle:0, fillStyle:'solid', strokeStyle:'solid',
      strokeWidth:2, strokeColor:'transparent', backgroundColor:'transparent', roughness:0,
      opacity:100, groupIds:group ? [group] : [], frameId:null, roundness:null, seed:1009*n,
      version:1, versionNonce:10007*n, isDeleted:false, boundElements:[], updated:1,
      link:null, locked:false, ...attrs
    };
    elements.push(item);
    return item;
  }
  const description = rows.map(r => r.pair.join(' · ')).join(process ? ' → ' : ', ');
  add('sheet','rectangle',0,0,1600,900,{ locked:true,backgroundColor:c.canvas,
    customData:{ stage:{ canvas:true,title,description } } });
  function label(id, x, y, value, size, color, group) {
    add(id,'text',x-180,y-size*.625,360,size*1.25,{
      strokeColor:color, text:value, originalText:value, fontFamily:2, fontSize:size,
      lineHeight:1.25, textAlign:'center', verticalAlign:'top', autoResize:false,
      containerId:null, customData:{ stage:{ observeId:id } }
    },group);
  }
  const y = themed && process ? 470 : 523;
  const processColors = [devday.palette.green, devday.palette.orange, devday.palette.purple, devday.palette.action];
  const nodes = rows.map((row,i) => {
    const id = 'node-'+i, group = 'group-'+i;
    const x = 800 + (i-(rows.length-1)/2) * (rows.length === 3 ? 490 : 355);
    const active = chosen === i;
    const color = themed && process ? processColors[i] : active ? c.action : c.muted;
    const radius = process ? (themed ? 46 : 53) : themed ? (active ? 21 : 12) : 14;
    const node = add(id,'rectangle',x-radius,y-radius,radius*2,radius*2,
      { customData:{ stage:{ nodeId:id } } },group);
    add('dot-'+i,'ellipse',node.x,node.y,node.width,node.height,{
      strokeColor:color, strokeWidth:active ? 4 : 2,
      backgroundColor:process && !themed ? c.canvas : color
    },group);
    if (process) label('number-'+i,x,y,String(i+1),themed ? 50 : 42,themed ? c.canvas : active ? c.action : c.ink,group);
    if (active && !process && !themed) {
      const r = radius + 10;
      add('rim-'+i,'ellipse',x-r,y-r,2*r,2*r,{strokeColor:color},group);
    }
    const [first, second] = row.bold;
    const primary = themed ? (first ? color : c.ink) : (active ? color : c.ink);
    const secondary = themed && second ? color : process ? c.muted : active && !themed ? c.action : c.ink;
    label('main-'+i,x,process ? (themed ? 598 : 658) : 416,row.pair[0],process ? 48 : 41,primary,group);
    label('detail-'+i,x,process ? (themed ? 667 : 728) : 619,row.pair[1],process ? 34 : 44,secondary,group);
    return node;
  });
  nodes.slice(1).forEach((to,i) => {
    const from = nodes[i], id = 'connection-'+i;
    const x = from.x+from.width, width = to.x-x;
    const binding = (node,side) => ({elementId:node.id,focus:0,gap:0,fixedPoint:[side,.5],mode:'inside'});
    add(id,'arrow',x,y,width,0,{
      points:[[0,0],[width,0]], strokeColor:c.muted, strokeWidth:2.5,
      startArrowhead:null,endArrowhead:process ? 'arrow' : null,
      startBinding:binding(from,1),endBinding:binding(to,0),
      customData:{ stage:{ edgeId:id,from:from.id,to:to.id,fromPort:'east',toPort:'west' } }
    });
    for (const node of [from,to]) node.boundElements.push({id,type:'arrow'});
  });
  const scene = {
    type:'excalidraw', version:2, source:'https://excalidraw.com', elements,
    appState:{ viewBackgroundColor:c.canvas }, files:{}
  };
  if (themed) return devday.drawing(scene);
  const bytes = Buffer.from(JSON.stringify(scene,null,2)+'\n');
  return { bytes, svg:renderExcalidraw(bytes) };
}

module.exports = { sequence };
