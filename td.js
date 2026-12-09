/* Track Edge look, Level 4 (Studio Hull, 9 Dec 2026). Look only: never changes a number, pick or price. Replaces the first Design options panel. */
/* ==== l1.js ==== */
;/* Track Edge Level 1 (Refresh) overlay. Look only: reads the page, never the data files. */
(function(){
  var LIMIT=8,busy=false,open={};
  function key(t,i){var h=t.closest('.tbox,details,section');var k=h&&h.querySelector('h2,h3,.tnk,summary');return (location.hash||'#')+'|'+i+'|'+(k?k.textContent.trim().slice(0,40):'')}
  function tables(){
    var all=document.querySelectorAll('main table.tt');
    for(var i=0;i<all.length;i++){
      var t=all[i],w=t.parentElement;if(!w||t.dataset.l1)continue;t.dataset.l1='1';
      var rows=t.tBodies[0]?Array.prototype.slice.call(t.tBodies[0].rows):[];
      if(rows.length&&rows[0].querySelector('th'))rows.shift();
      var k=key(t,i);
      if(rows.length>LIMIT+3&&!t.querySelector('th.s')&&t.closest('#deep')){
        var extra=rows.slice(LIMIT);
        var btn=document.createElement('button');btn.type='button';btn.className='l1-more';
        (function(extra,btn,k,n){
          function set(o){extra.forEach(function(r){r.classList.toggle('l1-hide',!o)});
            btn.innerHTML=o?'Show fewer':'Show all '+n+' rows <small>'+(n-LIMIT)+' more</small>';btn.setAttribute('aria-expanded',o?'true':'false');open[k]=o}
          btn.addEventListener('click',function(){var o=btn.getAttribute('aria-expanded')!=='true';set(o);if(!o)btn.scrollIntoView({block:'center'})});
          set(!!open[k]);
        })(extra,btn,k,rows.length);
        w.insertAdjacentElement('afterend',btn);
      }
      if(w.classList.contains('tw')){
        var hint=document.createElement('p');hint.className='l1-swipe';hint.textContent='Swipe the table sideways to see every column';
        w.insertAdjacentElement('afterend',hint);
        (function(w,hint){requestAnimationFrame(function(){if(w.scrollWidth>w.clientWidth+6)hint.classList.add('on');w.tabIndex=0;w.setAttribute('role','region');w.setAttribute('aria-label','table, scrolls sideways')})})(w,hint);
      }
    }
  }
  function small(){
    if(innerWidth>760)return;
    var els=document.querySelectorAll('main *,.shell *,.sitefoot *');
    for(var i=0;i<els.length;i++){var e=els[i];if(e.children.length>3||e.closest('svg'))continue;
      if(!e.firstChild||!e.textContent.trim())continue;
      if(parseFloat(getComputedStyle(e).fontSize)<12)e.classList.add('l1-min')}
  }
  function sib(){var s=document.getElementById('sibrow');if(!s)return;
    var f=function(){s.classList.toggle('l1-end',s.scrollLeft+s.clientWidth>=s.scrollWidth-4)};
    if(!s.dataset.l1){s.dataset.l1='1';s.addEventListener('scroll',f,{passive:true})}f();
    var on=s.querySelector('.on');if(on&&(on.offsetLeft+on.offsetWidth>s.scrollLeft+s.clientWidth-30||on.offsetLeft<s.scrollLeft+8))s.scrollLeft=Math.max(0,on.offsetLeft-20);f()}
  function run(){if(busy)return;busy=true;requestAnimationFrame(function(){try{tables();small();sib()}finally{busy=false}})}
  var pg=document.getElementById('page');
  if(pg)new MutationObserver(run).observe(pg,{childList:true,subtree:true});
  var sr=document.getElementById('sibrow');if(sr)new MutationObserver(run).observe(sr,{childList:true});
  addEventListener('resize',run);run();
})();

/* ==== lv2.js ==== */
;/* Track Edge Level 2 (motion and layout) overlay. Look only: reads the page, never the data files. */
(function(){
  var d=document,root=d.documentElement,pg=d.getElementById('page');if(!pg)return;
  var calm=matchMedia('(prefers-reduced-motion:reduce)').matches;
  root.classList.add('lv2');

  /* progress line + header shadow + menu tuck + back to top */
  var prog=d.createElement('div');prog.className='lv2-prog';prog.setAttribute('aria-hidden','true');d.body.appendChild(prog);
  var top=d.createElement('button');top.type='button';top.className='lv2-top';top.setAttribute('aria-label','Back to top');top.textContent='↑';d.body.appendChild(top);
  top.addEventListener('click',function(){scrollTo({top:0,behavior:calm?'auto':'smooth'})});
  var lastY=0,tick=false,acc=0;
  function onScroll(){if(tick)return;tick=true;requestAnimationFrame(function(){tick=false;
    var y=scrollY,max=root.scrollHeight-innerHeight;
    prog.style.transform='scaleX('+(max>0?Math.min(1,y/max):0)+')';
    root.classList.toggle('lv2-scrolled',y>8);
    top.classList.toggle('on',y>innerHeight*1.5);
    var dy=y-lastY;acc=(dy>0)===(acc>0)?acc+dy:dy;lastY=y;
    
  })}
  addEventListener('scroll',onScroll,{passive:true});addEventListener('resize',onScroll);

  /* bottom menu marker */
  var bar=d.getElementById('tabbar'),ind;
  function mark(){if(!bar)return;if(!ind||!ind.isConnected){ind=d.createElement('i');ind.className='lv2-ind';ind.setAttribute('aria-hidden','true');
      if(getComputedStyle(bar).position==='static')bar.style.position='relative';bar.appendChild(ind)}
    var on=bar.querySelector('button.on');if(!on||!on.offsetWidth){ind.style.width='0';return}
    var w=Math.min(44,on.offsetWidth-16);ind.style.width=w+'px';ind.style.transform='translateX('+(on.offsetLeft+(on.offsetWidth-w)/2)+'px)'}
  if(bar)new MutationObserver(mark).observe(bar,{attributes:true,childList:true,subtree:true,attributeFilter:['class']});

  /* reveals */
  var io='IntersectionObserver' in window&&!calm?new IntersectionObserver(function(es){es.forEach(function(e){if(e.isIntersecting){e.target.classList.add('lv2-in');io.unobserve(e.target)}})},{rootMargin:'0px 0px -8% 0px',threshold:.08}):null;
  var REV='.g-body>.tbox,.g-body>.now>.nw,.g-body>.fnd,.g-body>.pk-board,.g-body>.g-chart,.g-body>.g-note,.g-steps,#deep .tbox,#deep>.strip,.tngrid>div>*';
  var BARS='.bars,.dvb';
  function reveal(){
    pg.querySelectorAll('.g-kpis').forEach(function(k){[].forEach.call(k.children,function(c,i){c.style.setProperty('--i',i)})});
    if(!io)return;
    var vh=innerHeight;
    pg.querySelectorAll(REV).forEach(function(e){if(e.dataset.lv2||e.closest('.lv2-r'))return;e.dataset.lv2='1';
      if(e.getBoundingClientRect().top<vh*.92)return;e.classList.add('lv2-r');
      var p=e.parentElement,i=p&&(p.matches('.now')?[].indexOf.call(p.children,e):0);e.style.setProperty('--i',Math.min(i||0,4));io.observe(e)});
    pg.querySelectorAll(BARS).forEach(function(e){if(e.dataset.lv2)return;e.dataset.lv2='1';e.classList.add('lv2-b');
      [].forEach.call(e.children,function(c,i){c.style.setProperty('--i',Math.min(i,12))});io.observe(e)});
  }

  /* swipe rows get dots */
  function dots(){
    pg.querySelectorAll('.g-steps,#deep .kpis').forEach(function(row){if(row.dataset.lv2d||row.children.length<2)return;row.dataset.lv2d='1';
      var n=row.children.length,box=d.createElement('div');box.className='lv2-dots';box.setAttribute('aria-hidden','true');
      for(var i=0;i<n;i++)box.appendChild(d.createElement('i'));row.insertAdjacentElement('afterend',box);
      var t=false;function upd(){t=false;var max=row.scrollWidth-row.clientWidth,k=max>4?Math.round(row.scrollLeft/max*(n-1)):0;
        [].forEach.call(box.children,function(c,i){c.classList.toggle('on',i===k)})}
      row.addEventListener('scroll',function(){if(!t){t=true;requestAnimationFrame(upd)}},{passive:true});upd();
      row.tabIndex=0;row.setAttribute('role','group');row.setAttribute('aria-label','swipe sideways for more')})
  }

  /* page change */
  var enterT;
  function enter(){if(calm)return;pg.classList.remove('lv2-enter');void pg.offsetWidth;pg.classList.add('lv2-enter');
    clearTimeout(enterT);enterT=setTimeout(function(){pg.classList.remove('lv2-enter')},1400)}
  addEventListener('hashchange',function(){root.classList.remove('lv2-down');setTimeout(function(){enter();run()},0)});

  var busy=false;
  function run(){if(busy)return;busy=true;requestAnimationFrame(function(){busy=false;[reveal,mark,onScroll].forEach(function(f){try{f()}catch(e){console.error("lv2",f.name,e.message)}})})}
  new MutationObserver(run).observe(pg,{childList:true,subtree:true});
  enter();run();
})();

/* ==== lv3.js ==== */
;/* Track Edge Level 3 overlay. Look only: reads the page, never the data files. Nothing typed here leaves the device. */
(function(){
  var d=document,pg=d.getElementById('page');if(!pg)return;
  var calm=matchMedia('(prefers-reduced-motion:reduce)').matches;
  var base=(d.currentScript&&d.currentScript.src||'').replace(/[^\/]*$/,'');

  /* ---------- 3D track on the first screen ---------- */
  var api=null,cv=null,io=null,loading=false;
  function hero(){return pg.querySelector('.g-hero')}
  function pickBox(h){var b=h.querySelector('.g-next .bx');var m=b&&(' '+b.className+' ').match(/ b(\d) /);return m?+m[1]:0}
  function attach(){
    var h=hero();if(!h||!api)return;
    if(window.__te3dHold)return; /* Level 4 has borrowed the scene for the closing band */
    if(innerWidth<900){h.classList.remove('lv3-on');if(cv.parentElement)cv.remove();return}
    if(cv.parentElement!==h){h.insertBefore(cv,h.firstChild);api.resize();if(io){io.disconnect();io.observe(h)}}
    h.classList.add('lv3-on');api.pick(pickBox(h));api.shift(h.querySelector('.g-a')?0:1)}
  function boot(){
    /* wide screens only: on a phone the pick card and words fill the first screen, and a track behind them hurts reading */
    if(loading||api||!hero()||innerWidth<900)return;loading=true;
    var s=d.createElement('script');s.src=base+'hero3d.js';s.async=true;
    s.onload=function(){try{
        cv=d.createElement('canvas');cv.className='lv3-cv';cv.setAttribute('aria-hidden','true');
        var h=hero();if(!h)return;h.insertBefore(cv,h.firstChild);
        api=window.TEHero3D&&window.TEHero3D.start(cv,{still:calm});
        if(!api){cv.remove();return}
        if('IntersectionObserver' in window){io=new IntersectionObserver(function(e){api.run(e[0].isIntersecting&&!d.hidden)});io.observe(h)}
        d.addEventListener('visibilitychange',function(){api.run(!d.hidden)});
        addEventListener('pointermove',function(e){api.pointer(e.clientX/innerWidth*2-1,e.clientY/innerHeight*2-1)},{passive:true});
        addEventListener('scroll',function(){api.scroll(Math.min(1,scrollY/600))},{passive:true});
        addEventListener('resize',function(){attach();api.resize()});
        window.__te3d={api:api,cv:cv,attach:attach};
        attach();
      }catch(e){if(cv)cv.remove()}};
    d.head.appendChild(s)}
  /* load after the page has painted, so the words and the pick are never waiting on 3D */
  function later(f){('requestIdleCallback' in window)?requestIdleCallback(f,{timeout:1500}):setTimeout(f,600)}
  if(d.readyState==='complete')later(boot);else addEventListener('load',function(){later(boot)});

  /* ---------- bank run tester (Tools page) ---------- */
  function rng(seed){return function(){seed|=0;seed=seed+0x6D2B79F5|0;var t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
  function money(x){return (x<0?'-$':'$')+Math.abs(x).toFixed(Math.abs(x)>=100?0:2)}
  var seed=20261209;
  function tool(){
    var two=pg.querySelector('.g-two');if(!two||two.querySelector('.lv3-sim')||!two.querySelector('#tPrice'))return;
    var bank0=parseFloat((d.getElementById('tBank')||{}).value)||200;
    var c=d.createElement('div');c.className='g-card tool lv3-sim';
    c.innerHTML='<h3>Bank run tester</h3><p style="margin:0">What could happen to your bank over a run of bets? Type a price and how often you think it lands. This phone plays the run 400 times and shows the spread. It is maths only: it does not use our picks or prices, and it is not a forecast.</p>'+
      '<div class="frm"><label>Price you take ($)<input id="l3P" inputmode="decimal" value="2.20"></label><label>Lands how often (%)<input id="l3H" inputmode="decimal" value="45"></label>'+
      '<label>Bank ($)<input id="l3B" inputmode="decimal" value="'+bank0+'"></label><label>Stake per bet<select id="l3S"><option value="0.5">0.5% of bank</option><option value="1" selected>1% of bank</option><option value="2">2% of bank</option><option value="5">5% of bank</option></select></label>'+
      '<label>Number of bets<select id="l3N"><option>100</option><option selected>300</option><option>1000</option></select></label></div>'+
      '<canvas id="l3C" role="img" aria-label="Chart of simulated bank runs"></canvas>'+
      '<div class="lv3-key"><span><i style="background:var(--pine,#0b2a21)"></i>middle run</span><span><i style="background:var(--up)"></i>runs that finish ahead</span><span><i style="background:var(--down)"></i>runs that finish behind</span><span><i style="background:var(--ink-3)"></i>your starting bank</span></div>'+
      '<div class="out" id="l3O" aria-live="polite"></div><div class="verd" id="l3V"></div>'+
      '<div class="lv3-row"><button type="button" class="g-btn" id="l3R">Play it again</button><p class="lv3-note">The stake stays the same dollar amount for the whole run. Saved nowhere, sent nowhere.</p></div>';
    two.appendChild(c);
    var q=function(id){return c.querySelector('#'+id)};
    function go(){
      var P=parseFloat(q('l3P').value),H=parseFloat(q('l3H').value)/100,B=parseFloat(q('l3B').value),S=parseFloat(q('l3S').value)/100,N=parseInt(q('l3N').value,10);
      var out=q('l3O'),ver=q('l3V'),cvs=q('l3C');
      if(!(P>1)||!(H>0&&H<1)||!(B>0)){out.innerHTML='<div><b>—</b>type a price above $1.00, a chance between 1 and 99, and a bank</div>';ver.textContent='';draw(cvs,[],B||0,N);return}
      var stake=B*S,R=400,r=rng(seed),ends=[],paths=[],bust=0,dips=[];
      for(var i=0;i<R;i++){var b=B,lo=B,keep=i<70?[B]:null,dead=false;
        for(var k=0;k<N;k++){if(!dead){if(b<stake){dead=true;bust++}else{b+=r()<H?stake*(P-1):-stake;if(b<lo)lo=b}}if(keep)keep.push(b)}
        ends.push(b);dips.push(B-lo);if(keep)paths.push(keep)}
      var sorted=ends.slice().sort(function(a,b){return a-b}),med=sorted[R>>1],bad=sorted[Math.floor(R*.1)],good=sorted[Math.floor(R*.9)];
      var ahead=ends.filter(function(e){return e>B}).length/R,edge=H*P-1;
      dips.sort(function(a,b){return a-b});
      // the middle run to draw: the kept path whose finish is nearest the median
      var mid=paths.reduce(function(a,p){return Math.abs(p[N]-med)<Math.abs(a[N]-med)?p:a},paths[0]);
      out.innerHTML='<div><b class="'+(ahead>=.5?'up':'down')+'">'+Math.round(ahead*100)+'%</b>of runs finish ahead</div>'+
        '<div><b>'+money(med)+'</b>middle finish, from '+money(B)+'</div>'+
        '<div><b class="down">'+money(bad)+'</b>a bad run (1 in 10 finish here or lower)</div>'+
        '<div><b class="up">'+money(good)+'</b>a good run (1 in 10 finish here or higher)</div>'+
        '<div><b>'+money(dips[R>>1])+'</b>biggest dip in a middle run</div>'+
        (bust?'<div><b class="down">'+Math.round(bust/R*100)+'%</b>of runs ran out of money</div>':'');
      ver.textContent='At $'+P.toFixed(2)+' the bet must land '+(100/P).toFixed(1)+'% of the time just to break even. '+
        (Math.abs(edge)<.005?'At your numbers that is break-even: the spread above is all luck.':edge>0?'At your numbers each $1 staked is worth about '+(edge*100).toFixed(1)+' cents profit on average, if your estimate is right. Even then, look how many runs still finish behind.':'At your numbers each $1 staked loses about '+(-edge*100).toFixed(1)+' cents on average. More bets make that more certain, not less.');
      draw(cvs,paths,B,N,mid)}
    function draw(cvs,paths,B,N,mid){
      var dpr=Math.min(devicePixelRatio||1,2),W=cvs.clientWidth,H=cvs.clientHeight;if(!W)return;cvs.width=W*dpr;cvs.height=H*dpr;
      var x=cvs.getContext('2d');x.scale(dpr,dpr);x.clearRect(0,0,W,H);if(!paths.length)return;
      var cs=getComputedStyle(c),up=cs.getPropertyValue('--up').trim()||'#14875a',dn=cs.getPropertyValue('--down').trim()||'#c2413a',ink=cs.getPropertyValue('--ink-3').trim()||'#777',pine=cs.getPropertyValue('--pine').trim()||'#0b2a21';
      var lo=B,hi=B;paths.forEach(function(p){for(var i=0;i<p.length;i+=4){if(p[i]<lo)lo=p[i];if(p[i]>hi)hi=p[i]}if(p[N]<lo)lo=p[N];if(p[N]>hi)hi=p[N]});
      var pad=10,sx=(W-pad*2)/N,sy=(H-pad*2)/((hi-lo)||1),Y=function(v){return H-pad-(v-lo)*sy};
      function line(p,col,a,w){x.beginPath();x.globalAlpha=a;x.strokeStyle=col;x.lineWidth=w;var st=Math.max(1,Math.floor(N/300));
        for(var i=0;i<=N;i+=st){var X=pad+i*sx;i?x.lineTo(X,Y(p[i])):x.moveTo(X,Y(p[i]))}x.lineTo(pad+N*sx,Y(p[N]));x.stroke()}
      paths.forEach(function(p){line(p,p[N]>B?up:dn,.22,1)});
      x.globalAlpha=.8;x.setLineDash([5,5]);x.strokeStyle=ink;x.lineWidth=1;x.beginPath();x.moveTo(pad,Y(B));x.lineTo(W-pad,Y(B));x.stroke();x.setLineDash([]);
      if(mid)line(mid,pine,1,2.4);x.globalAlpha=1}
    ['l3P','l3H','l3B'].forEach(function(id){q(id).addEventListener('input',go)});
    ['l3S','l3N'].forEach(function(id){q(id).addEventListener('change',go)});
    q('l3R').addEventListener('click',function(){seed=(seed*1103515245+12345)|0;go()});
    c.addEventListener('submit',function(e){e.preventDefault()});
    requestAnimationFrame(go);
    if('ResizeObserver' in window)new ResizeObserver(function(){go()}).observe(q('l3C'));
  }

  var busy=false;
  function run(){if(busy)return;busy=true;requestAnimationFrame(function(){busy=false;try{attach()}catch(e){}try{tool()}catch(e){}})}
  new MutationObserver(run).observe(pg,{childList:true,subtree:true});run();
})();

/* ==== lv4.js ==== */
;/* Track Edge Level 4 overlay. Look only: reads what the page already shows, never the data files. */
(function(){
  var d=document,pg=d.getElementById('page');if(!pg)return;
  function el(t,c,h){var e=d.createElement(t);if(c)e.className=c;if(h!=null)e.innerHTML=h;return e}
  function esc(s){return String(s).replace(/[&<>"]/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]})}

  /* ---------- next to jump strip (Today page), built from the page's own "next to jump" table ---------- */
  function mins(hhmm){var m=/^(\d{1,2}):(\d{2})$/.exec(hhmm);if(!m)return null;var n=new Date(),t=new Date(n);t.setHours(+m[1],+m[2],0,0);
    var diff=(t-n)/60000;if(diff<-720)diff+=1440;return diff}
  function label(x){return x<=0?'jumping now':x<1?'under 1 min':x<60?'in '+Math.round(x)+' min':'in '+Math.floor(x/60)+' h '+Math.round(x%60)+' min'}
  function tick(){var cards=pg.querySelectorAll('.lv4-rc');for(var i=0;i<cards.length;i++){var c=cards[i],x=mins(c.dataset.t);if(x===null)continue;
    c.querySelector('.cd').textContent=label(x);c.classList.toggle('now',x<=0);c.classList.toggle('soon',x>0&&x<=5)}}
  function rail(){
    var body=pg.querySelector('.g-body'),kp=body&&body.querySelector(':scope>.g-kpis');if(!kp||!pg.querySelector('.g-hero.desk'))return;
    var box=[].filter.call(pg.querySelectorAll('#deep .tbox'),function(t){var h=t.querySelector('h3');return h&&/next to jump/i.test(h.textContent)})[0];
    var tb=box&&box.querySelector('table');var old=body.querySelector('.lv4-rail');
    if(!tb){if(old)old.remove();return}
    var rows=[],seen={};
    for(var i=1;i<tb.rows.length&&rows.length<12;i++){var c=tb.rows[i].cells;if(c.length<2)continue;var t=c[0].textContent.trim(),r=c[1].textContent.trim(),x=mins(t);
      if(x===null||x<-3||seen[t+r])continue;seen[t+r]=1;var m=/^(.*?)\s+R(\d+)$/.exec(r);rows.push({t:t,trk:m?m[1]:r,n:m?m[2]:''})}
    var sig=rows.map(function(r){return r.t+r.trk+r.n}).join('|');
    if(old&&old.dataset.sig===sig)return;if(old)old.remove();if(rows.length<2)return;
    var w=el('div','lv4-rail');w.dataset.sig=sig;
    w.innerHTML='<div class="lv4-h"><b>Next to jump</b><span><i>times are in your phone\'s time · </i>tap for the race list</span></div><div class="lv4-row" role="list">'+
      rows.map(function(r,i){return '<button type="button" role="listitem" class="lv4-rc'+(i?'':' first')+'" data-go="races" data-t="'+esc(r.t)+'"><span class="cd"></span><span class="trk">'+esc(r.trk)+'</span><span class="tm">'+esc(r.t)+'</span><span class="rn">'+(r.n?'Race '+esc(r.n):'')+'</span></button>'}).join('')+'</div>';
    kp.insertAdjacentElement('afterend',w);tick()}
  setInterval(tick,15000);

  /* ---------- on this page shortcuts ---------- */
  function toc(){
    var body=pg.querySelector('.g-body');if(!body||body.querySelector('.lv4-toc'))return;
    var items=[];
    [].forEach.call(body.children,function(c){var t='';
      if(c.matches('.g-sec'))t=(c.firstChild&&c.firstChild.textContent||c.textContent).trim();
      else if(c.matches('.fnd'))t=(c.querySelector('h3')||{}).textContent||'';
      else if(c.matches('.g-chart'))t=(c.querySelector('h4')||{}).textContent||'';
      else if(c.id==='mybets')t='My bets';
      else if(c.matches('.g-two'))t='Tools';
      t=t.trim();if(t&&t.length<34)items.push([t,c])});
    var deep=pg.querySelector('#deep');if(deep)items.push(['Full data',deep]);
    if(items.length<3)return;
    var w=el('nav','lv4-toc');w.setAttribute('aria-label','On this page');w.appendChild(el('b','', 'On this page'));
    items.slice(0,7).forEach(function(it){it[1].classList.add('lv4-anchor');var b=el('button');b.type='button';b.textContent=it[0];
      b.addEventListener('click',function(){it[1].scrollIntoView({behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'auto':'smooth',block:'start'})});w.appendChild(b)});
    var after=body.querySelector(':scope>.lv4-rail')||body.querySelector(':scope>.g-kpis');
    if(after)after.insertAdjacentElement('afterend',w);else body.insertBefore(w,body.firstChild)}

  /* ---------- returns calculator (Tools page) ---------- */
  function money(x){return (x<0?'-$':'$')+Math.abs(x).toFixed(2)}
  function ret(){
    var two=pg.querySelector('.g-two');if(!two||two.querySelector('.lv4-ret')||!two.querySelector('#tPrice'))return;
    var c=el('div','g-card tool lv4-ret');
    c.innerHTML='<h3>Returns calculator</h3><p style="margin:0">What comes back for a win, a place or a miss? Type your stake and the prices on offer. Maths only, on this phone.</p>'+
      '<div class="frm"><label>Bet type<select id="l4T"><option value="win">Win</option><option value="place">Place</option><option value="ew" selected>Each way (stake on both)</option></select></label>'+
      '<label>Stake ($)<input id="l4S" inputmode="decimal" value="2"></label><label>Win price ($)<input id="l4W" inputmode="decimal" placeholder="e.g. 4.50"></label><label>Place price ($)<input id="l4P" inputmode="decimal" placeholder="e.g. 1.80"></label></div>'+
      '<div class="out" id="l4O" aria-live="polite"></div><div class="verd" id="l4V"></div>';
    var sim=two.querySelector('.lv3-sim');sim?two.insertBefore(c,sim):two.appendChild(c);
    var q=function(id){return c.querySelector('#'+id)};
    function go(){var T=q('l4T').value,S=parseFloat(q('l4S').value),W=parseFloat(q('l4W').value),P=parseFloat(q('l4P').value),o=q('l4O'),v=q('l4V');
      q('l4W').parentElement.style.display=T==='place'?'none':'';q('l4P').parentElement.style.display=T==='win'?'none':'';
      var needW=T!=='place',needP=T!=='win';
      if(!(S>0)||(needW&&!(W>1))||(needP&&!(P>1))){o.innerHTML='<div><b>—</b>type a stake and '+(T==='ew'?'both prices':'the price')+' (above $1.00)</div>';v.textContent='The price is what you get back for each $1, stake included.';return}
      var out=S*(T==='ew'?2:1),h='';
      function cell(cls,val,txt){return '<div><b class="'+cls+'">'+val+'</b>'+txt+'</div>'}
      h+=cell('',money(out),'total you put on');
      if(T==='win'){h+=cell('up',money(S*W-out),'profit if it wins (returns '+money(S*W)+')')+cell('down',money(-out),'if it does not win')}
      else if(T==='place'){h+=cell('up',money(S*P-out),'profit if it places (returns '+money(S*P)+')')+cell('down',money(-out),'if it misses the places')}
      else{var win=S*W+S*P,pl=S*P;h+=cell('up',money(win-out),'profit if it wins (returns '+money(win)+')')+cell(pl-out>=0?'up':'down',money(pl-out),'if it only places (returns '+money(pl)+')')+cell('down',money(-out),'if it misses the places')}
      o.innerHTML=h;
      v.textContent=T==='win'?'To break even it must win '+(100/W).toFixed(1)+'% of the time.':T==='place'?'To break even it must place '+(100/P).toFixed(1)+'% of the time.':(pl<out?'A place alone does not cover both stakes at these prices.':'A place alone covers both stakes at these prices.')}
    ['l4S','l4W','l4P'].forEach(function(id){q(id).addEventListener('input',go)});q('l4T').addEventListener('change',go);go()}

  /* ---------- closing band: the Level 3 track seen from trackside, wide screens only ---------- */
  var band=el('section','lv4-band','<div class="in"><div class="eye">Track Edge · racing desk</div><h2>Skipping is a <em>position too.</em></h2><button type="button" class="cta" data-go="tonight">Back to today\'s picks →</button></div>');
  band.setAttribute('aria-label','Back to today');
  var foot=d.querySelector('.sitefoot');if(foot)foot.parentNode.insertBefore(band,foot);
  var inBand=false;
  function bandOn(on){var t=window.__te3d;if(!t||on===inBand)return;inBand=on;
    if(on){window.__te3dHold=true;band.insertBefore(t.cv,band.firstChild);t.api.shift(2);t.api.pick(0);t.api.resize();t.api.run(true)}
    else{window.__te3dHold=false;t.attach();t.api.resize()}}
  if('IntersectionObserver' in window&&foot){
    new IntersectionObserver(function(e){bandOn(e[0].isIntersecting&&innerWidth>=900)},{rootMargin:'200px 0px'}).observe(band)}
  function bandReady(){band.classList.toggle('on',!!window.__te3d&&innerWidth>=900)}
  var tries=0,iv=setInterval(function(){bandReady();if(window.__te3d||++tries>40)clearInterval(iv)},500);
  addEventListener('resize',bandReady);

  var busy=false;
  function run(){if(busy)return;busy=true;requestAnimationFrame(function(){busy=false;[rail,toc,ret].forEach(function(f){try{f()}catch(e){console.error('lv4',e&&e.message)}})})}
  new MutationObserver(run).observe(pg,{childList:true,subtree:true});run();
})();

/* ==== design.js ==== */
;/* Track Edge "Design options" (Level 4). Look only. Choices are kept on this device (if the browser allows it) and never change a number. */
(function(){
  var d=document,root=d.documentElement,KEY='te-design-v1',LOOKS='te-looks-v1',MAX=6;
  var G=[
    ['lay','Top layout',[['','Standard'],['flip','Pick card first'],['centre','Centred'],['top','Pick card across the top'],['split','Split in two'],['stack','Big headline']]],
    ['size','Top size',[['','Standard'],['compact','Compact (more on screen)'],['big','Big']]],
    ['top','Top colour (menu, first screen, footer)',[['turf','Bright turf','#14864f'],['royal','Royal blue','#1a6fc8'],['aqua','Aqua','#0f8c94'],['','Pine green (live)','#0b2a21'],['navy','Midnight navy','#0b1f3a'],['charcoal','Charcoal','#17191c'],['maroon','Deep maroon','#3a0f14'],['teal','Ocean teal','#06333a']]],
    ['page','Page colour',[['spring','Spring green','#dcefd9'],['sun','Sunny','#f8e7b4'],['bluesky','Blue sky','#d3e6f8'],['','Cream (live)','#f1ede3'],['sand','Warm sand','#e8dcc2'],['sage','Sage','#dde6d8'],['sky','Sky grey','#dfe8f1'],['stone','Stone','#e2e0dc']]],
    ['card','Card colour',[['','Paper','#fffefb'],['cream','Cream','#fbf3df'],['mint','Mint','#eef7ee'],['ice','Ice blue','#eef5fc'],['sand','Sand','#f5e9d0']]],
    ['acc','Buttons and highlights',[['','Brass','#d9a738'],['orange','Orange','#e8772e'],['sky','Sky blue','#3aa0e8'],['lime','Lime','#84c441'],['coral','Coral','#ea6257']]],
    ['pick','Pick card colour',[['','Cream','#f4ecd8'],['white','White','#ffffff'],['gold','Gold','#f6e2ad'],['mint','Mint','#e2f1e3'],['sky','Sky','#e1edf8']]],
    ['bo','Best pick tickets',[['','Above the headline'],['under','Under the first screen']]],
    ['pat','Page background',[['','Plain'],['grid','Fine grid'],['rings','Track rings'],['dots','Dots'],['fade','Colour fade']]]
  ];
  function get(k){try{return JSON.parse(localStorage.getItem(k)||'null')}catch(e){return null}}
  function set(k,v){try{localStorage.setItem(k,JSON.stringify(v));return true}catch(e){return false}}
  var DEF={top:'turf',page:'spring',pat:'fade',pick:'white'},PRE=[['Bright turf (standard)',DEF],['Blue sky day',{top:'royal',page:'bluesky',card:'ice',acc:'orange',pick:'white',pat:'fade'}],['Sunny track',{top:'turf',page:'sun',card:'cream',acc:'orange',pick:'gold',pat:'rings'}],['Aqua coast',{top:'aqua',page:'sky',card:'ice',acc:'coral',pick:'white',pat:'dots'}],['Live green (as now)',{}]];function cl(o){return JSON.parse(JSON.stringify(o))}
  function old(){var o=get('te_design');if(!o||typeof o!=='object')return null;var c=cl(DEF),M={navy:'navy',charcoal:'charcoal',teal:'teal'},t=M[o.hero]||M[o.bar];if(t)c.top=t;
    if({orange:1,lime:1,sky:1}[o.acc])c.acc=o.acc;var T={sand:'gold',sage:'mint',ice:'sky'}[o.tk];if(T)c.pick=T;var B={sand:'sand',sage:'sage',stone:'stone',ice:'sky'}[o.body];if(B)c.page=B;
    if(o.lay==='left'||o.lay==='leftunder')c.lay='flip';if(o.lay==='under'||o.lay==='leftunder')c.bo='under';return c}
  var cur=get(KEY)||old()||cl(DEF),looks=get(LOOKS)||[];if(!Array.isArray(looks))looks=[];
  function apply(){root.setAttribute('data-d-set','1');G.forEach(function(g){var v=cur[g[0]]||'';if(v&&g[2].some(function(o){return o[0]===v}))root.setAttribute('data-d-'+g[0],v);else root.removeAttribute('data-d-'+g[0])});
    try{var t=window.__te3d,cs=getComputedStyle(root);if(t&&t.api.tint)t.api.tint(cs.getPropertyValue('--pine-3').trim(),cs.getPropertyValue('--pine').trim(),cs.getPropertyValue('--brass-2').trim())}catch(e){}
    try{dispatchEvent(new Event('resize'))}catch(e){}}
  apply();var tries=0,iv=setInterval(function(){if(window.__te3d||++tries>30){clearInterval(iv);apply()}},500);

  var btn=d.createElement('button');btn.type='button';btn.className='do-btn';btn.setAttribute('aria-expanded','false');
  btn.innerHTML='<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3 6h9M16 6h1M3 14h1M8 14h9"/><circle cx="14" cy="6" r="2"/><circle cx="6" cy="14" r="2"/></svg><span>Design<b style="font-weight:inherit"> options</b></span>';
  var pan=d.createElement('div');pan.className='do-pan';pan.hidden=true;pan.setAttribute('role','dialog');pan.setAttribute('aria-label','Design options');
  d.body.appendChild(btn);d.body.appendChild(pan);
  function same(a,b){return G.every(function(g){return (a[g[0]]||'')===(b[g[0]]||'')})}
  function draw(){
    var h='<button type="button" class="do-x" data-x="1">close</button><h2>Design options</h2><p class="do-sub">Tap to change the look. It is kept on this device as you go. Numbers and picks never change.</p>';
    h+='<div class="do-saved"><h3 style="margin-top:0">My saved looks</h3>';
    if(!looks.length)h+='<p>None yet. Set it up how you like, then tap Save this look.</p>';
    else h+='<div class="do-row" style="margin-bottom:10px">'+looks.map(function(l,i){return '<span class="do-look"><button type="button" class="do-o'+(same(l,cur)?' on':'')+'" data-look="'+i+'">Look '+(i+1)+'</button><button type="button" class="do-del" data-del="'+i+'" aria-label="Delete look '+(i+1)+'">×</button></span>'}).join('')+'</div>';
    h+='<div class="do-row"><button type="button" class="do-o do-pri" data-save="1">Save this look</button><button type="button" class="do-o" data-reset="1">Back to standard</button></div><p class="do-note" id="doMsg" aria-live="polite"></p></div>';
    h+='<h3>Ready-made looks</h3><div class="do-row">'+PRE.map(function(p,i){return '<button type="button" class="do-o'+(same(p[1],cur)?' on':'')+'" data-pre="'+i+'">'+p[0]+'</button>'}).join('')+'</div>';
    G.forEach(function(g){h+='<h3>'+g[1]+'</h3><div class="do-row">'+g[2].map(function(o){return '<button type="button" class="do-o'+((cur[g[0]]||'')===o[0]?' on':'')+'" data-g="'+g[0]+'" data-v="'+o[0]+'">'+(o[2]?'<i style="background:'+o[2]+'"></i>':'')+o[1]+'</button>'}).join('')+'</div>'});
    h+='<p class="do-note">Colours apply to the light theme. Top layout shows on pages that have a pick card.</p>';
    var y=pan.scrollTop;pan.innerHTML=h;pan.scrollTop=y}
  function msg(t){var m=pan.querySelector('#doMsg');if(m)m.textContent=t}
  function open(o){pan.hidden=!o;btn.setAttribute('aria-expanded',o?'true':'false');if(o)draw()}
  btn.addEventListener('click',function(){open(pan.hidden)});
  var IC='<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/></svg>';
  function mk(c,h){var x=d.createElement('button');x.type='button';x.className=c;x.setAttribute('data-do-open','1');x.setAttribute('aria-label','Design options');x.innerHTML=h;return x}
  function hb(){var b=d.querySelector('.pvbar .pvb');if(b&&!b.querySelector('[data-do-open]'))b.insertBefore(mk('td-open td-wide','Design'),b.firstChild);var m=d.querySelector('.mast .sp');if(m&&!m.querySelector('[data-do-open]'))m.insertBefore(mk('td-ph',IC),m.firstChild)}
  hb();setInterval(hb,2000);d.addEventListener('click',function(e){var t=e.target.closest&&e.target.closest('[data-do-open]');if(t){e.preventDefault();e.stopImmediatePropagation();open(pan.hidden)}},true);
  d.addEventListener('keydown',function(e){if(e.key==='Escape'&&!pan.hidden)open(false)});
  d.addEventListener('click',function(e){if(!pan.hidden&&!pan.contains(e.target)&&!btn.contains(e.target))open(false)},true);
  pan.addEventListener('click',function(e){var b=e.target.closest('button');if(!b)return;var t='';
    if(b.dataset.x){open(false);return}
    if(b.dataset.g){if(b.dataset.v)cur[b.dataset.g]=b.dataset.v;else delete cur[b.dataset.g]}
    else if(b.dataset.pre){cur=cl(PRE[+b.dataset.pre][1])}
    else if(b.dataset.reset){cur=cl(DEF);t='Back to the standard look.'}
    else if(b.dataset.look){cur=JSON.parse(JSON.stringify(looks[+b.dataset.look]||{}))}
    else if(b.dataset.del){looks.splice(+b.dataset.del,1);set(LOOKS,looks)}
    else if(b.dataset.save){if(looks.some(function(l){return same(l,cur)}))t='This look is already saved.';else if(looks.length>=MAX)t='You have 6 saved looks. Delete one first.';else{looks.push(JSON.parse(JSON.stringify(cur)));t=set(LOOKS,looks)?'Saved as Look '+looks.length+'.':'Saved for now, but this browser would not keep it after you close the page.'}}
    set(KEY,cur);apply();draw();if(t)msg(t)});
})();
