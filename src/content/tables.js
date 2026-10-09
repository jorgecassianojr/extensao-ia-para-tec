// Only application-owned styles are added, after sanitization.
export function formatTables(root) {
 for(const table of root.querySelectorAll('table')) {
  table.setAttribute('style','border-collapse:collapse;max-width:100%;margin:12px 0 20px;');
  for(const cell of table.querySelectorAll('td,th')) {
   cell.setAttribute('style','border:1px solid;padding:10px 14px;vertical-align:top;');
   if(cell.tagName==='TH')cell.style.backgroundColor='rgba(127, 127, 127, 0.16)';
  }
  // Claude wraps each table in a scrolling div. Find the surrounding text flow.
  let block=table;
  while(block.parentElement&&block.parentElement!==root&&block.parentElement.tagName==='DIV'&&block.parentElement.children.length===1&&!Array.from(block.parentElement.childNodes).some(n=>n.nodeType===3&&n.textContent.trim()))block=block.parentElement;
  const previous=block.previousElementSibling;
  const title=previous&&(previous.matches('h1,h2,h3,h4,h5,h6')||(previous.matches('p')&&previous.querySelector('strong,b')&&previous.textContent.trim()===(previous.querySelector('strong,b').textContent.trim())))?previous:null;
  if(title)title.setAttribute('style','margin:24px 0 8px;font-weight:600;');
  const anchor=title||block,before=anchor.previousElementSibling;
  // A real blank paragraph survives paste sanitizers that discard CSS margins.
  if(before&&(before.matches('table')||before.querySelector('table'))) {
   const spacer=root.ownerDocument.createElement('p');spacer.append(root.ownerDocument.createElement('br'));spacer.setAttribute('style','margin:0;line-height:16px;');anchor.before(spacer);
  }
 }
}
