const navbar=document.getElementById('navbar');
window.addEventListener('scroll',()=>navbar.classList.toggle('scrolled',window.scrollY>60));
const hamburger=document.getElementById('hamburger');
const mobileMenu=document.getElementById('mobile-menu');
// ── NEWS IMAGES: never crop away what matters ──
// The frame follows the photo's own shape on mobile (between 4:5 and 16:9).
// A photo that still doesn't fit is shown whole over a blurred copy of itself,
// so schedules keep every day and portraits keep the face.
var mgFitMediaList=[];
function mgFitMedia(img){
  if(!img||img.classList.contains('news-card-img-fallback')||img.classList.contains('nt-fallback'))return;
  var frame=img.parentElement;
  function run(){
    if(!img.naturalWidth)return;
    var r=img.naturalWidth/img.naturalHeight;
    var mobile=window.matchMedia('(max-width:768px)').matches;
    frame.style.aspectRatio='';
    var fr=mobile?Math.min(16/9,Math.max(4/5,r)):(frame.offsetWidth/frame.offsetHeight||4/3);
    if(mobile)frame.style.aspectRatio=String(fr);
    if(Math.abs(r-fr)/fr>0.04){frame.classList.add('media-contain');frame.style.setProperty('--media-img','url("'+img.currentSrc.replace(/"/g,'%22')+'")');}
    else frame.classList.remove('media-contain');
  }
  mgFitMediaList.push(run);
  if(img.complete)run();else img.addEventListener('load',run);
}
window.matchMedia('(max-width:768px)').addEventListener('change',function(){mgFitMediaList.forEach(function(f){f();});});

function closeMobile(){hamburger.classList.remove('open');mobileMenu.classList.remove('active');document.body.style.overflow='';}
hamburger.addEventListener('click',()=>{hamburger.classList.toggle('open');mobileMenu.classList.toggle('active');document.body.style.overflow=mobileMenu.classList.contains('active')?'hidden':''});
document.getElementById('mobile-close').addEventListener('click',closeMobile);
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&mobileMenu.classList.contains('active'))closeMobile();});
document.querySelectorAll('.mobile-link').forEach(l=>l.addEventListener('click',e=>{
  const href=l.getAttribute('href');
  const isSamePageAnchor=!!href&&href.charAt(0)==='#';
  const reduce=window.matchMedia('(prefers-reduced-motion:reduce)').matches;
  if(reduce){closeMobile();if(!isSamePageAnchor&&href){location.href=href;}return;}
  e.preventDefault();
  document.querySelectorAll('.mobile-link.is-tapped').forEach(x=>x.classList.remove('is-tapped'));
  l.classList.add('is-tapped');
  setTimeout(()=>{closeMobile();l.classList.remove('is-tapped');if(href){if(isSamePageAnchor){location.hash=href;}else{location.href=href;}}},240);
}));
const modal=document.getElementById('modal');
let lastFocusedBeforeModal=null;
// Preselect the class the visitor clicked "Boka provpass" under. A trigger
// carries data-pass="<option i18n key>"; data-pass="dropin" reads the active
// drop-in tab. Generic triggers reset the select to its placeholder.
const DROPIN_PASS=['modal_opt3','modal_opt4','modal_opt9'];
function preselectPass(trigger){
  const select=document.getElementById('modal-select');
  if(!select)return false;
  let key=trigger&&trigger.dataset?trigger.dataset.pass:'';
  if(key==='dropin'){
    const tabs=Array.prototype.slice.call(document.querySelectorAll('#dropinTabs .dropin-tab'));
    const i=tabs.findIndex(t=>t.classList.contains('active'));
    key=DROPIN_PASS[i>=0?i:0];
  }
  const opt=key?select.querySelector('option[data-i18n="'+key+'"]'):null;
  if(opt){select.value=opt.value||opt.textContent;opt.selected=true;return true;}
  select.selectedIndex=0;return false;
}
function openModal(trigger){
  const oldTag=document.getElementById('modal-kampanj');if(oldTag)oldTag.remove();
  const sub=modal.querySelector('.modal-sub');
  if(sub&&typeof translations!=='undefined'&&translations[currentLang]&&translations[currentLang].modal_sub)sub.textContent=translations[currentLang].modal_sub;
  preselectPass(trigger instanceof Element?trigger:null);
  lastFocusedBeforeModal=document.activeElement;
  modal.classList.add('active');document.body.style.overflow='hidden';
  const firstField=modal.querySelector('input,select,button');
  if(firstField)firstField.focus();
}
function closeModal(){
  modal.classList.remove('active');document.body.style.overflow='';
  if(lastFocusedBeforeModal&&lastFocusedBeforeModal.focus)lastFocusedBeforeModal.focus();
}
document.querySelectorAll('.finder-btn-route').forEach(btn=>{
  btn.addEventListener('click',()=>{
    const route=btn.dataset.route;
    if(!route)return;
    if(route.charAt(0)==='#'){
      const target=document.getElementById(route.slice(1));
      if(target)target.scrollIntoView({behavior:'smooth',block:'start'});
    }else{
      location.href=route;
    }
  });
});

document.querySelectorAll('.finder-btn:not(.finder-btn-route)').forEach(btn=>{
  btn.addEventListener('click',()=>{
    document.querySelectorAll('.finder-btn').forEach(b=>b.classList.remove('active'));
    btn.classList.add('active');
    const classIndex=btn.dataset.classIndex;
    if(classIndex!==undefined&&classIndex!==''){
      const item=document.getElementById('tl-'+classIndex);
      if(item){
        item.scrollIntoView({behavior:'smooth',block:'center'});
        const card=item.querySelector('.timeline-card')||item;
        card.classList.add('timeline-highlight');
        setTimeout(()=>{card.classList.remove('timeline-highlight');},1600);
      }
    }
  });
});
document.querySelectorAll('.open-modal').forEach(b=>b.addEventListener('click',()=>openModal(b)));
window.addEventListener('load',()=>{if(location.hash==='#boka'&&modal)openModal();});

// ── GYMBOT: sticky quick-help widget ──
// Set to true and add schedule-fallback.jpg (or .pdf, adjust the src below) to show
// a manually-updated schedule image/PDF instead of the live calendar feed —
// useful if the GymControl/ICS feed ever breaks or needs a temporary override.
const SCHEDULE_FALLBACK_ACTIVE=false;
const SCHEDULE_FALLBACK_SRC='schedule-fallback.jpg';

try{(function(){
  const root=document.getElementById('gymbot');
  const toggle=document.getElementById('gymbotToggle');
  const closeBtn=document.getElementById('gymbotClose');
  const panel=document.getElementById('gymbotPanel');
  const body=document.getElementById('gymbotBody');
  const greeting=document.getElementById('gymbotGreeting');
  if(!root||!toggle||!panel||!body)return;

  function lang(){return document.documentElement.getAttribute('lang')==='en'?'en':'sv';}

  // ── Live offer (Sanity) ──
  const SANITY_PROJECT_ID='9hvgh1q1', SANITY_DATASET='production';
  // Every offer that is live right now (within its start/end dates) is shown. With more than one,
  // the top banner rotates between them and the popup gets a switcher. activeOffer is always the
  // one currently shown, so the popup, prefilled SMS and campaign tag follow whichever is on screen.
  let activeOffer=null, allOffers=[], offerIdx=0, offerTimer=null;
  function fetchActiveOffer(){
    const q=encodeURIComponent('*[_type=="offer"&&(!defined(startDate)||startDate<=now())&&(!defined(endDate)||endDate>=now())]|order(_createdAt desc){bannerText,detailText,bannerText_en,detailText_en,shortTitle,shortTitle_en,"imageUrl":mainImage.asset->url,"imageAlt":mainImage.alt}');
    return fetch('https://'+SANITY_PROJECT_ID+'.apicdn.sanity.io/v2024-01-01/data/query/'+SANITY_DATASET+'?query='+q)
      .then(r=>r.json())
      .then(d=>{
        allOffers=((d&&d.result)||[]).filter(o=>o&&o.bannerText);
        offerIdx=0; activeOffer=allOffers[0]||null;
        renderOfferBanner(); startOfferRotation();
      })
      .catch(()=>{});
  }
  function showOffer(i){
    if(!allOffers.length)return;
    offerIdx=(i+allOffers.length)%allOffers.length;
    activeOffer=allOffers[offerIdx];
  }
  function startOfferRotation(){
    clearInterval(offerTimer);
    if(allOffers.length<2)return;
    if(window.matchMedia&&window.matchMedia('(prefers-reduced-motion:reduce)').matches)return;
    offerTimer=setInterval(()=>{
      const el=document.getElementById('offerBanner');
      if(!el||document.hidden||el.matches(':hover')||el.contains(document.activeElement)||document.getElementById('offerModalOverlay'))return;
      el.classList.add('is-switching');
      setTimeout(()=>{ showOffer(offerIdx+1); renderOfferBanner(); el.classList.remove('is-switching'); sweepOfferBanner(el); },250);
    },6000);
  }
  // English visitors get the _en fields when the gym has filled them in, else the Swedish text.
  function offerTitle(){ return (lang()==='en'&&activeOffer.bannerText_en)||activeOffer.bannerText; }
  function offerDetail(){ return (lang()==='en'&&activeOffer.detailText_en)||activeOffer.detailText||offerTitle(); }
  // Short banner line: the optional "Kort titel" (shortTitle / shortTitle_en) when the gym has
  // written one, otherwise the existing banner text. The full title and conditions always show
  // in the popup that opens on click.
  function offerShort(){
    const o=activeOffer, en=lang()==='en';
    return (en&&o.shortTitle_en)||(en&&o.bannerText_en)||o.shortTitle||o.bannerText;
  }
  // Re-render the banner when the visitor switches language.
  new MutationObserver(()=>{ if(activeOffer)renderOfferBanner(); }).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
  function mergeTranslationOverrides(map){
    if(typeof translations==='undefined')return;
    let changed=false;
    Object.keys(map).forEach(key=>{
      const val=map[key];
      if(!val)return;
      translations.sv[key]=val;
      translations.en[key]=val;
      changed=true;
    });
    if(changed&&typeof applyTranslations==='function')applyTranslations();
  }
  function mergeTranslationOverridesLang(map){
    if(typeof translations==='undefined')return;
    let changed=false;
    Object.keys(map).forEach(key=>{
      const pair=map[key];
      if(pair.sv){translations.sv[key]=pair.sv;changed=true;}
      if(pair.en){translations.en[key]=pair.en;changed=true;}
    });
    if(changed&&typeof applyTranslations==='function')applyTranslations();
  }
  function fetchPricing(){
    const q=encodeURIComponent('*[_type=="pricing"][0]');
    fetch('https://'+SANITY_PROJECT_ID+'.apicdn.sanity.io/v2024-01-01/data/query/'+SANITY_DATASET+'?query='+q)
      .then(r=>r.json())
      .then(d=>{
        const p=d&&d.result;
        if(!p)return;
        const map={};
        Object.keys(p).forEach(key=>{ if(!key.startsWith('_')&&p[key])map[key]=p[key]; });
        mergeTranslationOverrides(map);
      })
      .catch(()=>{});
  }
  function fetchClasses(){
    const classIds=['class1','class2','class3','class4','class6','class7'];
    const projFields=classIds.map(id=>id+'_title_sv,'+id+'_title_en,'+id+'_text_sv,'+id+'_text_en,"'+id+'_imageUrl":'+id+'_image.asset->url').join(',');
    const q=encodeURIComponent('*[_type=="classContent"][0]{'+projFields+'}');
    fetch('https://'+SANITY_PROJECT_ID+'.apicdn.sanity.io/v2024-01-01/data/query/'+SANITY_DATASET+'?query='+q)
      .then(r=>r.json())
      .then(d=>{
        const c=d&&d.result;
        if(!c)return;
        const map={};
        Object.keys(c).forEach(key=>{
          if(key.endsWith('_imageUrl')){
            if(!c[key])return;
            const imgEl=document.getElementById(key.replace('_imageUrl','_img'));
            if(imgEl&&safeUrl(c[key]))imgEl.src=safeUrl(c[key]);
            return;
          }
          const m=key.match(/^(.+)_(sv|en)$/);
          if(!m)return;
          const baseKey=m[1],lang=m[2];
          if(!map[baseKey])map[baseKey]={};
          if(c[key])map[baseKey][lang]=c[key];
        });
        mergeTranslationOverridesLang(map);
      })
      .catch(()=>{});
  }
  // One slow teal sweep across the bar; restarts cleanly if called again.
  function sweepOfferBanner(el){
    if(!el||(window.matchMedia&&window.matchMedia('(prefers-reduced-motion:reduce)').matches))return;
    el.classList.remove('is-sweeping'); void el.offsetWidth; el.classList.add('is-sweeping');
  }
  function syncOfferBannerHeight(){
    const el=document.getElementById('offerBanner');
    document.documentElement.style.setProperty('--banner-h', el ? el.offsetHeight+'px' : '0px');
  }
  function offerBannerHtml(){
    const n=allOffers.length;
    const count=n>1?'<span class="offer-banner-count" aria-label="'+(lang()==='en'?'Offer ':'Erbjudande ')+(offerIdx+1)+' / '+n+'">'+allOffers.map((o,i)=>'<i'+(i===offerIdx?' class="on"':'')+'></i>').join('')+'</span>':'';
    return '<span class="offer-banner-text">'+esc(offerShort())+'</span><span class="offer-banner-arrow" aria-hidden="true">&rarr;</span>'+count;
  }
  // With several offers, size the banner for the tallest one so the page never jumps when it rotates.
  function lockOfferBannerHeight(el){
    el.style.minHeight='';
    if(allOffers.length<2)return;
    const keep=offerIdx, cur=el.innerHTML; let max=0;
    allOffers.forEach((o,i)=>{ showOffer(i); el.innerHTML=offerBannerHtml(); max=Math.max(max,el.offsetHeight); });
    showOffer(keep); el.innerHTML=cur;
    el.style.minHeight=max+'px';
  }
  window.addEventListener('resize',()=>{ const el=document.getElementById('offerBanner'); if(el&&allOffers.length>1){ lockOfferBannerHeight(el); syncOfferBannerHeight(); } });
  function renderOfferBanner(){
    let el=document.getElementById('offerBanner');
    if(!activeOffer||!activeOffer.bannerText){
      if(el)el.remove();
      syncOfferBannerHeight();
      return;
    }
    if(!el){
      el=document.createElement('div');
      el.id='offerBanner';
      el.className='offer-banner';
      el.setAttribute('role','button');
      el.setAttribute('tabindex','0');
      document.body.insertBefore(el, document.body.firstChild);
      el.addEventListener('click',openOfferModal);
      el.addEventListener('animationend',()=>el.classList.remove('is-sweeping'));
      setTimeout(()=>sweepOfferBanner(el),500);
      el.addEventListener('keydown',e=>{ if(e.key==='Enter'||e.key===' '){ e.preventDefault(); openOfferModal(); } });
      window.addEventListener('resize',syncOfferBannerHeight);
    }
    el.innerHTML=offerBannerHtml();
    el.setAttribute('aria-label',offerShort()+(lang()==='en'?'. Show the full offer':'. Visa hela erbjudandet'));
    el.title=offerTitle();
    lockOfferBannerHeight(el);
    syncOfferBannerHeight();
    window.addEventListener('load',syncOfferBannerHeight);
  }

  // ── Offer popup modal ──
  function openOfferModal(){
    if(!activeOffer)return;
    const old=document.getElementById('offerModalOverlay'); if(old)old.remove();
    document.removeEventListener('keydown',offerModalEscHandler);
    const detail=offerDetail();
    const overlay=document.createElement('div');
    overlay.id='offerModalOverlay';
    overlay.className='offer-modal-overlay';
    const n=allOffers.length, en=lang()==='en';
    const navHtml=n>1?'<div class="offer-modal-nav"><button type="button" data-offer-step="-1" aria-label="'+(en?'Previous offer':'Föregående erbjudande')+'">&larr;</button><span>'+(en?'Offer ':'Erbjudande ')+(offerIdx+1)+' '+(en?'of':'av')+' '+n+'</span><button type="button" data-offer-step="1" aria-label="'+(en?'Next offer':'Nästa erbjudande')+'">&rarr;</button></div>':'';
    const offerImg=safeUrl(activeOffer.imageUrl);
    const imgHtml=offerImg?'<img class="offer-modal-image" src="'+esc(offerImg)+'" alt="'+esc(activeOffer.imageAlt||'')+'">':'';
    overlay.innerHTML='<div class="offer-modal" role="dialog" aria-modal="true" aria-labelledby="offerModalTitle">'+
      '<button class="offer-modal-close" aria-label="'+(lang()==='en'?'Close':'Stäng')+'">&times;</button>'+
      imgHtml+
      '<div class="offer-modal-body">'+navHtml+'<h3 id="offerModalTitle">'+esc(offerTitle())+'</h3><p>'+esc(detail)+'</p>'+
      offerCtaHtml()+'</div></div>';
    document.body.appendChild(overlay);
    if(old)overlay.classList.add('open','no-anim'); else requestAnimationFrame(()=>overlay.classList.add('open'));
    overlay.querySelectorAll('[data-offer-step]').forEach(b=>b.addEventListener('click',()=>{
      showOffer(offerIdx+Number(b.dataset.offerStep)); renderOfferBanner(); openOfferModal();
      const again=document.querySelector('#offerModalOverlay [data-offer-step="'+b.dataset.offerStep+'"]'); if(again)again.focus();
    }));
    overlay.querySelectorAll('[data-offer-form]').forEach(b=>b.addEventListener('click',e=>{e.preventDefault();openOfferForm();}));
    overlay.addEventListener('click',e=>{ if(e.target===overlay)closeOfferModal(); });
    overlay.querySelector('.offer-modal-close').addEventListener('click',closeOfferModal);
    document.addEventListener('keydown',offerModalEscHandler);
  }
  // Campaign CTA. On phones: a prefilled SMS, so the visitor only has to press send.
  // On computers (where sms: links usually do nothing): the trial form, tagged with the
  // campaign so the gym can see which offer the lead came from. Both show the other route too.
  const OFFER_SMS_NUMBER='+46709427280';
  function offerSmsHref(){
    const askAge=/ålder|\bage\b/i.test((activeOffer.detailText||'')+' '+(activeOffer.detailText_en||''));
    const body=lang()==='en'
      ? 'Hi! I would like to book a free trial class. I saw this offer on your website: '+offerTitle()+'\nMy name is: '+(askAge?'\nMy age: ':'')
      : 'Hej! Jag vill boka en gratis provträning. Jag såg erbjudandet på hemsidan: '+offerTitle()+'\nMitt namn är: '+(askAge?'\nMin ålder: ':'');
    return 'sms:'+OFFER_SMS_NUMBER+'?&body='+encodeURIComponent(body);
  }
  function isTouchPhone(){
    return window.matchMedia&&window.matchMedia('(pointer:coarse)').matches&&window.innerWidth<1024;
  }
  function offerCtaHtml(){
    const en=lang()==='en';
    const hasForm=!!document.getElementById('booking-form');
    if(isTouchPhone()||!hasForm){
      return '<a href="'+esc(offerSmsHref())+'" class="offer-modal-cta">'+(en?'TEXT US, MESSAGE IS READY':'SMS:A OSS, TEXTEN ÄR KLAR')+'</a>'+
        '<p class="offer-modal-alt">'+(en?'We have written the message for you, just add your name and press send.':'Vi har skrivit meddelandet åt dig, fyll i ditt namn och tryck skicka.')+
        (hasForm?(en?' Prefer email? <a href="#" data-offer-form>Book via form</a>':' Hellre mejl? <a href="#" data-offer-form>Boka via formulär</a>'):'')+'</p>';
    }
    return '<a href="#" class="offer-modal-cta" data-offer-form>'+(en?'BOOK A FREE TRIAL CLASS':'BOKA GRATIS PROVTRÄNING')+'</a>'+
      '<p class="offer-modal-alt">'+(en?'Takes 30 seconds, we reply within 24 hours. Prefer SMS? Text ':'Tar 30 sekunder, vi återkommer inom 24 timmar. Hellre SMS? Skicka till ')+'<a href="'+esc(offerSmsHref())+'">070 942 72 80</a></p>';
  }
  function openOfferForm(){
    const text=(activeOffer.bannerText||'')+' '+(activeOffer.detailText||'');
    const trigger=document.createElement('span');
    if(/morgon|lunch/i.test(text))trigger.dataset.pass='modal_opt9';
    closeOfferModal();
    openModal(trigger);
    const sub=modal.querySelector('.modal-sub');
    if(sub)sub.textContent=lang()==='en'
      ? 'Free trial class for the offer: '+offerTitle()+'. We will get back to you within 24 hours.'
      : 'Gratis provträning för erbjudandet: '+offerTitle()+'. Vi återkommer inom 24 timmar.';
    const form=document.getElementById('booking-form');
    if(!form)return;
    const tag=document.createElement('input');
    tag.type='hidden';tag.name='kampanj';tag.id='modal-kampanj';tag.value=activeOffer.bannerText||'';
    form.appendChild(tag);
  }
  function offerModalEscHandler(e){ if(e.key==='Escape')closeOfferModal(); }
  function closeOfferModal(){
    const overlay=document.getElementById('offerModalOverlay');
    if(!overlay)return;
    overlay.classList.remove('open');
    document.removeEventListener('keydown',offerModalEscHandler);
    setTimeout(()=>overlay.remove(),200);
  }
  fetchActiveOffer();
  fetchPricing();
  fetchClasses();
  fetchPageContent('siteHero', ['hero_eyebrow','hero_everybody','hero_desc','hero_corp_link'], ['hero_image']);
  // fetchHeroVideo(); // disabled: hero now uses the optimised desktop + mobile files in the repo
  fetchPageContent('siteFAQ', ['faq_q1','faq_q2','faq_q4','faq_q5','faq_q6','faq_q7','faq_q8','faq_a2','faq_a6','faq_a7','faq_a8'], []);
  fetchPageContent('siteContact', ['contact_h2','contact_sub','contact_hours','contact_address','contact_phone_display'], []);
  fetchPageContent('siteFooter', ['footer_sub'], []);
  fetchPageContent('siteCorporate', ['corp_h2','corp_p1','corp_p2','corp_f1_title','corp_f1_text','corp_f2_title','corp_f2_text','corp_f4_title','corp_f4_text','corp_f5_title','corp_f5_text'], ['corp_image']);
  fetchPageContent('siteJunior', ['kids_h2','kids_p1','kids_p1_niva1','kids_p1_niva2','kids_p1_equip','kids_junior1_p1','kids_junior2_p1'], ['junior_image']);
  function fetchHeroVideo(){
    const q=encodeURIComponent('*[_type=="siteHero"][0]{"videoUrl":hero_video.asset->url}');
    fetch('https://'+SANITY_PROJECT_ID+'.apicdn.sanity.io/v2024-01-01/data/query/'+SANITY_DATASET+'?query='+q)
      .then(r=>r.json())
      .then(d=>{
        const url=d&&d.result&&d.result.videoUrl;
        if(!url)return;
        const videoEl=document.getElementById('hero_video');
        const imgEl=document.getElementById('hero_image');
        if(!videoEl)return;
        videoEl.src=url;
        videoEl.style.display='block';
        if(imgEl)imgEl.style.display='none';
      })
      .catch(()=>{});
  }
  fetchPageContent('siteAbout', ['about_label','about_h2','about_tagline','about_p1','about_p2','about_p3'], ['about_image']);
  function fetchPageContent(docType, textKeys, imageKeys){
    const textFields=textKeys.map(k=>k+'_sv,'+k+'_en').join(',');
    const imageFields=(imageKeys||[]).map(k=>'"'+k+'Url":'+k+'.asset->url').join(',');
    const proj=[textFields,imageFields].filter(Boolean).join(',');
    const q=encodeURIComponent('*[_type=="'+docType+'"][0]{'+proj+'}');
    fetch('https://'+SANITY_PROJECT_ID+'.apicdn.sanity.io/v2024-01-01/data/query/'+SANITY_DATASET+'?query='+q)
      .then(r=>r.json())
      .then(d=>{
        const c=d&&d.result;
        if(!c)return;
        const map={};
        Object.keys(c).forEach(key=>{
          if(key.endsWith('Url')){
            if(!c[key])return;
            const el=document.getElementById(key.replace('Url',''));
            if(el&&safeUrl(c[key]))el.src=safeUrl(c[key]);
            return;
          }
          const m=key.match(/^(.+)_(sv|en)$/);
          if(!m)return;
          const baseKey=m[1],lang=m[2];
          if(!map[baseKey])map[baseKey]={};
          if(c[key])map[baseKey][lang]=c[key];
        });
        mergeTranslationOverridesLang(map);
      })
      .catch(()=>{});
  }

  const COPY={
    sv:{
      menu:[
        {key:'trial',label:'Boka provpass'},
        {key:'offers',label:'Erbjudanden'},
        {key:'pricing',label:'Priser och medlemskap'},
        {key:'schedule',label:'Schema'},
        {key:'question',label:'Övrig fråga'},
        {key:'lang',label:'🇬🇧 Switch to English'}
      ],
      greeting:'Snabbhjälp',
      back:'Gå tillbaks',
      offers_title:'Gratis provträning',
      offers_intro:'Under vecka 34 och 35 tränar du gratis hos oss.',
      offers_list:[
        'Vuxna — mån 12.00, 17.00, 19.20',
        'Vuxna — tis kl. 17.40',
        'Vuxna — ons 12.00, 19.20',
        'Vuxna — fre 12.00, 18.00',
        'Vuxna — sön 11.00, 13.00',
        'Juniorer (v.35) — tis & tors 16.40',
        'Barn (v.34) — ons & fre 17.00'
      ],
      offers_note:'Boka din plats: skicka SMS till 070-942 72 80 med namn och ålder.',
      offers_cta:'SMS:a oss',
      contact_cta:'Kontakta oss',
      pricing_title:'Priser och medlemskap',
      pricing_plans:[
        {name:'Autogiro 12 mån',price:'649 kr / mån',note:'Bäst värde · 12 mån bindning'},
        {name:'Autogiro 6 mån',price:'699 kr / mån',note:'Flexibelt · 6 mån bindning'},
        {name:'Junior 13–17 år',price:'599 kr / mån',note:'Rabatterat för ungdomar'}
      ],
      pricing_cta:'Bli medlem →',
      question_title:'Övrig fråga',
      question_intro:'Hittade du inte svaret du sökte? Skicka din fråga direkt så återkommer vi.',
      question_name:'Ditt namn',
      question_email:'E-postadress',
      question_msg:'Din fråga',
      question_submit:'Skicka fråga',
      question_sending:'Skickar...',
      question_sent:'Skickat! Vi hör av oss snart.',
      question_error:'Något gick fel. Försök igen eller maila oss direkt.',
      question_unset:'Formuläret är inte klart ännu. Maila oss direkt.',
      schedule_title:'Schema',
      schedule_text:'Se hela veckoschemat, eller prenumerera på det så uppdateras det automatiskt i din kalender.',
      schedule_cta:'Se schemat',
      schedule_note:'Schemat visas tillfälligt som bild — kontakta oss om något inte stämmer.',
      class_one:'pass',
      class_many:'pass',
      today_label:'Idag',
      today_none:'Inga fler pass idag',
      upcoming_label:'Nästa pass',
      day_short:{'Måndag':'MÅN','Tisdag':'TIS','Onsdag':'ONS','Torsdag':'TOR','Fredag':'FRE','Lördag':'LÖR','Söndag':'SÖN'}
    },
    en:{
      menu:[
        {key:'trial',label:'Book trial class'},
        {key:'offers',label:'Offers'},
        {key:'pricing',label:'Pricing & memberships'},
        {key:'schedule',label:'Schedule'},
        {key:'question',label:'Other question'},
        {key:'lang',label:'🇸🇪 Byt till svenska'}
      ],
      greeting:'Quick help',
      back:'Go back',
      offers_title:'Free trial week',
      offers_intro:'During weeks 34 and 35 you can train with us for free.',
      offers_list:[
        'Adults — Mon 12:00, 17:00, 19:20',
        'Adults — Tue 17:40',
        'Adults — Wed 12:00, 19:20',
        'Adults — Fri 12:00, 18:00',
        'Adults — Sun 11:00, 13:00',
        'Juniors (wk 35) — Tue & Thu 16:40',
        'Kids (wk 34) — Wed & Fri 17:00'
      ],
      offers_note:'To book your spot, text 070-942 72 80 with your name and age.',
      offers_cta:'Text us',
      contact_cta:'Contact us',
      pricing_title:'Pricing & memberships',
      pricing_plans:[
        {name:'Direct debit 12 mo',price:'649 SEK / mo',note:'Best value · 12-month commitment'},
        {name:'Direct debit 6 mo',price:'699 SEK / mo',note:'Flexible · 6-month commitment'},
        {name:'Junior 13–17 yrs',price:'599 SEK / mo',note:'Discounted for young athletes'}
      ],
      pricing_cta:'Join now →',
      question_title:'Other question',
      question_intro:"Couldn't find what you were looking for? Send your question directly and we'll get back to you.",
      question_name:'Your name',
      question_email:'Email address',
      question_msg:'Your question',
      question_submit:'Send question',
      question_sending:'Sending...',
      question_sent:"Sent! We'll be in touch soon.",
      question_error:'Something went wrong. Try again or email us directly.',
      question_unset:'The form is not set up yet. Please email us directly.',
      schedule_title:'Schedule',
      schedule_text:'See the full weekly schedule, or subscribe so it updates automatically in your calendar.',
      schedule_cta:'View schedule',
      schedule_note:'The schedule is temporarily shown as an image — contact us if anything looks off.',
      class_one:'class',
      class_many:'classes',
      today_label:'Today',
      today_none:'No more classes today',
      upcoming_label:'Coming up',
      day_short:{'Måndag':'MON','Tisdag':'TUE','Onsdag':'WED','Torsdag':'THU','Fredag':'FRI','Lördag':'SAT','Söndag':'SUN'}
    }
  };

  function renderMenu(){
    const t=COPY[lang()];
    if(greeting)greeting.textContent=t.greeting;
    body.innerHTML='<div class="gymbot-menu"></div>';
    const menu=body.querySelector('.gymbot-menu');
    t.menu.forEach(item=>{
      const btn=document.createElement('button');
      btn.type='button';btn.className='gymbot-pill';btn.textContent=item.label;
      btn.addEventListener('click',()=>{
        if(item.key==='trial'){ closePanel(); openModal(); return; }
        if(item.key==='lang'){
          if(typeof toggleLang==='function')toggleLang();
          if(typeof syncLangToggle==='function')syncLangToggle();
          renderMenu();
          return;
        }
        renderScreen(item.key);
      });
      menu.appendChild(btn);
    });
  }

  function backBtn(){
    const t=COPY[lang()];
    const b=document.createElement('button');
    b.type='button';b.className='gymbot-back';
    b.innerHTML='&larr; '+t.back;
    b.addEventListener('click',renderMenu);
    return b;
  }

  function closePanel(){root.classList.remove('open');toggle.setAttribute('aria-expanded','false');}
  // Homepage, mobile: keep the launcher out of the way while any part of the hero is on screen,
  // show it once the hero has scrolled out, hide it again on the way back up. The hero element
  // itself is the trigger, so it works for every phone height. Never hides an open panel.
  (function(){
    const hero=document.getElementById('hero');
    if(!hero||!('IntersectionObserver' in window))return;
    const mq=window.matchMedia('(max-width:768px)');
    let heroInView=true;
    function apply(){ root.classList.toggle('gymbot--hero-hidden', mq.matches&&heroInView&&!root.classList.contains('open')); }
    new IntersectionObserver(es=>{ heroInView=es[es.length-1].isIntersecting; apply(); },{threshold:0}).observe(hero);
    new MutationObserver(apply).observe(root,{attributes:true,attributeFilter:['class']});
    mq.addEventListener?mq.addEventListener('change',apply):mq.addListener(apply);
    apply();
  })();

  function renderScreen(key){
    const t=COPY[lang()];
    body.innerHTML='';
    body.appendChild(backBtn());

    if(key==='offers'){
      if(allOffers.length){
        const keep=offerIdx;
        allOffers.forEach((o,i)=>{
          showOffer(i);
          body.insertAdjacentHTML('beforeend','<div class="gymbot-screen-title">'+esc(offerTitle())+'</div><p class="gymbot-screen-text">'+esc(offerDetail())+'</p><div class="gymbot-screen-actions"><a href="'+esc(offerSmsHref())+'" class="gymbot-cta">'+t.offers_cta+'</a></div>');
        });
        showOffer(keep);
        body.querySelectorAll('.gymbot-cta').forEach(a=>a.addEventListener('click',closePanel));
      } else {
        const listHtml=t.offers_list.map(line=>'<li>'+line+'</li>').join('');
        body.insertAdjacentHTML('beforeend','<div class="gymbot-screen-title">'+t.offers_title+'</div><p class="gymbot-screen-text">'+t.offers_intro+'</p><ul class="gymbot-offer-list">'+listHtml+'</ul><p class="gymbot-screen-text">'+t.offers_note+'</p><div class="gymbot-screen-actions"><a href="sms:0709427280" class="gymbot-cta">'+t.offers_cta+'</a></div>');
        body.querySelector('.gymbot-cta').addEventListener('click',closePanel);
      }
    }
    else if(key==='pricing'){
      const gcUrl='https://www.gymcontrol.se/global/webshop/index.php?uid=9074&action=membership';
      const cardsHtml=t.pricing_plans.map(p=>'<a href="'+gcUrl+'" target="_blank" rel="noopener noreferrer" class="gymbot-plan-row"><div><span class="gymbot-plan-name">'+p.name+'</span><span class="gymbot-plan-note">'+p.note+'</span></div><span class="gymbot-plan-price">'+p.price+'</span></a>').join('');
      body.insertAdjacentHTML('beforeend','<div class="gymbot-screen-title">'+t.pricing_title+'</div><div class="gymbot-plan-list">'+cardsHtml+'</div><div class="gymbot-screen-actions"><a href="'+gcUrl+'" target="_blank" rel="noopener noreferrer" class="gymbot-cta">'+t.pricing_cta+'</a></div>');
      body.querySelectorAll('.gymbot-plan-row,.gymbot-cta').forEach(el=>el.addEventListener('click',closePanel));
    }
    else if(key==='question'){
      body.insertAdjacentHTML('beforeend','<div class="gymbot-screen-title">'+t.question_title+'</div><p class="gymbot-screen-text">'+t.question_intro+'</p><form class="gymbot-question-form" id="gymbotQuestionForm"><input type="text" name="namn" placeholder="'+t.question_name+'" required><input type="email" name="email" placeholder="'+t.question_email+'" required><textarea name="meddelande" placeholder="'+t.question_msg+'" rows="3" required></textarea><button type="submit" class="gymbot-cta">'+t.question_submit+'</button><p class="form-privacy"><a href="integritetspolicy.html" target="_blank">'+(t.question_submit==='Send question'?'Privacy policy':'Integritetspolicy')+'</a></p></form>');
      const form=body.querySelector('#gymbotQuestionForm');
      const btn=form.querySelector('button[type="submit"]');
      form.addEventListener('submit',function(e){
        e.preventDefault();
        if(typeof FORMSPREE_ENDPOINT==='undefined'||!FORMSPREE_ENDPOINT){
          btn.textContent=t.question_unset;
          return;
        }
        btn.textContent=t.question_sending;btn.disabled=true;
        fetch(FORMSPREE_ENDPOINT,{method:'POST',body:withFormKey(new FormData(form)),headers:{'Accept':'application/json'}})
        .then(res=>{
          if(!res.ok)throw new Error('bad response');
          btn.textContent=t.question_sent;
          setTimeout(closePanel,2000);
        })
        .catch(()=>{
          btn.textContent=t.question_error;btn.disabled=false;
        });
      });
    }
    else if(key==='schedule'){
      if(SCHEDULE_FALLBACK_ACTIVE){
        body.insertAdjacentHTML('beforeend','<div class="gymbot-screen-title">'+t.schedule_title+'</div><img class="gymbot-schedule-img" src="'+SCHEDULE_FALLBACK_SRC+'" alt="'+t.schedule_title+'"><p class="gymbot-screen-text">'+t.schedule_note+'</p><div class="gymbot-screen-actions"><a href="index.html#contact" class="gymbot-ghost">'+t.contact_cta+'</a></div>');
        body.querySelector('.gymbot-ghost').addEventListener('click',closePanel);
      }else{
        let previewHtml='';
        if(typeof scheduleData!=='undefined'&&scheduleData.days&&scheduleData.days.length){
          const dagOrderLocal=['Måndag','Tisdag','Onsdag','Torsdag','Fredag','Lördag','Söndag'];
          const jsDay=new Date().getDay();
          const todayIdx=jsDay===0?6:jsDay-1;
          const now=new Date();
          const nowStr=String(now.getHours()).padStart(2,'0')+':'+String(now.getMinutes()).padStart(2,'0');

          const upcoming=[];
          for(let offset=0;offset<7&&upcoming.length<3;offset++){
            const dayIdx=(todayIdx+offset)%7;
            const dayName=dagOrderLocal[dayIdx];
            const rows=(scheduleData.byDay[dayName]||[]).filter(r=>!r._closed&&!isCancelled(r)).slice().sort((a,b)=>(a.Tid||'').localeCompare(b.Tid||''));
            rows.forEach(r=>{
              if(upcoming.length>=3)return;
              if(offset===0&&(r.Tid||'')<nowStr)return;
              upcoming.push({day:dayName,offset,row:r});
            });
          }

          if(upcoming.length){
            const rowsHtml=upcoming.map(u=>{
              const pl=splitPassLevel(u.row['Nivå']||u.row['Niv\u00e5']||'');
              const dayLabel=u.offset===0?t.today_label:(t.day_short[u.day]||u.day.slice(0,3).toUpperCase());
              return '<div class="gymbot-upcoming-row"><div class="gymbot-upcoming-time"><span class="gymbot-upcoming-day">'+dayLabel+'</span><span class="gymbot-upcoming-clock">'+esc(u.row.Tid||'')+'</span></div><span class="gymbot-upcoming-name">'+esc(pl.name||u.row.Pass||'')+'</span></div>';
            }).join('');
            previewHtml='<span class="gymbot-upcoming-label">'+t.upcoming_label+'</span><div class="gymbot-upcoming-list">'+rowsHtml+'</div>';
          }else{
            previewHtml='<div class="gymbot-today-card"><span class="gymbot-today-label">'+t.today_label+'</span><div class="gymbot-today-next"><span class="gymbot-today-next-name">'+t.today_none+'</span></div></div>';
          }
        }
        body.insertAdjacentHTML('beforeend','<div class="gymbot-screen-title">'+t.schedule_title+'</div>'+previewHtml+'<div class="gymbot-screen-actions"><a href="schema.html" class="gymbot-cta">'+t.schedule_cta+'</a></div>');
        body.querySelector('.gymbot-cta').addEventListener('click',closePanel);
      }
    }
  }

  toggle.addEventListener('click',()=>{
    toggle.classList.remove('popped');
    const bubbleEl=document.getElementById('gymbotBubble');
    if(bubbleEl)bubbleEl.classList.remove('visible');
    const isOpen=root.classList.toggle('open');
    toggle.setAttribute('aria-expanded',String(isOpen));
    if(isOpen)renderMenu();
  });
  if(closeBtn)closeBtn.addEventListener('click',closePanel);
  document.addEventListener('click',e=>{
    if(!root.classList.contains('open'))return;
    const path=typeof e.composedPath==='function'?e.composedPath():[];
    if(path.includes(root))return;
    closePanel();
  });
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&root.classList.contains('open'))closePanel();
  });

  const langToggle=document.getElementById('gymbotLangToggle');
  function syncLangToggle(){
    if(!langToggle)return;
    langToggle.innerHTML=lang()==='en'?'🇸🇪 SV':'🇬🇧 EN';
  }
  if(langToggle){
    langToggle.addEventListener('click',e=>{
      e.stopPropagation();
      if(typeof toggleLang==='function')toggleLang();
      syncLangToggle();
      renderMenu();
    });
  }
  syncLangToggle();
  // Keep the quick-help label and menu in step when the language is switched elsewhere (e.g. the hamburger menu).
  new MutationObserver(()=>{ syncLangToggle(); if(!root.classList.contains('open'))renderMenu(); }).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});

  renderMenu();
})();}catch(err){console.error('Gymbot widget failed to init, rest of page unaffected:',err);}

document.getElementById('modal-close').addEventListener('click',closeModal);
modal.addEventListener('click',e=>{if(e.target===modal)closeModal()});

try{
  const subModal=document.getElementById('subscribe-modal');
  const openSubBtn=document.getElementById('open-subscribe-modal');
  const closeSubBtn=document.getElementById('subscribe-modal-close');
  let lastFocusedBeforeSubModal=null;

  function openSubModal(){
    lastFocusedBeforeSubModal=document.activeElement;
    subModal.classList.add('active');document.body.style.overflow='hidden';
    const firstField=subModal.querySelector('a,button');
    if(firstField)firstField.focus();
    track('subscribe_modal_open');
  }
  function closeSubModal(){
    subModal.classList.remove('active');document.body.style.overflow='';
    if(lastFocusedBeforeSubModal&&lastFocusedBeforeSubModal.focus)lastFocusedBeforeSubModal.focus();
  }
  if(openSubBtn)openSubBtn.addEventListener('click',openSubModal);
  if(closeSubBtn)closeSubBtn.addEventListener('click',closeSubModal);
  if(subModal)subModal.addEventListener('click',e=>{if(e.target===subModal)closeSubModal()});
  document.addEventListener('keydown',e=>{
    if(!subModal||!subModal.classList.contains('active'))return;
    if(e.key==='Escape'){closeSubModal();return;}
    if(e.key==='Tab'){
      const focusable=subModal.querySelectorAll('a,button');
      if(!focusable.length)return;
      const first=focusable[0],last=focusable[focusable.length-1];
      if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus();}
      else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}
    }
  });

  // Convert https:// subscribe links to webcal:// so Apple/most calendar
  // apps offer a direct "Subscribe" flow instead of downloading a file.
  document.querySelectorAll('.sub-subscribe-btn').forEach(btn=>{
    const absoluteUrl=new URL(btn.getAttribute('href'),window.location.href).href;
    btn.href=absoluteUrl.replace(/^https?:\/\//,'webcal://');
    btn.addEventListener('click',()=>track('schedule_subscribe',{feed:btn.dataset.feed}));
  });

  document.querySelectorAll('.sub-copy-btn').forEach(btn=>{
    btn.addEventListener('click',async()=>{
      const feed=btn.dataset.feed;
      const url=new URL('feeds/'+feed+'.ics',window.location.href).href;
      try{
        await navigator.clipboard.writeText(url);
        const original=btn.textContent;
        btn.textContent=(translations[currentLang]&&translations[currentLang].sub_copied_btn)||'Kopierat!';
        btn.classList.add('copied');
        setTimeout(()=>{btn.textContent=original;btn.classList.remove('copied');},2000);
        track('schedule_subscribe_copy',{feed});
      }catch(err){
        console.error('Clipboard write failed:',err);
      }
    });
  });
}catch(err){console.error('Subscribe modal failed to initialize, rest of page unaffected:',err);}

try{
  const alertsModal=document.getElementById('alerts-modal');
  const openAlertsBtn=document.getElementById('open-alerts-modal');
  const closeAlertsBtn=document.getElementById('alerts-modal-close');
  const alertsForm=document.getElementById('alerts-form');
  const alertsSubmitBtn=document.getElementById('alerts-submit');
  let lastFocusedBeforeAlertsModal=null;

  function t(key){return (translations[currentLang]&&translations[currentLang][key])||key;}

  function openAlertsModal(){
    lastFocusedBeforeAlertsModal=document.activeElement;
    alertsModal.classList.add('active');document.body.style.overflow='hidden';
    const firstField=alertsModal.querySelector('input,button');
    if(firstField)firstField.focus();
  }
  function closeAlertsModal(){
    alertsModal.classList.remove('active');document.body.style.overflow='';
    if(lastFocusedBeforeAlertsModal&&lastFocusedBeforeAlertsModal.focus)lastFocusedBeforeAlertsModal.focus();
  }
  if(openAlertsBtn)openAlertsBtn.addEventListener('click',openAlertsModal);
  if(closeAlertsBtn)closeAlertsBtn.addEventListener('click',closeAlertsModal);
  if(alertsModal)alertsModal.addEventListener('click',e=>{if(e.target===alertsModal)closeAlertsModal();});
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&alertsModal&&alertsModal.classList.contains('active'))closeAlertsModal();});

  if(alertsForm){
    alertsForm.addEventListener('submit',async e=>{
      e.preventDefault();
      if(!ALERTS_ENDPOINT){
        alertsSubmitBtn.textContent=t('alerts_unset');
        return;
      }
      const email=document.getElementById('alerts-email').value.trim();
      if(!email)return;
      const original=alertsSubmitBtn.textContent;
      alertsSubmitBtn.textContent=t('alerts_sending');
      alertsSubmitBtn.disabled=true;
      try{
        // Apps Script Web Apps don't return CORS headers by default, so the
        // response is opaque here — mode:'no-cors' still delivers the POST,
        // we just can't read a status back. Treat "no network error" as
        // success; the Apps Script side is what actually validates the email.
        await fetch(ALERTS_ENDPOINT,{
          method:'POST',
          mode:'no-cors',
          headers:{'Content-Type':'text/plain'},
          body:JSON.stringify({email})
        });
        alertsSubmitBtn.textContent=t('alerts_sent');
        alertsForm.reset();
        setTimeout(closeAlertsModal,1800);
      }catch(err){
        console.error('Alerts sign-up failed:',err);
        alertsSubmitBtn.textContent=t('alerts_error');
      }finally{
        setTimeout(()=>{alertsSubmitBtn.textContent=original;alertsSubmitBtn.disabled=false;},2200);
      }
    });
  }
}catch(err){console.error('Alerts modal failed to initialize, rest of page unaffected:',err);}

document.addEventListener('keydown',e=>{
  if(!modal.classList.contains('active'))return;
  if(e.key==='Escape'){closeModal();return;}
  if(e.key==='Tab'){
    const focusable=modal.querySelectorAll('input,select,button,a[href]');
    if(!focusable.length)return;
    const first=focusable[0],last=focusable[focusable.length-1];
    if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus();}
    else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}
  }
});
document.addEventListener('keydown',e=>{if(e.key==='Escape')closeModal()});
function track(eventName,props){
  if(typeof window.gtag==='function'){window.gtag('event',eventName.toLowerCase().replace(/[^a-z0-9]+/g,'_').replace(/^_+|_+$/g,''),props||{});}
  if(typeof window.plausible==='function'){window.plausible(eventName,props?{props}:undefined);}
  else if(typeof window.gtag!=='function'){console.debug('[analytics] would track:',eventName,props||'');}
}
document.addEventListener('click',function(e){
  if(e.target.closest('.open-modal'))track('Trial booking opened');
  const memberLink=e.target.closest('a[href*="gymcontrol.se"]');
  if(memberLink)track('Membership link clicked',{url:memberLink.href});
});
document.getElementById('booking-form').addEventListener('submit',function(e){
  e.preventDefault();
  const btn=document.getElementById('modal-submit');
  if(!FORMSPREE_ENDPOINT){
    console.warn('FORMSPREE_ENDPOINT is not set, form submissions have nowhere to go yet.');
    btn.textContent='Formuläret är inte klart ännu. Maila oss direkt.';
    btn.style.background='rgba(220,80,80,0.15)';btn.style.color='#e05a5a';
    return;
  }
  btn.textContent='...';btn.disabled=true;
  fetch(FORMSPREE_ENDPOINT,{method:'POST',body:withFormKey(new FormData(this)),headers:{'Accept':'application/json'}})
  .then(res=>{
    if(!res.ok)throw new Error('bad response');
    track('Trial booking submitted');
    btn.textContent='Skickat! Vi hör av oss snart.';
    btn.style.background='rgba(116,194,188,0.2)';btn.style.color='var(--teal)';
    setTimeout(closeModal,2200);
  })
  .catch(()=>{
    btn.textContent='Något gick fel. Försök igen eller maila oss direkt.';
    btn.style.background='rgba(220,80,80,0.15)';btn.style.color='#e05a5a';btn.disabled=false;
  });
});

function parseCSV(text){
  const rows=[];let headers=null;let i=0;const len=text.length;
  function parseField(){
    if(i<len&&text[i]==='"'){i++;let val='';
      while(i<len){if(text[i]==='"'){if(i+1<len&&text[i+1]==='"'){val+='"';i+=2;}else{i++;break;}}else{val+=text[i++];}}return val;
    }else{let val='';while(i<len&&text[i]!==','&&text[i]!=='\n'&&text[i]!=='\r'){val+=text[i++];}return val.trim();}
  }
  function parseRow(){
    const fields=[];
    while(i<len){fields.push(parseField());
      if(i<len&&text[i]===','){i++;continue;}
      if(i<len&&(text[i]==='\r'||text[i]==='\n')){if(text[i]==='\r'&&i+1<len&&text[i+1]==='\n')i++;i++;}break;
    }return fields;
  }
  while(i<len){
    if(text[i]==='\r'||text[i]==='\n'){i++;continue;}
    const fields=parseRow();
    if(!fields.length||(fields.length===1&&fields[0]===''))continue;
    if(!headers){headers=fields;continue;}
    const obj={};headers.forEach((h,idx)=>obj[h.trim()]=(fields[idx]||'').trim());rows.push(obj);
  }return rows;
}

// Google Sheet "masters-gym-schema-mall" (native Sheet, shared with the gym), tab Schema.
const CSV_SCHEMA='https://docs.google.com/spreadsheets/d/e/2PACX-1vRumzwk97C9MbkhcbtoBaqmiDTuZQL8eN99Mlg6C7-IOFTsC8suKPbdHy-drCytzeWXiFbGwqFHQ2Uc/pub?gid=1060172934&single=true&output=csv';
const CSV_TEMP_PERIODS='';
const CSV_TEMP_CLASSES='';
const CSV_EXCEPTIONS='';
// Contact forms go through Web3Forms (switched from Formspree, which blocked the form).
// The access key is public by design; Web3Forms ties it to the gym's inbox.
const WEB3FORMS_KEY='50580d49-b7c3-4930-944d-f8d667a7a1da';
const FORMSPREE_ENDPOINT=WEB3FORMS_KEY?'https://api.web3forms.com/submit':'';
function withFormKey(fd){fd.append('access_key',WEB3FORMS_KEY);fd.append('from_name','Masters Gym hemsida');return fd;}
// Google Apps Script Web App URL for the schedule-alerts sign-up (Prenumeranter tab).
// Empty until the Apps Script is deployed — see /scripts/apps-script-alerts.gs for the
// code to paste in, and ALERTS_SETUP.md for deployment steps. Once deployed, paste the
// "Web app URL" Google gives you here.
// Email alerts were removed (2026-11-30): the Apps Script behind them kept failing and mailing
// error reports. Calendar subscriptions (.ics via the GitHub Action) cover the same need.
const ALERTS_ENDPOINT='';
// News now runs on Sanity instead of the old news CSV — fill these in after creating the Sanity project (see setup notes).
const SANITY_PROJECT_ID='9hvgh1q1';
const SANITY_DATASET='production';
const SANITY_API_VERSION='2024-01-01';
function sanityImageUrl(ref,width){
  if(!ref)return null;
  const parts=ref.replace('image-','').split('-');
  const dims=parts[parts.length-2];
  const format=parts[parts.length-1];
  const assetId=parts.slice(0,parts.length-2).join('-');
  return `https://cdn.sanity.io/images/${SANITY_PROJECT_ID}/${SANITY_DATASET}/${assetId}-${dims}.${format}${width?`?w=${width}`:''}`;
}
const dagOrder=['Måndag','Tisdag','Onsdag','Torsdag','Fredag','Lördag','Söndag'];

function esc(v){
  if(v===null||v===undefined)return'';
  return String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
}
// Only allow https:// URLs or plain local file names for images/media coming from data (e.g. Sanity).
function safeUrl(u){
  if(!u)return'';
  u=String(u).trim();
  if(/^https:\/\//i.test(u))return u;
  if(/^[a-z0-9_\-\/.]+\.(jpe?g|png|webp|gif|avif|svg|mp4)(\?[a-z0-9=&._-]*)?$/i.test(u))return u;
  return'';
}
function splitPassLevel(str){
  // The sheet's "Nivå" column holds "ClassName – Level" combined on purpose
  // (staff enter it that way). Split it here so the class name shows as the
  // heading and the level as the small badge.
  str=str||'';
  const seps=[' – ',' - '];
  for(const sep of seps){
    const idx=str.indexOf(sep);
    if(idx!==-1)return{name:str.slice(0,idx).trim(),level:str.slice(idx+sep.length).trim()};
  }
  return{name:str.trim(),level:''};
}
// Typo tolerance + category from class name. Mirrors fold()/normalize_day()/
// normalize_time()/derive_categories() in scripts/generate_ics.py.
function foldText(t){
  return String(t||'').replace(/\s+/g,' ').trim().toLowerCase()
    .replace(/[åä]/g,'a').replace(/ö/g,'o').replace(/é/g,'e');
}
const DAY_BY_PREFIX={man:'Måndag',tis:'Tisdag',ons:'Onsdag',tor:'Torsdag',fre:'Fredag',lor:'Lördag',son:'Söndag'};
function normalizeDay(v){return DAY_BY_PREFIX[foldText(v).slice(0,3)]||String(v||'').trim();}
function normalizeTime(v){
  // '18.10', '7:00', '1800', '18', '18:00:00' all become 'HH:MM'.
  let t=String(v||'').trim().replace(/[.,]/g,':').replace(/\s+/g,'');
  if(/^\d{3,4}$/.test(t))t=t.slice(0,-2)+':'+t.slice(-2);
  else if(/^\d{1,2}$/.test(t))t=t+':00';
  const m=t.match(/^(\d{1,2}):(\d{1,2})(?::\d{1,2})?$/);
  return m&&+m[1]<24&&+m[2]<60?m[1].padStart(2,'0')+':'+m[2].padStart(2,'0'):t;
}
const CAT_COLUMN_NAMES=['nybörjare','fortsättning','barn & junior','alla nivåer','öppna pass'];
// The level text decides first (Alla nivåer / Nivå 1 / Nivå 2 / Avancerade),
// since spring 2027 names like "Teknik & Mitts" run at every level. Only when
// the level says nothing does the class name decide, as before.
// Mirrors derive_categories() in scripts/generate_ics.py; change both together.
function derivedCats(name,level){
  const n=foldText(name);
  if(n.includes('barn')||n.includes('junior'))return ['Barn & Junior'];
  const l=foldText(level||'');
  const byLevel=new Set();
  if(l.includes('alla'))byLevel.add('Alla nivåer');
  if(/niva\s*1/.test(l)||l.includes('nyborjar'))byLevel.add('Nybörjare');
  if(/niva[^a-z]*2/.test(l)){byLevel.add('Nybörjare');byLevel.add('Fortsättning');}
  if(l.includes('avancera')||l.includes('fortsattning'))byLevel.add('Fortsättning');
  if(byLevel.size)return [...byLevel];
  const c=new Set();
  if(n.includes('nyborjar'))c.add('Nybörjare');
  if(n.includes('fortsattning')||n.includes('teknik'))c.add('Fortsättning');
  if(n.includes('sparring')){
    if(n.includes('latt'))c.add('Alla nivåer');else{c.add('Nybörjare');c.add('Fortsättning');}
  }
  if(['lunch','fys','morgon','box','mitts','cirkel','alla'].some(k=>n.includes(k)))c.add('Alla nivåer');
  return [...c];
}
function withDerivedCats(r){
  // Older sheets ticked categories by hand; if those columns exist they win.
  const hasCols=Object.keys(r).some(k=>CAT_COLUMN_NAMES.includes(k.replace(/\s+/g,' ').trim().toLowerCase()));
  if(hasCols)return r;
  const cats=derivedCats(r.Pass,r['Nivå']||r['Niva']||'');
  const out=Object.assign({},r);
  ['Nybörjare','Fortsättning','Barn & Junior','Alla nivåer'].forEach(k=>{out[k]=cats.includes(k)?'TRUE':'FALSE';});
  return out;
}
function normalizeScheduleRow(r){
  if(r.Start!==undefined||r.Slut!==undefined){
    r=withDerivedCats(Object.assign({},r,{
      Dag:normalizeDay(r.Dag),Start:normalizeTime(r.Start),Slut:normalizeTime(r.Slut)
    }));
  }
  // New sheet has separate Start/Slut/Pass/Niva columns plus Aktiv.
  // Old sheet had Tid=start, Pass=end, Niva="Name - Level" combined.
  // Map the new shape onto the old field names so every renderer below
  // (and splitPassLevel) keeps working untouched. Also stays backward
  // compatible if the old sheet is ever pointed at again.
  if(r.Start===undefined&&r.Slut===undefined)return r;
  const name=(r.Pass||'').trim();
  const level=(r['Nivå']||r['Niv\u00e5']||'').trim();
  return Object.assign({},r,{
    Tid:(r.Start||'').trim(),
    Pass:(r.Slut||'').trim(),
    'Nivå':level?name+' \u2013 '+level:name,
    _passName:name
  });
}
function isChecked(v){
  // Strictly false when the column is absent. Never merge this with
  // isActiveRow below, which treats a missing value as TRUE on purpose.
  if(v===undefined||v===null)return false;
  return ['true','sant','ja','x','1','yes'].includes(String(v).trim().toLowerCase());
}
// Optional "Gäller från" / "Gäller till" columns let the gym enter next
// term's schedule in advance: a row only shows between those dates. Blank
// cells mean "no limit", so rows without dates behave exactly as before.
// Mirrors row_in_date_range() in scripts/generate_ics.py; change both together.
function rowField(r,names){
  const want=names.map(n=>n.toLowerCase());
  for(const k in r){if(want.includes(k.replace(/\s+/g,' ').trim().toLowerCase()))return r[k];}
  return '';
}
function sheetDateISO(v){
  v=String(v||'').trim();if(!v)return '';
  let m=v.match(/^(\d{4})[-\/.](\d{1,2})[-\/.](\d{1,2})$/);
  if(m)return m[1]+'-'+m[2].padStart(2,'0')+'-'+m[3].padStart(2,'0');
  m=v.match(/^(\d{1,2})[-\/.](\d{1,2})[-\/.](\d{4})$/);
  if(m)return m[3]+'-'+m[2].padStart(2,'0')+'-'+m[1].padStart(2,'0');
  return '';
}
// Dates are checked against the day the class actually happens (each weekday
// tab shows its next occurrence), not against today, so a one-day Christmas
// class shows on its own day and nowhere else.
function rowRange(r){
  return{from:sheetDateISO(rowField(r,['Gäller från','Från'])),to:sheetDateISO(rowField(r,['Gäller till','Till']))};
}
function isDatedRow(r){const x=rowRange(r);return !!(x.from||x.to);}
function inDateRange(r,iso){
  if(!iso){const t=new Date();iso=t.getFullYear()+'-'+String(t.getMonth()+1).padStart(2,'0')+'-'+String(t.getDate()).padStart(2,'0');}
  const {from,to}=rowRange(r);
  if(from&&iso<from)return false;
  if(to&&iso>to)return false;
  return true;
}
// A row whose Pass is "Stängt" closes the ordinary schedule (rows without
// for its Gäller från–till dates, e.g. Christmas or summer break. Rows whose
// own dates fall entirely inside the closure are special classes and still show.
// Its Nivå text, if any, is shown to visitors as the reason.
// Mirrors closures in scripts/generate_ics.py; change both together.
function isClosureRow(r){
  const p=String(r.Pass||'').trim().toLowerCase().replace(/[.!]/g,'');
  return p==='stängt'||p==='stangt';
}
function closuresFrom(rawRows){
  return rawRows.filter(isClosureRow).map(r=>{
    const {from,to}=rowRange(r);
    return{from,to:to||from,label:String(r['Nivå']||r['Niva']||'').trim()};
  }).filter(c=>c.from);
}
function closureOn(closures,iso){return closures.find(c=>c.from<=iso&&iso<=c.to)||null;}
// A row runs during a closure only if all its dates sit inside that closure,
// i.e. it is a special class made for the break (e.g. 23 Dec lunch).
function insideClosure(r,c){const {from,to}=rowRange(r);return !!(from&&to&&c.from<=from&&to<=c.to);}
function showsOn(r,iso,closures){
  if(!isActiveRow(r,iso))return false;
  const c=closureOn(closures,iso);
  if(c&&!insideClosure(r,c))return false;
  return true;
}
function isActiveRow(r,iso){
  if(!inDateRange(r,iso))return false;
  if(r.Aktiv===undefined)return true;   // no Aktiv column at all = everything active
  return isChecked(r.Aktiv);
}
// Category colour system for the schedule filter pills — mirrors the
// same columns used for calendar subscriptions (see updateSubscribeCounts),
// just surfaced visually instead of as counts. Kept in one place so the
// pills, card accent colour and legend can never drift apart.
const SCHEDULE_CATS=[
  {key:'nyb',label:'Nybörjare',labelEn:'Beginner',cols:['nybörjare'],color:'#74C1BB'},
  {key:'forts',label:'Fortsättning',labelEn:'Intermediate',cols:['fortsättning'],color:'#E0A64D'},
  {key:'barn',label:'Barn & Junior',labelEn:'Kids & Junior',cols:['barn & junior'],color:'#C97BD1'},
  {key:'oppna',label:'Alla nivåer',labelEn:'Open level',cols:['alla nivåer','öppna pass'],color:'#6FA3E0'}
];
function getRowCats(r){
  const norm=t=>String(t).trim().replace(/\s+/g,' ').toLowerCase();
  const keys=Object.keys(r).filter(k=>isChecked(r[k])).map(norm);
  return SCHEDULE_CATS.filter(c=>c.cols.some(col=>keys.includes(col))).map(c=>c.key);
}
function catAccentColor(cats){
  return cats.length?SCHEDULE_CATS.find(c=>c.key===cats[0]).color:'var(--line)';
}
let scheduleCatFilter='all';
function isCancelled(r){
  return /inställ/i.test(r.Status||'');
}
let scheduleView='week';
let scheduleData={byDay:{},days:[]};
// Day view remembers the chosen weekday; it starts on today's weekday in Stockholm.
let scheduleDay=null;
function stockholmWeekday(){
  try{const n=new Intl.DateTimeFormat('sv-SE',{weekday:'long',timeZone:'Europe/Stockholm'}).format(new Date());return n.charAt(0).toUpperCase()+n.slice(1);}
  catch(e){return dagOrder[(new Date().getDay()+6)%7];}
}
function setScheduleView(view){
  scheduleView=view;
  try{sessionStorage.setItem('mg-sched-view',view);}catch(e){}
  document.getElementById('view-week').classList.toggle('active',view==='week');
  document.getElementById('view-day').classList.toggle('active',view==='day');
  renderSchedule();
}
function renderCatFilter(){
  const el=document.getElementById('schedule-cat-filter');
  if(!el)return;
  const t=translations[currentLang]||{};
  const isEn=currentLang==='en';
  el.innerHTML=`<button type="button" class="schedule-cat-pill${scheduleCatFilter==='all'?' active':''}" data-cat="all">${isEn?'All':'Alla'}</button>`+
    SCHEDULE_CATS.map(c=>`<button type="button" class="schedule-cat-pill${scheduleCatFilter===c.key?' active':''}" data-cat="${c.key}" style="--cat-color:${c.color}">${esc(isEn?c.labelEn:c.label)}</button>`).join('');
  el.querySelectorAll('.schedule-cat-pill').forEach(btn=>{
    btn.addEventListener('click',()=>{
      scheduleCatFilter=btn.dataset.cat;
      el.querySelectorAll('.schedule-cat-pill').forEach(b=>b.classList.toggle('active',b===btn));
      renderSchedule();
    });
  });
  const legend=document.getElementById('schedule-legend');
  if(legend&&!legend.dataset.built){
    legend.dataset.built='1';
    legend.innerHTML=SCHEDULE_CATS.map(c=>`<span class="schedule-legend-item"><span class="schedule-legend-dot" style="background:${c.color}"></span>${esc(isEn?c.labelEn:c.label)}</span>`).join('');
  }
}
function renderSchedule(){
  const{byDay,days}=scheduleData;if(!days.length)return;
  const catFilterEl=document.getElementById('schedule-cat-filter');
  if(catFilterEl)catFilterEl.style.display=scheduleView==='week'?'':'none';
  // Day view lists one day's classes without the side-by-side comparison
  // the colour filter is meant for, so reset to "all" whenever we leave
  // week view — a stale filter with no visible pills would be confusing.
  if(scheduleView!=='week')scheduleCatFilter='all';
  if(scheduleView==='week')renderCatFilter();
  const tabsEl=document.getElementById('schedule-tabs');
  const content=document.getElementById('schedule-content');
  content.style.cssText='display:block;min-height:auto';
  const dimClass=r=>{
    if(scheduleView!=='week'||scheduleCatFilter==='all')return '';
    const cats=getRowCats(r);
    return cats.includes(scheduleCatFilter)?'':' is-dimmed';
  };
  if(scheduleView==='week'){
    tabsEl.style.display='none';
    content.innerHTML=`<div class="week-grid">${days.map(day=>`<div class="week-col"><div class="week-day-header">${esc(day)}</div><div class="week-day-slots">${byDay[day].map(r=>{if(r._closed)return `<div class="week-slot is-closed"><div class="week-slot-name">Stängt</div>${r.label?`<span class="week-slot-level">${esc(r.label)}</span>`:''}</div>`;const pl=splitPassLevel(r['Nivå']||r['Niv\u00e5']||'');const cats=getRowCats(r);return `<div class="week-slot${isCancelled(r)?' is-cancelled':''}${dimClass(r)}" style="--cat-color:${catAccentColor(cats)}"><span class="week-slot-line"></span><div class="week-slot-time">${esc(r.Tid)}${r.Pass?'–'+esc(r.Pass):''}</div><div class="week-slot-name">${esc(pl.name)}</div><span class="week-slot-level">${esc(pl.level)}</span>${isCancelled(r)?' <span class="schedule-cancelled-badge">Inställt</span>':''}</div>`}).join('')}</div></div>`).join('')}</div>`;
  }else{
    tabsEl.style.display='';
    // Every weekday gets a tab, so today is always selectable; a day with no
    // classes says so instead of the tab silently missing.
    const allDays=dagOrder.slice();
    if(!scheduleDay||!allDays.includes(scheduleDay))scheduleDay=allDays.includes(stockholmWeekday())?stockholmWeekday():(days[0]||allDays[0]);
    tabsEl.innerHTML='<div class="schedule-tab-pill"></div>'+allDays.map(d=>`<button class="schedule-tab ${d===scheduleDay?'active':''}${(byDay[d]||[]).length?'':' is-empty'}" data-day="${esc(d)}">${esc(d)}</button>`).join('');
    function positionPill(activeBtn){
      const pill=tabsEl.querySelector('.schedule-tab-pill');
      if(!pill||!activeBtn)return;
      pill.style.width=activeBtn.offsetWidth+'px';
      pill.style.height=activeBtn.offsetHeight+'px';
      pill.style.transform='translate('+activeBtn.offsetLeft+'px,'+activeBtn.offsetTop+'px)';
      if(tabsEl.scrollWidth>tabsEl.clientWidth){
        tabsEl.scrollTo({left:activeBtn.offsetLeft-(tabsEl.clientWidth-activeBtn.offsetWidth)/2,behavior:'smooth'});
      }
    }
    const hintEl=document.getElementById('schedule-hint');
    function updateTabAffordance(){
      const overflow=tabsEl.scrollWidth-tabsEl.clientWidth;
      tabsEl.classList.toggle('fade-l',overflow>2&&tabsEl.scrollLeft>2);
      tabsEl.classList.toggle('fade-r',overflow>2&&tabsEl.scrollLeft<overflow-2);
      if(hintEl)hintEl.style.visibility=overflow>2?'':'hidden';
    }
    tabsEl.addEventListener('scroll',()=>{
      updateTabAffordance();
      if(hintEl&&tabsEl.scrollLeft>12)hintEl.classList.add('is-done');
    },{passive:true});
    window.addEventListener('resize',updateTabAffordance);
    requestAnimationFrame(updateTabAffordance);
    function renderDay(day){
      if(!(byDay[day]||[]).length){
        const tt=translations[currentLang]||{};
        content.innerHTML=`<div class="schedule-grid"><p class="schedule-day-empty">${esc(tt.schedule_day_empty||'Inga pass den här dagen.')}</p></div>`;
        return;
      }
      content.innerHTML=`<div class="schedule-grid">${byDay[day].map(r=>{if(r._closed)return `<div class="schedule-card is-closed"><div class="schedule-info"><h3>Stängt</h3>${r.label?`<span class="schedule-level">${esc(r.label)}</span>`:''}</div></div>`;const pl=splitPassLevel(r['Nivå']||r['Niv\u00e5']||'');const cats=getRowCats(r);return `<div class="schedule-card${isCancelled(r)?' is-cancelled':''}${dimClass(r)}" style="--cat-color:${catAccentColor(cats)}"><span class="schedule-card-accent"></span><span class="schedule-card-line"></span><div class="schedule-time">${esc(r.Tid)}${r.Pass?'–'+esc(r.Pass):''}</div><div class="schedule-info"><h3>${esc(pl.name)}${isCancelled(r)?' <span class="schedule-cancelled-badge">Inställt</span>':''}</h3><span class="schedule-level">${esc(pl.level)}</span></div></div>`}).join('')}</div>`;
      addScheduleAnimations();
    }
    renderDay(scheduleDay);
    positionPill(tabsEl.querySelector('.schedule-tab.active'));
    tabsEl.addEventListener('click',e=>{
      const tab=e.target.closest('.schedule-tab');if(!tab)return;
      tabsEl.querySelectorAll('.schedule-tab').forEach(t=>t.classList.remove('active'));
      tab.classList.add('active');scheduleDay=tab.dataset.day;renderDay(scheduleDay);positionPill(tab);
    });
    window.addEventListener('resize',()=>positionPill(tabsEl.querySelector('.schedule-tab.active')));
  }
}
function updateSubscribeCounts(rows){
  // Counts and class lists are read from the sheet at page load rather than
  // hardcoded, so the modal can never drift from the actual schedule.
  document.querySelectorAll('.sub-option-classes').forEach(el=>{
    // Match the sheet's header case-insensitively — staff retype these by hand
    // and 'Alla Nivåer' must not silently count as zero.
    const norm=t=>String(t).trim().replace(/\s+/g,' ').toLowerCase();
    const cols=(el.dataset.cat||'').split('|').filter(Boolean).map(norm);
    const matched=cols.length?rows.filter(r=>
      Object.keys(r).some(k=>cols.includes(norm(k))&&isChecked(r[k]))
    ):rows;
    const names=[...new Set(matched.map(r=>(r._passName||'').trim()).filter(Boolean))];
    if(!matched.length){el.textContent='';el.closest('.sub-option').style.display='none';return;}
    el.closest('.sub-option').style.display='';
    const t=translations[currentLang]||{};
    const word=matched.length===1?(t.sub_class_one||'pass'):(t.sub_class_many||'pass');
    el.textContent=matched.length+' '+word+' i veckan: '+names.join(', ');
  });
}
const veckodagIndex={'Söndag':0,'Måndag':1,'Tisdag':2,'Onsdag':3,'Torsdag':4,'Fredag':5,'Lördag':6};
function toISODate(d){
  return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
}
function nextDateForDay(dayName){
  // Same "next occurrence of this weekday" logic as generate_ics.py's
  // next_date_for_weekday, so the website and calendar feeds agree on
  // which real calendar date a weekday tab currently represents.
  const target=veckodagIndex[dayName];
  if(target===undefined)return null;
  const now=new Date();
  const today=new Date(now.getFullYear(),now.getMonth(),now.getDate());
  const diff=(target-today.getDay()+7)%7;
  const d=new Date(today);d.setDate(d.getDate()+diff);
  return d;
}
function findActivePeriod(periods){
  const todayISO=toISODate(new Date());
  return periods.find(p=>{
    if(!isChecked(p.Aktiv))return false;
    const start=(p.Start||'').trim(),slut=(p.Slut||'').trim();
    // Dates must be typed as YYYY-MM-DD in the sheet — plain string
    // comparison then sorts correctly without a date-parsing dependency.
    if(!start||!slut)return false;
    return start<=todayISO&&todayISO<=slut;
  });
}
async function fetchCSVSafe(url){
  if(!url)return [];  // optional tabs retired; date columns in Schema replace them
  // Any of the three new tabs may be unpublished, empty, or briefly
  // unreachable — none of that should ever break the normal schedule.
  try{
    const res=await fetch(url);
    if(!res.ok)return [];
    return parseCSV(await res.text());
  }catch(e){return [];}
}

async function loadSchedule(){
  try{
    const res=await fetch(CSV_SCHEMA);
    if(!res.ok)throw new Error('bad response');
    const text=await res.text();
    const rawRows=parseCSV(text);
    const closures=closuresFrom(rawRows);
    const occursOn=r=>{const d=nextDateForDay(normalizeDay(r.Dag));return d?toISODate(d):'';};
    const normalRows=rawRows.filter(r=>!isClosureRow(r)).filter(r=>{
      const iso=occursOn(r);
      return iso?showsOn(r,iso,closures):isActiveRow(r);  // bad day names are still logged below
    }).map(normalizeScheduleRow);
    // Weekdays that normally have classes but fall inside a closure this week.
    const closedDays={};
    rawRows.filter(r=>!isClosureRow(r)).forEach(r=>{
      const day=normalizeDay(r.Dag);const iso=occursOn(r);if(!iso)return;
      if(!isActiveRow(r,iso))return;const c=closureOn(closures,iso);if(c&&!insideClosure(r,c))closedDays[day]={label:c.label,iso};
    });

    const [periodRows,tempClassRows,exceptionRows]=await Promise.all([
      fetchCSVSafe(CSV_TEMP_PERIODS),fetchCSVSafe(CSV_TEMP_CLASSES),fetchCSVSafe(CSV_EXCEPTIONS)
    ]);
    const activePeriod=findActivePeriod(periodRows);
    const allRows=activePeriod
      ? tempClassRows.filter(isActiveRow).filter(r=>(r.Period||'').trim()===(activePeriod.Namn||'').trim()).map(normalizeScheduleRow)
      : normalRows;

    // Index exceptions by the real calendar date they target, so each
    // weekday tab can look up "does anything override me today?".
    const exceptionsByDate={};
    exceptionRows.forEach(r=>{
      const datum=(r.Datum||'').trim();
      if(!datum)return;
      (exceptionsByDate[datum]=exceptionsByDate[datum]||[]).push(r);
    });

    const rows=allRows.filter(r=>{
      const day=(r.Dag||'').trim();
      const time=(r.Tid||'').trim();
      const name=(r.Pass||'').trim();
      const validDay=dagOrder.includes(day);
      if(!validDay||!time||!name){
        if(day||time||name)console.warn('Skipping malformed schedule row:',r);
        return false;
      }
      return true;
    });
    if(!allRows.length){
      document.getElementById('schedule-content').innerHTML='<p style="color:var(--muted);font-size:13px;padding:20px 0">Schemat är tomt just nu.</p>';
      return;
    }
    if(!rows.length){
      document.getElementById('schedule-content').innerHTML='<p style="color:var(--muted);font-size:13px;padding:20px 0">Schemat kunde inte tolkas. Kontrollera kalkylbladets format.</p>';
      return;
    }

    // Apply one-off exceptions on top of whichever base schedule (normal
    // or temporary) is in effect. Precedence: exception > temporary period
    // > normal schedule — the temp-period swap already happened above, so
    // this layer only has to handle the "one specific date" case.
    const extraMessages=[];
    rows.forEach(r=>{
      const d=nextDateForDay(r.Dag);
      if(!d)return;
      const iso=toISODate(d);
      const matches=(exceptionsByDate[iso]||[]).filter(e=>
        (e.Pass||'').trim().toLowerCase()===(r._passName||r.Pass||'').trim().toLowerCase()
      );
      matches.forEach(e=>{
        const typ=(e.Typ||'').trim().toLowerCase();
        if(typ.includes('inställ')){
          r.Status='Inställt'; // reuses the existing isCancelled() rendering as-is
        }
        if((e.Meddelande||'').trim()){
          extraMessages.push(`${r._passName||r.Pass} (${r.Dag}): ${e.Meddelande.trim()}`);
        }
      });
    });

    updateSubscribeCounts(rows);
    const byDay={};rows.forEach(r=>{if(!byDay[r.Dag])byDay[r.Dag]=[];byDay[r.Dag].push(r);});
    Object.keys(closedDays).forEach(day=>{if(!byDay[day])byDay[day]=[{_closed:true,label:closedDays[day].label}];});
    const days=Object.keys(byDay).sort((a,b)=>dagOrder.indexOf(a)-dagOrder.indexOf(b));
    scheduleData={byDay,days};renderSchedule();

    const infoBox=document.getElementById('schedule-info-box');
    const infoMsgs=[]; // Anteckning holds internal staff notes (spelling fixes, QA flags), never meant for public display — the banner is now driven only by active-period/exception messages below.
    if(activePeriod){
      const namn=(activePeriod.Namn||'').trim()||'Tillfälligt schema';
      infoMsgs.unshift(`Just nu gäller ${namn} (${activePeriod.Start.trim()}–${activePeriod.Slut.trim()}).`);
    }
    infoMsgs.push(...extraMessages);
    const todayISO=toISODate(new Date());
    const weekEnd=new Date();weekEnd.setDate(weekEnd.getDate()+6);const weekEndISO=toISODate(weekEnd);
    const fmt=iso=>{const [y,m,d]=iso.split('-').map(Number);return d+' '+['januari','februari','mars','april','maj','juni','juli','augusti','september','oktober','november','december'][m-1];};
    closures.filter(c=>c.from<=weekEndISO&&c.to>=todayISO).forEach(c=>{
      if(c.from===c.to)infoMsgs.push('Stängt '+fmt(c.from)+(c.label?' ('+c.label+')':'')+'.');
      else infoMsgs.push((c.label||'Ändrat schema')+' gäller '+fmt(c.from)+' – '+fmt(c.to)+'. Passen nedan visar vad som gäller de dagarna.');
    });
    if(infoMsgs.length){
      infoBox.style.display='flex';
      infoBox.innerHTML=`<span class="schedule-info-icon">i</span><span class="schedule-info-text"><span class="schedule-info-label">Viktig information</span>${infoMsgs.map(esc).join('<br>')}</span>`;
    }else{
      infoBox.style.display='none';
    }
  }catch(err){
    document.getElementById('schedule-content').innerHTML='<p style="color:var(--muted);font-size:13px;padding:20px 0">Kunde inte ladda schemat. Kontrollera din internetanslutning och försök igen.</p>';
  }
}
// Every visit starts in "Veckoöversikt", on phones too.
// Whatever the visitor picks is kept for the rest of the visit (sessionStorage).
if(document.getElementById('schedule-tabs')){
  let v=null;try{v=sessionStorage.getItem('mg-sched-view');}catch(e){}
  if(v!=='week'&&v!=='day')v='week';
  scheduleView=v;
  const vw=document.getElementById('view-week'),vd=document.getElementById('view-day');
  if(vw)vw.classList.toggle('active',v==='week');if(vd)vd.classList.toggle('active',v==='day');
}
if(document.getElementById('schedule-tabs'))loadSchedule();
// Printable PDF of the week (feeds/schema.pdf), built from the same sheet by
// scripts/generate_schedule_pdf.py. When a different schedule is coming up
// (holidays, new term) the script also writes schema-nasta.pdf, and this
// shows a second button for it. A missing or broken JSON just leaves the
// main button as it is.
(async function(){
  const nextBtn=document.getElementById('schedule-pdf-next');
  if(!nextBtn)return;
  try{
    const res=await fetch('feeds/schema-pdf.json',{cache:'no-cache'});
    if(!res.ok)return;
    const meta=await res.json();
    const cur=document.getElementById('schedule-pdf-btn');
    if(cur&&meta.current&&meta.current.label)cur.title=meta.current.label;
    if(meta.next&&meta.next.file&&meta.next.label){
      const en=(typeof currentLang!=='undefined'&&currentLang==='en');
      nextBtn.textContent=(en?'Upcoming':'Kommande')+': '+(meta.next.short||meta.next.label)+' (PDF)';
      nextBtn.title=meta.next.label;
      nextBtn.href=meta.next.file;
      nextBtn.style.display='';
    }
  }catch(e){}
})();

// ── SCHEDULE TEASER (homepage "Nästa pass" preview) ──
async function loadScheduleTeaser(){
  const el=document.getElementById('scheduleTeaserCards');
  if(!el)return;
  let dataReady=false,inView=false;
  function maybeReveal(){
    if(dataReady&&inView){
      requestAnimationFrame(()=>el.classList.add('is-visible'));
    }
  }
  const teaserObserver=new IntersectionObserver(entries=>{
    entries.forEach(entry=>{
      if(entry.isIntersecting){inView=true;maybeReveal();teaserObserver.disconnect();}
    });
  },{threshold:0.15,rootMargin:'0px 0px -40px 0px'});
  teaserObserver.observe(el);
  try{
    const res=await fetch(CSV_SCHEMA);
    if(!res.ok)throw new Error('bad response');
    const text=await res.text();
    const rawRows=parseCSV(text);
    const closures=closuresFrom(rawRows);
    // Keep every row that could show in the next week; each day below then
    // checks the row's dates and any closure against that day's real date.
    const rows=rawRows.filter(r=>!isClosureRow(r)).map(normalizeScheduleRow).filter(r=>{
      const day=(r.Dag||'').trim(),time=(r.Tid||'').trim(),name=(r.Pass||'').trim();
      if(!(dagOrder.includes(day)&&time&&name))return false;
      if(r.Aktiv!==undefined&&!isChecked(r.Aktiv))return false;
      return true;
    });
    if(!rows.length){el.innerHTML='<p class="schedule-teaser-empty">Schemat är tomt just nu.</p>';return;}
    const byDay={};rows.forEach(r=>{(byDay[r.Dag]=byDay[r.Dag]||[]).push(r);});
    const dayNames=['Söndag','Måndag','Tisdag','Onsdag','Torsdag','Fredag','Lördag'];
    const now=new Date();
    const nowMinutes=now.getHours()*60+now.getMinutes();
    function timeToMinutes(t){
      const m=/^(\d{1,2}):(\d{2})/.exec((t||'').trim());
      if(!m)return null;
      return parseInt(m[1],10)*60+parseInt(m[2],10);
    }
    let picked=[],pickedDayName='',isToday=false;
    // Mobile rows: the next two sessions in time order, which can run into the next day.
    const upcoming=[];
    for(let offset=0;offset<7;offset++){
      const d=new Date(now);d.setDate(now.getDate()+offset);
      const dayName=dayNames[d.getDay()];
      const iso=toISODate(d);
      let dayRows=(byDay[dayName]||[]).filter(r=>!isCancelled(r)&&showsOn(r,iso,closures));
      if(offset===0){
        dayRows=dayRows.filter(r=>{const mins=timeToMinutes(r.Tid);return mins===null||mins>=nowMinutes;});
      }
      dayRows.sort((a,b)=>(a.Tid||'').localeCompare(b.Tid||''));
      if(dayRows.length&&!picked.length){picked=dayRows.slice(0,4);pickedDayName=dayName;isToday=offset===0;}
      const rel=offset===0?'Idag':offset===1?'Imorgon':dayName;
      dayRows.forEach(r=>{if(upcoming.length<2)upcoming.push({r,rel,today:offset===0});});
      if(picked.length&&upcoming.length>=2)break;
    }
    if(!picked.length){el.innerHTML='<p class="schedule-teaser-empty">Inga kommande pass hittades.</p>';return;}
    const dayLabel=isToday?'Idag · '+pickedDayName:pickedDayName;
    const cards=picked.map(r=>{
      const pl=splitPassLevel(r['Nivå']||r['Niv\u00e5']||'');
      return `<div class="schedule-teaser-card"><div class="schedule-teaser-day${isToday?' is-today':''}">${esc(dayLabel)}</div><div class="schedule-teaser-time">${esc(r.Tid)}</div><div class="schedule-teaser-name">${esc(pl.name)}</div><span class="schedule-teaser-level">${esc(pl.level)}</span></div>`;
    }).join('');
    const rowsHtml=upcoming.map(({r,rel,today})=>{
      const pl=splitPassLevel(r['Nivå']||r['Niv\u00e5']||'');
      const start=((r.Tid||'').split(/[-–]/)[0]||'').trim();
      return `<div class="schedule-teaser-row"><div class="schedule-teaser-row-when"><span class="schedule-teaser-row-day${today?' is-today':''}">${esc(rel)}</span><span class="schedule-teaser-row-time">${esc(start)}</span></div><div class="schedule-teaser-row-what"><span class="schedule-teaser-row-name">${esc(pl.name)}</span>${pl.level?`<span class="schedule-teaser-level">${esc(pl.level)}</span>`:''}</div></div>`;
    }).join('');
    el.innerHTML=cards+`<div class="schedule-teaser-rows">${rowsHtml}</div>`;
    dataReady=true;
    maybeReveal();
  }catch(err){
    el.innerHTML='<p class="schedule-teaser-empty">Kunde inte ladda schemat.</p>';
  }
}
if(document.getElementById('scheduleTeaserCards'))loadScheduleTeaser();
// On mobile "Nästa pass" sits right under the first marquee, before Våra pass. The same element is
// moved (never copied), and goes back to its desktop spot after Våra pass when the screen widens.
(function(){
  const sec=document.getElementById('scheduleTeaser');
  const classes=document.getElementById('classes');
  if(!sec||!classes)return;
  const marquee=classes.previousElementSibling&&classes.previousElementSibling.classList.contains('marquee')?classes.previousElementSibling:null;
  if(!marquee)return;
  const home=document.createComment('scheduleTeaser desktop position');
  sec.parentNode.insertBefore(home,sec);
  const mq=window.matchMedia('(max-width:768px)');
  function place(){
    if(mq.matches){ if(marquee.nextElementSibling!==sec)marquee.after(sec); }
    else if(home.nextSibling!==sec){ home.after(sec); }
  }
  place();
  mq.addEventListener?mq.addEventListener('change',place):mq.addListener(place);
})();

async function loadNews(){
  const newsGrid=document.getElementById('news-grid');
  if(!newsGrid)return;
  const query=encodeURIComponent('*[_type == "newsPost" && publishedAt <= now()] | order(publishedAt desc){title, tag, publishedAt, teaser, body, mainImage, interestForm, interestFormQuestion, interestFormButtonText}');
  const url=`https://${SANITY_PROJECT_ID}.apicdn.sanity.io/v${SANITY_API_VERSION}/data/query/${SANITY_DATASET}?query=${query}`;
  try{
    const res=await fetch(url);
    const json=await res.json();
    const rows=(json.result||[]);
    if(!rows.length){newsGrid.innerHTML='<p style="color:var(--muted);font-size:14px">Inga nyheter just nu.</p>';return;}
    newsGrid.innerHTML=rows.map((r,i)=>{
      const tag=(r.tag||'Nyhet').trim();
      const date=r.publishedAt?new Date(r.publishedAt).toLocaleDateString('sv-SE',{year:'numeric',month:'long',day:'numeric'}):'';
      const title=(r.title||'').trim();
      const teaser=(r.teaser||'').trim();
      const body=(r.body||'').trim();
      const imgRef=r.mainImage&&r.mainImage.asset?r.mainImage.asset._ref:null;
      const imgUrl=sanityImageUrl(imgRef,900);
      const imgAlt=(r.mainImage&&r.mainImage.alt)?r.mainImage.alt:'';
      const footerId=`news-body-${i}`;
      const formId=`news-form-${i}`;
      const formHtml=r.interestForm?`
        <form class="news-interest-form" id="${formId}" data-title="${esc(title)}">
          <p class="news-interest-label">${esc(r.interestFormQuestion||'')}</p>
          <input type="text" name="namn" placeholder="Namn" required>
          <input type="text" name="_gotcha" style="display:none" tabindex="-1" autocomplete="off">
          <input type="email" name="email" placeholder="E-post" required>
          <textarea name="svar" placeholder="${esc(r.interestFormQuestion||'Ditt svar')}" rows="2" required></textarea>
          <button type="submit" class="news-interest-submit">${esc(r.interestFormButtonText||'Skicka')}</button>
          <p class="news-interest-sent" style="display:none">Tack! Vi hör av oss.</p>
          <p class="form-privacy">Vi använder dina uppgifter bara för att svara dig. <a href="integritetspolicy.html" target="_blank">Integritetspolicy</a></p>
        </form>`:'';
      // Sanity hotspot (0..1) becomes the crop's focal point, so portrait and
      // landscape photos both fill the same 4:3 frame without distortion.
      const hs=r.mainImage&&r.mainImage.hotspot;
      const focus=hs&&isFinite(hs.x)&&isFinite(hs.y)?`${Math.round(hs.x*100)}% ${Math.round(hs.y*100)}%`:'50% 35%';
      return `<div class="news-card">
        <figure class="news-card-media"><img class="news-card-img${imgUrl?'':' news-card-img-fallback'}" src="${esc(safeUrl(imgUrl)||'MastersGymLogo.png')}" alt="${esc(imgAlt)||'Masters Gym'}" loading="lazy" decoding="async"${imgUrl?` style="object-position:${focus}"`:''} /></figure>
        <div class="news-card-text">
        <div class="news-meta">
          <span class="news-tag">${esc(tag)}</span>
          ${date?`<span class="news-date">${esc(date)}</span>`:''}
        </div>
        <h3 class="news-title">${esc(title)}</h3>
        <p class="news-card-teaser">${esc(teaser)}</p>
        ${body?`<button type="button" class="news-card-footer clickable" data-toggle-body="${footerId}">Läs mer →</button><p class="news-card-body" id="${footerId}">${esc(body)}</p>`:''}
        ${formHtml}
        </div>
      </div>`;
    }).join('');
    newsGrid.querySelectorAll('.news-card-img').forEach(mgFitMedia);
    newsGrid.querySelectorAll('.news-interest-form').forEach(f=>{
      f.addEventListener('submit',e=>submitNewsForm(e,f.id,f.dataset.title||''));
    });
    newsGrid.querySelectorAll('[data-toggle-body]').forEach(btn=>{
      btn.addEventListener('click',()=>{
        const el=document.getElementById(btn.dataset.toggleBody);
        if(!el)return;
        el.classList.toggle('open');
        btn.textContent=el.classList.contains('open')?'Visa mindre ←':'Läs mer →';
      });
    });
  }catch(err){
    newsGrid.innerHTML='<p style="color:var(--muted);font-size:14px">Kunde inte ladda nyheter.</p>';
  }
}
loadNews();

function submitNewsForm(e,formId,postTitle){
  e.preventDefault();
  const form=document.getElementById(formId);
  if(!FORMSPREE_ENDPOINT){
    console.warn('FORMSPREE_ENDPOINT is not set — form submissions have nowhere to go yet.');
    alert('Formuläret är inte klart att skicka ännu. Kontakta oss direkt under tiden.');
    return false;
  }
  const fd=new FormData(form);
  fd.append('inlägg',postTitle);
  const btn=form.querySelector('.news-interest-submit');
  const sent=form.querySelector('.news-interest-sent');
  btn.disabled=true;
  fetch(FORMSPREE_ENDPOINT,{method:'POST',body:withFormKey(fd),headers:{'Accept':'application/json'}})
    .then(res=>{
      if(res.ok){
        form.querySelectorAll('input,textarea,button.news-interest-submit').forEach(el=>el.style.display='none');
        sent.style.display='block';
      }else{
        btn.disabled=false;
        alert('Något gick fel. Försök igen eller kontakta oss direkt.');
      }
    })
    .catch(()=>{btn.disabled=false;alert('Något gick fel. Försök igen eller kontakta oss direkt.');});
  return false;
}

const mapEl=document.getElementById('map');
if(mapEl&&window.L){
  const map=L.map('map',{scrollWheelZoom:false}).setView([59.3293,18.0440],15);
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',{attribution:'© OpenStreetMap'}).addTo(map);
  const icon=L.divIcon({className:'',html:'<div style="width:14px;height:14px;background:#74C1BB;border-radius:50%;border:2px solid #080808;box-shadow:0 0 0 4px rgba(116,194,188,0.3);"></div>',iconSize:[14,14],iconAnchor:[7,7]});
  const marker=L.marker([59.3293,18.0440],{icon,alt:'Masters Gym Stockholm, Norra Agnegatan 36',title:'Masters Gym Stockholm'}).addTo(map).bindPopup('<strong>Masters Gym Stockholm</strong><br>Norra Agnegatan 36').openPopup();
  const markerEl=marker.getElement();
  if(markerEl) markerEl.setAttribute('aria-label','Masters Gym Stockholm, Norra Agnegatan 36');
}

const revealObserver=new IntersectionObserver(entries=>{entries.forEach(e=>{if(e.isIntersecting){e.target.classList.add('visible');revealObserver.unobserve(e.target);}});},{threshold:0.12,rootMargin:'0px 0px -40px 0px'});
document.querySelectorAll('.reveal,.reveal-left,.reveal-right,.reveal-stagger,.reveal-h2,.values-composition').forEach(el=>revealObserver.observe(el));

function animateCounter(el,target,duration=1800){const num=parseInt(target);if(isNaN(num))return;const start=performance.now();function update(now){const p=Math.min((now-start)/duration,1);const e=1-Math.pow(1-p,3);el.textContent=Math.floor(e*num);if(p<1)requestAnimationFrame(update);else el.textContent=target;}requestAnimationFrame(update);}
const counterObserver=new IntersectionObserver(entries=>{entries.forEach(e=>{if(e.isIntersecting){animateCounter(e.target,e.target.getAttribute('data-target'));counterObserver.unobserve(e.target);}});},{threshold:0.5});
document.querySelectorAll('.about-stat-num').forEach(el=>{el.setAttribute('data-target',el.textContent.trim());counterObserver.observe(el);});

function addScheduleAnimations(){
  document.querySelectorAll('.schedule-card').forEach((card,i)=>{
    card.style.opacity='0';card.style.transform='translateX(-20px)';
    card.style.transition=`opacity .4s ease ${i*.07}s,transform .4s cubic-bezier(.22,.61,.36,1) ${i*.07}s`;
    setTimeout(()=>{card.style.opacity='1';card.style.transform='translateX(0)';},50);
  });
}

const translations={sv:{bot_greeting:'Snabbhjälp',nav_tagline:'Kick- & Thaiboxning · Stockholm 2016',nav_about:'Om oss',nav_classes:'Våra pass',nav_kids:'Barn & Junior',nav_schedule:'Schema',nav_memberships:'Medlemskap',nav_corporate:'Företag',nav_pt:'PT',nav_coaches:'Coacher',nav_news:'Nyheter',nav_contact:'Kontakt',nav_cta_trial:'Boka provpass',nav_cta_member:'Bli medlem',hero_price:'200 kr',hero_price_note:'första passet',modal_title:'BOKA PROVPASS',modal_sub:'Första passet kostar 200 kr. Du får låna handskar. Vi svarar inom 24 timmar.',modal_schedule_hint_q:'Osäker på när du kan träna?',modal_schedule_hint_link:'Se schemat här →',modal_name:'Ditt namn',modal_email:'E-postadress',modal_phone:'Telefonnummer (valfritt)',modal_select:'Vilket pass intresserar dig?',modal_select_ph:'Välj pass',modal_opt1:'Nybörjarpass',modal_opt2:'Fortsättningspass',modal_opt3:'Boxning',modal_opt4:'Fyspass',modal_opt5:'Barnträning',modal_opt6:'Företagsträning',modal_opt9:'Morgon/Lunch',modal_opt7:'Vet inte ännu',modal_opt8:'PT med Thamer',modal_opt10:'PT med Tanja',modal_ref_placeholder:'Hur hörde du talas om oss? (valfritt)',modal_ref1:'Instagram',modal_ref2:'Facebook',modal_ref3:'TikTok',modal_ref4:'Google',modal_ref5:'Vän eller medlem',modal_ref6:'Gick förbi',modal_ref7:'Annat',modal_submit:'Skicka förfrågan →',modal_note:'Ingen bindningstid.',privacy_note:'Vi använder dina uppgifter bara för att svara dig.',privacy_link:'Integritetspolicy',footer_privacy:'Integritetspolicy',modal_sent:'Skickat! Vi hör av oss snart.',hero_eyebrow:'Thaiboxning & kickboxning · Kungsholmen',hero_everybody:'EVERYONE',hero_desc:'Kick- och thaiboxning för alla nivåer. Från nybörjare till världsmästare.',hero_corp_link:'Träning för ditt företag? Se företagspaket →',scroll:'Scroll',mq1:'HARD WORK • RESPECT • COMMUNITY • EVERYONE IS EQUAL •',mq2:'MASTERS GYM STOCKHOLM • NORRA AGNEGATAN 36 • KUNGSHOLMEN • GRUNDAT 2016 •',mq2_1:'MASTERS GYM STOCKHOLM',mq2_2:'NORRA AGNEGATAN 36',mq2_3:'KUNGSHOLMEN',mq2_4:'GRUNDAT 2016',values_label:'Våra värderingar',values_h2:'DISCIPLINE.\nRESPECT.\nCOMMUNITY.',val1_title:'HARD WORK',val1_text:'Oavsett om målet är bättre form eller ett VM-guld hjälper vi dig hela vägen.',val2_title:'RESPECT',val2_text:'Det spelar ingen roll var du kommer ifrån eller vilken nivå du har. Det som räknas är viljan att lära dig och respekten för andra.',val3_title:'COMMUNITY',val3_text:'Här kan du vara dig själv, träna hårt och få vänner för livet.',about_bar:'MASTERS GYM · STOCKHOLM · 2016',about_label:'Om Masters Gym',about_h2:'MER ÄN ETT GYM',about_tagline:'"See you soon, champion!"',band_label:'Svenska Kickboxningsförbundet',band_h2:'BÄSTA KLUBB',about_p1:'Masters Gym grundades 2016 på Kungsholmen och utnämndes till bästa klubb av Svenska Kickboxningsförbundet 2017, 2019 och 2026. Vi är kända för vår höga andel kvinnliga utövare och vår varma, välkomnande atmosfär.',about_p2:'Våra tränare hör till de mest meriterade i Sverige inom kick- och thaiboxning, och vår egen Sofia är uttagen som landslagsfighter av Svenska Kickboxningsförbundet. Vi hjälper varandra mot målet, oavsett om det är bättre form eller en guldmedalj.',about_p3:'Gymmet ligger på Norra Agnegatan 36, 10 minuter till fots från Centralstationen. Närmaste T-bana: Rådhuset.',stat1:'Grundat',stat2:'Bästa klubb',stat3_num:'Alla',stat3:'Nivåer välkomna',test1_quote:'"Masters Gym är som min extra familj."',test1_author:'— Medlem',test2_quote:'"Min son önskar att det var barnträning varje dag."',test2_author:'— Mamma till en av våra yngsta',reviews_label:'Recensioner',reviews_h2:'VAD MEDLEMMARNA SÄGER',reviews_sub:'Riktiga röster från gymmet, direkt från Google.',reviews_rating_suffix:'· 83 recensioner på Google',reviews_swipe_hint:'Svep för fler recensioner',reviews_cta:'Lämna en recension på Google →',faq_label:'Vanliga frågor',faq_h2:'FAQ',faq_sub:'Svar på det du undrar innan du kliver in för första gången.',faq_q1:'Måste jag vara vältränad för att börja?',faq_a1_pre:'Nej. ',faq_a1_link:'Alla pass',faq_a1_post:' är byggda för att fungera oavsett var du står idag. Vi anpassar tempo och intensitet efter gruppen, inte tvärtom.',faq_q2:'Måste jag sparras?',faq_a2:'Nej, sparring är alltid frivilligt och sker bara i grupper där det är relevant, med rätt skyddsutrustning.',faq_q4:'Får jag låna utrustning första gången?',faq_a4_pre:'Ja, vid ',faq_a4_link:'provpasset',faq_a4_post:' står vi för handskar och det du behöver för att testa på riktigt.',faq_q5:'Vilken ålder gäller för barnträning?',
faq_q6:'Jag har aldrig tränat kampsport, kan jag börja hos er?',
faq_a6:'Absolut. Nybörjarpassen är gjorda för det, vi börjar med grunderna (slag, sparkar, fotarbete) och bygger på därifrån. Du behöver inte kunna någonting innan ditt första pass.',
faq_q7:'Vad är skillnaden mellan thaiboxning och kickboxning?',
faq_a7:'Båda är stående kampsporter med slag, sparkar och fotarbete. Thaiboxning (muaythai) innehåller även knän, armbågar och clinch. Som nybörjare behöver du inte kunna skillnaden, du hittar din stil längs vägen.',
faq_q8:'Hur skiljer sig kampsport från ett vanligt gympass?',
faq_a8:'På gymmet tränar du ofta en muskelgrupp i taget. I kampsport jobbar hela kroppen samtidigt, balans, koordination och tajming, så du bygger både kondition och en färdighet samtidigt.',
faq_a5_pre:'Se ',faq_a5_post:'-sidan för fullständig åldersindelning och nivåer.',coach_bar:'MASTERS GYM · HEAD COACH',coach_label:'Head Coach',coach_text:'Thamer är huvudtränaren på Masters Gym med imponerande internationell meritlista.',coach_quote:'"Jag älskar kickboxning. Det ger självförtroende och vänner för livet!"',ct1:'Iraq Champion',ct2:'Arabian Champion',ct3:'Fighter of the Year',ct4:'World Cup Champion — Pro Muay Thai',ct5:'World Cup Champion — Amatör Kickboxning',ct6:'Master of Muay Thai (Ajarn)',coach_intl:'Internationella tävlingar i Thailand, Ukraina, Italien, Serbien m.fl.',coaches_link:'Se alla instruktörer →',coaches_label:'Instruktörer',coaches_h2:'VÅRT TEAM',coaches_read_more:'Möt hela tränarteamet →',coach_badge_head:'Head Coach',coach_badge_coach:'Coach',coach_role_thamer:'Grundare & Head Coach',coach_bio_thamer:'Grundare av Masters Gym. Iraq Champion, Arabian Champion, World Cup 2003, Ajarn 2009.',coach_role_andy:'Kickboxning & Thaiboxning',coach_bio_andy:'Andy har tränat sedan 2011. Andy håller i lunchpass samt nybörjarpass, ofta med thaistil.',coach_role_christian:'Instruktör',coach_bio_christian:'Har tränat så länge vi kan minnas! Idag har Cribba lagt tävlandet på hyllan men håller lunchpass på Masters Gym.',coach_role_tanja:'Nybörjar- & fyspass',coach_bio_tanja:'Tanja har tränat kickboxning sedan 2010 och varit coach på Masters Gym sedan 2022. Tanja håller både nybörjar- och fyspass.',coach_role_joonas:'Barnträning & morgonpass',coach_bio_joonas:'Joonas är en av Masters Gyms barnledare sedan 2014 och coachar även morgonpasset. Engagerad och erfaren tränare för våra yngsta utövare.',fight_label:'Tävling',fight_h2:'EVENT',event_upcoming_label:'Kommande',event_tba:'Datum meddelas snart',event_img_placeholder:'Bild kommer',classes_label:'Träning',classes_h2:'VÅRA PASS',classes_intro:'Ny på kampsport eller van i ringen? Hitta rätt pass för din nivå.',sched_teaser_label:'Schema',sched_teaser_h2:'NÄSTA PASS',sched_teaser_full:'Se hela schemat',timeline_h1:'Din väg framåt',timeline_h2:'Pass för alla',dropin_intro:'Vi erbjuder träning som passar in i vardagen, oavsett mål eller schema.',timeline_more:'Mer information',path1_title:'Nybörjarpass',path1_text:'Grunderna. Alla börjar här, ingen erfarenhet krävs.',path2_title:'Fortsättningspass',path2_text:'När nivå 1 & 2 är klara. Taktik, teknik och sparring.',path3_title:'Tävlingsgrupp',path3_text:'På inbjudan av huvudtränaren, för dig som vill tävla.',finder_title:'Hitta rätt träning för dig',finder_sub:'Välj det alternativ som stämmer bäst in på dig.',finder_q1:'Är helt ny inom kick- eller thaiboxning',finder_q2:'Har tränat kampsport tidigare',finder_q3:'Vill tävla',finder_q4:'Vill ha personlig träning',finder_q5:'Vill motionera',finder_q6:'Vill träna med mitt företag',finder_q7:'Söker träning för mitt barn',finder_next:'Nästa tillfälle:',finder_r1_title:'Nybörjarpass',finder_r1_text:'Perfekt start. Vi går igenom grunderna tillsammans, inga förkunskaper behövs.',finder_r2_title:'Fortsättningspass',finder_r2_text:'Boka ett provpass så placerar tränaren dig i rätt grupp utifrån din erfarenhet.',finder_r3_title:'Tävlingsgrupp',finder_r3_text:'Tävlingsgruppen bestäms av huvudtränaren. Kontakta oss så pratar vi om dina mål.',finder_r3_cta:'Kontakta oss',finder_r4_title:'PT med Thamer & Tanja',finder_r4_text:'Skräddarsydd träning från amatör till elitnivå, i din egen takt.',finder_r5_title:'Boxning, Fyspass eller Morgon/Lunch',finder_r5_text:'Drop-in träning för alla nivåer, ingen tävling. Boxning visas här, men Fyspass och Morgon/Lunch passar precis lika bra.',finder_all_link:'Se alla pass',class1_tag:'Nivå 1 & 2 · Alla välkomna',class1_title:'NYBÖRJARPASS',class1_tagline:'Grunderna i kick- och thaiboxning. Inga förkunskaper krävs.',class2_tagline:'Längre kombinationer, teknisk utveckling och sparring.',class3_tagline:'För dig som vill tävla. Bestäms av huvudtränaren.',class4_tagline:'Funktionell träning för hela kroppen. Du kommer svettas!',class5_tagline:'Skräddarsydd träning från amatör till elitnivå.',class6_tagline:'Rena boxningspass med fokus på teknik. Motionsträning, ej tävling.',class7_tagline:'Träning som passar in i ett hektiskt arbetsschema.',class1_text:'Alla som är nyfikna på kick- och thaiboxning är välkomna – inga förkunskaper krävs. Du lär dig grunderna i slag, sparkar och teknik samtidigt som du bygger upp kondition, koordination och självförtroende. Träningen kombinerar teknik, enklare kombinationer och kortare fyspass.',class1_format:'60 minuter med grundtekniker, blockträning och stretch.',class1_equip:'Lånehandskar finns att låna. När du vill ta nästa steg rekommenderar vi lindor för extra stöd, som finns att köpa i receptionen. Vi hjälper dig gärna att visa hur de används.',class2_tag:'Min. 2 terminer',class2_title:'FORTSÄTTNINGSPASS',class2_text:'När man har klarat av nivå 1 och 2 av nybörjarpassen är man redo att gå vidare till fortsättningsgruppen. I fortsättningspassen fokuserar vi på taktik, teknik samt sparring med full kontroll av coach.',class2_text2:'På den här nivån utvecklar vi tekniken ytterligare genom att träna längre kombinationer med slag, sparkar och knän. Vi arbetar mer med timing, distans, rörelse och försvar, samtidigt som tempot blir högre. Du får även lära dig att läsa motståndaren, skapa öppningar och använda teknikerna i olika situationer.',class2_format:'60 minuters pass med tekniker och mer avancerade kombinationer med mits, sparringövningar, lätt fri sparring, blandat med fysträning och stretch.',class2_equip:'Egna handskar, benskydd och lindor. Tandskydd, hjälm och suspensoar vid sparring.',class3_tag:'På inbjudan',class3_title:'TÄVLINGSGRUPP',class3_text:'Det är huvudtränaren som bestämmer vem som får ingå i tävlingsgruppen. Prata med Thamer och hör efter hur du bäst når dina mål att tävla och ingå i Masters Gyms tävlingsgrupp.',class3_equip:'',class4_tag:'Alla nivåer',class4_title:'FYSPASS',class4_text:'Fyspassen är ett komplement till de övriga passen för att förbättra styrka och kondition. Passen är cirkelfyspass med blandade stationer. Alla nivåer är välkomna.',class4_equip:'Träningen sker barfota. Ta med lätta kläder, liten handduk och vattenflaska.',class5_tag:'Personlig träning',class5_title:'PT PÅ MASTERS GYM',pt_page_h1:'PT MED THAMER & TANJA',pt_page_sub:'Skräddarsydd personlig träning med två av våra coacher, för dig eller ditt barn. Välj den tränare som passar dina mål.',pt_book_thamer:'Boka PT med Thamer',pt_book_tanja:'Boka PT med Tanja',tanja_bar:'MASTERS GYM · COACH',tanja_label:'Coach · PT',tanja_pt_text:'Tanja har tränat kickboxning sedan 2010 och varit coach på Masters Gym sedan 2022. Hon håller i våra nybörjar- och fyspass, och passar perfekt om du vill komma igång, bygga grundteknik eller komma i form i din egen takt.',class6_tag:'Alla nivåer',class6_title:'BOXNING',class7_tag:'Alla nivåer',class7_title:'MORGON/LUNCH',class5_text:'Från amatör till elitnivå.',class6_text:'Rena boxningspass med mycket fokus på teknik. Boxningspassen är för alla nivåer med inriktning motionsträning, ej tävling.',class7_text:'Perfekta pass för att få in träning i ett hektiskt arbetsschema. Både morgon- och lunchpassen är för alla nivåer för de som vill ha tuff träning.',pt1_label:'1 timme',pt2_label:'5 × 1 timme',pt3_label:'10 × 1 timme',pt_kids_label:'PT för barn',pt_pricing_heading:'Priser',pt_price_toggle:'Se priser',pt4_label:'1 timme',pt5_label:'5 × 1 timme',pt6_label:'10 × 1 timme',pt_cta:'Boka PT-pass',pt_cta_card:'Boka PT-timme',pt_contact_cta:'Kontakta oss',pt_read_more:'Läs mer & se priser →',pt_value:'Träna med Thamer, världsmästare och huvudtränare, eller Tanja, coach för nybörjar- och fyspass. Skräddarsydd träning från nybörjare till elitnivå.',pt_check1:'Lär dig snabbare',pt_check2:'Förbered inför tävling',pt_check3:'Kom i form',pt_check4:'Förbättra tekniken',book_trial:'Boka provpass',book_arrow:'Boka →',schedule_h2:'SCHEMA',schedule_intro:'Lägg till schemat i din kalender en gång — ändringar, nya pass och nya tider dyker upp av sig själva.',schedule_subscribe_btn:'Prenumerera på schemat',schedule_pdf_btn:'Ladda ner veckoschema (PDF)',schedule_swipe_hint:'Svep för fler dagar',sub_modal_title:'PRENUMERERA PÅ SCHEMAT',sub_modal_sub:'Ändras något i schemat — ny tid, nytt pass, något ställs in — uppdateras det automatiskt i din kalender. Du behöver aldrig kolla sajten för att veta vad som gäller.',sub_full_title:'Fullständigt schema',sub_full_desc:'Hela schemat, alltid aktuellt — utan att du behöver tänka på det.',sub_nyborjare_title:'Nybörjare',sub_nyborjare_desc:'Nybörjarpass och Fortsättning & Nybörjare.',sub_fortsattning_title:'Fortsättning',sub_fortsattning_desc:'Pass från nivå 2 och uppåt, inklusive sparring.',sub_barn_title:'Barn & Junior',sub_barn_desc:'Barnträning och Juniorpass.',sub_oppna_title:'Alla nivåer',sub_oppna_desc:'Pass du kan gå på oavsett hur länge du tränat — fys, lunch, morgon och boxning.',sub_class_one:'pass',sub_class_many:'pass',sub_modal_multi:'Du kan prenumerera på flera. Varje val läggs till som en egen kalender som du kan färgsätta och slå av och på var för sig.',sub_boxning_title:'Boxning',sub_boxning_desc:'Endast boxningspassen.',sub_nyborjare_title:'Nybörjarpass',sub_nyborjare_desc:'Endast nybörjarvänliga pass.',sub_subscribe_btn:'Prenumerera',sub_copy_btn:'Kopiera länk',sub_copied_btn:'Kopierat!',sub_modal_note:'Fungerar med Apple Kalender, Google Kalender och Outlook. På Apple/iPhone öppnar "Prenumerera" kalendern direkt. På Google/Outlook: klicka "Kopiera länk" och klistra in under "Lägg till kalender → Från URL".',schedule_loading:'Laddar schema...',schedule_alerts_btn:'Få avisering vid ändringar',alerts_modal_title:'FÅ AVISERING VID ÄNDRINGAR',alerts_modal_sub:'Du får bara ett mejl när något faktiskt ändras — inställt pass, ny tid, tillfälligt schema. Inget annat.',alerts_email_placeholder:'E-postadress',alerts_submit:'Prenumerera på aviseringar',alerts_sending:'Skickar...',alerts_sent:'Klart! Du får mejl vid ändringar.',alerts_error:'Något gick fel. Försök igen.',alerts_unset:'Aviseringar är inte aktiverade ännu.',alerts_note:'Du kan avsluta prenumerationen när du vill, en länk för det finns i varje mejl.',schedule_note:'Schemat uppdateras varje säsong.',schedule_full:'Se fullständigt schema →',memberships_label:'Priser',news_read_more:'Läs nyheten',back_home:'Tillbaka till startsidan',coaches_sub:'Erfarna och engagerade tränare för alla nivåer, från nybörjare till tävlingsgrupp.',kids_lead:'Trygg och strukturerad thai- och kickboxning för barn och ungdomar 6–17 år på Kungsholmen, från första passet till tävlingsnivå.',corp_title:'FÖRETAGS\u00adTRÄNING',corp_lead:'Privata gruppass, morgonträning med frukost och teambuilding för ert företag. Vi lägger upp passet efter er grupp, oavsett nivå.',pt_jump_label:'Gå till tränare',schedule_day_empty:'Inga pass den här dagen.',mship_h2:'MEDLEMSKAP',mship_sub:'Träna så mycket du vill med autogiro, eller välj klippkort eller årskort.',mship_tab12:'12 mån',mship_tab6:'6 mån',mship_unit:'kr/mån',mship_join:'Bli medlem',mship_more:'Fler sätt att träna',mship_pack:'Klippkort 10 pass',mship_junior:'Junior 13–17 år',memberships_h2:'VÄLJ MEDLEMSKAP SOM PASSAR DIG',memberships_sub:'Flera betalningsalternativ och medlemskap för alla nivåer — hitta det som passar dig bäst.',memberships_tier1:'Mest populära medlemskap',mem2_check1:'Obegränsat antal pass',mem2_check2:'12 månaders bindningstid',mem2_check3:'Passar de flesta medlemmar',mem2_check4:'Enkel och smidig betalning',mem3_check1:'Obegränsat antal pass',mem3_check2:'6 månaders bindningstid',mem3_check3:'Flexibelt alternativ',mem3_check4:'Enkel och smidig betalning',mem4_check1:'För dig mellan 13–17 år',mem4_check2:'6 månaders bindningstid',mem4_check3:'Obegränsat antal pass',mem4_check4:'Rabatterat pris för ungdomar',mem5_check1:'10 pass utan slutdatum',mem5_check2:'Träna när det passar dig',mem5_check3:'Kan delas med en vän',mem6_check1:'Ett år i förskott',mem6_check2:'Obegränsat antal pass',mem6_check3:'Engångsbetalning',mem1_check1:'Prova ett pass',mem1_check2:'Utan att binda dig',mem1_check3:'Ingen utrustning behövs',memf1_title:'Tillgång till gymmet',memf1_text:'Träna på hög nivå med kvalitativ utrustning.',memf2_title:'Alla grupppass',memf2_text:'Delta på alla våra grupppass utan extra kostnad.',memf3_title:'Ingen registreringsavgift',memf3_text:'Du betalar ingen extra startavgift.',memf4_title:'Enkel hantering',memf4_text:'Hantera ditt medlemskap enkelt online.',mem_cta_q:'Söker du andra betalningsalternativ?',mem_cta_all:'Visa alla medlemskap →',mem_cta_secure:'🔒 Säker betalning via Gymcontrol',mem1_ribbon:'Prova på',mem1_title:'Provpass',mem1_price:'200 kr',mem1_desc:'Prova utan att binda dig.',mem2_ribbon:'Bäst värde',mem2_title:'Autogiro 12 mån',mem2_price:'649 kr / mån',mem2_desc:'Obegränsat. 12 mån.',mem3_ribbon:'Flexibelt',mem3_title:'Autogiro 6 mån',mem3_price:'699 kr / mån',mem3_desc:'Obegränsat. 6 mån.',mem4_ribbon:'Ungdom',mem4_title:'Junior',mem4_price:'599 kr / mån',mem4_desc:'Rabatterat för ungdomar.',mem5_ribbon:'10 pass',mem5_title:'Klippkort',mem5_price:'1 500 kr',mem5_desc:'10 pass utan slutdatum.',mem5_btn:'Köp klippkort →',mem6_ribbon:'Helår',mem6_title:'Årskort',mem6_price:'7 750 kr',mem6_desc:'Ett år i förskott.',mem6_btn:'Köp årskort →',join_gymcontrol:'Bli medlem →',mem_cta_text:'Osäker? Kom in på ett provpass för 200 kr.',corp_label:'För företag',corp_h2:'TRÄNA TILLSAMMANS. PRESTERA BÄTTRE.',corp_p1:'Skräddarsydda träningslösningar för företag och team.',corp_p2:'Morgonpass, teambuilding och gruppass.',corp_f1_title:'Morgonträning',corp_f1_text:'Kickstart dagen med träning, och ät frukost tillsammans efteråt om hungern slår till — innan arbetsdagen sätter igång.',corp_f2_title:'Teambuilding',corp_f2_text:'Svensexor, möhippor, födelsedags- och barnkalas, eller ett kul upplägg för kompisgänget.',corp_f4_title:'Gruppass',corp_f4_text:'Som engångsevent eller abonnemang, t.ex. en gång i veckan under hela terminer.',corp_f5_title:'Lokal & catering',corp_f5_text:'Vi hyr ut vår lokal och kan ordna catering till ert event.',corp_cta:'Boka företagsträning',corp_cta_note:'Skräddarsydd offert inom 24 timmar. Inga bindande avtal.',corp_read_more:'Läs mer om företagsträning →',kids_label:'Barn & junior',kids_h2:'THAI- & KICKBOXNING FÖR BARN',kids_tabs_label:'Välj grupp',kids_tab_barn:'Barn 6–11 år',kids_tab_junior1:'Junior 12–14 år',kids_tab_junior2:'Junior 15–17 år',kids_p1:'Strukturerad träning med respekt och disciplin.',kids_p2:'Säker miljö med erfarna tränare.',kids_junior1_p1:'Fokus på att utveckla tekniker och längre kombinationer. Vi tar din kampsport till nästa nivå, och gör dig som vill redo att närma dig avancerad träning och sparring.',kids_junior1_p2:'Möjlighet att avancera mot tävling.',kids_p1_niva1:'Nivå 1: Fokus på grunderna – sparkar, slag och fotarbete, samt kondition, styrka och smidighet. Inga tidigare erfarenheter krävs. Vi tar hjälp av mitsar. 60 minuters pass med grundtekniker, enklare kombinationer och blockträning blandat med kortare fysträning och stretch.',kids_p1_niva2:'Nivå 2: Mindre lek och mer allvar. Tränar med mitsar och på olika sparringsituationer. 60 minuters pass med grundtekniker, avancerade kombinationer och blockträning blandat med kortare fysträning och stretch. Utöver vanliga passen får nivå 2 delta i sparring, men i väldigt kontrollerade former och med rätt utrustning.',kids_p1_equip:'Utrustning nivå 2: benskydd, tandskydd, handskar, hjälm och suspensoar. Hjälm och tandskydd är krav vid sparring.',kids_junior_equip:'Egna handskar, benskydd, suspensoar och lindor. Hjälm och tandskydd vid sparring.',kids_safety_note:'Gymmet arbetar aktivt för att säkerställa en trygg miljö för unga. Vi tillåter inte mobbning eller annat opassande beteende, och har löpande dialoger om respekt och kamratskap.',kids_faq_label:'Vanliga frågor',kids_faq_h2:'FRÅGOR FRÅN FÖRÄLDRAR',kids_faq_q1:'Behöver mitt barn ha tränat förut?',kids_faq_a1:'Nej. Nivå 1 är för barn utan tidigare erfarenhet, och vi börjar med grunderna i sparkar, slag och fotarbete.',kids_faq_q2:'Vilken utrustning behövs?',kids_faq_a2:'Nivå 1 behöver ingen egen utrustning från start. På nivå 2 behövs benskydd, tandskydd, handskar, hjälm och suspensoar, och hjälm och tandskydd är krav vid sparring.',kids_faq_q3:'Är sparring obligatoriskt?',kids_faq_a3:'Nej. Sparring sker bara från nivå 2 och uppåt, i väldigt kontrollerade former och med rätt utrustning.',kids_faq_q4:'Vad är skillnaden mellan thaiboxning och kickboxning?',kids_faq_a4:'Båda är stående kampsporter med slag, sparkar och fotarbete. Thaiboxning innehåller även knän, armbågar och clinch. Barnen lär sig grunderna i båda.',vp_label:'Thai- & kickboxning',footer_thai:'Thaiboxning i Stockholm',footer_kick:'Kickboxning i Stockholm',faq_kw_pre:'Läs mer om ',faq_kw_thai:'thaiboxning',faq_kw_and:' och ',faq_kw_kick:'kickboxning',vp_intro:'Thaiboxning och kickboxning på Kungsholmen för alla nivåer, från ditt första pass till tävling. Inga förkunskaper krävs.',vp_steps_h:'Så börjar du',vp_s1_t:'Boka ett provpass för 200 kr.',vp_s1_p:'Ingen bindningstid, vi svarar inom 24 timmar.',vp_s2_t:'Ta med träningskläder och vattenflaska.',vp_s2_p:'Handskar kan du låna, du behöver ingen egen utrustning första gången.',vp_s3_t:'Hitta din nivå.',vp_s3_p:'Är du ny börjar du på nybörjarpasset. Har du tränat förut hjälper tränaren dig hitta rätt grupp.',vp_faq_label:'Vanliga frågor',vp_faq_h2:'FRÅGOR FRÅN NYBÖRJARE',vp_faq_q1:'Måste jag vara vältränad för att börja?',vp_faq_a1:'Nej. Alla pass är byggda för att fungera oavsett var du står idag. Vi anpassar tempo och intensitet efter gruppen.',vp_faq_q2:'Får jag låna utrustning första gången?',vp_faq_a2:'Ja. Till provpasset lånar vi ut handskar och allt du behöver för att testa på riktigt.',vp_faq_q3:'Måste jag sparras?',vp_faq_a3:'Nej. Sparring är alltid frivilligt och sker bara i grupper där det är aktuellt, med rätt skyddsutrustning.',vp_faq_q4:'Vad är skillnaden mellan thaiboxning och kickboxning?',vp_faq_a4:'Båda är stående kampsporter med slag, sparkar och fotarbete. Thaiboxning innehåller även knän, armbågar och clinch. På våra pass lär du dig grunderna i båda.',kids_junior2_p1:'Fokus på att utveckla tekniker och längre kombinationer. Vi tar din kampsport till nästa nivå, och gör dig som vill redo att närma dig avancerad träning och sparring.',kids_junior2_p2:'Möjlighet att avancera mot tävling.',kids_age1:'Barn 6–11 år',kids_age2:'Junior 12–14 år',kids_age3:'Terminskort',kids_age4:'Junior 15–17 år',kids_cta:'Anmäl ditt barn',kids_read_more:'Läs mer om barn & junior →',news_label:'Nyheter',news_h2:'SENASTE NYTT',news_teaser_link:'Se alla nyheter →',social_h2:'FRÅN GYMMET',social_ig:'Instagram →',social_fb:'Facebook →',social_tt:'TikTok →',contact_h2:'KONTAKT',contact_sub:'Välkommen till oss i Kungsholmen.',contact_addr_label:'Adress',contact_metro_label:'T-bana',contact_metro:'Rådhuset · blå linjen',contact_phone_label:'Telefon',contact_social_label:'Sociala medier',contact_hours_label:'Öppettider',contact_hours:'30 min innan första passet och 30 min efter sista',open_maps:'Öppna i Maps',footer_sub:'Stockholm · Kick- & Thaiboxning · Est. 2016',footer_nav:'Navigera',footer_contact:'Kontakt',footer_copy:'© Masters Gym Stockholm 2026',footer_built:'Built by Stormie Studios',banner_notice_prefix:'🚧 Sajt under uppbyggnad, framtagen av ',},en:{bot_greeting:'Quick help',nav_tagline:'Kickboxing & Muay Thai · Stockholm 2016',nav_about:'About',nav_classes:'Classes',nav_kids:'Kids & Junior',nav_schedule:'Schedule',nav_memberships:'Memberships',nav_corporate:'Corporate',nav_pt:'PT',nav_coaches:'Coaches',nav_news:'News',nav_contact:'Contact',nav_cta_trial:'Book trial class',nav_cta_member:'Join now',hero_price:'200 SEK',hero_price_note:'first class',modal_title:'BOOK A TRIAL CLASS',modal_sub:'Your first class costs 200 SEK. You can borrow gloves. We reply within 24 hours.',modal_schedule_hint_q:'Not sure when you can train?',modal_schedule_hint_link:'See the schedule here →',modal_name:'Your name',modal_email:'Email address',modal_phone:'Phone (optional)',modal_select:'Which class interests you?',modal_select_ph:'Choose a class',modal_opt1:'Beginner class',modal_opt2:'Intermediate class',modal_opt3:'Boxing',modal_opt4:'Fitness class',modal_opt5:'Kids training',modal_opt6:'Corporate training',modal_opt9:"Morning/Lunch",modal_opt7:"Not sure yet",modal_opt8:'PT with Thamer',modal_opt10:'PT with Tanja',modal_ref_placeholder:'How did you hear about us? (optional)',modal_ref1:'Instagram',modal_ref2:'Facebook',modal_ref3:'TikTok',modal_ref4:'Google',modal_ref5:'Friend or member',modal_ref6:'Walked by',modal_ref7:'Other',modal_submit:'Send request →',modal_note:'No commitment.',privacy_note:'We only use your details to reply to you.',privacy_link:'Privacy policy',footer_privacy:'Privacy policy',modal_sent:"Sent! We'll be in touch soon.",hero_eyebrow:'Muay Thai & kickboxing · Kungsholmen',hero_everybody:'EVERYONE',hero_desc:'Kickboxing and Muay Thai for all levels. From beginner to world champion.',hero_corp_link:'Training for your company? See corporate packages →',scroll:'Scroll',mq1:'HARD WORK • RESPECT • COMMUNITY • EVERYONE IS EQUAL •',mq2:'MASTERS GYM STOCKHOLM • NORRA AGNEGATAN 36 • KUNGSHOLMEN • FOUNDED 2016 •',mq2_1:'MASTERS GYM STOCKHOLM',mq2_2:'NORRA AGNEGATAN 36',mq2_3:'KUNGSHOLMEN',mq2_4:'FOUNDED 2016',values_label:'Our values',values_h2:'DISCIPLINE.\nRESPECT.\nCOMMUNITY.',val1_title:'HARD WORK',val1_text:'Whether your goal is getting fit or a world title, we help you all the way.',val2_title:'RESPECT',val2_text:'It doesn\'t matter where you\'re from or what level you\'re at. What counts is wanting to learn and respecting others.',val3_title:'COMMUNITY',val3_text:'Here you can be yourself, train hard and make friends for life.',about_bar:'MASTERS GYM · STOCKHOLM · 2016',about_label:'About Masters Gym',about_h2:'MORE THAN A GYM',about_tagline:'"See you soon, champion!"',band_label:'Swedish Kickboxing Federation',band_h2:'BEST CLUB',about_p1:'Masters Gym was founded in 2016 on Kungsholmen and named best club by the Swedish Kickboxing Federation in 2017, 2019 and 2026. We\'re known for our high share of women training with us and our warm, welcoming atmosphere.',about_p2:"Some of Sweden's best coaches. Sofia is a national team fighter.",about_p3:'Norra Agnegatan 36, 10 min from Central Station. Metro: Rådhuset.',stat1:'Founded',stat2:'Best club',stat3_num:'All',stat3:'Levels welcome',test1_quote:'"Masters Gym is like my second family."',test1_author:'— Member',test2_quote:'"My son wishes there was kids training every day."',test2_author:'— Mother of one of our youngest',reviews_label:'Reviews',reviews_h2:'WHAT OUR MEMBERS SAY',reviews_sub:'Real voices from the gym, straight from Google.',reviews_rating_suffix:'· 83 reviews on Google',reviews_swipe_hint:'Swipe for more reviews',reviews_cta:'Leave a review on Google →',faq_label:'FAQ',faq_h2:'FAQ',faq_sub:'Answers to what you\'re wondering before you step in for the first time.',faq_q1:'Do I need to be in shape to start?',faq_a1_pre:'No. ',faq_a1_link:'Every class',faq_a1_post:' is built to work no matter where you\'re starting from. We adjust pace and intensity to the group, not the other way around.',faq_q2:'Do I have to spar?',faq_a2:'No, sparring is always optional and only happens in groups where it\'s relevant, with the right protective gear.',faq_q4:'Can I borrow equipment the first time?',faq_a4_pre:'Yes, for your ',faq_a4_link:'trial class',faq_a4_post:' we provide gloves and everything you need to try it out for real.',faq_q5:'What ages does kids training cover?',
faq_q6:"I've never trained a combat sport, can I still start here?",
faq_a6:"Absolutely. Beginner classes are built for exactly that, we start with the basics (punches, kicks, footwork) and build from there. You don't need to know anything before your first class.",
faq_q7:"What's the difference between Muay Thai and kickboxing?",
faq_a7:'Both are standing combat sports with punches, kicks and footwork. Muay Thai also includes knees, elbows and clinch. As a beginner you don\'t need to know the difference, you\'ll find your style along the way.',
faq_q8:'How is combat sport training different from a regular gym session?',
faq_a8:"At a regular gym you often train one muscle group at a time. In combat sports your whole body works together, balance, coordination and timing, so you build fitness and a real skill at the same time.",
faq_a5_pre:'See the ',faq_a5_post:' page for the full age breakdown and levels.',coach_bar:'MASTERS GYM · HEAD COACH',coach_label:'Head Coach',coach_text:'Thamer is the head coach with an impressive international record.',coach_quote:'"I love kickboxing. It builds confidence and friends for life!"',ct1:'Iraq Champion',ct2:'Arabian Champion',ct3:'Fighter of the Year',ct4:'World Cup Champion — Pro Muay Thai',ct5:'World Cup Champion — Amateur Kickboxing',ct6:'Master of Muay Thai (Ajarn)',coach_intl:'International competitions in Thailand, Ukraine, Italy, Serbia and more.',coaches_link:'Meet all coaches →',coaches_label:'Coaches',coaches_h2:'OUR TEAM',coaches_read_more:'Meet the whole coaching team →',coach_badge_head:'Head Coach',coach_badge_coach:'Coach',coach_role_thamer:'Founder & Head Coach',coach_bio_thamer:'Founder with an impressive international record.',coach_role_andy:'Kickboxing & Muay Thai',coach_bio_andy:'Andy has trained since 2011. Andy teaches the lunch class as well as the beginner class, often in a Muay Thai style.',coach_role_christian:'Coach',coach_bio_christian:'Has been training for as long as we can remember! These days Cribba has hung up his competition gloves but still teaches the lunch class at Masters Gym.',coach_role_tanja:'Beginner & fitness classes',coach_bio_tanja:'Tanja has trained kickboxing since 2010 and has been a coach at Masters Gym since 2022. Tanja teaches both beginner and fitness classes.',coach_role_joonas:'Kids Training & Morning Class',coach_bio_joonas:'Joonas has been one of Masters Gym\'s kids coaches since 2014 and also coaches the morning class. A dedicated and experienced coach for our youngest athletes.',fight_label:'Competition',fight_h2:'EVENT',event_upcoming_label:'Upcoming',event_tba:'Date to be announced',event_img_placeholder:'Photo coming soon',classes_label:'Training',classes_h2:'OUR CLASSES',classes_intro:'New to martial arts or at home in the ring? Find the right class for your level.',sched_teaser_label:'Schedule',sched_teaser_h2:'NEXT UP',sched_teaser_full:'View full schedule',timeline_h1:'Your path forward',timeline_h2:'Classes for everyone',dropin_intro:'We offer training that fits everyday life, whatever your goal or schedule.',timeline_more:'More information',path1_title:'Beginner class',path1_text:'The fundamentals. Everyone starts here, no experience needed.',path2_title:'Intermediate class',path2_text:'Once level 1 & 2 are complete. Tactics, technique and sparring.',path3_title:'Competition group',path3_text:'By invitation from the head coach, for those who want to compete.',finder_title:'Find the right training for you',finder_sub:'Choose the option that fits you best.',finder_q1:'Completely new to kickboxing or Muay Thai',finder_q2:'Has trained martial arts before',finder_q3:'Want to compete',finder_q4:'Want personal training',finder_q5:'Wants to stay active',finder_q6:'Want to train with my company',finder_q7:'Looking for training for my child',finder_next:'Next session:',finder_r1_title:'Beginner class',finder_r1_text:'The perfect start. We go through the fundamentals together, no experience needed.',finder_r2_title:'Intermediate class',finder_r2_text:'Book a trial class and the coach will place you in the right group based on your experience.',finder_r3_title:'Competition group',finder_r3_text:'The competition group is decided by the head coach. Get in touch and let\'s talk about your goals.',finder_r3_cta:'Get in touch',finder_r4_title:'PT with Thamer & Tanja',finder_r4_text:'Tailored training from beginner to elite level, at your own pace.',finder_r5_title:'Boxing, Fitness Class or Morning/Lunch',finder_r5_text:'Drop-in training for all levels, no competition. Boxing is shown here, but Fitness Class and Morning/Lunch fit just as well.',finder_all_link:'See all classes',class1_tag:'Level 1 & 2 · All welcome',class1_title:'BEGINNER CLASS',class1_tagline:'The fundamentals of kickboxing and Muay Thai. No experience needed.',class2_tagline:'Longer combinations, technical development and sparring.',class3_tagline:'For those who want to compete. Selected by the head coach.',class4_tagline:'Functional training for the whole body. You will sweat!',class5_tagline:'Tailored training from beginner to elite level.',class6_tagline:'Pure boxing classes with a focus on technique. Recreational, not competitive.',class7_tagline:'Training that fits into a busy work schedule.',class1_text:'Everyone curious about kickboxing and Muay Thai is welcome – no previous experience required. You\'ll learn the fundamentals of punches, kicks and technique while building conditioning, coordination and confidence. Training combines technique, simple combinations and short conditioning drills.',class1_format:'60 minutes of fundamental techniques, pad work and stretching.',class1_equip:'Gloves are available to borrow. When you\'re ready for the next step, we recommend hand wraps for extra support, available to buy at reception. We\'re happy to show you how to use them.',class2_tag:'Min. 2 terms',class2_title:'INTERMEDIATE CLASS',class2_text:'Once you have completed level 1 and 2 of the beginner classes, you are ready to move on to the intermediate group. In the intermediate classes we focus on tactics, technique and sparring under the coach\'s full control.',class2_text2:'At this level we develop technique further by training longer combinations of punches, kicks and knees. We work more on timing, distance, movement and defence, while the pace increases. You will also learn to read your opponent, create openings and use techniques in different situations.',class2_format:'60-minute sessions with techniques and more advanced combinations on pads, sparring drills, light free sparring, mixed with conditioning and stretching.',class2_equip:'Own gloves, shin guards and hand wraps required. Mouth guard, headgear and groin guard for sparring.',class3_tag:'By invitation',class3_title:'COMPETITION GROUP',class3_text:'It is the head coach who decides who joins the competition group. Talk to Thamer and find out how you can best reach your goals of competing and becoming part of the Masters Gym competition team.',class3_equip:'',class4_tag:'All levels',class4_title:'FITNESS CLASS',class4_text:'The fitness classes are a complement to the other classes, designed to improve strength and conditioning. These are circuit-style classes with mixed stations. All levels are welcome.',class4_equip:'Training is done barefoot. Bring light clothing, a small towel and a water bottle.',class5_tag:'Personal training',class5_title:'PT AT MASTERS GYM',pt_page_h1:'PT WITH THAMER & TANJA',pt_page_sub:'Tailored personal training with two of our coaches, for you or your child. Choose the coach who fits your goals.',pt_book_thamer:'Book PT with Thamer',pt_book_tanja:'Book PT with Tanja',tanja_bar:'MASTERS GYM · COACH',tanja_label:'Coach · PT',tanja_pt_text:'Tanja has trained kickboxing since 2010 and has been a coach at Masters Gym since 2022. She teaches our beginner and fitness classes, and is a great fit if you want to get started, build solid technique or get in shape at your own pace.',class6_tag:'All levels',class6_title:'BOXING',class7_tag:'All levels',class7_title:'MORNING/LUNCH',class5_text:'Amateur to elite. Book via contact form.',class6_text:'Pure boxing classes with a strong focus on technique. Open to all levels, geared towards recreational training rather than competition.',class7_text:'The perfect classes for fitting training into a busy work schedule. Both the morning and lunch classes are for all levels who want tough training.',pt1_label:'1 hour',pt2_label:'5 × 1 hour',pt3_label:'10 × 1 hour',pt_kids_label:'PT for kids',pt_pricing_heading:'Pricing',pt_price_toggle:'See pricing',pt4_label:'1 hour',pt5_label:'5 × 1 hour',pt6_label:'10 × 1 hour',pt_cta:'Book PT session',pt_cta_card:'Book a PT hour',pt_contact_cta:'Contact us',pt_read_more:'Learn more & see pricing →',pt_value:'Train with Thamer, world champion and head coach, or Tanja, coach for our beginner and fitness classes. Tailored training from beginner to elite level.',pt_check1:'Learn faster',pt_check2:'Prepare for competition',pt_check3:'Get in shape',pt_check4:'Improve your technique',book_trial:'Book trial class',book_arrow:'Book →',schedule_h2:'SCHEDULE',schedule_intro:'Add the schedule to your calendar once — changes, new classes and new times appear on their own.',schedule_subscribe_btn:'Subscribe to schedule',schedule_pdf_btn:'Download weekly schedule (PDF)',schedule_swipe_hint:'Swipe for more days',sub_modal_title:'SUBSCRIBE TO THE SCHEDULE',sub_modal_sub:'If anything in the schedule changes — a new time, a new class, something cancelled — it updates automatically in your calendar. You never have to check the site to know what\'s on.',sub_full_title:'Full schedule',sub_full_desc:'The whole schedule, always current — without you having to think about it.',sub_nyborjare_title:'Beginners',sub_nyborjare_desc:'Beginner classes and Intermediate & Beginner.',sub_fortsattning_title:'Intermediate',sub_fortsattning_desc:'Level 2 and above, sparring included.',sub_barn_title:'Kids & Juniors',sub_barn_desc:'Kids and junior classes.',sub_oppna_title:'All levels',sub_oppna_desc:'Classes you can join no matter how long you have trained — conditioning, lunch, morning and boxing.',sub_class_one:'class',sub_class_many:'classes',sub_modal_multi:'You can subscribe to several. Each one is added as its own calendar, so you can colour them and turn them on and off separately.',sub_boxning_title:'Boxing',sub_boxning_desc:'Boxing classes only.',sub_nyborjare_title:'Beginner classes',sub_nyborjare_desc:'Beginner-friendly classes only.',sub_subscribe_btn:'Subscribe',sub_copy_btn:'Copy link',sub_copied_btn:'Copied!',sub_modal_note:'Works with Apple Calendar, Google Calendar and Outlook. On Apple/iPhone, "Subscribe" opens your calendar directly. On Google/Outlook: click "Copy link" and paste it under "Add calendar → From URL".',schedule_loading:'Loading schedule...',schedule_alerts_btn:'Get notified of changes',alerts_modal_title:'GET NOTIFIED OF CHANGES',alerts_modal_sub:"You'll only get an email when something actually changes — a cancelled class, a new time, a temporary schedule. Nothing else.",alerts_email_placeholder:'Email address',alerts_submit:'Subscribe to alerts',alerts_sending:'Sending...',alerts_sent:"Done! You'll get an email when something changes.",alerts_error:'Something went wrong. Please try again.',alerts_unset:'Alerts are not set up yet.',alerts_note:'You can unsubscribe anytime — a link is included in every email.',schedule_note:'Schedule changes each season.',schedule_full:'View full schedule →',about_p2:'Our coaches are among the most decorated in Swedish kickboxing and Muay Thai, and our own Sofia has been selected as a national team fighter by the Swedish Kickboxing Federation. We help each other towards the goal, whether that\'s getting in shape or bringing home a gold medal.',memberships_label:'Pricing',news_read_more:'Read the news',back_home:'Back to home',coaches_sub:'Experienced, dedicated coaches for every level, from beginners to the competition team.',kids_lead:'Safe, structured Muay Thai and kickboxing for kids and teens aged 6–17 on Kungsholmen, from the first class to competition level.',corp_title:'CORPORATE TRAINING',corp_lead:'Private group classes, morning training with breakfast and team building for your company. We shape the session around your group, whatever the level.',pt_jump_label:'Go to coach',schedule_day_empty:'No classes this day.',mship_h2:'MEMBERSHIP',mship_sub:'Train as much as you like on direct debit, or pick a class pack or an annual pass.',mship_tab12:'12 mo',mship_tab6:'6 mo',mship_unit:'SEK/mo',mship_join:'Join now',mship_more:'More ways to train',mship_pack:'Class pack, 10 classes',mship_junior:'Junior 13–17',memberships_h2:'CHOOSE THE MEMBERSHIP THAT FITS YOU',memberships_sub:'Multiple payment options and memberships for every level — find what works best for you.',memberships_tier1:'Most popular memberships',mem2_check1:'Unlimited classes',mem2_check2:'12-month commitment',mem2_check3:'Fits most members',mem2_check4:'Easy, smooth payment',mem3_check1:'Unlimited classes',mem3_check2:'6-month commitment',mem3_check3:'A flexible option',mem3_check4:'Easy, smooth payment',mem4_check1:'For ages 13–17',mem4_check2:'6-month commitment',mem4_check3:'Unlimited classes',mem4_check4:'Discounted rate for youth',mem5_check1:'10 sessions, no expiry',mem5_check2:'Train on your own schedule',mem5_check3:'Can be shared with a friend',mem6_check1:'One year, paid upfront',mem6_check2:'Unlimited classes',mem6_check3:'One-time payment',mem1_check1:'Try a single class',mem1_check2:'No commitment',mem1_check3:'No equipment needed',memf1_title:'Access to the gym',memf1_text:'Train at a high level with quality equipment.',memf2_title:'All group classes',memf2_text:'Join any of our group classes at no extra cost.',memf3_title:'No registration fee',memf3_text:'You pay no extra sign-up fee.',memf4_title:'Easy management',memf4_text:'Manage your membership easily online.',mem_cta_q:'Looking for other payment options?',mem_cta_all:'View all memberships →',mem_cta_secure:'🔒 Secure payment via Gymcontrol',mem1_ribbon:'Trial',mem1_title:'Trial class',mem1_price:'200 SEK',mem1_desc:'Try a class with no commitment.',mem2_ribbon:'Best value',mem2_title:'Direct debit 12 mo',mem2_price:'649 SEK / mo',mem2_desc:'Unlimited. 12-month commitment.',mem3_ribbon:'Flexible',mem3_title:'Direct debit 6 mo',mem3_price:'699 SEK / mo',mem3_desc:'Unlimited. 6-month commitment.',mem4_ribbon:'Youth',mem4_title:'Junior',mem4_price:'599 SEK / mo',mem4_desc:'Discounted for young athletes.',mem5_ribbon:'10 classes',mem5_title:'Class pack',mem5_price:'1 500 SEK',mem5_desc:'10 classes, no expiry.',mem5_btn:'Buy class pack →',mem6_ribbon:'Full year',mem6_title:'Annual pass',mem6_price:'7 750 SEK',mem6_desc:'Pay upfront and save.',mem6_btn:'Buy annual pass →',join_gymcontrol:'Join now →',mem_cta_text:'Not sure? Come in for a trial class for 200 SEK.',corp_label:'For companies',corp_h2:'TRAIN TOGETHER. PERFORM BETTER.',corp_p1:'Tailored training solutions for companies and teams.',corp_p2:'Morning sessions, team building and group classes.',corp_f1_title:'Morning training',corp_f1_text:'Kickstart the day with training, and grab breakfast together afterwards if you\'re hungry — before the work day begins.',corp_f2_title:'Team building',corp_f2_text:'Stag dos, hen parties, birthdays and kids\' parties, or a fun day out for a group of friends.',corp_f4_title:'Group classes',corp_f4_text:'As a one-off event or a subscription, e.g. once a week for a full term.',corp_f5_title:'Venue & catering',corp_f5_text:'We rent out our venue and can arrange catering for your event.',corp_cta:'Book corporate training',corp_cta_note:'Custom quote within 24 hours. No binding contracts.',corp_read_more:'Learn more about corporate training →',kids_label:'Kids & junior',kids_h2:'MUAY THAI & KICKBOXING FOR KIDS',kids_tabs_label:'Choose group',kids_tab_barn:'Kids 6–11 years',kids_tab_junior1:'Junior 12–14 years',kids_tab_junior2:'Junior 15–17 years',kids_p1:'Structured training with respect and discipline.',kids_p2:'Safe environment with experienced coaches.',kids_junior1_p1:'Focus on developing technique and longer combinations. We take your martial art to the next level, getting you ready for more advanced training and sparring.',kids_junior1_p2:'Opportunity to advance towards competition.',kids_p1_niva1:'Level 1: Focus on the fundamentals – kicks, punches and footwork, plus conditioning, strength and mobility. No previous experience required. We use pad work. 60-minute sessions with fundamental techniques, simple combinations and blocking drills mixed with short conditioning and stretching.',kids_p1_niva2:'Level 2: Less play, more focus. Trains with pads and various sparring situations. 60-minute sessions with fundamental techniques, advanced combinations and blocking drills mixed with short conditioning and stretching. Beyond the regular classes, level 2 also takes part in sparring, in a very controlled format and with the right equipment.',kids_p1_equip:'Level 2 equipment: shin guards, mouth guard, gloves, headgear and groin guard. Headgear and mouth guard are required for sparring.',kids_junior_equip:'Own gloves, shin guards, groin guard and hand wraps. Headgear and mouth guard for sparring.',kids_safety_note:'The gym actively works to ensure a safe environment for young people. We do not tolerate bullying or other inappropriate behaviour, and we have ongoing conversations about respect and camaraderie.',kids_faq_label:'FAQ',kids_faq_h2:'QUESTIONS FROM PARENTS',kids_faq_q1:'Does my child need any experience?',kids_faq_a1:'No. Level 1 is for kids with no previous experience, and we start with the basics of kicks, punches and footwork.',kids_faq_q2:'What equipment is needed?',kids_faq_a2:'Level 1 needs no equipment of their own to start. Level 2 needs shin guards, a mouth guard, gloves, headgear and a groin guard, and headgear and a mouth guard are required for sparring.',kids_faq_q3:'Is sparring mandatory?',kids_faq_a3:'No. Sparring only happens from level 2 and up, in very controlled forms and with the right equipment.',kids_faq_q4:'What is the difference between Muay Thai and kickboxing?',kids_faq_a4:'Both are stand-up martial arts with punches, kicks and footwork. Muay Thai also includes knees, elbows and the clinch. The kids learn the basics of both.',vp_label:'Muay Thai & kickboxing',footer_thai:'Muay Thai in Stockholm',footer_kick:'Kickboxing in Stockholm',faq_kw_pre:'Read more about ',faq_kw_thai:'Muay Thai',faq_kw_and:' and ',faq_kw_kick:'kickboxing',vp_intro:'Muay Thai and kickboxing on Kungsholmen for all levels, from your first class to competition. No experience needed.',vp_steps_h:'How to get started',vp_s1_t:'Book a trial class for 200 SEK.',vp_s1_p:'No commitment, we reply within 24 hours.',vp_s2_t:'Bring workout clothes and a water bottle.',vp_s2_p:'You can borrow gloves, so you need no gear of your own the first time.',vp_s3_t:'Find your level.',vp_s3_p:'If you are new, you start in the beginner class. If you have trained before, the coach helps you find the right group.',vp_faq_label:'FAQ',vp_faq_h2:'QUESTIONS FROM BEGINNERS',vp_faq_q1:'Do I need to be in shape to start?',vp_faq_a1:'No. Every class is built to work no matter where you are starting from. We adjust pace and intensity to the group.',vp_faq_q2:'Can I borrow equipment the first time?',vp_faq_a2:'Yes. For your trial class we lend you gloves and everything you need to try it out for real.',vp_faq_q3:'Do I have to spar?',vp_faq_a3:'No. Sparring is always optional and only happens in groups where it is relevant, with the right protective gear.',vp_faq_q4:'What is the difference between Muay Thai and kickboxing?',vp_faq_a4:'Both are stand-up martial arts with punches, kicks and footwork. Muay Thai also includes knees, elbows and the clinch. In our classes you learn the basics of both.',kids_junior2_p1:'Focus on developing technique and longer combinations. We take your martial art to the next level, getting you ready for more advanced training and sparring.',kids_junior2_p2:'Opportunity to advance towards competition.',kids_age1:'Kids 6–11 years',kids_age2:'Junior 12–14 years',kids_age3:'Term passes',kids_age4:'Junior 15–17 years',kids_cta:'Register your child',kids_read_more:'Learn more about kids & junior →',news_label:'News',news_h2:'LATEST NEWS',news_teaser_link:'See all news →',social_h2:'FROM THE GYM',social_ig:'Instagram →',social_fb:'Facebook →',social_tt:'TikTok →',contact_h2:'CONTACT',contact_sub:'Come train with us in Kungsholmen.',contact_addr_label:'Address',contact_metro_label:'Metro',contact_metro:'Rådhuset · Blue Line',contact_phone_label:'Phone',contact_social_label:'Social media',contact_hours_label:'Opening hours',contact_hours:'30 min before first class and 30 min after last',open_maps:'Open in Maps',footer_sub:'Stockholm · Kickboxing & Muay Thai · Est. 2016',footer_nav:'Navigate',footer_contact:'Contact',footer_copy:'© Masters Gym Stockholm 2026',footer_built:'Built by Stormie Studios',banner_notice_prefix:'🚧 Site under construction, built by ',}};


let currentLang='sv';
try{
  const dropinCards=document.getElementById('dropinCards');
  const dropinDots=document.getElementById('dropinDots');
  const dropinPrev=document.getElementById('dropinPrev');
  const dropinNext=document.getElementById('dropinNext');
  const dropinTabs=document.getElementById('dropinTabs');
  if(dropinCards&&dropinDots){
    const cards=Array.from(dropinCards.children);
    dropinDots.innerHTML=cards.map((_,i)=>`<span data-i${i}="${i}"${i===0?' class="active"':''}></span>`).join('');
    const dots=Array.from(dropinDots.children);
    const tabs=dropinTabs?Array.from(dropinTabs.children):[];

    function cardStep(){
      const card=cards[0];
      return card.getBoundingClientRect().width; // gap:0 on .dropin-cards, so no gap offset needed
    }
    function setActiveIndex(idx){
      dots.forEach((d,i)=>d.classList.toggle('active',i===idx));
      tabs.forEach((t,i)=>t.classList.toggle('active',i===idx));
    }
    function nearestIndex(){
      const step=cardStep();
      return Math.round(dropinCards.scrollLeft/step);
    }
    function goTo(i){
      dropinCards.scrollTo({left:i*cardStep(),behavior:'smooth'});
    }
    let scrollTimer=null;
    dropinCards.addEventListener('scroll',()=>{
      clearTimeout(scrollTimer);
      scrollTimer=setTimeout(()=>setActiveIndex(nearestIndex()),80);
    });
    dots.forEach((dot,i)=>dot.addEventListener('click',()=>{goTo(i);pauseAutoplay();}));
    tabs.forEach((tab,i)=>tab.addEventListener('click',()=>{goTo(i);pauseAutoplay();}));
    if(dropinPrev)dropinPrev.addEventListener('click',()=>{
      dropinCards.scrollBy({left:-cardStep(),behavior:'smooth'});
      pauseAutoplay();
    });
    if(dropinNext)dropinNext.addEventListener('click',()=>{
      dropinCards.scrollBy({left:cardStep(),behavior:'smooth'});
      pauseAutoplay();
    });

    // Auto-advance through the cards, pausing on any manual interaction
    // (click, touch, or drag) and resuming a few seconds after the user
    // stops interacting — matches the Squarespace homepage pattern this
    // was modeled on.
    let autoplayTimer=null;
    let resumeTimer=null;
    function startAutoplay(){
      clearInterval(autoplayTimer);
      autoplayTimer=setInterval(()=>{
        const next=(nearestIndex()+1)%cards.length;
        goTo(next);
      },5000);
    }
    function pauseAutoplay(){
      clearInterval(autoplayTimer);
      clearTimeout(resumeTimer);
      resumeTimer=setTimeout(startAutoplay,6000);
    }
    dropinCards.addEventListener('pointerdown',pauseAutoplay);
    dropinCards.addEventListener('touchstart',pauseAutoplay,{passive:true});
    if(cards.length>1)startAutoplay();
  }
}catch(err){console.error('Dropin carousel failed to initialize, rest of page unaffected:',err);}

// Language switch at the top of the hamburger menu: "Svenska / English". It reuses toggleLang(),
// so the choice is saved the same way, and it follows the <html lang> attribute so it stays right
// whichever control (menu, quick help, bubble) switched the language.
try{(function(){
  const opts=document.querySelectorAll('.mobile-lang-opt');
  if(!opts.length)return;
  function sync(){
    const cur=document.documentElement.lang==='en'?'en':'sv';
    opts.forEach(b=>{const on=b.dataset.lang===cur;b.classList.toggle('is-active',on);b.setAttribute('aria-pressed',on?'true':'false');});
  }
  opts.forEach(b=>b.addEventListener('click',()=>{
    const cur=document.documentElement.lang==='en'?'en':'sv';
    if(b.dataset.lang!==cur&&typeof toggleLang==='function')toggleLang();
    sync();
  }));
  new MutationObserver(sync).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
  sync();
})();}catch(err){console.error('Menu language switch failed to init:',err);}

function toggleLang(){
  currentLang=currentLang==='sv'?'en':'sv';
  const legacyLangBtn=document.getElementById('lang-btn');
  if(legacyLangBtn)legacyLangBtn.textContent=currentLang==='sv'?'EN':'SV';
  document.documentElement.lang=currentLang;
  try{localStorage.setItem('mg-lang',currentLang);}catch(e){}
  applyTranslations();
}
function applyTranslations(){
  const t=translations[currentLang];
  document.querySelectorAll('[data-i18n-aria]').forEach(el=>{const v=t[el.getAttribute('data-i18n-aria')];if(v!==undefined)el.setAttribute('aria-label',v);});
  document.querySelectorAll('[data-i18n]').forEach(el=>{
    const key=el.getAttribute('data-i18n');if(t[key]===undefined)return;
    if((el.tagName==='H2'||el.tagName==='H1')&&t[key].includes('\n')){el.innerHTML=esc(t[key]).replace(/\n/g,'<br>');}
    else{el.textContent=t[key];}
  });
  document.querySelectorAll('[data-i18n-placeholder]').forEach(el=>{const key=el.getAttribute('data-i18n-placeholder');if(t[key]!==undefined)el.placeholder=t[key];});
  const select=document.getElementById('modal-select');
  if(select){select.querySelectorAll('option[data-i18n]').forEach(opt=>{const key=opt.getAttribute('data-i18n');if(t[key]!==undefined)opt.textContent=t[key];});}
}

try{
  const kidsTabs=['barn','junior1','junior2'];
  document.querySelectorAll('.kids-tab').forEach(tab=>{
    tab.addEventListener('click',()=>{
      document.querySelectorAll('.kids-tab').forEach(t=>t.classList.remove('active'));
      tab.classList.add('active');
      const targetId='kids-panel-'+tab.dataset.tab;
      const panels=Array.from(document.querySelectorAll('.kids-panel'));
      const currentActive=panels.find(p=>p.classList.contains('active'));
      panels.forEach(p=>{
        p.classList.remove('prev');
        if(p===currentActive&&p.id!==targetId)p.classList.add('prev');
      });
      panels.forEach(p=>p.classList.toggle('active',p.id===targetId));
      setTimeout(()=>{panels.forEach(p=>{if(p.classList.contains('prev'))p.classList.remove('prev');});},800);
    });
  });
}catch(err){console.error('Kids tab transition failed, rest of page unaffected:',err);}

// EVENT CAROUSEL — slide with arrows
(function(){
  const track=document.getElementById('eventTrack');
  if(!track)return;
  const cards=Array.from(track.children);
  const prevBtn=document.getElementById('eventPrev');
  const nextBtn=document.getElementById('eventNext');
  let index=0;
  function visibleCount(){return window.innerWidth<=768?1:3;}
  function update(){
    const visible=visibleCount();
    const maxIndex=Math.max(0,cards.length-visible);
    index=Math.min(index,maxIndex);
    const gap=20;
    const cardWidth=cards[0].getBoundingClientRect().width;
    track.style.transform='translateX(-'+(index*(cardWidth+gap))+'px)';
    prevBtn.disabled=index===0;
    nextBtn.disabled=index===maxIndex;
  }
  prevBtn.addEventListener('click',()=>{index=Math.max(0,index-1);update();});
  nextBtn.addEventListener('click',()=>{const visible=visibleCount();const maxIndex=Math.max(0,cards.length-visible);index=Math.min(maxIndex,index+1);update();});
  document.addEventListener('keydown',e=>{
    if(e.key!=='ArrowLeft'&&e.key!=='ArrowRight')return;
    const tag=document.activeElement&&document.activeElement.tagName;
    if(tag==='INPUT'||tag==='TEXTAREA'||tag==='SELECT')return;
    const rect=track.getBoundingClientRect();
    if(rect.bottom<0||rect.top>window.innerHeight)return;
    if(e.key==='ArrowLeft')prevBtn.click();
    if(e.key==='ArrowRight')nextBtn.click();
  });
  window.addEventListener('resize',update);
  update();
})();

// TIMELINE — next-session badges pulled from live schedule data
try{(function(){
  const CARD_KEYWORDS=['nybörjar','fortsättning',null,'boxning','fys','morgon',null];
  const CARD_STATIC_TIME=[null,null,'Bestäms individuellt',null,null,null,'Efter överenskommelse'];

  function findNextSession(keyword){
    if(!keyword||typeof scheduleData==='undefined'||!scheduleData.days||!scheduleData.days.length)return null;
    const kw=keyword.toLowerCase();
    const dayNames=['söndag','måndag','tisdag','onsdag','torsdag','fredag','lördag'];
    const todayIdx=new Date().getDay();
    const orderedDays=scheduleData.days.slice().sort((a,b)=>{
      const ai=dayNames.indexOf((a||'').toLowerCase());
      const bi=dayNames.indexOf((b||'').toLowerCase());
      const aOffset=ai>=0?(ai-todayIdx+7)%7:99;
      const bOffset=bi>=0?(bi-todayIdx+7)%7:99;
      return aOffset-bOffset;
    });
    for(const day of orderedDays){
      const rows=scheduleData.byDay[day]||[];
      for(const r of rows){
        const pass=(r.Pass||'').toLowerCase();
        if(kw==='boxning'){
          if(pass.includes('boxning')&&!pass.includes('kick')&&!pass.includes('thai'))return{day,time:r.Tid};
        }else if(pass.includes(kw)){
          return{day,time:r.Tid};
        }
      }
    }
    return null;
  }

  function populateTimelineNext(){
    if(typeof scheduleData==='undefined'||!scheduleData.days||!scheduleData.days.length){
      console.warn('[schedule-debug] scheduleData not loaded yet at this attempt.');
      return;
    }
    console.log('[schedule-debug] scheduleData.days:',scheduleData.days);
    const allPassValues=[];
    scheduleData.days.forEach(day=>{(scheduleData.byDay[day]||[]).forEach(r=>allPassValues.push(day+' | '+r.Pass+' | '+r.Tid));});
    console.log('[schedule-debug] All rows (day | Pass | Tid):',allPassValues);
    for(let i=0;i<CARD_KEYWORDS.length;i++){
      const item=document.getElementById('tl-'+i);
      if(!item)continue;
      const badge=item.querySelector('.timeline-next');
      if(!badge)continue;
      const keyword=CARD_KEYWORDS[i];
      const session=keyword?findNextSession(keyword):null;
      if(session){
        badge.textContent=session.day+' '+session.time;
        console.log('[schedule-debug] card '+i+' (keyword: '+keyword+') MATCHED:',session);
      }else if(CARD_STATIC_TIME[i]){
        badge.textContent=CARD_STATIC_TIME[i];
      }else if(keyword){
        console.warn('[schedule-debug] card '+i+' (keyword: "'+keyword+'") found NO match in any row above.');
      }
    }
  }

  populateTimelineNext();
  setTimeout(populateTimelineNext,1800);
})();}catch(err){console.error('Timeline next-session population failed, rest of page unaffected:',err);}

try{
  const tl0Btn=document.getElementById('tl0-expand-btn');
  const tl0Body=document.getElementById('tl0-expand-body');
  if(tl0Btn&&tl0Body){
    tl0Btn.addEventListener('click',()=>{
      const isOpen=tl0Body.classList.toggle('open');
      tl0Btn.setAttribute('aria-expanded',String(isOpen));
    });
  }
  const tl1Btn=document.getElementById('tl1-expand-btn');
  const tl1Body=document.getElementById('tl1-expand-body');
  if(tl1Btn&&tl1Body){
    tl1Btn.addEventListener('click',()=>{
      const isOpen=tl1Body.classList.toggle('open');
      tl1Btn.setAttribute('aria-expanded',String(isOpen));
    });
  }
  const founderBtn=document.getElementById('founder-expand-btn');
  const founderBody=document.getElementById('founder-expand-body');
  if(founderBtn&&founderBody){
    founderBtn.addEventListener('click',()=>{
      const isOpen=founderBody.classList.toggle('open');
      founderBtn.setAttribute('aria-expanded',String(isOpen));
    });
  }
  const ptPriceBtn=document.getElementById('pt-price-expand-btn');
  const ptPriceBody=document.getElementById('pt-price-expand-body');
  if(ptPriceBtn&&ptPriceBody){
    ptPriceBtn.addEventListener('click',()=>{
      const isOpen=ptPriceBody.classList.toggle('open');
      ptPriceBtn.setAttribute('aria-expanded',String(isOpen));
    });
  }
}catch(err){console.error('Timeline expand toggle failed, rest of page unaffected:',err);}


// ── TESTIMONIALS CAROUSEL ──
try{(function(){
  const track=document.getElementById('testimonialsTrack');
  const dotsWrap=document.getElementById('testimonialsDots');
  if(!track||!dotsWrap)return;
  const slides=Array.from(track.querySelectorAll('.testimonial-slide'));
  if(!slides.length)return;

  const prefersReducedMotion=window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let current=0;
  let autoplayTimer=null;
  let resumeTimer=null;

  slides.forEach((s,i)=>{
    const dot=document.createElement('span');
    if(i===0)dot.classList.add('active');
    dot.addEventListener('click',()=>{goTo(i);pauseThenResume();});
    dotsWrap.appendChild(dot);
  });
  const dots=Array.from(dotsWrap.children);

  function render(){
    slides.forEach((s,i)=>{
      s.classList.remove('active','prev');
      if(i===current)s.classList.add('active');
      else if(i===(current-1+slides.length)%slides.length)s.classList.add('prev');
    });
    dots.forEach((d,i)=>d.classList.toggle('active',i===current));
  }

  function goTo(i){
    current=((i%slides.length)+slides.length)%slides.length;
    render();
  }
  function next(){goTo(current+1);}
  function prev(){goTo(current-1);}

  function startAutoplay(){
    if(prefersReducedMotion)return;
    clearInterval(autoplayTimer);
    autoplayTimer=setInterval(next,8000);
  }
  function stopAutoplay(){
    clearInterval(autoplayTimer);
  }
  function pauseThenResume(){
    stopAutoplay();
    clearTimeout(resumeTimer);
    resumeTimer=setTimeout(startAutoplay,5000);
  }

  // Swipe / drag support — pauses autoplay during interaction, resumes after
  let dragStartX=0,dragging=false;
  track.addEventListener('pointerdown',e=>{
    dragStartX=e.clientX;dragging=true;
    stopAutoplay();
    try{track.setPointerCapture(e.pointerId);}catch(e2){}
  });
  track.addEventListener('pointerup',e=>{
    if(!dragging)return;dragging=false;
    const dx=e.clientX-dragStartX;
    if(Math.abs(dx)>40){
      if(dx<0)next();else prev();
    }
    pauseThenResume();
  });
  track.addEventListener('pointercancel',()=>{dragging=false;pauseThenResume();});

  render();
  startAutoplay();
})();}catch(err){console.error('Testimonials carousel failed to initialize, rest of page unaffected:',err);}


// ── REUSABLE MOBILE CAROUSEL (one card at a time, autoplay, swipe, dots) ──
function initMobileCarousel(gridId,dotsId,cardSelector){
  try{
    const isMobile=window.matchMedia&&window.matchMedia('(max-width:768px)').matches;
    if(!isMobile)return;

    const grid=document.getElementById(gridId);
    const dotsWrap=document.getElementById(dotsId);
    if(!grid||!dotsWrap)return;
    const cards=Array.from(grid.querySelectorAll(cardSelector));
    if(!cards.length)return;
    grid.style.touchAction='pan-y';
    grid.style.cursor='grab';

    const prefersReducedMotion=window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let current=0;
    let autoplayTimer=null;
    let resumeTimer=null;

    cards.forEach((c,i)=>{
      const dot=document.createElement('span');
      if(i===0)dot.classList.add('active');
      dot.addEventListener('click',()=>{goTo(i);pauseThenResume();});
      dotsWrap.appendChild(dot);
    });
    const dots=Array.from(dotsWrap.children);

    function render(){
      cards.forEach((c,i)=>{
        c.classList.remove('active','prev');
        if(i===current)c.classList.add('active');
        else if(i===(current-1+cards.length)%cards.length)c.classList.add('prev');
      });
      dots.forEach((d,i)=>d.classList.toggle('active',i===current));
    }

    function goTo(i){
      current=((i%cards.length)+cards.length)%cards.length;
      render();
    }
    function next(){goTo(current+1);}
    function prev(){goTo(current-1);}

    function startAutoplay(){
      if(prefersReducedMotion)return;
      clearInterval(autoplayTimer);
      autoplayTimer=setInterval(next,8000);
    }
    function stopAutoplay(){clearInterval(autoplayTimer);}
    function pauseThenResume(){
      stopAutoplay();
      clearTimeout(resumeTimer);
      resumeTimer=setTimeout(startAutoplay,5000);
    }

    let dragStartX=0,dragging=false;
    grid.addEventListener('pointerdown',e=>{
      dragStartX=e.clientX;dragging=true;
      stopAutoplay();
      try{grid.setPointerCapture(e.pointerId);}catch(e2){}
    });
    grid.addEventListener('pointerup',e=>{
      if(!dragging)return;dragging=false;
      const dx=e.clientX-dragStartX;
      if(Math.abs(dx)>40){
        if(dx<0)next();else prev();
      }
      pauseThenResume();
    });
    grid.addEventListener('pointercancel',()=>{dragging=false;pauseThenResume();});

    render();
    startAutoplay();
  }catch(err){console.error('Mobile carousel ('+gridId+') failed to initialize, rest of page unaffected:',err);}
}
initMobileCarousel('membershipsFeatured','membershipsFeaturedDots','.membership-card');
// Membership card tabs (12 mån / 6 mån / Junior). Arrow keys move between tabs.
(function(){
  var card=document.getElementById('mshipCard');
  if(!card)return;
  var tabs=[].slice.call(card.querySelectorAll('[role="tab"]'));
  var pill=card.querySelector('.mship-tabs-pill');
  function select(i,focus){
    tabs.forEach(function(t,k){
      var on=k===i;
      t.classList.toggle('active',on);t.setAttribute('aria-selected',on);t.tabIndex=on?0:-1;
      document.getElementById(t.getAttribute('aria-controls')).hidden=!on;
    });
    if(pill)pill.style.transform='translateX('+(i*100)+'%)';
    if(focus)tabs[i].focus();
  }
  tabs.forEach(function(t,i){
    t.addEventListener('click',function(){select(i);});
    t.addEventListener('keydown',function(e){
      if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();select((i+(e.key==='ArrowRight'?1:tabs.length-1))%tabs.length,true);}
    });
  });
})();
initMobileCarousel('membershipsSecondary','membershipsSecondaryDots','.membership-card');


// ── COACHES 3D CAROUSEL ──
(function(){
  var COACHES_SV = [
    {name:'THAMER',discipline:'Grundare & Head Coach',bio:'Grundare av Masters Gym med imponerande internationell meritlista — Iraq Champion, Arabian Champion och World Cup 2003. Ajarn sedan 2009.',img:'IMG_8269_2.jpg',badge:'Head Coach'},
    {name:'ANDY',discipline:'Kickboxning & Thaiboxning',bio:'Andy har tränat sedan 2011. Andy håller i lunchpass samt nybörjarpass, ofta med thaistil.',img:'Coach-Andy.jpg',badge:'Coach'},
    {name:'CHRISTIAN',discipline:'Instruktör',bio:'Har tränat så länge vi kan minnas! Idag har Cribba lagt tävlandet på hyllan men håller lunchpass på Masters Gym.',img:'Coach-Christian.jpg',badge:'Coach'},
    {name:'TANJA',discipline:'Nybörjar- & fyspass · PT',bio:'Tanja har tränat kickboxning sedan 2010 och varit coach på Masters Gym sedan 2022. Tanja håller både nybörjar- och fyspass, och kan även bokas för personlig träning.',img:'Coach-Tanja.jpg',badge:'Coach'},
    {name:'JOONAS',discipline:'Barnträning & morgonpass',bio:'Joonas är en av Masters Gyms barnledare sedan 2014 och coachar även morgonpasset. Engagerad och erfaren tränare för våra yngsta utövare.',img:'Coach-Joonas.jpg',badge:'Coach'}
  ];
  var COACHES_EN = [
    {name:'THAMER',discipline:'Founder & Head Coach',bio:'Founder of Masters Gym with an impressive international record — Iraq Champion, Arabian Champion and World Cup 2003. Ajarn since 2009.',img:'IMG_8269_2.jpg',badge:'Head Coach'},
    {name:'ANDY',discipline:'Kickboxing & Muay Thai',bio:'Andy has trained since 2011. Andy teaches the lunch class as well as the beginner class, often in a Muay Thai style.',img:'Coach-Andy.jpg',badge:'Coach'},
    {name:'CHRISTIAN',discipline:'Coach',bio:'Has been training for as long as we can remember! These days Cribba has hung up his competition gloves but still teaches the lunch class at Masters Gym.',img:'Coach-Christian.jpg',badge:'Coach'},
    {name:'TANJA',discipline:'Beginner & fitness classes · PT',bio:'Tanja has trained kickboxing since 2010 and has been a coach at Masters Gym since 2022. Tanja teaches both beginner and fitness classes, and can also be booked for personal training.',img:'Coach-Tanja.jpg',badge:'Coach'},
    {name:'JOONAS',discipline:'Kids Training & Morning Class',bio:'Joonas has been one of Masters Gym\'s kids coaches since 2014 and also coaches the morning class. A dedicated and experienced coach for our youngest athletes.',img:'Coach-Joonas.jpg',badge:'Coach'}
  ];

  var stage = document.getElementById('coach3dStage');
  var thumbsEl = document.getElementById('coach3dThumbs');
  var nameEl = document.getElementById('coach3dName');
  var bioEl = document.getElementById('coach3dBio');
  var pillEl = document.getElementById('coach3dPill');
  if (!stage) return;

  var current = 0;
  var animating = false;
  var cards = [];
  var thumbEls = [];

  function getCoaches() {
    return (typeof currentLang !== 'undefined' && currentLang === 'en') ? COACHES_EN : COACHES_SV;
  }

  function buildCarousel() {
    var coaches = getCoaches();
    var N = coaches.length;
    // Clear existing cards/thumbs (keep buttons)
    cards.forEach(function(c){ c.remove(); });
    thumbEls.forEach(function(t){ t.remove(); });
    cards = [];
    thumbEls = [];
    thumbsEl.innerHTML = '';

    coaches.forEach(function(c, i){
      // Card
      var el = document.createElement('div');
      el.className = 'coach3d-card';
      el.setAttribute('tabindex','0');
      el.setAttribute('role','button');
      el.setAttribute('aria-label',c.name+', '+c.discipline);
      el.innerHTML = '<img src="'+esc(safeUrl(c.img))+'" alt="'+esc(c.name)+'" loading="lazy"><div class="coach3d-card-overlay"></div><div class="coach3d-card-info"><div class="coach3d-card-discipline">'+esc(c.discipline)+'</div><div class="coach3d-card-name">'+esc(c.name)+'</div></div>';
      el.addEventListener('click', (function(idx){ return function(){ if(!animating) goTo(idx); }; })(i));
      el.addEventListener('keydown', (function(idx){ return function(e){ if((e.key==='Enter'||e.key===' ')&&!animating){ e.preventDefault(); goTo(idx); } }; })(i));
      stage.appendChild(el);
      cards.push(el);

      // Thumb
      var t = document.createElement('div');
      t.className = 'coach3d-thumb';
      t.setAttribute('tabindex','0');
      t.setAttribute('role','button');
      t.setAttribute('aria-label',c.name);
      t.innerHTML = '<img src="'+esc(safeUrl(c.img))+'" alt="'+esc(c.name)+'">';
      t.addEventListener('click', (function(idx){ return function(){ if(!animating) goTo(idx); }; })(i));
      t.addEventListener('keydown', (function(idx){ return function(e){ if((e.key==='Enter'||e.key===' ')&&!animating){ e.preventDefault(); goTo(idx); } }; })(i));
      thumbsEl.appendChild(t);
      thumbEls.push(t);
    });

    layout(current);
    updateInfo(current);
  }

  function layout(idx) {
    var N = cards.length;
    var cardW = stage.querySelector('.coach3d-card') ? stage.querySelector('.coach3d-card').offsetWidth : 300;
    var gap = 36;
    cards.forEach(function(card, i){
      var offset = i - idx;
      if (offset > N/2) offset -= N;
      if (offset < -N/2) offset += N;
      var absOff = Math.abs(offset);
      var isCenter = offset === 0;
      if (absOff > 3) {
        card.style.opacity = '0';
        card.style.pointerEvents = 'none';
        card.style.zIndex = '0';
        return;
      }
      var x = offset * (cardW + gap);
      var rotateY = offset * -10;
      var scale = isCenter ? 1 : Math.max(0.7, 1 - absOff * 0.13);
      var z = isCenter ? 0 : -absOff * 70;
      var opacity = isCenter ? 1 : Math.max(0.28, 1 - absOff * 0.28);
      card.style.transform = 'translateX('+x+'px) translateZ('+z+'px) rotateY('+rotateY+'deg) scale('+scale+')';
      card.style.opacity = String(opacity);
      card.style.zIndex = String(10 - absOff);
      card.style.pointerEvents = isCenter ? 'none' : 'all';
      card.classList.toggle('active', isCenter);
    });
    thumbEls.forEach(function(t, i){ t.classList.toggle('active', i === idx); });
  }

  function updateInfo(idx) {
    var coaches = getCoaches();
    var c = coaches[idx];
    nameEl.style.opacity = '0';
    bioEl.style.opacity = '0';
    pillEl.style.opacity = '0';
    setTimeout(function(){
      nameEl.textContent = c.name;
      renderBio(c.bio);
      pillEl.textContent = (!c.badge || String(c.discipline).toLowerCase().indexOf(String(c.badge).toLowerCase()) > -1) ? c.discipline : c.badge + ' · ' + c.discipline;
      nameEl.style.transition = 'opacity .35s ease';
      bioEl.style.transition = 'opacity .35s ease';
      pillEl.style.transition = 'opacity .35s ease';
      nameEl.style.opacity = '1';
      bioEl.style.opacity = '1';
      pillEl.style.opacity = '1';
    }, 140);
  }

  // Turns a Sanity bio into readable blocks, whatever line breaks the editor used.
  // Every line break starts a new block. Short lines become a merit list (a title line
  // followed by a line starting with a year is joined into one item), a short line
  // followed by a long one becomes a small heading, lines in quotes become a quote,
  // and a long text with no breaks is grouped into paragraphs of a few sentences.
  // The first paragraph is the lead; long bios fold the rest behind "Läs mer".
  function bioBlocks(text) {
    var clean = String(text || '').replace(/\r/g, '').trim();
    if (!clean) return [];
    var lines = clean.split(/\n+/).map(function(s){ return s.replace(/\s+/g, ' ').trim(); }).filter(Boolean);
    if (lines.length === 1 && lines[0].length > 280) {
      // Split only where punctuation is followed by a space, so "kl. 18.10" stays whole.
      var parts = lines[0].split(/([.!?]+["')\]\u201d]*)\s+/), sentences = [], buf = '';
      for (var k = 0; k < parts.length; k += 2) sentences.push(parts[k] + (parts[k + 1] || ''));
      lines = [];
      sentences.forEach(function(sn, i){
        sn = sn.trim();
        if (i === 0) { lines.push(sn); return; }
        if (buf && (buf + ' ' + sn).length > 260) { lines.push(buf); buf = sn; }
        else { buf = buf ? buf + ' ' + sn : sn; }
      });
      if (buf) lines.push(buf);
      return lines.map(function(l){ return {type:'p', text:l}; });
    }
    function isShort(l){ return l.length <= 40 && !/[.!?:,;]$/.test(l); }
    function isYear(l){ return /^\d{4}/.test(l); }
    function isQuote(l){ return /^["\u201c\u201d\u201e\u00ab]/.test(l); }
    var blocks = [];
    function pushItem(item){
      var last = blocks[blocks.length - 1];
      if (last && last.type === 'list') last.items.push(item);
      else blocks.push({type:'list', items:[item]});
    }
    for (var i = 0; i < lines.length; i++) {
      var l = lines[i], next = lines[i + 1];
      if (isQuote(l)) { blocks.push({type:'quote', text:l}); continue; }
      if (isShort(l) && !isYear(l)) {
        if (next && isYear(next) && next.length <= 60) {
          pushItem({title:l, meta:next.replace(/(\S)\(/g, '$1 (')}); i++; continue;
        }
        if (next && !isShort(next) && !isQuote(next)) { blocks.push({type:'h', text:l}); continue; }
        pushItem({title:l, meta:''}); continue;
      }
      if (isYear(l) && l.length <= 60) { pushItem({title:l, meta:''}); continue; }
      blocks.push({type:'p', text:l});
    }
    return blocks;
  }
  function blockHtml(b) {
    if (b.type === 'quote') return '<blockquote class="coach3d-bio-quote">' + esc(b.text) + '</blockquote>';
    if (b.type === 'h') return '<p class="coach3d-bio-h">' + esc(b.text) + '</p>';
    if (b.type === 'list') return '<ul class="coach3d-bio-list">' + b.items.map(function(it){
      return '<li><span class="coach3d-bio-list-t">' + esc(it.title) + '</span>' + (it.meta ? '<span class="coach3d-bio-list-m">' + esc(it.meta) + '</span>' : '') + '</li>';
    }).join('') + '</ul>';
    return '<p>' + esc(b.text) + '</p>';
  }
  function blockLen(b) {
    if (b.type === 'list') return b.items.length * 45;
    return b.text.length;
  }
  function renderBio(text) {
    var blocks = bioBlocks(text);
    bioEl.classList.remove('open');
    if (!blocks.length) { bioEl.innerHTML = ''; return; }
    var html = '', rest = blocks;
    if (blocks[0].type === 'p') {
      html = '<p class="coach3d-bio-lead">' + esc(blocks[0].text) + '</p>';
      rest = blocks.slice(1);
    }
    if (rest.length) {
      var restLen = rest.reduce(function(n, b){ return n + blockLen(b); }, 0);
      var foldable = html && restLen > 220;
      html += '<div class="coach3d-bio-rest' + (foldable ? ' foldable' : '') + '" id="coach3dBioRest">' + rest.map(blockHtml).join('') + '</div>';
      if (foldable) {
        var en = (typeof currentLang !== 'undefined' && currentLang === 'en');
        html += '<button type="button" class="coach3d-bio-toggle" aria-expanded="false" aria-controls="coach3dBioRest">' + (en ? 'Read more' : 'Läs mer') + '</button>';
      }
    }
    bioEl.innerHTML = html;
    var btn = bioEl.querySelector('.coach3d-bio-toggle');
    if (btn) btn.addEventListener('click', function(){
      var open = bioEl.classList.toggle('open');
      var en = (typeof currentLang !== 'undefined' && currentLang === 'en');
      btn.setAttribute('aria-expanded', open ? 'true' : 'false');
      btn.textContent = open ? (en ? 'Show less' : 'Visa mindre') : (en ? 'Read more' : 'Läs mer');
    });
  }

  function goTo(idx) {
    if (animating) return;
    animating = true;
    var N = cards.length;
    current = ((idx % N) + N) % N;
    layout(current);
    updateInfo(current);
    setTimeout(function(){ animating = false; }, 580);
  }

  document.getElementById('coach3dPrev').addEventListener('click', function(e){ e.stopPropagation(); goTo(current - 1); });
  document.getElementById('coach3dNext').addEventListener('click', function(e){ e.stopPropagation(); goTo(current + 1); });

  document.addEventListener('keydown', function(e){
    if (document.activeElement && document.activeElement.closest && document.activeElement.closest('#coaches')) {
      if (e.key === 'ArrowLeft') goTo(current - 1);
      if (e.key === 'ArrowRight') goTo(current + 1);
    }
  });

  // Touch / drag
  var dragStartX = 0, dragging = false;
  stage.addEventListener('pointerdown', function(e){
    if (e.target.closest && e.target.closest('.coach3d-prev,.coach3d-next')) return;
    dragStartX = e.clientX; dragging = true; stage.setPointerCapture(e.pointerId);
  });
  stage.addEventListener('pointerup', function(e){
    if (!dragging) return; dragging = false;
    var dx = e.clientX - dragStartX;
    if (Math.abs(dx) > 40) goTo(current + (dx < 0 ? 1 : -1));
  });
  stage.addEventListener('pointercancel', function(){ dragging = false; });

  // Re-layout on resize
  var resizeTimer;
  window.addEventListener('resize', function(){
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(function(){ layout(current); }, 120);
  });

  // Hook into lang toggle to update coach text
  var _origToggleLang = typeof toggleLang === 'function' ? toggleLang : null;
  if (_origToggleLang) {
    window._coach3dLangHook = function(){ updateInfo(current); };
  }

  buildCarousel();

  // ── Live coach data from Sanity (falls back to hardcoded arrays above if empty/unreachable) ──
  function applyFetchedCoaches(list){
    if(!list || !list.length) return;
    var sv=[], en=[];
    list.forEach(function(c){
      var nm=String(c.nameField||'').trim();
      if(!nm) return;
      sv.push({name:nm, discipline:c.discipline_sv||'', bio:c.bio_sv||'', img:c.imageUrl||'', badge:c.badge_sv||'Coach'});
      en.push({name:nm, discipline:c.discipline_en||c.discipline_sv||'', bio:c.bio_en||c.bio_sv||'', img:c.imageUrl||'', badge:c.badge_en||c.badge_sv||'Coach'});
    });
    if(!sv.length) return;
    COACHES_SV = sv;
    COACHES_EN = en;
    current = 0;
    buildCarousel();
  }
  function fetchCoaches(){
    var q=encodeURIComponent('*[_type=="coach"]|order(order asc){nameField,discipline_sv,discipline_en,bio_sv,bio_en,badge_sv,badge_en,"imageUrl":photo.asset->url}');
    fetch('https://9hvgh1q1.apicdn.sanity.io/v2024-01-01/data/query/production?query='+q)
      .then(function(r){return r.json();})
      .then(function(d){ applyFetchedCoaches(d && d.result); })
      .catch(function(){});
  }
  fetchCoaches();

  // Patch toggleLang to also refresh coach info
  var _patchLang = setInterval(function(){
    if (typeof toggleLang === 'function') {
      clearInterval(_patchLang);
      var orig = toggleLang;
      toggleLang = function(){
        orig();
        setTimeout(function(){ updateInfo(current); }, 50);
      };
    }
  }, 100);
})();

// ── FINDER 3D CAROUSEL (Hitta rätt träning för dig) ──
(function(){
  var FINDER_SV = [
    {title:'NYBÖRJARE',pill:'Nybörjarpass',bio:'Perfekt start. Vi går igenom grunderna tillsammans, inga förkunskaper behövs.',img:'pass-nyborjare-mits.jpg',route:'vara-pass.html#tl-0',cta:'Se pass →'},
    {title:'FORTSÄTTNING',pill:'Fortsättningspass',bio:'Boka ett provpass så placerar tränaren dig i rätt grupp utifrån din erfarenhet.',img:'pass-fortsattning-mits.jpg',route:'vara-pass.html#tl-1',cta:'Se pass →'},
    {title:'TÄVLING',pill:'Tävlingsgrupp',bio:'Tävlingsgruppen bestäms av huvudtränaren. Kontakta oss så pratar vi om dina mål.',img:'pass-tavling.jpg',route:'vara-pass.html#tl-2',cta:'Se pass →'},
    {title:'PERSONLIG TRÄNING',pill:'PT med Thamer & Tanja',bio:'Skräddarsydd träning från amatör till elitnivå, i din egen takt.',img:'pass-pt.jpg',route:'pt.html',cta:'Se PT →'},
    {title:'ALLA NIVÅER',pill:'Boxning, Fyspass, Morgon/Lunch',bio:'Drop-in träning för alla nivåer, ingen tävling. Boxning, Fyspass och Morgon/Lunch passar alla lika bra.',img:'pass-alla-nivaer-mits.jpg',route:'vara-pass.html#tl-4',cta:'Se pass →'},
    {title:'FÖRETAG',pill:'Träna med ditt team',bio:'Skräddarsydda träningslösningar för företag och team — morgonpass, teambuilding och gruppass.',img:'pass-foretag.jpg?v=20261127b',route:'foretag.html',cta:'Se företagspaket →'},
    {title:'BARN & JUNIOR',pill:'Träning för unga utövare',bio:'Strukturerad och trygg träning. Vi lär ut respekt, disciplin och självförtroende.',img:'pass-barn-junior.jpg',route:'junior.html',cta:'Se barn & junior →'}
  ];
  var FINDER_EN = [
    {title:'BEGINNER',pill:'Beginner class',bio:'The perfect start. We go through the fundamentals together, no experience needed.',img:'pass-nyborjare-mits.jpg',route:'vara-pass.html#tl-0',cta:'View class →'},
    {title:'INTERMEDIATE',pill:'Intermediate class',bio:'Book a trial class and the coach will place you in the right group based on your experience.',img:'pass-fortsattning-mits.jpg',route:'vara-pass.html#tl-1',cta:'View class →'},
    {title:'COMPETE',pill:'Competition group',bio:'The competition group is decided by the head coach. Get in touch and let\'s talk about your goals.',img:'pass-tavling.jpg',route:'vara-pass.html#tl-2',cta:'View class →'},
    {title:'PERSONAL TRAINING',pill:'PT with Thamer & Tanja',bio:'Tailored training from beginner to elite level, at your own pace.',img:'pass-pt.jpg',route:'pt.html',cta:'View PT →'},
    {title:'ALL LEVELS',pill:'Boxing, Fitness Class, Morning/Lunch',bio:'Drop-in training for all levels, no competition. Boxing, Fitness Class and Morning/Lunch all fit equally well.',img:'pass-alla-nivaer-mits.jpg',route:'vara-pass.html#tl-4',cta:'View class →'},
    {title:'CORPORATE',pill:'Train with your team',bio:'Tailored training solutions for companies and teams — morning sessions, team building and group classes.',img:'pass-foretag.jpg?v=20261127b',route:'foretag.html',cta:'View corporate →'},
    {title:'KIDS & JUNIOR',pill:'Training for young athletes',bio:'Structured and safe training. We teach respect, discipline and confidence.',img:'pass-barn-junior.jpg',route:'junior.html',cta:'View kids & junior →'}
  ];

  // Shared with the stacking pass cards (PASS STACK below).
  window.MG_PASS_DATA = { sv: FINDER_SV, en: FINDER_EN };

  var stage = document.getElementById('finder3dStage');
  var thumbsEl = document.getElementById('finder3dThumbs');
  var dotsEl = document.getElementById('finder3dDots');
  var nameEl = document.getElementById('finder3dName');
  var bioEl = document.getElementById('finder3dBio');
  var ctaEl = document.getElementById('finder3dCta');
  if (!stage) return;

  var dotEls = [];
  var current = 0;
  var lastShownIndex = -1;
  var cards = [];
  var thumbEls = [];

  // Simple crossfade transition state — replaces the old continuous
  // 3D-rotation model. A click always fades DIRECTLY from the current
  // card to the target card, never sweeping through the ones in
  // between (that sweep was the flicker bug).
  var fromIndex = 0, toIndex = 0, progress = 1, transitioning = false;
  var TRANSITION_MS = 1100;

  function getOptions() {
    return (typeof currentLang !== 'undefined' && currentLang === 'en') ? FINDER_EN : FINDER_SV;
  }

  function buildCarousel() {
    var opts = getOptions();
    cards.forEach(function(c){ c.remove(); });
    thumbEls.forEach(function(t){ t.remove(); });
    cards = [];
    thumbEls = [];
    dotEls = [];
    thumbsEl.innerHTML = '';
    if (dotsEl) dotsEl.innerHTML = '';

    opts.forEach(function(o, i){
      var el = document.createElement('div');
      el.className = 'finder3d-card';
      el.setAttribute('tabindex','0');
      el.setAttribute('role','button');
      el.setAttribute('aria-label',o.title);
      el.innerHTML = '<img src="'+esc(safeUrl(o.img))+'" alt="'+esc(o.title)+'" loading="lazy"><div class="finder3d-card-overlay"><h3 class="finder3d-card-title">'+esc(o.title)+'</h3></div>';
      el.addEventListener('click', (function(idx){ return function(){
        pauseAutoplay();
        if(idx===current && !transitioning){ location.href = getOptions()[idx].route; return; }
        goTo(idx);
      }; })(i));
      el.addEventListener('keydown', (function(idx){ return function(e){
        if(e.key==='Enter'||e.key===' '){ e.preventDefault(); pauseAutoplay();
          if(idx===current && !transitioning){ location.href = getOptions()[idx].route; } else { goTo(idx); }
        }
      }; })(i));
      stage.appendChild(el);
      cards.push(el);

      var t = document.createElement('div');
      t.className = 'finder3d-thumb';
      t.setAttribute('tabindex','0');
      t.setAttribute('role','button');
      t.setAttribute('aria-label',o.title);
      t.innerHTML = '<span>'+esc(o.title)+'</span>';
      t.addEventListener('click', (function(idx){ return function(){ pauseAutoplay(); goTo(idx); }; })(i));
      t.addEventListener('keydown', (function(idx){ return function(e){ if(e.key==='Enter'||e.key===' '){ e.preventDefault(); pauseAutoplay(); goTo(idx); } }; })(i));
      thumbsEl.appendChild(t);
      thumbEls.push(t);

      if (dotsEl) {
        var d = document.createElement('span');
        d.setAttribute('role','button');
        d.setAttribute('aria-label',o.title);
        d.addEventListener('click', (function(idx){ return function(){ pauseAutoplay(); goTo(idx); }; })(i));
        dotsEl.appendChild(d);
        dotEls.push(d);
      }
    });

    current = 0; fromIndex = 0; toIndex = 0; progress = 1; transitioning = false;
    render();
    if (cards[0]) requestAnimationFrame(function(){ cards[0].classList.add('is-shown'); });
    updateInfo(current);
  }

  function render() {
    cards.forEach(function(card, i){
      var opacity = 0;
      if (transitioning) {
        // Eased overlap: incoming eases out, outgoing eases in, so the
        // two never dip below full coverage together (no dark flash).
        if (i === fromIndex) opacity = 1 - progress * progress;
        else if (i === toIndex) opacity = 1 - (1 - progress) * (1 - progress);
      } else if (i === current) {
        opacity = 1;
      }
      card.style.opacity = String(opacity);
      var isFront = transitioning ? (i === toIndex) : (i === current);
      card.style.zIndex = isFront ? '2' : '1';
      card.style.pointerEvents = (i === current && !transitioning) ? 'all' : 'none';
      card.classList.toggle('active', i === current && !transitioning);
    });
    thumbEls.forEach(function(t, i){ t.classList.toggle('active', i === (transitioning ? toIndex : current)); });
    dotEls.forEach(function(d, i){ d.classList.toggle('active', i === (transitioning ? toIndex : current)); });
  }

  function updateInfo(idx) {
    if(idx === lastShownIndex) return;
    lastShownIndex = idx;
    var opts = getOptions();
    var o = opts[idx];
    nameEl.style.opacity = '0';
    bioEl.style.opacity = '0';
    ctaEl.style.opacity = '0';
    setTimeout(function(){
      nameEl.textContent = o.title;
      bioEl.textContent = o.bio;
      ctaEl.textContent = o.cta;
      ctaEl.href = o.route;
      nameEl.style.transition = 'opacity .35s ease';
      bioEl.style.transition = 'opacity .35s ease';
      ctaEl.style.transition = 'opacity .35s ease';
      nameEl.style.opacity = '1';
      bioEl.style.opacity = '1';
      ctaEl.style.opacity = '1';
    }, 140);
  }

  function goTo(idx) {
    var N = cards.length;
    idx = ((idx % N) + N) % N;
    if (idx === current && !transitioning) return;
    if (transitioning && idx === toIndex) return;
    fromIndex = transitioning ? toIndex : current;
    toIndex = idx;
    progress = 0;
    transitioning = true;
    transitionStart = null;
    if (cards[toIndex]) cards[toIndex].classList.add('is-shown');
    render();
    updateInfo(toIndex);
  }

  var prevBtn = document.getElementById('finder3dPrev');
  var nextBtn = document.getElementById('finder3dNext');
  if(prevBtn)prevBtn.addEventListener('click', function(e){ e.stopPropagation(); pauseAutoplay(); goTo(current - 1); });
  if(nextBtn)nextBtn.addEventListener('click', function(e){ e.stopPropagation(); pauseAutoplay(); goTo(current + 1); });

  document.addEventListener('keydown', function(e){
    if (document.activeElement && document.activeElement.closest && document.activeElement.closest('#classes')) {
      if (e.key === 'ArrowLeft') { pauseAutoplay(); goTo(current - 1); }
      if (e.key === 'ArrowRight') { pauseAutoplay(); goTo(current + 1); }
    }
  });

  var dragStartX = 0, dragging = false;
  stage.addEventListener('pointerdown', function(e){
    if (e.target.closest && e.target.closest('.finder3d-prev,.finder3d-next')) return;
    pauseAutoplay();
    dragStartX = e.clientX; dragging = true;
    stage.setPointerCapture(e.pointerId);
  });
  stage.addEventListener('pointermove', function(){ /* visual feedback not needed for a crossfade carousel */ });
  stage.addEventListener('pointerup', function(e){
    if (!dragging) return; dragging = false;
    var dx = e.clientX - dragStartX;
    if (Math.abs(dx) > 40) { goTo(current + (dx < 0 ? 1 : -1)); }
  });
  stage.addEventListener('pointercancel', function(){ dragging = false; });

  var autoplayOn = true;
  var resumeTimer = null;
  function startAutoplay(){ autoplayOn = true; }
  function pauseAutoplay(){
    autoplayOn = false;
    clearTimeout(resumeTimer);
    resumeTimer = setTimeout(startAutoplay, 6000);
  }
  // No hover-pause: the stage is full viewport width, so on desktop the
  // cursor is almost always over it while scrolling past, which kept
  // autoplay permanently paused. Real interaction still pauses it.
  stage.addEventListener('touchstart', pauseAutoplay, {passive:true});

  var AUTOPLAY_INTERVAL_MS = 5000;
  var lastAutoplayTime = null;
  var transitionStart = null;
  function tick(t){
    if (transitioning) {
      if (transitionStart === null) transitionStart = t;
      progress = Math.min(1, (t - transitionStart) / TRANSITION_MS);
      if (progress >= 1) {
        current = toIndex;
        transitioning = false;
        transitionStart = null;
        // Reset zoom + title on cards that are now fully hidden, so the
        // snap back happens while invisible.
        cards.forEach(function(c, ci){ if (ci !== current) c.classList.remove('is-shown'); });
      }
      render();
      lastAutoplayTime = t; // don't let autoplay fire mid-transition
    } else if (autoplayOn) {
      if (lastAutoplayTime === null) lastAutoplayTime = t;
      if (t - lastAutoplayTime >= AUTOPLAY_INTERVAL_MS) {
        lastAutoplayTime = t;
        goTo(current + 1);
      }
    } else {
      lastAutoplayTime = t;
    }
    requestAnimationFrame(tick);
  }
  buildCarousel();
  requestAnimationFrame(tick);

  var _patchLang2 = setInterval(function(){
    if (typeof toggleLang === 'function') {
      clearInterval(_patchLang2);
      var orig = toggleLang;
      toggleLang = function(){
        orig();
        setTimeout(function(){ buildCarousel(); }, 50);
      };
    }
  }, 100);
})();

// ── GYMBOT: persistent small tab, occasionally pops out with a label ──
// Stays as a small always-clickable tab in the corner. On scroll activity
// (throttled, not a timer) it expands to show a text label for a few
// seconds, then retracts back down on its own if nobody clicks it —
// clicking anywhere collapses it immediately via the click handler above.
(function(){
  var toggleBtn=document.getElementById('gymbotToggle');
  var rootEl=document.getElementById('gymbot');
  if(!toggleBtn||!rootEl)return;
  var lastTriggered=0;
  var lastScrollY=window.scrollY;
  var COOLDOWN_MS=25000;
  var MIN_SCROLL_DISTANCE=400;
  var POP_DURATION_MS=6000;
  var FIRST_POP_MS=8000;
  var scrolledSinceLastTrigger=0;
  var ticking=false;
  var retractTimer=null;
  var BUBBLE_DURATION_MS=6000;
  var bubbleEl=document.getElementById('gymbotBubble');
  var bubbleShownKey='gymbotLangBubbleShown';
  var bubbleRetractTimer=null;

  function currentLangCode(){return document.documentElement.getAttribute('lang')==='en'?'en':'sv';}

  var quietPage=document.body&&document.body.hasAttribute('data-quiet-help');
  function maybeShowLangBubble(){
    if(!bubbleEl||quietPage)return false;
    try{ if(sessionStorage.getItem(bubbleShownKey))return false; }catch(e){}
    bubbleEl.textContent=currentLangCode()==='en'?'🇸🇪 Läs på svenska? Tryck här':'🇬🇧 Prefer English? Tap here';
    bubbleEl.classList.add('visible');
    try{ sessionStorage.setItem(bubbleShownKey,'1'); }catch(e){}
    clearTimeout(bubbleRetractTimer);
    bubbleRetractTimer=setTimeout(function(){bubbleEl.classList.remove('visible');},BUBBLE_DURATION_MS);
    return true;
  }

  if(bubbleEl){
    bubbleEl.addEventListener('click',function(){
      bubbleEl.classList.remove('visible');
      clearTimeout(bubbleRetractTimer);
      if(typeof toggleLang==='function')toggleLang();
    });
  }

  function maybeTrigger(){
    if(rootEl.classList.contains('open'))return; // never distract while the panel is already open
    var now=Date.now();
    if(now-lastTriggered<COOLDOWN_MS)return;
    if(scrolledSinceLastTrigger<MIN_SCROLL_DISTANCE)return;
    lastTriggered=now;
    scrolledSinceLastTrigger=0;
    pop();
  }

  // The button is invisible between pops, so every pop shows it with its
  // label; the first pop of a session also offers the language switch.
  function pop(){
    if(rootEl.classList.contains('open'))return;
    maybeShowLangBubble();
    toggleBtn.classList.add('popped');
    scheduleRetract();
  }
  function scheduleRetract(){
    clearTimeout(retractTimer);
    retractTimer=setTimeout(function(){toggleBtn.classList.remove('popped');},POP_DURATION_MS);
  }
  // Keep it out while the pointer or keyboard focus is on it, so it never
  // vanishes from under someone about to click.
  toggleBtn.addEventListener('mouseenter',function(){clearTimeout(retractTimer);});
  toggleBtn.addEventListener('mouseleave',function(){if(toggleBtn.classList.contains('popped'))scheduleRetract();});
  toggleBtn.addEventListener('focus',function(){clearTimeout(retractTimer);});
  toggleBtn.addEventListener('blur',function(){if(toggleBtn.classList.contains('popped'))scheduleRetract();});

  // First appearance on a timer, so visitors who barely scroll still see it.
  setTimeout(function(){
    if(Date.now()-lastTriggered<COOLDOWN_MS)return;
    lastTriggered=Date.now();
    scrolledSinceLastTrigger=0;
    pop();
  },FIRST_POP_MS);

  window.addEventListener('scroll',function(){
    var y=window.scrollY;
    scrolledSinceLastTrigger+=Math.abs(y-lastScrollY);
    lastScrollY=y;
    if(!ticking){
      ticking=true;
      requestAnimationFrame(function(){maybeTrigger();ticking=false;});
    }
  },{passive:true});
})();

// ── HOMEPAGE NEWS TEASER: latest post as a large card, the next two as compact rows ──
// Same Sanity order as before (newest publishedAt first, only published posts) and the
// same link target (nyheter.html). 0, 1, 2 or 3+ posts all render without empty slots.
(function(){
  var grid = document.getElementById('newsTeaserGrid');
  if(!grid) return;
  var en = function(){ return document.documentElement.lang === 'en'; };
  var query = encodeURIComponent('*[_type == "newsPost" && publishedAt <= now()] | order(publishedAt desc)[0...3]{title, tag, publishedAt, teaser, mainImage}');
  var url = 'https://'+SANITY_PROJECT_ID+'.apicdn.sanity.io/v'+SANITY_API_VERSION+'/data/query/'+SANITY_DATASET+'?query='+query;
  function msg(sv, eng){ grid.className = 'nt-grid is-empty'; grid.innerHTML = '<p class="nt-empty">'+esc(en() ? eng : sv)+'</p>'; }
  function dateOf(r){ return r.publishedAt ? new Date(r.publishedAt).toLocaleDateString(en() ? 'en-GB' : 'sv-SE', {year:'numeric', month:'long', day:'numeric'}) : ''; }
  function meta(r){
    var d = dateOf(r), tag = (r.tag || (en() ? 'News' : 'Nyhet')).trim();
    return '<span class="nt-meta"><span class="nt-tag">'+esc(tag)+'</span>'+(d ? '<time class="nt-date" datetime="'+esc(r.publishedAt)+'">'+esc(d)+'</time>' : '')+'</span>';
  }
  fetch(url).then(function(res){ return res.json(); }).then(function(json){
    var rows = (json.result || []).filter(function(r){ return r && (r.title || '').trim(); });
    if(!rows.length){ msg('Inga nyheter just nu.', 'No news right now.'); return; }
    var main = rows[0], rest = rows.slice(1, 3);
    var ref = main.mainImage && main.mainImage.asset ? main.mainImage.asset._ref : null;
    var img = safeUrl(sanityImageUrl(ref, 1200));
    var hs = main.mainImage && main.mainImage.hotspot;
    var focus = hs && isFinite(hs.x) && isFinite(hs.y) ? Math.round(hs.x*100)+'% '+Math.round(hs.y*100)+'%' : '50% 35%';
    var title = (main.title || '').trim(), teaser = (main.teaser || '').trim();
    var html = '<a href="nyheter.html" class="nt-main">'
      + '<span class="nt-main-media">'+(img
          ? '<img src="'+esc(img)+'" alt="'+esc((main.mainImage && main.mainImage.alt) || title)+'" loading="lazy" decoding="async" style="object-position:'+focus+'">'
          : '<img class="nt-fallback" src="MastersGymLogo.png" alt="" loading="lazy">')+'</span>'
      + '<span class="nt-main-body">'+meta(main)
      + '<span class="nt-main-title">'+esc(title)+'</span>'
      + (teaser ? '<span class="nt-main-teaser">'+esc(teaser)+'</span>' : '')
      + '<span class="nt-more"><span data-i18n="news_read_more">'+(en() ? 'Read the news' : 'Läs nyheten')+'</span> <span aria-hidden="true">&rarr;</span></span>'
      + '</span></a>';
    if(rest.length){
      html += '<div class="nt-list">' + rest.map(function(r){
        return '<a href="nyheter.html" class="nt-item">'+meta(r)+'<span class="nt-item-title">'+esc((r.title || '').trim())+'</span><span class="nt-item-arrow" aria-hidden="true">&rarr;</span></a>';
      }).join('') + '</div>';
    }
    grid.className = 'nt-grid nt-count-' + rows.length;
    grid.innerHTML = html;
    grid.querySelectorAll('.nt-main-media img').forEach(mgFitMedia);
  }).catch(function(){ msg('Kunde inte ladda nyheter.', 'Could not load the news.'); });
})();

// ── IMAGE BAND: fade text in + settle zoom when scrolled into view ──
(function(){
  var band = document.querySelector('.img-band');
  if (!band) return;
  if (!('IntersectionObserver' in window)) { band.classList.add('in-view'); return; }
  var io = new IntersectionObserver(function(entries){
    entries.forEach(function(e){ if (e.isIntersecting) { band.classList.add('in-view'); io.disconnect(); } });
  }, {threshold:0.3});
  io.observe(band);
})();

// ── INSTAGRAM GRID: self-hosted feed (feeds/instagram.json) ──
// The JSON and images are fetched by a GitHub Action and served from our
// own domain, so visitors never load a widget or call Instagram. The grid
// stays hidden (links above still work) until the feed has posts.
(function(){
  var grid = document.getElementById('igGrid');
  if (!grid || !window.fetch) return;
  var bust = Math.floor(Date.now() / 3600000);
  fetch('feeds/instagram.json?h=' + bust).then(function(r){
    if (!r.ok) throw new Error('no feed');
    return r.json();
  }).then(function(data){
    var posts = (data && data.posts) || [];
    if (!posts.length) return;
    posts.slice(0, 8).forEach(function(p){
      var a = document.createElement('a');
      a.className = 'social-card';
      a.href = p.url || 'https://instagram.com/mastersgymstockholm';
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      var img = document.createElement('img');
      img.src = p.img;
      img.alt = p.caption || 'Instagram-inlägg från Masters Gym';
      img.loading = 'lazy';
      img.decoding = 'async';
      img.width = 640; img.height = 640;
      a.appendChild(img);
      if (p.type === 'VIDEO' || p.type === 'CAROUSEL_ALBUM') {
        var b = document.createElement('span');
        b.className = 'social-card-badge';
        b.setAttribute('aria-hidden', 'true');
        b.innerHTML = p.type === 'VIDEO'
          ? '<svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg>'
          : '<svg viewBox="0 0 24 24"><path d="M4 8h12v12H4zM8 4h12v12h-2V6H8z"/></svg>';
        a.appendChild(b);
      }
      grid.appendChild(a);
    });
    grid.hidden = false;
  }).catch(function(){ /* no feed yet: keep grid hidden */ });
})();

// ── PASS STACK: sticky stacking pass cards (Våra pass) ──
// Modelled on the three image cards on vasterasfightclub.se (Elementor
// sticky "top" limited to the parent + fadeInUp entrance):
// - every card sticks at the same offset (200px desktop, 175px tablet,
//   150px mobile, set in CSS); later cards cover earlier ones via z-index
// - the stack is limited to its parent, so all cards release together at
//   the last card's natural position and scroll away as one
// - each card fades up from one full card height below (1.25s) the first
//   time any part of it enters the viewport
// Spacing between cards is an empty 100px gap element, not a margin: a
// CSS sticky box releases when its MARGIN box hits the parent's bottom,
// while Elementor releases on the border box, so margins would make the
// earlier cards stop 100px higher and peek out above the last one.
(function(){
  var root = document.getElementById('passStack');
  if (!root || !window.MG_PASS_DATA) return;
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function data(){
    return (typeof currentLang !== 'undefined' && currentLang === 'en') ? window.MG_PASS_DATA.en : window.MG_PASS_DATA.sv;
  }

  var cards = [];
  data().forEach(function(o, i){
    if (i > 0) {
      var gap = document.createElement('div');
      gap.className = 'pass-stack-gap';
      gap.setAttribute('aria-hidden', 'true');
      root.appendChild(gap);
    }
    var c = document.createElement('article');
    c.className = 'pass-card' + (reduce ? '' : ' pass-card--pending');
    c.style.zIndex = String(i + 1);
    c.innerHTML =
      '<img class="pass-card-bg" alt="" loading="lazy" decoding="async">' +
      '<div class="pass-card-inner">' +
        '<p class="pass-card-pill"></p>' +
        '<h3 class="pass-card-title"></h3>' +
        '<p class="pass-card-bio"></p>' +
        '<a class="finder3d-ctabtn pass-card-cta"></a>' +
      '</div>';
    root.appendChild(c);
    cards.push(c);
  });

  function fill(){
    var d = data();
    cards.forEach(function(c, i){
      var o = d[i]; if (!o) return;
      c.querySelector('.pass-card-bg').src = o.img;
      c.querySelector('.pass-card-pill').textContent = o.pill;
      c.querySelector('.pass-card-title').textContent = o.title;
      c.querySelector('.pass-card-bio').textContent = o.bio;
      var a = c.querySelector('.pass-card-cta');
      a.href = o.route;
      a.textContent = o.cta;
    });
  }
  fill();

  // Keep every card the same height. Later cards must fully cover the
  // earlier ones while stacked and all must release at the same line;
  // on mobile the text panel varies in length (e.g. a two-line title),
  // so the tallest card sets the height for all.
  function equalize(){
    cards.forEach(function(c){ c.style.minHeight = ''; });
    var m = 0;
    cards.forEach(function(c){ m = Math.max(m, c.offsetHeight); });
    cards.forEach(function(c){ c.style.minHeight = m + 'px'; });
  }
  equalize();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(equalize);
  var _eqT;
  window.addEventListener('resize', function(){ clearTimeout(_eqT); _eqT = setTimeout(equalize, 150); });

  if (!reduce) {
    if ('IntersectionObserver' in window) {
      var io = new IntersectionObserver(function(entries){
        entries.forEach(function(e){
          if (!e.isIntersecting) return;
          e.target.classList.remove('pass-card--pending');
          e.target.classList.add('pass-card--in');
          io.unobserve(e.target);
        });
      });
      cards.forEach(function(c){ io.observe(c); });
    } else {
      cards.forEach(function(c){ c.classList.remove('pass-card--pending'); });
    }
  }

  // Language toggle: update text and links in place, no rebuild, so
  // cards that already played their entrance don't replay it.
  var _patchLangStack = setInterval(function(){
    if (typeof toggleLang === 'function') {
      clearInterval(_patchLangStack);
      var orig = toggleLang;
      toggleLang = function(){ orig(); setTimeout(function(){ fill(); equalize(); }, 50); };
    }
  }, 100);
})();

// ── PASS FÖR ALLA (vara-pass.html): crossfade stage ──
// Same behaviour as the Våra pass carousel the homepage had before the
// stacking cards: eased 1.1s crossfade with no dark dip, slow zoom on the
// shown image, title fading up, autoplay every 5s, pause 6s after any
// interaction (tabs, dots, arrows, swipe, keys). Cards, titles and texts
// live in the HTML with data-i18n, so the language toggle just works.
// A #tl-3/#tl-4/#tl-5 hash (links from the homepage) opens that card.
(function(){
  var stage = document.getElementById('dropinStage');
  if (!stage) return;
  var cards = Array.prototype.slice.call(stage.querySelectorAll('.finder3d-card'));
  var dotsEl = document.getElementById('dropinDots');
  var tabs = Array.prototype.slice.call(document.querySelectorAll('#dropinTabs .dropin-tab'));
  var infoItems = Array.prototype.slice.call(document.querySelectorAll('#dropinInfo .dropin-xf-item'));
  var N = cards.length; if (!N) return;
  var TRANSITION_MS = 1100, AUTOPLAY_MS = 5000;
  var current = 0, fromIndex = 0, toIndex = 0, progress = 1, transitioning = false, tStart = null, lastAuto = null;
  var dots = [];
  if (dotsEl) {
    dotsEl.innerHTML = '';
    cards.forEach(function(c, i){
      var d = document.createElement('span');
      d.setAttribute('role','button');
      d.setAttribute('aria-label', String(i + 1));
      d.addEventListener('click', function(){ pause(); goTo(i); });
      dotsEl.appendChild(d); dots.push(d);
    });
  }
  function sel(){ return transitioning ? toIndex : current; }
  function render(){
    cards.forEach(function(c, i){
      var o = 0;
      if (transitioning) {
        if (i === fromIndex) o = 1 - progress * progress;
        else if (i === toIndex) o = 1 - (1 - progress) * (1 - progress);
      } else if (i === current) o = 1;
      c.style.opacity = String(o);
      c.style.zIndex = (transitioning ? i === toIndex : i === current) ? '2' : '1';
      c.style.pointerEvents = 'none';
    });
    var s = sel();
    dots.forEach(function(d, i){ d.classList.toggle('active', i === s); });
    tabs.forEach(function(t, i){ t.classList.toggle('active', i === s); t.setAttribute('aria-selected', i === s ? 'true' : 'false'); });
    infoItems.forEach(function(it, i){ it.classList.toggle('active', i === s); });
  }
  function goTo(idx){
    idx = ((idx % N) + N) % N;
    if (idx === current && !transitioning) return;
    if (transitioning && idx === toIndex) return;
    fromIndex = transitioning ? toIndex : current;
    toIndex = idx; progress = 0; transitioning = true; tStart = null;
    cards[toIndex].classList.add('is-shown');
    render();
  }
  var autoOn = true, resumeT = null;
  function pause(){ autoOn = false; clearTimeout(resumeT); resumeT = setTimeout(function(){ autoOn = true; }, 6000); }
  function tick(t){
    if (transitioning) {
      if (tStart === null) tStart = t;
      progress = Math.min(1, (t - tStart) / TRANSITION_MS);
      if (progress >= 1) {
        current = toIndex; transitioning = false; tStart = null;
        cards.forEach(function(c, i){ if (i !== current) c.classList.remove('is-shown'); });
      }
      render(); lastAuto = t;
    } else if (autoOn) {
      if (lastAuto === null) lastAuto = t;
      if (t - lastAuto >= AUTOPLAY_MS) { lastAuto = t; goTo(current + 1); }
    } else lastAuto = t;
    requestAnimationFrame(tick);
  }
  tabs.forEach(function(t, i){ t.addEventListener('click', function(){ pause(); goTo(i); }); });
  var prev = document.getElementById('dropinPrev'), next = document.getElementById('dropinNext');
  if (prev) prev.addEventListener('click', function(e){ e.stopPropagation(); pause(); goTo(sel() - 1); });
  if (next) next.addEventListener('click', function(e){ e.stopPropagation(); pause(); goTo(sel() + 1); });
  var dx0 = 0, dragging = false;
  stage.addEventListener('pointerdown', function(e){
    if (e.target.closest && e.target.closest('.finder3d-prev,.finder3d-next')) return;
    pause(); dx0 = e.clientX; dragging = true;
  });
  stage.addEventListener('pointerup', function(e){
    if (!dragging) return; dragging = false;
    var dx = e.clientX - dx0;
    if (Math.abs(dx) > 40) goTo(sel() + (dx < 0 ? 1 : -1));
  });
  stage.addEventListener('pointercancel', function(){ dragging = false; });
  stage.addEventListener('touchstart', pause, {passive:true});
  stage.addEventListener('keydown', function(e){
    if (e.key === 'ArrowLeft') { pause(); goTo(sel() - 1); }
    if (e.key === 'ArrowRight') { pause(); goTo(sel() + 1); }
  });
  var h = location.hash ? location.hash.slice(1) : '';
  var start = 0;
  cards.forEach(function(c, i){ if (c.id && c.id === h) start = i; });
  current = fromIndex = toIndex = start;
  render();
  requestAnimationFrame(function(){ cards[start].classList.add('is-shown'); });
  if (start) pause();
  requestAnimationFrame(tick);
})();

// ── COOKIE CONSENT + GOOGLE ANALYTICS ──
// Google Analytics only loads after the visitor clicks "Godkänn". Nothing is
// stored and no banner shows until GA_MEASUREMENT_ID is filled in.
// "Cookie-inställningar" in the footer reopens the banner so consent can be withdrawn.
(function(){
  var GA_MEASUREMENT_ID = 'G-BPX3RMGTYD';
  if (!GA_MEASUREMENT_ID) return;
  var KEY = 'mg-cookie-consent';
  function getChoice(){ try { return localStorage.getItem(KEY); } catch(e){ return null; } }
  function setChoice(v){ try { localStorage.setItem(KEY, v); } catch(e){} }
  function isEn(){ return typeof currentLang !== 'undefined' && currentLang === 'en'; }

  var gaLoaded = false;
  function loadGA(){
    if (gaLoaded) return; gaLoaded = true;
    window.dataLayer = window.dataLayer || [];
    window.gtag = function(){ dataLayer.push(arguments); };
    gtag('js', new Date());
    gtag('config', GA_MEASUREMENT_ID);
    var s = document.createElement('script');
    s.async = true;
    s.src = 'https://www.googletagmanager.com/gtag/js?id=' + GA_MEASUREMENT_ID;
    document.head.appendChild(s);
  }
  function clearGACookies(){
    document.cookie.split(';').forEach(function(c){
      var name = c.split('=')[0].trim();
      if (/^_ga/.test(name)) {
        var host = location.hostname.replace(/^www\./, '');
        ['', '; domain=' + host, '; domain=.' + host].forEach(function(d){
          document.cookie = name + '=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/' + d;
        });
      }
    });
  }

  var banner;
  function showBanner(){
    if (banner) { banner.remove(); }
    var en = isEn();
    banner = document.createElement('div');
    banner.className = 'cookie-banner';
    banner.setAttribute('role', 'dialog');
    banner.setAttribute('aria-label', en ? 'Cookie settings' : 'Cookie-inställningar');
    banner.innerHTML =
      '<p class="cookie-banner-text">' + (en
        ? 'We use Google Analytics to see how the site is used, so we can make it better. It sets cookies only if you accept.'
        : 'Vi använder Google Analytics för att se hur sidan används, så att vi kan göra den bättre. Det sätter cookies bara om du godkänner.') +
      ' <a href="integritetspolicy.html">' + (en ? 'Read more' : 'Läs mer') + '</a></p>' +
      '<div class="cookie-banner-btns">' +
        '<button type="button" class="cookie-btn" data-choice="no">' + (en ? 'Decline' : 'Neka') + '</button>' +
        '<button type="button" class="cookie-btn" data-choice="yes">' + (en ? 'Accept' : 'Godkänn') + '</button>' +
      '</div>';
    banner.addEventListener('click', function(e){
      var b = e.target.closest('[data-choice]');
      if (!b) return;
      var v = b.getAttribute('data-choice');
      setChoice(v);
      if (v === 'yes') loadGA();
      else { clearGACookies(); if (gaLoaded) location.reload(); }
      banner.remove(); banner = null;
    });
    document.body.appendChild(banner);
  }

  // Footer link to change the choice later
  document.querySelectorAll('.footer-col a[data-i18n="footer_privacy"]').forEach(function(priv){
    var a = document.createElement('a');
    a.href = '#';
    a.className = 'cookie-settings-link';
    a.textContent = isEn() ? 'Cookie settings' : 'Cookie-inställningar';
    a.addEventListener('click', function(e){ e.preventDefault(); showBanner(); });
    priv.insertAdjacentElement('afterend', a);
  });

  var choice = getChoice();
  if (choice === 'yes') loadGA();
  else if (choice !== 'no') showBanner();
})();

// ── Remember the chosen language across pages ──
// toggleLang() saves the choice; here we re-apply it when a new page loads.
// Runs after 'load' so every component that wraps toggleLang is hooked in first.
(function(){
  var saved=null;
  try{saved=localStorage.getItem('mg-lang');}catch(e){}
  if(saved!=='en')return;
  window.addEventListener('load',function(){
    setTimeout(function(){
      if(typeof currentLang!=='undefined'&&currentLang!=='en'&&typeof toggleLang==='function'){
        toggleLang();
        var g=document.getElementById('gymbotLangToggle');
        if(g)g.innerHTML='🇸🇪 SV';
      }
    },150);
  });
})();

// ── Delegated click handlers (replace the old inline onclick="" attributes, so the CSP can block inline script) ──
document.addEventListener('click',function(e){
  var closer=e.target.closest('[data-close-modal]');
  if(closer&&typeof closeModal==='function')closeModal();
  var faq=e.target.closest('[data-faq-toggle]');
  if(faq){var item=faq.closest('.faq-item');if(item)item.classList.toggle('open');}
  var view=e.target.closest('[data-schedule-view]');
  if(view&&typeof setScheduleView==='function')setScheduleView(view.getAttribute('data-schedule-view'));
});

// Mobile hero: the offer banner and navbar sit above the hero in normal flow,
// so a 100svh hero pushed "Boka provpass" below the fold. Expose the hero's
// top offset as --hero-top; CSS sizes the hero to the space that is left.
(function(){
  var hero=document.getElementById('hero');if(!hero)return;
  function set(){document.documentElement.style.setProperty('--hero-top',Math.max(0,Math.round(hero.getBoundingClientRect().top+window.scrollY))+'px');}
  set();window.addEventListener('resize',set);window.addEventListener('load',set);
  // The offer banner is injected after load, so watch the whole page rather than fixed elements.
  if('ResizeObserver' in window){new ResizeObserver(set).observe(document.body);}
})();

// Booking form: visible labels above each field that stay put while typing.
(function(){
  var form=document.getElementById('booking-form');if(!form)return;
  var L=(document.documentElement.lang==='en'?'en':'sv');
  var T=(typeof translations!=='undefined'&&translations[L])||{};
  var n=0;
  form.querySelectorAll('input[data-i18n-placeholder],select').forEach(function(el){
    var key=el.getAttribute('data-i18n-placeholder'), first=null;
    if(el.tagName==='SELECT'){first=el.querySelector('option[value=""]');key=first&&first.getAttribute('data-i18n');}
    if(!key)return;
    if(!el.id)el.id='bf-'+(el.name||('f'+(++n)));
    var lab=document.createElement('label');
    lab.className='mf-label';lab.htmlFor=el.id;lab.setAttribute('data-i18n',key);
    lab.textContent=T[key]||(first?first.textContent:el.placeholder);
    el.parentNode.insertBefore(lab,el);
    el.removeAttribute('aria-label');
    if(first){first.setAttribute('data-i18n','modal_select_ph');first.textContent=T.modal_select_ph||'Välj pass';}
    else{el.removeAttribute('data-i18n-placeholder');el.placeholder='';}
  });
})();
