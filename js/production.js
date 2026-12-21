(() => {
    const $ = id => document.getElementById(id);
    const make = (tag,text,cls) => {
        const node = document.createElement(tag);
        node.textContent = text;
        if (cls) node.className=cls;
        return node;
    };
    const pref = (key,fallback) => { try {return JSON.parse(localStorage.getItem("owl."+key)) ?? fallback} catch {return fallback} };
    const store = (key,x) => {try {localStorage.setItem("owl."+key,JSON.stringify(x))} catch {}};
    let managers;
    // An ordered group of classic scripts. Do not download editors on the connection screen.
    window.loadOwlManagers = () => managers ||= Promise.all(
        [...$("owl-managers").content.querySelectorAll("script")].map(node=>new Promise((resolve,reject)=>{
            const script = document.createElement("script");
            script.async=false;
            script.src=node.getAttribute("src");
            script.onload=resolve;
            script.onerror=()=>reject(Error("Could not load "+script.src));
            document.body.append(script);
        }))
    );
    const links=[...document.querySelectorAll('.cr-tool-jump-link[href^="#cr-tool-"]')];
    const go = tool => links.find(l=>l.hash==="#cr-tool-"+tool)?.click();
    const tips = {
        desk:"Choose the show, review the card and check publication.",
        runbook:"Track production tasks for the active OWL week.",
        events:"Edit show details, artwork, schedule and YouTube links.",
        booker:"Book matches and manage announced opponents.",
        results:"Record finishes, ratings, title changes and advancement.",
        segments:"Record promos and story developments once for all reports.",
        tournaments:"Build fields, seed brackets and queue matches.",
        parameters:"Review and save wrestler builds and points.",
        generator:"Prepare Fire Pro settings for the next match.",
        injuries:"Log diagnoses, recovery and availability.",
        endurance:"Track endurance changes and restoration.",
        media:"Manage public artwork and match graphics.",
        "social-status":"Inspect publication queues and archived editions.",
        "after-dark":"Review the weekly Ascension and Revolt recap.",
        "sunday-disservice":"Review and publish the weekly editorial.",
        health:"Check required files before committing changes."
    };
    const favorites=new Set(pref("favorites",[]));
    const pins = make("div","","owl-pins");
    const find=make("input","","owl-find");
    find.type="search";find.placeholder="Find a tool…";find.setAttribute("aria-label","Find a Control Room tool");
    document.querySelector(".cr-tool-sidebar-heading").after(find,pins);
    function paintPins(){
        pins.replaceChildren();
        links.forEach(a=>{
            const selected=favorites.has(a.hash), btn=a.nextElementSibling;
            btn.textContent=selected?"★":"☆";
            btn.setAttribute("aria-pressed",String(selected));
            if (selected) {
                const quick=make("button",a.textContent.trim());
                quick.onclick=()=>a.click();
                pins.append(quick);
            }
        });
    }
    links.forEach(a=>{
        const tool=a.hash.slice(9);
        a.title=tips[tool] || $(a.hash.slice(1))?.querySelector(".cr-editor-note")?.textContent.trim().replace(/\s+/g," ").slice(0,160) || "Manage "+a.textContent.trim();
        const row=make("div","","owl-tool");
        a.before(row);
        const pin=make("button","☆");
        pin.setAttribute("aria-label","Favorite "+a.textContent.trim());
        pin.title="Toggle favorite";
        pin.onclick=()=>{
            if(favorites.has(a.hash)) favorites.delete(a.hash);
            else favorites.add(a.hash);
            store("favorites",[...favorites]); paintPins();
        };
        row.append(a,pin);
    });
    paintPins();
    find.oninput=()=>{
        links.forEach(a=>a.parentNode.hidden=!(a.textContent+" "+a.title).toLowerCase().includes(find.value.trim().toLowerCase()));
        document.querySelectorAll(".cr-tool-sidebar-group").forEach(g=>g.hidden=!g.querySelector(".owl-tool:not([hidden])"));
    };
    const selectors=["cr-event-editor-select","cr-booker-event","cr-results-event","cr-segment-event","cr-match-card-event","cr-tournament-match-event"];
    const selector=$("owl-show");
    const fields=()=>owlControlRoomData;
    const show=()=>fields().events.find(e=>e.id===selector.value);
    const forShow=rows=>rows.filter(m=>m.eventId===selector.value).sort((a,b)=>a.order-b.order);
    const key=type=>type+"."+owlRepositoryHandle?.name;
    let order=[],original=[],dragged,loading=false,saving=false;
    function recent(){
        $("owl-log").replaceChildren(...pref(key("log"),[]).map(s=>make("p",s)));
        if (!$("owl-log").childElementCount) $("owl-log").textContent="Changes saved in this browser will appear here.";
    }
    window.owLog = text=>{
        store(key("log"),[new Date().toLocaleString()+"  ·  "+text,...pref(key("log"),[])].slice(0,6));
        recent();
    };
    function move(from,to) {
        if(saving || to<0 || to>=order.length || from===to || !Number.isInteger(from))return;
        order.splice(to,0,...order.splice(from,1)); paintCard();
        $("owl-card").children[to]?.querySelector("button:enabled")?.focus();
    }
    function paintCard(){
        const list=$("owl-card"), data=fields();
        const names=new Map(data.wrestlers.map(w=>[w.id,w.name]));
        const slots=original.map(m=>m.order);
        const results=forShow(data.matches);
        const rows=[...results.map(m=>({m,n:m.order})),...order.map((m,i)=>({m,n:slots[i],i}))].sort((a,b)=>a.n-b.n);
        list.replaceChildren();
        $("owl-count").textContent=rows.length+" matches";
        for(const {m,n,i} of rows){
            const item=make("li","");
            const sides=(m.sides||[]).map(s=>(s.wrestlers||[]).map(id=>names.get(id)||id).join(" & "));
            const label=sides.join(" vs. ") || m.matchType;
            const copy=make("div","");
            copy.append(make("strong",label),make("small",[m.stipulation||m.matchType,i==null?"Result recorded":m.matchGraphic?.src?"Art ready":"Needs art"].filter(Boolean).join(" • ")));
            if(i!=null && typeof crResultsDetectTournamentLink==="function"){
                const link=m.tournamentLink || crResultsDetectTournamentLink(m);
                const tournament=link && data.tournaments?.tournaments?.find(t=>t.id===link.tournamentId);
                const bracket=tournament?.brackets?.find(b=>b.id===link.bracketId);
                if(bracket){
                    const duplicate=tournament.broadcasts?.find(b=>/^upcoming$/i.test(b.status) &&
                        b.matches?.some(r=>r.bracketId===bracket.id && r.matchId===link.bracketMatchId));
                    copy.append(make("small",bracket.name+" • Round "+link.roundOrder));
                    if(duplicate)copy.append(make("small","Also listed on "+duplicate.title+". Saving this result will remove the duplicate slot.","owl-alert"));
                }
            }
            item.append(make("span",String(n).padStart(2,"0")),copy);
            if(i!=null && order.length>1 && show().status!=="completed"){
                item.draggable=true;
                item.ondragstart=e=>{dragged=i;e.dataTransfer.setData("text/plain",m.id)};
                item.ondragend=()=>dragged=null;
                item.ondragover=e=>e.preventDefault();
                item.ondrop=e=>{e.preventDefault();move(dragged,i);dragged=null};
                for (const step of [-1,1]){
                    const b=make("button",step===-1?"↑":"↓");
                    b.setAttribute("aria-label","Move match "+n+(step===-1?" up":" down"));
                    b.disabled=!order[i+step] || saving;
                    b.onclick=()=>move(i,i+step);
                    item.append(b);
                }
            }
            list.append(item);
        }
        if(!rows.length)list.textContent="This card is empty. Open Match Booker to add a match.";
        const dirty=order.some((m,i)=>m.id!==original[i].id);
        $("owl-order").hidden=!dirty;
        $("owl-card-state").textContent=dirty?"Unsaved order • Only announced matches will move.":order.length>1?"Drag a matchup or use the arrows to change the order.":"";
    }
    $("owl-undo").onclick=()=>{order=[...original];paintCard()};
    $("owl-save-order").onclick=async()=>{
        if(saving || !order.some((m,i)=>m.id!==original[i].id))return;
        saving=true;selector.disabled=true;
        $("owl-save-order").disabled=$("owl-undo").disabled=true;
        try{
            if(!await crBookerEnsureWritePermission()) throw Error("Write permission is needed to save the card.");
            const file=await crBookerReadFile(), rows=JSON.parse(file.text);
            if(JSON.stringify(forShow(rows))!==JSON.stringify(original))throw Error("The card changed on disk. Reconnect the folder before reordering.");
            const slots=new Map(order.map((m,i)=>[m.id,original[i].order]));
            if(slots.size!==order.length || new Set(slots.values()).size!==order.length)throw Error("Resolve duplicate match IDs or orders in Match Booker first.");
            rows.forEach(m=>{if(m.eventId===selector.value && slots.has(m.id))m.order=slots.get(m.id)});
            await crBookerWriteFile(file.fileHandle,JSON.stringify(rows,null,2)+"\n");
            owLog("Reordered "+show().name);
            await loadRepositoryData(owlRepositoryHandle);
            $("owl-card-state").textContent="Card order saved locally. Review changes in GitHub Desktop.";
        }catch(e){$("owl-card-state").textContent=e.message}
        finally{saving=false;selector.disabled=false;$("owl-save-order").disabled=$("owl-undo").disabled=false;paintButtons()}
    };
    function paintButtons(){if(!saving && !$("owl-card").querySelector("button:enabled") && order.length>1){const text=$("owl-card-state").textContent;paintCard();$("owl-card-state").textContent=text}}
    async function readLocal(file){
        try{
            let dir=await owlRepositoryHandle.getDirectoryHandle("data");
            const path=file.split("/");
            while(path.length>1)dir=await dir.getDirectoryHandle(path.shift());
            return JSON.parse(await (await (await dir.getFileHandle(path[0])).getFile()).text());
        }catch{return null}
    }
    async function health(e){
        const files=["landscape/events.json","innanet/generation-queue.json","after-dark/archive-index.json","sunday-disservice/archive-index.json","innanet/archive-index.json"];
        const [land,queue,dark,sun,feed]=await Promise.all(files.map(readLocal));
        const month=feed?.months.find(m=>m.id===e.periodId);
        const posts=month && await readLocal(month.file.replace(/^data\//,""));
        if(e.id!==selector.value)return;
        const health=$("owl-health");
        const waiting=e.status!=="completed";
        const both=["Ascension","Revolt"].every(brand=>fields().events.some(t=>t.brand===brand && OwlCalendar.week(t)===OwlCalendar.week(e) && t.status==="completed"));
        const feedFound=posts?.events.some(t=>t.eventId===e.id);
        const same=t=>OwlCalendar.week(t.airDate||t.deliveryDate)===OwlCalendar.week(e);
        const lines=[
            ["Innanet",!queue||!feed?"Check files":queue.pendingEvents?.some(p=>p.event.id===e.id)?"Queued":feedFound?"Published":waiting?"Awaiting results":"Check queue"],
            ["Landscape",e.eventType!=="weekly"?"Weekly shows only":!land?"Check file":land.events?.some(t=>t.sourceEventId===e.id)?"Synced":waiting?"Awaiting results":"Check sync"],
            ["After Dark",!dark?"Check file":dark.episodes.some(same)?"Published":both?"Awaiting recap":"Needs both shows"],
            ["Sunday",!sun?"Check file":sun.sermons.some(same)?"Published":both?"Awaiting edition":"Needs both shows"]
        ];
        health.replaceChildren(...lines.map(([name,value])=>{
            const label=make("p",name);label.append(make("strong",value));return label;
        }));
    }
    $("owl-refresh").onclick=async()=>{
        const box=$("owl-jobs");box.textContent="Checking GitHub…";
        try {
            const r=await fetch("https://api.github.com/repos/WMID-OWL/wmid-owl.github.io/actions/runs?branch=main&per_page=30");
            if(!r.ok)throw Error();
            const seen=new Set();
            box.replaceChildren();
            for(const run of (await r.json()).workflow_runs){
                if(seen.has(run.name)||seen.size>=9)continue;
                seen.add(run.name);
                const a=make("a",run.name+" • "+(run.conclusion||run.status));a.href=run.html_url;a.target="_blank";a.rel="noopener";
                if(run.conclusion==="failure")a.className="owl-alert";
                box.append(a);
            }
        }catch{
            const a=make("a","Live status unavailable. Open GitHub Actions ↗");
            a.href="https://github.com/WMID-OWL/wmid-owl.github.io/actions";a.target="_blank";a.rel="noopener";box.replaceChildren(a);
        }
    };
    function paint(){
        const e=show(), data=fields();
        if(!e)return;
        original=forShow(data.announcedMatches);order=[...original];
        const complete=forShow(data.matches), total=complete.length+order.length;
        const art=[...complete,...order].filter(m=>m.matchGraphic?.src).length;
        const segments=forShow(data.segments).length;
        const top=$("owl-summary");top.dataset.brand=e.brand;
        top.replaceChildren(make("small",(OwlCalendar.label(e)||e.date||"Unscheduled")+"   /   "+e.status),
            make("h2",e.name),make("p",order.length+" announced   •   "+complete.length+" completed   •   "+segments+" segments"));
        const steps=[
            ["Event details",!!(e.name && e.image && OwlCalendar.key(e)),"events"],
            ["Book the card",total>0,"booker"],["Graphics • "+art+"/"+total,!!total && art===total,"media"],
            ["Enter results • "+complete.length+"/"+total,!!total && !order.length,"results"],
            [e.status==="completed"?"Segments • optional":"Segments • after completion",segments>0,"segments"],["YouTube replay",!!e.youtubeVideoId,"events"],
            ["Show complete",e.status==="completed" && !!complete.length && !order.length,"events"],
            ["Weekly runbook",false,"runbook"]
        ];
        $("owl-steps").replaceChildren(...steps.map(([label,done,tool])=>{
            const btn=make("button",(done?"✓  ":"→  ")+label,done?"ready":"");btn.onclick=()=>{
                go(tool);
                if(tool==="media"){
                    const type=$("cr-media-type"), source=$("cr-match-card-source");
                    if(type.value!=="matchCards" || source.value!=="event"){
                        source.value="event";
                        type.value="matchCards";
                        type.dispatchEvent(new Event("change",{bubbles:true}));
                    }
                    addSearch();
                }
            };
            return btn;
        }));
        paintCard();recent();health(e);
    }
    // Results repairs and the graphics tool can populate options asynchronously.
    for (const select of selectors.map($).filter(Boolean)) {
        new MutationObserver(()=>{
            const id=selector.value;
            if (!id || select.value || select.disabled || ![...select.options].some(o=>o.value===id))return;
            if (select.id==="cr-event-editor-select" && $("cr-event-editor-mode").value==="create")return;
            if (select.id==="cr-booker-event" && $("cr-booker-mode").value==="edit")return;
            select.value=id;
            select.dispatchEvent(new Event("change",{bubbles:true}));
        }).observe(select,{childList:true});
    }
    function activate(id,source){
        if(loading || !fields().events?.some(e=>e.id===id))return;
        loading=true;
        try {
            selector.value=window.owlActiveShowId=id;
            store(key("show"),id);
            for(const s of selectors.map($)){
                if(!s||s===source||s.disabled||s.value===id)continue;
                const eligible=[...s.options].some(o=>o.value===id);
                if(!eligible && !s.value)continue;
                if(s.id==="cr-event-editor-select" && $("cr-event-editor-mode").value==="create")continue;
                if(s.id==="cr-booker-event" && $("cr-booker-mode").value==="edit")continue;
                s.value=eligible?id:"";
                s.dispatchEvent(new Event("change",{bubbles:true}));
            }
            window.dispatchEvent(new Event("owl-active-show"));
            paint();
        }finally{loading=false}
    }
    selector.onchange=()=>activate(selector.value,selector);
    document.addEventListener("change",ev=>{
        if(selectors.includes(ev.target.id) && ev.target.value && !loading && selector.value!==ev.target.value)activate(ev.target.value,ev.target);
        if(ev.target.id==="cr-parameter-wrestler"){
            $("owl-profile-warning")?.remove();
            const p=fields().parameterProfiles?.profiles.find(x=>x.wrestlerId===ev.target.value);
            if(p?.reviewPreviousName){
                const w=make("p","Review inherited ratings from "+p.reviewPreviousName+" before saving.","owl-alert");
                w.id="owl-profile-warning";ev.target.after(w);
            }
        }
    });
    // Keep each original select and its handlers, including tournament optgroups.
    function addSearch(){
        for(const select of document.querySelectorAll("#cr-dashboard select")){
            if(select.options.length<12 || select.multiple || select.dataset.findable)continue;
            select.dataset.findable="yes";
            const input=make("input","","owl-search");
            input.type="search";input.placeholder="Filter options…";input.setAttribute("aria-label","Filter "+(select.labels?.[0]?.textContent.trim() || "options"));
            select.before(input);
            const filter=()=>{
                const query=input.value.trim().toLowerCase();
                for (const option of select.options){
                    if (option.dataset.filtered) {option.hidden=false;delete option.dataset.filtered}
                    if (query && !option.hidden && option.value && !option.text.toLowerCase().includes(query)){
                        option.hidden=true;option.dataset.filtered="1";
                    }
                }
            };
            input.oninput=filter;
            input.onkeydown=ev=>{
                if(ev.key==="Escape"){input.value="";filter()}
                if(ev.key==="Enter"){
                    ev.preventDefault();
                    const matches=[...select.options].filter(o=>o.value&&!o.hidden&&!o.disabled);
                    if(matches.length===1){select.value=matches[0].value;select.dispatchEvent(new Event("change",{bubbles:true}));select.focus()}
                }
            };
            select.addEventListener("change",()=>{input.value="";filter()});
        }
    }
    let counts;
    window.addEventListener("owl-control-room-data-loaded",()=>queueMicrotask(()=>{
        const data=fields(),events=data.events;
        const next={matches:data.matches.length,bookings:data.announcedMatches.length,segments:data.segments.length,events:events.length};
        if(counts)for(const type in next)if(next[type]!==counts[type])owLog(type+" • "+counts[type]+" → "+next[type]);
        counts=next;
        selector.replaceChildren(...[...events].sort((a,b)=>OwlCalendar.clock(a)-OwlCalendar.clock(b)).map(e=>new Option(e.name+" • "+(OwlCalendar.label(e)||e.date||"Unscheduled"),e.id)));
        const preferred=window.owlActiveShowId||pref(key("show"),"");
        const picked=events.find(e=>e.id===preferred)||OwlCalendar.active(events);
        if(picked)activate(picked.id);
        else $("owl-summary").textContent="Create your first event in Event Manager.";
        const review=data.parameterProfiles?.profiles?.filter(p=>p.reviewPreviousName)||[];
        $("owl-build-check")?.remove();
        if(review.length) {
            const button=make("button","Review inherited builds • "+review.map(p=>p.wrestlerName).join(", "),"owl-alert");
            button.id="owl-build-check";button.onclick=()=>go("parameters");$("owl-log").after(button);
        }
        addSearch();
    }));
    document.addEventListener("click",e=>{if(e.target.closest(".cr-tool-jump-link"))requestAnimationFrame(addSearch)});
})();
