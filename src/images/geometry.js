export function imageSize(width,height,ratio=1) {
 if(!Number.isFinite(width)||!Number.isFinite(height)||width<1||height<1)throw Error('A resposta não possui uma área visível para capturar.');
 if(height>60000||width>10000)throw Error('A resposta é grande demais para um PNG único. Baixe um trecho pelo conversor.');
 const scale=Math.min(ratio,30000/height,30000/width,Math.sqrt(48000000/(width*height)));
 return {width:Math.ceil(width*scale),height:Math.ceil(height*scale),scale,reduced:scale<ratio};
}
export function imageFilename(provider,sequence) {
 if(!Number.isSafeInteger(sequence)||sequence<1)throw Error('Número de imagem inválido.');
 const source=provider==='claude'?' claude':provider==='chatgpt'?' gpt':provider==='gemini'?' gemini':'';
 return `resposta${source} ${String(sequence).padStart(2,'0')}.png`;
}
