"use client";
import { useEffect, useRef, useState } from "react";
import type { Worker } from "tesseract.js";

export function Scanner({onCode}: {onCode:(code:string)=>void}) {
  const video = useRef<HTMLVideoElement>(null);
  const callback = useRef(onCode);
  callback.current = onCode;
  const [status,setStatus] = useState("Loading text recognition…");
  const [ready,setReady] = useState(false);
  const [green,setGreen] = useState(false);
  const [count,setCount] = useState(0);
  const [quality,setQuality] = useState("");
  const [preview,setPreview] = useState("");
  const [phase,setPhase] = useState("Starting");
  const [manual,setManual] = useState(false);
  const trigger = useRef<() => void>(()=>{});
  const [version,setVersion] = useState(0);
  const [ratio,setRatio] = useState("4 / 3");
  const last = useRef({roll:"",time:0});
  useEffect(()=>{
    let stopped=false, stream:MediaStream|undefined, worker:Worker|undefined, timer=0, busy=false;
    let attempt=0;
    
    setReady(false); setGreen(false); setCount(0);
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
        setReady(true);setStatus("Scanning printed roll number…");
        async function scan(){
          if(stopped||!worker||!v||busy)return;
          busy=true; window.clearTimeout(timer); setManual(true);
          try{
            if(v.readyState>=2&&v.videoWidth){
              const c=document.createElement("canvas");
              const w=Math.round(v.videoWidth*.90),h=Math.round(v.videoHeight*.20);
              const scale=Math.max(1,Math.min(4,1600/w));
              c.width=Math.round(w*scale);c.height=Math.round(h*scale);
              const ctx=c.getContext("2d");
              if(!ctx)throw new Error("Canvas unavailable");
              ctx.fillStyle="#fff";ctx.fillRect(0,0,c.width,c.height);
              ctx.filter=attempt%2===0?"grayscale(1) contrast(1.5)":"grayscale(1)";
              ctx.drawImage(v,Math.round(v.videoWidth*.05),Math.round(v.videoHeight*.40),w,h,0,0,c.width,c.height);
              setPreview(c.toDataURL("image/jpeg",.75));
              setCount(n=>n+1);
              setPhase("Reading captured strip…");
              await worker.setParameters({tessedit_pageseg_mode:attempt++%2===0?PSM.SINGLE_LINE:PSM.SPARSE_TEXT});
              const result=await worker.recognize(c);
              if(stopped)return;
              const raw=result.data.text.toUpperCase().replace(/\s/g,"");
              const matches=[...new Set(raw.match(/A24AID[0-9]{2}(?![0-9])/g)||[])];
              const match=matches.length===1?matches[0]:null;
              setQuality("OCR confidence: "+Math.round(result.data.confidence)+"% · "+(match?"Valid roll found":raw?"Text read, but no valid class roll":"No text recognized"));
              setPhase("Recognition completed");
              if(match){
                const roll=match;
                {
                  setGreen(true);setStatus(roll);
                  if(last.current.roll!==roll||Date.now()-last.current.time>15000){
                    last.current={roll,time:Date.now()};callback.current(roll);
                  }
                }
              }else{setGreen(false);setStatus("Scanning printed roll number…");}
            }
          }catch(e){if(!stopped){setStatus("Text recognition failed. Restart camera.");setPhase(e instanceof Error?e.message:"OCR error");}}
          finally{busy=false;if(!stopped)setManual(false);}
          if(!stopped)timer=window.setTimeout(()=>void scan(),350);
        }
        trigger.current=()=>void scan();
        void scan();
      }catch{if(!stopped)setStatus("Camera or OCR could not start. Allow camera access and check internet, then restart.");}
    }
    void start();
    return()=>{stopped=true;trigger.current=()=>{};window.clearTimeout(timer);stream?.getTracks().forEach(t=>t.stop());if(worker)void worker.terminate();};
  },[version]);
  return <div>
    <div style={{position:"relative",width:"100%",aspectRatio:ratio,background:"#111",overflow:"hidden",borderRadius:12}}>
      <video ref={video} autoPlay muted playsInline style={{width:"100%",height:"100%",objectFit:"contain"}}/>
      <div style={{position:"absolute",left:"5%",right:"5%",top:"40%",height:"20%",border:"3px solid "+(green?"#22c55e":"white"),borderRadius:8,boxShadow:"0 0 0 999px rgba(0,0,0,.55)",pointerEvents:"none"}}/>
      {ready&&!green&&<div className="barcode-sweep" style={{position:"absolute",left:"6%",right:"6%",top:"50%",height:2,background:"white",pointerEvents:"none"}}/>}
    </div>
    <p role="status" style={{fontWeight:800,color:green?"#166534":undefined}}>{status}</p>
    <p className="muted">Place only the printed roll number below the barcode inside the white box. OCR attempts: {count}</p>
    <p className="muted">{phase} · {quality}</p>
    {preview&&<div><p className="muted">Actual text crop being read:</p><img src={preview} alt="Captured roll number strip" style={{width:"100%",display:"block",border:"1px solid #aaa"}}/></div>}
    <button type="button" className="btn" disabled={!ready||manual} onClick={()=>trigger.current()}>Capture &amp; read text</button>{" "}
    <button type="button" className="btn secondary" onClick={()=>setVersion(n=>n+1)}>Restart camera</button>
  </div>;
}
