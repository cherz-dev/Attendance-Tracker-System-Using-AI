"use client";
import { useEffect, useRef, useState } from "react";
import type { Worker } from "tesseract.js";

export function Scanner({onCode}: {onCode:(code:string)=>Promise<boolean>}) {
  const video = useRef<HTMLVideoElement>(null);
  const callback = useRef(onCode);
  callback.current = onCode;
  const [status,setStatus] = useState("Loading text recognition…");
  const [ready,setReady] = useState(false);
  const [green,setGreen] = useState(false);
  const [quality,setQuality] = useState("");
  const [phase,setPhase] = useState("Starting");
  const [manual,setManual] = useState(false);
  
  const [version,setVersion] = useState(0);
  const [method,setMethod]=useState<"ocr"|"native"|"barcode">("ocr");
  const [desktop,setDesktop]=useState(false);
  const [cameraInfo,setCameraInfo]=useState("");
  useEffect(()=>{setDesktop(!/Android|iPhone|iPad|Mobile/i.test(navigator.userAgent));},[]);
  const [elapsed,setElapsed]=useState("");
  const [ratio,setRatio] = useState("4 / 3");
  const [mode,setMode]=useState<"capture"|"auto">("capture");
  const modeRef=useRef(mode);
  const last=useRef("");
  const [zoom,setZoom]=useState(1);
  const startAuto=useRef<()=>void>(()=>{});
  useEffect(()=>{
    let stopped=false, stream:MediaStream|undefined, worker:Worker|undefined, timer=0, busy=false;
    let frame=0, misses=0, pauseUntil=0, zoomLevel=1, started=performance.now();
    const laptop=!/Android|iPhone|iPad|Mobile/i.test(navigator.userAgent);
    let candidate="", confirmations=0;
    type Detector = {detect:(source:HTMLCanvasElement)=>Promise<Array<{rawValue?:string;rawText?:string}>>};
    const native=globalThis as unknown as {TextDetector?:new()=>Detector;BarcodeDetector?:new(options:{formats:string[]})=>Detector};
    let detector:Detector|undefined;
    let previous:Uint8ClampedArray|undefined;
    const probe=document.createElement("canvas");probe.width=64;probe.height=24;
    const capture=document.createElement("canvas");
    
    
    setReady(false); setGreen(false); last.current=""; 
    async function start(){
      try {
        setStatus("Starting camera…");
        stream=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:{ideal:"environment"},width:{ideal:laptop?1920:1280},height:{ideal:laptop?1080:720},frameRate:{ideal:laptop?30:24,max:30}}});
        if(stopped){stream.getTracks().forEach(t=>t.stop());return;}
        const v=video.current;
        if(!v)return;
        v.srcObject=stream;
        await v.play();
        if(stopped)return;
        if(v.videoWidth&&v.videoHeight){setRatio(v.videoWidth+" / "+v.videoHeight);setCameraInfo(v.videoWidth+" × "+v.videoHeight+" · "+(laptop?"Desktop webcam":"Mobile camera"));}
        if(method==="native"&&!native.TextDetector){setStatus("Method 2 unavailable on this browser. Choose Method 1 or 3.");return;}
        if(method==="barcode"&&!native.BarcodeDetector){setStatus("Method 3 unavailable on this browser. Choose Method 1.");return;}
        if(method==="native")detector=new (native.TextDetector!)();
        if(method==="barcode")detector=new (native.BarcodeDetector!)({formats:["code_39","code_128","codabar"]});
        if(method==="ocr"){
        setStatus("Loading OCR engine…");
        const {createWorker,PSM}=await import("tesseract.js");
        worker=await createWorker("eng", 1, {logger: m => { if(!stopped && m.status!=="recognizing text") setPhase(m.status+" "+Math.round((m.progress||0)*100)+"%"); }});
        if(stopped){await worker.terminate();return;}
        await worker.setParameters({tessedit_char_whitelist:"ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789* ",tessedit_pageseg_mode:PSM.SPARSE_TEXT});
        }
        if(stopped)return;
        const track=stream.getVideoTracks()[0];
        const caps=track.getCapabilities?.() as (MediaTrackCapabilities & {focusMode?:string[];zoom?:{min:number;max:number;step:number}})|undefined;
        if(caps?.focusMode?.includes("continuous"))try{await track.applyConstraints({advanced:[{focusMode:"continuous"} as MediaTrackConstraintSet]});}catch{}
        const changeZoom=async(next:number)=>{
          if(caps?.zoom){const target=Math.max(caps.zoom.min,Math.min(caps.zoom.max,next));if(Math.abs(target-zoomLevel)>.1){try{await track.applyConstraints({advanced:[{zoom:target} as MediaTrackConstraintSet]});zoomLevel=target;}catch{}}}
        };
        setReady(true);setStatus("Ready for next student");
        async function scan(){
          if(stopped||(!worker&&!detector)||!v||busy)return;
          if(Date.now()<pauseUntil){timer=window.setTimeout(()=>void scan(),250);return;}
          busy=true; window.clearTimeout(timer); setManual(true);
          try{
            if(v.readyState>=2&&v.videoWidth){
              const pc=probe.getContext("2d",{willReadFrequently:true});
              if(!pc)return;
              pc.drawImage(v,0,0,v.videoWidth,v.videoHeight,0,0,64,24);
              const pixels=pc.getImageData(0,0,64,24).data;
              let edges=0,change=0;
              for(let i=4;i<pixels.length;i+=4){if(i%256!==0&&Math.abs(pixels[i]-pixels[i-4])>35)edges++;if(previous)change+=Math.abs(pixels[i]-previous[i]);}
              const stable=!!previous&&change/(64*24)<14;previous=pixels;
              if(!laptop&&edges<5){setStatus("Show printed roll number");return;}
              if(!laptop&&modeRef.current==="capture"&&!stable&&frame===0){frame++;return;}
              const c=capture;
              const regions=laptop?[[0,.45,.80,.55],[.15,.25,.70,.50],[0,0,1,1],[.25,.35,.50,.35],[0,.25,1,.75],[.35,.35,.65,.65]]:[[0,.45,.80,.55],[0,0,1,1],[.15,.20,.70,.65],[0,.25,1,.75],[0,.15,.65,.60],[.35,.35,.65,.65]];
              const [rx,ry,rw,rh]=method==="barcode"?[0,0,1,1]:regions[frame%regions.length];frame++;
              const w=Math.round(v.videoWidth*rw),h=Math.round(v.videoHeight*rh);
              const scale=laptop&&method==="ocr"?Math.min(2.5,1200/w,800/h):Math.min(1.8,1000/w,650/h);
              c.width=Math.round(w*scale);c.height=Math.round(h*scale);
              const ctx=c.getContext("2d");
              if(!ctx)throw new Error("Canvas unavailable");
              ctx.fillStyle="#fff";ctx.fillRect(0,0,c.width,c.height);
              ctx.filter=laptop&&method==="ocr"?"grayscale(1) contrast(1.6) brightness(1.08)":"grayscale(1) contrast(1.35)";
              ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality="high";
              ctx.drawImage(v,Math.round(v.videoWidth*rx),Math.round(v.videoHeight*ry),w,h,0,0,c.width,c.height);
              
              
              if(laptop&&method==="ocr"&&misses%3===2){const im=ctx.getImageData(0,0,c.width,c.height);const src=new Uint8ClampedArray(im.data);const stride=c.width*4;for(let y=1;y<c.height-1;y++)for(let x=1;x<c.width-1;x++){const i=y*stride+x*4;const p=Math.max(0,Math.min(255,3*src[i]-.5*(src[i-4]+src[i+4]+src[i-stride]+src[i+stride])));im.data[i]=im.data[i+1]=im.data[i+2]=p;}ctx.putImageData(im,0,0);}
              setPhase("Reading captured strip…");
              
              const extract=(value:string)=>{
                const raw=value.toUpperCase().split(/\r?\n/).map(line=>line.replace(/\s/g,"")).join("\n");
                return [...new Set(Array.from(raw.matchAll(/(?:A|4)2(?:4|A)(?:A|4)[I1L](?:D|0|O)([0-9]{2})(?![0-9])/g),m=>"A24AID"+m[1]))];
              };
              let result:{data:{text:string;confidence:number}};
              if(detector){const found=await detector.detect(c);result={data:{text:found.map(x=>x.rawValue??x.rawText??"").join("\n"),confidence:0}};}else{result=await worker!.recognize(c);}
              if(stopped)return;
              let matches=extract(result.data.text);
              // Retry difficult frames with adaptive local thresholding.
              if(matches.length===0&&worker&&(laptop?misses%3===2:misses%5===4)){
                const im=ctx.getImageData(0,0,c.width,c.height);
                const W=c.width,H=c.height,stride=W+1;
                const integral=new Float64Array(stride*(H+1));
                for(let y=0;y<H;y++){let sum=0;for(let x=0;x<W;x++){sum+=im.data[(y*W+x)*4];integral[(y+1)*stride+x+1]=integral[y*stride+x+1]+sum;}}
                const radius=Math.max(8,Math.round(W/90));
                for(let y=0;y<H;y++)for(let x=0;x<W;x++){
                  const l=Math.max(0,x-radius),r=Math.min(W,x+radius+1),t=Math.max(0,y-radius),b=Math.min(H,y+radius+1);
                  const mean=(integral[b*stride+r]-integral[t*stride+r]-integral[b*stride+l]+integral[t*stride+l])/((r-l)*(b-t));
                  const i=(y*W+x)*4,v=im.data[i]<mean-12?0:255;
                  im.data[i]=im.data[i+1]=im.data[i+2]=v;
                }
                ctx.putImageData(im,0,0);
                result=await worker.recognize(c);
                if(stopped)return;
                matches=extract(result.data.text);
              }
              const raw=result.data.text.trim();
              const match=matches.length===1?matches[0]:null;
              setQuality((method==="ocr"?"OCR confidence: "+Math.round(result.data.confidence)+"% · ":"Native detector · ")+(match?"Valid roll found":raw?"Text read, but no valid class roll":"No text recognized"));
              setPhase("Recognition completed");
              if(match){
                const roll=match;
                misses=0;
                if(laptop&&method==="ocr"){if(candidate===roll)confirmations++;else{candidate=roll;confirmations=1;}const exact=new RegExp("(?:^|[^A-Z0-9])\\*?"+roll+"\\*?(?:$|[^A-Z0-9])").test(result.data.text.toUpperCase());if(confirmations<2&&!(exact&&result.data.confidence>=85)){setStatus("Confirming "+roll+" · hold card steady");return;}}
                {
                  setGreen(false);setStatus("Detected "+roll+" · checking database…");
                  if(last.current!==roll){
                    last.current=roll;
                    setElapsed("Detection: "+((performance.now()-started)/1000).toFixed(2)+" s");
                    const saved=await callback.current(roll);
                    if(stopped)return;
                    setGreen(saved);setStatus(saved?"Server confirmed · "+roll:"Not saved · check result below");pauseUntil=Date.now()+3500;
                    setElapsed("Detection + submission: "+((performance.now()-started)/1000).toFixed(2)+" s");started=performance.now();
                    if(!stopped){setZoom(1);await changeZoom(1);frame=0;}
                  }else{setGreen(false);setStatus("Remove ID card for next scan");}
                }
              }else{setGreen(false);misses++;if(misses>=4){candidate="";confirmations=0;last.current="";}if(misses%(laptop?2:6)===0){await changeZoom(misses%6===0?1:misses%6===2?1.5:2);}
                setStatus("Searching printed roll · adaptive focus");}
            }
          }catch(e){if(!stopped){setStatus("Text recognition failed. Restart camera.");setPhase(e instanceof Error?e.message:"OCR error");}}
          finally{busy=false;if(!stopped){setManual(false);timer=window.setTimeout(()=>void scan(),laptop?80:350);}}
          
        }
        
        startAuto.current=()=>{window.clearTimeout(timer);previous=undefined;frame=0;misses=0;void scan();};
        startAuto.current();

      }catch{if(!stopped)setStatus("Camera or OCR could not start. Allow camera access and check internet, then restart.");}
    }
    void start();
    return()=>{stopped=true;startAuto.current=()=>{};window.clearTimeout(timer);stream?.getTracks().forEach(t=>t.stop());if(worker)void worker.terminate();};
  },[version,method]);
  function changeMode(next:"capture"|"auto"){modeRef.current=next;setMode(next);setZoom(1);setStatus("Ready for next student");startAuto.current();}
  return <div>
    <div style={{display:"flex",gap:8,flexWrap:"wrap",marginBottom:12}}>{(["ocr","native","barcode"] as const).map((m,i)=><button key={m} type="button" className={method===m?"btn":"btn secondary"} onClick={()=>{setElapsed("");setMethod(m);}}>Method {i+1}: {m==="ocr"?"Tesseract":m==="native"?"Native Text":"Native Barcode"}</button>)}</div>
    {cameraInfo&&<p className="muted">{cameraInfo}{desktop?" · OCR optimized":""}</p>}
    {elapsed&&<p className="muted">{elapsed}</p>}
    <div style={{display:"flex",gap:8,marginBottom:12}}>
      <button type="button" className={mode==="capture"?"btn":"btn secondary"} onClick={()=>changeMode("capture")}>Auto Capture</button>
      <button type="button" className={mode==="auto"?"btn":"btn secondary"} onClick={()=>changeMode("auto")}>Auto Scan</button>
    </div>
    <div style={{position:"relative",width:"100%",aspectRatio:ratio,background:"#111",overflow:"hidden",borderRadius:12}}>
      <video ref={video} autoPlay muted playsInline style={{width:"100%",height:"100%",objectFit:"contain",transform:"scale("+zoom+")",transformOrigin:"25% 75%",transition:"transform 180ms ease"}}/>
    </div>
    <p role="status" style={{fontWeight:800,color:green?"#166534":undefined}}>{status}</p>
    <p className="muted">Show the full ID card. Printed roll below the barcode is detected automatically. </p>
    {!ready&&<p className="muted">{phase}</p>}
    {ready&&!green&&quality&&<p className="muted">{quality}</p>}
    {ready&&<p className="muted">{manual?"Processing…":mode==="capture"?"Automatic capture enabled":"Adaptive zoom enabled"}</p>}
    <button type="button" className="btn secondary" onClick={()=>setVersion(n=>n+1)}>Restart camera</button>
  </div>;
}
