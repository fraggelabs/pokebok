import { CARD_IMAGE_PATH } from "./images";

/**
 * Card images come from TCGdex's single image server through our domain (viaOurDomain). An image
 * Vercel's CDN doesn't have yet is still fetched from TCGdex, which answers 503 when asked for
 * many at once, and a failed image never loads again on its own. This script, run in <head>
 * before any image, retries each failed card image a few times, spaced out with jitter so the
 * retries don't trip the limit again, and once more for every image still broken when the tab
 * becomes visible or the connection comes back.
 *
 * It listens on the document in the capture phase (image errors don't bubble), so it covers
 * images React adds on client-side navigation too. Setting srcset/src to its own value makes
 * the browser fetch the image again; nothing else on the element changes, so hydration is
 * unaffected.
 */
export const imageRetryScript = `(function(){try{
var P=location.origin+${JSON.stringify(CARD_IMAGE_PATH + "/")},MAX=4,tries=new WeakMap();
function ours(i){return i&&i.tagName==="IMG"&&(i.currentSrc||i.src||"").indexOf(P)===0}
function reload(i){var s=i.getAttribute("srcset");if(s!==null)i.setAttribute("srcset",s);var r=i.getAttribute("src");if(r!==null)i.setAttribute("src",r)}
document.addEventListener("error",function(e){var i=e.target;if(!ours(i))return;var n=(tries.get(i)||0)+1;if(n>MAX)return;tries.set(i,n);
setTimeout(function(){if(i.isConnected)reload(i)},1000*n*n+Math.random()*1500)},true);
function again(){if(document.visibilityState!=="visible")return;var a=document.images;for(var k=0;k<a.length;k++){var i=a[k];if(ours(i)&&i.complete&&i.naturalWidth===0){tries.set(i,0);reload(i)}}}
document.addEventListener("visibilitychange",again);window.addEventListener("online",again);
}catch(e){}})()`;
