/*BuildFitAI landing v2 - effects only. Studio untouched. Free CSS/JS + Three.js CDN.*/
(function(){
if(window.__bfLandingV2)return;window.__bfLandingV2=1;
if(/\/studio(\/|$)/.test(location.pathname))return;
var/**/css=`
html{background:#000}body{background:#000!important;overflow-x:hidden}
.bf-bg{position:fixed;inset:0;z-index:0;pointer-events:none;overflow:hidden;background:radial-gradient(900px 520px at 50% -10%,rgba(99,102,241,.20),transparent 60%),radial-gradient(700px 500px at 88% 32%,rgba(245,158,11,.10),transparent 60%),radial-gradient(800px 600px at 8% 72%,rgba(14,165,233,.12),transparent 60%),#000}
.bf-bg:before{content:'';position:absolute;inset:-40%;background-image:linear-gradient(rgba(255,255,255,.045) 1px,transparent 1px),linear-gradient(90deg,rgba(255,255,255,.045) 1px,transparent 1px);background-size:72px 72px;transform:perspective(900px) rotateX(58deg) translateY(18%);mask-image:radial-gradient(ellipse 75% 65% at 50% 42%,#000 30%,transparent 78%);animation:bfGrid 22s linear infinite}
@keyframes bfGrid{to{background-position:0 72px,72px 0}}
.bf-orb{position:absolute;border-radius:50%;filter:blur(70px);opacity:.55;will-change:transform}
.bf-orb.a{width:520px;height:520px;left:-140px;top:12%;background:#3730a3}.bf-orb.b{width:460px;height:460px;right:-120px;top:38%;background:#92400e;opacity:.38}.bf-orb.c{width:420px;height:420px;left:38%;bottom:-220px;background:#075985;opacity:.42}
#bf-particles{position:fixed;inset:0;z-index:1;pointer-events:none;opacity:.8}
main{position:relative;z-index:2}header{position:relative;z-index:50}
main h1{background:linear-gradient(180deg,#fff 30%,#c7d2fe 78%,#fbbf24 115%);-webkit-background-clip:text;background-clip:text;color:transparent!important;filter:drop-shadow(0 12px 44px rgba(99,102,241,.35))}
main a,main button{transition:transform .35s cubic-bezier(.2,.8,.2,1),box-shadow .35s,border-color .35s,background .35s!important}
main a:hover,main button:hover{transform:translateY(-3px);box-shadow:0 18px 44px rgba(0,0,0,.55),0 0 0 1px rgba(255,255,255,.14),0 10px 34px rgba(99,102,241,.22)}
main section a{backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px)}
.bf-reveal{opacity:0;transform:translateY(38px);transition:opacity .9s ease,transform .9s cubic-bezier(.2,.8,.2,1)}
.bf-reveal.bf-in{opacity:1;transform:none}
.bf-stage{position:relative;width:100%;height:min(80vh,740px);min-height:520px;border-radius:28px;overflow:hidden;background:radial-gradient(900px 520px at 50% 88%,rgba(245,158,11,.16),transparent 58%),radial-gradient(760px 480px at 78% 8%,rgba(56,189,248,.16),transparent 55%),linear-gradient(180deg,#070914,#020204 72%);border:1px solid rgba(255,255,255,.14);box-shadow:0 40px 120px rgba(0,0,0,.75),inset 0 1px 0 rgba(255,255,255,.16),0 0 90px rgba(99,102,241,.16)}
.bf-stage canvas{display:block;width:100%;height:100%}
.bf-glass{position:absolute;z-index:3;color:#fff;background:rgba(255,255,255,.07);border:1px solid rgba(255,255,255,.16);backdrop-filter:blur(16px) saturate(150%);-webkit-backdrop-filter:blur(16px) saturate(150%);border-radius:18px;box-shadow:0 18px 50px rgba(0,0,0,.4)}
.bf-title{left:22px;top:22px;padding:16px 20px;max-width:340px}.bf-title small{letter-spacing:.28em;font-size:10px;color:#fbbf24}.bf-title b{display:block;font-size:26px;line-height:1.05;margin:6px 0}.bf-title span{font-size:13px;color:rgba(255,255,255,.72)}
.bf-spec{right:22px;top:22px;padding:14px 18px;font-size:12px;letter-spacing:.14em;color:rgba(255,255,255,.85);text-align:right}.bf-spec b{color:#fbbf24}
.bf-progress{left:22px;right:22px;bottom:22px;padding:15px 20px;display:flex;align-items:center;gap:18px}.bf-progress .lbl{font-size:11px;letter-spacing:.24em;white-space:nowrap}.bf-progress .lbl b{color:#fbbf24}.bf-track{flex:1;height:5px;border-radius:99px;background:rgba(255,255,255,.14);overflow:hidden}.bf-fill{height:100%;width:0;border-radius:99px;background:linear-gradient(90deg,#38bdf8,#818cf8,#f59e0b);box-shadow:0 0 18px rgba(245,158,11,.8)}
@media(max-width:700px){.bf-stage{min-height:460px}.bf-spec{display:none}.bf-title{max-width:250px}.bf-title b{font-size:20px}}
@media(prefers-reduced-motion:reduce){.bf-bg:before{animation:none}.bf-reveal{transition:none;opacity:1;transform:none}}
`;
function/**/el(tag,cls,html){var/**/e=document.createElement(tag);if(cls)e.className=cls;if(html)e.innerHTML=html;return/**/e}
function/**/clamp(v){return/**/Math.max(0,Math.min(1,v))}function/**/ease(t){return/**/1-Math.pow(1-t,3)}
function/**/init(){
if(document.querySelector('.bf-stage'))return;
var/**/st=el('style');st.textContent=css;document.head.appendChild(st);
var/**/bg=el('div','bf-bg','<div class="bf-orb a"></div><div class="bf-orb b"></div><div class="bf-orb c"></div>');document.body.prepend(bg);
var/**/pc=el('canvas');pc.id='bf-particles';document.body.appendChild(pc);particles(pc);
reveal();
var/**/target=document.querySelector('[aria-label*="Blueprint floor plan"]')||document.querySelector('main canvas');
if(!target)return;
var/**/host=target,i=0;
while(host.parentElement&&i<7&&host.getBoundingClientRect().width<Math.min(1020,innerWidth*.78)){host=host.parentElement;i++}
host.innerHTML='';host.removeAttribute('aria-label');
var/**/stage=el('div','bf-stage','<div class="bf-glass bf-title"><small>SCROLL TO BUILD</small><b>The Aurora Villa</b><span>A completely different premium home - foundation to first light, built by your scroll.</span></div><div class="bf-glass bf-spec">G+1 &middot; <b>GLASS</b><br>TIMBER &middot; STONE &middot; POOL</div><div class="bf-glass bf-progress"><div class="lbl">BUILDING&nbsp; <b id="bf-stage-name">FOUNDATION</b></div><div class="bf-track"><div class="bf-fill" id="bf-fill"></div></div><div class="lbl" id="bf-pct">0%</div></div>');
host.appendChild(stage);
var/**/s=document.createElement('script');s.src='https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js';s.onload=function(){house(stage)};document.head.appendChild(s);
addEventListener('scroll',function(){var/**/y=scrollY;bg.querySelector('.a').style.transform='translateY('+(y*.08)+'px)';bg.querySelector('.b').style.transform='translateY('+(-y*.05)+'px)';bg.querySelector('.c').style.transform='translateY('+(y*.04)+'px)'},{passive:true});
}
function/**/particles(cv){var/**/x=cv.getContext('2d'),w,h,ps=[];function/**/rs(){w=cv.width=innerWidth;h=cv.height=innerHeight}rs();addEventListener('resize',rs);for(var/**/i=0;i<90;i++)ps.push({x:Math.random(),y:Math.random(),r:Math.random()*1.8+.4,s:Math.random()*.00045+.00012,o:Math.random()*.6+.2});(function/**/loop(t){x.clearRect(0,0,w,h);ps.forEach(function(p){p.y-=p.s;if(p.y<0)p.y=1;var/**/tw=.55+.45*Math.sin(t/900+p.x*20);x.beginPath();x.arc(p.x*w,p.y*h,p.r,0,7);x.fillStyle='rgba(191,219,254,'+(p.o*tw)+')';x.fill()});requestAnimationFrame(loop)})(0)}
function/**/reveal(){var/**/items=document.querySelectorAll('main h2,main h3,main section > div,main section a');items.forEach(function(e,i){e.classList.add('bf-reveal');e.style.transitionDelay=((i%4)*70)+'ms'});var/**/io=new/**/IntersectionObserver(function(es){es.forEach(function(e){if(e.isIntersecting){e.target.classList.add('bf-in');io.unobserve(e.target)}})},{threshold:.12});items.forEach(function(e){io.observe(e)})}
function/**/house(stage){
var/**/T=window.THREE;if(!T)return;
var/**/renderer=new/**/T.WebGLRenderer({antialias:true,alpha:true});renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;stage.prepend(renderer.domElement);
var/**/scene=new/**/T.Scene();scene.fog=new/**/T.Fog(0x05060d,24,46);
var/**/cam=new/**/T.PerspectiveCamera(38,1,.1,100);cam.position.set(12.5,7.6,14.5);
scene.add(new/**/T.AmbientLight(0x8ea2ff,.55));
var/**/moon=new/**/T.DirectionalLight(0xcfe4ff,1.15);moon.position.set(-8,14,7);moon.castShadow=true;moon.shadow.mapSize.set(2048,2048);scene.add(moon);
var/**/warm=new/**/T.PointLight(0xffb45e,0,22);warm.position.set(0,3.4,4.5);scene.add(warm);
var/**/poolLight=new/**/T.PointLight(0x38bdf8,0,14);poolLight.position.set(4.6,.8,5.4);scene.add(poolLight);
var/**/M={stone:new/**/T.MeshStandardMaterial({color:0x2a2d36,roughness:.9}),white:new/**/T.MeshStandardMaterial({color:0xf3ead9,roughness:.65}),dark:new/**/T.MeshStandardMaterial({color:0x171a21,roughness:.55,metalness:.25}),wood:new/**/T.MeshStandardMaterial({color:0x9a5a2e,roughness:.7}),wood2:new/**/T.MeshStandardMaterial({color:0xc47b3a,roughness:.65}),roof:new/**/T.MeshStandardMaterial({color:0x11131a,roughness:.4,metalness:.35}),glass:new/**/T.MeshStandardMaterial({color:0x9fd8ff,roughness:.08,metalness:.1,transparent:true,opacity:.42,emissive:0x1d4e6b,emissiveIntensity:.55}),pool:new/**/T.MeshStandardMaterial({color:0x0ea5e9,roughness:.15,transparent:true,opacity:.82,emissive:0x0369a1,emissiveIntensity:.7}),leaf:new/**/T.MeshStandardMaterial({color:0x14532d,roughness:.9}),trunk:new/**/T.MeshStandardMaterial({color:0x4a2f1d,roughness:.9}),glow:new/**/T.MeshStandardMaterial({color:0xffc978,emissive:0xff9d2e,emissiveIntensity:2.4,transparent:true,opacity:0})};
var/**/root=new/**/T.Group();scene.add(root);var/**/parts=[];
function/**/add(mesh,t0,t1,mode){mesh.castShadow=true;mesh.receiveShadow=true;mesh.userData={t0:t0,t1:t1,mode:mode||'rise',y:mesh.position.y};root.add(mesh);parts.push(mesh);return/**/mesh}
function/**/box(w,h,d,x,y,z,mat,t0,t1,mode){var/**/g=new/**/T.BoxGeometry(w,h,d);if((mode||'rise')==='rise')g.translate(0,h/2,0);var/**/m=new/**/T.Mesh(g,mat);m.position.set(x,(mode||'rise')==='rise'?y:y+h/2,z);return/**/add(m,t0,t1,mode)}
function/**/cyl(r,h,x,y,z,mat,t0,t1){var/**/g=new/**/T.CylinderGeometry(r,r*1.15,h,20);g.translate(0,h/2,0);var/**/m=new/**/T.Mesh(g,mat);m.position.set(x,y,z);return/**/add(m,t0,t1,'rise')}
var/**/disc=new/**/T.Mesh(new/**/T.CylinderGeometry(9.4,9.8,.32,56),new/**/T.MeshStandardMaterial({color:0x0b0e16,roughness:.85}));disc.position.y=-.18;disc.receiveShadow=true;root.add(disc);
var/**/grid=new/**/T.GridHelper(18,36,0x334155,0x1e293b);grid.position.y=.01;grid.material.transparent=true;grid.material.opacity=.34;root.add(grid);
box(12.6,.55,8.6,0,0,0,M.stone,0,.16);box(13.4,.22,9.4,0,-.05,0,M.dark,0,.14);
box(4.6,.18,2.5,3.4,.55,3.15,M.pool,.08,.22,'fade');box(5,.34,.18,3.4,.42,4.48,M.white,.08,.2);
for(var/**/si=0;si<3;si++)box(2.6-si*.35,.16,.55,-3.7,.12+si*.16,4.75-si*.42,M.stone,.05,.18);
box(5.8,3.1,5.6,-2.5,.55,-.5,M.white,.18,.42);
box(3.7,5.5,5.2,2.75,.55,-.7,M.dark,.24,.5);
box(6.5,2.7,5.4,-1.15,3.65,-.55,M.white,.34,.56);
box(1.15,5.5,5.5,4.95,.55,-.65,M.wood,.3,.52);
for(var/**/wi=0;wi<7;wi++)box(.13,4.9,.13,4.42+wi*.17,.75,2.18,wi%2?M.wood2:M.wood,.4,.58);
box(5.9,.32,5.7,-2.5,3.62,-.5,M.wood,.42,.56);
box(7.6,.28,6.4,-1.15,6.35,-.55,M.roof,.52,.7,'drop');
box(4.7,.26,6.1,2.9,6.05,-.7,M.roof,.58,.74,'drop');
box(7.7,.09,6.5,-1.15,6.3,-.55,M.wood2,.6,.74,'drop');
box(4.9,2.35,.1,-2.55,.95,2.34,M.glass,.68,.84,'fade');
box(5.6,2.05,.1,-1.2,3.95,2.19,M.glass,.72,.88,'fade');
box(2.7,4.5,.1,2.55,1.05,1.94,M.glass,.7,.86,'fade');
box(.1,2.2,4.2,.68,.95,-.4,M.glass,.74,.88,'fade');
for(var/**/mi=0;mi<6;mi++)box(.07,2.35,.13,-4.75+mi*.92,.95,2.38,M.dark,.76,.9,'fade');
for(var/**/mj=0;mj<5;mj++)box(.07,2.05,.13,-3.75+mj*1.28,3.95,2.23,M.dark,.78,.9,'fade');
box(7.2,.09,.09,-1.15,6.18,2.72,M.glow,.86,.98,'fade');box(4.3,.09,.09,2.9,5.88,2.42,M.glow,.88,1,'fade');
box(4.7,.07,.07,-2.55,3.36,2.42,M.glow,.88,1,'fade');
[[-5.6,4.5],[5.9,4.2],[-5.9,-2.6],[6.1,-3]].forEach(function(p){cyl(.07,.85,p[0],.05,p[1],M.dark,.8,.92);var/**/s=new/**/T.Mesh(new/**/T.SphereGeometry(.17,18,14),M.glow);s.position.set(p[0],1.02,p[1]);add(s,.88,1,'fade')});
[[-6.6,2.8,1.25],[6.8,1.4,1.5],[-6.2,-3.4,1],[6.6,-3.8,1.2]].forEach(function(p){cyl(.13,1.5,p[0],0,p[1],M.trunk,.55,.75);var/**/c=new/**/T.Mesh(new/**/T.SphereGeometry(p[2],22,16),M.leaf);c.position.set(p[0],2.15,p[1]);c.scale.y=1.25;add(c,.62,.85,'fade')});
var/**/names=[[0,'FOUNDATION'],[.18,'WALLS RISING'],[.52,'ROOF SLABS'],[.68,'GLASS + WINDOWS'],[.86,'LIGHTS ON']];
var/**/fill=document.getElementById('bf-fill'),pct=document.getElementById('bf-pct'),nm=document.getElementById('bf-stage-name');
var/**/mx=0,my=0;stage.addEventListener('pointermove',function(e){var/**/r=stage.getBoundingClientRect();mx=(e.clientX-r.left)/r.width-.5;my=(e.clientY-r.top)/r.height-.5});
function/**/resize(){var/**/w=stage.clientWidth,h=stage.clientHeight;renderer.setSize(w,h);cam.aspect=w/h;cam.updateProjectionMatrix()}resize();addEventListener('resize',resize);
var/**/shown=0;
(function/**/anim(t){
requestAnimationFrame(anim);
var/**/r=stage.getBoundingClientRect();
var/**/target=clamp((innerHeight*.92-r.top)/(innerHeight*.95));
shown+=(target-shown)*.065;var/**/p=shown;
parts.forEach(function(m){var/**/u=m.userData,e=ease(clamp((p-u.t0)/(u.t1-u.t0)));m.visible=e>0.001;
if(u.mode==='rise'){m.scale.y=Math.max(e,.001);m.position.y=u.y}
else/**/if(u.mode==='drop'){m.position.y=u.y+(1-e)*3.4;m.scale.set(1,1,1)}
else{m.scale.setScalar(.92+.08*e);m.position.y=u.y}
});
var/**/lit=ease(clamp((p-.84)/.16));M.glow.opacity=lit;warm.intensity=lit*2.1;poolLight.intensity=.35+lit*1.1;
root.rotation.y=-.22+p*.42+mx*.22+Math.sin(t/2600)*.025;root.position.y=Math.sin(t/1800)*.05;
cam.position.y=7.6-my*1.4+p*.7;cam.lookAt(0,2.35,0);
if(fill){fill.style.width=(p*100)+'%';pct.textContent=Math.round(p*100)+'%';var/**/cur=names[0][1];names.forEach(function(n){if(p>=n[0])cur=n[1]});nm.textContent=cur}
renderer.render(scene,cam);
})(0);
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',function(){setTimeout(init,900)});else/**/setTimeout(init,900);
})();
