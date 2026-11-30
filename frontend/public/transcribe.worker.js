import {env, pipeline} from './speech-runtime/transformers.min.js';

env.allowLocalModels = true;
env.allowRemoteModels = false;
env.localModelPath = new URL('./models/', self.location.href).href;
env.backends.onnx.wasm.wasmPaths = new URL('./speech-runtime/', self.location.href).href;
env.backends.onnx.wasm.numThreads = 1;
let recognizer;
self.onmessage = async ({data}) => {
  try {
    recognizer ??= await pipeline('automatic-speech-recognition', 'whisper-tiny', {
      device: 'wasm', dtype: 'q8'
    });
    const result = await recognizer(data.samples, {
      task: 'transcribe',
      ...(data.lang === 'mix' ? {} : {language: data.lang === 'hi' ? 'hindi' : 'english'})
    });
    self.postMessage({text:result.text.trim()});
  } catch (error) {
    self.postMessage({error:String(error.message || error)});
  }
};



