import type { ScrapedJobInput } from './jobParser';

export function encodeClipPayload(payload: ScrapedJobInput): string {
  const json = JSON.stringify(payload);
  const bytes = new TextEncoder().encode(json);
  let binary = '';
  for (const b of bytes) {
    binary += String.fromCharCode(b);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function decodeClipPayload(encoded: string): ScrapedJobInput | null {
  try {
    const base64 = encoded.replace(/-/g, '+').replace(/_/g, '/');
    const pad = base64.length % 4 === 0 ? '' : '='.repeat(4 - (base64.length % 4));
    const binary = atob(base64 + pad);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    const json = new TextDecoder().decode(bytes);
    const parsed = JSON.parse(json) as ScrapedJobInput;
    if (!parsed || typeof parsed !== 'object' || typeof parsed.text !== 'string') {
      return null;
    }
    return { ...parsed, extractionMethod: parsed.extractionMethod ?? 'bookmarklet' };
  } catch {
    return null;
  }
}

export function extractClipFromHash(hash: string): ScrapedJobInput | null {
  const match = /^#clip=([A-Za-z0-9_-]+)$/.exec(hash.trim());
  if (!match) return null;
  return decodeClipPayload(match[1]);
}

/**
 * Generates a self-contained javascript: bookmarklet that reads structured job data
 * from the active browser tab (works on JobStreet, LinkedIn, Indeed, Greenhouse, Lever, etc.)
 * and sends it back to this app via the URL hash.
 */
export function buildJobClipperBookmarklet(appOrigin: string): string {
  const safeOrigin = appOrigin.replace(/\/+$/, '');
  const code = `(function(){try{
var q=function(s){var e=document.querySelector(s);return e?(e.innerText||e.textContent||'').trim():''};
var m=function(a,v){var e=document.querySelector('meta['+a+'="'+v+'"]');return e&&e.content?e.content.trim():''};
var ld=null;
document.querySelectorAll('script[type="application/ld+json"]').forEach(function(s){
  if(ld)return;
  try{
    var f=function(n){
      if(!n||typeof n!=='object')return null;
      if(Array.isArray(n)){for(var i=0;i<n.length;i++){var r=f(n[i]);if(r)return r}return null}
      if(n['@type']==='JobPosting'||(Array.isArray(n['@type'])&&n['@type'].indexOf('JobPosting')>-1))return n;
      if(n['@graph'])return f(n['@graph']);
      return null;
    };
    var j=f(JSON.parse(s.textContent||''));
    if(j){
      var org=typeof j.hiringOrganization==='string'?j.hiringOrganization:(j.hiringOrganization&&j.hiringOrganization.name)||'';
      var loc=Array.isArray(j.jobLocation)?j.jobLocation[0]:j.jobLocation;
      var addr=loc&&loc.address;
      var city=typeof addr==='string'?addr:(addr?[addr.addressLocality,addr.addressRegion].filter(Boolean).join(', ')+(addr.postalCode?' '+addr.postalCode:''):'');
      ld={title:j.title||'',companyName:org,streetAddress:(addr&&addr.streetAddress)||'',cityStateZip:city.trim(),industry:j.industry||''};
    }
  }catch(e){}
});
var domTitle=q('[data-automation="job-detail-title"]')||q('.job-details-jobs-unified-top-card__job-title h1')||q('h1.jobsearch-JobInfoHeader-title')||q('h1');
var domCompany=q('[data-automation="advertiser-name"]')||q('.job-details-jobs-unified-top-card__company-name')||q('[data-company-name="true"]');
var domLoc=q('[data-automation="job-detail-location"]')||q('.job-details-jobs-unified-top-card__bullet')||q('[data-testid="inlineHeader-companyLocation"]');
var domBody=q('[data-automation="jobAdDetails"]')||q('.jobs-description__content')||q('#jobDescriptionText')||q('main')||q('article')||(document.body?document.body.innerText:'');
var mergedLd=ld||{};
if(!mergedLd.title&&domTitle)mergedLd.title=domTitle;
if(!mergedLd.companyName&&domCompany)mergedLd.companyName=domCompany;
if(!mergedLd.cityStateZip&&domLoc)mergedLd.cityStateZip=domLoc;
var payload={
  url:location.href,
  pageTitle:document.title||'',
  heading:domTitle||'',
  siteName:m('property','og:site_name'),
  metaDescription:m('property','og:description')||m('name','description'),
  extractionMethod:'bookmarklet',
  jsonLd:Object.keys(mergedLd).length?mergedLd:null,
  text:(domBody||'').replace(/\\r/g,'\\n').replace(/\\n{3,}/g,'\\n\\n').trim().slice(0,5500)
};
var bytes=new TextEncoder().encode(JSON.stringify(payload));
var bin='';for(var i=0;i<bytes.length;i++)bin+=String.fromCharCode(bytes[i]);
var enc=btoa(bin).replace(/\\+/g,'-').replace(/\\//g,'_').replace(/=+$/,'');
window.open('${safeOrigin}/#clip='+enc,'_blank');
}catch(err){alert('Could not clip this job posting: '+err.message)}})();`;

  return `javascript:${code.replace(/\n\s*/g, '')}`;
}
