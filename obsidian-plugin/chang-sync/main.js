"use strict";
var __getOwnPropNames = Object.getOwnPropertyNames;
var __commonJS = (cb, mod) => function __require() {
  try {
    return mod || (0, cb[__getOwnPropNames(cb)[0]])((mod = { exports: {} }).exports, mod), mod.exports;
  } catch (e) {
    throw mod = 0, e;
  }
};

// chang31/entwickler/obsidian-source/sync-engine.js
var require_sync_engine = __commonJS({
  "chang31/entwickler/obsidian-source/sync-engine.js"(exports2, module2) {
    "use strict";
    var clone = (x) => JSON.parse(JSON.stringify(x));
    var fields = (n) => ({ title: n.title, content: n.content, tags: (n.tags || "").split(",").map((t) => t.trim()).filter(Boolean).join(","), due_at: n.due_at || "", checklist: n.checklist || [], deleted: !!n.deleted });
    var equal = (a, b) => JSON.stringify(fields(a)) === JSON.stringify(fields(b));
    var SyncEngine2 = class {
      constructor(io, state) {
        this.io = io;
        this.state = state;
        state.records ?? (state.records = {});
        state.pending ?? (state.pending = {});
      }
      async save() {
        await this.io.save(this.state);
      }
      async conflict(id, local, remote, reason) {
        var _a;
        const r = (_a = this.state.records)[id] ?? (_a[id] = { path: local?.path || null });
        r.conflict = { reason, server: clone(remote), time: (/* @__PURE__ */ new Date()).toISOString() };
        await this.save();
        await this.io.conflict(id, local, remote, reason);
      }
      async deliver(id, remote, local) {
        var _a;
        const r = (_a = this.state.records)[id] ?? (_a[id] = {});
        r.delivery = { remote: clone(remote), expected: local ? local.raw : null, path: local?.path || r.path || null };
        await this.save();
        await this.finishDelivery(id);
      }
      async finishDelivery(id) {
        const r = this.state.records[id], d = r.delivery;
        if (!d) return;
        const path = await this.io.write(d.path, d.expected, d.remote);
        if (!path) {
          const local = d.path ? await this.io.read(d.path) : null;
          await this.conflict(id, local, d.remote, "Datei w\xE4hrend der \xDCbertragung ge\xE4ndert.");
          delete r.delivery;
          await this.save();
          return;
        }
        r.path = path;
        r.base = fields(d.remote);
        r.version = d.remote.version;
        delete r.delivery;
        delete r.outbox;
        delete r.conflict;
        await this.save();
      }
      async send(id, local, payload) {
        const r = this.state.records[id];
        if (!r.outbox) {
          r.outbox = { ...clone(payload), id: Number(id), version: r.version, request_id: this.io.uuid() };
          await this.save();
        }
        const sent = clone(r.outbox);
        try {
          const response = await this.io.push(sent);
          const current = await this.io.find(Number(id));
          if (current && !equal(current.note, sent)) {
            r.base = fields(response.note);
            r.version = response.note.version;
            delete r.outbox;
            await this.save();
            return;
          }
          delete r.outbox;
          await this.deliver(id, response.note, current || local);
        } catch (e) {
          if (e.conflict) {
            delete r.outbox;
            await this.conflict(id, await this.io.find(Number(id)), e.server, "Chang und Obsidian wurden gleichzeitig ge\xE4ndert.");
          } else throw e;
        }
      }
      async run() {
        var _a, _b;
        const identity = await this.io.identity(), binding = [identity.server, identity.user_id, identity.book_id].join(":");
        if (identity.protocol !== 1) throw Error("Nicht unterst\xFCtzte Chang-Schnittstelle.");
        if (this.state.binding && this.state.binding !== binding) throw Error("Server, Konto oder Notizbuch passt nicht zu diesem Sync-Stand. F\xFCr eine andere Verbindung einen neuen Vault verwenden.");
        this.state.binding = binding;
        this.io.binding = binding;
        await this.save();
        let files = await this.io.scan();
        const seen = /* @__PURE__ */ new Set();
        for (const f of files) {
          if (f.server && f.server !== binding) throw Error("Fremde Chang-Zuordnung in " + f.path + ". Datei aus dem Sync-Ordner verschieben.");
          if (f.id) {
            if (seen.has(f.id)) throw Error("Doppelte chang_id " + f.id + ". Kopie aus dem Sync-Ordner verschieben.");
            seen.add(f.id);
          }
        }
        for (const [key, p] of Object.entries(this.state.pending)) {
          const response = await this.io.push(p.request);
          const remote = response.note;
          (_a = this.state.records)[_b = remote.id] ?? (_a[_b] = { path: p.path, base: fields(remote), version: remote.version });
          const current = await this.io.read(p.path);
          if (current && current.id === remote.id) {
            delete this.state.pending[key];
            await this.save();
            continue;
          }
          if (current && current.raw !== p.raw) {
            const patched = await this.io.adopt(p.path, current.raw, remote.id);
            if (!patched) throw Error("Datei ver\xE4ndert; sp\xE4ter erneut synchronisieren.");
            this.state.records[remote.id].path = p.path;
            delete this.state.pending[key];
            await this.save();
            continue;
          }
          await this.deliver(remote.id, remote, current);
          delete this.state.pending[key];
          await this.save();
        }
        for (const id of Object.keys(this.state.records)) {
          if (this.state.records[id].delivery) await this.finishDelivery(id);
        }
        files = await this.io.scan();
        const locals = new Map(files.filter((f) => f.id).map((f) => [f.id, f]));
        const manifest = await this.io.list();
        const remoteIds = new Set(manifest.map((n) => n.id));
        for (const m of manifest) {
          const id = m.id;
          let local = locals.get(id), r = this.state.records[id];
          if (r?.conflict) {
            if (!r.conflict.server) {
              r.conflict.server = await this.io.get(id);
              await this.save();
            }
            continue;
          }
          if (!r) {
            const remote = await this.io.get(id);
            if (local && !equal(local.note, remote)) {
              await this.conflict(id, local, remote, "Kein gemeinsamer Ausgangsstand vorhanden.");
              continue;
            }
            await this.deliver(id, remote, local);
            continue;
          }
          if (r.outbox) {
            await this.send(id, local, r.outbox);
            continue;
          }
          if (!local) {
            const remote = await this.io.get(id);
            await this.deliver(id, remote, null);
            continue;
          }
          r.path = local.path;
          const changed = !equal(local.note, r.base), remoteChanged = m.version !== r.version;
          if (changed && remoteChanged) {
            const remote = await this.io.get(id);
            if (equal(local.note, remote)) await this.deliver(id, remote, local);
            else await this.conflict(id, local, remote, "Chang und Obsidian wurden gleichzeitig ge\xE4ndert.");
          } else if (changed) await this.send(id, local, local.note);
          else if (remoteChanged) await this.deliver(id, await this.io.get(id), local);
        }
        for (const [id, r] of Object.entries(this.state.records)) if (!remoteIds.has(Number(id)) && !r.conflict) {
          r.conflict = { reason: "Notiz nicht mehr im verbundenen Notizbuch. Lokale Datei bleibt erhalten.", server: null };
          await this.save();
        }
        files = await this.io.scan();
        for (const local of files) {
          if (local.id) continue;
          if (Object.values(this.state.records).some((r) => r.path === local.path)) continue;
          if (Object.values(this.state.pending).some((p) => p.path === local.path)) continue;
          const key = this.io.uuid();
          this.state.pending[key] = { path: local.path, raw: local.raw, request: { ...fields(local.note), id: 0, version: 0, request_id: key } };
          await this.save();
          const response = await this.io.push(this.state.pending[key].request);
          const now = await this.io.read(local.path);
          const remote = response.note;
          this.state.records[remote.id] = { path: local.path, base: fields(remote), version: remote.version };
          await this.save();
          if (now && now.raw !== local.raw) {
            if (!await this.io.adopt(local.path, now.raw, remote.id)) throw Error("Datei ver\xE4ndert; sp\xE4ter erneut synchronisieren.");
          } else await this.deliver(remote.id, remote, now);
          delete this.state.pending[key];
          await this.save();
        }
        return { notes: manifest.length, conflicts: Object.values(this.state.records).filter((r) => r.conflict).length };
      }
      async resolve(id, choice) {
        const r = this.state.records[id];
        if (!r?.conflict) throw Error("Kein offener Konflikt.");
        const remote = await this.io.get(Number(id)), local = await this.io.find(Number(id));
        if (choice === "server") {
          await this.io.conflict(id, local, remote, "Lokale Fassung vor \xDCbernahme der Serverfassung gesichert.");
          await this.deliver(id, remote, local);
        } else if (choice === "local") {
          if (!local) throw Error("Lokale Datei fehlt.");
          await this.io.conflict(id, local, remote, "Serverfassung vor \xDCbernahme der lokalen Fassung gesichert.");
          r.version = remote.version;
          r.base = fields(remote);
          delete r.conflict;
          await this.save();
          await this.send(id, local, local.note);
        }
      }
    };
    module2.exports = { SyncEngine: SyncEngine2, fields, equal };
  }
});

// chang31/entwickler/obsidian-source/codec.js
var require_codec = __commonJS({
  "chang31/entwickler/obsidian-source/codec.js"(exports2, module2) {
    "use strict";
    var reserved = /* @__PURE__ */ new Set(["chang_id", "chang_server", "chang_title", "tags", "chang_due_at", "chang_checklist", "chang_deleted", "chang_content_properties"]);
    function createCodec2(parseYaml2, stringifyYaml2) {
      function split(raw) {
        if (!raw.startsWith("---\n") && !raw.startsWith("---\r\n")) return { meta: {}, body: raw };
        const m = raw.match(/^---\r?\n([\s\S]*?)^---[ \t]*(?:\r?\n|$)/m);
        if (!m) throw Error("Ung\xFCltiger YAML-Kopf.");
        const meta = parseYaml2(m[1]) || {};
        if (typeof meta !== "object" || Array.isArray(meta)) throw Error("YAML-Kopf muss Eigenschaften enthalten.");
        return { meta, body: raw.slice(m[0].length) };
      }
      function parse(path, raw) {
        const { meta, body } = split(raw), id = meta.chang_id === void 0 ? 0 : Number(meta.chang_id);
        if (!Number.isSafeInteger(id) || id < 0) throw Error("Ung\xFCltige chang_id in " + path);
        if (id && typeof meta.chang_server !== "string") throw Error("chang_server fehlt in " + path);
        const title = meta.chang_title ?? path.split("/").pop().replace(/\.md$/i, "").replace(/ \[\d+\]$/, "");
        if (typeof title !== "string" || title.length > 250) throw Error("Ung\xFCltiger Titel in " + path);
        let tags = meta.tags ?? [];
        if (typeof tags === "string") tags = tags.split(",");
        if (!Array.isArray(tags) || tags.some((t) => typeof t !== "string")) throw Error("Tags m\xFCssen Text oder eine Liste sein.");
        let checklist = meta.chang_checklist ?? "[]";
        if (typeof checklist === "string") {
          try {
            checklist = JSON.parse(checklist);
          } catch {
            throw Error("chang_checklist muss g\xFCltiges JSON sein.");
          }
        }
        if (!Array.isArray(checklist)) throw Error("Checkliste muss eine Liste sein.");
        if (meta.chang_deleted !== void 0 && typeof meta.chang_deleted !== "boolean") throw Error("chang_deleted muss true oder false sein.");
        const extra = {};
        for (const [k, v] of Object.entries(meta)) if (!reserved.has(k)) Object.defineProperty(extra, k, { value: v, enumerable: true, writable: true, configurable: true });
        if (meta.chang_content_properties) {
          let shadow;
          try {
            shadow = JSON.parse(meta.chang_content_properties);
          } catch {
            throw Error("chang_content_properties ist besch\xE4digt.");
          }
          if (!shadow || typeof shadow !== "object" || Array.isArray(shadow)) throw Error("Ung\xFCltige Inhaltseigenschaften.");
          for (const [k, v] of Object.entries(shadow)) {
            if (!reserved.has(k)) throw Error("Ung\xFCltige gesch\xFCtzte Eigenschaft.");
            Object.defineProperty(extra, k, { value: v, enumerable: true, writable: true, configurable: true });
          }
        }
        const content = (Object.keys(extra).length ? "---\n" + stringifyYaml2(extra).trimEnd() + "\n---\n" : "") + body;
        return { path, raw, id, server: meta.chang_server || "", note: { title, content, tags: tags.join(",").trim(), due_at: meta.chang_due_at || "", checklist, deleted: !!meta.chang_deleted } };
      }
      function render(note, binding) {
        const { meta, body } = split(note.content);
        const shadow = {};
        for (const [k, v] of Object.entries(meta)) if (reserved.has(k)) Object.defineProperty(shadow, k, { value: v, enumerable: true, writable: true, configurable: true });
        const head = { ...meta, chang_server: binding, chang_id: note.id, chang_title: note.title, tags: note.tags ? note.tags.split(",").map((s) => s.trim()).filter(Boolean) : [], chang_due_at: note.due_at || "", chang_checklist: JSON.stringify(note.checklist || []), chang_deleted: !!note.deleted };
        delete head.chang_content_properties;
        if (Object.keys(shadow).length) head.chang_content_properties = JSON.stringify(shadow);
        return "---\n" + stringifyYaml2(head).trimEnd() + "\n---\n" + body;
      }
      return { parse, render };
    }
    module2.exports = { createCodec: createCodec2 };
  }
});

// chang31/entwickler/obsidian-source/main.js
var { Plugin, PluginSettingTab, Setting, Notice, TFile, requestUrl, normalizePath, parseYaml, stringifyYaml, Modal } = require("obsidian");
var { SyncEngine } = require_sync_engine();
var { createCodec } = require_codec();
var defaults = { url: "", token: "", folder: "Chang", automatic: false, interval: 5 };
function folderName(value) {
  const v = String(value).replace(/\\/g, "/").replace(/\/+$/, "");
  if (!v || v.startsWith("/") || v.split("/").some((p) => !p || p === "." || p === ".." || p.startsWith(".") || /[<>:"|?*\x00-\x1f]/.test(p))) throw Error("Bitte einen normalen Unterordner angeben, z. B. Chang.");
  return v;
}
function safeName(title) {
  let s = title.replace(/[<>:"/\\|?*\[\]#^\x00-\x1f]/g, " ").replace(/\s+/g, " ").trim().replace(/[. ]+$/, "").slice(0, 100);
  if (!s || /^(CON|PRN|AUX|NUL|COM\d|LPT\d)$/i.test(s)) s = "Notiz";
  return s;
}
module.exports = class ChangSyncPlugin extends Plugin {
  async onload() {
    const data = await this.loadData() || {};
    this.settings = { ...defaults, ...data.settings };
    this.state = data.state || { records: {}, pending: {} };
    this.codec = createCodec(parseYaml, stringifyYaml);
    this.busy = false;
    this.stopped = false;
    this.ready = false;
    this.app.workspace.onLayoutReady(() => {
      this.ready = true;
    });
    this.saving = Promise.resolve();
    this.status = this.addStatusBarItem();
    this.status.setText("Chang: bereit");
    this.addSettingTab(new ChangSettings(this.app, this));
    this.addRibbonIcon("refresh-cw", "Chang synchronisieren", () => this.sync(true));
    this.addCommand({ id: "sync", name: "Jetzt in beide Richtungen synchronisieren", callback: () => this.sync(true) });
    this.addCommand({ id: "conflicts", name: "Konflikte pr\xFCfen", callback: () => new ConflictModal(this.app, this).open() });
    this.addCommand({ id: "trash", name: "Aktuelle verbundene Notiz in Chang-Papierkorb verschieben", callback: () => this.setDeleted(true) });
    this.addCommand({ id: "restore", name: "Aktuelle verbundene Notiz aus Chang-Papierkorb wiederherstellen", callback: () => this.setDeleted(false) });
    this.registerInterval(window.setInterval(() => {
      if (this.settings.automatic && Date.now() - (this.lastRun || 0) > Math.max(1, this.settings.interval) * 6e4) this.sync(false);
    }, 3e4));
  }
  onunload() {
    this.stopped = true;
  }
  async persist() {
    const snapshot = JSON.parse(JSON.stringify({ settings: this.settings, state: this.state }));
    this.saving = this.saving.then(() => this.saveData(snapshot));
    return this.saving;
  }
  async connection(action, payload, params = {}) {
    if (this.stopped) throw Error("Plugin beendet.");
    let base;
    try {
      base = new URL(this.settings.url);
    } catch {
      throw Error("Chang-Adresse fehlt oder ist ung\xFCltig.");
    }
    if (base.protocol !== "https:" || base.username || base.password || base.search || base.hash) throw Error("Bitte eine reine HTTPS-Adresse ohne Benutzername oder Schl\xFCssel verwenden.");
    if (!/^[a-f0-9]{64}$/.test(this.settings.token)) throw Error("G\xFCltigen Obsidian-Schl\xFCssel aus Chang eintragen.");
    const url = base.href.replace(/\/$/, "") + "/sync.php?" + new URLSearchParams({ action, ...params });
    const r = await requestUrl({ url, method: payload ? "POST" : "GET", headers: { "X-Chang-Sync-Token": this.settings.token, ...payload ? { "Content-Type": "application/json" } : {} }, body: payload ? JSON.stringify(payload) : void 0, throw: false });
    let data;
    try {
      data = JSON.parse(r.text);
    } catch {
      throw Error("Keine g\xFCltige Chang-Antwort. Adresse und Update pr\xFCfen.");
    }
    if (r.status < 200 || r.status >= 300) {
      const e = Error(data.error || "Chang antwortet mit HTTP " + r.status);
      e.conflict = !!data.conflict;
      e.server = data.server;
      throw e;
    }
    return data;
  }
  inScope(path) {
    const folder = folderName(this.settings.folder);
    return path.startsWith(folder + "/") && !path.startsWith(folder + "/_Konflikte/");
  }
  async ensureFolder(path) {
    const parts = path.split("/");
    let current = "";
    for (const p of parts) {
      current = current ? current + "/" + p : p;
      if (!this.app.vault.getAbstractFileByPath(current)) try {
        await this.app.vault.createFolder(current);
      } catch (e) {
        if (!this.app.vault.getAbstractFileByPath(current)) throw e;
      }
    }
  }
  async read(path) {
    if (!this.inScope(path)) throw Error("Datei au\xDFerhalb des verbundenen Ordners.");
    const file = this.app.vault.getAbstractFileByPath(path);
    if (!(file instanceof TFile)) return null;
    return this.codec.parse(path, await this.app.vault.read(file));
  }
  async scan() {
    const result = [];
    for (const f of this.app.vault.getMarkdownFiles()) {
      if (this.inScope(f.path)) result.push(await this.read(f.path));
    }
    return result.filter(Boolean);
  }
  async find(id) {
    const matches = (await this.scan()).filter((f) => f.id === id);
    if (matches.length > 1) throw Error("Doppelte chang_id " + id);
    if (matches[0]) return matches[0];
    const path = this.state.records[id]?.path;
    return path ? this.read(path) : null;
  }
  async guardedWrite(path, expected, text) {
    const f = this.app.vault.getAbstractFileByPath(path);
    if (f instanceof TFile) {
      let applied = false;
      await this.app.vault.process(f, (current) => {
        if (current === text) {
          applied = true;
          return current;
        }
        if (expected !== null && current === expected) {
          applied = true;
          return text;
        }
        return current;
      });
      return applied;
    }
    if (f) throw Error("Ein Ordner belegt " + path);
    if (expected !== null) return false;
    await this.ensureFolder(path.slice(0, path.lastIndexOf("/")));
    await this.app.vault.create(path, text);
    return true;
  }
  io() {
    const self = this;
    return {
      binding: this.state.binding,
      uuid: () => crypto.randomUUID(),
      save: () => self.persist(),
      identity: () => self.connection("identity"),
      list: async () => {
        let after = 0, all = [];
        do {
          const r = await self.connection("list", null, { after });
          all.push(...r.notes);
          if (r.next !== null && r.next <= after) throw Error("Ung\xFCltige Seitennavigation.");
          after = r.next;
        } while (after !== null);
        return all;
      },
      get: async (id) => (await self.connection("get", null, { id })).note,
      push: (p) => self.connection("push", p),
      scan: () => self.scan(),
      read: (p) => self.read(p),
      find: (id) => self.find(id),
      adopt: async (path, raw, id) => {
        const parsed = self.codec.parse(path, raw);
        return self.guardedWrite(path, raw, self.codec.render({ ...parsed.note, id }, self.state.binding));
      },
      write: async (path, expected, note) => {
        let target = path;
        if (!target) target = folderName(self.settings.folder) + "/" + safeName(note.title) + " - chang-" + note.id + ".md";
        if (!self.inScope(target)) throw Error("Ung\xFCltiges Dateiziel.");
        const text = self.codec.render(note, self.state.binding);
        if (await self.guardedWrite(target, expected, text)) return target;
        return null;
      },
      conflict: async (id, local, remote, reason) => {
        const folder = folderName(self.settings.folder) + "/_Konflikte";
        await self.ensureFolder(folder);
        const prefix = folder + "/" + id + "-" + Date.now() + "-" + crypto.randomUUID().slice(0, 8);
        if (local) await self.app.vault.create(prefix + "-Obsidian.md", local.raw);
        if (remote) await self.app.vault.create(prefix + "-Chang.md", self.codec.render(remote, self.state.binding));
        await self.app.vault.create(prefix + "-Hinweis.md", reason + "\n\nBeide Fassungen bleiben erhalten. In den Chang-Sync-Einstellungen \u201EKonflikte pr\xFCfen\u201C \xF6ffnen. Diese Kopien werden nicht synchronisiert.\n");
      }
    };
  }
  async sync(interactive = false) {
    if (this.busy || this.stopped) return;
    if (!this.ready) {
      if (interactive) new Notice("Obsidian l\xE4dt den Vault noch. Bitte danach erneut synchronisieren.");
      return;
    }
    this.busy = true;
    this.lastRun = Date.now();
    this.status.setText("Chang: synchronisiert \u2026");
    try {
      folderName(this.settings.folder);
      if (this.state.folder && this.state.folder !== this.settings.folder) throw Error("Sync-Ordner wurde ge\xE4ndert. Bestehenden Ordner wieder eintragen; sonst neuen Vault verwenden.");
      if (this.state.url && this.state.url !== this.settings.url) throw Error("Die Serveradresse wurde ge\xE4ndert. Vorhandene Adresse wieder eintragen; f\xFCr einen anderen Server einen neuen Vault verwenden.");
      this.state.folder = this.settings.folder;
      this.state.url = this.settings.url;
      const result = await new SyncEngine(this.io(), this.state).run();
      this.status.setText(result.conflicts ? "Chang: " + result.conflicts + " Konflikt(e)" : "Chang: " + (/* @__PURE__ */ new Date()).toLocaleTimeString());
      if (interactive || result.conflicts) new Notice(result.conflicts ? "Chang: Konflikte bitte pr\xFCfen. Beide Fassungen sind gesichert." : "Chang synchronisiert.");
    } catch (e) {
      this.status.setText("Chang: pausiert");
      if (interactive) new Notice("Chang: " + e.message, 1e4);
      this.lastError = e.message;
    } finally {
      this.busy = false;
    }
  }
  async resolve(id, choice) {
    if (this.busy) throw Error("Synchronisierung l\xE4uft.");
    this.busy = true;
    try {
      const io = this.io(), identity = await io.identity();
      if ([identity.server, identity.user_id, identity.book_id].join(":") !== this.state.binding) throw Error("Verbindung stimmt nicht \xFCberein.");
      await new SyncEngine(io, this.state).resolve(id, choice);
      new Notice("Konflikt bearbeitet. Sicherungskopien bleiben im Ordner _Konflikte.");
    } finally {
      this.busy = false;
    }
  }
  async setDeleted(value) {
    if (this.busy) return new Notice("Synchronisierung l\xE4uft.");
    const file = this.app.workspace.getActiveFile();
    if (!file || !this.inScope(file.path)) return new Notice("Zuerst eine verbundene Notiz \xF6ffnen.");
    const local = await this.read(file.path);
    if (!local?.id) return new Notice("Notiz zuerst synchronisieren.");
    new ConfirmModal(this.app, value ? "Notiz in Chang in den Papierkorb verschieben? Die Markdown-Datei bleibt erhalten." : "Notiz in Chang wiederherstellen?", async () => {
      if (!await this.guardedWrite(file.path, local.raw, this.codec.render({ ...local.note, id: local.id, deleted: value }, this.state.binding))) throw Error("Notiz wurde inzwischen ge\xE4ndert. Bitte erneut versuchen.");
      await this.sync(true);
    }).open();
  }
};
var ChangSettings = class extends PluginSettingTab {
  constructor(app, plugin) {
    super(app, plugin);
    this.plugin = plugin;
  }
  display() {
    const p = this.plugin, { containerEl: c } = this;
    c.empty();
    c.createEl("h2", { text: "Chang Sync" });
    c.createEl("p", { text: "Ein eigenes Chang-Notizbuch \u2194 ein Vault-Ordner. Vor dem ersten Lauf beide Seiten sichern. Alle Markdown-Dateien in diesem Ordner werden \xFCbertragen; andere Ordner bleiben unber\xFChrt. Anh\xE4nge werden nicht synchronisiert." });
    const input = (label, desc, key, password = false) => new Setting(c).setName(label).setDesc(desc).addText((t) => {
      t.setValue(String(p.settings[key]));
      if (password) t.inputEl.type = "password";
      t.onChange(async (v) => {
        if (p.busy) return;
        p.settings[key] = v.trim();
        await p.persist();
      });
    });
    input("Chang-Adresse", "\xD6ffentliche App-Adresse, z. B. https://chang.example.it. Kein /sync.php anh\xE4ngen.", "url");
    input("Obsidian-Schl\xFCssel", "In Chang: Einstellungen \u2192 Obsidian verbinden. Lokal in data.json gespeichert; nicht ver\xF6ffentlichen.", "token", true);
    input("Vault-Ordner", "Zum Beispiel Chang. Nach dem ersten Sync nicht \xE4ndern.", "folder");
    new Setting(c).setName("Automatisch synchronisieren").setDesc("Nur w\xE4hrend Obsidian l\xE4uft. Startet sp\xE4testens nach dem gew\xE4hlten Intervall.").addToggle((t) => t.setValue(p.settings.automatic).onChange(async (v) => {
      p.settings.automatic = v;
      await p.persist();
    }));
    new Setting(c).setName("Intervall (Minuten)").addDropdown((d) => {
      for (const v of [1, 5, 15, 30]) d.addOption(String(v), String(v));
      d.setValue(String(p.settings.interval)).onChange(async (v) => {
        p.settings.interval = Number(v);
        await p.persist();
      });
    });
    new Setting(c).setName("Synchronisierung").addButton((b) => b.setButtonText("Jetzt synchronisieren").onClick(() => p.sync(true))).addButton((b) => b.setButtonText("Konflikte pr\xFCfen").onClick(() => new ConflictModal(this.app, p).open()));
    if (p.lastError) c.createEl("p", { text: "Letzter Fehler: " + p.lastError });
    c.createEl("p", { text: "Titel \xFCber chang_title bearbeiten; Tags \xFCber tags. Lokales L\xF6schen oder Verschieben aus dem Ordner l\xF6scht nichts in Chang: die Datei wird wiederhergestellt. F\xFCr den Papierkorb die Chang-Befehle verwenden. Passwort\xE4nderungen und Kontosperren machen den Schl\xFCssel ung\xFCltig." });
  }
};
var ConfirmModal = class extends Modal {
  constructor(app, text, action) {
    super(app);
    this.text = text;
    this.action = action;
  }
  onOpen() {
    this.contentEl.createEl("p", { text: this.text });
    new Setting(this.contentEl).addButton((b) => b.setButtonText("Abbrechen").onClick(() => this.close())).addButton((b) => b.setButtonText("Best\xE4tigen").onClick(async () => {
      this.close();
      try {
        await this.action();
      } catch (e) {
        new Notice(e.message);
      }
    }));
  }
  onClose() {
    this.contentEl.empty();
  }
};
var ConflictModal = class extends Modal {
  constructor(app, plugin) {
    super(app);
    this.plugin = plugin;
  }
  onOpen() {
    this.contentEl.empty();
    this.contentEl.createEl("h2", { text: "Chang-Konflikte" });
    let count = 0;
    for (const [id, r] of Object.entries(this.plugin.state.records)) {
      if (!r.conflict) continue;
      count++;
      this.contentEl.createEl("p", { text: (r.path || "Notiz " + id) + ": " + r.conflict.reason });
      if (r.conflict.server) new Setting(this.contentEl).addButton((b) => b.setButtonText("Chang \xFCbernehmen").onClick(() => this.confirm(id, "server"))).addButton((b) => b.setButtonText("Obsidian \xFCbernehmen").onClick(() => this.confirm(id, "local")));
      else this.contentEl.createEl("p", { text: "Notiz in Chang in das verbundene Notizbuch zur\xFCckverschieben. Danach erneut synchronisieren. Lokale Datei und Sicherung nicht l\xF6schen." });
    }
    if (!count) this.contentEl.createEl("p", { text: "Keine offenen Konflikte." });
  }
  confirm(id, choice) {
    new ConfirmModal(this.app, choice === "server" ? "Serverfassung \xFCbernehmen? Die lokale Fassung wird zuvor als Konfliktkopie gesichert." : "Lokale Fassung auf Chang \xFCbernehmen? Die aktuelle Serverfassung wird zuvor gesichert.", async () => {
      await this.plugin.resolve(id, choice);
      this.onOpen();
    }).open();
  }
  onClose() {
    this.contentEl.empty();
  }
};
