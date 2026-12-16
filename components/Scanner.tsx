"use client";
import { useEffect, useRef, useState } from "react";
import type { Worker } from "tesseract.js";

export function Scanner({onCode}: {onCode:(code:string)=>Promise<void>}) {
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
  const [ratio,setRatio] = useState("4 / 3");
  const [mode,setMode]=useState<"capture"|"auto">("capture");
  const modeRef=useRef(mode);
  const last=useRef("");
  const [zoom,setZoom]=useState(1);
  const startAuto=useRef<()=>void>(()=>{});
  useEffect(()=>{
    let stopped=false, stream:MediaStream|undefined, worker:Worker|undefined, timer=0, busy=false;
    let previous:Uint8ClampedArray|undefined, frame=0;
    
    
    setReady(false); setGreen(false); 
    async function start(){
      try {
        setStatus("Starting camera…");
        stream=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:{ideal:"environment"},width:{ideal:1920},height:{ideal:1080}}});
        if(stopped){stream.getTracks().forEach(t=>t.stop());return;}
        const v=video.current;
        if(!v)return;
        v.srcObject=stream;
        await v.play();
        if(stopped)return;
        if(v.videoWidth&&v.videoHeight)setRatio(v.videoWidth+" / "+v.videoHeight);
        setStatus("Loading OCR engine…");
        const {createWorker,PSM}=await import("tesseract.js");
        worker=await createWorker("eng", 1, {logger: m => { if(!stopped) setPhase(m.status+" "+Math.round((m.progress||0)*100)+"%"); }});
        if(stopped){await worker.terminate();return;}
        await worker.setParameters({tessedit_char_whitelist:"ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789* ",tessedit_pageseg_mode:PSM.SINGLE_LINE});
        if(stopped)return;
        const track=stream.getVideoTracks()[0];
        const caps=track.getCapabilities?.() as (MediaTrackCapabilities & {focusMode?:string[]})|undefined;
        if(caps?.focusMode?.includes("continuous"))try{await track.applyConstraints({advanced:[{focusMode:"continuous"} as MediaTrackConstraintSet]});}catch{}
        setReady(true);setStatus("Ready for next student");
        async function scan(){
          if(stopped||!worker||!v||busy)return;
          busy=true; window.clearTimeout(timer); setManual(true);
          try{
            if(v.readyState>=2&&v.videoWidth){
              const probe=document.createElement("canvas");probe.width=64;probe.height=24;
              const pc=probe.getContext("2d",{willReadFrequently:true});
              if(!pc)return;
              pc.drawImage(v,v.videoWidth*.05,v.videoHeight*.35,v.videoWidth*.90,v.videoHeight*.30,0,0,64,24);
              const pixels=pc.getImageData(0,0,64,24).data;
              let edges=0,change=0;
              for(let i=4;i<pixels.length;i+=4){if(i%256!==0&&Math.abs(pixels[i]-pixels[i-4])>35)edges++;if(previous)change+=Math.abs(pixels[i]-previous[i]);}
              const stable=!!previous&&change/(64*24)<14;previous=pixels;
              if(edges<12){setZoom(1);setStatus("Show printed roll number");return;}
              if(modeRef.current==="capture"&&!stable){setStatus("Hold ID steady for automatic capture");return;}
              const c=document.createElement("canvas");
              const z=modeRef.current==="auto"&&frame%3!==2?1.35:1;
              setZoom(z);
              const w=Math.round(v.videoWidth*.90/z),h=Math.round(v.videoHeight*(frame++%3===2?.40:.24)/z);
              const scale=Math.max(1,Math.min(4,1800/w));
              c.width=Math.round(w*scale);c.height=Math.round(h*scale);
              const ctx=c.getContext("2d");
              if(!ctx)throw new Error("Canvas unavailable");
              ctx.fillStyle="#fff";ctx.fillRect(0,0,c.width,c.height);
              ctx.filter="grayscale(1) contrast(1.35)";
              ctx.drawImage(v,Math.round((v.videoWidth-w)/2),Math.round((v.videoHeight-h)/2),w,h,0,0,c.width,c.height);
              
              
              setPhase("Reading captured strip…");
              
              let result=await worker.recognize(c);
              if(stopped)return;
              if(!/(?:A|4)2(?:4|A)(?:A|4)[I1L](?:D|0|O)[0-9]{2}(?![0-9])/i.test(result.data.text.replace(/\s/g,""))){
                await worker.setParameters({tessedit_pageseg_mode:PSM.SPARSE_TEXT});
                try{result=await worker.recognize(c);}finally{await worker.setParameters({tessedit_pageseg_mode:PSM.SINGLE_LINE});}
              }
              if(stopped)return;
              const raw=result.data.text.toUpperCase().replace(/\s/g,"");
              // Allow common OCR confusions only in the known class prefix.
              // Never guess or replace the student's two digits.
              const matches=[...new Set(Array.from(raw.matchAll(/(?:A|4)2(?:4|A)(?:A|4)[I1L](?:D|0|O)([0-9]{2})(?![0-9])/g),m=>"A24AID"+m[1]))];
              const match=matches.length===1?matches[0]:null;
              setQuality("OCR confidence: "+Math.round(result.data.confidence)+"% · "+(match?"Valid roll found":raw?"Text read, but no valid class roll":"No text recognized"));
              setPhase("Recognition completed");
              if(match){
                const roll=match;
                {
                  setGreen(true);setStatus(roll);
                  if(last.current!==roll){
                    last.current=roll;
                    await callback.current(roll);
                    if(!stopped){setGreen(false);setStatus("Ready for next student");}
                  }else{setGreen(false);setStatus("Remove ID card for next scan");}
                }
              }else{setGreen(false);setStatus("Align printed roll inside box · retrying");}
            }
          }catch(e){if(!stopped){setStatus("Text recognition failed. Restart camera.");setPhase(e instanceof Error?e.message:"OCR error");}}
          finally{busy=false;if(!stopped){setManual(false);timer=window.setTimeout(()=>void scan(),modeRef.current==="capture"?350:250);}}
          
        }
        
        startAuto.current=()=>{window.clearTimeout(timer);previous=undefined;void scan();};
        startAuto.current();

      }catch{if(!stopped)setStatus("Camera or OCR could not start. Allow camera access and check internet, then restart.");}
    }
    void start();
    return()=>{stopped=true;startAuto.current=()=>{};window.clearTimeout(timer);stream?.getTracks().forEach(t=>t.stop());if(worker)void worker.terminate();};
  },[version]);
  function changeMode(next:"capture"|"auto"){modeRef.current=next;setMode(next);setZoom(1);setStatus("Ready for next student");startAuto.current();}
  return <div>
    <div style={{display:"flex",gap:8,marginBottom:12}}>
      <button type="button" className={mode==="capture"?"btn":"btn secondary"} onClick={()=>changeMode("capture")}>Auto Capture</button>
      <button type="button" className={mode==="auto"?"btn":"btn secondary"} onClick={()=>changeMode("auto")}>Auto Scan</button>
    </div>
    <div style={{position:"relative",width:"100%",aspectRatio:ratio,background:"#111",overflow:"hidden",borderRadius:12}}>
      <video ref={video} autoPlay muted playsInline style={{width:"100%",height:"100%",objectFit:"contain",transform:"scale("+zoom+")",transition:"transform 180ms ease"}}/>
      <div style={{position:"absolute",left:"5%",right:"5%",top:"34%",height:"32%",border:"3px solid "+(green?"#22c55e":"white"),borderRadius:8,boxShadow:"0 0 0 999px rgba(0,0,0,.55)",pointerEvents:"none"}}/>
      {ready&&!green&&<div className="barcode-sweep" style={{position:"absolute",left:"6%",right:"6%",top:"50%",height:2,background:"white",pointerEvents:"none"}}/>}
    </div>
    <p role="status" style={{fontWeight:800,color:green?"#166534":undefined}}>{status}</p>
    <p className="muted">Place only the printed roll number below the barcode inside the white box. </p>
    {!ready&&<p className="muted">{phase}</p>}
    {ready&&!green&&quality&&<p className="muted">{quality}</p>}
    {ready&&<p className="muted">{manual?"Processing…":mode==="capture"?"Automatic capture enabled":"Adaptive zoom enabled"}</p>}
    <button type="button" className="btn secondary" onClick={()=>setVersion(n=>n+1)}>Restart camera</button>
  </div>;
}
