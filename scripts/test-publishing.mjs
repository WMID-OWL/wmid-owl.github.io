// Exercise a synthetic Month/Week, never the working databases or a remote writer.
import assert from "node:assert/strict";
import {cpSync, readFileSync, writeFileSync, mkdtempSync, rmSync} from "node:fs";
import {join,resolve} from "node:path";
import {tmpdir} from "node:os";
import {execFileSync} from "node:child_process";
import "../js/owl-calendar.js";
const dir=mkdtempSync(join(tmpdir(),"owl-rehearsal-"));
const month="2098-12";
const read=path=>JSON.parse(readFileSync(join(dir,"data",path+".json"),"utf8"));
const save=(path,data)=>writeFileSync(join(dir,"data",path+".json"),JSON.stringify(data));
const run=script=>execFileSync(process.execPath,[resolve("scripts",script+".mjs")],{
    cwd:dir,stdio:"inherit",env:{PATH:process.env.PATH,TARGET_MONTH:month,MAX_EVENTS:"10"}
});
try {
    cpSync("data",join(dir,"data"),{recursive:true});
    cpSync("js",join(dir,"js"),{recursive:true});
    const events=["Ascension","Revolt"].map((brand,i)=>({brand,id:"test-"+i,name:brand+" test",
        eventType:"weekly",status:i?"upcoming":"completed",periodId:month,stage:"week-4"}));
    const roster=read("wrestlers").filter(w=>w.division);
    const results=events.map((e,i)=>({
        eventId:e.id,id:"match-"+i,status:"completed",order:1,rating:90+i,starRating:4,matchType:"Singles",
        sides:roster.slice(i*2,i*2+2).map(w=>({wrestlers:[w.id]})),winnerSide:0,resultType:"win",
        finish:{winner:roster[i*2].id,loser:roster[i*2+1].id,method:"Pinfall"}
    }));
    save("events",events);save("matches",[results[0]]);save("announced-matches",[{eventId:events[1].id,status:"announced"}]);
    save("segments",[]);save("title-reigns",[]);save("after-dark/archive-index",{episodes:[]});save("sunday-disservice/archive-index",{sermons:[]});
    run("build-innanet-context");
    const q=read("innanet/generation-queue");
    assert.equal(q.pendingEventCount,1);
    assert.equal(q.pendingEvents[0].event.periodId,month);
    run("write-innanet-posts");run("build-innanet-context");
    assert.equal(read("innanet/generation-queue").pendingEventCount,0);
    run("build-after-dark-context");
    assert.equal(read("after-dark/generation-queue").pendingWeekCount,0);
    events[1].status="completed";events[1].stage="week-3";
    save("events",events);save("matches",results);save("announced-matches",[]);
    run("build-after-dark-context");
    assert.equal(read("after-dark/generation-queue").pendingWeekCount,0);
    events[1].stage="week-4";save("events",events);
    save("announced-matches",[{eventId:events[1].id,status:"announced"}]);
    run("build-innanet-context");run("build-after-dark-context");run("sync-owl-landscape-events");
    assert.equal(read("innanet/generation-queue").pendingEventCount,0);
    assert.equal(read("after-dark/generation-queue").pendingWeekCount,0);
    const synced=()=>read("landscape/events").events.filter(e=>e.sourceEventId?.startsWith("test-"));
    assert.equal(synced().length,1);
    save("announced-matches",[]);
    run("sync-owl-landscape-events");assert.equal(synced().length,2);
    run("build-innanet-context");run("write-innanet-posts");run("build-innanet-context");
    assert.equal(read("innanet/"+month).events.length,2);
    run("build-after-dark-context");
    assert.equal(read("after-dark/generation-queue").pendingWeekCount,1);
    run("write-after-dark-episode");run("build-after-dark-context");
    assert.equal(read("after-dark/generation-queue").pendingWeekCount,0);
    run("build-sunday-disservice-context");
    assert.equal(read("sunday-disservice/generation-queue").pendingWeekCount,1);
    run("write-sunday-disservice-sermon");run("build-sunday-disservice-context");
    assert.equal(read("sunday-disservice/generation-queue").pendingWeekCount,0);
    assert.equal(read("sunday-disservice/archive-index").sermons[0].label,"December 2098 • Week 4");
    run("build-wwow-context");run("write-wwow-issue");run("build-monthly-snapshot");
    const snapshot=read("history/"+month);
    assert.equal(snapshot.summary.matchCount,2);
    assert.equal(snapshot.summary.eventCount,2);
    assert.equal(snapshot.summary.wwowSectionCount,8);
    run("build-monthly-snapshot");
    assert.deepEqual(read("history/"+month),snapshot);
    assert.equal(OwlCalendar.label("2026-07-week-1-1"),"July 2026 • Week 1");
    console.log("PASS • Publication, separation, de-duplication and monthly freeze.");
} finally {
    rmSync(dir,{force:true,recursive:true});
}
