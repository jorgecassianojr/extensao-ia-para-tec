import {locateClaude} from '../capture/claude.js';
import {locateChatGPT} from '../capture/chatgpt.js';
import {locateGemini} from '../capture/gemini.js';

// Runs in Chrome's isolated world, on the original page. No rerendering of the answer.
export async function prepareOriginal(){
 const found=location.hostname==='claude.ai'?locateClaude(document):location.hostname==='chatgpt.com'?locateChatGPT(document):location.hostname==='gemini.google.com'?locateGemini(document):{ok:false};
 if(!found.ok)throw Error('A resposta mudou ou ainda está sendo gerada.');
 globalThis.__iaTecShot?.cleanup();
 const {root,blocks}=found,changes=[],scrolls=[],selection=getSelection(),ranges=[];
 for(let i=0;i<selection.rangeCount;i++)ranges.push(selection.getRangeAt(i).cloneRange());
 selection.removeAllRanges();
 let scroller=root.parentElement;
 while(scroller!==document.scrollingElement&&scroller&&!(scroller.clientHeight>0&&/auto|scroll/.test(getComputedStyle(scroller).overflowY)))scroller=scroller.parentElement;
 scroller ||= document.scrollingElement;
 for(let n=root.parentElement;n;n=n.parentElement)scrolls.push([n,n.scrollLeft,n.scrollTop]);
 function set(node,property,value){changes.push([node,property,node.style.getPropertyValue(property),node.style.getPropertyPriority(property)]);node.style.setProperty(property,value,'important');}
 // Capture at the browser's native pixel density, without enlarging the answer.
 const renderScale=1;
 for(let node=root.parentElement;node&&node!==scroller;node=node.parentElement){
  const style=getComputedStyle(node);if(/hidden|clip|auto|scroll/.test(style.overflowX+' '+style.overflowY))set(node,'overflow','visible');
 }
 // Hidden overflow remains programmatically scrollable and avoids a new horizontal bar.
 set(scroller,'overflow-x','hidden');
 for(const [node] of scrolls){set(node,'scroll-behavior','auto');set(node,'overflow-anchor','none');set(node,'scroll-snap-type','none');}
 const spacer=document.createElement('div');spacer.setAttribute('aria-hidden','true');spacer.style.cssText=`height:${innerHeight}px;min-height:${innerHeight}px;flex-shrink:0;pointer-events:none;`;
 const spacerHost=scroller===document.scrollingElement?document.body:scroller;
 // ChatGPT's transcript scrolls from zero toward negative scrollTop. Its first
 // flex child is at the visual bottom, where the extra capture room is needed.
 if(getComputedStyle(spacerHost).flexDirection==='column-reverse')spacerHost.prepend(spacer);else spacerHost.append(spacer);
 // Site panels also live outside the scroller and may be absolute, transparent,
 // or have descendants that explicitly override inherited visibility. Hide each
 // visible external element in DOM order, preserving layout and answer ancestors.
 for(const node of document.querySelectorAll('body *')){
  if(node===spacer||root.contains(node)||node.contains(root))continue;
  if(getComputedStyle(node).visibility!=='hidden')set(node,'visibility','hidden');
 }
 const badge=document.createElement('div');badge.textContent='Capturando a resposta… mantenha esta aba ativa.';
 badge.style.cssText='position:fixed!important;top:8px!important;right:16px!important;z-index:2147483647!important;background:#242525!important;color:#fff!important;padding:9px 14px!important;font:14px system-ui!important;border-radius:5px!important;pointer-events:none!important';document.body.append(badge);
 let cancelled=false,cleaned=false,timer;
 const cancel=()=>{cancelled=true;};
 const key=e=>{if(['Escape','ArrowUp','ArrowDown','PageUp','PageDown','Home','End',' '].includes(e.key))cancel();};
 document.addEventListener('wheel',cancel,{capture:true,passive:true});document.addEventListener('touchmove',cancel,{capture:true,passive:true});document.addEventListener('keydown',key,true);
 // Claude.ai's scroll handler pins the transcript to the bottom while the reader
 // is at the end, undoing each tile scroll. Hide our scrolls from page handlers.
 const mute=e=>e.stopImmediatePropagation();addEventListener('scroll',mute,true);
 function cleanup(){if(cleaned)return;cleaned=true;clearTimeout(timer);spacer.remove();badge.remove();
  for(const [node,property,value,priority] of changes.reverse()){if(value)node.style.setProperty(property,value,priority);else node.style.removeProperty(property);}
  for(const [node,left,top] of scrolls)node.scrollTo({left,top,behavior:'instant'});
  selection.removeAllRanges();for(const range of ranges){try{selection.addRange(range);}catch{}}
  document.removeEventListener('wheel',cancel,true);document.removeEventListener('touchmove',cancel,true);document.removeEventListener('keydown',key,true);removeEventListener('scroll',mute,true);delete globalThis.__iaTecShot;
 }
 timer=setTimeout(cleanup,120000);
 // Answer blocks (or the provider's narrower content frame inside them) plus
 // content unclipped from horizontal scrollers inside them.
 const parts=[...(found.parts||blocks)];
 function bounds(){const rects=parts.map(b=>b.getBoundingClientRect());const left=Math.min(...rects.map(r=>r.left)),top=Math.min(...rects.map(r=>r.top));return {left,top,width:Math.max(...rects.map(r=>r.right))-left,height:Math.max(...rects.map(r=>r.bottom))-top};}
 const viewport={width:innerWidth,height:innerHeight};let initial;
 // A hidden tab may stop animation frames. Always wake up to report cancellation.
 const settle=()=>new Promise(resolve=>{const timeout=setTimeout(resolve,200);requestAnimationFrame(()=>requestAnimationFrame(()=>{clearTimeout(timeout);resolve();}));});
 function assertStable(){if(cleaned||cancelled||document.hidden)throw Error('Captura interrompida. Mantenha a aba da IA ativa, sem rolar, e tente novamente.');
  if(!root.isConnected||blocks.some(b=>!b.isConnected)||innerWidth!==viewport.width||innerHeight!==viewport.height)throw Error('A página mudou durante a captura. Tente novamente.');
  const b=bounds();if(initial&&(Math.abs(b.width-initial.width)>1||Math.abs(b.height-initial.height)>1))throw Error('O tamanho da resposta mudou durante a captura. Aguarde o carregamento e tente novamente.');return b;
 }
 try {
  // Claude.ai puts tables in a horizontal scroller with paint containment. When a
  // table is wider than the column, let it extend to the right instead of failing;
  // the text keeps its line breaks and the image becomes wider.
  for(const block of blocks)for(const el of block.querySelectorAll('*')){
   if(el.clientWidth>0&&el.scrollWidth>el.clientWidth+3&&/auto|scroll/.test(getComputedStyle(el).overflowX)){set(el,'overflow','visible');set(el,'contain','none');parts.push(...el.children);
    // Gemini wraps that scroller in a block with overflow-x: hidden, which would clip it again.
    if(found.unclip)for(let up=el.parentElement;up&&up!==root;up=up.parentElement)if(getComputedStyle(up).overflowX!=='visible')set(up,'overflow','visible');}
  }
  await Promise.race([document.fonts.ready,new Promise(resolve=>setTimeout(resolve,1800))]);await settle();initial=bounds();
  // Reserve scroll room so the last tile can clear the site's composer.
  spacer.style.height=spacer.style.minHeight=`${Math.ceil(initial.height+innerHeight)}px`;
  spacer.style.width=`${Math.ceil(initial.width+innerWidth)}px`;
  // Start from the answer, regardless of where the user stopped reading. This
  // also brings nested scroll containers into view before fixing image bounds.
  blocks[0].scrollIntoView({block:'start',inline:'nearest',behavior:'instant'});
  await settle();initial=bounds();
  // Hidden overflow (citation chips with ellipsis, screen-reader text) is clipped
  // by design and looks the same on screen, so it is captured as displayed.
  async function step({y:offset,x:offsetX=0}){
   let b=assertStable();const clip=scroller===document.scrollingElement?{top:0,bottom:innerHeight,left:0,right:innerWidth}:scroller.getBoundingClientRect();
   const safeTop=Math.max(0,clip.top+scroller.clientTop)+72,safeBottom=Math.min(innerHeight,clip.bottom)-160;
   const safeLeft=Math.max(0,clip.left+scroller.clientLeft)+8,safeRight=Math.min(innerWidth,clip.left+scroller.clientLeft+scroller.clientWidth)-8;
   if(safeBottom-safeTop<120)throw Error('Aumente a altura da janela do Chrome para capturar a resposta.');
   // Scroll both axes atomically and remeasure: the site's own scroll handlers
   // can restore an earlier position after our first move. Retries are bounded;
   // cancellation and changes of page/size still fail immediately.
   for(let attempt=0;attempt<4;attempt++){
    b=assertStable();
    scroller.scrollTo({top:scroller.scrollTop+b.top+offset-safeTop,left:scroller.scrollLeft+b.left+offsetX-safeLeft,behavior:'instant'});
    await settle();b=assertStable();
    const x=b.left+offsetX,y=b.top+offset;
    const remainingHeight=initial.height-offset,remainingWidth=initial.width-offsetX;
    let height=Math.min(remainingHeight,safeBottom-y),width=Math.min(remainingWidth,safeRight-x);
    // DOM rectangles are fractional (zoom, fonts, flex layout). A last strip of
    // less than one CSS pixel is still content, not a failed scroll operation.
    // Use a fraction of our safety margin to include it in the preceding tile.
    if(height>0&&remainingHeight-height>0&&remainingHeight-height<1)height=remainingHeight;
    if(width>0&&remainingWidth-width>0&&remainingWidth-width<1)width=remainingWidth;
    if(y<safeTop-2||height<=0||x<safeLeft-2||width<=0)continue;
    await settle();const settled=assertStable();
    if(Math.abs(settled.top-b.top)>1||Math.abs(settled.left-b.left)>1)continue;
    const tile={x,y,width,height,offset,offsetX,viewport};check(tile);return tile;
   }
   throw Error('A página não manteve a posição necessária para capturar a resposta. Aguarde a rolagem parar e tente novamente.');
  }
  function check(tile){const b=assertStable();if(Math.abs(b.top+tile.offset-tile.y)>1||Math.abs(b.left+tile.offsetX-tile.x)>1)throw Error('A página rolou durante a captura. Tente novamente.');
   // An unrelated overlay must never be included in the exported answer.
   for(let y=tile.y+2;y<tile.y+tile.height;y+=32)for(const fraction of [.03,.5,.97]){
    const node=document.elementFromPoint(tile.x+tile.width*fraction,y);
    if(node&&!root.contains(node)&&!node.contains(root)&&!blocks.some(block=>node.contains(block)))throw Error('Uma janela ou controle está cobrindo a resposta. Feche-o e tente novamente.');
   }
   return true;
  }
  globalThis.__iaTecShot={step,check,cleanup};return {...initial,viewport,ratio:devicePixelRatio,renderScale};
 }catch(error){cleanup();throw error;}
}
