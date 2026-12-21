// Tests locally served HTML with in-memory File System Access handles. No real saves.
const assert = require("node:assert/strict");
const {chromium}=require("playwright-core");
(async()=>{
const browser=await chromium.launch({executablePath:process.env.CHROME || undefined,headless:true});
try{
 const page=await browser.newPage({viewport:{width:1366,height:850}});
 page.setDefaultTimeout(6000);
 const errors=[];
 page.on("pageerror",e=>{errors.push(e.message);console.error(e.stack)});
 page.on("console",m=>{if(m.type()==="error"&&!m.text().startsWith("Failed to load resource"))console.log(m.text().slice(0,240))});
 await page.route("https://**/*",r=>r.abort());
 const root='http://127.0.0.1:8321/';
 const goto=async path=>{await page.goto(root+path,{waitUntil:"domcontentloaded"});await page.waitForTimeout(500)};
 async function connect(){
  await page.evaluate(async()=>{
   window.mem={};
   const dir=path=>({name:"test",queryPermission:async()=>"granted",requestPermission:async()=>"granted",
     removeEntry:async f=>{delete mem[path+f]},getDirectoryHandle:async p=>dir(path+p+"/"),
     getFileHandle:async f=>{const file=path+f;
      return {name:f,getFile:async()=>new File([mem[file]??await (await fetch(file)).text()],f),createWritable:async()=>({write:async x=>mem[file]=x,close:async()=>{}})}}});
   owlRepositoryHandle=dir("");
   await loadRepositoryData(owlRepositoryHandle);
  });
  await page.waitForTimeout(600);
 }
 await goto("control-room.html");
 await connect();
 console.log(await page.locator("#cr-connection-message").textContent(),await page.locator("#cr-tool-desk").innerText());
 const shows=await page.evaluate(()=>["owl-show","cr-event-editor-select","cr-booker-event","cr-results-event","cr-segment-event","cr-match-card-event"].map(id=>document.getElementById(id).value));
 console.log("shows",shows);
 assert.ok(shows[0] && shows.slice(0,4).every(s=>s===shows[0]));
 assert.equal(await page.evaluate(()=>owlControlRoomData.parameterProfiles.profiles.length),216);
 await page.selectOption("#owl-show","ascension-ep-1-2026-07-week-1");
 assert.equal(await page.inputValue("#cr-segment-event"),"ascension-ep-1-2026-07-week-1");
 const july="revolt-ep-1-2026-07-week-1";
 await page.selectOption("#owl-show",july);
 assert.equal(await page.inputValue("#cr-segment-event"),"");
 assert.equal(await page.locator("#owl-card li").count(),7);
 assert.match(await page.locator("#cr-runbook-current-week").textContent(),/July 2026.*Week 1/);
 const move=page.locator("#owl-card button:enabled").first();
 await move.click();await page.click("#owl-save-order");
 await page.waitForFunction(()=>window.mem?.["data/announced-matches.json"] && !document.getElementById("owl-save-order").disabled);
 assert.equal(await page.evaluate(()=>JSON.parse(mem["data/announced-matches.json"]).find(m=>m.id==="announced-0008").order),2);
 console.log("Reorder passed");
 const events=()=>page.locator('a[href="#cr-tool-events"]').first().click();
 await events();
 await page.fill("#cr-event-tagline","draft check");
 await page.reload();await connect();await events();
 await page.locator(".owl-recovery button").first().click();
 assert.equal(await page.inputValue("#cr-event-tagline"),"draft check");
 await page.click("#cr-save-event");
 await page.waitForFunction(()=>window.mem["data/events.json"] && document.getElementById("cr-event-editor-status").textContent==="SAVED");
 assert.equal(await page.evaluate(()=>JSON.parse(mem["data/events.json"]).find(e=>e.brand==="Revolt").tagline),"draft check");
 console.log("Restore and save passed");
 await page.evaluate(()=>{const e=document.getElementById("owl-show"); e.value="blood-on-the-sand-2026";e.dispatchEvent(new Event("change"))});
 assert.match(await page.locator("#cr-runbook-event-summary").textContent(),/Blood on the Sand/);
 console.log("PPV passed");
 const reign=await page.evaluate(()=>{
   crResultsSelectedMatch={eventId:"revolt-ep-1-2026-07-week-1",championshipId:"test-belt",sides:[{wrestlers:["rey-fenix"]},{wrestlers:["pluto-carter"]}]};
   const result=crResultsBuildTitleReignUpdate([],{resultType:"win",winningSideIndex:0});
   const defense=crResultsBuildTitleReignUpdate(result.reigns,{resultType:"win",winningSideIndex:0});
   const change=crResultsBuildTitleReignUpdate(defense.reigns,{resultType:"win",winningSideIndex:1});
   return change.reigns;
 });
 assert.equal(reign.length,2);assert.equal(reign[0].defenses,1);assert.ok(reign[0].lostDate);assert.equal(reign[1].holderId,"pluto-carter");
 console.log("Crown, retain and transfer passed");
 if(process.env.TEST_PUBLIC==="yes"){
  const requests=[];
  page.on("request",r=>{if(r.url().includes("/data/"))requests.push(r.url())});
  await goto("event.html?id="+july);
  console.log("Revolt event requests",requests.length,new Set(requests).size);
  assert.equal((await page.textContent("#event-match-count")).trim(),"7");
  assert.ok(!(await page.textContent("#event-description")).includes("**"));
  assert.equal(requests.length,new Set(requests).size);
  await goto("roster.html");
  await page.fill("#roster-search","rey fénix");
  assert.match(await page.locator(".roster-card-link:visible").first().innerText(),/rey fenix/i);
  for(const width of [390,1366]){
   await page.setViewportSize({width,height:880});await goto("index.html");
   const pos=await page.evaluate(()=>({x:document.documentElement.scrollWidth,top:document.getElementById("owl-broadcasts").getBoundingClientRect().top,count:document.querySelectorAll("#owl-broadcasts article").length}));
   console.log("Home",width,pos);
   assert.ok(pos.x<=width+2 && pos.top<760 && pos.count===2);
   assert.ok(await page.locator("#owl-top-five li").count()>0);
  }
  for (const path of ["owl-media.html","champions.html","one-off-tournaments.html","power-rankings.html","landscape.html","wrestler.html?id=rey-fenix","innanet.html"]) await goto(path);
 }
 assert.deepEqual(errors,[]);
 console.log("Browser checks passed");
}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
