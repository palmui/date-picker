import {test,expect} from './coverage-fixture.mjs';

for(const mode of ['close','destroy','replace','ordinary','callback-close','callback-destroy']){
 test('picker panel factory ownership: '+mode,async({page})=>{
  await page.goto('/tests/browser/field.html');
  await expect(page.locator('body')).toHaveAttribute('data-ready','true');
  const result=await page.evaluate(async mode=>{
   const {mountPickerField}=await import('../../dist/index.js');
   const container=document.createElement('div'),host=document.createElement('div'),marker=document.createElement('span');
   marker.textContent='keep';host.append(marker);container.append(host);
   const sentinel=document.createElement('button');sentinel.textContent='Outside';container.append(sentinel);document.body.append(container);
   const source=new EventTarget(),mounts=[],destroyed=[],focused=[],notifications=[],openings=[],errors=[];
   let deliveries=[],field,openingCount=0;
   field=mountPickerField(host,{label:'Ownership',value:'2026-07-14',dialogLabel:'Ownership popup',clearLabel:'Clear',placeholder:'YYYY-MM-DD',invalidMessage:'Invalid',
    submit(){throw new Error('No draft should be submitted');},
    onOpenChange(open){
     notifications.push(open);
     if(open&&++openingCount===1){
      if(mode==='callback-close')field.close();
      if(mode==='callback-destroy')field.destroy();
     }
    },
    mountPanel(content){
     const id=mounts.length+1;mounts.push(id);
     const button=document.createElement('button');button.type='button';button.dataset.panel=String(id);button.textContent='Panel '+id;content.append(button);
     const listen=()=>deliveries.push(id);source.addEventListener('probe',listen);
     const panel={focus(){focused.push(id);button.focus();},destroy(){destroyed.push(id);source.removeEventListener('probe',listen);button.remove();}};
     if(id===1){
      if(mode==='close')field.close();
      if(mode==='destroy')field.destroy();
      if(mode==='replace'){
       field.close();
       field.show(true);
       // A stale factory can still touch its own container before returning.
       const late=document.createElement('span');late.dataset.retiredPanel='true';content.append(late);
      }
     }
     return panel;
    }
   });
   field.element.addEventListener('beforetoggle',event=>{if(event.newState==='open')openings.push(event.isTrusted);},true);
   sentinel.focus();
   function invoke(action){
    try{action();}catch(cause){errors.push({name:cause.name,message:cause.message});}
   }
   function snapshot(){
    deliveries=[];source.dispatchEvent(new Event('probe'));
    const dialogs=[...field.element.querySelectorAll('[popover]')];
    return {connected:field.element.isConnected,open:field.open,expanded:field.element.isConnected?field.input.getAttribute('aria-expanded'):null,
     controls:field.element.isConnected?field.input.hasAttribute('aria-controls'):false,dialogs:dialogs.length,topLayer:dialogs.filter(dialog=>dialog.matches(':popover-open')).length,
     panels:[...field.element.querySelectorAll('[data-panel]')].map(node=>Number(node.dataset.panel)),late:field.element.querySelectorAll('[data-retired-panel]').length,
     actualFocus:Number(document.activeElement?.dataset.panel)||null,focusCalls:focused.slice(),notifications:notifications.slice(),openings:openings.slice(),mounts:mounts.slice(),destroyed:destroyed.slice(),deliveries:deliveries.slice(),errors:errors.slice(),marker:marker.parentNode===host&&marker.textContent==='keep'};
   }
   try{
    invoke(()=>field.show(true));
    const first=snapshot();
    if(mode==='ordinary'||mode==='replace')invoke(()=>field.close());
    const retired=snapshot();
    invoke(()=>field.show(true));
    const reopened=snapshot();
    invoke(()=>field.close());invoke(()=>field.destroy());invoke(()=>field.destroy());invoke(()=>field.show(true));
    const final=snapshot();
    return {first,retired,reopened,final};
   }finally{invoke(()=>field.destroy());container.remove();}
  },mode);
  const snapshot=({connected=true,open=false,panel=null,focusCalls=[],notifications=[],openings=[],mounts=[],destroyed=[]}={})=>({
   connected,open,expanded:connected?String(open):null,controls:open,dialogs:open?1:0,topLayer:open?1:0,panels:panel===null?[]:[panel],late:0,actualFocus:panel,focusCalls,notifications,openings,mounts,destroyed,deliveries:panel===null?[]:[panel],errors:[],marker:true
  });
  if(mode==='destroy'||mode==='callback-destroy'){
   const callback=mode==='callback-destroy',mounts=[1];
   const terminal=snapshot({connected:false,notifications:callback?[true]:[],openings:callback?[true]:[],mounts,destroyed:mounts});
   expect(result).toEqual({first:terminal,retired:terminal,reopened:terminal,final:terminal});
  }else if(mode==='close'||mode==='callback-close'){
   const callback=mode==='callback-close',mounts=[1],id=2,notifications=callback?[true,false]:[],openings=callback?[true]:[];
   const closed=snapshot({notifications,openings,mounts,destroyed:mounts});
   const reopened=snapshot({open:true,panel:id,focusCalls:[id],notifications:[...notifications,true],openings:[...openings,true],mounts:[...mounts,id],destroyed:mounts});
   const final=snapshot({connected:false,focusCalls:[id],notifications:[...notifications,true,false],openings:[...openings,true],mounts:[...mounts,id],destroyed:[...mounts,id]});
   expect(result).toEqual({first:closed,retired:closed,reopened,final});
  }else{
   const replace=mode==='replace',id=replace?2:1,prior=replace?[1]:[],mounts=[...prior,id],notifications=[true];
   const first=snapshot({open:true,panel:id,focusCalls:[id],notifications,openings:[true],mounts,destroyed:prior});
   const retired=snapshot({focusCalls:[id],notifications:[...notifications,false],openings:[true],mounts,destroyed:mounts});
   const next=id+1,reopened=snapshot({open:true,panel:next,focusCalls:[id,next],notifications:[...notifications,false,true],openings:[true,true],mounts:[...mounts,next],destroyed:mounts});
   const final=snapshot({connected:false,focusCalls:[id,next],notifications:[...notifications,false,true,false],openings:[true,true],mounts:[...mounts,next],destroyed:[...mounts,next]});
   expect(result).toEqual({first,retired,reopened,final});
  }
 });
}
