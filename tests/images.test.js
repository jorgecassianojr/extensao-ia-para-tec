import {test} from 'node:test';import assert from 'node:assert/strict';
import {imageSize,imageFilename} from '../src/images/geometry.js';
import {saveImage,saveResponseImage,folderPermission} from '../src/images/save.js';
import {captureOriginal} from '../src/images/original.js';

test('erro assíncrono da página chega ao conversor e executa a restauração',async()=>{
 const oldCanvas=globalThis.OffscreenCanvas,oldController=globalThis.__iaTecShot;
 let cleaned=false,removed=false;
 globalThis.OffscreenCanvas=class{getContext(){return {};}};
 globalThis.__iaTecShot={step:async()=>{throw Error('Falha específica de enquadramento');},cleanup:()=>{cleaned=true;}};
 const tab={id:1,windowId:2,url:'https://claude.ai/chat/test'};
 const api={tabs:{query:async()=>[tab],onActivated:{addListener(){},removeListener(){removed=true;}}},scripting:{executeScript:async options=>[{result:options.files?{ok:true,value:{width:600,height:100,ratio:1,renderScale:2}}:await options.func(...options.args)}]}};
 try{await assert.rejects(captureOriginal(api,tab),/Falha específica de enquadramento/);assert.equal(cleaned,true);assert.equal(removed,true);}
 finally{if(oldCanvas===undefined)delete globalThis.OffscreenCanvas;else globalThis.OffscreenCanvas=oldCanvas;if(oldController===undefined)delete globalThis.__iaTecShot;else globalThis.__iaTecShot=oldController;}
});
test('PNG mantém toda a altura e reduz resolução quando excede limites',()=>{
 assert.deepEqual(imageSize(800,2000,2),{width:1600,height:4000,scale:2,reduced:false});
 const large=imageSize(1000,25000,2);assert.ok(large.height<=30000);assert.ok(large.width*large.height<=48001000);assert.ok(large.reduced);
 assert.throws(()=>imageSize(800,61000));assert.throws(()=>imageSize(0,10));
});
test('nomes numerados por IA têm no mínimo dois dígitos e não incluem caminhos',()=>{
 assert.equal(imageFilename('claude',1),'resposta claude 01.png');
 assert.equal(imageFilename('chatgpt',2),'resposta gpt 02.png');
 assert.equal(imageFilename('gemini',3),'resposta gemini 03.png');
 assert.equal(imageFilename('claude',100),'resposta claude 100.png');
 assert.equal(imageFilename('../private',1),'resposta 01.png');
 assert.throws(()=>imageFilename('claude',0));
});
test('pasta sem permissão não recebe arquivo e não troca silenciosamente para Downloads',async()=>{
 let writes=0,downloads=0;await assert.rejects(saveImage(new Blob(['png']),'test.png',{directory:{queryPermission:async()=> 'prompt',getFileHandle:async()=>writes++},downloads:{download:async()=>downloads++}}),/Renove/);
 assert.equal(writes,0);assert.equal(downloads,0);
});
// Chrome 158: a folder handle stored before the update never settles any call;
// the same folder picked again answers at once.
const stuckFolder=()=>({name:'Prints',queryPermission:()=>new Promise(()=>{}),getFileHandle:()=>new Promise(()=>{})});
test('pasta que não responde vira erro com orientação em vez de travar',async()=>{
 let downloads=0;
 await assert.rejects(saveImage(new Blob(['png']),'test.png',{directory:stuckFolder(),downloads:{download:async()=>downloads++},folderTimeoutMs:20}),/não respondeu.*Escolher pasta/);
 assert.equal(downloads,0);
 await assert.rejects(folderPermission(stuckFolder(),20),/não respondeu/);
 assert.equal(await folderPermission({queryPermission:async()=> 'granted'},20),'granted');
});
test('pasta que não responde libera a contagem para a próxima imagem',async()=>{
 for(let i=0;i<2;i++)await assert.rejects(saveResponseImage(new Blob(['png']),'claude',{directory:stuckFolder(),folderTimeoutMs:20}),/não respondeu/);
});
test('gravação escolhida só é concluída após fechar o arquivo',async()=>{
 const calls=[];const blob=new Blob(['png']);const directory={name:'Estudos',queryPermission:async()=> 'granted',getFileHandle:async(name)=>{calls.push(name);return {createWritable:async()=>({write:async data=>{assert.equal(data,blob);calls.push('write');},close:async()=>calls.push('close')})};}};
 const result=await saveImage(blob,'test.png',{directory});assert.deepEqual(calls,['test.png','write','close']);assert.match(result.message,/salva em Estudos/);
});
test('Downloads usa PNG e subpasta com prevenção de sobrescrita',async()=>{
 let options;const result=await saveImage(new Blob(['png'],{type:'image/png'}),'test.png',{directory:null,downloads:{download:async value=>{options=value;return 5;}}});
 assert.equal(options.filename,'IA para TEC/test.png');assert.equal(options.conflictAction,'uniquify');assert.match(options.url,/^data:image\/png;base64,/);assert.equal(result.downloadId,5);
});
