// Optional vendor refresh from @huggingface/transformers 3.7.6. Production uses the checked-in browser files.
import {mkdir,copyFile} from 'node:fs/promises';
const target='frontend/public/speech-runtime';
await mkdir(target,{recursive:true});
for(const name of ['transformers.min.js','ort-wasm-simd-threaded.jsep.mjs','ort-wasm-simd-threaded.jsep.wasm']){
  await copyFile('node_modules/@huggingface/transformers/dist/'+name,target+'/'+name);
}

