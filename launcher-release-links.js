import { subscribeRegistry } from './shared/launcher-registry.js';
import { sameRelease, needsReleaseConvergence, clearStaleAppRuntime } from './shared/release-coordinator.js';

(()=>{
  'use strict';
  const REGISTRY_KEY='pocket-works:registry:v1';
  const VERIFIED_KEY='pocket-works:verified-releases:v1';
  const OBSERVED_KEY='pocket-works:observed-releases:v1';
  let releases=new Map();
  let verified={};
  let observed={};
  const opening=new Set();
  const OPEN_LINKS='a[data-action="open"][data-slug],#detail-open[data-slug],a[data-deck-open]';
  const linkSlug=anchor=>anchor?.dataset?.slug||anchor?.dataset?.deckOpen;

  function readState(){
    try{
      const saved=JSON.parse(localStorage.getItem(REGISTRY_KEY)||'null');
      releases=new Map((saved?.apps||[]).filter(app=>app?.slug&&app?.version).map(app=>[
        app.slug,
        {version:app.version,fingerprint:app.fingerprint||`version-${app.version}`}
      ]));
      verified=JSON.parse(localStorage.getItem(VERIFIED_KEY)||'{}');
      observed=JSON.parse(localStorage.getItem(OBSERVED_KEY)||'{}');
    }catch{
      releases=new Map();
      verified={};
      observed={};
    }
  }

  function versionedHref(anchor){
    const slug=linkSlug(anchor);
    const release=releases.get(slug);
    if(!slug||!release)return;
    if(anchor.dataset.pwFingerprint===release.fingerprint && anchor.dataset.pwVersion===release.version)return;
    try{
      const url=new URL(anchor.getAttribute('href')||`./apps/${slug}/`,location.href);
      url.searchParams.set('pw_release',release.version);
      url.searchParams.set('pw_fp',release.fingerprint);
      url.searchParams.set('pw_source','launcher');
      if(anchor.href!==url.href)anchor.href=url.href;
      anchor.dataset.pwFingerprint=release.fingerprint;
      anchor.dataset.pwVersion=release.version;
    }catch{}
  }

  function annotateEntry(entry){
    const slug=entry?.dataset?.slug;
    const release=releases.get(slug);
    const meta=entry?.querySelector('.app-entry__meta');
    if(!slug||!release||!meta)return;

    meta.dataset.pwBase ||= meta.textContent;
    const running=observed[slug];
    const cached=verified[slug];
    const active=sameRelease(running,release)&&['runtime','loaded'].includes(running?.phase);
    const ready=sameRelease(cached,release);
    const state=active
      ?`active ${release.fingerprint.slice(0,8)}`
      :ready
        ?`ready ${release.fingerprint.slice(0,8)} · reopen`
        :`available ${release.fingerprint.slice(0,8)}`;
    const next=`${meta.dataset.pwBase} / ${state}`;
    if(meta.textContent!==next)meta.textContent=next;
  }

  function rewrite(root=document){
    root.querySelectorAll?.(OPEN_LINKS).forEach(versionedHref);
    root.querySelectorAll?.('.app-entry[data-slug]').forEach(annotateEntry);
  }

  let frame=0;
  function scheduleRewrite(){
    if(frame)return;
    frame=requestAnimationFrame(()=>{
      frame=0;
      rewrite();
    });
  }

  readState();
  scheduleRewrite();
  subscribeRegistry(()=>{readState();scheduleRewrite();});

  const observer=new MutationObserver(records=>{
    if(frame)return;
    for(const record of records){
      for(const node of record.addedNodes){
        if(node.nodeType!==1||!node.matches('.app-entry'))continue;
        const link=node.querySelector(OPEN_LINKS);
        if(link)versionedHref(link);
        annotateEntry(node);
      }
    }
  });
  const list=document.querySelector('#app-list');
  const detail=document.querySelector('#detail-open');
  const detailObserver=new MutationObserver(()=>{
    delete detail.dataset.pwFingerprint;
    versionedHref(detail);
  });
  function observe(){
    if(list)observer.observe(list,{childList:true});
    if(detail)detailObserver.observe(detail,{attributes:true,attributeFilter:['data-slug']});
  }
  observe();

  document.addEventListener('pointerdown',event=>versionedHref(event.target.closest(OPEN_LINKS)),{capture:true,passive:true});
  document.addEventListener('click',event=>{
    const anchor=event.target.closest?.(OPEN_LINKS);
    const slug=linkSlug(anchor);
    if(!anchor||!slug)return;
    // Same-tab registry writes do not fire a storage event; use the latest
    // published release before deciding whether a launch needs convergence.
    readState();
    const release=releases.get(slug);
    if(!release)return;
    versionedHref(anchor);
    if(!needsReleaseConvergence(slug,release)||opening.has(slug))return;
    if('button'in event&&event.button!==0)return;
    if(event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;

    event.preventDefault();
    event.stopImmediatePropagation();
    opening.add(slug);
    document.dispatchEvent(new CustomEvent('pocketworks:release-launch',{detail:{slug}}));
    void clearStaleAppRuntime(slug,release).catch(error => {
      console.warn('Pocket Works failed to clean stale release', error);
    }).finally(()=>{
      try{
        const target=new URL(anchor.href,location.href);
        target.searchParams.set('pw_handoff',Date.now().toString(36));
        location.assign(target.href);
      }catch{
        location.assign(`./apps/${slug}/?pw_release=${encodeURIComponent(release.version)}&pw_fp=${encodeURIComponent(release.fingerprint)}&pw_handoff=${Date.now().toString(36)}`);
      }
    });
  },{capture:true});
  window.addEventListener('pocketworks:bulk-update-complete',()=>{readState();scheduleRewrite();});
  window.addEventListener('pocketworks:registry-snapshot',()=>{readState();scheduleRewrite();});
  window.addEventListener('storage',event=>{
    if([REGISTRY_KEY,VERIFIED_KEY,OBSERVED_KEY].includes(event.key)){
      readState();
      scheduleRewrite();
    }
  });

  try{
    const channel=new BroadcastChannel('pocket-works-release');
    channel.addEventListener('message',event=>{
      const data=event.data;
      if(data?.type!=='APP_RELEASE_ACTIVE'||!data.slug||!data.version)return;
      try{
        observed=JSON.parse(localStorage.getItem(OBSERVED_KEY)||'{}');
        observed[data.slug]={
          version:data.version,
          fingerprint:data.fingerprint||'',
          phase:data.phase||'loaded',
          at:data.at||Date.now()
        };
        localStorage.setItem(OBSERVED_KEY,JSON.stringify(observed));
        scheduleRewrite();
      }catch{}
    });
  }catch{}

  window.addEventListener('pagehide',()=>{
    observer.disconnect();
    detailObserver.disconnect();
    cancelAnimationFrame(frame);
    frame=0;
  });
  window.addEventListener('pageshow',event=>{
    if(event.persisted){observe();readState();scheduleRewrite();}
  });
})();
