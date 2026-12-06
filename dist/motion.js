(() => {
  const preference=matchMedia('(prefers-reduced-motion: reduce)');
  const root=document.documentElement;
  const clamp=(n,min=0,max=1)=>Math.min(max,Math.max(min,n));
  const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
  const heroArt=$('.hero-art');
  const story=$('.scroll-story'), storyArt=$('.story-art'), words=$$('.story-word');
  const storyCount=$('.story-count'), storyTrack=$('.story-track span');
  const cards=$$('.collection .work'), images=$$('.work-image>img,.work-image>.paper');
  const ornaments=$$('.hero-line,.asterisk,.statement h2>span');
  const titles=$$('.page-intro h1,.statement h2'), intro=$('.intro-copy h2');
  const progress=$('.progress');
  const altered=new Set();
  let frame=0, current=scrollY, lastTime=0, measurements=[];
  function style(el,property,value){if(!el)return;el.style[property]=value;altered.add(el);}
  function measure(){
    const list=[heroArt,story,...cards,...images,...ornaments,...titles,intro].filter(Boolean);
    measurements=list.map(el=>{const r=el.getBoundingClientRect();return {el,top:r.top+scrollY,height:r.height};});
    wake();
  }
  const bounds=el=>measurements.find(m=>m.el===el);
  function position(el,y){const b=bounds(el);return b?clamp((y+innerHeight-b.top)/(innerHeight+b.height)):0;}
  function draw(now){
    frame=0;
    const target=scrollY, dt=Math.min(64,now-(lastTime||now-16));lastTime=now;
    current+= (target-current)*(1-Math.exp(-dt/65));
    if(Math.abs(target-current)<.1)current=target;
    const max=document.documentElement.scrollHeight-innerHeight;
    progress.style.width=`${max>0?target/max*100:0}%`;
    if(!preference.matches){
      const mobile=innerWidth<=600;
      if(story){const b=bounds(story),p=clamp((current-b.top)/Math.max(1,b.height-innerHeight));
        style(storyArt,'transform',`translate3d(0,${(p-.5)*55}px,0) rotate(${-9+p*11}deg) scale(${.58+p*.65})`);
        style($('.story-shade'),'background',`rgba(23,25,19,${.16+p*.4})`);
        words.forEach((word,i)=>{const distance=p*2.7-i;style(word,'opacity',String(clamp(1-Math.abs(distance)*1.65)));style(word,'transform',`translate3d(${distance*-70}px,${distance*-95}px,0) scale(${1+distance*.08})`);});
        // Hold the final word at the end of the sequence.
        if(p>.74){style(words[2],'opacity','1');style(words[2],'transform','translate3d(0,0,0)');}
        storyCount.textContent=`0${Math.min(3,Math.floor(p*3)+1)} / 03`;
        storyTrack.style.transform=`scaleX(${p})`;
      }
      // Keep category panels aligned; only their artwork gets a small amount of drift.
      cards.forEach(card=>style(card,'transform','none'));
      images.forEach(image=>{const p=position(image,current);
        style(image,'transform',`translate3d(0,${(.5-p)*(mobile?6:12)}px,0)`);
      });
      ornaments.forEach(el=>style(el,'transform',`rotate(${position(el,current)*210}deg)`));
      titles.forEach(el=>{const p=position(el,current);style(el,'transform',`translate3d(${(.5-p)*(mobile?8:24)}px,0,0)`);});
      // The hero painting drifts up gently as the page scrolls away.
      // Phones keep the CSS arrival animation; script-driven drift judders under touch scrolling.
      if(heroArt&&!mobile)style(heroArt,'transform',`translate3d(0,${Math.min(current,innerHeight)*-.06}px,0) rotate(-3deg)`);
      else if(heroArt&&heroArt.style.transform)heroArt.style.transform='';
      if(intro)style(intro,'transform',`translate3d(${(.5-position(intro,current))*35}px,0,0)`);
    }
    if(current!==target)frame=requestAnimationFrame(draw);else lastTime=0;
  }
  function wake(){if(!frame)frame=requestAnimationFrame(draw);}
  function configure(){
    root.classList.toggle('motion-enabled',!preference.matches);
    if(preference.matches){altered.forEach(el=>{el.style.transform='';el.style.opacity='';el.style.background='';});altered.clear();}
    current=scrollY;measure();
  }
  addEventListener('scroll',wake,{passive:true});
  addEventListener('resize',measure,{passive:true});
  addEventListener('load',measure,{once:true});
  document.fonts?.ready.then(measure);
  preference.addEventListener('change',configure);
  configure();
})();
