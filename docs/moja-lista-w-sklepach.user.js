// ==UserScript==
// @name         Moja lista gier w sklepach
// @namespace    moja-biblioteka-gier
// @version      1.8.1
// @updateURL    https://adisman1.github.io/moja-biblioteka-gier/moja-lista-w-sklepach.user.js
// @downloadURL  https://adisman1.github.io/moja-biblioteka-gier/moja-lista-w-sklepach.user.js
// @description  Zaznacza w sklepach internetowych gry, które masz na liście w Mojej bibliotece gier, albo zostawia na stronie tylko je.
// @match        *://*/*
// @match        file:///*
// @match        file://*/*
// @exclude-match https://claude.ai/*
// @noframes
// @run-at       document-idle
// @inject-into  content
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_addValueChangeListener
// @grant        GM_registerMenuCommand
// @grant        GM_xmlhttpRequest
// @connect      script.google.com
// @connect      script.googleusercontent.com
// ==/UserScript==
(()=>{'use strict';
/* Wspólne dla biblioteki i wtyczki: sprowadza tytuł do porównywalnej postaci */
const WT=(()=>{
  const ROM={ii:'2',iii:'3',iv:'4',v:'5',vi:'6',vii:'7',viii:'8',ix:'9',xi:'11',xii:'12',xiii:'13',xiv:'14',xv:'15',xvi:'16',wwii:'ww2'};
  const STOP=new Set('the a an and n i marvels part volume vol'.split(' '));
  const SKR=[[/\b(the )?legend of zelda\b/g,'zelda'],[/\bgrand theft auto\b/g,'gta'],[/\bcall of duty\b/g,'cod'],[/\bneed for speed\b/g,'nfs'],[/\bred dead redemption\b/g,'rdr'],[/\bgran turismo\b/g,'gt'],[/\bmortal kombat\b/g,'mk'],[/\bassassins creed\b/g,'ac'],[/\b(tom clancys|sid meiers|ea sports)\b/g,' '],[/\bbrothers\b/g,'bros'],[/\bversus\b/g,'vs'],[/\bspider man\b/g,'spiderman'],[/\bgame of (the )?year\b/g,'goty']];
  /* Wydania: ta sama gra, inne pudełko */
  const ED=new Set('deluxe gold goty ultimate definitive complete standard remastered remaster hd collectors collector limited premium steelbook launch special enhanced legendary anniversary director directors cut edition edycja edycje wersja version kompletna kolekcjonerska specjalna'.split(' '));
  /* Słowa z ogłoszeń, które nic nie mówią o tytule */
  const SZ=new Set(('gra gry gier game games videogame na do od po z ze w we dla for on of is bez dlc oraz lub nowa nowy nowe nowka folia folii zafoliowana uzywana uzywany uzywane stan bdb db idealny idealna dobry bardzo jak plyta plyty plyt plytka disc disk cd box pudelko pudelkowa pudelkowe pudelku okladka kartridz kartridza kartridge cartridge cart kod klucz key digital cyfrowa download komplet pl eng en eng ang de fr eu eur pal ntsc usa us uk jp polska polski polskie polskim polsku polskiej jezyk jezyku dubbing napisy angielska pierwsze drugie trzecie wydanie sklep gratis wysylka szybka dzis 24h faktura fv vat premiera preorder przedsprzedaz hit hits unikat okazja tanio oryginal oryginalna oryginalny sony microsoft nintendo playstation xbox only exclusive platinum greatest essentials selects marvel disney pixar disneys free demo sale nowosc szt sztuka sprzedam wymiana zamiana warszawa krakow day one xbx marka rozmiar wiek pegi').split(' '));
  const ZLE=new Set('kontroler kontrolery pad pady gamepad joycon etui pokrowiec figurka figurki amiibo plakat plakaty poster poradnik guide ksiazka komiks koszulka bluza kubek brelok maskotka pluszak naklejka naklejki skin skiny ost soundtrack winyl vinyl funko ladowarka kabel sluchawki szklo podkladka lampka plecak puzzle klocki artbook voucher doladowanie season'.split(' '));
  const PL=[['3ds','(new )?(nintendo )?(3ds|2ds)( xl)?'],['sw2','(nintendo )?switch ?2|nsw2|ns2'],['sw','(nintendo )?switch( (lite|oled))?|nsw'],['ps5','(sony )?(playstation|play station|ps) ?5'],['ps4','(sony )?(playstation|play station|ps) ?4'],['ps3','(sony )?(playstation|play station|ps) ?3'],['ps2','(sony )?(playstation|play station|ps) ?2'],['ps1','(sony )?(playstation|play station|ps) ?1|psx|psone'],['vita','(ps |playstation |play station )?vita|psvita'],['psp','psp|playstation portable'],['x360','(microsoft )?xbox ?360|x ?360'],['xone','(microsoft )?xbox ?one|xone|xb1'],['xs','(microsoft )?xbox ?series( ?(x|s))*|xsx|xss'],['wiiu','(nintendo )?wii ?u'],['wii','(nintendo )?wii'],['gba','(nintendo )?game ?boy advance|gba'],['gbc','(nintendo )?game ?boy colou?r|gbc'],['gb','(nintendo )?game ?boy'],['gc','(nintendo )?game ?cube|ngc'],['n64','nintendo ?64|n64'],['snes','super nintendo|super nes|snes'],['nes','nes|pegasus'],['ds','nintendo ?dsi?|n?ds( lite)?|dsi'],['md','(sega )?(mega ?drive|genesis)'],['dc','(sega )?dreamcast'],['sat','(sega )?saturn'],['gg','game ?gear'],['sms','master ?system'],['pc','pc|steam|windows|epic games']].map(([c,r])=>[c,new RegExp('(?<![^ ])(?:'+r+')(?![^ ])','g')]);
  const prosto=s=>s.normalize('NFD').replace(/[\u0300-\u036f\u2122\u00ae\u00a9]/g,'').toLowerCase().replace(/[łøđ²³ßæ]/g,c=>({'ł':'l','ø':'o','đ':'d','²':'2','³':'3','ß':'ss','æ':'ae'})[c]).replace(/['’`´]/g,'').replace(/&/g,' and ');
  const slowa=s=>s.replace(/[^\p{L}\p{N}]+/gu,' ').trim();
  function tytul(s){return s.replace(/^\s*([^,()]{2,60}), (the|a|an)\b/i,'$2 $1')}
  /* → lista słów bez rodzajników, rzymskie liczby jako arabskie */
  function tok(s){
    s=' '+slowa(prosto(tytul(s))).replace(/(?<![^ ])(gta|fifa|nba|fc|cod|nfs|mk|gt|rdr|tekken|persona|f)(\d{1,2})(?![^ ])/g,'$1 $2')+' ';
    for(const[r,z]of SKR)s=s.replace(r,z);
    return s.split(' ').filter(Boolean).map(w=>ROM[w]||w).filter(w=>!STOP.has(w));
  }
  /* platformy wymienione w tekście */
  function plat(s,zb=new Set()){
    s=slowa(prosto(s)).replace(/(\d) (gb|tb)(?![^ ])/g,'$1$2');
    for(const[c,r]of PL)s=s.replace(r,()=>{zb.add(c);return'|'});
    return zb;
  }
  const bezNaw=s=>s.replace(/\(([^)]*)\)|\[([^\]]*)\]/g,' ');
  /* "Minecraft: PlayStation 4 Edition" → "Minecraft" */
  const bezWyd=s=>s.replace(/[:\-–]?\s*\b(new\s+)?(nintendo\s+)?(playstation|ps|xbox|nintendo|switch|wii|3ds)[\s\w]{0,8}edition\b/i,'');
  const zlep=t=>t.join('');
  /* klucze szukania dla tytułu z listy: [sklejony tekst, czy to skrót do rdzenia, liczba słów] */
  function klucze(t){
    const o=new Map(),dodaj=(a,ed)=>{if(!a.length)return;const k=zlep(a);if(k.length>1&&!o.has(k))o.set(k,[k,ed,a.length])};
    const a=tok(bezNaw(t)),b=tok(bezWyd(bezNaw(t)));dodaj(a,0);dodaj(b,0);
    const c=b.filter((w,i)=>!i||!ED.has(w));if(c.length<b.length&&/\D/.test(zlep(c)))dodaj(c,1);
    const d=b[0]&&/^disneys?$/.test(b[0])?b.slice(1):null;if(d&&d.length>1)dodaj(d,0);
    return[...o.values()];
  }
  return{tok,plat,klucze,zlep,bezNaw,bezWyd,tytul,ED,SZ,ZLE,PL,slowa,prosto};
})();

const $c=(t,a={},...d)=>{const e=document.createElement(t);for(const k in a)k in e&&k!=='list'?e[k]=a[k]:e.setAttribute(k,a[k]);e.append(...d);return e};
const odm=n=>n===1?'gra':n%10>1&&n%10<5&&(n%100<12||n%100>14)?'gry':'gier';
const odmW=n=>n===1?'wynik':n%10>1&&n%10<5&&(n%100<12||n%100>14)?'wyniki':'wyników';

/* kliknięcia udawane przez skrypt strony nie działają na przyciski wtyczki */
const tylkoLudzie=k=>k.addEventListener('click',e=>{if(e.isTrusted===false){e.preventDefault();e.stopImmediatePropagation()}},true);

/* ---------- Gry z karty pamięci 3DS ----------
   Biblioteka dokłada do listy pole „karta” ({ts, g:[[tytuł, platforma, inne tytuły, dłuższe tytuły]]}), tylko w przeglądarce,
   w której wczytano kartę. Trzymam je osobno: lista z innego komputera (bez karty) nie kasuje gier z karty, a starsza karta
   nie zastępuje nowszej. Pusta „g” = karta zapomniana w bibliotece. Zwraca true, gdy coś się zmieniło. */
function bierzKarte(d){
  if(!d||!d.karta||!Array.isArray(d.karta.g))return false;
  let s=null;try{s=JSON.parse(GM_getValue('karta','')||'null')}catch(e){}
  if(s&&(+s.ts||0)>(+d.karta.ts||0))return false;
  const t=JSON.stringify(d.karta);if(GM_getValue('karta','')===t)return false;
  GM_setValue('karta',t);return true;
}

/* czy lista d ma zastąpić zapisaną s: najpierw czas ostatniego wyboru (tw), potem czas powstania listy (ts).
   Biblioteka ze starszymi wyborami (np. localhost bez synchronizacji) nie cofa listy, nawet gdy ją właśnie zbudowała. */
function nowsza(d,s,rowne){
  if(!s||!Array.isArray(s.gry))return true;
  if(s.tw!=null){if(d.tw==null)return false;if(+d.tw!==+s.tw)return +d.tw>+s.tw}
  return rowne?(+d.ts||0)>=(+s.ts||0):(+d.ts||0)>(+s.ts||0);
}

/* ---------- Lista z Dysku Google (ten sam kod synchronizacji co w bibliotece) ---------- */
const SYRE=/^https:\/\/script\.google\.com\/macros\/s\/[\w-]{20,}\/exec\?k=[\w-]{16,}$/;
function zDysku(sila){
  const u=GM_getValue('sync','');if(!SYRE.test(u))return;
  const t=+GM_getValue('syncT',0)||0;if(!sila&&Date.now()-t<15*60e3)return;
  GM_setValue('syncT',Date.now());
  GM_xmlhttpRequest({method:'GET',url:u+'&co=w',timeout:30000,onload:r=>{try{
    const o=JSON.parse(r.responseText);if(!o.ok||!o.w)return;const d=JSON.parse(o.w);
    if(bierzKarte(d)){wczytaj();skanuj()}
    if(d.v!==1||!Array.isArray(d.gry)||!d.gry.length)return;
    let s=null;try{s=JSON.parse(GM_getValue('lista','')||'null')}catch(e){}
    if(!nowsza(d,s,false))return;
    GM_setValue('lista',o.w);wczytaj();skanuj()}catch(e){}}});
}

/* ---------- Strona z biblioteką: odbierz listę ---------- */
if(document.querySelector('meta[name="biblioteka-gier"]')){
  /* Listę przyjmuję tylko z adresów biblioteki (lokalnie, z pliku albo z GitHub Pages) i tylko nowszą od zapisanej.
     Pusta lista nie zastępuje niepustej, np. przy pierwszym otwarciu biblioteki pod nowym adresem. */
  if(location.protocol!=='file:'&&!/^(https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?|https:\/\/adisman1\.github\.io)$/.test(location.origin))return;
  let last='';
  const bierz=()=>{let t=null;try{t=localStorage.getItem('wtyczka-v1')}catch(e){}if(!t||t===last)return;
    try{const d=JSON.parse(t);if(d.v!==1||!Array.isArray(d.gry))return;last=t;
      bierzKarte(d);
      const H=document.documentElement.dataset;let k=null;try{k=JSON.parse(GM_getValue('karta','')||'null')}catch(e){}
      H.wtyczkaV=(typeof GM_info!=='undefined'&&GM_info.script&&GM_info.script.version)||'';
      H.wtyczkaKarta=k&&Array.isArray(k.g)?k.g.filter(e=>!e[4]).length:0;
      H.wtyczka=d.gry.length;
      let s=null;try{s=JSON.parse(GM_getValue('lista','')||'null')}catch(e){}
      if(s&&Array.isArray(s.gry)&&(!nowsza(d,s,true)||s.gry.length&&!d.gry.length))return;
      if(GM_getValue('lista','')!==t)GM_setValue('lista',t)}catch(e){}
    // kod synchronizacji z biblioteki: dzięki niemu wtyczka sama pobiera listę z Dysku Google na każdym komputerze
    try{const o=JSON.parse(localStorage.getItem('synchronizacja-v1')||'null');const u=o&&o.u||'';
      if(SYRE.test(u)&&GM_getValue('sync','')!==u)GM_setValue('sync',u)}catch(e){}};
  bierz();setInterval(()=>{if(!document.hidden)bierz()},1500);addEventListener('pagehide',bierz);document.addEventListener('visibilitychange',bierz);return;
}
if(location.protocol==='file:')return;

/* ---------- Dopasowywanie tytułów ---------- */
const SKLEP={n3ds:'3ds',dsi:'ds',switch:'sw',xbla:'x360',gb:'gb',gbc:'gbc',mcd:'md','32x':'md'};
const NAZWA={n3ds:'3DS',dsi:'DS',switch:'Switch',ps4:'PS4',x360:'Xbox 360',xbla:'Xbox 360',gba:'GBA',gbc:'GBC',gb:'Game Boy',ds:'DS',nes:'NES',snes:'SNES',n64:'N64',gc:'GameCube',wii:'Wii',ps1:'PS1',ps2:'PS2',psp:'PSP',md:'Mega Drive',dc:'Dreamcast',sat:'Saturn',xbox:'Xbox',gg:'Game Gear',sms:'Master System',amiga:'Amiga',c64:'C64'};
let L=null,IDX=new Map(),PAM=new Map(),GRY=[],KI=null;
const OPT0={m:1,n:1,p:1,a:0,k:1,h:0};
let on=GM_getValue('on',false),opt=Object.assign({},OPT0,GM_getValue('opt',{})),str=GM_getValue('strony',{});
/* tryb: 'w' = wszystkie gry, z listy w ramkach; 'l' = tylko gry z listy, reszta znika ze strony */
const trybOk=v=>v==='l'||v==='b'?'l':'w';
/* wersja 1.7.0 miała tryb „Brakujące” ('b'): to teraz „Tylko z listy” z włączonym ukrywaniem gier z karty */
if(GM_getValue('tryb','w')==='b'){opt={...opt,h:1};GM_setValue('opt',opt);GM_setValue('tryb','l')}
let tryb=trybOk(GM_getValue('tryb','w'));
/* opt.h: gry, które masz na karcie 3DS (także w innej wersji), znikają ze strony */
const kartaUkr=o=>!!(opt.h&&KI&&(o.s==='k'||o.na));
/* które oznaczone gry zostają na stronie w trybie „Tylko z listy” */
const zostaw=o=>o.s!=='n'&&!kartaUkr(o);
const host=location.hostname.replace(/^www\./,'');
function wczytaj(){
  L=null;IDX=new Map();PAM=new Map();GRY=[];KI=null;
  const dodaj=(t,p,s,al,x)=>{const g={t,p,s,sk:SKLEP[p]||p,x:x.map(q=>WT.zlep(WT.tok(WT.bezNaw(q))))};
    for(const[i,q]of[t,...al].entries())for(const[k,ed,n]of WT.klucze(q)){const h=k.slice(0,2);if(!IDX.has(h))IDX.set(h,[]);IDX.get(h).push({k,ed,n,g,al:i>0})}
    return g};
  try{const d=JSON.parse(GM_getValue('lista','')||'null');if(!d||!Array.isArray(d.gry))return;L={ts:d.ts,y:0};GRY=d.gry;
    const po=new Map();
    for(const[t,p,s,al=[],x=[]]of d.gry){if(s==='y')L.y++;po.set(p+'\n'+t,dodaj(t,p,s,al,x))}
    /* gry z karty: przy grze z listy tylko znacznik, pozostałe jako osobne wpisy „k” */
    let k=null;try{k=JSON.parse(GM_getValue('karta','')||'null')}catch(e){}
    /* biblioteka wkłada kartę także do samej listy: wystarcza, nawet gdy wtyczkę zaktualizowano już po odebraniu listy */
    if(d.karta&&Array.isArray(d.karta.g)&&(!k||!Array.isArray(k.g)||(+d.karta.ts||0)>(+k.ts||0)))k=d.karta;
    if(k&&Array.isArray(k.g)&&k.g.length){KI={n:k.g.filter(e=>!e[4]).length,ts:k.ts};
      for(const[t,p,al=[],x=[],w]of k.g){const g=po.get(p+'\n'+t);if(w){if(g)g.kw=1;continue}if(g)g.k=1;else dodaj(t,p,'k',al,x).k=1}
      if(!KI.n)KI=null}
  }catch(e){L=null}
}
/* tekst ze sklepu → pasujące gry; poziom 3 = to ta gra, 2 = ta gra w innym wydaniu, 1 = do sprawdzenia */
function dopasuj(tekst){
  let r=PAM.get(tekst);if(r)return r;r=[];if(PAM.size>9000)PAM.clear();PAM.set(tekst,r);
  const naw=[];const s0=WT.tytul(tekst).replace(/\(([^)]*)\)|\[([^\]]*)\]/g,(m,a,b)=>{naw.push(a||b||'');return' '});
  const T=WT.tok(s0);if(!T.length||T.length>40)return r;
  const poz=[0];for(const w of T)poz.push(poz[poz.length-1]+w.length);const J=T.join(''),kon=new Map(poz.map((p,i)=>[p,i]));
  const plT=oznPlat(T),wNaw=naw.flatMap(q=>{const t=WT.tok(q),m=oznPlat(t);return t.filter((w,i)=>!m[i])});
  const tr=[];
  for(let i=0;i<T.length;i++)for(const e of IDX.get(J.slice(poz[i],poz[i]+2))||[])if(J.startsWith(e.k,poz[i])&&kon.has(poz[i]+e.k.length))tr.push({e,a:i,b:kon.get(poz[i]+e.k.length)});
  tr.sort((p,q)=>q.e.k.length-p.e.k.length||p.e.ed-q.e.ed||p.e.al-q.e.al);
  const zaj=[],juz=new Set();
  for(const{e,a,b}of tr){
    if(juz.has(e.g)||zaj.some(z=>a<z.b&&b>z.a&&!(a===z.a&&b===z.b)))continue;
    const nast=T[b],nn=T[b+1];
    /* kolejna część serii: po tytule stoi liczba */
    if(nast&&!plT[b]&&/^\d{1,2}$|^\dk?\d\d$/.test(nast)&&!/^(plyt|plyty|plyta|disc|discs|cd|szt|gb|dlc)$/.test(nn||'')){zaj.push({a,b});continue}
    if(e.g.x.some(x=>x!==e.k&&J.includes(x))){zaj.push({a,b});continue}
    const resz=T.filter((w,i)=>(i<a||i>=b)&&!plT[i]).concat(wNaw);
    if(resz.some((w,i)=>WT.ZLE.has(w)||w==='dlc'&&resz[i-1]!=='bez'))continue;
    let ed=e.ed,obce=0;
    for(const w of resz){if(WT.ED.has(w)){if(!/^(edition|edycja|wersja|version|standard|launch)$/.test(w))ed=1}else if(!WT.SZ.has(w)&&!/^\d+(gb|mb|cm|zl)?$/.test(w))obce++}
    if(obce&&(e.n<2&&e.k.length<9||T.length>22))continue;
    juz.add(e.g);zaj.push({a,b});r.push({g:e.g,l:obce?1:ed?2:3});
  }
  return r;
}
function oznPlat(T){const s=T.join(' '),m=T.map(()=>false),st=[];let q=0;for(const w of T){st.push(q);q+=w.length+1}
  for(const[c,re]of WT.PL)for(const x of s.matchAll(re))st.forEach((p,i)=>{if(p>=x.index&&p<x.index+x[0].length)m[i]=true});return m}
const maKonsole=(S,g)=>S.has(g.sk)||(g.sk==='gb'||g.sk==='gbc')&&(S.has('gb')||S.has('gbc'));

/* ---------- Strona sklepu ---------- */
/* od ostatniej cyfry przed walutą, z limitem: bez kwadratowego czasu na długich ciągach liczb, a „35” i „zł” w osobnych wierszach nadal pasują */
const CENA=/\d[\s.,]{0,99}(zł|pln|€|eur|£|usd)|[$€£]\s?\d/i;
/* koszyk, zamówienie, płatność, konto: tu „Tylko z listy” niczego nie chowa, żeby nie zniknęła pozycja, za którą się płaci.
   Porównuję całe człony adresu, więc „/the-order-1886-ps4” to nadal zwykła strona gry */
const KASA=/^(?:(?:my|moj[ea]?|twoj[ea]?|your|shopping|view|client|customer|klienta?|user|historia)[-_ ]?)?(?:carts?|koszyk\w*|basket(?:edit|change)?|\w*checkout\w*|kasa|zamowien\w*|orders?\d?|podsumowanie|platnos\w*|payments?|konto|accounts?|log-?in|logowanie|zaloguj|sign-?in)(?:[-_.,;:].*)?$/;
function kasa(){
  const dek=u=>{try{return decodeURIComponent(u)}catch(e){return u}};
  const u=[(location.hostname.match(/^[^.]+(?=\.[^.]+\.)/)||[''])[0],dek(location.pathname),dek(location.hash.replace(/^#!?/,''))];
  for(const[k,v]of new URLSearchParams(location.search))if(/^(route|controller|action|view|page)$/i.test(k))u.push(v);
  return WT.prosto(u.join('/')).split(/[/?&]+/).some(c=>KASA.test(c));
}
let plS=new Set();
function platStrony(){
  let u='';try{u=decodeURIComponent(location.pathname+' '+location.search)}catch(e){u=location.href}
  const h=document.querySelector('h1');plS=WT.plat([u.replace(/[+_%\-/=]/g,' '),document.title,h?h.textContent.slice(0,160):''].join(' . '));
  if(!plS.size||plS.size>2){if(/(^|\.)nintendo\./.test(location.hostname))plS=new Set(['sw','sw2']);else if(plS.size>2)plS=new Set()}
}
/* Sklepy (np. CeX) potrafią ładować wyniki kilka sekund i w tym czasie ciągle coś zmieniać na stronie.
   Dlatego sprawdzam po zmianach na stronie, najwyżej co 0,7 s i do 45 razy na adres, a gdy zmiana przyjdzie
   za wcześnie, sprawdzenie i tak odbywa się chwilę później. Woła to tylko skanuj(), raz na skan; wynik zostaje w jest. */
let jest=false,sklep=null,prob=0,probT=0,probU='',probZ=0;
function czySklep(){
  /* nowy adres, także bez przeładowania strony: rozpoznanie od nowa */
  if(probU!==location.href){probU=location.href;prob=0;probT=0;sklep=null}
  if(sklep||str[host]==='t')return true;
  const teraz=Date.now();if(prob>=45)return false;
  if(teraz-probT<700){if(!probZ)probZ=setTimeout(()=>{probZ=0;skanuj()},710-(teraz-probT));return false}
  prob++;probT=teraz;
  const t=(document.title+' '+location.href+' '+(document.body?document.body.textContent:'').slice(0,400000));
  return sklep=CENA.test(t)&&/play\s?station|\bps\s?[2345]\b|nintendo|xbox|\b3ds\b|\bgry na\b/i.test(t);
}
/* tekst kafelka ze spacjami między elementami, żeby „PS4” i „35 zł” się nie skleiły */
const tekst=e=>{const w=e.ownerDocument.createTreeWalker(e,4);let t='',n;while((n=w.nextNode())&&t.length<1200)t+=n.data+' ';return t};
const widac=e=>{const r=e.getBoundingClientRect();return r.width>1&&r.height>1};
const maObraz=e=>!!e.querySelector('img,picture,[style*="background-image"]');
/* od tytułu w górę do kafelka: pierwszy przodek, który ma obok siebie podobnych sąsiadów */
function kafelek(el){
  let n=el,zap=null;const vw=innerWidth,vh=innerHeight,bd=el.ownerDocument.body;
  for(let i=0;i<14&&n&&n!==bd&&n.parentElement;i++,n=n.parentElement){
    const r=n.getBoundingClientRect();if(r.height>Math.max(1100,vh*1.4))break;
    const ob=maObraz(n);
    if(ob&&r.height>=40&&r.width>=90&&(CENA.test(n.textContent)||/^(LI|ARTICLE|TR)$/.test(n.tagName))&&!zap&&r.width*r.height<vw*vh*.6)zap=n;
    if(!ob||r.height<40||r.width<90)continue;
    const kl=n.classList,op=/^(LI|ARTICLE|TR)$/.test(n.tagName);
    for(const s of n.parentElement.children){
      if(s===n||s.tagName!==n.tagName||!op&&kl.length&&![...kl].some(c=>s.classList.contains(c)))continue;
      const q=s.getBoundingClientRect();if(q.width<2||Math.abs(q.width-r.width)>r.width*.12||q.height>r.height*2.6||r.height>q.height*2.6)continue;
      if(maObraz(s)&&s.textContent.trim().length>2&&s.querySelector('a,h2,h3,h4,button,[role=link]'))return zewn(n);
    }
  }
  return zap;
}
/* jeśli rodzic to tylko opakowanie o tym samym rozmiarze, zostań przy środku */
const gcs=e=>(e.ownerDocument.defaultView||window).getComputedStyle(e);
function zewn(n){while(n.children.length===1){const c=n.firstElementChild,a=n.getBoundingClientRect(),b=c.getBoundingClientRect();if(gcs(n).display!=='contents'&&(Math.abs(a.width-b.width)<4&&Math.abs(a.height-b.height)<4&&!/^(IMG|PICTURE|A)$/.test(c.tagName)))n=c;else if(gcs(n).display==='contents')n=c;else break}return n}
/* komórka siatki: kafelek razem z opakowaniami, w których siedzi sam; to ją się chowa, żeby w siatce nie zostały dziury */
function komorka(e){const b=e.ownerDocument.body;while(e.parentElement&&e.parentElement!==b&&e.parentElement.children.length===1)e=e.parentElement;return e}

let ozn=new Map(),lista=[],idz=-1,ukr=new Set(),siatka=null,nastJest=false,adr=location.href;
function czysc(e){for(const a of['gzl','gzlT','gzlK'])delete e.dataset[a]}
function skanuj(){
  dodajStyl();
  /* „Ukryj pasek na tej stronie” wyłącza tu też oznaczanie i filtr */
  jest=str[host]!=='u'&&czySklep();
  if(!on||!L||!jest){for(const e of ozn.keys())czysc(e);ozn=new Map();lista=[];odkryj();usunDociag();cexStop();rysuj(jest);return}
  /* sklep przeszedł na inne wyniki bez przeładowania: doczytane gry były z poprzednich */
  if(adr!==location.href){adr=location.href;usunDociag()}
  platStrony();
  const filtr=tryb!=='w'&&!kasa(),tymcz=ukr.size>0||ukr2.size>0,sx=scrollX,sy=scrollY;
  /* ukryte kafelki na chwilę wracają, żeby dało się je zmierzyć i sprawdzić od nowa (bez mrugania, przeglądarka nie zdąży tego narysować) */
  if(tymcz)stylU.media='not all';
  const{kart,h1}=zbierz(document);
  const nowe=new Map([...kart,...h1]);
  for(const e of ozn.keys())if(!nowe.has(e))czysc(e);
  for(const[e,o]of nowe){
    const k=h1.has(e)?'h':ksztalt(e);
    if(e.dataset.gzl!==o.s)e.dataset.gzl=o.s;if(e.dataset.gzlT!==o.t)e.dataset.gzlT=o.t;if(e.dataset.gzlK!==k)e.dataset.gzlK=k;
  }
  ozn=nowe;lista=[...nowe].filter(([e,o])=>zostaw(o)).map(([e])=>e).sort((a,b)=>{const p=a.getBoundingClientRect(),q=b.getBoundingClientRect();return Math.abs(p.top-q.top)>20?p.top-q.top:p.left-q.left});
  if(filtr)ukryj(nowe,h1);else if(opt.h&&KI&&!kasa())ukryjKarte(nowe,h1);else odkryj();
  /* CeX: wszystkie wyniki naraz z wyszukiwarki sklepu; strony doczytuję w ramce tylko, gdy to nie działa */
  const cexTak=cexKrok(filtr);
  nastJest=filtr&&!cexTak&&!!(wiecej(document)||nastepna(document));
  stylU.media='';
  if(tymcz&&(scrollX!==sx||scrollY!==sy))scrollTo({left:sx,top:sy,behavior:'instant'});
  rysuj(jest);
  if(filtr&&opt.a&&nastJest&&!dz)dociagnij();
}
/* wszystkie pasujące kafelki w dokumencie (stronie albo ramce z kolejną stroną wyników) */
function zbierz(doc){
  const kart=new Map(),h1=new Map();
  const wez=(el,t,tyt)=>{
    t=t.replace(/\s+/g,' ').trim();if(t.length<2||t.length>170)return;
    const r=dopasuj(t);if(!r.length||!widac(el))return;
    const naglowek=el.closest('h1');let k=naglowek?null:kafelek(el);
    if(!k){if(!naglowek)return;const S=WT.plat(t),o=ocen(r,S.size?S:plS,true);if(o)h1.set(naglowek,o);return}
    let S=k.__gzlS;if(!S||S.t!==k.textContent){S={t:k.textContent,s:WT.plat(tekst(k)+' '+[...k.querySelectorAll('a[href]')].slice(0,4).map(a=>{try{return decodeURIComponent(a.getAttribute('href'))}catch(e){return''}}).join(' ').replace(/[+_%\-/=&?]/g,' '))};k.__gzlS=S}
    if(!S.s.size&&/\b(dvd|blu-?ray|4k uhd|filmy?|seriale?|movie|ksi[aą][zż]k[ai]|cd audio)\b/i.test(S.t))return;
    const wT=WT.plat(t),o=ocen(r,wT.size?wT:S.s.size?S.s:plS,tyt);if(!o)return;
    const b=kart.get(k);if(!b||o.w>b.w)kart.set(k,o);
  };
  for(const el of doc.body.querySelectorAll('a,h1,h2,h3,h4,h5,h6,[class*="title" i],[class*="name" i],[data-testid*="title" i],[itemprop=name],span,div,p,strong,b,td,li,figcaption')){
    if(el===host_||el.isContentEditable)continue;
    const tn=el.tagName,moc=/^(A|H\d)$/.test(tn)||/title|name/i.test(el.className&&el.className.baseVal===undefined?el.className:'')||el.hasAttribute('itemprop')||el.hasAttribute('data-testid');
    if(!moc){let ma=false;for(const c of el.childNodes)if(c.nodeType===3&&c.data.trim().length>1){ma=true;break}if(!ma)continue}
    else if(el.childElementCount>12)continue;
    const t=el.textContent;if(t.length<240)wez(el,t,moc);
  }
  for(const el of doc.body.querySelectorAll('img[alt],a[title],a[aria-label],[role=img][aria-label]')){const t=el.getAttribute('alt')||el.getAttribute('title')||el.getAttribute('aria-label')||'';if(t)wez(el,t.split(/, (?:marka|stan|rozmiar|brand|condition|size):/i)[0],true)}
  /* kafelek w kafelku: zostaje mniejszy */
  const klucze=[...kart.keys()];for(const a of klucze)if(klucze.some(b=>b!==a&&a.contains(b)))kart.delete(a);
  for(const a of kart.keys())for(const h of h1.keys())if(a.contains(h))kart.delete(a);
  return{kart,h1};
}

/* ---------- Tryb „Tylko z listy”: reszta gier znika ze strony ---------- */
/* elementy z ceną; od nich w górę do kafelka, tak samo jak od tytułu */
function zCena(doc){
  const o=new Set(),w=doc.createTreeWalker(doc.body,4);let n;
  while((n=w.nextNode())){
    const t=n.data;if(t.length>60||!/\d|zł|pln|€|£|\$/i.test(t))continue;
    for(let p=n.parentElement,i=0;p&&i<3;i++,p=p.parentElement){const x=p.textContent;if(x.length>80)break;if(CENA.test(x)){if(!p.closest('script,style,noscript,textarea'))o.add(p);break}}
  }
  return o;
}
/* inny kafelek z tej samej siatki: ten sam znacznik, wspólna klasa, podobny rozmiar, ma obrazek */
function podobny(s,k){
  if(s.tagName!==k.tagName||s===host_)return false;
  const kl=k.classList;if(!/^(LI|ARTICLE|TR)$/.test(k.tagName)&&kl.length&&![...kl].some(c=>s.classList.contains(c)))return false;
  const r=k.getBoundingClientRect(),q=s.getBoundingClientRect();
  return q.width>=2&&Math.abs(q.width-r.width)<=r.width*.12&&q.height<=r.height*2.6&&r.height<=q.height*2.6&&maObraz(s)&&s.textContent.trim().length>2;
}
function ukryj(nowe,h1){
  const zost=new Set(),kom=new Set();
  for(const[e,o]of nowe){if(h1.has(e)){if(zostaw(o))zost.add(e);continue}const k=komorka(e);if(zostaw(o))zost.add(k);else kom.add(k)}
  for(const el of zCena(document)){const k=kafelek(el);if(k)kom.add(komorka(k))}
  /* kafelki bez ceny (np. wyprzedane): reszta komórek tej samej siatki */
  const rodz=new Map();for(const k of[...kom,...zost])if(!h1.has(k)&&k.parentElement&&!rodz.has(k.parentElement))rodz.set(k.parentElement,k);
  for(const[p,k]of rodz)for(const s of p.children)if(s!==k&&!kom.has(s)&&!zost.has(s)&&podobny(s,k))kom.add(s);
  /* nie chowaj gier z listy ani niczego, co je zawiera */
  const nad=new Set();for(const z of zost)for(let p=z;p;p=p.parentElement)nad.add(p);
  const pod=k=>{for(let p=k.parentElement;p;p=p.parentElement)if(zost.has(p))return true;return false};
  const nu=new Set(),licz=new Map(),pole=innerWidth*innerHeight*.6;
  for(const k of kom){
    if(!k.isConnected||nad.has(k)||pod(k)||k.closest('[data-gzl-dociag]')||k.querySelector('h1'))continue;
    const r=k.getBoundingClientRect();if(r.width*r.height>pole)continue;
    nu.add(k);
  }
  /* siatka z wynikami: rodzic z największą liczbą komórek; tu trafią gry z kolejnych stron */
  for(const k of[...nu,...zost])if(!h1.has(k)&&k.parentElement)licz.set(k.parentElement,(licz.get(k.parentElement)||0)+1);
  siatka=null;let m=0;for(const[p,n]of licz)if(n>m&&p!==document.body&&!p.closest('[data-gzl-dociag]')){m=n;siatka=p}
  for(const k of ukr)if(!nu.has(k))delete k.dataset.gzlUkr;
  for(const k of nu)if(k.dataset.gzlUkr===undefined)k.dataset.gzlUkr='';
  ukr=nu;
}
function odkryj(){for(const k of ukr)delete k.dataset.gzlUkr;ukr=new Set();siatka=null;nastJest=false}
/* tryb „Wszystkie” z ukrywaniem gier z karty: znikają tylko one, reszta sklepu zostaje */
function ukryjKarte(nowe,h1){
  const nu=new Set(),zost=new Set(),pole=innerWidth*innerHeight*.6;
  for(const[e,o]of nowe)if(!h1.has(e)&&!kartaUkr(o))zost.add(komorka(e));
  for(const[e,o]of nowe){
    if(h1.has(e)||!kartaUkr(o))continue;const k=komorka(e);
    if(!k.isConnected||zost.has(k)||k.querySelector('h1')||[...zost].some(z=>k.contains(z)||z.contains(k)))continue;
    const r=k.getBoundingClientRect();if(r.width*r.height>pole)continue;nu.add(k);
  }
  for(const k of ukr)if(!nu.has(k))delete k.dataset.gzlUkr;
  for(const k of nu)if(k.dataset.gzlUkr===undefined)k.dataset.gzlUkr='';
  ukr=nu;siatka=null;nastJest=false;
}

/* ---------- Kolejne strony wyników: gry z listy doczytane w tle ---------- */
let dz=null;
const pauza=ms=>new Promise(r=>setTimeout(r,ms));
const klasa=e=>e&&typeof e.className==='string'?e.className:'';
const NAST=/^(?:nast[eę]pn\w*(?: stron\w*)?|next(?: page)?|dalej)?\s*[›»>→]*$/i;
const PAGIN='[class*="pagin" i],[class*="pager" i],[aria-label*="pagin" i],[aria-label*="stron" i],[data-testid*="pagin" i]',NAV='nav,[role=navigation]';
/* przycisk albo link do następnej strony wyników (nie strzałka karuzeli) */
function nastepna(doc){
  const ok=e=>{if(!e||e.closest('[data-gzl-dociag],[class*="swiper" i],[class*="carousel" i],[class*="slider" i],[class*="slick" i]')||e.disabled||e.getAttribute('aria-disabled')==='true')return false;for(let p=e,i=0;p&&i<3;i++,p=p.parentElement)if(/(^|[\s_-])(disabled|inactive)([\s_-]|$)/i.test(klasa(p)))return false;return widac(e)};
  const a=doc.querySelector('a[rel~="next"][href]');if(a&&ok(a))return a;
  const kand=[...doc.querySelectorAll('a[href],button,[role=button],[role=link]')];
  for(const gdzie of[PAGIN,NAV])for(const x of kand){
    if(!x.closest(gdzie))continue;
    const t=(x.getAttribute('aria-label')||x.getAttribute('title')||x.textContent||'').replace(/\s+/g,' ').trim(),c=klasa(x)+' '+klasa(x.parentElement)+' '+(x.getAttribute('data-testid')||'');
    if((t&&t.length<30&&NAST.test(t)||/(^|[\s_-])(next|forward)([\s_-]|$)/i.test(c))&&ok(x))return x;
  }
  return doc.querySelector('link[rel~="next"][href]');
}
/* przycisk „Pokaż więcej” pod wynikami: wtedy sklep sam dokleja kolejne gry na tej stronie */
const WIECEJ=/^((pokaż|pokaz|załaduj|zaladuj|wczytaj|zobacz) (więcej|wiecej)( (wyników|wynikow|produktów|produktow|ofert|gier))?|(load|show|see|view) more( results| products)?)$/i;
function wiecej(doc){
  if(!siatka||doc!==document)return null;
  /* zwykły link (także wokół przycisku) wyprowadziłby z wyników na inną stronę */
  const link=x=>{const a=x.closest('a[href]');return!!a&&!/^\s*(#|javascript:)/i.test(a.getAttribute('href'))};
  for(const x of doc.querySelectorAll('button,a,[role=button]')){
    const t=(x.textContent||'').replace(/\s+/g,' ').trim();
    if(t.length<40&&WIECEJ.test(t)&&!x.disabled&&!link(x)&&!x.closest('aside,[data-gzl-dociag]')&&(siatka.compareDocumentPosition(x)&(Node.DOCUMENT_POSITION_FOLLOWING|Node.DOCUMENT_POSITION_CONTAINED_BY))&&widac(x))return x;
  }
  return null;
}
/* odcisk wyników: adresy linków z obrazkami albo ceny; zmienia się, gdy przyjdzie nowa strona */
function podpis(doc){
  if(!doc||!doc.body)return'';
  const l=[...doc.querySelectorAll('a[href]')].filter(a=>a.querySelector('img,picture')).map(a=>a.href).join('|');
  return l||[...zCena(doc)].map(e=>e.textContent.trim()).join('|');
}
const klucz=k=>{const a=k.querySelector('a[href]:not([href^="#"]):not([href^="javascript" i])');return a?a.href:k.textContent.replace(/\s+/g,' ').trim().slice(0,160)};
const dok=s=>{try{return s.ifr.contentDocument}catch(e){return null}};
/* czeka, aż wyniki się zmienią i przestaną zmieniać; null = nie doczekała się albo przerwano */
async function czekaj(s,c,stary,doc){
  let p='',ile=0,pusto=0;
  for(let t=0;t<80;t++){
    await pauza(250);if(c.stop||s!==dz)return null;
    const d=doc||dok(s),q=d&&d.readyState!=='loading'?podpis(d):'';
    if(q&&q!==stary&&q===p){if(++ile>=2)return q}else ile=0;
    /* strona wczytana do końca, a po 6 s nadal bez żadnych produktów: to strona błędu, nie ma na co czekać */
    if(!q&&d&&d.readyState==='complete'){if(++pusto>24)return null}else pusto=0;
    p=q;
  }
  return null;
}
/* przycisk w pasku: start, a w trakcie stop; każde uruchomienie ma własny znacznik c, więc stare pętle same się kończą */
async function dociagnij(){
  if(dz&&dz.trwa){dz.c.stop=true;dz.trwa=false;poz='';rysuj();return}
  const s=dz||(dz={strony:0,dodane:0,klucze:new Set(),koniec:false,blad:'',ifr:null,box:null,sig:'',c:{}});
  const c=s.c={stop:false};s.trwa=true;s.blad='';
  for(const k of[...ukr,...lista.map(komorka)])s.klucze.add(klucz(k));
  rysuj();
  try{if(!s.ifr&&wiecej(document))await wiecejTu(s,c);else await stronyWRamce(s,c)}
  catch(e){s.blad='Błąd: '+(e&&e.message||e)}
  if(s===dz&&s.c===c){s.trwa=false;if(s.koniec&&s.ifr){s.ifr.remove();s.ifr=null}poz='';skanuj()}
}
/* „Pokaż więcej”: klika sama, sklep dokleja wyniki, a filtr chowa to, czego nie ma na liście */
async function wiecejTu(s,c){
  for(let i=0;i<300;i++){
    const x=wiecej(document);if(!x){s.koniec=true;return}
    const p0=podpis(document),n0=lista.length;x.click();
    const q=await czekaj(s,c,p0,document);if(c.stop||s!==dz)return;
    if(q===null){s.blad='Sklep nie doczytał kolejnych wyników';return}
    skanuj();s.strony++;s.dodane+=Math.max(0,lista.length-n0);rysuj();await pauza(150);
  }
}
/* kolejne strony: ładują się w niewidocznej ramce, a gry z listy trafiają pod wyniki na tej stronie */
async function stronyWRamce(s,c){
  const start=s.strony;
  if(!s.ifr){
    const x=nastepna(document);if(!x){s.koniec=true;return}
    const h=x.tagName==='A'||x.tagName==='LINK'?x.getAttribute('href'):'',u=h&&!/^(#|javascript:)/i.test(h)?x.href:'';
    s.ifr=$c('iframe',{tabIndex:-1,title:'Moja lista: kolejna strona'});s.ifr.setAttribute('aria-hidden','true');
    /* bez prawa do przełączania głównej karty i otwierania okienek */
    s.ifr.setAttribute('sandbox','allow-scripts allow-same-origin allow-forms');
    s.ifr.style.cssText=`all:initial;position:fixed;left:0;top:0;width:${document.documentElement.clientWidth}px;height:${innerHeight}px;opacity:0;pointer-events:none;border:0;z-index:-2147483647`;
    s.ifr.src=u||location.href;document.documentElement.append(s.ifr);
    const q=await czekaj(s,c,s.sig);if(c.stop||s!==dz)return;
    if(q===null){
      /* strona sklepu w ramce, ale bez wyników (np. limit zapytań): ponów jak dalej; ramka pusta albo zablokowana przez sklep: zacznij od nowa przy następnej próbie */
      let d=null;try{d=s.ifr.contentDocument}catch(e){}
      const ok=d&&d.body&&d.location.href!=='about:blank'&&d.location.origin===location.origin;
      if(!ok||!await ponow(s,c)){if(!ok){s.blad='Kolejna strona się nie wczytała';if(s.ifr){s.ifr.remove();s.ifr=null}}return}
    }else{s.sig=q;if(u){zRamki(s);rysuj()}}
  }
  /* ponowienie po błędzie (przycisk „Spróbuj jeszcze raz”): ta sama strona jeszcze raz, od razu */
  else if(s.niezebr){if(!await ponow(s,c,[0]))return}
  /* do końca wyników (z bezpiecznikiem), zatrzymać można przyciskiem ■ */
  while(s.strony-start<300){
    if(c.stop||s!==dz)return;
    const d=dok(s),x=d&&nastepna(d);
    if(!x){
      /* brak „dalej” na stronie bez wyników to nie koniec, tylko strona błędu albo blokady sklepu */
      if(!podpis(d)){if(await ponow(s,c))continue;return}
      s.koniec=true;return;
    }
    await pauza(s.tempo||150);if(c.stop||s!==dz)return;
    if(x.tagName==='LINK'||x.tagName==='A'&&x.target&&x.target!=='_self')s.ifr.contentWindow.location.href=x.href;else x.click();
    const q=await czekaj(s,c,s.sig);if(c.stop||s!==dz)return;
    if(q===null){if(await ponow(s,c))continue;return}
    s.sig=q;zRamki(s);rysuj();
  }
}
/* strona w ramce się nie wczytała (np. sklep ogranicza zbyt szybkie wczytywanie): przerwa, wczytanie jeszcze raz
   i dalej wolniej; dopiero po kilku nieudanych próbach błąd w pasku */
async function ponow(s,c,przerwy=[3000,15000,45000]){
  for(const t of przerwy){
    /* odliczanie w pasku co sekundę */
    if(t){for(let r=Math.round(t/1000);r>0;r--){s.czeka=r;rysuj();await pauza(1000);if(c.stop||s!==dz)return false}s.czeka=0;rysuj()}
    if(c.stop||s!==dz)return false;
    const zal=new Promise(r=>{s.ifr.addEventListener('load',r,{once:true});setTimeout(r,25000)});
    try{s.ifr.contentWindow.location.reload()}catch(e){break}
    await zal;if(c.stop||s!==dz)return false;
    const q=await czekaj(s,c,'');if(c.stop||s!==dz)return false;
    if(q){s.tempo=Math.min(4000,Math.max(1000,(s.tempo||150)*2));s.sig=q;s.niezebr=false;s.blad='';zRamki(s);rysuj();return true}
  }
  s.niezebr=true;if(!c.stop&&s===dz)s.blad='Kolejna strona się nie wczytała';return false;
}
function zRamki(s){
  const d=dok(s);if(!d||!d.body)return;s.strony++;
  const{kart}=zbierz(d),nowe=[];
  for(const[e,o]of kart){if(!zostaw(o))continue;const k=komorka(e),q=klucz(k);if(s.klucze.has(q))continue;s.klucze.add(q);nowe.push(k)}
  if(!nowe.length)return;
  const box=pudlo(s,nowe[0]),base=d.baseURI;
  for(const k of nowe){const c=document.importNode(k,true);popraw(c,base);box.append(c);s.dodane++}
}
/* pojemnik na doczytane gry: kopia siatki wyników (te same klasy, więc ten sam wygląd) tuż pod nią */
function pudlo(s,wzor){
  if(s.box&&s.box.isConnected)return s.box;
  let b;
  if(siatka&&siatka.isConnected){b=siatka.cloneNode(false);siatka.after(b)}
  else{b=document.importNode(wzor.parentElement,false);const x=nastepna(document),p=x&&x.tagName!=='LINK'?x.closest(PAGIN)||x.closest(NAV)||x:null;if(p)p.before(b);else(document.querySelector('main')||document.body).append(b)}
  b.removeAttribute('id');b.dataset.gzlDociag='';s.box=b;return b;
}
/* kopia kafelka: pełne adresy, obrazki bez leniwego ładowania, linki w nowej karcie (żeby nie zgubić doczytanych gier) */
function popraw(c,base){
  const abs=v=>{try{return new URL(v,base).href}catch(e){return v}};
  for(const e of[c,...c.querySelectorAll('*')]){
    e.removeAttribute('id');if(e.dataset)for(const a of['gzl','gzlT','gzlK','gzlUkr'])delete e.dataset[a];
    if(e.tagName==='A'&&e.hasAttribute('href')){const h=e.getAttribute('href');if(!/^(#|javascript:)/i.test(h)){e.setAttribute('href',abs(h));e.target='_blank';e.rel='noopener'}}
    if(e.tagName==='IMG'||e.tagName==='SOURCE'){
      const src=e.getAttribute('src')||'';
      for(const a of['data-src','data-lazy-src','data-original','data-lazy','lazy-src'])if(e.getAttribute(a)&&(!src||/^data:|placeholder|blank|spacer|lazy/i.test(src))){e.setAttribute('src',e.getAttribute(a));break}
      const ss=e.getAttribute('data-srcset');if(ss&&!e.getAttribute('srcset'))e.setAttribute('srcset',ss);
      if(e.getAttribute('src'))e.setAttribute('src',abs(e.getAttribute('src')));
      e.removeAttribute('loading');
    }
  }
}
function usunDociag(){const s=dz;if(!s)return;dz=null;s.c.stop=true;if(s.ifr)s.ifr.remove();if(s.box)s.box.remove();poz=''}

/* ---------- CeX (pl.webuy.com i inne kraje): cały wynik naraz ----------
   Strona CeX pobiera wyniki z publicznej wyszukiwarki (Algolia) po 17 sztuk. Pytam ją o to samo co strona,
   z tymi samymi filtrami z adresu, ale o 1000 wyników naraz. Gdy wyników jest więcej, pytam osobno o każdą grę z listy.
   Gry z listy pokazuję w jednym miejscu nad wynikami, a zwykłe wyniki i numery stron chowam. */
const CEXKRAJ=(location.hostname.match(/^([a-z]{2})\.webuy\.com$/)||[])[1]||'';
const czyCex=()=>!!CEXKRAJ&&/^\/search\/?$/.test(location.pathname);
const CEXPOLA=['boxId','boxName','categoryFriendlyName','categoryName','sellPrice','imageUrls','ecomQuantity','stores'];
const CEXZNANE=new Set('stext page superCatId superCatName productLineId productLineName categoryIds categoryName sortBy availability sellPrice cashPriceCalculated'.split(' '));
/* kategorie CeX, z których nazwy nie da się odczytać konsoli */
const CEXKAT={'Xbox Gry':['xbox'],'Xbox Smart Delivery Gry':['xone','xs']};
let cx=null,ukr2=new Set();
const cxHost=$c('div');cxHost.dataset.gzlCex='';
const cxCien=cxHost.attachShadow({mode:'open'});tylkoLudzie(cxCien);
/* panel CeX w stylu biblioteki: czerwony nagłówek w kratkę, karty jak kafelki konsol (kolorowe tło w kratkę pod okładką) */
cxCien.append($c('style',{textContent:`
:host{display:block;margin:0 0 32px;--r:#d8152d;--r2:#a80f22;--ink:#141a26;--soft:#4c586e;--pan2:#e3e8f0;--line:#d5dce7;--y:#12873f;--m:#ffc21a;--p:#2667d6;--k:#7b3fd4;--f:GzlRubik,Rubik,system-ui,sans-serif;
  --krata:radial-gradient(80% 110% at 22% 12%,rgba(255,255,255,.28),rgba(255,255,255,0) 62%),conic-gradient(rgba(255,255,255,.06) 25%,transparent 0 50%,rgba(255,255,255,.06) 0 75%,transparent 0) 0 0/24px 24px;
  --cien:0 3px 0 rgba(20,40,80,.12),0 12px 20px -10px rgba(20,40,80,.4)}
*{box-sizing:border-box;margin:0}
.g{font:500 14px/1.35 var(--f);color:var(--ink);-webkit-font-smoothing:antialiased}
button{font:inherit;cursor:pointer;border:0}
:focus-visible{outline:3px solid var(--m);outline-offset:3px}
svg{width:18px;height:18px;flex:none;fill:none;stroke:currentColor;stroke-width:2.3;stroke-linecap:round;stroke-linejoin:round}
.hero{display:flex;flex-wrap:wrap;align-items:center;gap:14px 26px;padding:22px 26px;border-radius:24px;color:#fff;background:var(--krata),var(--r);box-shadow:var(--cien);margin-bottom:26px}
.hero h2{font:900 30px/1.05 var(--f);letter-spacing:-.01em}.hero p{font:500 14.5px/1.35 var(--f);opacity:.92;margin-top:6px}
.cn{display:flex;gap:8px;flex-wrap:wrap}.ch{display:flex;flex-direction:column;min-width:74px;padding:9px 14px;border-radius:16px;background:#fff;color:var(--ink);box-shadow:0 3px 0 rgba(0,0,0,.18)}
.ch b{font:800 24px/1 var(--f);font-variant-numeric:tabular-nums}.ch span{font:600 12px/1.2 var(--f);color:var(--soft);margin-top:4px;white-space:nowrap}
.ch.y b{color:var(--y)}.ch.m b{color:#9a6b00}.ch.p b{color:var(--p)}.ch.k b{color:var(--k)}
.ods{display:inline-flex;align-items:center;gap:8px;margin-left:auto;min-height:46px;padding:0 18px;border-radius:15px;background:rgba(255,255,255,.18);color:#fff;font:700 14px/1 var(--f);box-shadow:inset 0 0 0 2px rgba(255,255,255,.5);transition:background .15s}
.ods:hover{background:rgba(255,255,255,.3)}
.ld{display:flex;align-items:center;gap:14px}.kr{width:30px;height:30px;border-radius:50%;border:4px solid rgba(255,255,255,.35);border-top-color:#fff;animation:kr .8s linear infinite}@keyframes kr{to{transform:rotate(1turn)}}
.gh{grid-column:1/-1;display:flex;align-items:center;gap:12px;margin:12px 0 0}
.gh b{font:800 16px/1 var(--f);padding:9px 15px;border-radius:13px;color:var(--pt,#fff);background:var(--krata),var(--pc);box-shadow:0 3px 0 rgba(20,40,80,.18)}
.gh span{font:600 13.5px/1 var(--f);color:var(--soft)}
.s{display:grid;grid-template-columns:repeat(auto-fill,minmax(196px,1fr));gap:22px 18px}
a.c{position:relative;display:flex;flex-direction:column;background:#fff;border:3px solid #fff;border-radius:20px;color:inherit;text-decoration:none;box-shadow:var(--cien);transition:transform .15s,box-shadow .15s}
a.c:hover{transform:translateY(-4px);box-shadow:0 3px 0 rgba(20,40,80,.12),0 22px 28px -14px rgba(20,40,80,.55)}
a.c.y{border-color:var(--y)}a.c.m{border-color:var(--m)}a.c.k{border-color:var(--k)}a.c.p{border:3px dashed var(--p)}
.im{position:relative;aspect-ratio:1/1;display:grid;place-items:center;padding:16px 16px 12px;border-radius:16px 16px 0 0;background:var(--krata),var(--pc)}
.im .zp{position:absolute;inset:0;margin:auto;width:38%;height:38%;color:#fff;opacity:.45;stroke-width:1.6}.im img{position:absolute;z-index:1;left:16px;top:16px;width:calc(100% - 32px);height:calc(100% - 28px);object-fit:contain;border-radius:6px;filter:drop-shadow(0 10px 12px rgba(0,0,0,.38));transition:transform .2s}
a.c:hover .im img{transform:scale(1.04) rotate(-1deg)}
.tg{position:absolute;left:50%;top:-3px;transform:translateX(-50%);display:flex;align-items:center;gap:5px;max-width:calc(100% - 20px);padding:6px 12px 7px;border-radius:0 0 13px 13px;font:700 13px/1.15 var(--f);color:#fff;background:var(--y);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;z-index:1}
.tg svg{width:15px;height:15px;stroke-width:3}a.c.m .tg{background:var(--m);color:var(--ink)}a.c.p .tg{background:var(--p);font-size:12px}a.c.k .tg{background:var(--k)}
.bd{display:flex;flex-direction:column;gap:5px;flex:1;padding:12px 14px 14px}
.bd small{font:600 12px/1.2 var(--f);color:var(--soft)}.t{font:700 15.5px/1.25 var(--f)}
.ce{display:flex;align-items:flex-end;justify-content:space-between;gap:8px;margin-top:auto;padding-top:8px}
.ce b{font:900 22px/1 var(--f);font-variant-numeric:tabular-nums}
.dt{display:flex;align-items:center;gap:6px;font:600 12px/1.25 var(--f);color:var(--soft);text-align:right}
.dt i{width:9px;height:9px;border-radius:50%;flex:none;background:#9aa5b8}.dt i.on{background:var(--y);box-shadow:0 0 0 3px color-mix(in srgb,var(--y) 22%,transparent)}
.sk{font:500 12px/1.3 var(--f);color:var(--soft)}
.pusto{padding:26px;border-radius:20px;background:#fff;box-shadow:var(--cien);font:500 15px/1.45 var(--f);color:var(--soft)}
.dsp{margin-top:30px}.dsp summary{display:inline-flex;align-items:center;gap:10px;min-height:46px;padding:0 18px;border-radius:15px;cursor:pointer;list-style:none;font:700 15px/1 var(--f);color:var(--p);background:color-mix(in srgb,var(--p) 10%,#fff);box-shadow:inset 0 0 0 2px color-mix(in srgb,var(--p) 35%,transparent)}
.dsp summary::-webkit-details-marker{display:none}.dsp summary svg{transition:transform .2s}.dsp[open] summary svg{transform:rotate(90deg)}
.dsp summary:hover{background:color-mix(in srgb,var(--p) 16%,#fff)}.dsp .s{margin-top:18px}
@media(prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important}}`}));
const cxPud=$c('div',{className:'g'});cxCien.append(cxPud);let cxPoz='',cxOtw=false;
/* adres wyników bez numeru strony i sortowania: zmiana tylko tych dwóch nie wymaga nowego szukania */
function cexKlucz(){const q=new URLSearchParams(location.search);q.delete('page');q.delete('sortBy');q.sort();return location.pathname+'?'+q}
async function cexUst(){
  const k='cexUst_'+CEXKRAJ,c=GM_getValue(k,null);
  if(c&&c.app&&Date.now()-c.ts<864e5)return c;
  let s;
  try{
    const r=await fetch(`https://wss2.cex.${CEXKRAJ}.webuy.io/v3/appsettings/prelogin?platformId=18`,{credentials:'omit'});
    if(!r.ok)throw Error('ustawienia sklepu: HTTP '+r.status);
    s=(await r.json()).response.data.preLoginSettings;
  }catch(e){
    /* zapas dla polskiego CeX (stan z grudnia 2026), gdyby ustawienia sklepu chwilowo nie odpowiadały */
    if(c&&c.app)return c;if(CEXKRAJ!=='pl')throw e;
    s={algoliaAppId:'LNNFEEWZVA',algoliaSearchAppKey:'bf79f2b6699e60a18ae330a1248b452c',algoliaIndexName:'prod_cex_pl',isAlgoliaProxyEnabled:1,isBoxesFlagsEnabled:1,showOutOfStockToggleBtn:1,isEcomEnabled:1,currencyCode:'PLN',zapas:1};
  }
  const j=v=>+v===1;
  const n={ts:Date.now(),app:s.algoliaAppId,key:s.algoliaSearchAppKey,idx:s.algoliaIndexName,proxy:j(s.isAlgoliaProxyEnabled),E:j(s.isBoxesFlagsEnabled),O:j(s.showOutOfStockToggleBtn),C:j(s.isEcomEnabled),wal:s.currencyCode||'PLN'};
  if(!n.app||!n.key||!n.idx)throw Error('sklep nie podał danych wyszukiwarki');
  if(!s.zapas)GM_setValue(k,n);return n;
}
async function cexSzukaj(c,zap){
  const host=c.proxy?'https://search.webuy.io':`https://${c.app}-dsn.algolia.net`;
  const par=p=>Object.entries(p).map(([k,v])=>k+'='+encodeURIComponent(typeof v==='string'?v:JSON.stringify(v))).join('&');
  const r=await fetch(`${host}/1/indexes/*/queries?x-algolia-application-id=${encodeURIComponent(c.app)}&x-algolia-api-key=${encodeURIComponent(c.key)}`,{method:'POST',credentials:'omit',headers:{'Content-Type':'text/plain'},body:JSON.stringify({requests:zap.map(p=>({indexName:c.idx,params:par(p)}))})});
  if(!r.ok)throw Error('wyszukiwarka sklepu: HTTP '+r.status);
  return(await r.json()).results||[];
}
/* filtry jak na stronie CeX: kategoria, linia produktów, tylko dostępne (chyba że włączone „Pokaż niedostępne”), zaznaczone filtry z boku */
function cexBaza(c){
  const q=new URLSearchParams(location.search),lub=(a,v)=>{const x=(v||'').split(',').filter(n=>/^\d+$/.test(n));return x.length?' AND '+(x.length>1?'(':'')+x.map(n=>a+n).join(' OR ')+(x.length>1?')':''):''};
  let f='boxVisibilityOnWeb=1'+(c.E?' AND boxSaleAllowed=1':'');
  f+=lub('scId:',q.get('superCatId'))+lub('productLineId=',q.get('productLineId'))+lub('categoryId:',q.get('categoryIds'))+' AND sellPrice > 0';
  if(c.O&&q.get('availability')!=='allStock')f+=c.C?' AND (inStockStore=1 OR inStockOnline=1) AND (collectionQuantity>0 OR ecomQuantity>0)':' AND inStockStore=1';
  const ff=[],nf=[];
  for(const[k,v]of q)if(v&&!CEXZNANE.has(k)&&/^[A-Za-z][\w.]*$/.test(k)&&!/^(utm_|gclid|fbclid|_)/.test(k))ff.push(v.split('~').map(x=>k+':'+x));
  const cena=(q.get('sellPrice')||'').match(/^(\d*)[:~-](\d*)$/);if(cena){if(cena[1])nf.push('sellPrice>='+cena[1]);if(cena[2])nf.push('sellPrice<='+cena[2])}
  return{query:q.get('stext')||'',filters:f,facetFilters:ff,numericFilters:nf};
}
async function cexPobierz(s){
  try{
    const c=await cexUst(),b=cexBaza(c),wsp={attributesToRetrieve:CEXPOLA,attributesToHighlight:[],analytics:false,clickAnalytics:false};
    /* filtry z boku: biorę tylko te, które wyszukiwarka zna, żeby obcy parametr w adresie nie wyzerował wyników */
    if(b.facetFilters.length){const[p]=await cexSzukaj(c,[{...b,facetFilters:[],hitsPerPage:0,facets:['*'],maxValuesPerFacet:1,analytics:false}]);const fa=new Set(Object.keys(p&&p.facets||{}));b.facetFilters=b.facetFilters.filter(g=>fa.has(g[0].split(':')[0]))}
    const[r0]=await cexSzukaj(c,[{...b,...wsp,hitsPerPage:1000,page:0,facets:['categoryFriendlyName','sellPrice'],maxValuesPerFacet:1000}]);if(s!==cx)return;
    let hity=[...(r0&&r0.hits||[])];s.razem=r0&&r0.nbHits||hity.length;s.pelne=hity.length>=s.razem;
    if(!s.pelne){
      /* ponad 1000 wyników (np. „Gry”, ok. 9000): wyszukiwarka oddaje najwyżej 1000 naraz, więc dzielę wyniki
         na przedziały cen po najwyżej 1000 i pobieram wszystkie przedziały równolegle. Sprawdzam, czy suma się zgadza. */
      const fc=Object.entries(r0.facets&&r0.facets.sellPrice||{}).map(([k,n])=>[k,+k,n]).filter(x=>isFinite(x[1])).sort((a,b)=>a[1]-b[1]);
      if(fc.length&&fc.reduce((a,x)=>a+x[2],0)===s.razem&&fc.every(x=>x[2]<=1000)){
        const gr=[];let od=null,n=0,dop=null;
        for(const[k,,ile]of fc){if(od!==null&&n+ile>1000){gr.push([od,dop]);od=null;n=0}if(od===null)od=k;dop=k;n+=ile}
        if(od!==null)gr.push([od,dop]);
        const zap=gr.map(([a,z])=>({...b,...wsp,numericFilters:[...b.numericFilters,'sellPrice>='+a,'sellPrice<='+z],hitsPerPage:1000,page:0}));
        s.krok=[0,s.razem];poz='';rysuj();
        const paczki=[];for(let i=0;i<zap.length;i+=4)paczki.push(zap.slice(i,i+4));
        const wy=(await Promise.all(paczki.map(p=>cexSzukaj(c,p)))).flat();if(s!==cx)return;
        const razem=wy.reduce((a,r)=>a+(r&&r.hits?r.hits.length:0),0);
        if(wy.length===zap.length&&razem===s.razem&&wy.every(r=>r&&r.hits&&r.hits.length===r.nbHits)){hity=wy.flatMap(r=>r.hits);s.pelne=true}
      }
    }
    if(!s.pelne){
      /* zapas, gdyby podział się nie zgodził: pytam o każdą grę z listy osobno, z tymi samymi filtrami,
         ale tylko o konsole, które są w tych wynikach (CeX nie ma np. GBA, więc tych gier nie szukam) */
      const zap=[],juz=new Set(),kons=new Set();
      for(const k of Object.keys(r0.facets&&r0.facets.categoryFriendlyName||{}))for(const x of CEXKAT[k]||WT.plat(k))kons.add(x);
      const jest=p=>{const sk=SKLEP[p]||p;return!kons.size||kons.has(sk)||(sk==='gb'||sk==='gbc')&&(kons.has('gb')||kons.has('gbc'))};
      for(const[t,p,st,al]of GRY){if(st==='n'||st==='m'&&!opt.m||!jest(p))continue;for(const x of[t,...(Array.isArray(al)?al.slice(0,1):[])]){const q=WT.slowa(WT.bezNaw(WT.bezWyd(String(x)))).slice(0,120);if(q.length>1&&!juz.has(q)){juz.add(q);zap.push({...b,...wsp,query:q,hitsPerPage:20,removeWordsIfNoResults:'allOptional'})}}}
      s.krok=[0,zap.length];poz='';rysuj();
      const paczki=[];for(let i=0;i<zap.length;i+=40)paczki.push(zap.slice(i,i+40));
      for(let i=0;i<paczki.length;i+=3){
        const wy=await Promise.all(paczki.slice(i,i+3).map(p=>cexSzukaj(c,p)));if(s!==cx)return;
        for(const w of wy)for(const r of w)hity.push(...(r&&r.hits||[]));
        s.krok=[Math.min((i+3)*40,zap.length),zap.length];poz='';rysuj();
      }
    }
    const wid=new Set(),gry=[];
    for(const h of hity){
      if(!h||!h.boxName||wid.has(h.objectID))continue;wid.add(h.objectID);
      const r=dopasuj(h.boxName);if(!r.length)continue;
      const kat=h.categoryFriendlyName||h.categoryName||'',S=CEXKAT[kat]?new Set(CEXKAT[kat]):WT.plat(kat),o=ocen(r,S.size?S:WT.plat(h.boxName).size?WT.plat(h.boxName):plS,true);
      if(o&&zostaw(o))gry.push({h,o,kat});
    }
    const ks=o=>({y:0,m:1,k:2,p:3})[o.s];
    gry.sort((a,b)=>a.kat.localeCompare(b.kat,'pl')||ks(a.o)-ks(b.o)||a.h.boxName.localeCompare(b.h.boxName,'pl'));
    s.gry=gry;s.wal=c.wal;s.stan='ok';
  }catch(e){if(s===cx){s.stan='blad';s.blad=String(e&&e.message||e)}}
  if(s===cx){poz='';cxPoz='';skanuj()}
}
function cexStop(){if(cx){cx=null;poz=''}if(cxHost.isConnected)cxHost.remove();for(const e of ukr2)delete e.dataset.gzlUkr2;ukr2=new Set()}
/* wywoływane przy każdym sprawdzaniu strony; true = CeX działa i doczytywanie stron w ramce nie jest potrzebne */
function cexKrok(filtr){
  if(!filtr||!czyCex()){cexStop();return false}
  const k=cexKlucz();
  if(!cx||cx.klucz!==k){cexStop();cx={klucz:k,stan:'laduje',gry:[],razem:0,krok:null,blad:''};cxPoz='';cexPobierz(cx)}
  if(cx.stan==='blad'){if(cxHost.isConnected)cxHost.remove();for(const e of ukr2)delete e.dataset.gzlUkr2;ukr2=new Set();return false}
  /* panel tuż nad siatką wyników */
  const g=siatka&&siatka.isConnected?siatka:null;
  if(g){if(cxHost.nextElementSibling!==g)g.before(cxHost)}
  else if(!cxHost.isConnected)(document.querySelector('main')||document.body).prepend(cxHost);
  cexRysuj();
  const nowe=new Set();
  if(cx.stan==='ok'&&g){
    nowe.add(g);
    /* numery stron: cały pasek stron, nie tylko przycisk „dalej” */
    const x=nastepna(document);let p=x&&x.tagName!=='LINK'?x.closest(PAGIN)||x.closest(NAV):null;
    for(let q=p&&p.parentElement;q&&q!==document.body;q=q.parentElement)if(q.matches(PAGIN)&&!q.contains(g))p=q;
    if(p&&p!==document.body&&!p.contains(g)&&!p.contains(cxHost))nowe.add(p);
  }
  for(const e of ukr2)if(!nowe.has(e))delete e.dataset.gzlUkr2;
  for(const e of nowe)if(e.dataset.gzlUkr2===undefined)e.dataset.gzlUkr2='';
  ukr2=nowe;return true;
}
/* kolory konsol jak kafelki w bibliotece */
function kolorKat(k){
  k=(k||'').toLowerCase();
  if(/playstation|ps vita|psp/.test(k))return['#0a5fd0','#fff'];
  if(/xbox/.test(k))return['#12873f','#fff'];
  if(/switch/.test(k))return['#ffc21a','#141a26'];
  if(/3ds|\bds\b/.test(k))return['#d8152d','#fff'];
  if(/wii/.test(k))return['#0f9aa8','#fff'];
  if(/gamecube/.test(k))return['#6c3fc4','#fff'];
  return['#3a4558','#fff'];
}
function cexRysuj(){
  const s=cx,kl=[s.klucz,s.stan,s.gry.length,s.pelne,s.krok&&s.krok.join('/')].join('|');if(kl===cxPoz)return;cxPoz=kl;
  const odsw=$c('button',{className:'ods',type:'button',onclick:()=>{cx=null;skanuj()}},ik('szukaj'),'Szukaj jeszcze raz');
  if(s.stan==='laduje'){cxPud.replaceChildren($c('div',{className:'hero'},$c('div',{className:'ld'},$c('div',{className:'kr'}),$c('div',{},$c('h2',{textContent:'Szukam gier z Twojej listy…'}),$c('p',{textContent:s.krok?(s.pelne===false&&s.krok[1]<s.razem?`${s.krok[0]} z ${s.krok[1]} tytułów`:`przeglądam wszystkie ${s.razem} ${odmW(s.razem)} naraz`):'pytam wyszukiwarkę CeX'})))));return}
  const zl=new Intl.NumberFormat('pl-PL',{style:'currency',currency:s.wal||'PLN'});
  const ileK=gry=>new Map(gry.reduce((m,g)=>m.set(g.kat,(m.get(g.kat)||0)+1),new Map()));
  /* siatka kart pogrupowanych według konsoli */
  const siatkaKart=gry=>{const el=[],ile=ileK(gry);let kat=null;const wiele=ile.size>1;
    for(const{h,o,kat:k}of gry){
      const[pc,pt]=kolorKat(k);
      if(wiele&&k!==kat){kat=k;const n=ile.get(k);el.push($c('div',{className:'gh',style:`--pc:${pc};--pt:${pt}`},$c('b',{textContent:k||'Inne'}),$c('span',{textContent:`${n} ${odm(n)}`})))}
      const img=h.imageUrls&&(h.imageUrls.medium||h.imageUrls.large||h.imageUrls.small),st=Array.isArray(h.stores)?h.stores:[],online=h.ecomQuantity>0;
      const tg=$c('span',{className:'tg'},o.s==='y'?ik('ok'):'',(o.t||'Z listy').replace(/^✓\s*/,''));
      /* okładka na kolorowym tle; gdy się nie wczyta, zostaje ikonka pada */
      const ob=img?$c('img',{src:encodeURI(img),alt:'',loading:'lazy'}):null;if(ob)ob.addEventListener('error',()=>ob.remove());
      el.push($c('a',{className:'c '+o.s,href:`${location.origin}/product-detail?id=${encodeURIComponent(h.boxId||h.objectID)}`,target:'_blank',rel:'noopener',title:h.boxName,style:`--pc:${pc}`},
        tg,$c('div',{className:'im'},ik('pad','zp'),ob||''),
        $c('div',{className:'bd'},$c('small',{textContent:k}),$c('span',{className:'t',textContent:h.boxName}),
          st.length?$c('span',{className:'sk',textContent:'Sklepy: '+st.slice(0,3).join(', ')+(st.length>3?` +${st.length-3}`:'')}):'',
          $c('div',{className:'ce'},$c('b',{textContent:typeof h.sellPrice==='number'?zl.format(h.sellPrice):''}),
            $c('span',{className:'dt'},$c('i',{className:online?'on':''}),online?'Online':st.length?'W sklepach':'')))));
    }
    return $c('div',{className:'s'},...el)};
  const pewne=s.gry.filter(g=>g.o.s!=='p'),niep=s.gry.filter(g=>g.o.s==='p'),ny=pewne.filter(g=>g.o.s==='y').length,nk=pewne.filter(g=>g.o.s==='k').length,nm=pewne.length-ny-nk,ile=pewne.length;
  const ch=(k,n,t)=>$c('div',{className:'ch '+k},$c('b',{textContent:String(n)}),$c('span',{textContent:t}));
  const cn=$c('div',{className:'cn'},ch('y',ny,'na liście'));if(nm)cn.append(ch('m',nm,'może'));if(nk)cn.append(ch('k',nk,'na karcie'));if(niep.length)cn.append(ch('p',niep.length,'do sprawdzenia'));
  const opis=s.pelne?`Przejrzane wszystkie ${s.razem} ${odmW(s.razem)}, nie tylko ta strona.`:`Szukane były tytuły z listy wśród ${s.razem} ${odmW(s.razem)}.`;
  const w=[$c('div',{className:'hero'},$c('div',{},$c('h2',{textContent:ile?`Z Twojej listy: ${ile} ${odm(ile)}`:'Nic pewnego z Twojej listy'}),$c('p',{textContent:opis})),cn,odsw)];
  if(ile)w.push(siatkaKart(pewne));
  else if(!niep.length)w.push($c('div',{className:'pusto',textContent:'W tych wynikach nie ma gier z Twojej listy. Zmień kategorię albo wyszukiwanie. Zwykłe wyniki wrócą po przełączeniu na „Wszystkie”.'}));
  /* podobne tytuły (np. inna część serii albo zestaw) zwinięte, żeby nie zasłaniały pewnych */
  if(niep.length){const d=$c('details',{className:'dsp'},$c('summary',{},ik('prawo'),`Do sprawdzenia: ${niep.length} ${odm(niep.length)} o podobnym tytule`),siatkaKart(niep));d.open=cxOtw;d.addEventListener('toggle',()=>{cxOtw=d.open});w.push(d)}
  cxPud.replaceChildren(...w);
}
/* które z pasujących gier faktycznie zaznaczyć i jak to podpisać */
function ocen(r,S,tyt){
  let naj=null;const gry=[];
  for(const{g,l}of r){
    /* k = gra jest na karcie 3DS (i opcja włączona): wtedy pokazuję ją, nawet gdy na liście jest „Odpada” albo „Może” jest wyłączone */
    const k=!!((opt.k||opt.h)&&g.k);
    if(S.size&&!maKonsole(S,g))continue;if(g.s==='k'&&!k)continue;
    if(l===1&&(!opt.p||!tyt||g.s==='n'&&!k))continue;if(!k&&(g.s==='m'&&!opt.m||g.s==='n'&&!opt.n))continue;
    const s=k&&(g.s==='n'||g.s==='k'||g.s==='m'&&!opt.m)?'k':g.s;
    const w=l*10+{y:3,m:2,k:1.5,n:1}[s]+(k?.5:0);gry.push({g,l,w,s,k});if(!naj||w>naj.w)naj={g,l,w,s,k};
  }
  if(!naj)return null;const{g,l,w,s,k}=naj,na=!!(g.k||g.kw),kw=!!((opt.k||opt.h)&&g.kw&&!g.k),pn=S.size?'':' · '+[...new Set(gry.filter(x=>x.s===s&&x.l===l&&x.g.t===g.t).map(x=>NAZWA[x.g.p]||x.g.p.toUpperCase()))].join(', ');
  if(l===1)return{s:'p',w,na,t:'Sprawdź: '+[...new Set(gry.filter(x=>x.l===1).map(x=>x.g.t))].slice(0,3).join(', ')+pn};
  if(s==='n')return{s:'n',w,na,t:''};
  if(s==='k')return{s:'k',w,na,t:'Masz na karcie'+(l===2?': '+g.t:'')+pn};
  return{s,w,na,t:(s==='y'?'✓ Na liście':'Może')+(k?' · na karcie':kw?' · inna wersja na karcie':'')+(l===2?': '+g.t:'')+pn};
}
/* jak narysować ramkę, żeby nie zepsuć wyglądu sklepu */
function ksztalt(e){
  const c=getComputedStyle(e);let k=c.position==='static'?'s':'';
  const wolny=x=>{const v=getComputedStyle(e,x).content;return v==='none'||v==='normal'};
  if(e.dataset.gzlK!==undefined)return e.dataset.gzlK;
  if(e.tagName==='TR'||c.display==='table-row')return'o';
  if(!wolny('::before'))k+='o';if(!wolny('::after'))k+='x';
  const r=e.getBoundingClientRect();if(r.width>r.height*2.4)k+='w';else if(r.width<170)k+='c';
  /* ramka na zewnątrz, jeśli nic jej nie utnie i jest na nią miejsce; inaczej w środku */
  if(!k.includes('o')&&/visible/.test(c.overflowX)&&/visible/.test(c.overflowY)&&!/paint|strict|content/.test(c.contain)&&c.contentVisibility!=='auto'){
    let ok=r.left>8&&r.right<innerWidth-8;
    for(let p=e.parentElement,i=0;ok&&p&&i<8&&p!==document.body;i++,p=p.parentElement){const o=getComputedStyle(p),q=p.getBoundingClientRect();if(!(o.overflowX==='visible'&&o.overflowY==='visible')&&(r.left-q.left<8||q.right-r.right<8||r.top-q.top<8&&p.scrollTop<8))ok=false}
    for(const x of[e.previousElementSibling,e.nextElementSibling])if(ok&&x){const q=x.getBoundingClientRect();if(q.width&&q.left<r.right+8&&q.right>r.left-8&&q.top<r.bottom+8&&q.bottom>r.top-8)ok=false}
    if(ok)k+='z';
  }
  return k||'-';
}

/* ---------- Wygląd oznaczeń ---------- */
/* czcionka biblioteki (Rubik); gdy sklep blokuje Google Fonts, zostaje Rubik zainstalowany w systemie albo czcionka systemowa */
const CSS=`
@font-face{font-family:GzlRubik;font-style:normal;font-weight:300 900;font-display:swap;src:url(https://fonts.gstatic.com/s/rubik/v31/iJWKBXyIfDnIV7nPrXyi0A.woff2) format('woff2');unicode-range:U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+0304,U+0308,U+0329,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C4,U+2113,U+2C60-2C7F,U+A720-A7FF}
@font-face{font-family:GzlRubik;font-style:normal;font-weight:300 900;font-display:swap;src:url(https://fonts.gstatic.com/s/rubik/v31/iJWKBXyIfDnIV7nBrXw.woff2) format('woff2');unicode-range:U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD}
[data-gzl]{--gzl:#12873f;--gzlt:#fff}[data-gzl="m"]{--gzl:#ffc21a;--gzlt:#141a26}[data-gzl="p"]{--gzl:#2667d6;--gzlt:#fff}[data-gzl="k"]{--gzl:#7b3fd4;--gzlt:#fff}
[data-gzl][data-gzl-k*="s"]{position:relative!important}
[data-gzl="y"],[data-gzl="m"],[data-gzl="k"]{box-shadow:0 0 0 1px var(--gzl),0 6px 26px -4px color-mix(in srgb,var(--gzl) 75%,transparent)!important}
[data-gzl]:not([data-gzl="n"]):not([data-gzl-k*="o"]):not([data-gzl-k="h"])::before{content:""!important;display:block!important;position:absolute!important;inset:0!important;width:auto!important;height:auto!important;margin:0!important;padding:0!important;transform:none!important;opacity:1!important;background:none!important;border:5px solid var(--gzl)!important;border-radius:inherit!important;box-sizing:border-box!important;pointer-events:none!important;z-index:30!important}
[data-gzl="p"]:not([data-gzl="n"]):not([data-gzl-k*="o"]):not([data-gzl-k="h"])::before{border:3px dashed var(--gzl)!important}
[data-gzl][data-gzl-k*="o"]:not([data-gzl="n"]){outline:5px solid var(--gzl)!important;outline-offset:-5px!important}
[data-gzl="p"][data-gzl-k*="o"]:not([data-gzl="n"]){outline:3px dashed var(--gzl)!important}
[data-gzl]:not([data-gzl="n"]):not([data-gzl-k*="x"]):not([data-gzl-k="o"])::after{content:attr(data-gzl-t)!important;display:block!important;position:absolute!important;top:0!important;left:50%!important;right:auto!important;bottom:auto!important;transform:translateX(-50%)!important;width:max-content!important;height:auto!important;max-width:calc(100% - 16px)!important;margin:0!important;box-sizing:border-box!important;overflow:hidden!important;white-space:normal!important;overflow-wrap:break-word!important;max-height:47px!important;background:var(--gzl)!important;color:var(--gzlt)!important;font:700 14px/1.2 GzlRubik,Rubik,system-ui,sans-serif!important;letter-spacing:0!important;text-transform:none!important;text-align:center!important;padding:6px 14px 7px!important;border:0!important;border-radius:0 0 12px 12px!important;opacity:1!important;pointer-events:none!important;z-index:31!important}
[data-gzl="p"]:not([data-gzl-k*="x"]):not([data-gzl-k="o"]):not([data-gzl-k="h"])::after{font-size:12px!important;font-weight:600!important;padding:4px 10px 5px!important}
[data-gzl][data-gzl-k*="w"]:not([data-gzl="n"]):not([data-gzl-k="o"]):not([data-gzl-k="h"])::after{left:18px!important;transform:none!important}
[data-gzl][data-gzl-k*="z"]:not([data-gzl="n"]):not([data-gzl-k="o"]):not([data-gzl-k="h"])::before{inset:-7px!important;border-radius:var(--gzlr,10px)!important}
[data-gzl][data-gzl-k*="c"]:not([data-gzl="n"]):not([data-gzl-k="o"]):not([data-gzl-k="h"])::after{font-size:11px!important;padding:4px 8px 5px!important;max-width:100%!important;max-height:36px!important}
[data-gzl][data-gzl-k*="z"]:not([data-gzl="n"]){box-shadow:none!important}
[data-gzl][data-gzl-k="h"]:not([data-gzl="n"]):not([data-gzl-k="o"])::after{display:inline-block!important;position:static!important;transform:none!important;border-radius:9px!important;margin:0 0 0 12px!important;vertical-align:middle!important}
[data-gzl][data-gzl-k="h"]{box-shadow:none!important}
[data-gzl="n"]:not([data-gzl-k="h"]){opacity:.3!important;filter:grayscale(1)!important;transition:opacity .15s!important}[data-gzl="n"]:hover{opacity:1!important;filter:none!important}
@keyframes gzl-blysk{50%{box-shadow:0 0 0 12px color-mix(in srgb,var(--gzl) 45%,transparent)}}
[data-gzl].gzl-tu{animation:gzl-blysk .5s 2!important}`;
let styl=null;function dodajStyl(){if(!styl||!styl.isConnected){styl=$c('style',{textContent:CSS});(document.head||document.documentElement).append(styl)}if(!stylU.isConnected)(document.head||document.documentElement).append(stylU)}
/* osobny arkusz do chowania, żeby dało się go na chwilę wyłączyć przy sprawdzaniu strony */
const stylU=$c('style',{textContent:'[data-gzl-ukr],[data-gzl-ukr2]{display:none!important}'});

/* ---------- Pasek z przełącznikiem ---------- */
/* Wygląd jak w bibliotece: Rubik, czerwony nagłówek w kratkę, białe karty z miękkim cieniem, zielony = na liście */
const host_=$c('div');host_.style.cssText='all:initial;position:fixed;left:14px;bottom:14px;z-index:2147483647';
const cien=host_.attachShadow({mode:'open'});tylkoLudzie(cien);let menu=false,wkl=false,poz='',menuNowe=false,zwin=!!GM_getValue('zwin',false);
const IK={
  pad:'<path d="M6 9h4M8 7v4M15 10h.01M18 8h.01"/><path d="M7 5h10a5 5 0 0 1 4.9 6l-.9 4.6a2.6 2.6 0 0 1-4.6 1.1L14.6 15H9.4l-1.8 1.7a2.6 2.6 0 0 1-4.6-1.1L2.1 11A5 5 0 0 1 7 5Z"/>',
  zeb:'<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1Z"/>',
  lewo:'<path d="m15 18-6-6 6-6"/>',prawo:'<path d="m9 18 6-6-6-6"/>',
  zwin:'<path d="m11 17-5-5 5-5M18 17l-5-5 5-5"/>',rozwin:'<path d="m13 17 5-5-5-5M6 17l5-5-5-5"/>',
  strony:'<path d="M8 3h9a2 2 0 0 1 2 2v12"/><rect x="4" y="7" width="12" height="14" rx="2"/><path d="M10 11v6M7 14h6"/>',
  stop:'<rect x="7" y="7" width="10" height="10" rx="2" fill="currentColor" stroke="none"/>',
  ok:'<path d="M20 6 9 17l-5-5"/>',uwaga:'<path d="M12 9v4M12 17h.01"/><path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z"/>',
  szukaj:'<circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/>',
  lista:'<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',oko:'<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>'
};
const ik=(n,kl='')=>{const s=document.createElementNS('http://www.w3.org/2000/svg','svg');s.setAttribute('viewBox','0 0 24 24');s.setAttribute('aria-hidden','true');if(kl)s.setAttribute('class',kl);s.innerHTML=IK[n];return s};
cien.append($c('style',{textContent:`
:host{all:initial;color-scheme:light;--r:#d8152d;--r2:#a80f22;--ink:#141a26;--soft:#4c586e;--pan2:#e3e8f0;--line:#d5dce7;--y:#12873f;--m:#ffc21a;--p:#2667d6;--k:#7b3fd4;
  --f:GzlRubik,Rubik,system-ui,sans-serif;--cien:0 0 0 1px rgba(20,26,38,.07),0 3px 0 rgba(20,40,80,.12),0 22px 40px -14px rgba(20,40,80,.62);
  --krata:radial-gradient(80% 110% at 22% 12%,rgba(255,255,255,.3),rgba(255,255,255,0) 62%),conic-gradient(rgba(255,255,255,.06) 25%,transparent 0 50%,rgba(255,255,255,.06) 0 75%,transparent 0) 0 0/22px 22px}
*{box-sizing:border-box;margin:0}
.w{display:flex;flex-direction:column;align-items:flex-start;gap:12px;font:500 15px/1.35 var(--f);color:var(--ink);-webkit-font-smoothing:antialiased}
button{font:inherit;color:inherit;background:none;border:0;padding:0;cursor:pointer;-webkit-tap-highlight-color:transparent}
:focus-visible{outline:3px solid var(--m);outline-offset:2px}
svg{width:20px;height:20px;flex:none;fill:none;stroke:currentColor;stroke-width:2.2;stroke-linecap:round;stroke-linejoin:round}
.d{display:flex;flex-wrap:wrap;align-items:stretch;gap:6px;padding:6px;background:#fff;border-radius:24px;box-shadow:var(--cien);max-width:calc(100vw - 28px)}
.br{display:flex;align-items:center;gap:12px;min-height:54px;padding:0 14px 0 12px;border-radius:18px;color:#fff;background:var(--krata),var(--r);text-align:left;transition:filter .15s}
.br:hover{filter:brightness(1.07)}.br[aria-checked=false]{background:var(--krata),#5b667c}
.br .lg{display:grid;place-items:center;width:34px;height:34px;border-radius:11px;background:rgba(255,255,255,.18)}.br .lg svg{width:22px;height:22px}
.br b{display:block;font:900 18px/1 var(--f);letter-spacing:-.01em;white-space:nowrap}
.br small{display:block;font:600 11.5px/1.2 var(--f);opacity:.88;margin-top:4px;white-space:nowrap}
.sw{position:relative;width:50px;height:30px;border-radius:15px;flex:none;background:rgba(0,0,0,.28);box-shadow:inset 0 2px 4px rgba(0,0,0,.28);transition:background .18s}
.sw::after{content:"";position:absolute;left:3px;top:3px;width:24px;height:24px;border-radius:50%;background:#fff;box-shadow:0 2px 5px rgba(0,0,0,.35);transition:transform .2s cubic-bezier(.3,1.5,.5,1),background .18s}
[aria-checked=true]>.sw{background:#fff}[aria-checked=true]>.sw::after{transform:translateX(20px);background:var(--y)}
.st{display:flex;align-items:center;gap:4px;padding:0 4px}
.c{display:flex;flex-direction:column;justify-content:center;min-width:58px;min-height:54px;padding:6px 11px;border-radius:16px;white-space:nowrap}
.c b{font:800 21px/1 var(--f);font-variant-numeric:tabular-nums}.c span{font:600 11.5px/1.2 var(--f);color:var(--soft);margin-top:4px}
.c.y{background:color-mix(in srgb,var(--y) 11%,#fff)}.c.y b{color:var(--y)}
.c.m{background:color-mix(in srgb,var(--m) 22%,#fff)}.c.m b{color:#9a6b00}
.c.p{background:color-mix(in srgb,var(--p) 10%,#fff)}.c.p b{color:var(--p)}
.c.k{background:color-mix(in srgb,var(--k) 10%,#fff)}.c.k b{color:var(--k)}
.c.h b{color:var(--soft)}
.sg{display:flex;align-items:center;gap:3px;padding:4px;border-radius:18px;background:var(--pan2)}
.sg button{display:flex;align-items:center;gap:7px;min-height:46px;padding:0 15px;border-radius:14px;font:600 15px/1 var(--f);color:var(--soft);white-space:nowrap;transition:background .15s,color .15s}
.sg button:hover{color:var(--ink);background:rgba(255,255,255,.65)}
.sg button[aria-pressed=true]{background:#fff;color:var(--ink);box-shadow:0 2px 0 rgba(20,40,80,.14),0 6px 14px -6px rgba(20,40,80,.45)}.sg svg{width:18px;height:18px}.sg button[aria-pressed=true] svg{color:var(--r)}
.a{position:relative;overflow:hidden;display:flex;align-items:center;gap:10px;min-height:54px;padding:0 16px;border-radius:18px;font:700 15px/1.15 var(--f);white-space:nowrap;text-align:left}
.a small{display:block;font:500 12px/1.2 var(--f);opacity:.8;margin-top:3px}
button.a.go{background:var(--ink);color:#fff;box-shadow:0 3px 0 #000;transition:background .15s,transform .1s}button.a.go:hover{background:#273148}button.a.go:active{transform:translateY(2px);box-shadow:0 1px 0 #000}
.a.pr{background:var(--pan2);padding-right:6px}.a.pr.cz{background:color-mix(in srgb,var(--m) 30%,#fff)}
.a.pr::after{content:"";position:absolute;left:0;right:0;bottom:0;height:5px;background:repeating-linear-gradient(-45deg,var(--y) 0 9px,#38b86a 9px 18px);background-size:25.5px 100%;animation:pas .7s linear infinite}
.a.pr.cz::after{background:repeating-linear-gradient(-45deg,#e0a800 0 9px,var(--m) 9px 18px);background-size:25.5px 100%}
@keyframes pas{to{background-position:25.5px 0}}
.a .x{display:grid;place-items:center;width:42px;height:42px;border-radius:13px;background:#fff;color:var(--ink);box-shadow:0 2px 0 rgba(20,40,80,.15)}.a .x:hover{color:var(--r)}
.a.ok{background:color-mix(in srgb,var(--y) 11%,#fff);color:var(--y)}.a.ok small{color:var(--soft);opacity:1}
.a.er{background:color-mix(in srgb,var(--r) 9%,#fff);color:var(--r);padding-right:6px}.a.er small{color:var(--soft);opacity:1}
.a.er .x{width:auto;padding:0 14px;font:700 14px/1 var(--f)}
.ib{display:grid;place-items:center;width:44px;min-height:54px;border-radius:16px;color:var(--soft);transition:background .15s,color .15s}
.ib:hover,.ib[aria-expanded=true]{background:var(--pan2);color:var(--ink)}
.nv{display:flex;align-items:center}.nv span{font:700 13px/1 var(--f);color:var(--soft);font-variant-numeric:tabular-nums;padding:0 2px;min-width:44px;text-align:center}
.pn{width:392px;max-width:calc(100vw - 28px);max-height:calc(100vh - 120px);overflow:auto;background:#fff;border-radius:24px;box-shadow:var(--cien);overscroll-behavior:contain}
.pn.an{animation:wej .2s cubic-bezier(.2,.9,.3,1.15)}@keyframes wej{from{opacity:0;transform:translateY(10px) scale(.97)}}
.hd{padding:20px 22px 18px;color:#fff;background:var(--krata),var(--r)}
.hd h2{font:900 23px/1.05 var(--f);letter-spacing:-.01em}.hd .lc{display:flex;align-items:baseline;gap:8px;margin-top:12px}
.hd .lc b{font:900 40px/.9 var(--f);font-variant-numeric:tabular-nums}.hd .lc span{font:600 15px/1.2 var(--f)}
.hd p{font:500 13.5px/1.4 var(--f);opacity:.92;margin-top:8px}
.sc{padding:6px 10px 4px}.sc h3{font:700 12px/1 var(--f);letter-spacing:.07em;text-transform:uppercase;color:var(--soft);padding:14px 10px 8px}
.rw{display:flex;align-items:center;gap:13px;width:100%;min-height:60px;padding:9px 10px;border-radius:16px;text-align:left;transition:background .12s}
.rw:hover{background:#f2f5f9}.rw .tx{flex:1;min-width:0}.rw .tx b{display:block;font:700 15px/1.25 var(--f)}.rw .tx span{display:block;font:500 13px/1.35 var(--f);color:var(--soft);margin-top:2px}
.rw .sw{background:#c9d2df;box-shadow:inset 0 2px 3px rgba(20,40,80,.15)}.rw[aria-checked=true] .sw{background:var(--y)}.rw[aria-checked=true] .sw::after{background:#fff}
.pr2{position:relative;width:40px;height:40px;flex:none;border-radius:11px;background:#fff;border:2px solid var(--line);overflow:hidden}
.pr2::before{content:"";position:absolute;inset:6px 8px 12px;border-radius:4px;background:linear-gradient(135deg,#7aa7e8,#2667d6)}
.pr2::after{content:"";position:absolute;left:8px;right:12px;bottom:5px;height:4px;border-radius:2px;background:#b3bccb}
.pr2.m{border:3px solid var(--m)}.pr2.n{opacity:.35;filter:grayscale(1)}.pr2.p{border:2.5px dashed var(--p)}.pr2.k{border:3px solid var(--k)}.pr2.h{border:2px dashed var(--k)}.pr2.h::before,.pr2.h::after{opacity:.18}
.pr2.a{display:grid;place-items:center;border:2px solid var(--line);color:var(--soft)}.pr2.a::before,.pr2.a::after{display:none}
.bt{display:flex;flex-wrap:wrap;gap:8px;padding:8px 20px 18px}
.bn{display:inline-flex;align-items:center;gap:8px;min-height:44px;padding:0 16px;border-radius:14px;font:700 14px/1 var(--f);background:var(--pan2);color:var(--ink);transition:background .15s,transform .1s}
.bn:hover{background:#d6dde8}.bn.pri{background:var(--r);color:#fff;box-shadow:0 3px 0 var(--r2)}.bn.pri:hover{background:#c41228}.bn:active{transform:translateY(2px)}
.bn.ln{background:none;color:var(--soft);padding:0 10px}.bn.ln:hover{color:var(--r);background:none}
textarea{display:block;width:calc(100% - 40px);margin:4px 20px 0;height:96px;border:2px solid var(--line);border-radius:14px;padding:10px 12px;font:13px/1.45 ui-monospace,monospace;color:var(--ink);background:#f7f9fc;resize:vertical}
textarea:focus{outline:none;border-color:var(--p);background:#fff}
.bl{margin:8px 20px 0;font:600 13px/1.35 var(--f);color:var(--r)}
.ft{display:flex;align-items:center;gap:8px;padding:13px 20px 16px;border-top:1px solid var(--line);font:500 12.5px/1.4 var(--f);color:var(--soft)}
kbd{font:700 11.5px/1 var(--f);color:var(--ink);background:var(--pan2);border-radius:7px;padding:4px 7px;box-shadow:inset 0 -2px 0 var(--line)}
@media(prefers-reduced-motion:reduce){*,*::before,*::after{animation:none!important;transition:none!important}}`}));
const pud=$c('div',{className:'w'});cien.append(pud);
/* pole na wklejaną listę żyje między odświeżeniami paska, żeby nie znikał wpisany tekst */
const taLista=$c('textarea',{placeholder:'Wklej tu listę skopiowaną z biblioteki (zakładka Konsole → „Kopiuj listę do wtyczki”)',spellcheck:false});let blLista='';
const sw=()=>$c('i',{className:'sw'});
function rysuj(skl=jest){
  const pokaz=str[host]!=='u'&&(skl||on&&lista.length);
  if(!pokaz){if(host_.isConnected)host_.remove();return}
  if(!host_.isConnected)document.documentElement.append(host_);
  /* na CeX z całym wynikiem liczą się gry z panelu, a nie z tej jednej strony */
  const cxOk=!!(cx&&cx.stan==='ok'),zr=cxOk?cx.gry.map(g=>g.o):[...ozn.values()];
  const ny=zr.filter(o=>o.s==='y').length,nm=zr.filter(o=>o.s==='m').length,np=zr.filter(o=>o.s==='p').length,nk=zr.filter(o=>o.s==='k').length;
  const kl=[on,L&&L.y,L&&L.ts,ny,nm,np,nk,KI&&KI.n,KI&&KI.ts,menu,wkl,blLista,zwin,idz,lista.length,opt.m,opt.n,opt.p,opt.a,opt.k,opt.h,tryb,ukr.size,nastJest,dz?[dz.trwa,dz.strony,dz.dodane,dz.koniec,dz.blad,dz.czeka].join('/'):'',cx?[cx.stan,cx.razem,cx.pelne,cx.krok&&cx.krok.join('/'),cx.blad].join('/'):''].join();if(kl===poz)return;poz=kl;
  const w=[];
  if(menu)w.push(panelUst());
  const d=$c('div',{className:'d'});
  /* czerwony blok = przełącznik całej wtyczki */
  const br=$c('button',{className:'br',type:'button',role:'switch','aria-checked':String(!!on),title:'Włącz lub wyłącz (Alt+Shift+G)',onclick:()=>wlacz(!on)},
    $c('span',{className:'lg'},ik('pad')),$c('span',{},$c('b',{textContent:'Moja lista'}),$c('small',{textContent:!on?'wyłączona · Alt+Shift+G':!L?'brak listy':tryb==='l'?(opt.h&&KI?'brakujące na karcie':'tylko gry z listy'):opt.h&&KI?'bez gier z karty':'zaznaczam gry z listy'})),sw());
  d.append(br);
  const chip=(k,n,t)=>$c('div',{className:'c '+k},$c('b',{textContent:String(n)}),$c('span',{textContent:t}));
  if(on&&L){
    const st=$c('div',{className:'st'});
    const uk=opt.h&&KI?zr.filter(kartaUkr).length:0;
    if(opt.h&&KI)st.append(chip('y',zr.filter(o=>o.s==='y'&&!kartaUkr(o)).length,'brakuje'));
    else st.append(chip('y',ny,'na liście'));
    if(!zwin){
      if(nm)st.append(chip('m',nm,'może'));
      if(uk)st.append(chip('k',uk,'ukryte: na karcie'));else if(nk)st.append(chip('k',nk,'na karcie'));
      if(np)st.append(chip('p',np,'do sprawdzenia'));
      if(tryb!=='w'&&ukr.size&&!cxOk)st.append(chip('h',ukr.size,'ukryte'));
    }
    d.append(st);
    if(!zwin){
      /* wybór: wszystkie gry z ramkami albo tylko gry z listy (jak menu w bibliotece) */
      const sg=$c('div',{className:'sg'}),tb=(v,x,i,ti)=>$c('button',{type:'button',title:ti,'aria-pressed':String(tryb===v),onclick:()=>ustawTryb(v)},ik(i),x);
      sg.setAttribute('role','group');sg.setAttribute('aria-label','Które gry pokazywać');
      sg.append(tb('w','Wszystkie','oko','Wszystkie gry, te z listy w ramkach'),tb('l','Tylko z listy','lista','Gry spoza listy znikają ze strony'));
      d.append(sg);
      const a=akcja(cxOk);if(a)d.append(a);
      if(lista.length&&!cxOk){
        const nv=$c('div',{className:'nv'});
        nv.append($c('button',{className:'ib',type:'button',title:'Poprzednia gra z listy',onclick:()=>skocz(-1)},ik('lewo')));
        if(idz>=0)nv.append($c('span',{textContent:`${Math.min(idz+1,lista.length)}/${lista.length}`}));
        nv.append($c('button',{className:'ib',type:'button',title:'Następna gra z listy',onclick:()=>skocz(1)},ik('prawo')));d.append(nv);
      }
    }
  }else if(on&&!L)d.append($c('button',{className:'a go',type:'button',onclick:()=>{menu=wkl=true;menuNowe=true;rysuj()}},ik('lista'),$c('span',{textContent:'Wklej listę z biblioteki'})));
  d.append($c('button',{className:'ib',type:'button',title:'Ustawienia','aria-expanded':String(menu),onclick:()=>{menu=!menu;menuNowe=menu;wkl=false;blLista='';rysuj()}},ik('zeb')));
  if(on&&L)d.append($c('button',{className:'ib',type:'button',title:zwin?'Rozwiń pasek':'Zwiń pasek',onclick:()=>{zwin=!zwin;GM_setValue('zwin',zwin);if(zwin)menu=false;rysuj()}},ik(zwin?'rozwin':'zwin')));
  w.push(d);pud.replaceChildren(...w);
}
/* przycisk albo stan doczytywania w trybie „Tylko z listy” */
function akcja(cxOk){
  if(tryb==='w')return null;
  const dwa=(t,m)=>$c('span',{},t,m?$c('small',{textContent:m}):'');
  const str_=n=>n+' '+(n===1?'strona':n%10>1&&n%10<5&&(n%100<12||n%100>14)?'strony':'stron');
  if(cx&&cx.stan==='laduje')return $c('div',{className:'a pr',role:'status'},ik('szukaj'),dwa('Szukam w całym sklepie…',cx.krok?(cx.pelne===false&&cx.krok[1]<cx.razem?`${cx.krok[0]} z ${cx.krok[1]} tytułów`:`${cx.razem} wyników`):'CeX'),$c('span',{style:'width:10px'}));
  if(cxOk)return $c('div',{className:'a ok',role:'status'},ik('ok'),dwa(cx.pelne?`Cały sklep: ${cx.razem} wyników`:`Szukano po tytułach z listy`,cx.pelne?'gry z listy są w panelu nad wynikami':`wśród ${cx.razem} wyników`));
  const cxBl=cx&&cx.stan==='blad'?'Wyszukiwarka CeX nie odpowiada, zbieram strona po stronie':'';
  if(dz&&dz.trwa){
    const cz=!!dz.czeka;
    return $c('div',{className:'a pr'+(cz?' cz':''),role:'status'},ik(cz?'uwaga':'strony'),
      dwa(cz?`Sklep zwolnił, czekam ${dz.czeka} s`:`Zbieram strony… ${dz.strony?'+'+dz.dodane:''}`,dz.strony?`przejrzane: ${str_(dz.strony+1)}`:'pierwsza strona'),
      $c('button',{className:'x',type:'button',title:'Zatrzymaj',onclick:dociagnij},ik('stop')));
  }
  if(dz&&dz.blad)return $c('div',{className:'a er',role:'alert'},ik('uwaga'),dwa(dz.blad,dz.strony?`+${dz.dodane} z ${str_(dz.strony)}, reszty brak`:'sklep nie oddał strony'),$c('button',{className:'x',type:'button',onclick:dociagnij,textContent:'Spróbuj jeszcze raz'}));
  if(dz&&dz.koniec)return $c('div',{className:'a ok',role:'status'},ik('ok'),dwa(`Wszystkie strony: +${dz.dodane}`,`przejrzane: ${str_(dz.strony+1)}`));
  if(dz)return $c('button',{className:'a go',type:'button',onclick:dociagnij},ik('strony'),dwa('Doczytaj dalej',`+${dz.dodane} z ${str_(dz.strony)}`));
  if(nastJest)return $c('button',{className:'a go',type:'button',onclick:dociagnij,title:'Gry z listy ze wszystkich następnych stron wyników trafią tutaj'},ik('strony'),dwa('Doczytaj wszystkie strony',cxBl||'gry z listy zbiorę tutaj'));
  return cxBl?$c('div',{className:'a er',role:'alert'},ik('uwaga'),dwa('Wyszukiwarka CeX nie odpowiada',cx.blad)):null;
}
/* ustawienia: nagłówek jak w bibliotece, przełączniki z podglądem wyglądu */
function panelUst(){
  const p=$c('div',{className:'pn'+(menuNowe?' an':''),role:'dialog','aria-label':'Ustawienia: Moja lista'});menuNowe=false;
  const data=L&&new Date(L.ts).toLocaleString('pl-PL',{day:'numeric',month:'long',hour:'2-digit',minute:'2-digit'});
  p.append($c('div',{className:'hd'},$c('h2',{textContent:'Moja lista w sklepach'}),
    L?$c('div',{className:'lc'},$c('b',{textContent:String(L.y)}),$c('span',{textContent:`${odm(L.y)} na liście`})):'',
    $c('p',{textContent:L?`Stan z ${data}. Zmieniłaś coś w bibliotece? Wystarczy ją otworzyć, a lista sama tu trafi.`:'Nie mam jeszcze Twojej listy. Otwórz bibliotekę albo wklej listę poniżej.'})));
  const kiedy=ts=>new Date(ts).toLocaleString('pl-PL',{day:'numeric',month:'long',hour:'2-digit',minute:'2-digit'}),
    bezKarty='Wtyczka nie zna jeszcze Twojej karty. Otwórz bibliotekę w przeglądarce, w której ją wczytałaś (lista gier na 3DS, na dole „Wczytaj kartę 3DS”).';
  const rw=(k,t,o,pr)=>$c('button',{className:'rw',type:'button',role:'switch','aria-checked':String(!!opt[k]),onclick:()=>{opt={...opt,[k]:opt[k]?0:1};GM_setValue('opt',opt);skanuj()}},
    $c('span',{className:'pr2 '+pr},pr==='a'?ik('strony'):''),$c('span',{className:'tx'},$c('b',{textContent:t}),$c('span',{textContent:o})),sw());
  p.append($c('div',{className:'sc'},$c('h3',{textContent:'Jak zaznaczać'}),
    rw('m','„Może” na żółto','Gry, przy których się wahasz, w żółtej ramce','m'),
    rw('n','Przygaszaj odrzucone','Gry, których nie chcesz, są wyblakłe','n'),
    rw('p','Pokazuj niepewne','Podobne tytuły do sprawdzenia: poprawki, inne wydania','p')),
    $c('div',{className:'sc'},$c('h3',{textContent:'Karta 3DS'}),
    rw('h','Ukrywaj gry, które masz na 3DS-ie',KI?`Także w innej wersji. Z „Tylko z listy” zostaną same brakujące gry. Karta: ${KI.n} ${odm(KI.n)}, wczytana ${kiedy(KI.ts)}`:bezKarty,'h'),
    rw('k','Zaznaczaj gry, które masz na 3DS-ie',KI?'W fioletowej ramce „Masz na karcie”, gdy ich nie ukrywasz':bezKarty,'k')),
    $c('div',{className:'sc'},$c('h3',{textContent:'Tylko z listy'}),
    rw('a','Doczytuj strony od razu','Po wejściu na wyniki zbiorę gry z listy ze wszystkich stron','a')));
  const bt=$c('div',{className:'bt'});
  if(wkl){
    p.append(taLista);if(blLista)p.append($c('div',{className:'bl',textContent:blLista}));
    bt.append($c('button',{className:'bn pri',type:'button',textContent:'Zapisz listę',onclick:()=>{try{const d=JSON.parse(taLista.value);if(d.v!==1||!Array.isArray(d.gry))throw 0;bierzKarte(d);GM_setValue('lista',taLista.value.trim());taLista.value='';wkl=false;blLista='';wczytaj();usunDociag();skanuj()}catch(e){blLista='To nie wygląda na listę z biblioteki. Skopiuj ją jeszcze raz przyciskiem „Kopiuj listę do wtyczki”.';poz='';rysuj()}}}),
      $c('button',{className:'bn',type:'button',textContent:'Anuluj',onclick:()=>{wkl=false;blLista='';rysuj()}}));
    setTimeout(()=>taLista.focus(),0);
  }else bt.append($c('button',{className:'bn',type:'button',onclick:()=>{wkl=true;rysuj()}},ik('lista'),'Wklej listę ręcznie'));
  bt.append($c('button',{className:'bn ln',type:'button',textContent:'Ukryj pasek na tej stronie',onclick:()=>{strona('u')}}));
  p.append(bt,$c('div',{className:'ft'},$c('kbd',{textContent:'Alt'}),'+',$c('kbd',{textContent:'Shift'}),'+',$c('kbd',{textContent:'G'}),$c('span',{textContent:'włącza i wyłącza, także gdy pasek jest ukryty'})));
  return p;
}
function skocz(d){lista=lista.filter(e=>e.isConnected);if(!lista.length)return;idz=(idz+d+lista.length*2+(idz<0&&d<0?1:0))%lista.length;const e=lista[idz];e.scrollIntoView({block:'center',behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'auto':'smooth'});e.classList.add('gzl-tu');setTimeout(()=>e.classList.remove('gzl-tu'),1100);rysuj()}
function wlacz(v){on=v;GM_setValue('on',v);idz=-1;skanuj()}
function ustawTryb(v){const b=tryb;tryb=trybOk(v);GM_setValue('tryb',tryb);if(tryb!==b){usunDociag();if(cx){cexStop();cx=null;cxPoz=''}}idz=-1;skanuj()}
function strona(v){str={...GM_getValue('strony',{})};if(v)str[host]=v;else delete str[host];GM_setValue('strony',str);menu=false;poz='';skanuj()}
GM_registerMenuCommand('Włącz lub wyłącz zaznaczanie gier (Alt+Shift+G)',()=>recznie());
GM_registerMenuCommand('Pokazuj wszystkie gry albo tylko z listy',()=>ustawTryb(tryb==='l'?'w':'l'));
GM_registerMenuCommand('Ukrywaj gry, które masz na 3DS-ie (włącz/wyłącz)',()=>{opt={...opt,h:opt.h?0:1};GM_setValue('opt',opt);skanuj()});
GM_registerMenuCommand('Pokaż pasek na tej stronie',()=>strona('t'));
GM_registerMenuCommand('Ukryj pasek na tej stronie',()=>strona('u'));
/* Alt+Shift+G: na stronie z ukrytym paskiem najpierw go przywraca, dopiero potem włącza i wyłącza zaznaczanie */
function recznie(){const ukryty=str[host]==='u';if(ukryty||!on&&!jest){str={...str,[host]:'t'};GM_setValue('strony',str)}if(ukryty&&on){poz='';skanuj();return}wlacz(!on)}
addEventListener('keydown',e=>{if(e.isTrusted===false)return;if(e.altKey&&e.shiftKey&&!e.ctrlKey&&!e.metaKey&&e.code==='KeyG'){e.preventDefault();recznie()}},true);
GM_addValueChangeListener('on',(k,a,b,z)=>{if(z&&on!==!!b){on=!!b;skanuj()}});
GM_addValueChangeListener('opt',(k,a,b,z)=>{if(z){opt=Object.assign({},OPT0,b);skanuj()}});
GM_addValueChangeListener('karta',(k,a,b,z)=>{if(z){wczytaj();poz='';skanuj()}});
GM_addValueChangeListener('tryb',(k,a,b,z)=>{const v=trybOk(b);if(z&&tryb!==v){tryb=v;usunDociag();if(cx){cexStop();cx=null;cxPoz=''}skanuj()}});
GM_addValueChangeListener('lista',(k,a,b,z)=>{if(z){wczytaj();poz='';usunDociag();skanuj()}});

/* Sklepy doładowują wyniki przy przewijaniu, więc strona jest sprawdzana po każdej zmianie */
let cz=0,pier=0;
const pozniej=()=>{const t=Date.now();if(!cz)pier=t;clearTimeout(cz);cz=setTimeout(()=>{cz=0;skanuj()},t-pier>900?0:220)};
wczytaj();skanuj();
// lista z Dysku: przy wejściu na rozpoznany sklep, najwyżej co 15 minut (zmiana przychodzi przez GM_addValueChangeListener)
setTimeout(()=>{if(on&&jest)zDysku(false)},1500);
new MutationObserver(z=>{if(z.some(m=>m.target!==styl&&!(m.target.closest&&m.target.closest('style,script'))))pozniej()}).observe(document.documentElement,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:['src','alt','title','href']});
addEventListener('load',pozniej);addEventListener('resize',pozniej);
/* sklepy zmieniają adres wyników bez przeładowania (filtry, kategorie); wtedy też sprawdzam stronę od nowa */
let ostAdr=location.href;setInterval(()=>{if(location.href!==ostAdr){ostAdr=location.href;pozniej()}},800);
})();
