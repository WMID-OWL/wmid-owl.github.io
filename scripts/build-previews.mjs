// Build only changed derivatives. Originals remain the source of truth.
import {readFile,writeFile,mkdir,access} from "node:fs/promises";
import {execFileSync} from "node:child_process";
import {createHash} from "node:crypto";
import {extname} from "node:path";
const roster=JSON.parse(await readFile("data/wrestlers.json","utf8"));
const output="assets/previews", manifest=output+"/index.json";
await mkdir(output,{recursive:true});
const old=JSON.parse(await readFile(manifest,"utf8").catch(()=>"{}")), next={};
let errors=0;
for (const w of roster) for(const [kind,src] of [["photo",w.photo],["video",w.finisherGif],["video",w.finisher2Gif]]) {
    if(!src || next[src] || !src.startsWith("assets/images/") || src.includes("..")) continue;
    const photo=kind==="photo";
    if(!photo && extname(src).toLowerCase()!==".gif") continue;
    try {
        const bytes=await readFile(src);
        if (!bytes.length) throw Error("Empty asset");
        const hash=createHash("sha256").update(bytes).digest("hex").slice(0,20);
        const target=output+"/"+hash+(photo?".webp":".mp4");
        if (old[src]!==target || !await access(target).then(()=>true,()=>false)) {
            const options=photo ?
                ["-vf","scale=480:720:force_original_aspect_ratio=decrease","-frames:v","1","-c:v","libwebp","-quality","82"] :
                ["-vf","scale=trunc(iw/2)*2:trunc(ih/2)*2","-an","-pix_fmt","yuv420p","-c:v","libx264","-crf","24","-movflags","+faststart"];
            execFileSync("ffmpeg",["-loglevel","error","-nostdin","-y","-i",src,...options,target],{stdio:"inherit",timeout:90000});
        }
        next[src]=target;
    } catch(error){console.error(src,error.message);errors++}
}
await writeFile(manifest,JSON.stringify(next,null,2)+"\n");
console.log(Object.keys(next).length+" previews ready. "+errors+" errors.");
if(errors)process.exitCode=1;
