(() => {
    "use strict";

    const $ = id => document.getElementById(id);

    const ui = {
        mode: $("cr-event-editor-mode"),
        select: $("cr-event-editor-select"),
        selectRow: $("cr-event-editor-select-row"),
        idPreview: $("cr-event-id-preview"),
        status: $("cr-event-editor-status"),
        preview: $("cr-event-change-preview"),
        changes: $("cr-event-change-list"),
        error: $("cr-event-conflict-message"),
        save: $("cr-save-event"),
        message: $("cr-event-editor-message")
    };

    const fields = {
        name: $("cr-event-name"),
        brand: $("cr-event-brand"),
        eventType: $("cr-event-type"),
        periodId: $("cr-event-period"),
        stage: $("cr-event-stage"),
        status: $("cr-event-status"),
        location: $("cr-event-location"),
        image: $("cr-event-image"),
        youtubeVideoId: $("cr-event-youtube"),
        tagline: $("cr-event-tagline"),
        description: $("cr-event-description")
    };

    const required = {
        ...Object.fromEntries(Object.entries(ui).map(([key, value]) => [`ui.${key}`, value])),
        ...Object.fromEntries(Object.entries(fields).map(([key, value]) => [`field.${key}`, value]))
    };

    const missing = Object.entries(required)
        .filter(([, value]) => !value)
        .map(([key]) => key);

    if (missing.length) {
        const message = `Event Manager initialization failed. Missing: ${missing.join(", ")}`;
        console.error(message);
        if (ui.status) ui.status.textContent = "INIT ERROR";
        if (ui.message) {
            ui.message.textContent = message;
            ui.message.className = "cr-save-message save-error";
            ui.message.hidden = false;
        }
        return;
    }

    const labels = {
        name: "Event Name",
        brand: "Show / Brand",
        eventType: "Event Type",
        periodId: "Month",
        stage: "Week",
        status: "Status",
        location: "Location",
        image: "Poster Path",
        youtubeVideoId: "YouTube Video",
        tagline: "Tagline",
        description: "Description"
    };

    let original = null;
    let pendingSelectionId = "";
    let saving = false;

    const clean = value => String(value ?? "").trim();
    const normal = value => clean(value).toLowerCase();

    function calendar() {
        return window.OWLCalendar || null;
    }

    function normalizeStage(value) {
        const helper = calendar();
        if (helper && typeof helper.normalizeStage === "function") {
            return helper.normalizeStage(value);
        }
        const match = normal(value).replace(/_/g, "-").match(/^(?:week-?)?([1-4])$/);
        return match ? `week-${match[1]}` : "";
    }

    function formatSlot(record) {
        const helper = calendar();
        if (helper && typeof helper.formatEventSlot === "function") {
            return helper.formatEventSlot(record);
        }
        return `${record?.periodId || "Schedule Not Set"}${record?.stage ? ` • ${record.stage}` : ""}`;
    }

    function compareEvents(a, b) {
        const helper = calendar();
        if (helper && typeof helper.compareEvents === "function") {
            return helper.compareEvents(a, b);
        }
        return clean(a?.name).localeCompare(clean(b?.name));
    }

    function setStatus(value) {
        ui.status.textContent = value;
    }

    function hideMessage() {
        ui.message.hidden = true;
        ui.message.textContent = "";
        ui.message.className = "cr-save-message";
    }

    function showMessage(value, type = "success") {
        ui.message.textContent = value;
        ui.message.className = `cr-save-message ${type === "error" ? "save-error" : "save-success"}`;
        ui.message.hidden = false;
    }

    function slugify(value) {
        return clean(value)
            .normalize("NFD")
            .replace(/[\u0300-\u036f]/g, "")
            .toLowerCase()
            .replace(/['’]/g, "")
            .replace(/&/g, " and ")
            .replace(/[^a-z0-9]+/g, "-")
            .replace(/^-+|-+$/g, "");
    }

    function createId(record) {
        const slug = slugify(record.name);
        if (!slug || !/^\d{4}-(0[1-9]|1[0-2])$/.test(record.periodId) || !record.stage) {
            return "";
        }
        return record.eventType === "ppv"
            ? `${slug}-${record.periodId.slice(0, 4)}`
            : `${slug}-${record.periodId}-${record.stage}`;
    }

    function extractYouTubeId(value) {
        const raw = clean(value);
        const pattern = /^[A-Za-z0-9_-]{11}$/;
        if (!raw) return "";
        if (pattern.test(raw)) return raw;

        try {
            const url = new URL(raw);
            const host = url.hostname.replace(/^www\./i, "").toLowerCase();
            let id = "";

            if (host === "youtu.be") {
                id = url.pathname.split("/").filter(Boolean)[0] || "";
            } else if (host.endsWith("youtube.com") || host.endsWith("youtube-nocookie.com")) {
                if (url.pathname === "/watch") {
                    id = url.searchParams.get("v") || "";
                } else {
                    const parts = url.pathname.split("/").filter(Boolean);
                    if (["embed", "shorts", "live"].includes(parts[0])) id = parts[1] || "";
                }
            }

            return pattern.test(id) ? id : "";
        } catch {
            return "";
        }
    }

    function getForm() {
        return {
            name: fields.name.value.trim(),
            brand: fields.brand.value,
            eventType: fields.eventType.value,
            periodId: fields.periodId.value,
            stage: normalizeStage(fields.stage.value),
            status: fields.status.value,
            location: fields.location.value.trim(),
            image: fields.image.value.trim(),
            youtubeVideoId: extractYouTubeId(fields.youtubeVideoId.value),
            tagline: fields.tagline.value.trim(),
            description: fields.description.value.trim()
        };
    }

    function editable(event) {
        return {
            name: event?.name || "",
            brand: event?.brand || "",
            eventType: event?.eventType || "weekly",
            periodId: event?.periodId || "",
            stage: normalizeStage(event?.stage),
            status: event?.status || "upcoming",
            location: event?.location || "",
            image: event?.image || "",
            youtubeVideoId: extractYouTubeId(event?.youtubeVideoId || ""),
            tagline: event?.tagline || "",
            description: event?.description || ""
        };
    }

    function fill(record = {}) {
        fields.name.value = record.name || "";
        fields.brand.value = record.brand || "";
        fields.eventType.value = record.eventType || "weekly";
        fields.periodId.value = record.periodId || "";
        fields.stage.value = normalizeStage(record.stage);
        fields.status.value = record.status || "upcoming";
        fields.location.value = record.location || "";
        fields.image.value = record.image || "";
        fields.youtubeVideoId.value = record.youtubeVideoId
            ? `https://www.youtube.com/watch?v=${record.youtubeVideoId}`
            : "";
        fields.tagline.value = record.tagline || "";
        fields.description.value = record.description || "";
    }

    function eventData() {
        return typeof owlControlRoomData !== "undefined" && Array.isArray(owlControlRoomData.events)
            ? owlControlRoomData.events
            : [];
    }

    function clearForm() {
        fill({ eventType: "weekly", status: "upcoming" });
        original = null;
        ui.idPreview.textContent = "—";
        ui.preview.hidden = true;
        ui.changes.innerHTML = "";
        ui.error.hidden = true;
        ui.error.textContent = "";
        ui.save.disabled = true;
    }

    function populateEvents() {
        const events = [...eventData()].sort(compareEvents);
        const preferred = pendingSelectionId || ui.select.value;
        pendingSelectionId = "";

        ui.select.innerHTML = '<option value="">Select Event</option>';
        for (const event of events) {
            const option = document.createElement("option");
            option.value = event.id;
            option.textContent = `${formatSlot(event)} — ${event.name || event.id}`;
            ui.select.appendChild(option);
        }

        if (events.some(event => event.id === preferred)) ui.select.value = preferred;

        if (ui.mode.value === "edit" && ui.select.value) {
            loadSelected();
        } else if (ui.mode.value === "edit") {
            clearForm();
            setStatus(events.length ? "SELECT EVENT" : "NO EVENTS");
        }
    }

    function loadSelected() {
        hideMessage();
        const event = eventData().find(item => item.id === ui.select.value);
        if (!event) {
            clearForm();
            setStatus("SELECT EVENT");
            return;
        }

        original = editable(event);
        fill(original);
        ui.idPreview.textContent = event.id;
        review();
        setStatus("READY");
    }

    function changeMode() {
        hideMessage();
        clearForm();
        const creating = ui.mode.value === "create";
        ui.selectRow.hidden = creating;
        ui.save.textContent = creating ? "Create Event" : "Save Event Changes";
        setStatus(creating ? "NEW EVENT" : "SELECT EVENT");
        if (creating) review();
        else if (ui.select.value) loadSelected();
    }

    function displayValue(key, value) {
        const helper = calendar();
        if (key === "periodId" && helper && typeof helper.formatPeriod === "function") return helper.formatPeriod(value);
        if (key === "stage" && helper && typeof helper.formatStage === "function") return helper.formatStage(value);
        return value === "" || value === null || value === undefined ? "Empty" : String(value);
    }

    function validate(record) {
        const errors = [];
        if (!record.name) errors.push("Event name is required.");
        if (!record.brand) errors.push("Show / brand is required.");
        if (!["weekly", "ppv"].includes(record.eventType)) errors.push("Select a valid event type.");
        if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(record.periodId)) errors.push("Select a valid event month.");
        if (!["week-1", "week-2", "week-3", "week-4"].includes(record.stage)) errors.push("Select Week 1, Week 2, Week 3, or Week 4.");
        if (!["upcoming", "completed"].includes(record.status)) errors.push("Select a valid event status.");
        if (record.status === "completed" && original?.status !== "completed") {
            const eventId = ui.mode.value === "edit" ? ui.select.value : "";
            const pending = owlControlRoomData.announcedMatches.filter(m => m.eventId === eventId).length;
            const results = owlControlRoomData.matches.some(m => m.eventId === eventId && m.status === "completed");
            if (pending) errors.push("Finish or remove the remaining " + pending + (pending === 1 ? " announced match" : " announced matches") + " before completing this event.");
            else if (record.eventType === "weekly" && !results) errors.push("Save the weekly show as Upcoming and enter results before completing it.");
        }
        if (fields.youtubeVideoId.value.trim() && !record.youtubeVideoId) errors.push("The YouTube value is not a supported URL or clean video ID.");
        return errors;
    }

    function findConflict(record, currentId = "") {
        return eventData().find(event => {
            if (event.id === currentId || event.periodId !== record.periodId) return false;
            if (record.eventType === "ppv") return normal(event.eventType) === "ppv";
            return normalizeStage(event.stage) === record.stage
                && normal(event.eventType) === "weekly"
                && normal(event.brand) === normal(record.brand);
        }) || null;
    }

    function review() {
        hideMessage();
        ui.changes.innerHTML = "";
        ui.error.hidden = true;
        ui.error.textContent = "";

        const record = getForm();
        const creating = ui.mode.value === "create";
        const currentId = creating ? "" : ui.select.value;

        if (!creating && !original) {
            ui.preview.hidden = true;
            ui.save.disabled = true;
            return;
        }

        const changes = {};
        if (creating) {
            ui.idPreview.textContent = createId(record) || "—";
            Object.keys(labels).forEach(key => { changes[key] = record[key]; });
        } else {
            ui.idPreview.textContent = ui.select.value || "—";
            Object.keys(labels).forEach(key => {
                if (JSON.stringify(record[key]) !== JSON.stringify(original[key])) changes[key] = record[key];
            });
            if (!Object.keys(changes).length) {
                ui.preview.hidden = true;
                ui.save.disabled = true;
                setStatus("READY");
                return;
            }
        }

        for (const [key, value] of Object.entries(changes)) {
            const row = document.createElement("div");
            row.className = "cr-editor-change-row";
            const strong = document.createElement("strong");
            strong.textContent = labels[key];
            const span = document.createElement("span");
            span.textContent = creating
                ? displayValue(key, value)
                : `${displayValue(key, original[key])} → ${displayValue(key, value)}`;
            row.append(strong, span);
            ui.changes.appendChild(row);
        }

        ui.preview.hidden = false;
        const errors = validate(record);
        const conflict = findConflict(record, currentId);

        if (errors.length) {
            ui.error.textContent = errors.join(" ");
            ui.error.hidden = false;
            ui.save.disabled = true;
            setStatus("CHECK FIELDS");
            return;
        }
        if (conflict) {
            ui.error.textContent = `Schedule conflict: ${conflict.name || conflict.id} already occupies ${formatSlot(conflict)}.`;
            ui.error.hidden = false;
            ui.save.disabled = true;
            setStatus("CONFLICT");
            return;
        }
        if (creating && !createId(record)) {
            ui.error.textContent = "A database ID could not be generated from the event name and schedule.";
            ui.error.hidden = false;
            ui.save.disabled = true;
            setStatus("CHECK FIELDS");
            return;
        }

        ui.save.disabled = false;
        setStatus("REVIEW");
    }

    async function ensurePermission() {
        if (typeof owlRepositoryHandle === "undefined" || !owlRepositoryHandle) {
            throw new Error("The OWL repository folder is not connected.");
        }

        const options = { mode: "readwrite" };
        if (typeof owlRepositoryHandle.queryPermission === "function") {
            const current = await owlRepositoryHandle.queryPermission(options);
            if (current === "granted") return true;
        }
        if (typeof owlRepositoryHandle.requestPermission === "function") {
            const requested = await owlRepositoryHandle.requestPermission(options);
            if (requested === "granted") return true;
        }

        throw new Error("Write permission was not granted for the connected OWL folder.");
    }

    async function readEventsFile() {
        const dataDirectory = await owlRepositoryHandle.getDirectoryHandle("data");
        const fileHandle = await dataDirectory.getFileHandle("events.json");
        const file = await fileHandle.getFile();
        const events = JSON.parse(await file.text());
        if (!Array.isArray(events)) throw new Error("data/events.json must contain a JSON array.");
        return { fileHandle, events };
    }

    async function writeEventsFile(fileHandle, events) {
        const writable = await fileHandle.createWritable();
        try {
            await writable.write(`${JSON.stringify(events, null, 2)}\n`);
            await writable.close();
        } catch (error) {
            try { await writable.abort(); } catch {}
            throw error;
        }
    }

    function storedRecord(form, existing = null) {
        const record = existing ? { ...existing } : { id: createId(form) };
        Object.assign(record, {
            name: form.name,
            brand: form.brand,
            eventType: form.eventType,
            periodId: form.periodId,
            stage: form.stage,
            status: form.status,
            location: form.location,
            image: form.image,
            tagline: form.tagline,
            description: form.description
        });
        if (form.youtubeVideoId) record.youtubeVideoId = form.youtubeVideoId;
        else delete record.youtubeVideoId;
        return record;
    }

    async function save() {
        if (saving) return;
        saving = true;
        ui.save.disabled = true;
        setStatus("SAVING...");
        hideMessage();

        const wasCreating = ui.mode.value === "create";

        try {
            await ensurePermission();
            const form = getForm();
            const errors = validate(form);
            if (errors.length) throw new Error(errors.join(" "));

            const currentId = wasCreating ? "" : ui.select.value;
            const conflict = findConflict(form, currentId);
            if (conflict) throw new Error(`Schedule conflict: ${conflict.name || conflict.id} already occupies ${formatSlot(conflict)}.`);

            const { fileHandle, events } = await readEventsFile();
            let savedId = "";

            if (wasCreating) {
                const record = storedRecord(form);
                if (!record.id) throw new Error("A database ID could not be generated for this event.");
                if (events.some(event => event.id === record.id)) throw new Error("An event with this database ID already exists.");
                events.push(record);
                savedId = record.id;
            } else {
                const index = events.findIndex(event => event.id === ui.select.value);
                if (index === -1) throw new Error("The selected event could not be found in data/events.json.");
                if (JSON.stringify(editable(events[index])) !== JSON.stringify(original)) throw Error("The saved event changed outside this editor. Reload and review your draft.");
                const stableId = events[index].id;
                events[index] = storedRecord(form, events[index]);
                events[index].id = stableId;
                savedId = stableId;
            }

            events.sort(compareEvents);
            await writeEventsFile(fileHandle, events);
            try { localStorage.removeItem(draftKey()); } catch {}
            window.owlActiveShowId = savedId;
            window.owLog?.("Saved "+form.name);

            pendingSelectionId = savedId;
            ui.mode.value = "edit";
            ui.selectRow.hidden = false;
            ui.save.textContent = "Save Event Changes";

            if (typeof loadRepositoryData === "function") {
                await loadRepositoryData(owlRepositoryHandle);
            } else if (typeof owlControlRoomData !== "undefined") {
                owlControlRoomData.events = events;
                populateEvents();
            }

            showMessage(
                wasCreating
                    ? `${form.name} was created in data/events.json.`
                    : `${form.name} was saved in data/events.json.`
            );
            setStatus("SAVED");
        } catch (error) {
            console.error("Could not save event:", error);
            const errorText = error?.message || "The event could not be saved.";
            review();
            showMessage(errorText, "error");
            setStatus("SAVE FAILED");
        } finally {
            saving = false;
            if (ui.status.textContent === "SAVED") ui.save.disabled = true;
        }
    }

    // Only the editor fields are stored. No handles, uploads, or credentials.
    const recovery = document.createElement("div");
    recovery.className = "owl-recovery";
    ui.selectRow.parentElement.after(recovery);
    const draftKey = () => "owl.event.v1." + (owlRepositoryHandle?.name || "local") + "." +
        (ui.mode.value === "create" ? "new" : ui.select.value);
    function offerDraft() {
        recovery.replaceChildren();
        try {
            const key = draftKey();
            const draft = JSON.parse(localStorage.getItem(key));
            if (!draft) return;
            const restore = document.createElement("button");
            const discard = document.createElement("button");
            restore.type = discard.type = "button";
            restore.textContent = "Restore draft";
            discard.textContent = "Discard draft";
            restore.onclick = () => {
                if (JSON.stringify(original) !== draft.base && !confirm("The saved event has changed. Load the older draft for comparison?")) return;
                for (const [name,field] of Object.entries(fields)) field.value = draft.values[name] || "";
                review();
                recovery.textContent = "Draft restored. Review before saving.";
            };
            discard.onclick = () => { localStorage.removeItem(key); recovery.replaceChildren(); };
            recovery.append("Local draft • " + new Date(draft.time).toLocaleString()+" ",restore,discard);
        } catch { recovery.textContent = "Draft recovery unavailable in this browser."; }
    }
    function backup() {
        if (saving || (ui.mode.value === "edit" && !ui.select.value)) return;
        try {
            const values = Object.fromEntries(Object.entries(fields).map(([name,node])=>[name,node.value]));
            localStorage.setItem(draftKey(),JSON.stringify({values,base:JSON.stringify(original),time:Date.now()}));
            recovery.textContent = "Draft saved in this browser • "+new Date().toLocaleTimeString();
        } catch { recovery.textContent = "Browser storage unavailable. Save your changes before leaving."; }
    }
    ui.mode.addEventListener("change", changeMode);
    ui.select.addEventListener("change", loadSelected);
    Object.values(fields).forEach(field => {
        field.addEventListener("input", review);
        field.addEventListener("change", review);
        field.addEventListener("input",backup);
        field.addEventListener("change",backup);
    });

    document.addEventListener("click", event => {
        const button = event.target.closest?.("#cr-save-event");
        if (!button || button.disabled) return;
        event.preventDefault();
        event.stopPropagation();
        save();
    }, true);

    window.addEventListener("owl-control-room-data-loaded", populateEvents);

    ui.mode.addEventListener("change",offerDraft);
    ui.select.addEventListener("change",offerDraft);
    window.addEventListener("owl-control-room-data-loaded",offerDraft);
    window.OWLEventEditorDiagnostics = {
        review,
        save,
        populateEvents,
        getState: () => ({
            selectedEventId: ui.select.value,
            mode: ui.mode.value,
            saveDisabled: ui.save.disabled,
            status: ui.status.textContent,
            youtubeValue: fields.youtubeVideoId.value
        })
    };

    try {
        if (typeof owlControlRoomData !== "undefined" && Array.isArray(owlControlRoomData.events)) populateEvents();
    } catch (error) {
        console.warn("Event Manager waiting for repository data.", error);
    }
})();
