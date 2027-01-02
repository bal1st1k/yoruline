/*! YORULINE | Made by bal1st1k */
/* Winter decoration: layered snow, sagging bulb garlands and clean garage sprites. Never touches the race renderer. */
(function(root){
  'use strict';
  const NS='http://www.w3.org/2000/svg';
  const BULB_COLORS=['#ff4d6d','#ffd166','#8fe3ff','#2ec27e'];

  class Snow{
    constructor(element,menuHost,modalHost){
      this.element=element;this.menuHost=menuHost;this.modalHost=modalHost;
      this.motion=root.matchMedia?.('(prefers-reduced-motion: reduce)');
      let seed=31122026;const random=()=>{seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;return (seed>>>0)/4294967296;};
      const layers=[
        {id:'far',count:16,minSize:1,maxSize:1.6,minDuration:26,maxDuration:38,minDrift:-26,maxDrift:26,minAlpha:.34,maxAlpha:.55},
        {id:'mid',count:18,minSize:1.8,maxSize:2.6,minDuration:17,maxDuration:26,minDrift:-48,maxDrift:48,minAlpha:.48,maxAlpha:.74},
        {id:'near',count:14,minSize:3,maxSize:4,minDuration:10,maxDuration:17,minDrift:-82,maxDrift:82,minAlpha:.62,maxAlpha:.92}
      ];
      const colors=['#ffffff','#eaf7ff','#d3efff','#fff3ca'];
      element.innerHTML=layers.map(layer=>{
        const flakes=Array.from({length:layer.count},()=>{
          const size=(layer.minSize+random()*(layer.maxSize-layer.minSize)).toFixed(2);
          const duration=layer.minDuration+random()*(layer.maxDuration-layer.minDuration);
          const delay=-random()*duration;
          const x=random()*100;
          const drift=layer.minDrift+random()*(layer.maxDrift-layer.minDrift);
          const alpha=layer.minAlpha+random()*(layer.maxAlpha-layer.minAlpha);
          const color=colors[Math.floor(random()*colors.length)];
          return `<i class="winter-flake" style="left:${x.toFixed(2)}%;--snow-size:${size}px;--snow-duration:${duration.toFixed(2)}s;--snow-delay:${delay.toFixed(2)}s;--snow-drift:${drift.toFixed(1)}px;--snow-opacity:${alpha.toFixed(2)};--snow-color:${color}"></i>`;
        }).join('');
        return `<div class="winter-snow-layer" data-layer="${layer.id}">${flakes}</div>`;
      }).join('');
    }
    setContext({racing=false,modal=null,reducedMotion=false,hidden=false}={}){
      const host=modal?this.modalHost:this.menuHost;
      if(this.element.parentElement!==host)host.appendChild(this.element);
      this.element.dataset.mode=modal?'modal':'menu';
      this.element.hidden=!!(hidden||reducedMotion||this.motion?.matches||(racing&&modal!=='pause'));
      this.element.dataset.active=String(!this.element.hidden);
    }
  }

  class Snowdrifts{
    constructor(){
      this.selector='#menu-shell .topbar, #modal-backdrop > .modal:not(.photo-modal), .race-mode-grid button, .mp-panel, .records-panel, .case-panel, .onboarding-card, .track-card, .car-card, .engine-card';
    }
    init(){
      if(typeof document==='undefined')return;
      const scan=node=>{
        if(node.nodeType!==1)return;
        if(node.matches(this.selector))this.attach(node);
        node.querySelectorAll(this.selector).forEach(el=>this.attach(el));
      };
      scan(document.documentElement);
      this.observer=new MutationObserver(records=>{
        for(const record of records)for(const node of record.addedNodes)scan(node);
      });
      this.observer.observe(document.body,{childList:true,subtree:true});
    }
    attach(el){
      if(el.dataset.snowdrift)return;
      el.dataset.snowdrift='1';
      if(root.getComputedStyle(el).position==='static')el.classList.add('snowdrift-host');
      const cap=document.createElement('span');
      cap.className='winter-snowdrift';cap.setAttribute('aria-hidden','true');
      cap.innerHTML='<svg viewBox="0 0 300 20" preserveAspectRatio="none" focusable="false"><path class="drift-base" d="M0 18 Q8 13 22 14 Q34 5 52 11 Q67 15 78 10 Q96 1 113 8 Q128 13 143 9 Q157 5 171 11 Q185 14 199 7 Q216 0 231 8 Q248 15 261 10 Q278 7 290 14 L300 18 L300 20 L0 20Z"/><path class="drift-light" d="M4 17 Q13 13 23 15 Q35 7 51 12 Q66 16 79 11 Q96 3 112 9 Q128 15 144 10 Q157 7 171 12 Q186 16 200 8 Q216 2 231 9 Q248 16 262 11 Q277 9 290 15 Q277 12 262 14 Q246 18 230 12 Q215 6 201 11 Q185 19 170 15 Q154 10 144 13 Q127 18 111 12 Q95 6 80 14 Q65 18 50 15 Q35 10 23 17Z"/></svg>';
      el.appendChild(cap);
    }
  }

  class Garlands{
    constructor(){this.started=false;this.items=[];this.observer=null;this.onResize=()=>this.items.forEach(item=>this.draw(item));}
    init(){
      if(this.started||typeof document==='undefined')return;
      this.started=true;
      const targets=[...document.querySelectorAll('#menu-shell .topbar, #race-screen .race-top, #modal-backdrop > .modal:not(.photo-modal):not(.vw-compare-modal)')];
      for(const el of targets)this.attach(el);
      if(typeof ResizeObserver!=='undefined'){
        this.observer=new ResizeObserver(entries=>{
          for(const entry of entries){const item=this.items.find(row=>row.el===entry.target);if(item)this.draw(item);}
        });
        for(const item of this.items)this.observer.observe(item.el);
      }else root.addEventListener?.('resize',this.onResize);
    }
    attach(el){
      if(el.dataset.winterGarland)return;
      el.dataset.winterGarland='1';
      const svg=document.createElementNS(NS,'svg');
      svg.setAttribute('class','winter-garland');svg.setAttribute('aria-hidden','true');svg.setAttribute('focusable','false');
      svg.setAttribute('preserveAspectRatio','none');
      el.appendChild(svg);
      const item={el,svg,width:0,seed:String(el.id||el.className||'garland')};
      this.items.push(item);
      this.draw(item);
    }
    draw(item){
      const w=Math.round(item.el.clientWidth);
      if(w<40||w===item.width)return;
      item.width=w;
      const h=22,y0=2,sag=11,cy=y0+sag*2;
      const svg=item.svg;
      svg.setAttribute('viewBox',`0 0 ${w} ${h}`);
      svg.textContent='';
      const spans=Math.max(1,Math.round(w/78)),span=w/spans;
      let d=`M0 ${y0}`;
      for(let i=0;i<spans;i++){const x0=i*span,x1=(i+1)*span;d+=` Q ${((x0+x1)/2).toFixed(1)} ${cy} ${x1.toFixed(1)} ${y0}`;}
      const wire=document.createElementNS(NS,'path');wire.setAttribute('d',d);wire.setAttribute('class','wire');svg.appendChild(wire);
      const glint=document.createElementNS(NS,'path');glint.setAttribute('d',d);glint.setAttribute('class','wire-glint');svg.appendChild(glint);
      let seed=2166136261;
      for(let i=0;i<item.seed.length;i++){seed^=item.seed.charCodeAt(i);seed=Math.imul(seed,16777619);}
      const random=()=>{seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;return (seed>>>0)/4294967296;};
      let index=0;
      for(let i=0;i<spans;i++){
        const x0=i*span,x1=(i+1)*span,cx=(x0+x1)/2;
        for(const t of [.16,.5,.84]){
          const u=1-t;
          const x=u*u*x0+2*u*t*cx+t*t*x1;
          const y=u*u*y0+2*u*t*cy+t*t*y0;
          const bulb=document.createElementNS(NS,'g');
          bulb.setAttribute('class','bulb');
          bulb.setAttribute('transform',`translate(${x.toFixed(1)} ${(y+2.6).toFixed(1)})`);
          bulb.style.color=BULB_COLORS[index%BULB_COLORS.length];
          bulb.style.animationDelay=(-random()*2.8).toFixed(2)+'s';
          const drop=document.createElementNS(NS,'line');drop.setAttribute('x1','0');drop.setAttribute('y1','-2.6');drop.setAttribute('x2','0');drop.setAttribute('y2','0');drop.setAttribute('class','bulb-drop');bulb.appendChild(drop);
          const halo=document.createElementNS(NS,'circle');halo.setAttribute('r','5.6');halo.setAttribute('class','bulb-halo');bulb.appendChild(halo);
          const core=document.createElementNS(NS,'circle');core.setAttribute('r','2.3');core.setAttribute('class','bulb-core');bulb.appendChild(core);
          svg.appendChild(bulb);
          index++;
        }
      }
    }
  }

  class GarageSprites{
    constructor(){this.started=false;this.cache=new Map();this.selector='.build-photo,.owned-car-photo,.car-illustration.sprite-art';this.maxSource=2048;this.maxOutput=1024;}
    init(){
      if(this.started||typeof document==='undefined')return;
      const host=document.getElementById('menu-shell');
      if(!host)return;
      this.started=true;this.host=host;
      host.addEventListener('load',event=>{const img=event.target;if(img&&img.tagName==='IMG')this.onLoad(img);},true);
      host.addEventListener('error',event=>{const img=event.target;if(img&&img.tagName==='IMG')img.dataset.winterSprite='error';},true);
      if(typeof MutationObserver!=='undefined'){
        this.observer=new MutationObserver(mutations=>{
          for(const mutation of mutations)for(const node of mutation.addedNodes){
            if(node.nodeType!==1)continue;
            if(node.tagName==='IMG')this.schedule(node);
            else if(node.querySelectorAll)node.querySelectorAll('img').forEach(img=>this.schedule(img));
          }
        });
        this.observer.observe(host,{childList:true,subtree:true});
      }
      host.querySelectorAll('img').forEach(img=>this.schedule(img));
    }
    inScope(img){return !!(img&&img.closest&&img.closest(this.selector));}
    schedule(img){
      if(!this.inScope(img))return;
      const state=img.dataset.winterSprite;
      if(state==='done'||state==='error')return;
      if(img.complete){if(img.naturalWidth)this.clean(img);}
      else img.dataset.winterSprite='pending';
    }
    onLoad(img){
      if(!this.inScope(img))return;
      const state=img.dataset.winterSprite;
      if(state==='done'||state==='error')return;
      if(img.naturalWidth)this.clean(img);
    }
    clean(img){
      const src=img.getAttribute('src')||'';
      const orient=img.classList.contains('sprite-nose-up')?'up':img.classList.contains('sprite-nose-down')?'down':'';
      if(!src||!img.naturalWidth){img.dataset.winterSprite='error';return;}
      const key=src+'|'+orient;
      if(this.cache.has(key)){
        const cached=this.cache.get(key);
        img.dataset.winterSprite='done';
        if(cached)img.src=cached;
        return;
      }
      try{
        const nw=img.naturalWidth,nh=img.naturalHeight;
        const limit=Math.min(1,this.maxSource/Math.max(nw,nh));
        const w=Math.max(1,Math.round(nw*limit)),h=Math.max(1,Math.round(nh*limit));
        const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
        const ctx=canvas.getContext('2d',{willReadFrequently:true});
        ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';
        ctx.drawImage(img,0,0,w,h);
        const image=ctx.getImageData(0,0,w,h),data=image.data,total=w*h;
        let transparent=0,white=0,samples=0;
        const inspect=p=>{
          const i=p*4;samples++;
          if(data[i+3]<12){transparent++;return;}
          const r=data[i],g=data[i+1],b=data[i+2];
          if(Math.min(r,g,b)>=232&&Math.max(r,g,b)-Math.min(r,g,b)<=28)white++;
        };
        const stepX=Math.max(1,Math.floor(w/40)),stepY=Math.max(1,Math.floor(h/40));
        for(let x=0;x<w;x+=stepX){inspect(x);inspect((h-1)*w+x);}
        for(let y=0;y<h;y+=stepY){inspect(y*w);inspect(y*w+w-1);}
        if(!(transparent>samples*.15||white<samples*.3)){
          const visited=new Uint8Array(total),queue=new Int32Array(total);
          let head=0,tail=0;
          const enqueue=p=>{
            if(visited[p])return;
            const i=p*4;
            if(data[i+3]===0){visited[p]=1;queue[tail++]=p;return;}
            const r=data[i],g=data[i+1],b=data[i+2];
            if(Math.min(r,g,b)>=232&&Math.max(r,g,b)-Math.min(r,g,b)<=28){visited[p]=1;queue[tail++]=p;}
          };
          for(let x=0;x<w;x++){enqueue(x);enqueue((h-1)*w+x);}
          for(let y=0;y<h;y++){enqueue(y*w);enqueue(y*w+w-1);}
          while(head<tail){
            const p=queue[head++],x=p%w;
            data[p*4+3]=0;
            if(x>0)enqueue(p-1);
            if(x+1<w)enqueue(p+1);
            if(p>=w)enqueue(p-w);
            if(p+w<total)enqueue(p+w);
          }
          for(let y=0;y<h;y++){
            for(let x=0;x<w;x++){
              const p=y*w+x,i=p*4;
              if(data[i+3]===0)continue;
              const edge=(x>0&&visited[p-1])||(x+1<w&&visited[p+1])||(y>0&&visited[p-w])||(y+1<h&&visited[p+w]);
              if(!edge)continue;
              const r=data[i],g=data[i+1],b=data[i+2];
              const low=Math.min(r,g,b);
              if(low<120)continue;
              const alpha=Math.max(0,Math.min(1,(255-low)/255));
              if(alpha<0.08){data[i+3]=0;continue;}
              const rest=1-alpha;
              data[i]=Math.max(0,Math.min(255,Math.round((r-rest*255)/alpha)));
              data[i+1]=Math.max(0,Math.min(255,Math.round((g-rest*255)/alpha)));
              data[i+2]=Math.max(0,Math.min(255,Math.round((b-rest*255)/alpha)));
              data[i+3]=Math.round(data[i+3]*alpha);
            }
          }
          ctx.putImageData(image,0,0);
        }
        let minX=w,minY=h,maxX=-1,maxY=-1;
        for(let y=0;y<h;y++){
          const row=y*w;
          for(let x=0;x<w;x++){
            if(data[(row+x)*4+3]>16){
              if(x<minX)minX=x;
              if(x>maxX)maxX=x;
              if(y<minY)minY=y;
              if(y>maxY)maxY=y;
            }
          }
        }
        if(maxX<minX||maxY<minY){this.cache.set(key,null);img.dataset.winterSprite='done';return;}
        const bw=maxX-minX+1,bh=maxY-minY+1;
        const rotated=orient!=='';
        const contentW=rotated?bh:bw,contentH=rotated?bw:bh;
        const outScale=Math.min(1,this.maxOutput/Math.max(contentW,contentH));
        const outW=Math.max(1,Math.round(contentW*outScale)),outH=Math.max(1,Math.round(contentH*outScale));
        const out=document.createElement('canvas');out.width=outW;out.height=outH;
        const octx=out.getContext('2d');
        octx.imageSmoothingEnabled=true;octx.imageSmoothingQuality='high';
        if(orient==='up'){
          octx.translate(0,outH);octx.rotate(-Math.PI/2);
          octx.drawImage(canvas,minX,minY,bw,bh,0,0,outH,outW);
        }else if(orient==='down'){
          octx.translate(outW,0);octx.rotate(Math.PI/2);
          octx.drawImage(canvas,minX,minY,bw,bh,0,0,outH,outW);
        }else{
          octx.drawImage(canvas,minX,minY,bw,bh,0,0,outW,outH);
        }
        const webp=out.toDataURL('image/webp',0.92);
        const output=webp.startsWith('data:image/webp')?webp:out.toDataURL('image/png');
        this.cache.set(key,output);
        img.dataset.winterSprite='done';
        img.src=output;
      }catch(_){
        this.cache.set(key,null);
        img.dataset.winterSprite='error';
      }
    }
  }

  root.NDWinter={Snow,Snowdrifts,Garlands,GarageSprites};
  const boot=()=>{new Garlands().init();new GarageSprites().init();new Snowdrifts().init();};
  if(typeof document==='undefined')return;
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot,{once:true});else boot();
})(globalThis);
