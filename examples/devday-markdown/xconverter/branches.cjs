'use strict';

const { drawing, palette:c } = require('../devday.cjs');
const { colorRoles } = require('../color-roles.cjs');
const colors = colorRoles(require('./roles.json'));
const { table, plain } = require('../visuals.cjs');

// The published figure and the editable file share coordinates and bindings.
function branches(slide) {
  const data = table(slide.blocks[0]) || table(slide.blocks[0],3);
  const rows = data?.rows.map(r=>r.pair);
  const copies = data?.headers.join('/') === '출발점/새 복사본';
  const main = 'develop';
  if (copies ? rows.length!==4 || rows.some(([from],i)=>from!==(i ? rows[i-1][1] : main))
    : data?.headers.join('/')!=='작업 브랜치/요청/반영' || rows.length!==3 ||
      rows.some(([,request,result])=>request!=='PR'||result!==main+'에 병합')) {
    throw new Error('복사본의 출발점 또는 작업별 PR과 병합 대상을 확인하세요.');
  }
  const elements = [];
  function add(id,type,x,y,width,height,extra,group) {
    const n = elements.length+1;
    const e = {id,type,x,y,width,height,angle:0,fillStyle:'solid',strokeStyle:'solid',
      strokeWidth:2,strokeColor:'transparent',backgroundColor:'transparent',roughness:0,
      opacity:100,groupIds:group?[group]:[],frameId:null,roundness:null,seed:1009*n,
      version:1,versionNonce:10007*n,isDeleted:false,boundElements:[],updated:1,
      link:null,locked:false,...extra};
    elements.push(e);
    return e;
  }
  const description = rows.map(row=>row.join(' → ')).join('. ');
  add('sheet','rectangle',0,0,1600,900,{locked:true,backgroundColor:c.canvas,
    customData:{stage:{canvas:true,title:plain(slide.heading),description}}});
  function label(id,x,y,value,size,ink,group,width=270) {
    add(id,'text',x-width/2,y-size*.625,width,size*1.25,{
      strokeColor:ink,text:value,originalText:value,fontFamily:2,fontSize:size,lineHeight:1.25,
      textAlign:'center',verticalAlign:'top',autoResize:false,containerId:null,
      customData:{stage:{observeId:id}}
    },group);
  }
  function point(id,x,y,value,role,{below=false,repeat=false}={}) {
    const ink = role ? colors.paint(role) : c.muted;
    const group = 'group-'+id;
    const r = repeat ? 10 : role==='copy' ? 14 : 17;
    const e = add(id,'rectangle',x-r,y-r,2*r,2*r,{customData:{stage:{nodeId:id}}},group);
    if (role) {
      add('dot-'+id,'ellipse',e.x,e.y,e.width,e.height,{strokeColor:ink,strokeWidth:2,backgroundColor:ink},group);
      label('name-'+id,x,y+(below?64:-64),value,43,repeat?c.muted:role==='copy'?c.ink:ink,group);
    } else {
      label('name-'+id,x-164,y-62,value,38,c.muted,group,430);
    }
    return {id,e,x,y,r};
  }
  function edge(from,to,shape,focus) {
    const down = shape==='open', up = shape==='merge', base = shape==='base';
    const id = from.id+'-to-'+to.id;
    const depart = down ? Math.round(from.r*.53) : 0;
    const arrive = up ? -Math.round(to.r*.53) : 0;
    const x = from.x+(down?depart:from.r), y = from.y+(down?from.r-2:0);
    const dx = to.x+(up?arrive:-to.r)-x, dy = to.y+(up?to.r-2:0)-y;
    // The staggered ports keep a PR arrow distinct from the next branch.
    const points = [[0,0]];
    if (down || up) {
      for (let i=1;i<=22;i++) {
        const angle = i*Math.PI/52;
        const a = Math.sin(angle), b = 1-Math.cos(angle);
        points.push([dx*(up?a:b),dy*(up?b:a)]);
      }
    } else if (!base) {
      for (let i=1;i<=12;i++) {
        const t=i/15;
        points.push([dx*t,dy*t*t*(3-2*t)]);
      }
    }
    points.push([dx,dy]);
    const bind = (node,side,offset)=>({elementId:node.id,focus:0,gap:0,mode:'inside',
      fixedPoint:offset ? [.5+offset/(2*node.r),1-1/node.r] : [side,.5]});
    add(id,'arrow',x,y,dx,Math.abs(dy),{
      points,strokeColor:focus?colors.paint(focus):base?colors.paint('original'):c.muted,
      strokeWidth:focus?4:base?2.8:2.5,
      startArrowhead:null,endArrowhead:base?null:'arrow',
      startBinding:bind(from,1,depart),endBinding:bind(to,0,arrive),
      customData:{stage:{edgeId:id,from:from.id,to:to.id,fromPort:down?'south':'east',toPort:up?'south':'west'}}
    });
    for (const p of [from,to]) p.e.boundElements.push({type:'arrow',id});
  }
  let start = point('main',170,334,main,'original');
  // A transparent anchor ends the main line directly over the final example.
  if (copies) edge(start,point('unchanged',1430+17,334,'복사본 수정 미반영',null),'base');
  rows.forEach(([name,request,result],i)=>{
    if (copies) {
      const next = point('copy-'+i,start.x+315,start.y+66,request,'copy',{below:true});
      edge(start,next,'copy');
      start = next;
    } else {
      const work = point('work-'+i,start.x+210,565,name,'copy',{below:true,repeat:i>1});
      const next = point('merged-'+i,start.x+420,334,result.split(' ').at(-1),'merged',{repeat:i>0});
      edge(start,next,'base');
      // The first completed branch and the next departure form one example.
      edge(start,work,'open',i===1?'copy':null);
      edge(work,next,'merge',i===0?'request':null);
      label('request-'+i,next.x-86,444,request,40,i===0?colors.paint('request'):c.muted,undefined,94);
      start = next;
    }
  });
  const file = drawing({type:'excalidraw',version:2,source:'https://excalidraw.com',elements,appState:{},files:{}});
  return {...file,caption:copies?'copies':'returns'};
}
module.exports = { branches, colors };
