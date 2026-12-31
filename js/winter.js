/*! YORULINE | Made by bal1st1k */
/* Lightweight winter decoration; CSS animates a fixed snow pool, never the race renderer. */
(function(root){
  'use strict';
  const flake='M12 2v20M3.3 7l17.4 10M20.7 7 3.3 17M12 6l2.6-2.6M12 6 9.4 3.4M12 18l2.6 2.6M12 18l-2.6 2.6M6.2 8.2 3.4 9M17.8 15.8l2.8-.8M6.2 15.8 3.4 15M17.8 8.2l2.8.8';
  const star='M12 2l2.4 5.2L20 8l-4 4 1 6-5-3.2L7 18l1-6-4-4 5.6-.8z';
  class Snow{
    constructor(element,menuHost,modalHost){
      this.element=element;this.menuHost=menuHost;this.modalHost=modalHost;
      this.motion=root.matchMedia?.('(prefers-reduced-motion: reduce)');
      let seed=31122026;const random=()=>{seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;return (seed>>>0)/4294967296;};
      const colors=['#ffffff','#e6f6ff','#bfe9ff','#bfe9ff','#ffe9a8','#ffd166'];
      element.innerHTML=Array.from({length:44},(_,i)=>{
        const duration=15+random()*18,delay=-random()*duration,x=i===0?92:i===1?5:random()*100,size=i<3?30:9+random()*17;
        const color=colors[i%colors.length],shape=i%7===0?'star':i%5===0?'dot':'flake';
        const body=shape==='dot'?'':`<svg viewBox="0 0 24 24" fill="${shape==='star'?'currentColor':'none'}" stroke="currentColor" stroke-width="${shape==='star'?0:1.5}" stroke-linecap="round" aria-hidden="true"><path d="${shape==='star'?star:flake}"/></svg>`;
        return `<span class="winter-flake" data-shape="${shape}" style="left:${x.toFixed(2)}%;--snow-color:${color};--snow-size:${size.toFixed(1)}px;--snow-duration:${duration.toFixed(2)}s;--snow-delay:${delay.toFixed(2)}s;--snow-drift:${(-85+random()*170).toFixed(1)}px;--snow-spin:${(-160+random()*320).toFixed(1)}deg;--snow-opacity:${(.38+random()*.5).toFixed(2)}">${body}</span>`;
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
  root.NDWinter={Snow};
})(globalThis);
