'use strict';
// Local status icon in the composer toolbar.
const ACIndicator = (() => {
let host, update;
function createIndicator(){
 host=document.createElement('div');host.id='autocontinue-lite-indicator';
 const root=host.attachShadow({mode:'closed'});
 root.innerHTML=`<style>:host{all:initial!important;position:static!important;flex:0 0 20px!important;margin:0 6px 0 0!important;width:20px!important;height:20px!important;display:inline-flex!important;align-items:center!important;justify-content:center!important;pointer-events:auto!important;contain:strict!important} :host([hidden]){display:none!important} span{display:grid;place-items:center;width:20px;height:20px}svg{width:20px;height:20px;display:block;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}.spin{animation:spin 1.5s linear infinite}@keyframes spin{to{transform:rotate(360deg)}}@media(prefers-reduced-motion:reduce){.spin{animation:none}}</style><span role="img" tabindex="0"></span>`;
 const state=root.querySelector('span');
 const paths={idle:'<circle cx="12" cy="12" r="9"/><path d="M10 8v8m4-8v8"/>',recovery:'<path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/><path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16"/><path d="M16 16h5v5"/>',run:'<path d="M17 2l4 4-4 4M3 11V9a3 3 0 0 1 3-3h15M7 22l-4-4 4-4m14-1v2a3 3 0 0 1-3 3H3"/>',wait:'<path d="M12 3a9 9 0 1 1-9 9"/>',timer:'<circle cx="12" cy="13" r="8"/><path d="M12 9v4l3 2M9 2h6"/>',done:'<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>',error:'<circle cx="12" cy="12" r="9"/><path d="M12 7v6m0 4h.01"/>'};
 let last='';
 function position(){
  const picker=document.querySelector('[data-composer-trailing-controls] [data-composer-model-picker]');
  if(!picker?.parentElement){host.remove();return;}
  if(host.parentNode!==picker.parentElement || host.nextElementSibling!==picker)picker.before(host);
 }

 return function update({running,status,count,remaining,recovering}){
  position();
  const kind=!running?(['Idle','Stopped'].includes(status)?'idle':/completed|limit reached/i.test(status)?'done':'error'):/working|generating|submitted|confirmation|waiting for assistant/i.test(status)?'wait':recovering?'recovery':/delay|settle/i.test(status)?'timer':/waiting/i.test(status)?'wait':'run';
  const tip=`AutoContinue: ${status} · ${count} sent${remaining==null?'':` · Next in ${remaining}s`}`;
  if(last===tip+'|'+kind)return;last=tip+'|'+kind;
  state.title=tip;state.setAttribute('aria-label',tip);state.style.color=({idle:'#888888',run:'#16a34a',wait:'#2563eb',timer:'#16a34a',recovery:'<path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/><path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16"/><path d="M16 16h5v5"/>',done:'#16a34a',error:'#dc2626'})[kind];state.innerHTML=`<svg viewBox="0 0 24 24" class="${kind==='wait'?'spin':''}">${paths[kind]||paths.run}</svg>`;
 };
}

return {paint(status,mode,count,remaining){if(!update){if(!ACAdapter.find('[data-composer-trailing-controls] [data-composer-model-picker]'))return;update=createIndicator();}update({running:["working","waiting","recovery"].includes(mode),status,count,remaining,recovering:mode==="recovery"});},owns:node=>!!host&&(node===host||host.contains(node))};
})();
