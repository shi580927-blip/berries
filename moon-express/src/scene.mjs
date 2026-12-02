import {NODES,PATHS} from './rules.mjs?v=1';
const edges=[[0,1],[1,2],[2,3],[3,4],[4,8],[2,5],[5,6],[6,7],[7,8],[8,9]];
const curves={'2-3':'M345 300 Q380 185 480 185','4-8':'M675 185 Q790 185 850 300','2-5':'M345 300 Q350 420 430 430','6-7':'M580 440 Q665 460 735 415','7-8':'M735 415 Q825 395 850 300'};
const line=(a,b)=>curves[a+'-'+b]||`M${NODES[a].x} ${NODES[a].y} L${NODES[b].x} ${NODES[b].y}`;
export function sceneHTML(){
 const trees=Array.from({length:25},(_,i)=>{const x=20+(i*137)%1050,y=i%2?115+(i*47)%55:505+(i*13)%45,scale=.65+(i%4)*.13;return `<g transform="translate(${x} ${y}) scale(${scale})"><path d="M0 0 L-29 0 L-13-25 L-22-25 L0-66 L22-25 L13-25 L29 0Z" fill="${i%2?'#245650':'#193f43'}"/><path d="M0 1V14" stroke="#5d4c38" stroke-width="6"/></g>`;}).join('');
 return `<svg id="scene" viewBox="0 80 1080 480" role="img" aria-label="Железная дорога: развилка, мост, туманный брод и станция рассвета"><defs><linearGradient id="ground" x2="0" y2="1"><stop stop-color="#24505b"/><stop offset="1" stop-color="#173f43"/></linearGradient><linearGradient id="water" x2="1" y2="1"><stop stop-color="#65b4bb"/><stop offset="1" stop-color="#2b718a"/></linearGradient><radialGradient id="sun"><stop stop-color="#ffde8d"/><stop offset="1" stop-color="#e4a95c00"/></radialGradient><linearGradient id="trainPaint" x2="0" y2="1"><stop stop-color="#448c86"/><stop offset="1" stop-color="#1c565e"/></linearGradient></defs>
 <rect y="80" width="1080" height="480" rx="25" fill="url(#ground)"/><path d="M0 220Q210 50 370 180T720 155T1080 210V80H0Z" fill="#153743"/>
 <g id="sunrise" opacity="0"><rect x="780" y="80" width="300" height="400" fill="url(#sun)"/><circle cx="1010" cy="225" r="58" fill="#ffce79" opacity=".8"/></g>
 <circle cx="100" cy="148" r="32" fill="#fbe3ad"/><circle cx="112" cy="139" r="28" fill="#204a54"/>
 <path d="M550 80C480 140 590 225 535 290S505 410 555 560" fill="none" stroke="#153a46" stroke-width="81"/><path d="M550 80C480 140 590 225 535 290S505 410 555 560" fill="none" stroke="url(#water)" stroke-width="61"/>
 <path d="M550 103Q510 145 552 205M540 278Q509 320 532 367M539 460L554 493" fill="none" stroke="#b4e8d2" stroke-width="3" opacity=".3"/>
 ${trees}
 <g id="rails">${edges.map(([a,b])=>`<g class="rail-edge" data-edge="${a}-${b}"><path d="${line(a,b)}" fill="none" stroke="#483c35" stroke-width="25" stroke-linecap="round"/><path d="${line(a,b)}" fill="none" stroke="#947455" stroke-width="23" stroke-dasharray="3 12"/><path class="rail-light" d="${line(a,b)}" fill="none" stroke="#c2c8a9" stroke-width="9"/><path d="${line(a,b)}" fill="none" stroke="#374c45" stroke-width="5"/></g>`).join('')}</g>
 <g id="bridge-gap"><path d="M509 173L568 204M509 204L568 173" stroke="#9f784d" stroke-width="7"/><path d="M505 163V209M574 163V209" stroke="#ceb281" stroke-width="7"/></g>
 <g id="bridge-deck" opacity="0">${Array.from({length:8},(_,i)=>`<rect class="bridge-plank" x="${507+i*8}" y="168" width="7" height="34" rx="2" fill="${i%2?'#dbbb82':'#b28b58'}"/>`).join('')}<path d="M505 166H573M505 204H573" stroke="#ffe2a6" stroke-width="3"/></g>
 <g fill="#a0ae9e" stroke="#344e52" stroke-width="3">${[0,1,2,3,4].map(i=>`<ellipse cx="${515+i*10}" cy="${433+i%2*4}" rx="9" ry="13"/>`).join('')}</g>
 <g id="fog" fill="#c7d7e4" opacity=".48"><ellipse cx="675" cy="414" rx="76" ry="16"/><ellipse cx="710" cy="390" rx="55" ry="14"/><ellipse cx="625" cy="400" rx="51" ry="11"/></g>
 <g id="parcel-on-ground" transform="translate(670 135)"><rect x="-19" y="-12" width="38" height="30" rx="4" fill="#b8864f" stroke="#f3d09a" stroke-width="2"/><path d="M-19 2H19M0-12V18" stroke="#f6dc9e" stroke-width="4"/><circle r="5" cy="3" fill="#957ca9"/></g>
 <image id="snail-on-ground" href="../moon-mail/assets/snail.webp" x="538" y="349" width="87" height="87"/>
 <g transform="translate(850 253)"><path d="M0 8V45" stroke="#c7ad7a" stroke-width="7"/><rect x="-13" y="-21" width="26" height="38" rx="8" fill="#263a40" stroke="#dfc18d" stroke-width="3"/><circle id="signal-light" cy="-4" r="8" fill="#db786d"/></g>
 <g transform="translate(1004 260)"><rect x="-34" y="-35" width="68" height="69" rx="7" fill="#e2c697"/><path d="M-47-35L0-69L47-35Z" fill="#49776c" stroke="#c4a66e" stroke-width="3"/><rect x="-11" y="-5" width="22" height="39" rx="10" fill="#f5b96a"/><circle cy="-40" r="10" fill="#ffdda0"/></g>
 <g class="map-labels">${Object.entries(NODES).filter(([id])=>![0,1,9].includes(Number(id))).map(([id,n])=>`<text class="node-label" x="${n.x}" y="${n.y+(Number(id)>4&&Number(id)<8?50:60)}" text-anchor="middle">${n.name}</text>`).join('')}<text class="node-label" x="1005" y="346" text-anchor="middle">Рассвет</text></g>
 <g id="train" transform="translate(85 300)" aria-label="Почтовый поезд"><g id="snail-passenger" display="none"><image href="../moon-mail/assets/snail.webp" x="-73" y="-65" width="47" height="47"/></g><g class="train-body">
 <path d="M-91 0H43" stroke="#c8ae7a" stroke-width="7"/><rect x="-86" y="-30" width="50" height="29" rx="5" fill="#967348" stroke="#dfbc7d" stroke-width="3"/><path d="M-74-29V-1M-51-29V-1" stroke="#d7b783" stroke-width="3"/>
 <rect x="-28" y="-46" width="35" height="44" rx="5" fill="url(#trainPaint)" stroke="#f1ca83" stroke-width="3"/><rect x="-23" y="-41" width="23" height="22" rx="5" fill="#fbd58b"/><path d="M-35-48H13" stroke="#e1bd7b" stroke-width="7" stroke-linecap="round"/>
 <rect x="-6" y="-30" width="46" height="29" rx="12" fill="url(#trainPaint)" stroke="#e9c27f" stroke-width="3"/><path d="M25-31V-46H38V-31" fill="#426f68" stroke="#e0b879" stroke-width="3"/><circle cx="41" cy="-16" r="7" fill="#fff1b1"/><path d="M37-2L52 7H31Z" fill="#cf9d5a"/>
 ${[-74,-49,-20,17].map(x=>`<g transform="translate(${x} 3)"><g class="wheel"><circle r="10" fill="#23383d" stroke="#c6a567" stroke-width="3"/><path d="M-7 0H7M0-7V7" stroke="#bc995c" stroke-width="2"/></g></g>`).join('')}
 <g class="smoke" fill="#d5e0d4" opacity=".55"><circle cx="30" cy="-55" r="7"/><circle cx="23" cy="-70" r="10"/><circle cx="10" cy="-85" r="14"/></g></g></g>
 <g id="storm" opacity=".1" fill="#9389ac"><ellipse cx="882" cy="122" rx="115" ry="29"/><ellipse cx="949" cy="108" rx="83" ry="30"/><ellipse cx="829" cy="107" rx="60" ry="24"/></g>
 </svg>`;
}
export function updateScene(container,state){
 const svg=container.querySelector('#scene');if(!svg)return;
 const path=PATHS[state.route]||[0,1,2],at=path.indexOf(state.pos);
 for(const el of svg.querySelectorAll('[data-edge]')){const [a,b]=el.dataset.edge.split('-').map(Number),index=path.indexOf(a),selected=index>=0&&path[index+1]===b;el.classList.toggle('chosen',selected);el.classList.toggle('passed',selected&&index<at);}
 svg.querySelector('#bridge-deck').setAttribute('opacity',state.bridge?'1':'0');svg.querySelector('#bridge-gap').setAttribute('opacity',state.bridge?'0':'1');
 svg.querySelector('#signal-light').setAttribute('fill',state.signal?'#b5ebad':'#df7f70');
 svg.querySelector('#parcel-on-ground').setAttribute('display',state.parcel?'none':'inline');svg.querySelector('#snail-on-ground').setAttribute('display',state.snail?'none':'inline');svg.querySelector('#snail-passenger').setAttribute('display',state.snail?'inline':'none');
 svg.querySelector('#sunrise').setAttribute('opacity',state.status==='won'?'1':'0');svg.querySelector('#storm').setAttribute('opacity',state.status==='won'?'0':String(.1+state.turn/state.deadline*.55));
 svg.dataset.position=String(state.pos);svg.dataset.route=state.route||'';svg.dataset.bridge=String(state.bridge);svg.dataset.signal=String(state.signal);
}
export async function travel(container,from,to,reduced=false){
 const svg=container.querySelector('#scene'),train=svg?.querySelector('#train');if(!train)return;
 const a=NODES[from],b=NODES[to],fromTransform=`translate(${a.x}px,${a.y}px)`,toTransform=`translate(${b.x}px,${b.y}px)`;
 const path=svg.querySelector(`[data-edge="${from}-${to}"] .rail-light`);const frames=[];
 if(path){const length=path.getTotalLength();for(let i=0;i<=12;i++){const p=path.getPointAtLength(length*i/12);frames.push({transform:`translate(${p.x}px,${p.y}px)`});}}
 else frames.push({transform:fromTransform},{transform:toTransform});
 train.classList.add('travelling');
 if(!reduced){const anim=train.animate(frames,{duration:700,easing:'ease-in-out'});await anim.finished.catch(()=>{});}
 train.setAttribute('transform',`translate(${b.x} ${b.y})`);train.classList.remove('travelling');
}
export function positionTrain(container,pos){const n=NODES[pos];container.querySelector('#train')?.setAttribute('transform',`translate(${n.x} ${n.y})`);}
