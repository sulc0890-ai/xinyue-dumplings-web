
(() => {
 const $=(s)=>document.querySelector(s), $$=(s)=>Array.from(document.querySelectorAll(s));
 const nav=$('#nav'), toggle=$('#navtoggle');
 toggle.hidden=false;
 function navOpen(open){nav.dataset.open=String(open);toggle.setAttribute('aria-expanded',String(open));toggle.textContent=open?'關閉':'選單'}
 toggle.addEventListener('click',()=>navOpen(toggle.getAttribute('aria-expanded')!=='true'));
 nav.querySelectorAll('a').forEach(a=>a.addEventListener('click',()=>{if(toggle.getAttribute('aria-expanded')==='true'){navOpen(false);toggle.focus()}}));
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&nav.dataset.open==='true'){navOpen(false);toggle.focus()}});
 window.matchMedia('(min-width:731px)').addEventListener('change',()=>navOpen(false));
 const pictureFor=id=>document.getElementById(id+'-flavor').closest('.dish').querySelector('.dish-shot img');
 const data={
  chicken:{name:'雞毛餃子',taste:'清鮮・豆甜',ingredients:'農家跑山雞 × 毛豆',description:'細嫩的跑山雞肉與整顆台灣毛豆，各有各的口感，也都是含蛋白質的食材。至於雞毛？一根也沒有。',pair:'餐桌提案｜先吃原味，再配清湯或燙青菜。'},
  beef:{name:'麻牛餃子',taste:'川麻・肉香',ingredients:'特製麻辣滷汁 × 牛腩',description:'牛腩泡過大粒辛料熬的麻辣滷汁，剁成細餡仍吃得到肉香。花椒的麻後到，夠勁，但不跟肉搶戲。',pair:'餐桌提案｜配清脆小黃瓜，讓麻香與清脆互相襯托。'},
  pork:{name:'酸寶餃子',taste:'酸爽・多汁',ingredients:'東北大酸白菜 × 豬後腿肉',description:'空運來的東北大酸白菜，天然發酵的酸爽直接入餡。豬後腿肉三分肥、七分瘦，汁多餡滿，到最後還有酸香。',pair:'餐桌提案｜和家常熱炒同桌，吃一顆，換個口味。'}
 };
 const dialog=$('#dish-dialog');
 let last=null;
 const motionMedia=window.matchMedia('(prefers-reduced-motion: reduce)');
 let paused=motionMedia.matches;
 const bp=$('#blueprint'), replay=$('#explode-replay'), partButtons=$$('.part[data-layer]');
 function motionState(){replay.hidden=paused}
 motionState();
 motionMedia.addEventListener('change',()=>{paused=motionMedia.matches;motionState()});
 function playExplode(){
   if(paused)return;
   bp.classList.remove('x-play');void bp.offsetWidth;bp.classList.add('x-play');
   clearTimeout(playExplode.timer);playExplode.timer=setTimeout(()=>bp.classList.remove('x-play'),1300);
 }
 function choosePart(name){
  bp.dataset.layer=name;
  partButtons.forEach(el=>el.setAttribute('aria-pressed',String(el.dataset.layer===name)));
 }
 function showDiagram(){
   const r=bp.querySelector('svg').getBoundingClientRect();
   if(r.top<75 || r.bottom>window.innerHeight-24)bp.querySelector('svg').scrollIntoView({block:'center',behavior:paused?'auto':'smooth'});
 }
 const layerCycle=['skin','filling','juice'];
 let layerTimer, layerKickoff, diagramShown=false;
 function clearDiagramCycle(){clearInterval(layerTimer);clearTimeout(layerKickoff)}
 function startDiagramCycle(delay=0){
  clearDiagramCycle();
  if(paused || !diagramShown)return;
  const tick=()=>{const i=layerCycle.indexOf(bp.dataset.layer);choosePart(layerCycle[(i+1)%layerCycle.length])};
  layerKickoff=setTimeout(()=>{tick();layerTimer=setInterval(tick,3500)},delay);
 }
 motionMedia.addEventListener('change',()=>{if(paused){clearDiagramCycle();choosePart('all')}else startDiagramCycle()});
 function flipPart(layer){choosePart(bp.dataset.layer===layer?'all':layer);startDiagramCycle(3500)}
 
 replay.addEventListener('click',()=>{choosePart('all');showDiagram();playExplode();startDiagramCycle(1400)});
 partButtons.forEach(b=>b.addEventListener('click',()=>{flipPart(b.dataset.layer);if(window.matchMedia('(max-width:730px)').matches)showDiagram()}));
 [['skin','.x-skin'],['filling','.x-filling'],['juice','.x-juice']].forEach(([layer,selector])=>{
   const item=bp.querySelector(selector);
   item.querySelectorAll('.x-number, text, .x-point').forEach(h=>h.addEventListener('click',()=>flipPart(layer)));
 });
 if('IntersectionObserver' in window){
  const io=new IntersectionObserver((items)=>items.forEach(entry=>{
   if(!entry.isIntersecting)return;
   if(entry.target===bp){diagramShown=true;playExplode();startDiagramCycle(1400)}
   else if(!paused)entry.target.classList.add('in-view');
   io.unobserve(entry.target);
  }),{threshold:.19});
  $$('.reveal').forEach(e=>io.observe(e));io.observe(bp);
 }else{diagramShown=true;startDiagramCycle(1400)}

 if(typeof dialog.showModal==='function'){
  $$('.detail').forEach(b=>{b.hidden=false;b.addEventListener('click',()=>{
   last=b;const id=b.dataset.dish,d=data[id],photo=pictureFor(id);
   $('#dtaste').textContent=d.taste;$('#dname').textContent=d.name;$('#ding').textContent=d.ingredients;
   $('#ddescription').textContent=d.description;$('#dpair').textContent=d.pair;
   $('#dimage').src=photo.getAttribute('src');$('#dimage').alt=photo.alt;
   dialog.showModal();document.documentElement.style.overflow='hidden';
  })});
  $('.d-close').addEventListener('click',()=>dialog.close());
  dialog.addEventListener('click',e=>{if(e.target!==dialog)return;const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close()});
  dialog.addEventListener('close',()=>{document.documentElement.style.overflow='';last?.focus()});
 }
 const tabList=$('.tabs'), tabs=$$('.tabs [role="tab"]'), tableSection=$('#table');
 const tableDelay=5000;
 let tableActive=0, tableVisible=false, tableTimer;
 function scheduleTable(){
  clearTimeout(tableTimer);
  if(!tableVisible || paused || document.hidden || dialog.open || tableSection.querySelector('.plate-panel:focus-within'))return;
  tableTimer=setTimeout(()=>{
   if(dialog.open || tableSection.querySelector('.plate-panel:focus-within'))return;
   select((tableActive+1)%tabs.length,false);
  },tableDelay);
 }
 tabList.hidden=false;
 function select(index,move){
  tableActive=index;
  tabs.forEach((el,i)=>{
   const on=i===index, panel=document.getElementById(el.getAttribute('aria-controls'));
   el.setAttribute('aria-selected',String(on));el.tabIndex=on?0:-1;
   panel.hidden=!on;panel.setAttribute('role','tabpanel');panel.tabIndex=0;
  });
  const id=tabs[index].id.slice(4), d=data[id], pic=$('#table-photo'), photo=pictureFor(id);
  pic.src=photo.getAttribute('src');pic.alt=photo.alt;$('#table-caption').textContent=d.name+'｜'+d.taste;
  if(move)tabs[index].focus();
  if(!paused){const targets=[document.getElementById(tabs[index].getAttribute('aria-controls')), $('.table-figure')];targets.forEach(el=>{el.classList.remove('swap');void el.offsetWidth;el.classList.add('swap')});}
  scheduleTable();
 }
 tabs.forEach((b,i)=>{b.addEventListener('click',()=>select(i,false));b.addEventListener('keydown',e=>{
  let n={ArrowLeft:(i+tabs.length-1)%tabs.length,ArrowRight:(i+1)%tabs.length,Home:0,End:tabs.length-1}[e.key];
  if(n!==undefined){e.preventDefault();select(n,true)}
 })});
 $$('[data-scene-pair]').forEach(link=>link.addEventListener('click',()=>{
   const index=tabs.findIndex(tab=>tab.id==='tab-'+link.dataset.scenePair);
   if(index>=0)select(index,false);
 }));
 select(0,false);
 if('IntersectionObserver' in window){
  new IntersectionObserver(([entry])=>{
   tableVisible=entry.isIntersecting;
   scheduleTable();
  },{rootMargin:'0px 0px -12% 0px',threshold:.19}).observe(tableSection);
 }else{tableVisible=true;scheduleTable()}
 tableSection.addEventListener('focusout',()=>queueMicrotask(scheduleTable));
 dialog.addEventListener('close',()=>queueMicrotask(scheduleTable));
 document.addEventListener('visibilitychange',scheduleTable);
 motionMedia.addEventListener('change',scheduleTable);
})();
