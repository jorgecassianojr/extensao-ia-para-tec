import {marked} from 'marked';
import {sanitizeContent} from './sanitize.js';
import {formatTables} from './tables.js';
export function convertInput({html='',text='',format='auto'},win=window) {
 let input;
 if(format==='html'||(format==='auto'&&html))input=html||text;
 else if(format==='text') {const div=win.document.createElement('div');div.textContent=text;input='<p>'+div.innerHTML.replace(/\n/g,'<br>')+'</p>';}
 else input=marked.parse(text,{gfm:true,breaks:false});
 const result=sanitizeContent(input,win);
 const template=win.document.createElement('template');template.innerHTML=result.html;
 formatTables(template.content);
 return {...result,html:template.innerHTML,text:template.content.textContent};
}
