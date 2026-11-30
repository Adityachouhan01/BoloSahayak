let worker;
export function localMicrophone({lang, status, listening, result, done}) {
  let stream, recorder, timeout, cancelled=false, processing=false;
  function release() {
    clearTimeout(timeout);
    stream?.getTracks().forEach(track=>track.stop());
  }
  function stop(){
    if(processing)return;
    if(recorder?.state==='recording')recorder.stop();
    else abort();
  }
  function abort(){
    cancelled=true;
    if(recorder?.state==='recording')recorder.stop();
    if(processing){worker?.terminate();worker=undefined}
    release();done();
  }
  async function run(){
    try{
      status('Allow microphone access if asked. Local speech is ready.');
      stream=await navigator.mediaDevices.getUserMedia({audio:true});
      if(cancelled){release();return}
      recorder=new MediaRecorder(stream);
      const chunks=[];
      recorder.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)};
      recorder.onerror=()=>{status('Recording failed. Check the selected microphone.');abort()};
      recorder.onstop=async()=>{
        release();
        if(cancelled)return;
        processing=true;listening(false);status('Transcribing on this device…');
        try{
          const blob=new Blob(chunks,{type:recorder.mimeType});
          const ctx=new OfflineAudioContext(1,1,16000);
          const audio=await ctx.decodeAudioData(await blob.arrayBuffer());
          if(cancelled)return;
          const samples=audio.getChannelData(0);
          if(!samples.some(v=>Math.abs(v)>0.003))throw Error('No sound detected. Check your microphone and try again.');
          worker??=new Worker(import.meta.env.BASE_URL + 'transcribe.worker.js',{type:'module'});
          worker.onmessage=({data})=>{
            if(cancelled)return;
            if(data.error){console.error(data.error);status('Local speech processing failed. Please retry.')}
            else if(data.text){result(data.text);status('Transcript ready — review and send.')}
            else status('No words detected. Please try again.');
            done();
          };
          worker.onerror=()=>{worker.terminate();worker=undefined;status('Local speech engine could not start. Please reload and retry.');done()};
          worker.postMessage({samples,lang},[samples.buffer]);
        }catch(error){if(!cancelled){status(error.message);done()}}
      };
      recorder.start();listening(true);
      status('Listening on this device. Tap the mic again when you finish speaking.');
      timeout=setTimeout(stop,30000);
    }catch(error){
      release();
      if(!cancelled){status(error.name==='NotAllowedError'?'Allow microphone access in the site settings, then tap the mic again.':'Microphone unavailable. Check the selected input device.');done()}
    }
  }
  return {run,stop,abort};
}


