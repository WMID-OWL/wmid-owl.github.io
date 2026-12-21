// Shared public panels. All scores, links and counts come from the published databases.
(async () => {
    const $=id=>document.getElementById(id);
    const page=location.pathname.split("/").pop() || "index.html";
    const params=new URLSearchParams(location.search);
    const item=(tag,text,cls)=>{
        const el=document.createElement(tag);
        if(text!=null)el.textContent=text;
        if(cls)el.className=cls;
        return el;
    };
    const link=(text,href,cls)=>{
        const a=item("a",text,cls);
        a.href=href;return a;
    };
    const eventUrl=e=>"event.html?id="+encodeURIComponent(e.id);
    const read=async file=>{
        const res=await owlRead("data/"+file+".json",{cache:"no-store"});
        if(!res.ok) throw Error(file+" unavailable");
        return res.json();
    };
    const sorted=rows=>[...rows].sort((a,b)=>OwlCalendar.clock(a)-OwlCalendar.clock(b));
    const bar=(title,place)=>{
        const box=item("section",null,"owl-rail");
        box.append(item("span",title,"owl-kicker"));
        if(place)place.after(box);else document.querySelector("main").prepend(box);
        return box;
    };
    // Section navigation is built from the actual destinations in each page.
    document.querySelectorAll(".site-nav a").forEach(a=>{
        if(a.pathname===location.pathname)a.setAttribute("aria-current","page");
    });
    for(const a of document.querySelectorAll(".site-nav a.active"))a.setAttribute("aria-current","page");
    async function broadcasts(){
        const [events,announced,matches]=await Promise.all(["events","announced-matches","matches"].map(read));
        const latest=sorted(events.filter(e=>e.status==="completed")).at(-1);
        const next=sorted(events.filter(e=>e.status==="upcoming"))[0];
        const row=$("owl-broadcasts")||bar("On the schedule",document.querySelector(".events-hero"));
        for(const e of [latest,next]){
            if(!e)continue;
            const live=e===latest, path=eventUrl(e);
            const cards=[...matches,...announced].filter(m=>m.eventId===e.id);
            const count=new Set(cards.map(m=>m.id||m)).size;
            const replay=live && /^[\w-]{11}$/.test(e.youtubeVideoId||"");
            const target=replay?"https://www.youtube.com/watch?v="+e.youtubeVideoId:path;
            const button=$(live?"owl-watch":"owl-next");
            if(button){button.href=target;button.textContent=(live?(replay?"Watch ":"Latest • "):"Next • ")+e.name}
            const box=item("article",null,"owl-air");
            box.dataset.brand=e.brand;
            const cover=link("",path);
            if(e.image){
                const img=item("img");img.src=e.image;img.alt=e.name;cover.append(img);
            }else cover.textContent=e.brand;
            const info=item("div");
            info.append(item("span",live?"Latest show":"Up next","owl-kicker"),item("h2",e.name),
              item("p",(OwlCalendar.label(e) || "Schedule pending")+" • "+(count?count+(count===1?" match":" matches"):"Card to come")),
              link(live?"Results →":"Match card →",path));
            if(replay)info.append(link("Watch replay ↗",target));
            box.append(cover,info);row.append(box);
        }
    }
    async function progress(){
        const all=(await read("tournaments")).tournaments;
        const t=all.find(v=>v.id===params.get("id")) || all.find(v=>OwlCalendar.tournamentStatus(v)==="Active") || all[0];
        if(!t)return;
        const path="tournament.html?id="+encodeURIComponent(t.id);
        const panel=$("owl-race")||bar("Tournament tracker",document.querySelector(".champions-hero,.tournament-hero,.tournament-directory-hero"));
        if(panel.id)panel.append(item("span",OwlCalendar.tournamentStatus(t)+" • Tournament","owl-kicker"));
        const onAir=new Set((t.broadcasts||[]).flatMap(b=>(b.matches||[]).map(m=>m.bracketId+"/"+m.matchId)));
        const rows=(t.brackets||[]).flatMap(b=>(b.bracketSetup?.rounds||[]).flatMap(r=>
            (r.matches||[]).filter(m=>!m.isBye).map(m=>({
                decided:!!m.winnerId, scheduled:!!m.eventId || onAir.has(b.id+"/"+m.id)
            }))));
        const wins=rows.filter(m=>m.decided).length, scheduled=rows.filter(m=>m.scheduled&&!m.decided).length;
        const meter=item("progress");meter.max=rows.length||1;meter.value=wins;meter.setAttribute("aria-label","Decided matches");
        panel.append(item("h3",t.name));
        if(rows.length)panel.append(meter,item("p",wins+" of "+rows.length+" decided"+(scheduled?" • "+scheduled+" scheduled":"")));
        panel.append(link(page==="tournament.html"?"All tournaments →":"View brackets →",page==="tournament.html"?"one-off-tournaments.html":path));
    }
    async function ranks(){
        const [wrestlers,teams,events,matches,reigns]=await Promise.all(["wrestlers","teams","events","matches","title-reigns"].map(read));
        const select=$("owl-division"), list=$("owl-top-five");
        function render(){
            const board=pCalculateScope("month",select.value,{wrestlers,teams,events,matches,reigns});
            list.replaceChildren();
            for(const entry of (board?.ranking||[]).filter(x=>x.wins+x.losses+x.draws>0).slice(0,5)){
                const li=item("li");
                li.append(link(entry.name,(select.value.endsWith("tags")?"team":"wrestler")+".html?id="+encodeURIComponent(entry.id)),item("strong",String(+entry.powerScore.toFixed(2))));
                list.append(li);
            }
            if(!list.childElementCount)list.append(item("li","Awaiting the first results."));
        }
        select.onchange=render;render();
    }
    async function news(){
        const mini=$("owl-feed");
        const box=mini||bar("Latest from OWL Media",document.querySelector(".social-hub-hero"));
        if(mini)box.append(item("span","The Innanet","owl-kicker"));
        const sources=[["innanet","months","Innanet"],["wwow","issues","WWoW"],["owl-after-dark","episodes","After Dark"],["sunday-disservice","sermons","Sunday Disservice"]];
        const entries=await Promise.all(sources.slice(0,mini?1:4).map(async ([name,field,label])=>{
            const index=await read(name.replace("owl-after","after")+"/archive-index");
            const entry=index[field]?.[0];
            if(!entry)return null;
            if(name==="innanet"){
                const data=await (await owlRead(entry.file)).json();
                const event=data.events?.at(-1);
                if(!event)return null;
                return {label,name,title:event.eventName,stamp:OwlCalendar.label(event)||entry.label,post:event.posts?.[0],when:event.date||entry.id};
            }
            return {label,name,title:entry.coverTitle||entry.headline,stamp:entry.label,when:entry.deliveryDate||entry.airDate||entry.id};
        }));
        for(const e of entries.filter(Boolean).sort((a,b)=>String(b.when).localeCompare(String(a.when)))){
            const story=item("article");
            story.append(item("small",(mini?"":e.label+" • ")+e.stamp),item("h3",e.title));
            if(e.post) story.append(item("p",e.post.handle+"  "+e.post.body));
            story.append(link("Open "+e.label+" →",e.name+".html"));box.append(story);
        }
        if(mini&&!entries[0])box.append(link("Explore OWL Media →","owl-media.html"));
    }
    async function profile(){
        const id=params.get("id");
        if(!id)return;
        const [matches,announced,events]=await Promise.all(["matches","announced-matches","events"].map(read));
        const mine=m=>m.sides?.some(s=>s.wrestlers?.includes(id));
        const pick=rows=>sorted(events.filter(e=>rows.some(m=>m.eventId===e.id && mine(m))));
        const last=pick(matches).at(-1), next=pick(announced)[0];
        const row=bar("Ringside",document.querySelector(".profile-page > section"));
        if(last)row.append(link("Last appearance • "+last.name,eventUrl(last)));
        if(next)row.append(link("Booked • "+next.name,eventUrl(next)));
        row.append(link("Back to roster →","roster.html"));
    }
    async function world(){
        const data=await read("landscape/events");
        const owl=sorted(data.events.filter(e=>e.sourceEventId)).at(-1);
        if(!owl)return;
        const row=bar("Latest OWL report",document.querySelector(".landscape-hero"));
        row.append(link(owl.eventName+" • "+OwlCalendar.label(owl),eventUrl({id:owl.sourceEventId})),
            link("All recorded events ↓","#landscape-event-grid"),link("Monthly movement ↓","#landscape-movement-grid"));
    }
    const tasks={
        "index.html":[broadcasts,ranks,progress,news],
        "events.html":[broadcasts],"wrestler.html":[profile],"owl-media.html":[news],
        "one-off-tournaments.html":[progress],"tournament.html":[progress],"champions.html":[progress],
        "landscape.html":[world],
        "power-rankings.html":[async()=>{
            const latest=sorted((await read("events")).filter(e=>e.status==="completed")).at(-1);
            if(latest)bar("Latest results",document.querySelector(".power-hero")).append(
                link(latest.name+" • "+OwlCalendar.label(latest),eventUrl(latest)),link("Rankings guide ↓","#power-legend"));
            const legend=document.querySelector(".power-legend");if(legend)legend.id="power-legend";
        }]
    };
    await Promise.all((tasks[page]||[]).map(fn=>fn().catch(e=>console.error("OWL panel",fn.name,e))));
})();
