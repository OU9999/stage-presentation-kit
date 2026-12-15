'use strict';

const { renderExcalidraw } = require('../../lib/excalidraw.cjs');
const { PERSONAL_PALETTE: c } = require('../../lib/personal-palette.cjs');

// Native, grouped text and shapes with bidirectional Excalidraw bindings.
// The diagram occupies the lower half of the same 1600×900 stage as the heading.
function sequence(title, { rows, kind, chosen }) {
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
  const y = 523, radius = process ? 53 : 14;
  const nodes = rows.map((row,i) => {
    const id = 'node-'+i, group = 'group-'+i;
    const x = 800 + (i-(rows.length-1)/2) * (rows.length === 3 ? 490 : 355);
    const active = chosen === i;
    const color = active ? c.action : c.muted;
    const node = add(id,'rectangle',x-radius,y-radius,radius*2,radius*2,
      { customData:{ stage:{ nodeId:id } } },group);
    add('dot-'+i,'ellipse',node.x,node.y,node.width,node.height,{
      strokeColor:color, strokeWidth:active ? 4 : 2,
      backgroundColor:process ? c.canvas : color
    },group);
    if (process) label('number-'+i,x,y,String(i+1),42,active ? c.action : c.ink,group);
    else if (active) add('rim-'+i,'ellipse',x-24,y-24,48,48,{strokeColor:color},group);
    label('main-'+i,x,process ? 658 : 416,row.pair[0],process ? 48 : 41,active ? c.action : c.ink,group);
    label('detail-'+i,x,process ? 728 : 619,row.pair[1],process ? 34 : 44,
      process ? c.muted : active ? c.action : c.ink,group);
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
  const bytes = Buffer.from(JSON.stringify({
    type:'excalidraw', version:2, source:'https://excalidraw.com', elements,
    appState:{ viewBackgroundColor:c.canvas }, files:{}
  },null,2)+'\n');
  return { bytes, svg:renderExcalidraw(bytes) };
}

module.exports = { sequence };
