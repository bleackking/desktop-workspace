import { createRequire as e } from "node:module";
import { BrowserWindow as t, Menu as n, Notification as r, Tray as i, app as a, dialog as o, globalShortcut as s, ipcMain as c, nativeImage as l } from "electron";
import { existsSync as u, mkdirSync as d } from "node:fs";
import f from "node:path";
import { randomUUID as p } from "node:crypto";
import { fileURLToPath as m } from "node:url";
//#region electron/main/database/migrations.ts
var ee = [
	{
		version: 1,
		description: "创建应用迁移记录表",
		migrate(e) {
			e.exec("CREATE TABLE IF NOT EXISTS app_migrations (version INTEGER PRIMARY KEY, description TEXT NOT NULL, applied_at TEXT NOT NULL);");
		}
	},
	{
		version: 2,
		description: "创建条目、分类、标签及关联表",
		migrate(e) {
			e.exec("CREATE TABLE categories (id TEXT PRIMARY KEY, name TEXT NOT NULL UNIQUE, color TEXT NOT NULL, sort_order INTEGER NOT NULL, created_at TEXT NOT NULL, updated_at TEXT NOT NULL); CREATE TABLE tags (id TEXT PRIMARY KEY, name TEXT NOT NULL, normalized_name TEXT NOT NULL UNIQUE, color TEXT, created_at TEXT NOT NULL, updated_at TEXT NOT NULL); CREATE TABLE items (id TEXT PRIMARY KEY, type TEXT NOT NULL CHECK(type IN ('note', 'todo')), title TEXT NOT NULL DEFAULT '', content TEXT NOT NULL DEFAULT '', content_format TEXT NOT NULL DEFAULT 'markdown', status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active', 'archived', 'deleted')), todo_status TEXT CHECK(todo_status IN ('pending', 'completed')), priority TEXT NOT NULL DEFAULT 'none' CHECK(priority IN ('none', 'low', 'medium', 'high')), category_id TEXT REFERENCES categories(id) ON DELETE SET NULL, is_favorite INTEGER NOT NULL DEFAULT 0, due_at TEXT, completed_at TEXT, created_at TEXT NOT NULL, updated_at TEXT NOT NULL, archived_at TEXT, deleted_at TEXT, revision INTEGER NOT NULL DEFAULT 1); CREATE TABLE item_tags (item_id TEXT NOT NULL REFERENCES items(id) ON DELETE CASCADE, tag_id TEXT NOT NULL REFERENCES tags(id) ON DELETE CASCADE, created_at TEXT NOT NULL, PRIMARY KEY (item_id, tag_id)); CREATE INDEX idx_items_status_updated_at ON items(status, updated_at DESC); CREATE INDEX idx_items_category_id ON items(category_id); CREATE INDEX idx_items_due_at ON items(due_at); CREATE INDEX idx_item_tags_tag_id ON item_tags(tag_id);");
			let t = (/* @__PURE__ */ new Date()).toISOString(), n = e.prepare("INSERT OR IGNORE INTO categories (id, name, color, sort_order, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)");
			n.run("4e5435f8-f980-4e12-86cc-62a529497591", "工作", "#3978f6", 1, t, t), n.run("f678ef0b-4d66-4e86-9f18-50a340b6b0ee", "学习", "#4fc18f", 2, t, t), n.run("36cad037-64be-4ea6-a7c5-68bc3fb2bfad", "生活", "#f4a700", 3, t, t);
		}
	},
	{
		version: 3,
		description: "创建提醒规则与提醒实例表",
		migrate(e) {
			e.exec("CREATE TABLE reminder_rules (id TEXT PRIMARY KEY, item_id TEXT NOT NULL REFERENCES items(id) ON DELETE CASCADE, kind TEXT NOT NULL CHECK(kind IN ('once', 'recurring')), timezone TEXT NOT NULL, scheduled_at TEXT, recurrence_json TEXT, status TEXT NOT NULL CHECK(status IN ('active', 'paused', 'cancelled', 'completed')), source_text TEXT, parse_snapshot TEXT, next_trigger_at TEXT, created_at TEXT NOT NULL, updated_at TEXT NOT NULL); CREATE TABLE reminder_instances (id TEXT PRIMARY KEY, rule_id TEXT NOT NULL REFERENCES reminder_rules(id) ON DELETE CASCADE, item_id TEXT NOT NULL REFERENCES items(id) ON DELETE CASCADE, trigger_at TEXT NOT NULL, status TEXT NOT NULL CHECK(status IN ('scheduled', 'fired', 'completed', 'dismissed', 'snoozed', 'cancelled', 'missed')), fired_at TEXT, handled_at TEXT, snoozed_from_id TEXT, notification_key TEXT NOT NULL UNIQUE, created_at TEXT NOT NULL, updated_at TEXT NOT NULL); CREATE INDEX idx_reminder_instances_schedule ON reminder_instances(status, trigger_at); CREATE INDEX idx_reminder_rules_item ON reminder_rules(item_id);");
		}
	}
], te = e(import.meta.url)("better-sqlite3"), ne = class {
	database;
	databasePath = "";
	initialize(e) {
		let t = f.join(e, "database");
		return d(t, { recursive: !0 }), this.databasePath = f.join(t, "desktop-workspace.db"), this.database = new te(this.databasePath), this.database.pragma("journal_mode = WAL"), this.database.pragma("foreign_keys = ON"), this.database.pragma("busy_timeout = 5000"), this.runMigrations(), this.database.prepare("SELECT 1").get(), {
			path: this.databasePath,
			schemaVersion: this.getSchemaVersion()
		};
	}
	getConnection() {
		if (!this.database) throw Error("数据库尚未初始化");
		return this.database;
	}
	getHealth() {
		return {
			path: this.databasePath,
			schemaVersion: this.getSchemaVersion()
		};
	}
	close() {
		this.database?.close(), this.database = void 0;
	}
	runMigrations() {
		let e = this.getConnection();
		e.exec("\n      CREATE TABLE IF NOT EXISTS app_migrations (\n        version INTEGER PRIMARY KEY,\n        description TEXT NOT NULL,\n        applied_at TEXT NOT NULL\n      );\n    ");
		let t = new Set(e.prepare("SELECT version FROM app_migrations").all().map((e) => Number(e.version)));
		for (let n of ee) t.has(n.version) || e.transaction(() => {
			n.migrate(e), e.prepare("INSERT INTO app_migrations (version, description, applied_at) VALUES (?, ?, ?)").run(n.version, n.description, (/* @__PURE__ */ new Date()).toISOString());
		})();
	}
	getSchemaVersion() {
		return this.database ? this.database.prepare("SELECT COALESCE(MAX(version), 0) AS version FROM app_migrations").get().version : 0;
	}
}, re;
function h(e, t, n) {
	function r(n, r) {
		if (n._zod || Object.defineProperty(n, "_zod", {
			value: {
				def: r,
				constr: o,
				traits: /* @__PURE__ */ new Set()
			},
			enumerable: !1
		}), n._zod.traits.has(e)) return;
		n._zod.traits.add(e), t(n, r);
		let i = o.prototype, a = Object.keys(i);
		for (let e = 0; e < a.length; e++) {
			let t = a[e];
			t in n || (n[t] = i[t].bind(n));
		}
	}
	let i = n?.Parent ?? Object;
	class a extends i {}
	Object.defineProperty(a, "name", { value: e });
	function o(e) {
		var t;
		let i = n?.Parent ? new a() : this;
		r(i, e), (t = i._zod).deferred ?? (t.deferred = []);
		for (let e of i._zod.deferred) e();
		return i;
	}
	return Object.defineProperty(o, "init", { value: r }), Object.defineProperty(o, Symbol.hasInstance, { value: (t) => n?.Parent && t instanceof n.Parent ? !0 : t?._zod?.traits?.has(e) }), Object.defineProperty(o, "name", { value: e }), o;
}
var g = class extends Error {
	constructor() {
		super("Encountered Promise during synchronous parse. Use .parseAsync() instead.");
	}
}, ie = class extends Error {
	constructor(e) {
		super(`Encountered unidirectional transform during encode: ${e}`), this.name = "ZodEncodeError";
	}
};
(re = globalThis).__zod_globalConfig ?? (re.__zod_globalConfig = {});
var ae = globalThis.__zod_globalConfig;
function _(e) {
	return e && Object.assign(ae, e), ae;
}
//#endregion
//#region node_modules/.pnpm/zod@4.4.3/node_modules/zod/v4/core/util.js
function oe(e) {
	let t = Object.values(e).filter((e) => typeof e == "number");
	return Object.entries(e).filter(([e, n]) => t.indexOf(+e) === -1).map(([e, t]) => t);
}
function se(e, t) {
	return typeof t == "bigint" ? t.toString() : t;
}
function ce(e) {
	return { get value() {
		{
			let t = e();
			return Object.defineProperty(this, "value", { value: t }), t;
		}
		throw Error("cached value already set");
	} };
}
function le(e) {
	return e == null;
}
function ue(e) {
	let t = +!!e.startsWith("^"), n = e.endsWith("$") ? e.length - 1 : e.length;
	return e.slice(t, n);
}
function de(e, t) {
	let n = e / t, r = Math.round(n), i = 2 ** -52 * Math.max(Math.abs(n), 1);
	return Math.abs(n - r) < i ? 0 : n - r;
}
var fe = /* @__PURE__*/ Symbol("evaluating");
function v(e, t, n) {
	let r;
	Object.defineProperty(e, t, {
		get() {
			if (r !== fe) return r === void 0 && (r = fe, r = n()), r;
		},
		set(n) {
			Object.defineProperty(e, t, { value: n });
		},
		configurable: !0
	});
}
function y(e, t, n) {
	Object.defineProperty(e, t, {
		value: n,
		writable: !0,
		enumerable: !0,
		configurable: !0
	});
}
function b(...e) {
	let t = {};
	for (let n of e) {
		let e = Object.getOwnPropertyDescriptors(n);
		Object.assign(t, e);
	}
	return Object.defineProperties({}, t);
}
function pe(e) {
	return JSON.stringify(e);
}
function me(e) {
	return e.toLowerCase().trim().replace(/[^\w\s-]/g, "").replace(/[\s_-]+/g, "-").replace(/^-+|-+$/g, "");
}
var he = "captureStackTrace" in Error ? Error.captureStackTrace : (...e) => {};
function x(e) {
	return typeof e == "object" && !!e && !Array.isArray(e);
}
var ge = /* @__PURE__*/ ce(() => {
	if (ae.jitless || typeof navigator < "u" && navigator?.userAgent?.includes("Cloudflare")) return !1;
	try {
		return Function(""), !0;
	} catch {
		return !1;
	}
});
function S(e) {
	if (x(e) === !1) return !1;
	let t = e.constructor;
	if (t === void 0 || typeof t != "function") return !0;
	let n = t.prototype;
	return !(x(n) === !1 || Object.prototype.hasOwnProperty.call(n, "isPrototypeOf") === !1);
}
function _e(e) {
	return S(e) ? { ...e } : Array.isArray(e) ? [...e] : e instanceof Map ? new Map(e) : e instanceof Set ? new Set(e) : e;
}
var ve = /* @__PURE__*/ new Set([
	"string",
	"number",
	"symbol"
]);
function ye(e) {
	return e.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
function C(e, t, n) {
	let r = new e._zod.constr(t ?? e._zod.def);
	return (!t || n?.parent) && (r._zod.parent = e), r;
}
function w(e) {
	let t = e;
	if (!t) return {};
	if (typeof t == "string") return { error: () => t };
	if (t?.message !== void 0) {
		if (t?.error !== void 0) throw Error("Cannot specify both `message` and `error` params");
		t.error = t.message;
	}
	return delete t.message, typeof t.error == "string" ? {
		...t,
		error: () => t.error
	} : t;
}
function be(e) {
	return Object.keys(e).filter((t) => e[t]._zod.optin === "optional" && e[t]._zod.optout === "optional");
}
var xe = {
	safeint: [-(2 ** 53 - 1), 2 ** 53 - 1],
	int32: [-2147483648, 2147483647],
	uint32: [0, 4294967295],
	float32: [-34028234663852886e22, 34028234663852886e22],
	float64: [-Number.MAX_VALUE, Number.MAX_VALUE]
};
function Se(e, t) {
	let n = e._zod.def, r = n.checks;
	if (r && r.length > 0) throw Error(".pick() cannot be used on object schemas containing refinements");
	return C(e, b(e._zod.def, {
		get shape() {
			let e = {};
			for (let r in t) {
				if (!(r in n.shape)) throw Error(`Unrecognized key: "${r}"`);
				t[r] && (e[r] = n.shape[r]);
			}
			return y(this, "shape", e), e;
		},
		checks: []
	}));
}
function Ce(e, t) {
	let n = e._zod.def, r = n.checks;
	if (r && r.length > 0) throw Error(".omit() cannot be used on object schemas containing refinements");
	return C(e, b(e._zod.def, {
		get shape() {
			let r = { ...e._zod.def.shape };
			for (let e in t) {
				if (!(e in n.shape)) throw Error(`Unrecognized key: "${e}"`);
				t[e] && delete r[e];
			}
			return y(this, "shape", r), r;
		},
		checks: []
	}));
}
function we(e, t) {
	if (!S(t)) throw Error("Invalid input to extend: expected a plain object");
	let n = e._zod.def.checks;
	if (n && n.length > 0) {
		let n = e._zod.def.shape;
		for (let e in t) if (Object.getOwnPropertyDescriptor(n, e) !== void 0) throw Error("Cannot overwrite keys on object schemas containing refinements. Use `.safeExtend()` instead.");
	}
	return C(e, b(e._zod.def, { get shape() {
		let n = {
			...e._zod.def.shape,
			...t
		};
		return y(this, "shape", n), n;
	} }));
}
function Te(e, t) {
	if (!S(t)) throw Error("Invalid input to safeExtend: expected a plain object");
	return C(e, b(e._zod.def, { get shape() {
		let n = {
			...e._zod.def.shape,
			...t
		};
		return y(this, "shape", n), n;
	} }));
}
function Ee(e, t) {
	if (e._zod.def.checks?.length) throw Error(".merge() cannot be used on object schemas containing refinements. Use .safeExtend() instead.");
	return C(e, b(e._zod.def, {
		get shape() {
			let n = {
				...e._zod.def.shape,
				...t._zod.def.shape
			};
			return y(this, "shape", n), n;
		},
		get catchall() {
			return t._zod.def.catchall;
		},
		checks: t._zod.def.checks ?? []
	}));
}
function De(e, t, n) {
	let r = t._zod.def.checks;
	if (r && r.length > 0) throw Error(".partial() cannot be used on object schemas containing refinements");
	return C(t, b(t._zod.def, {
		get shape() {
			let r = t._zod.def.shape, i = { ...r };
			if (n) for (let t in n) {
				if (!(t in r)) throw Error(`Unrecognized key: "${t}"`);
				n[t] && (i[t] = e ? new e({
					type: "optional",
					innerType: r[t]
				}) : r[t]);
			}
			else for (let t in r) i[t] = e ? new e({
				type: "optional",
				innerType: r[t]
			}) : r[t];
			return y(this, "shape", i), i;
		},
		checks: []
	}));
}
function Oe(e, t, n) {
	return C(t, b(t._zod.def, { get shape() {
		let r = t._zod.def.shape, i = { ...r };
		if (n) for (let t in n) {
			if (!(t in i)) throw Error(`Unrecognized key: "${t}"`);
			n[t] && (i[t] = new e({
				type: "nonoptional",
				innerType: r[t]
			}));
		}
		else for (let t in r) i[t] = new e({
			type: "nonoptional",
			innerType: r[t]
		});
		return y(this, "shape", i), i;
	} }));
}
function T(e, t = 0) {
	if (e.aborted === !0) return !0;
	for (let n = t; n < e.issues.length; n++) if (e.issues[n]?.continue !== !0) return !0;
	return !1;
}
function ke(e, t = 0) {
	if (e.aborted === !0) return !0;
	for (let n = t; n < e.issues.length; n++) if (e.issues[n]?.continue === !1) return !0;
	return !1;
}
function Ae(e, t) {
	return t.map((t) => {
		var n;
		return (n = t).path ?? (n.path = []), t.path.unshift(e), t;
	});
}
function E(e) {
	return typeof e == "string" ? e : e?.message;
}
function D(e, t, n) {
	let r = e.message ? e.message : E(e.inst?._zod.def?.error?.(e)) ?? E(t?.error?.(e)) ?? E(n.customError?.(e)) ?? E(n.localeError?.(e)) ?? "Invalid input", { inst: i, continue: a, input: o, ...s } = e;
	return s.path ??= [], s.message = r, t?.reportInput && (s.input = o), s;
}
function je(e) {
	return Array.isArray(e) ? "array" : typeof e == "string" ? "string" : "unknown";
}
function O(...e) {
	let [t, n, r] = e;
	return typeof t == "string" ? {
		message: t,
		code: "custom",
		input: n,
		inst: r
	} : { ...t };
}
//#endregion
//#region node_modules/.pnpm/zod@4.4.3/node_modules/zod/v4/core/errors.js
var Me = (e, t) => {
	e.name = "$ZodError", Object.defineProperty(e, "_zod", {
		value: e._zod,
		enumerable: !1
	}), Object.defineProperty(e, "issues", {
		value: t,
		enumerable: !1
	}), e.message = JSON.stringify(t, se, 2), Object.defineProperty(e, "toString", {
		value: () => e.message,
		enumerable: !1
	});
}, Ne = h("$ZodError", Me), Pe = h("$ZodError", Me, { Parent: Error });
function Fe(e, t = (e) => e.message) {
	let n = {}, r = [];
	for (let i of e.issues) i.path.length > 0 ? (n[i.path[0]] = n[i.path[0]] || [], n[i.path[0]].push(t(i))) : r.push(t(i));
	return {
		formErrors: r,
		fieldErrors: n
	};
}
function Ie(e, t = (e) => e.message) {
	let n = { _errors: [] }, r = (e, i = []) => {
		for (let a of e.issues) if (a.code === "invalid_union" && a.errors.length) a.errors.map((e) => r({ issues: e }, [...i, ...a.path]));
		else if (a.code === "invalid_key") r({ issues: a.issues }, [...i, ...a.path]);
		else if (a.code === "invalid_element") r({ issues: a.issues }, [...i, ...a.path]);
		else {
			let e = [...i, ...a.path];
			if (e.length === 0) n._errors.push(t(a));
			else {
				let r = n, i = 0;
				for (; i < e.length;) {
					let n = e[i];
					i === e.length - 1 ? (r[n] = r[n] || { _errors: [] }, r[n]._errors.push(t(a))) : r[n] = r[n] || { _errors: [] }, r = r[n], i++;
				}
			}
		}
	};
	return r(e), n;
}
//#endregion
//#region node_modules/.pnpm/zod@4.4.3/node_modules/zod/v4/core/parse.js
var Le = (e) => (t, n, r, i) => {
	let a = r ? {
		...r,
		async: !1
	} : { async: !1 }, o = t._zod.run({
		value: n,
		issues: []
	}, a);
	if (o instanceof Promise) throw new g();
	if (o.issues.length) {
		let t = new ((i?.Err) ?? e)(o.issues.map((e) => D(e, a, _())));
		throw he(t, i?.callee), t;
	}
	return o.value;
}, Re = (e) => async (t, n, r, i) => {
	let a = r ? {
		...r,
		async: !0
	} : { async: !0 }, o = t._zod.run({
		value: n,
		issues: []
	}, a);
	if (o instanceof Promise && (o = await o), o.issues.length) {
		let t = new ((i?.Err) ?? e)(o.issues.map((e) => D(e, a, _())));
		throw he(t, i?.callee), t;
	}
	return o.value;
}, k = (e) => (t, n, r) => {
	let i = r ? {
		...r,
		async: !1
	} : { async: !1 }, a = t._zod.run({
		value: n,
		issues: []
	}, i);
	if (a instanceof Promise) throw new g();
	return a.issues.length ? {
		success: !1,
		error: new (e ?? Ne)(a.issues.map((e) => D(e, i, _())))
	} : {
		success: !0,
		data: a.value
	};
}, ze = /* @__PURE__*/ k(Pe), A = (e) => async (t, n, r) => {
	let i = r ? {
		...r,
		async: !0
	} : { async: !0 }, a = t._zod.run({
		value: n,
		issues: []
	}, i);
	return a instanceof Promise && (a = await a), a.issues.length ? {
		success: !1,
		error: new e(a.issues.map((e) => D(e, i, _())))
	} : {
		success: !0,
		data: a.value
	};
}, Be = /* @__PURE__*/ A(Pe), Ve = (e) => (t, n, r) => {
	let i = r ? {
		...r,
		direction: "backward"
	} : { direction: "backward" };
	return Le(e)(t, n, i);
}, He = (e) => (t, n, r) => Le(e)(t, n, r), Ue = (e) => async (t, n, r) => {
	let i = r ? {
		...r,
		direction: "backward"
	} : { direction: "backward" };
	return Re(e)(t, n, i);
}, We = (e) => async (t, n, r) => Re(e)(t, n, r), Ge = (e) => (t, n, r) => {
	let i = r ? {
		...r,
		direction: "backward"
	} : { direction: "backward" };
	return k(e)(t, n, i);
}, Ke = (e) => (t, n, r) => k(e)(t, n, r), qe = (e) => async (t, n, r) => {
	let i = r ? {
		...r,
		direction: "backward"
	} : { direction: "backward" };
	return A(e)(t, n, i);
}, Je = (e) => async (t, n, r) => A(e)(t, n, r), Ye = /^[cC][0-9a-z]{6,}$/, Xe = /^[0-9a-z]+$/, Ze = /^[0-9A-HJKMNP-TV-Za-hjkmnp-tv-z]{26}$/, Qe = /^[0-9a-vA-V]{20}$/, $e = /^[A-Za-z0-9]{27}$/, et = /^[a-zA-Z0-9_-]{21}$/, tt = /^P(?:(\d+W)|(?!.*W)(?=\d|T\d)(\d+Y)?(\d+M)?(\d+D)?(T(?=\d)(\d+H)?(\d+M)?(\d+([.,]\d+)?S)?)?)$/, nt = /^([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12})$/, rt = (e) => e ? RegExp(`^([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-${e}[0-9a-fA-F]{3}-[89abAB][0-9a-fA-F]{3}-[0-9a-fA-F]{12})$`) : /^([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[1-8][0-9a-fA-F]{3}-[89abAB][0-9a-fA-F]{3}-[0-9a-fA-F]{12}|00000000-0000-0000-0000-000000000000|ffffffff-ffff-ffff-ffff-ffffffffffff)$/, it = /^(?!\.)(?!.*\.\.)([A-Za-z0-9_'+\-\.]*)[A-Za-z0-9_+-]@([A-Za-z0-9][A-Za-z0-9\-]*\.)+[A-Za-z]{2,}$/, at = "^(\\p{Extended_Pictographic}|\\p{Emoji_Component})+$";
function ot() {
	return new RegExp(at, "u");
}
var st = /^(?:(?:25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])\.){3}(?:25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])$/, ct = /^(([0-9a-fA-F]{1,4}:){7}[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,7}:|([0-9a-fA-F]{1,4}:){1,6}:[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,5}(:[0-9a-fA-F]{1,4}){1,2}|([0-9a-fA-F]{1,4}:){1,4}(:[0-9a-fA-F]{1,4}){1,3}|([0-9a-fA-F]{1,4}:){1,3}(:[0-9a-fA-F]{1,4}){1,4}|([0-9a-fA-F]{1,4}:){1,2}(:[0-9a-fA-F]{1,4}){1,5}|[0-9a-fA-F]{1,4}:((:[0-9a-fA-F]{1,4}){1,6})|:((:[0-9a-fA-F]{1,4}){1,7}|:))$/, lt = /^((25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])\.){3}(25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])\/([0-9]|[1-2][0-9]|3[0-2])$/, ut = /^(([0-9a-fA-F]{1,4}:){7}[0-9a-fA-F]{1,4}|::|([0-9a-fA-F]{1,4})?::([0-9a-fA-F]{1,4}:?){0,6})\/(12[0-8]|1[01][0-9]|[1-9]?[0-9])$/, dt = /^$|^(?:[0-9a-zA-Z+/]{4})*(?:(?:[0-9a-zA-Z+/]{2}==)|(?:[0-9a-zA-Z+/]{3}=))?$/, ft = /^[A-Za-z0-9_-]*$/, pt = /^https?$/, mt = /^\+[1-9]\d{6,14}$/, ht = "(?:(?:\\d\\d[2468][048]|\\d\\d[13579][26]|\\d\\d0[48]|[02468][048]00|[13579][26]00)-02-29|\\d{4}-(?:(?:0[13578]|1[02])-(?:0[1-9]|[12]\\d|3[01])|(?:0[469]|11)-(?:0[1-9]|[12]\\d|30)|(?:02)-(?:0[1-9]|1\\d|2[0-8])))", gt = /*@__PURE__*/ RegExp(`^${ht}$`);
function _t(e) {
	let t = "(?:[01]\\d|2[0-3]):[0-5]\\d";
	return typeof e.precision == "number" ? e.precision === -1 ? `${t}` : e.precision === 0 ? `${t}:[0-5]\\d` : `${t}:[0-5]\\d\\.\\d{${e.precision}}` : `${t}(?::[0-5]\\d(?:\\.\\d+)?)?`;
}
function vt(e) {
	return RegExp(`^${_t(e)}$`);
}
function yt(e) {
	let t = _t({ precision: e.precision }), n = ["Z"];
	e.local && n.push(""), e.offset && n.push("([+-](?:[01]\\d|2[0-3]):[0-5]\\d)");
	let r = `${t}(?:${n.join("|")})`;
	return RegExp(`^${ht}T(?:${r})$`);
}
var bt = (e) => {
	let t = e ? `[\\s\\S]{${e?.minimum ?? 0},${e?.maximum ?? ""}}` : "[\\s\\S]*";
	return RegExp(`^${t}$`);
}, xt = /^-?\d+$/, St = /^-?\d+(?:\.\d+)?$/, Ct = /^(?:true|false)$/i, wt = /^[^A-Z]*$/, Tt = /^[^a-z]*$/, j = /*@__PURE__*/ h("$ZodCheck", (e, t) => {
	var n;
	e._zod ??= {}, e._zod.def = t, (n = e._zod).onattach ?? (n.onattach = []);
}), Et = {
	number: "number",
	bigint: "bigint",
	object: "date"
}, Dt = /*@__PURE__*/ h("$ZodCheckLessThan", (e, t) => {
	j.init(e, t);
	let n = Et[typeof t.value];
	e._zod.onattach.push((e) => {
		let n = e._zod.bag, r = (t.inclusive ? n.maximum : n.exclusiveMaximum) ?? Infinity;
		t.value < r && (t.inclusive ? n.maximum = t.value : n.exclusiveMaximum = t.value);
	}), e._zod.check = (r) => {
		(t.inclusive ? r.value <= t.value : r.value < t.value) || r.issues.push({
			origin: n,
			code: "too_big",
			maximum: typeof t.value == "object" ? t.value.getTime() : t.value,
			input: r.value,
			inclusive: t.inclusive,
			inst: e,
			continue: !t.abort
		});
	};
}), Ot = /*@__PURE__*/ h("$ZodCheckGreaterThan", (e, t) => {
	j.init(e, t);
	let n = Et[typeof t.value];
	e._zod.onattach.push((e) => {
		let n = e._zod.bag, r = (t.inclusive ? n.minimum : n.exclusiveMinimum) ?? -Infinity;
		t.value > r && (t.inclusive ? n.minimum = t.value : n.exclusiveMinimum = t.value);
	}), e._zod.check = (r) => {
		(t.inclusive ? r.value >= t.value : r.value > t.value) || r.issues.push({
			origin: n,
			code: "too_small",
			minimum: typeof t.value == "object" ? t.value.getTime() : t.value,
			input: r.value,
			inclusive: t.inclusive,
			inst: e,
			continue: !t.abort
		});
	};
}), kt = /*@__PURE__*/ h("$ZodCheckMultipleOf", (e, t) => {
	j.init(e, t), e._zod.onattach.push((e) => {
		var n;
		(n = e._zod.bag).multipleOf ?? (n.multipleOf = t.value);
	}), e._zod.check = (n) => {
		if (typeof n.value != typeof t.value) throw Error("Cannot mix number and bigint in multiple_of check.");
		(typeof n.value == "bigint" ? n.value % t.value === BigInt(0) : de(n.value, t.value) === 0) || n.issues.push({
			origin: typeof n.value,
			code: "not_multiple_of",
			divisor: t.value,
			input: n.value,
			inst: e,
			continue: !t.abort
		});
	};
}), At = /*@__PURE__*/ h("$ZodCheckNumberFormat", (e, t) => {
	j.init(e, t), t.format = t.format || "float64";
	let n = t.format?.includes("int"), r = n ? "int" : "number", [i, a] = xe[t.format];
	e._zod.onattach.push((e) => {
		let r = e._zod.bag;
		r.format = t.format, r.minimum = i, r.maximum = a, n && (r.pattern = xt);
	}), e._zod.check = (o) => {
		let s = o.value;
		if (n) {
			if (!Number.isInteger(s)) {
				o.issues.push({
					expected: r,
					format: t.format,
					code: "invalid_type",
					continue: !1,
					input: s,
					inst: e
				});
				return;
			}
			if (!Number.isSafeInteger(s)) {
				s > 0 ? o.issues.push({
					input: s,
					code: "too_big",
					maximum: 2 ** 53 - 1,
					note: "Integers must be within the safe integer range.",
					inst: e,
					origin: r,
					inclusive: !0,
					continue: !t.abort
				}) : o.issues.push({
					input: s,
					code: "too_small",
					minimum: -(2 ** 53 - 1),
					note: "Integers must be within the safe integer range.",
					inst: e,
					origin: r,
					inclusive: !0,
					continue: !t.abort
				});
				return;
			}
		}
		s < i && o.issues.push({
			origin: "number",
			input: s,
			code: "too_small",
			minimum: i,
			inclusive: !0,
			inst: e,
			continue: !t.abort
		}), s > a && o.issues.push({
			origin: "number",
			input: s,
			code: "too_big",
			maximum: a,
			inclusive: !0,
			inst: e,
			continue: !t.abort
		});
	};
}), jt = /*@__PURE__*/ h("$ZodCheckMaxLength", (e, t) => {
	var n;
	j.init(e, t), (n = e._zod.def).when ?? (n.when = (e) => {
		let t = e.value;
		return !le(t) && t.length !== void 0;
	}), e._zod.onattach.push((e) => {
		let n = e._zod.bag.maximum ?? Infinity;
		t.maximum < n && (e._zod.bag.maximum = t.maximum);
	}), e._zod.check = (n) => {
		let r = n.value;
		if (r.length <= t.maximum) return;
		let i = je(r);
		n.issues.push({
			origin: i,
			code: "too_big",
			maximum: t.maximum,
			inclusive: !0,
			input: r,
			inst: e,
			continue: !t.abort
		});
	};
}), Mt = /*@__PURE__*/ h("$ZodCheckMinLength", (e, t) => {
	var n;
	j.init(e, t), (n = e._zod.def).when ?? (n.when = (e) => {
		let t = e.value;
		return !le(t) && t.length !== void 0;
	}), e._zod.onattach.push((e) => {
		let n = e._zod.bag.minimum ?? -Infinity;
		t.minimum > n && (e._zod.bag.minimum = t.minimum);
	}), e._zod.check = (n) => {
		let r = n.value;
		if (r.length >= t.minimum) return;
		let i = je(r);
		n.issues.push({
			origin: i,
			code: "too_small",
			minimum: t.minimum,
			inclusive: !0,
			input: r,
			inst: e,
			continue: !t.abort
		});
	};
}), Nt = /*@__PURE__*/ h("$ZodCheckLengthEquals", (e, t) => {
	var n;
	j.init(e, t), (n = e._zod.def).when ?? (n.when = (e) => {
		let t = e.value;
		return !le(t) && t.length !== void 0;
	}), e._zod.onattach.push((e) => {
		let n = e._zod.bag;
		n.minimum = t.length, n.maximum = t.length, n.length = t.length;
	}), e._zod.check = (n) => {
		let r = n.value, i = r.length;
		if (i === t.length) return;
		let a = je(r), o = i > t.length;
		n.issues.push({
			origin: a,
			...o ? {
				code: "too_big",
				maximum: t.length
			} : {
				code: "too_small",
				minimum: t.length
			},
			inclusive: !0,
			exact: !0,
			input: n.value,
			inst: e,
			continue: !t.abort
		});
	};
}), Pt = /*@__PURE__*/ h("$ZodCheckStringFormat", (e, t) => {
	var n, r;
	j.init(e, t), e._zod.onattach.push((e) => {
		let n = e._zod.bag;
		n.format = t.format, t.pattern && (n.patterns ??= /* @__PURE__ */ new Set(), n.patterns.add(t.pattern));
	}), t.pattern ? (n = e._zod).check ?? (n.check = (n) => {
		t.pattern.lastIndex = 0, !t.pattern.test(n.value) && n.issues.push({
			origin: "string",
			code: "invalid_format",
			format: t.format,
			input: n.value,
			...t.pattern ? { pattern: t.pattern.toString() } : {},
			inst: e,
			continue: !t.abort
		});
	}) : (r = e._zod).check ?? (r.check = () => {});
}), Ft = /*@__PURE__*/ h("$ZodCheckRegex", (e, t) => {
	Pt.init(e, t), e._zod.check = (n) => {
		t.pattern.lastIndex = 0, !t.pattern.test(n.value) && n.issues.push({
			origin: "string",
			code: "invalid_format",
			format: "regex",
			input: n.value,
			pattern: t.pattern.toString(),
			inst: e,
			continue: !t.abort
		});
	};
}), It = /*@__PURE__*/ h("$ZodCheckLowerCase", (e, t) => {
	t.pattern ??= wt, Pt.init(e, t);
}), Lt = /*@__PURE__*/ h("$ZodCheckUpperCase", (e, t) => {
	t.pattern ??= Tt, Pt.init(e, t);
}), Rt = /*@__PURE__*/ h("$ZodCheckIncludes", (e, t) => {
	j.init(e, t);
	let n = ye(t.includes), r = new RegExp(typeof t.position == "number" ? `^.{${t.position}}${n}` : n);
	t.pattern = r, e._zod.onattach.push((e) => {
		let t = e._zod.bag;
		t.patterns ??= /* @__PURE__ */ new Set(), t.patterns.add(r);
	}), e._zod.check = (n) => {
		n.value.includes(t.includes, t.position) || n.issues.push({
			origin: "string",
			code: "invalid_format",
			format: "includes",
			includes: t.includes,
			input: n.value,
			inst: e,
			continue: !t.abort
		});
	};
}), zt = /*@__PURE__*/ h("$ZodCheckStartsWith", (e, t) => {
	j.init(e, t);
	let n = RegExp(`^${ye(t.prefix)}.*`);
	t.pattern ??= n, e._zod.onattach.push((e) => {
		let t = e._zod.bag;
		t.patterns ??= /* @__PURE__ */ new Set(), t.patterns.add(n);
	}), e._zod.check = (n) => {
		n.value.startsWith(t.prefix) || n.issues.push({
			origin: "string",
			code: "invalid_format",
			format: "starts_with",
			prefix: t.prefix,
			input: n.value,
			inst: e,
			continue: !t.abort
		});
	};
}), Bt = /*@__PURE__*/ h("$ZodCheckEndsWith", (e, t) => {
	j.init(e, t);
	let n = RegExp(`.*${ye(t.suffix)}$`);
	t.pattern ??= n, e._zod.onattach.push((e) => {
		let t = e._zod.bag;
		t.patterns ??= /* @__PURE__ */ new Set(), t.patterns.add(n);
	}), e._zod.check = (n) => {
		n.value.endsWith(t.suffix) || n.issues.push({
			origin: "string",
			code: "invalid_format",
			format: "ends_with",
			suffix: t.suffix,
			input: n.value,
			inst: e,
			continue: !t.abort
		});
	};
}), Vt = /*@__PURE__*/ h("$ZodCheckOverwrite", (e, t) => {
	j.init(e, t), e._zod.check = (e) => {
		e.value = t.tx(e.value);
	};
}), Ht = class {
	constructor(e = []) {
		this.content = [], this.indent = 0, this && (this.args = e);
	}
	indented(e) {
		this.indent += 1, e(this), --this.indent;
	}
	write(e) {
		if (typeof e == "function") {
			e(this, { execution: "sync" }), e(this, { execution: "async" });
			return;
		}
		let t = e.split("\n").filter((e) => e), n = Math.min(...t.map((e) => e.length - e.trimStart().length)), r = t.map((e) => e.slice(n)).map((e) => " ".repeat(this.indent * 2) + e);
		for (let e of r) this.content.push(e);
	}
	compile() {
		let e = Function, t = this?.args, n = [...(this?.content ?? [""]).map((e) => `  ${e}`)];
		return new e(...t, n.join("\n"));
	}
}, Ut = {
	major: 4,
	minor: 4,
	patch: 3
}, M = /*@__PURE__*/ h("$ZodType", (e, t) => {
	var n;
	e ??= {}, e._zod.def = t, e._zod.bag = e._zod.bag || {}, e._zod.version = Ut;
	let r = [...e._zod.def.checks ?? []];
	e._zod.traits.has("$ZodCheck") && r.unshift(e);
	for (let t of r) for (let n of t._zod.onattach) n(e);
	if (r.length === 0) (n = e._zod).deferred ?? (n.deferred = []), e._zod.deferred?.push(() => {
		e._zod.run = e._zod.parse;
	});
	else {
		let t = (e, t, n) => {
			let r = T(e), i;
			for (let a of t) {
				if (a._zod.def.when) {
					if (ke(e) || !a._zod.def.when(e)) continue;
				} else if (r) continue;
				let t = e.issues.length, o = a._zod.check(e);
				if (o instanceof Promise && n?.async === !1) throw new g();
				if (i || o instanceof Promise) i = (i ?? Promise.resolve()).then(async () => {
					await o, e.issues.length !== t && (r ||= T(e, t));
				});
				else {
					if (e.issues.length === t) continue;
					r ||= T(e, t);
				}
			}
			return i ? i.then(() => e) : e;
		}, n = (n, i, a) => {
			if (T(n)) return n.aborted = !0, n;
			let o = t(i, r, a);
			if (o instanceof Promise) {
				if (a.async === !1) throw new g();
				return o.then((t) => e._zod.parse(t, a));
			}
			return e._zod.parse(o, a);
		};
		e._zod.run = (i, a) => {
			if (a.skipChecks) return e._zod.parse(i, a);
			if (a.direction === "backward") {
				let t = e._zod.parse({
					value: i.value,
					issues: []
				}, {
					...a,
					skipChecks: !0
				});
				return t instanceof Promise ? t.then((e) => n(e, i, a)) : n(t, i, a);
			}
			let o = e._zod.parse(i, a);
			if (o instanceof Promise) {
				if (a.async === !1) throw new g();
				return o.then((e) => t(e, r, a));
			}
			return t(o, r, a);
		};
	}
	v(e, "~standard", () => ({
		validate: (t) => {
			try {
				let n = ze(e, t);
				return n.success ? { value: n.data } : { issues: n.error?.issues };
			} catch {
				return Be(e, t).then((e) => e.success ? { value: e.data } : { issues: e.error?.issues });
			}
		},
		vendor: "zod",
		version: 1
	}));
}), Wt = /*@__PURE__*/ h("$ZodString", (e, t) => {
	M.init(e, t), e._zod.pattern = [...e?._zod.bag?.patterns ?? []].pop() ?? bt(e._zod.bag), e._zod.parse = (n, r) => {
		if (t.coerce) try {
			n.value = String(n.value);
		} catch {}
		return typeof n.value == "string" || n.issues.push({
			expected: "string",
			code: "invalid_type",
			input: n.value,
			inst: e
		}), n;
	};
}), N = /*@__PURE__*/ h("$ZodStringFormat", (e, t) => {
	Pt.init(e, t), Wt.init(e, t);
}), Gt = /*@__PURE__*/ h("$ZodGUID", (e, t) => {
	t.pattern ??= nt, N.init(e, t);
}), Kt = /*@__PURE__*/ h("$ZodUUID", (e, t) => {
	if (t.version) {
		let e = {
			v1: 1,
			v2: 2,
			v3: 3,
			v4: 4,
			v5: 5,
			v6: 6,
			v7: 7,
			v8: 8
		}[t.version];
		if (e === void 0) throw Error(`Invalid UUID version: "${t.version}"`);
		t.pattern ??= rt(e);
	} else t.pattern ??= rt();
	N.init(e, t);
}), qt = /*@__PURE__*/ h("$ZodEmail", (e, t) => {
	t.pattern ??= it, N.init(e, t);
}), Jt = /*@__PURE__*/ h("$ZodURL", (e, t) => {
	N.init(e, t), e._zod.check = (n) => {
		try {
			let r = n.value.trim();
			if (!t.normalize && t.protocol?.source === pt.source && !/^https?:\/\//i.test(r)) {
				n.issues.push({
					code: "invalid_format",
					format: "url",
					note: "Invalid URL format",
					input: n.value,
					inst: e,
					continue: !t.abort
				});
				return;
			}
			let i = new URL(r);
			t.hostname && (t.hostname.lastIndex = 0, t.hostname.test(i.hostname) || n.issues.push({
				code: "invalid_format",
				format: "url",
				note: "Invalid hostname",
				pattern: t.hostname.source,
				input: n.value,
				inst: e,
				continue: !t.abort
			})), t.protocol && (t.protocol.lastIndex = 0, t.protocol.test(i.protocol.endsWith(":") ? i.protocol.slice(0, -1) : i.protocol) || n.issues.push({
				code: "invalid_format",
				format: "url",
				note: "Invalid protocol",
				pattern: t.protocol.source,
				input: n.value,
				inst: e,
				continue: !t.abort
			})), t.normalize ? n.value = i.href : n.value = r;
			return;
		} catch {
			n.issues.push({
				code: "invalid_format",
				format: "url",
				input: n.value,
				inst: e,
				continue: !t.abort
			});
		}
	};
}), Yt = /*@__PURE__*/ h("$ZodEmoji", (e, t) => {
	t.pattern ??= ot(), N.init(e, t);
}), Xt = /*@__PURE__*/ h("$ZodNanoID", (e, t) => {
	t.pattern ??= et, N.init(e, t);
}), Zt = /*@__PURE__*/ h("$ZodCUID", (e, t) => {
	t.pattern ??= Ye, N.init(e, t);
}), Qt = /*@__PURE__*/ h("$ZodCUID2", (e, t) => {
	t.pattern ??= Xe, N.init(e, t);
}), $t = /*@__PURE__*/ h("$ZodULID", (e, t) => {
	t.pattern ??= Ze, N.init(e, t);
}), en = /*@__PURE__*/ h("$ZodXID", (e, t) => {
	t.pattern ??= Qe, N.init(e, t);
}), tn = /*@__PURE__*/ h("$ZodKSUID", (e, t) => {
	t.pattern ??= $e, N.init(e, t);
}), nn = /*@__PURE__*/ h("$ZodISODateTime", (e, t) => {
	t.pattern ??= yt(t), N.init(e, t);
}), rn = /*@__PURE__*/ h("$ZodISODate", (e, t) => {
	t.pattern ??= gt, N.init(e, t);
}), an = /*@__PURE__*/ h("$ZodISOTime", (e, t) => {
	t.pattern ??= vt(t), N.init(e, t);
}), on = /*@__PURE__*/ h("$ZodISODuration", (e, t) => {
	t.pattern ??= tt, N.init(e, t);
}), sn = /*@__PURE__*/ h("$ZodIPv4", (e, t) => {
	t.pattern ??= st, N.init(e, t), e._zod.bag.format = "ipv4";
}), cn = /*@__PURE__*/ h("$ZodIPv6", (e, t) => {
	t.pattern ??= ct, N.init(e, t), e._zod.bag.format = "ipv6", e._zod.check = (n) => {
		try {
			new URL(`http://[${n.value}]`);
		} catch {
			n.issues.push({
				code: "invalid_format",
				format: "ipv6",
				input: n.value,
				inst: e,
				continue: !t.abort
			});
		}
	};
}), ln = /*@__PURE__*/ h("$ZodCIDRv4", (e, t) => {
	t.pattern ??= lt, N.init(e, t);
}), un = /*@__PURE__*/ h("$ZodCIDRv6", (e, t) => {
	t.pattern ??= ut, N.init(e, t), e._zod.check = (n) => {
		let r = n.value.split("/");
		try {
			if (r.length !== 2) throw Error();
			let [e, t] = r;
			if (!t) throw Error();
			let n = Number(t);
			if (`${n}` !== t || n < 0 || n > 128) throw Error();
			new URL(`http://[${e}]`);
		} catch {
			n.issues.push({
				code: "invalid_format",
				format: "cidrv6",
				input: n.value,
				inst: e,
				continue: !t.abort
			});
		}
	};
});
function dn(e) {
	if (e === "") return !0;
	if (/\s/.test(e) || e.length % 4 != 0) return !1;
	try {
		return atob(e), !0;
	} catch {
		return !1;
	}
}
var fn = /*@__PURE__*/ h("$ZodBase64", (e, t) => {
	t.pattern ??= dt, N.init(e, t), e._zod.bag.contentEncoding = "base64", e._zod.check = (n) => {
		dn(n.value) || n.issues.push({
			code: "invalid_format",
			format: "base64",
			input: n.value,
			inst: e,
			continue: !t.abort
		});
	};
});
function pn(e) {
	if (!ft.test(e)) return !1;
	let t = e.replace(/[-_]/g, (e) => e === "-" ? "+" : "/");
	return dn(t.padEnd(Math.ceil(t.length / 4) * 4, "="));
}
var mn = /*@__PURE__*/ h("$ZodBase64URL", (e, t) => {
	t.pattern ??= ft, N.init(e, t), e._zod.bag.contentEncoding = "base64url", e._zod.check = (n) => {
		pn(n.value) || n.issues.push({
			code: "invalid_format",
			format: "base64url",
			input: n.value,
			inst: e,
			continue: !t.abort
		});
	};
}), hn = /*@__PURE__*/ h("$ZodE164", (e, t) => {
	t.pattern ??= mt, N.init(e, t);
});
function gn(e, t = null) {
	try {
		let n = e.split(".");
		if (n.length !== 3) return !1;
		let [r] = n;
		if (!r) return !1;
		let i = JSON.parse(atob(r));
		return !("typ" in i && i?.typ !== "JWT" || !i.alg || t && (!("alg" in i) || i.alg !== t));
	} catch {
		return !1;
	}
}
var _n = /*@__PURE__*/ h("$ZodJWT", (e, t) => {
	N.init(e, t), e._zod.check = (n) => {
		gn(n.value, t.alg) || n.issues.push({
			code: "invalid_format",
			format: "jwt",
			input: n.value,
			inst: e,
			continue: !t.abort
		});
	};
}), vn = /*@__PURE__*/ h("$ZodNumber", (e, t) => {
	M.init(e, t), e._zod.pattern = e._zod.bag.pattern ?? St, e._zod.parse = (n, r) => {
		if (t.coerce) try {
			n.value = Number(n.value);
		} catch {}
		let i = n.value;
		if (typeof i == "number" && !Number.isNaN(i) && Number.isFinite(i)) return n;
		let a = typeof i == "number" ? Number.isNaN(i) ? "NaN" : Number.isFinite(i) ? void 0 : "Infinity" : void 0;
		return n.issues.push({
			expected: "number",
			code: "invalid_type",
			input: i,
			inst: e,
			...a ? { received: a } : {}
		}), n;
	};
}), yn = /*@__PURE__*/ h("$ZodNumberFormat", (e, t) => {
	At.init(e, t), vn.init(e, t);
}), bn = /*@__PURE__*/ h("$ZodBoolean", (e, t) => {
	M.init(e, t), e._zod.pattern = Ct, e._zod.parse = (n, r) => {
		if (t.coerce) try {
			n.value = !!n.value;
		} catch {}
		let i = n.value;
		return typeof i == "boolean" || n.issues.push({
			expected: "boolean",
			code: "invalid_type",
			input: i,
			inst: e
		}), n;
	};
}), xn = /*@__PURE__*/ h("$ZodUnknown", (e, t) => {
	M.init(e, t), e._zod.parse = (e) => e;
}), Sn = /*@__PURE__*/ h("$ZodNever", (e, t) => {
	M.init(e, t), e._zod.parse = (t, n) => (t.issues.push({
		expected: "never",
		code: "invalid_type",
		input: t.value,
		inst: e
	}), t);
});
function Cn(e, t, n) {
	e.issues.length && t.issues.push(...Ae(n, e.issues)), t.value[n] = e.value;
}
var wn = /*@__PURE__*/ h("$ZodArray", (e, t) => {
	M.init(e, t), e._zod.parse = (n, r) => {
		let i = n.value;
		if (!Array.isArray(i)) return n.issues.push({
			expected: "array",
			code: "invalid_type",
			input: i,
			inst: e
		}), n;
		n.value = Array(i.length);
		let a = [];
		for (let e = 0; e < i.length; e++) {
			let o = i[e], s = t.element._zod.run({
				value: o,
				issues: []
			}, r);
			s instanceof Promise ? a.push(s.then((t) => Cn(t, n, e))) : Cn(s, n, e);
		}
		return a.length ? Promise.all(a).then(() => n) : n;
	};
});
function P(e, t, n, r, i, a) {
	let o = n in r;
	if (e.issues.length) {
		if (i && a && !o) return;
		t.issues.push(...Ae(n, e.issues));
	}
	if (!o && !i) {
		e.issues.length || t.issues.push({
			code: "invalid_type",
			expected: "nonoptional",
			input: void 0,
			path: [n]
		});
		return;
	}
	e.value === void 0 ? o && (t.value[n] = void 0) : t.value[n] = e.value;
}
function Tn(e) {
	let t = Object.keys(e.shape);
	for (let n of t) if (!e.shape?.[n]?._zod?.traits?.has("$ZodType")) throw Error(`Invalid element at key "${n}": expected a Zod schema`);
	let n = be(e.shape);
	return {
		...e,
		keys: t,
		keySet: new Set(t),
		numKeys: t.length,
		optionalKeys: new Set(n)
	};
}
function En(e, t, n, r, i, a) {
	let o = [], s = i.keySet, c = i.catchall._zod, l = c.def.type, u = c.optin === "optional", d = c.optout === "optional";
	for (let i in t) {
		if (i === "__proto__" || s.has(i)) continue;
		if (l === "never") {
			o.push(i);
			continue;
		}
		let a = c.run({
			value: t[i],
			issues: []
		}, r);
		a instanceof Promise ? e.push(a.then((e) => P(e, n, i, t, u, d))) : P(a, n, i, t, u, d);
	}
	return o.length && n.issues.push({
		code: "unrecognized_keys",
		keys: o,
		input: t,
		inst: a
	}), e.length ? Promise.all(e).then(() => n) : n;
}
var Dn = /*@__PURE__*/ h("$ZodObject", (e, t) => {
	if (M.init(e, t), !Object.getOwnPropertyDescriptor(t, "shape")?.get) {
		let e = t.shape;
		Object.defineProperty(t, "shape", { get: () => {
			let n = { ...e };
			return Object.defineProperty(t, "shape", { value: n }), n;
		} });
	}
	let n = ce(() => Tn(t));
	v(e._zod, "propValues", () => {
		let e = t.shape, n = {};
		for (let t in e) {
			let r = e[t]._zod;
			if (r.values) {
				n[t] ?? (n[t] = /* @__PURE__ */ new Set());
				for (let e of r.values) n[t].add(e);
			}
		}
		return n;
	});
	let r = x, i = t.catchall, a;
	e._zod.parse = (t, o) => {
		a ??= n.value;
		let s = t.value;
		if (!r(s)) return t.issues.push({
			expected: "object",
			code: "invalid_type",
			input: s,
			inst: e
		}), t;
		t.value = {};
		let c = [], l = a.shape;
		for (let e of a.keys) {
			let n = l[e], r = n._zod.optin === "optional", i = n._zod.optout === "optional", a = n._zod.run({
				value: s[e],
				issues: []
			}, o);
			a instanceof Promise ? c.push(a.then((n) => P(n, t, e, s, r, i))) : P(a, t, e, s, r, i);
		}
		return i ? En(c, s, t, o, n.value, e) : c.length ? Promise.all(c).then(() => t) : t;
	};
}), On = /*@__PURE__*/ h("$ZodObjectJIT", (e, t) => {
	Dn.init(e, t);
	let n = e._zod.parse, r = ce(() => Tn(t)), i = (e) => {
		let t = new Ht([
			"shape",
			"payload",
			"ctx"
		]), n = r.value, i = (e) => {
			let t = pe(e);
			return `shape[${t}]._zod.run({ value: input[${t}], issues: [] }, ctx)`;
		};
		t.write("const input = payload.value;");
		let a = Object.create(null), o = 0;
		for (let e of n.keys) a[e] = `key_${o++}`;
		t.write("const newResult = {};");
		for (let r of n.keys) {
			let n = a[r], o = pe(r), s = e[r], c = s?._zod?.optin === "optional", l = s?._zod?.optout === "optional";
			t.write(`const ${n} = ${i(r)};`), c && l ? t.write(`
        if (${n}.issues.length) {
          if (${o} in input) {
            payload.issues = payload.issues.concat(${n}.issues.map(iss => ({
              ...iss,
              path: iss.path ? [${o}, ...iss.path] : [${o}]
            })));
          }
        }
        
        if (${n}.value === undefined) {
          if (${o} in input) {
            newResult[${o}] = undefined;
          }
        } else {
          newResult[${o}] = ${n}.value;
        }
        
      `) : c ? t.write(`
        if (${n}.issues.length) {
          payload.issues = payload.issues.concat(${n}.issues.map(iss => ({
            ...iss,
            path: iss.path ? [${o}, ...iss.path] : [${o}]
          })));
        }
        
        if (${n}.value === undefined) {
          if (${o} in input) {
            newResult[${o}] = undefined;
          }
        } else {
          newResult[${o}] = ${n}.value;
        }
        
      `) : t.write(`
        const ${n}_present = ${o} in input;
        if (${n}.issues.length) {
          payload.issues = payload.issues.concat(${n}.issues.map(iss => ({
            ...iss,
            path: iss.path ? [${o}, ...iss.path] : [${o}]
          })));
        }
        if (!${n}_present && !${n}.issues.length) {
          payload.issues.push({
            code: "invalid_type",
            expected: "nonoptional",
            input: undefined,
            path: [${o}]
          });
        }

        if (${n}_present) {
          if (${n}.value === undefined) {
            newResult[${o}] = undefined;
          } else {
            newResult[${o}] = ${n}.value;
          }
        }

      `);
		}
		t.write("payload.value = newResult;"), t.write("return payload;");
		let s = t.compile();
		return (t, n) => s(e, t, n);
	}, a, o = x, s = !ae.jitless, c = s && ge.value, l = t.catchall, u;
	e._zod.parse = (d, f) => {
		u ??= r.value;
		let p = d.value;
		return o(p) ? s && c && f?.async === !1 && f.jitless !== !0 ? (a ||= i(t.shape), d = a(d, f), l ? En([], p, d, f, u, e) : d) : n(d, f) : (d.issues.push({
			expected: "object",
			code: "invalid_type",
			input: p,
			inst: e
		}), d);
	};
});
function kn(e, t, n, r) {
	for (let n of e) if (n.issues.length === 0) return t.value = n.value, t;
	let i = e.filter((e) => !T(e));
	return i.length === 1 ? (t.value = i[0].value, i[0]) : (t.issues.push({
		code: "invalid_union",
		input: t.value,
		inst: n,
		errors: e.map((e) => e.issues.map((e) => D(e, r, _())))
	}), t);
}
var An = /*@__PURE__*/ h("$ZodUnion", (e, t) => {
	M.init(e, t), v(e._zod, "optin", () => t.options.some((e) => e._zod.optin === "optional") ? "optional" : void 0), v(e._zod, "optout", () => t.options.some((e) => e._zod.optout === "optional") ? "optional" : void 0), v(e._zod, "values", () => {
		if (t.options.every((e) => e._zod.values)) return new Set(t.options.flatMap((e) => Array.from(e._zod.values)));
	}), v(e._zod, "pattern", () => {
		if (t.options.every((e) => e._zod.pattern)) {
			let e = t.options.map((e) => e._zod.pattern);
			return RegExp(`^(${e.map((e) => ue(e.source)).join("|")})$`);
		}
	});
	let n = t.options.length === 1 ? t.options[0]._zod.run : null;
	e._zod.parse = (r, i) => {
		if (n) return n(r, i);
		let a = !1, o = [];
		for (let e of t.options) {
			let t = e._zod.run({
				value: r.value,
				issues: []
			}, i);
			if (t instanceof Promise) o.push(t), a = !0;
			else {
				if (t.issues.length === 0) return t;
				o.push(t);
			}
		}
		return a ? Promise.all(o).then((t) => kn(t, r, e, i)) : kn(o, r, e, i);
	};
}), jn = /*@__PURE__*/ h("$ZodIntersection", (e, t) => {
	M.init(e, t), e._zod.parse = (e, n) => {
		let r = e.value, i = t.left._zod.run({
			value: r,
			issues: []
		}, n), a = t.right._zod.run({
			value: r,
			issues: []
		}, n);
		return i instanceof Promise || a instanceof Promise ? Promise.all([i, a]).then(([t, n]) => Nn(e, t, n)) : Nn(e, i, a);
	};
});
function Mn(e, t) {
	if (e === t || e instanceof Date && t instanceof Date && +e == +t) return {
		valid: !0,
		data: e
	};
	if (S(e) && S(t)) {
		let n = Object.keys(t), r = Object.keys(e).filter((e) => n.indexOf(e) !== -1), i = {
			...e,
			...t
		};
		for (let n of r) {
			let r = Mn(e[n], t[n]);
			if (!r.valid) return {
				valid: !1,
				mergeErrorPath: [n, ...r.mergeErrorPath]
			};
			i[n] = r.data;
		}
		return {
			valid: !0,
			data: i
		};
	}
	if (Array.isArray(e) && Array.isArray(t)) {
		if (e.length !== t.length) return {
			valid: !1,
			mergeErrorPath: []
		};
		let n = [];
		for (let r = 0; r < e.length; r++) {
			let i = e[r], a = t[r], o = Mn(i, a);
			if (!o.valid) return {
				valid: !1,
				mergeErrorPath: [r, ...o.mergeErrorPath]
			};
			n.push(o.data);
		}
		return {
			valid: !0,
			data: n
		};
	}
	return {
		valid: !1,
		mergeErrorPath: []
	};
}
function Nn(e, t, n) {
	let r = /* @__PURE__ */ new Map(), i;
	for (let n of t.issues) if (n.code === "unrecognized_keys") {
		i ??= n;
		for (let e of n.keys) r.has(e) || r.set(e, {}), r.get(e).l = !0;
	} else e.issues.push(n);
	for (let t of n.issues) if (t.code === "unrecognized_keys") for (let e of t.keys) r.has(e) || r.set(e, {}), r.get(e).r = !0;
	else e.issues.push(t);
	let a = [...r].filter(([, e]) => e.l && e.r).map(([e]) => e);
	if (a.length && i && e.issues.push({
		...i,
		keys: a
	}), T(e)) return e;
	let o = Mn(t.value, n.value);
	if (!o.valid) throw Error(`Unmergable intersection. Error path: ${JSON.stringify(o.mergeErrorPath)}`);
	return e.value = o.data, e;
}
var Pn = /*@__PURE__*/ h("$ZodEnum", (e, t) => {
	M.init(e, t);
	let n = oe(t.entries), r = new Set(n);
	e._zod.values = r, e._zod.pattern = RegExp(`^(${n.filter((e) => ve.has(typeof e)).map((e) => typeof e == "string" ? ye(e) : e.toString()).join("|")})$`), e._zod.parse = (t, i) => {
		let a = t.value;
		return r.has(a) || t.issues.push({
			code: "invalid_value",
			values: n,
			input: a,
			inst: e
		}), t;
	};
}), Fn = /*@__PURE__*/ h("$ZodTransform", (e, t) => {
	M.init(e, t), e._zod.optin = "optional", e._zod.parse = (n, r) => {
		if (r.direction === "backward") throw new ie(e.constructor.name);
		let i = t.transform(n.value, n);
		if (r.async) return (i instanceof Promise ? i : Promise.resolve(i)).then((e) => (n.value = e, n.fallback = !0, n));
		if (i instanceof Promise) throw new g();
		return n.value = i, n.fallback = !0, n;
	};
});
function In(e, t) {
	return t === void 0 && (e.issues.length || e.fallback) ? {
		issues: [],
		value: void 0
	} : e;
}
var Ln = /*@__PURE__*/ h("$ZodOptional", (e, t) => {
	M.init(e, t), e._zod.optin = "optional", e._zod.optout = "optional", v(e._zod, "values", () => t.innerType._zod.values ? /* @__PURE__ */ new Set([...t.innerType._zod.values, void 0]) : void 0), v(e._zod, "pattern", () => {
		let e = t.innerType._zod.pattern;
		return e ? RegExp(`^(${ue(e.source)})?$`) : void 0;
	}), e._zod.parse = (e, n) => {
		if (t.innerType._zod.optin === "optional") {
			let r = e.value, i = t.innerType._zod.run(e, n);
			return i instanceof Promise ? i.then((e) => In(e, r)) : In(i, r);
		}
		return e.value === void 0 ? e : t.innerType._zod.run(e, n);
	};
}), Rn = /*@__PURE__*/ h("$ZodExactOptional", (e, t) => {
	Ln.init(e, t), v(e._zod, "values", () => t.innerType._zod.values), v(e._zod, "pattern", () => t.innerType._zod.pattern), e._zod.parse = (e, n) => t.innerType._zod.run(e, n);
}), zn = /*@__PURE__*/ h("$ZodNullable", (e, t) => {
	M.init(e, t), v(e._zod, "optin", () => t.innerType._zod.optin), v(e._zod, "optout", () => t.innerType._zod.optout), v(e._zod, "pattern", () => {
		let e = t.innerType._zod.pattern;
		return e ? RegExp(`^(${ue(e.source)}|null)$`) : void 0;
	}), v(e._zod, "values", () => t.innerType._zod.values ? /* @__PURE__ */ new Set([...t.innerType._zod.values, null]) : void 0), e._zod.parse = (e, n) => e.value === null ? e : t.innerType._zod.run(e, n);
}), Bn = /*@__PURE__*/ h("$ZodDefault", (e, t) => {
	M.init(e, t), e._zod.optin = "optional", v(e._zod, "values", () => t.innerType._zod.values), e._zod.parse = (e, n) => {
		if (n.direction === "backward") return t.innerType._zod.run(e, n);
		if (e.value === void 0) return e.value = t.defaultValue, e;
		let r = t.innerType._zod.run(e, n);
		return r instanceof Promise ? r.then((e) => Vn(e, t)) : Vn(r, t);
	};
});
function Vn(e, t) {
	return e.value === void 0 && (e.value = t.defaultValue), e;
}
var Hn = /*@__PURE__*/ h("$ZodPrefault", (e, t) => {
	M.init(e, t), e._zod.optin = "optional", v(e._zod, "values", () => t.innerType._zod.values), e._zod.parse = (e, n) => (n.direction === "backward" || e.value === void 0 && (e.value = t.defaultValue), t.innerType._zod.run(e, n));
}), Un = /*@__PURE__*/ h("$ZodNonOptional", (e, t) => {
	M.init(e, t), v(e._zod, "values", () => {
		let e = t.innerType._zod.values;
		return e ? new Set([...e].filter((e) => e !== void 0)) : void 0;
	}), e._zod.parse = (n, r) => {
		let i = t.innerType._zod.run(n, r);
		return i instanceof Promise ? i.then((t) => Wn(t, e)) : Wn(i, e);
	};
});
function Wn(e, t) {
	return !e.issues.length && e.value === void 0 && e.issues.push({
		code: "invalid_type",
		expected: "nonoptional",
		input: e.value,
		inst: t
	}), e;
}
var Gn = /*@__PURE__*/ h("$ZodCatch", (e, t) => {
	M.init(e, t), e._zod.optin = "optional", v(e._zod, "optout", () => t.innerType._zod.optout), v(e._zod, "values", () => t.innerType._zod.values), e._zod.parse = (e, n) => {
		if (n.direction === "backward") return t.innerType._zod.run(e, n);
		let r = t.innerType._zod.run(e, n);
		return r instanceof Promise ? r.then((r) => (e.value = r.value, r.issues.length && (e.value = t.catchValue({
			...e,
			error: { issues: r.issues.map((e) => D(e, n, _())) },
			input: e.value
		}), e.issues = [], e.fallback = !0), e)) : (e.value = r.value, r.issues.length && (e.value = t.catchValue({
			...e,
			error: { issues: r.issues.map((e) => D(e, n, _())) },
			input: e.value
		}), e.issues = [], e.fallback = !0), e);
	};
}), Kn = /*@__PURE__*/ h("$ZodPipe", (e, t) => {
	M.init(e, t), v(e._zod, "values", () => t.in._zod.values), v(e._zod, "optin", () => t.in._zod.optin), v(e._zod, "optout", () => t.out._zod.optout), v(e._zod, "propValues", () => t.in._zod.propValues), e._zod.parse = (e, n) => {
		if (n.direction === "backward") {
			let r = t.out._zod.run(e, n);
			return r instanceof Promise ? r.then((e) => qn(e, t.in, n)) : qn(r, t.in, n);
		}
		let r = t.in._zod.run(e, n);
		return r instanceof Promise ? r.then((e) => qn(e, t.out, n)) : qn(r, t.out, n);
	};
});
function qn(e, t, n) {
	return e.issues.length ? (e.aborted = !0, e) : t._zod.run({
		value: e.value,
		issues: e.issues,
		fallback: e.fallback
	}, n);
}
var Jn = /*@__PURE__*/ h("$ZodReadonly", (e, t) => {
	M.init(e, t), v(e._zod, "propValues", () => t.innerType._zod.propValues), v(e._zod, "values", () => t.innerType._zod.values), v(e._zod, "optin", () => t.innerType?._zod?.optin), v(e._zod, "optout", () => t.innerType?._zod?.optout), e._zod.parse = (e, n) => {
		if (n.direction === "backward") return t.innerType._zod.run(e, n);
		let r = t.innerType._zod.run(e, n);
		return r instanceof Promise ? r.then(Yn) : Yn(r);
	};
});
function Yn(e) {
	return e.value = Object.freeze(e.value), e;
}
var Xn = /*@__PURE__*/ h("$ZodCustom", (e, t) => {
	j.init(e, t), M.init(e, t), e._zod.parse = (e, t) => e, e._zod.check = (n) => {
		let r = n.value, i = t.fn(r);
		if (i instanceof Promise) return i.then((t) => Zn(t, n, r, e));
		Zn(i, n, r, e);
	};
});
function Zn(e, t, n, r) {
	if (!e) {
		let e = {
			code: "custom",
			input: n,
			inst: r,
			path: [...r._zod.def.path ?? []],
			continue: !r._zod.def.abort
		};
		r._zod.def.params && (e.params = r._zod.def.params), t.issues.push(O(e));
	}
}
//#endregion
//#region node_modules/.pnpm/zod@4.4.3/node_modules/zod/v4/core/registries.js
var Qn, $n = class {
	constructor() {
		this._map = /* @__PURE__ */ new WeakMap(), this._idmap = /* @__PURE__ */ new Map();
	}
	add(e, ...t) {
		let n = t[0];
		return this._map.set(e, n), n && typeof n == "object" && "id" in n && this._idmap.set(n.id, e), this;
	}
	clear() {
		return this._map = /* @__PURE__ */ new WeakMap(), this._idmap = /* @__PURE__ */ new Map(), this;
	}
	remove(e) {
		let t = this._map.get(e);
		return t && typeof t == "object" && "id" in t && this._idmap.delete(t.id), this._map.delete(e), this;
	}
	get(e) {
		let t = e._zod.parent;
		if (t) {
			let n = { ...this.get(t) ?? {} };
			delete n.id;
			let r = {
				...n,
				...this._map.get(e)
			};
			return Object.keys(r).length ? r : void 0;
		}
		return this._map.get(e);
	}
	has(e) {
		return this._map.has(e);
	}
};
function er() {
	return new $n();
}
(Qn = globalThis).__zod_globalRegistry ?? (Qn.__zod_globalRegistry = er());
var F = globalThis.__zod_globalRegistry;
//#endregion
//#region node_modules/.pnpm/zod@4.4.3/node_modules/zod/v4/core/api.js
// @__NO_SIDE_EFFECTS__
function tr(e, t) {
	return new e({
		type: "string",
		...w(t)
	});
}
// @__NO_SIDE_EFFECTS__
function nr(e, t) {
	return new e({
		type: "string",
		format: "email",
		check: "string_format",
		abort: !1,
		...w(t)
	});
}
// @__NO_SIDE_EFFECTS__
function rr(e, t) {
	return new e({
		type: "string",
		format: "guid",
		check: "string_format",
		abort: !1,
		...w(t)
	});
}
// @__NO_SIDE_EFFECTS__
function ir(e, t) {
	return new e({
		type: "string",
		format: "uuid",
		check: "string_format",
		abort: !1,
		...w(t)
	});
}
// @__NO_SIDE_EFFECTS__
function ar(e, t) {
	return new e({
		type: "string",
		format: "uuid",
		check: "string_format",
		abort: !1,
		version: "v4",
		...w(t)
	});
}
// @__NO_SIDE_EFFECTS__
function or(e, t) {
	return new e({
		type: "string",
		format: "uuid",
		check: "string_format",
		abort: !1,
		version: "v6",
		...w(t)
	});
}
// @__NO_SIDE_EFFECTS__
function sr(e, t) {
	return new e({
		type: "string",
		format: "uuid",
		check: "string_format",
		abort: !1,
		version: "v7",
		...w(t)
	});
}
// @__NO_SIDE_EFFECTS__
function cr(e, t) {
	return new e({
		type: "string",
		format: "url",
		check: "string_format",
		abort: !1,
		...w(t)
	});
}
// @__NO_SIDE_EFFECTS__
function lr(e, t) {
	return new e({
		type: "string",
		format: "emoji",
		check: "string_format",
		abort: !1,
		...w(t)
	});
}
// @__NO_SIDE_EFFECTS__
function ur(e, t) {
	return new e({
		type: "string",
		format: "nanoid",
		check: "string_format",
		abort: !1,
		...w(t)
	});
}
// @__NO_SIDE_EFFECTS__
function dr(e, t) {
	return new e({
		type: "string",
		format: "cuid",
		check: "string_format",
		abort: !1,
		...w(t)
	});
}
// @__NO_SIDE_EFFECTS__
function fr(e, t) {
	return new e({
		type: "string",
		format: "cuid2",
		check: "string_format",
		abort: !1,
		...w(t)
	});
}
// @__NO_SIDE_EFFECTS__
function pr(e, t) {
	return new e({
		type: "string",
		format: "ulid",
		check: "string_format",
		abort: !1,
		...w(t)
	});
}
// @__NO_SIDE_EFFECTS__
function mr(e, t) {
	return new e({
		type: "string",
		format: "xid",
		check: "string_format",
		abort: !1,
		...w(t)
	});
}
// @__NO_SIDE_EFFECTS__
function hr(e, t) {
	return new e({
		type: "string",
		format: "ksuid",
		check: "string_format",
		abort: !1,
		...w(t)
	});
}
// @__NO_SIDE_EFFECTS__
function gr(e, t) {
	return new e({
		type: "string",
		format: "ipv4",
		check: "string_format",
		abort: !1,
		...w(t)
	});
}
// @__NO_SIDE_EFFECTS__
function _r(e, t) {
	return new e({
		type: "string",
		format: "ipv6",
		check: "string_format",
		abort: !1,
		...w(t)
	});
}
// @__NO_SIDE_EFFECTS__
function vr(e, t) {
	return new e({
		type: "string",
		format: "cidrv4",
		check: "string_format",
		abort: !1,
		...w(t)
	});
}
// @__NO_SIDE_EFFECTS__
function yr(e, t) {
	return new e({
		type: "string",
		format: "cidrv6",
		check: "string_format",
		abort: !1,
		...w(t)
	});
}
// @__NO_SIDE_EFFECTS__
function br(e, t) {
	return new e({
		type: "string",
		format: "base64",
		check: "string_format",
		abort: !1,
		...w(t)
	});
}
// @__NO_SIDE_EFFECTS__
function xr(e, t) {
	return new e({
		type: "string",
		format: "base64url",
		check: "string_format",
		abort: !1,
		...w(t)
	});
}
// @__NO_SIDE_EFFECTS__
function Sr(e, t) {
	return new e({
		type: "string",
		format: "e164",
		check: "string_format",
		abort: !1,
		...w(t)
	});
}
// @__NO_SIDE_EFFECTS__
function Cr(e, t) {
	return new e({
		type: "string",
		format: "jwt",
		check: "string_format",
		abort: !1,
		...w(t)
	});
}
// @__NO_SIDE_EFFECTS__
function wr(e, t) {
	return new e({
		type: "string",
		format: "datetime",
		check: "string_format",
		offset: !1,
		local: !1,
		precision: null,
		...w(t)
	});
}
// @__NO_SIDE_EFFECTS__
function Tr(e, t) {
	return new e({
		type: "string",
		format: "date",
		check: "string_format",
		...w(t)
	});
}
// @__NO_SIDE_EFFECTS__
function Er(e, t) {
	return new e({
		type: "string",
		format: "time",
		check: "string_format",
		precision: null,
		...w(t)
	});
}
// @__NO_SIDE_EFFECTS__
function Dr(e, t) {
	return new e({
		type: "string",
		format: "duration",
		check: "string_format",
		...w(t)
	});
}
// @__NO_SIDE_EFFECTS__
function Or(e, t) {
	return new e({
		type: "number",
		checks: [],
		...w(t)
	});
}
// @__NO_SIDE_EFFECTS__
function kr(e, t) {
	return new e({
		type: "number",
		check: "number_format",
		abort: !1,
		format: "safeint",
		...w(t)
	});
}
// @__NO_SIDE_EFFECTS__
function Ar(e, t) {
	return new e({
		type: "boolean",
		...w(t)
	});
}
// @__NO_SIDE_EFFECTS__
function jr(e) {
	return new e({ type: "unknown" });
}
// @__NO_SIDE_EFFECTS__
function Mr(e, t) {
	return new e({
		type: "never",
		...w(t)
	});
}
// @__NO_SIDE_EFFECTS__
function Nr(e, t) {
	return new Dt({
		check: "less_than",
		...w(t),
		value: e,
		inclusive: !1
	});
}
// @__NO_SIDE_EFFECTS__
function Pr(e, t) {
	return new Dt({
		check: "less_than",
		...w(t),
		value: e,
		inclusive: !0
	});
}
// @__NO_SIDE_EFFECTS__
function Fr(e, t) {
	return new Ot({
		check: "greater_than",
		...w(t),
		value: e,
		inclusive: !1
	});
}
// @__NO_SIDE_EFFECTS__
function Ir(e, t) {
	return new Ot({
		check: "greater_than",
		...w(t),
		value: e,
		inclusive: !0
	});
}
// @__NO_SIDE_EFFECTS__
function Lr(e, t) {
	return new kt({
		check: "multiple_of",
		...w(t),
		value: e
	});
}
// @__NO_SIDE_EFFECTS__
function Rr(e, t) {
	return new jt({
		check: "max_length",
		...w(t),
		maximum: e
	});
}
// @__NO_SIDE_EFFECTS__
function I(e, t) {
	return new Mt({
		check: "min_length",
		...w(t),
		minimum: e
	});
}
// @__NO_SIDE_EFFECTS__
function zr(e, t) {
	return new Nt({
		check: "length_equals",
		...w(t),
		length: e
	});
}
// @__NO_SIDE_EFFECTS__
function Br(e, t) {
	return new Ft({
		check: "string_format",
		format: "regex",
		...w(t),
		pattern: e
	});
}
// @__NO_SIDE_EFFECTS__
function Vr(e) {
	return new It({
		check: "string_format",
		format: "lowercase",
		...w(e)
	});
}
// @__NO_SIDE_EFFECTS__
function Hr(e) {
	return new Lt({
		check: "string_format",
		format: "uppercase",
		...w(e)
	});
}
// @__NO_SIDE_EFFECTS__
function Ur(e, t) {
	return new Rt({
		check: "string_format",
		format: "includes",
		...w(t),
		includes: e
	});
}
// @__NO_SIDE_EFFECTS__
function Wr(e, t) {
	return new zt({
		check: "string_format",
		format: "starts_with",
		...w(t),
		prefix: e
	});
}
// @__NO_SIDE_EFFECTS__
function Gr(e, t) {
	return new Bt({
		check: "string_format",
		format: "ends_with",
		...w(t),
		suffix: e
	});
}
// @__NO_SIDE_EFFECTS__
function L(e) {
	return new Vt({
		check: "overwrite",
		tx: e
	});
}
// @__NO_SIDE_EFFECTS__
function Kr(e) {
	return /* @__PURE__ */ L((t) => t.normalize(e));
}
// @__NO_SIDE_EFFECTS__
function qr() {
	return /* @__PURE__ */ L((e) => e.trim());
}
// @__NO_SIDE_EFFECTS__
function Jr() {
	return /* @__PURE__ */ L((e) => e.toLowerCase());
}
// @__NO_SIDE_EFFECTS__
function Yr() {
	return /* @__PURE__ */ L((e) => e.toUpperCase());
}
// @__NO_SIDE_EFFECTS__
function Xr() {
	return /* @__PURE__ */ L((e) => me(e));
}
// @__NO_SIDE_EFFECTS__
function Zr(e, t, n) {
	return new e({
		type: "array",
		element: t,
		...w(n)
	});
}
// @__NO_SIDE_EFFECTS__
function Qr(e, t, n) {
	return new e({
		type: "custom",
		check: "custom",
		fn: t,
		...w(n)
	});
}
// @__NO_SIDE_EFFECTS__
function $r(e, t) {
	let n = /* @__PURE__ */ ei((t) => (t.addIssue = (e) => {
		if (typeof e == "string") t.issues.push(O(e, t.value, n._zod.def));
		else {
			let r = e;
			r.fatal && (r.continue = !1), r.code ??= "custom", r.input ??= t.value, r.inst ??= n, r.continue ??= !n._zod.def.abort, t.issues.push(O(r));
		}
	}, e(t.value, t)), t);
	return n;
}
// @__NO_SIDE_EFFECTS__
function ei(e, t) {
	let n = new j({
		check: "custom",
		...w(t)
	});
	return n._zod.check = e, n;
}
//#endregion
//#region node_modules/.pnpm/zod@4.4.3/node_modules/zod/v4/core/to-json-schema.js
function ti(e) {
	let t = e?.target ?? "draft-2020-12";
	return t === "draft-4" && (t = "draft-04"), t === "draft-7" && (t = "draft-07"), {
		processors: e.processors ?? {},
		metadataRegistry: e?.metadata ?? F,
		target: t,
		unrepresentable: e?.unrepresentable ?? "throw",
		override: e?.override ?? (() => {}),
		io: e?.io ?? "output",
		counter: 0,
		seen: /* @__PURE__ */ new Map(),
		cycles: e?.cycles ?? "ref",
		reused: e?.reused ?? "inline",
		external: e?.external ?? void 0
	};
}
function R(e, t, n = {
	path: [],
	schemaPath: []
}) {
	var r;
	let i = e._zod.def, a = t.seen.get(e);
	if (a) return a.count++, n.schemaPath.includes(e) && (a.cycle = n.path), a.schema;
	let o = {
		schema: {},
		count: 1,
		cycle: void 0,
		path: n.path
	};
	t.seen.set(e, o);
	let s = e._zod.toJSONSchema?.();
	if (s) o.schema = s;
	else {
		let r = {
			...n,
			schemaPath: [...n.schemaPath, e],
			path: n.path
		};
		if (e._zod.processJSONSchema) e._zod.processJSONSchema(t, o.schema, r);
		else {
			let n = o.schema, a = t.processors[i.type];
			if (!a) throw Error(`[toJSONSchema]: Non-representable type encountered: ${i.type}`);
			a(e, t, n, r);
		}
		let a = e._zod.parent;
		a && (o.ref ||= a, R(a, t, r), t.seen.get(a).isParent = !0);
	}
	let c = t.metadataRegistry.get(e);
	return c && Object.assign(o.schema, c), t.io === "input" && z(e) && (delete o.schema.examples, delete o.schema.default), t.io === "input" && "_prefault" in o.schema && ((r = o.schema).default ?? (r.default = o.schema._prefault)), delete o.schema._prefault, t.seen.get(e).schema;
}
function ni(e, t) {
	let n = e.seen.get(t);
	if (!n) throw Error("Unprocessed schema. This is a bug in Zod.");
	let r = /* @__PURE__ */ new Map();
	for (let t of e.seen.entries()) {
		let n = e.metadataRegistry.get(t[0])?.id;
		if (n) {
			let e = r.get(n);
			if (e && e !== t[0]) throw Error(`Duplicate schema id "${n}" detected during JSON Schema conversion. Two different schemas cannot share the same id when converted together.`);
			r.set(n, t[0]);
		}
	}
	let i = (t) => {
		let r = e.target === "draft-2020-12" ? "$defs" : "definitions";
		if (e.external) {
			let n = e.external.registry.get(t[0])?.id, i = e.external.uri ?? ((e) => e);
			if (n) return { ref: i(n) };
			let a = t[1].defId ?? t[1].schema.id ?? `schema${e.counter++}`;
			return t[1].defId = a, {
				defId: a,
				ref: `${i("__shared")}#/${r}/${a}`
			};
		}
		if (t[1] === n) return { ref: "#" };
		let i = `#/${r}/`, a = t[1].schema.id ?? `__schema${e.counter++}`;
		return {
			defId: a,
			ref: i + a
		};
	}, a = (e) => {
		if (e[1].schema.$ref) return;
		let t = e[1], { ref: n, defId: r } = i(e);
		t.def = { ...t.schema }, r && (t.defId = r);
		let a = t.schema;
		for (let e in a) delete a[e];
		a.$ref = n;
	};
	if (e.cycles === "throw") for (let t of e.seen.entries()) {
		let e = t[1];
		if (e.cycle) throw Error(`Cycle detected: #/${e.cycle?.join("/")}/<root>

Set the \`cycles\` parameter to \`"ref"\` to resolve cyclical schemas with defs.`);
	}
	for (let n of e.seen.entries()) {
		let r = n[1];
		if (t === n[0]) {
			a(n);
			continue;
		}
		if (e.external) {
			let r = e.external.registry.get(n[0])?.id;
			if (t !== n[0] && r) {
				a(n);
				continue;
			}
		}
		if (e.metadataRegistry.get(n[0])?.id) {
			a(n);
			continue;
		}
		if (r.cycle) {
			a(n);
			continue;
		}
		if (r.count > 1 && e.reused === "ref") {
			a(n);
			continue;
		}
	}
}
function ri(e, t) {
	let n = e.seen.get(t);
	if (!n) throw Error("Unprocessed schema. This is a bug in Zod.");
	let r = (t) => {
		let n = e.seen.get(t);
		if (n.ref === null) return;
		let i = n.def ?? n.schema, a = { ...i }, o = n.ref;
		if (n.ref = null, o) {
			r(o);
			let n = e.seen.get(o), s = n.schema;
			if (s.$ref && (e.target === "draft-07" || e.target === "draft-04" || e.target === "openapi-3.0") ? (i.allOf = i.allOf ?? [], i.allOf.push(s)) : Object.assign(i, s), Object.assign(i, a), t._zod.parent === o) for (let e in i) e === "$ref" || e === "allOf" || e in a || delete i[e];
			if (s.$ref && n.def) for (let e in i) e === "$ref" || e === "allOf" || e in n.def && JSON.stringify(i[e]) === JSON.stringify(n.def[e]) && delete i[e];
		}
		let s = t._zod.parent;
		if (s && s !== o) {
			r(s);
			let t = e.seen.get(s);
			if (t?.schema.$ref && (i.$ref = t.schema.$ref, t.def)) for (let e in i) e === "$ref" || e === "allOf" || e in t.def && JSON.stringify(i[e]) === JSON.stringify(t.def[e]) && delete i[e];
		}
		e.override({
			zodSchema: t,
			jsonSchema: i,
			path: n.path ?? []
		});
	};
	for (let t of [...e.seen.entries()].reverse()) r(t[0]);
	let i = {};
	if (e.target === "draft-2020-12" ? i.$schema = "https://json-schema.org/draft/2020-12/schema" : e.target === "draft-07" ? i.$schema = "http://json-schema.org/draft-07/schema#" : e.target === "draft-04" ? i.$schema = "http://json-schema.org/draft-04/schema#" : e.target, e.external?.uri) {
		let n = e.external.registry.get(t)?.id;
		if (!n) throw Error("Schema is missing an `id` property");
		i.$id = e.external.uri(n);
	}
	Object.assign(i, n.def ?? n.schema);
	let a = e.metadataRegistry.get(t)?.id;
	a !== void 0 && i.id === a && delete i.id;
	let o = e.external?.defs ?? {};
	for (let t of e.seen.entries()) {
		let e = t[1];
		e.def && e.defId && (e.def.id === e.defId && delete e.def.id, o[e.defId] = e.def);
	}
	e.external || Object.keys(o).length > 0 && (e.target === "draft-2020-12" ? i.$defs = o : i.definitions = o);
	try {
		let n = JSON.parse(JSON.stringify(i));
		return Object.defineProperty(n, "~standard", {
			value: {
				...t["~standard"],
				jsonSchema: {
					input: B(t, "input", e.processors),
					output: B(t, "output", e.processors)
				}
			},
			enumerable: !1,
			writable: !1
		}), n;
	} catch {
		throw Error("Error converting schema to JSON.");
	}
}
function z(e, t) {
	let n = t ?? { seen: /* @__PURE__ */ new Set() };
	if (n.seen.has(e)) return !1;
	n.seen.add(e);
	let r = e._zod.def;
	if (r.type === "transform") return !0;
	if (r.type === "array") return z(r.element, n);
	if (r.type === "set") return z(r.valueType, n);
	if (r.type === "lazy") return z(r.getter(), n);
	if (r.type === "promise" || r.type === "optional" || r.type === "nonoptional" || r.type === "nullable" || r.type === "readonly" || r.type === "default" || r.type === "prefault") return z(r.innerType, n);
	if (r.type === "intersection") return z(r.left, n) || z(r.right, n);
	if (r.type === "record" || r.type === "map") return z(r.keyType, n) || z(r.valueType, n);
	if (r.type === "pipe") return e._zod.traits.has("$ZodCodec") ? !0 : z(r.in, n) || z(r.out, n);
	if (r.type === "object") {
		for (let e in r.shape) if (z(r.shape[e], n)) return !0;
		return !1;
	}
	if (r.type === "union") {
		for (let e of r.options) if (z(e, n)) return !0;
		return !1;
	}
	if (r.type === "tuple") {
		for (let e of r.items) if (z(e, n)) return !0;
		return !!(r.rest && z(r.rest, n));
	}
	return !1;
}
var ii = (e, t = {}) => (n) => {
	let r = ti({
		...n,
		processors: t
	});
	return R(e, r), ni(r, e), ri(r, e);
}, B = (e, t, n = {}) => (r) => {
	let { libraryOptions: i, target: a } = r ?? {}, o = ti({
		...i ?? {},
		target: a,
		io: t,
		processors: n
	});
	return R(e, o), ni(o, e), ri(o, e);
}, ai = {
	guid: "uuid",
	url: "uri",
	datetime: "date-time",
	json_string: "json-string",
	regex: ""
}, oi = (e, t, n, r) => {
	let i = n;
	i.type = "string";
	let { minimum: a, maximum: o, format: s, patterns: c, contentEncoding: l } = e._zod.bag;
	if (typeof a == "number" && (i.minLength = a), typeof o == "number" && (i.maxLength = o), s && (i.format = ai[s] ?? s, i.format === "" && delete i.format, s === "time" && delete i.format), l && (i.contentEncoding = l), c && c.size > 0) {
		let e = [...c];
		e.length === 1 ? i.pattern = e[0].source : e.length > 1 && (i.allOf = [...e.map((e) => ({
			...t.target === "draft-07" || t.target === "draft-04" || t.target === "openapi-3.0" ? { type: "string" } : {},
			pattern: e.source
		}))]);
	}
}, si = (e, t, n, r) => {
	let i = n, { minimum: a, maximum: o, format: s, multipleOf: c, exclusiveMaximum: l, exclusiveMinimum: u } = e._zod.bag;
	typeof s == "string" && s.includes("int") ? i.type = "integer" : i.type = "number";
	let d = typeof u == "number" && u >= (a ?? -Infinity), f = typeof l == "number" && l <= (o ?? Infinity), p = t.target === "draft-04" || t.target === "openapi-3.0";
	d ? p ? (i.minimum = u, i.exclusiveMinimum = !0) : i.exclusiveMinimum = u : typeof a == "number" && (i.minimum = a), f ? p ? (i.maximum = l, i.exclusiveMaximum = !0) : i.exclusiveMaximum = l : typeof o == "number" && (i.maximum = o), typeof c == "number" && (i.multipleOf = c);
}, ci = (e, t, n, r) => {
	n.type = "boolean";
}, li = (e, t, n, r) => {
	n.not = {};
}, ui = (e, t, n, r) => {
	let i = e._zod.def, a = oe(i.entries);
	a.every((e) => typeof e == "number") && (n.type = "number"), a.every((e) => typeof e == "string") && (n.type = "string"), n.enum = a;
}, di = (e, t, n, r) => {
	if (t.unrepresentable === "throw") throw Error("Custom types cannot be represented in JSON Schema");
}, fi = (e, t, n, r) => {
	if (t.unrepresentable === "throw") throw Error("Transforms cannot be represented in JSON Schema");
}, pi = (e, t, n, r) => {
	let i = n, a = e._zod.def, { minimum: o, maximum: s } = e._zod.bag;
	typeof o == "number" && (i.minItems = o), typeof s == "number" && (i.maxItems = s), i.type = "array", i.items = R(a.element, t, {
		...r,
		path: [...r.path, "items"]
	});
}, mi = (e, t, n, r) => {
	let i = n, a = e._zod.def;
	i.type = "object", i.properties = {};
	let o = a.shape;
	for (let e in o) i.properties[e] = R(o[e], t, {
		...r,
		path: [
			...r.path,
			"properties",
			e
		]
	});
	let s = new Set(Object.keys(o)), c = new Set([...s].filter((e) => {
		let n = a.shape[e]._zod;
		return t.io === "input" ? n.optin === void 0 : n.optout === void 0;
	}));
	c.size > 0 && (i.required = Array.from(c)), a.catchall?._zod.def.type === "never" ? i.additionalProperties = !1 : a.catchall ? a.catchall && (i.additionalProperties = R(a.catchall, t, {
		...r,
		path: [...r.path, "additionalProperties"]
	})) : t.io === "output" && (i.additionalProperties = !1);
}, hi = (e, t, n, r) => {
	let i = e._zod.def, a = i.inclusive === !1, o = i.options.map((e, n) => R(e, t, {
		...r,
		path: [
			...r.path,
			a ? "oneOf" : "anyOf",
			n
		]
	}));
	a ? n.oneOf = o : n.anyOf = o;
}, gi = (e, t, n, r) => {
	let i = e._zod.def, a = R(i.left, t, {
		...r,
		path: [
			...r.path,
			"allOf",
			0
		]
	}), o = R(i.right, t, {
		...r,
		path: [
			...r.path,
			"allOf",
			1
		]
	}), s = (e) => "allOf" in e && Object.keys(e).length === 1;
	n.allOf = [...s(a) ? a.allOf : [a], ...s(o) ? o.allOf : [o]];
}, _i = (e, t, n, r) => {
	let i = e._zod.def, a = R(i.innerType, t, r), o = t.seen.get(e);
	t.target === "openapi-3.0" ? (o.ref = i.innerType, n.nullable = !0) : n.anyOf = [a, { type: "null" }];
}, vi = (e, t, n, r) => {
	let i = e._zod.def;
	R(i.innerType, t, r);
	let a = t.seen.get(e);
	a.ref = i.innerType;
}, yi = (e, t, n, r) => {
	let i = e._zod.def;
	R(i.innerType, t, r);
	let a = t.seen.get(e);
	a.ref = i.innerType, n.default = JSON.parse(JSON.stringify(i.defaultValue));
}, bi = (e, t, n, r) => {
	let i = e._zod.def;
	R(i.innerType, t, r);
	let a = t.seen.get(e);
	a.ref = i.innerType, t.io === "input" && (n._prefault = JSON.parse(JSON.stringify(i.defaultValue)));
}, xi = (e, t, n, r) => {
	let i = e._zod.def;
	R(i.innerType, t, r);
	let a = t.seen.get(e);
	a.ref = i.innerType;
	let o;
	try {
		o = i.catchValue(void 0);
	} catch {
		throw Error("Dynamic catch values are not supported in JSON Schema");
	}
	n.default = o;
}, Si = (e, t, n, r) => {
	let i = e._zod.def, a = i.in._zod.traits.has("$ZodTransform"), o = t.io === "input" ? a ? i.out : i.in : i.out;
	R(o, t, r);
	let s = t.seen.get(e);
	s.ref = o;
}, Ci = (e, t, n, r) => {
	let i = e._zod.def;
	R(i.innerType, t, r);
	let a = t.seen.get(e);
	a.ref = i.innerType, n.readOnly = !0;
}, wi = (e, t, n, r) => {
	let i = e._zod.def;
	R(i.innerType, t, r);
	let a = t.seen.get(e);
	a.ref = i.innerType;
}, Ti = /*@__PURE__*/ h("ZodISODateTime", (e, t) => {
	nn.init(e, t), G.init(e, t);
});
function Ei(e) {
	return /* @__PURE__ */ wr(Ti, e);
}
var Di = /*@__PURE__*/ h("ZodISODate", (e, t) => {
	rn.init(e, t), G.init(e, t);
});
function Oi(e) {
	return /* @__PURE__ */ Tr(Di, e);
}
var ki = /*@__PURE__*/ h("ZodISOTime", (e, t) => {
	an.init(e, t), G.init(e, t);
});
function Ai(e) {
	return /* @__PURE__ */ Er(ki, e);
}
var ji = /*@__PURE__*/ h("ZodISODuration", (e, t) => {
	on.init(e, t), G.init(e, t);
});
function Mi(e) {
	return /* @__PURE__ */ Dr(ji, e);
}
var V = /*@__PURE__*/ h("ZodError", (e, t) => {
	Ne.init(e, t), e.name = "ZodError", Object.defineProperties(e, {
		format: { value: (t) => Ie(e, t) },
		flatten: { value: (t) => Fe(e, t) },
		addIssue: { value: (t) => {
			e.issues.push(t), e.message = JSON.stringify(e.issues, se, 2);
		} },
		addIssues: { value: (t) => {
			e.issues.push(...t), e.message = JSON.stringify(e.issues, se, 2);
		} },
		isEmpty: { get() {
			return e.issues.length === 0;
		} }
	});
}, { Parent: Error }), Ni = /* @__PURE__ */ Le(V), Pi = /* @__PURE__ */ Re(V), Fi = /* @__PURE__ */ k(V), Ii = /* @__PURE__ */ A(V), Li = /* @__PURE__ */ Ve(V), Ri = /* @__PURE__ */ He(V), zi = /* @__PURE__ */ Ue(V), Bi = /* @__PURE__ */ We(V), Vi = /* @__PURE__ */ Ge(V), Hi = /* @__PURE__ */ Ke(V), Ui = /* @__PURE__ */ qe(V), Wi = /* @__PURE__ */ Je(V), Gi = /* @__PURE__ */ new WeakMap();
function H(e, t, n) {
	let r = Object.getPrototypeOf(e), i = Gi.get(r);
	if (i || (i = /* @__PURE__ */ new Set(), Gi.set(r, i)), !i.has(t)) {
		i.add(t);
		for (let e in n) {
			let t = n[e];
			Object.defineProperty(r, e, {
				configurable: !0,
				enumerable: !1,
				get() {
					let n = t.bind(this);
					return Object.defineProperty(this, e, {
						configurable: !0,
						writable: !0,
						enumerable: !0,
						value: n
					}), n;
				},
				set(t) {
					Object.defineProperty(this, e, {
						configurable: !0,
						writable: !0,
						enumerable: !0,
						value: t
					});
				}
			});
		}
	}
}
var U = /*@__PURE__*/ h("ZodType", (e, t) => (M.init(e, t), Object.assign(e["~standard"], { jsonSchema: {
	input: B(e, "input"),
	output: B(e, "output")
} }), e.toJSONSchema = ii(e, {}), e.def = t, e.type = t.type, Object.defineProperty(e, "_def", { value: t }), e.parse = (t, n) => Ni(e, t, n, { callee: e.parse }), e.safeParse = (t, n) => Fi(e, t, n), e.parseAsync = async (t, n) => Pi(e, t, n, { callee: e.parseAsync }), e.safeParseAsync = async (t, n) => Ii(e, t, n), e.spa = e.safeParseAsync, e.encode = (t, n) => Li(e, t, n), e.decode = (t, n) => Ri(e, t, n), e.encodeAsync = async (t, n) => zi(e, t, n), e.decodeAsync = async (t, n) => Bi(e, t, n), e.safeEncode = (t, n) => Vi(e, t, n), e.safeDecode = (t, n) => Hi(e, t, n), e.safeEncodeAsync = async (t, n) => Ui(e, t, n), e.safeDecodeAsync = async (t, n) => Wi(e, t, n), H(e, "ZodType", {
	check(...e) {
		let t = this.def;
		return this.clone(b(t, { checks: [...t.checks ?? [], ...e.map((e) => typeof e == "function" ? { _zod: {
			check: e,
			def: { check: "custom" },
			onattach: []
		} } : e)] }), { parent: !0 });
	},
	with(...e) {
		return this.check(...e);
	},
	clone(e, t) {
		return C(this, e, t);
	},
	brand() {
		return this;
	},
	register(e, t) {
		return e.add(this, t), this;
	},
	refine(e, t) {
		return this.check(Za(e, t));
	},
	superRefine(e, t) {
		return this.check(Qa(e, t));
	},
	overwrite(e) {
		return this.check(/* @__PURE__ */ L(e));
	},
	optional() {
		return Na(this);
	},
	exactOptional() {
		return Fa(this);
	},
	nullable() {
		return La(this);
	},
	nullish() {
		return Na(La(this));
	},
	nonoptional(e) {
		return Ua(this, e);
	},
	array() {
		return Ca(this);
	},
	or(e) {
		return Ea([this, e]);
	},
	and(e) {
		return Oa(this, e);
	},
	transform(e) {
		return qa(this, ja(e));
	},
	default(e) {
		return za(this, e);
	},
	prefault(e) {
		return Va(this, e);
	},
	catch(e) {
		return Ga(this, e);
	},
	pipe(e) {
		return qa(this, e);
	},
	readonly() {
		return Ya(this);
	},
	describe(e) {
		let t = this.clone();
		return F.add(t, { description: e }), t;
	},
	meta(...e) {
		if (e.length === 0) return F.get(this);
		let t = this.clone();
		return F.add(t, e[0]), t;
	},
	isOptional() {
		return this.safeParse(void 0).success;
	},
	isNullable() {
		return this.safeParse(null).success;
	},
	apply(e) {
		return e(this);
	}
}), Object.defineProperty(e, "description", {
	get() {
		return F.get(e)?.description;
	},
	configurable: !0
}), e)), Ki = /*@__PURE__*/ h("_ZodString", (e, t) => {
	Wt.init(e, t), U.init(e, t), e._zod.processJSONSchema = (t, n, r) => oi(e, t, n, r);
	let n = e._zod.bag;
	e.format = n.format ?? null, e.minLength = n.minimum ?? null, e.maxLength = n.maximum ?? null, H(e, "_ZodString", {
		regex(...e) {
			return this.check(/* @__PURE__ */ Br(...e));
		},
		includes(...e) {
			return this.check(/* @__PURE__ */ Ur(...e));
		},
		startsWith(...e) {
			return this.check(/* @__PURE__ */ Wr(...e));
		},
		endsWith(...e) {
			return this.check(/* @__PURE__ */ Gr(...e));
		},
		min(...e) {
			return this.check(/* @__PURE__ */ I(...e));
		},
		max(...e) {
			return this.check(/* @__PURE__ */ Rr(...e));
		},
		length(...e) {
			return this.check(/* @__PURE__ */ zr(...e));
		},
		nonempty(...e) {
			return this.check(/* @__PURE__ */ I(1, ...e));
		},
		lowercase(e) {
			return this.check(/* @__PURE__ */ Vr(e));
		},
		uppercase(e) {
			return this.check(/* @__PURE__ */ Hr(e));
		},
		trim() {
			return this.check(/* @__PURE__ */ qr());
		},
		normalize(...e) {
			return this.check(/* @__PURE__ */ Kr(...e));
		},
		toLowerCase() {
			return this.check(/* @__PURE__ */ Jr());
		},
		toUpperCase() {
			return this.check(/* @__PURE__ */ Yr());
		},
		slugify() {
			return this.check(/* @__PURE__ */ Xr());
		}
	});
}), qi = /*@__PURE__*/ h("ZodString", (e, t) => {
	Wt.init(e, t), Ki.init(e, t), e.email = (t) => e.check(/* @__PURE__ */ nr(Ji, t)), e.url = (t) => e.check(/* @__PURE__ */ cr(Xi, t)), e.jwt = (t) => e.check(/* @__PURE__ */ Cr(da, t)), e.emoji = (t) => e.check(/* @__PURE__ */ lr(Zi, t)), e.guid = (t) => e.check(/* @__PURE__ */ rr(Yi, t)), e.uuid = (t) => e.check(/* @__PURE__ */ ir(K, t)), e.uuidv4 = (t) => e.check(/* @__PURE__ */ ar(K, t)), e.uuidv6 = (t) => e.check(/* @__PURE__ */ or(K, t)), e.uuidv7 = (t) => e.check(/* @__PURE__ */ sr(K, t)), e.nanoid = (t) => e.check(/* @__PURE__ */ ur(Qi, t)), e.guid = (t) => e.check(/* @__PURE__ */ rr(Yi, t)), e.cuid = (t) => e.check(/* @__PURE__ */ dr($i, t)), e.cuid2 = (t) => e.check(/* @__PURE__ */ fr(ea, t)), e.ulid = (t) => e.check(/* @__PURE__ */ pr(ta, t)), e.base64 = (t) => e.check(/* @__PURE__ */ br(ca, t)), e.base64url = (t) => e.check(/* @__PURE__ */ xr(la, t)), e.xid = (t) => e.check(/* @__PURE__ */ mr(na, t)), e.ksuid = (t) => e.check(/* @__PURE__ */ hr(ra, t)), e.ipv4 = (t) => e.check(/* @__PURE__ */ gr(ia, t)), e.ipv6 = (t) => e.check(/* @__PURE__ */ _r(aa, t)), e.cidrv4 = (t) => e.check(/* @__PURE__ */ vr(oa, t)), e.cidrv6 = (t) => e.check(/* @__PURE__ */ yr(sa, t)), e.e164 = (t) => e.check(/* @__PURE__ */ Sr(ua, t)), e.datetime = (t) => e.check(Ei(t)), e.date = (t) => e.check(Oi(t)), e.time = (t) => e.check(Ai(t)), e.duration = (t) => e.check(Mi(t));
});
function W(e) {
	return /* @__PURE__ */ tr(qi, e);
}
var G = /*@__PURE__*/ h("ZodStringFormat", (e, t) => {
	N.init(e, t), Ki.init(e, t);
}), Ji = /*@__PURE__*/ h("ZodEmail", (e, t) => {
	qt.init(e, t), G.init(e, t);
}), Yi = /*@__PURE__*/ h("ZodGUID", (e, t) => {
	Gt.init(e, t), G.init(e, t);
}), K = /*@__PURE__*/ h("ZodUUID", (e, t) => {
	Kt.init(e, t), G.init(e, t);
}), Xi = /*@__PURE__*/ h("ZodURL", (e, t) => {
	Jt.init(e, t), G.init(e, t);
}), Zi = /*@__PURE__*/ h("ZodEmoji", (e, t) => {
	Yt.init(e, t), G.init(e, t);
}), Qi = /*@__PURE__*/ h("ZodNanoID", (e, t) => {
	Xt.init(e, t), G.init(e, t);
}), $i = /*@__PURE__*/ h("ZodCUID", (e, t) => {
	Zt.init(e, t), G.init(e, t);
}), ea = /*@__PURE__*/ h("ZodCUID2", (e, t) => {
	Qt.init(e, t), G.init(e, t);
}), ta = /*@__PURE__*/ h("ZodULID", (e, t) => {
	$t.init(e, t), G.init(e, t);
}), na = /*@__PURE__*/ h("ZodXID", (e, t) => {
	en.init(e, t), G.init(e, t);
}), ra = /*@__PURE__*/ h("ZodKSUID", (e, t) => {
	tn.init(e, t), G.init(e, t);
}), ia = /*@__PURE__*/ h("ZodIPv4", (e, t) => {
	sn.init(e, t), G.init(e, t);
}), aa = /*@__PURE__*/ h("ZodIPv6", (e, t) => {
	cn.init(e, t), G.init(e, t);
}), oa = /*@__PURE__*/ h("ZodCIDRv4", (e, t) => {
	ln.init(e, t), G.init(e, t);
}), sa = /*@__PURE__*/ h("ZodCIDRv6", (e, t) => {
	un.init(e, t), G.init(e, t);
}), ca = /*@__PURE__*/ h("ZodBase64", (e, t) => {
	fn.init(e, t), G.init(e, t);
}), la = /*@__PURE__*/ h("ZodBase64URL", (e, t) => {
	mn.init(e, t), G.init(e, t);
}), ua = /*@__PURE__*/ h("ZodE164", (e, t) => {
	hn.init(e, t), G.init(e, t);
}), da = /*@__PURE__*/ h("ZodJWT", (e, t) => {
	_n.init(e, t), G.init(e, t);
}), fa = /*@__PURE__*/ h("ZodNumber", (e, t) => {
	vn.init(e, t), U.init(e, t), e._zod.processJSONSchema = (t, n, r) => si(e, t, n, r), H(e, "ZodNumber", {
		gt(e, t) {
			return this.check(/* @__PURE__ */ Fr(e, t));
		},
		gte(e, t) {
			return this.check(/* @__PURE__ */ Ir(e, t));
		},
		min(e, t) {
			return this.check(/* @__PURE__ */ Ir(e, t));
		},
		lt(e, t) {
			return this.check(/* @__PURE__ */ Nr(e, t));
		},
		lte(e, t) {
			return this.check(/* @__PURE__ */ Pr(e, t));
		},
		max(e, t) {
			return this.check(/* @__PURE__ */ Pr(e, t));
		},
		int(e) {
			return this.check(ha(e));
		},
		safe(e) {
			return this.check(ha(e));
		},
		positive(e) {
			return this.check(/* @__PURE__ */ Fr(0, e));
		},
		nonnegative(e) {
			return this.check(/* @__PURE__ */ Ir(0, e));
		},
		negative(e) {
			return this.check(/* @__PURE__ */ Nr(0, e));
		},
		nonpositive(e) {
			return this.check(/* @__PURE__ */ Pr(0, e));
		},
		multipleOf(e, t) {
			return this.check(/* @__PURE__ */ Lr(e, t));
		},
		step(e, t) {
			return this.check(/* @__PURE__ */ Lr(e, t));
		},
		finite() {
			return this;
		}
	});
	let n = e._zod.bag;
	e.minValue = Math.max(n.minimum ?? -Infinity, n.exclusiveMinimum ?? -Infinity) ?? null, e.maxValue = Math.min(n.maximum ?? Infinity, n.exclusiveMaximum ?? Infinity) ?? null, e.isInt = (n.format ?? "").includes("int") || Number.isSafeInteger(n.multipleOf ?? .5), e.isFinite = !0, e.format = n.format ?? null;
});
function pa(e) {
	return /* @__PURE__ */ Or(fa, e);
}
var ma = /*@__PURE__*/ h("ZodNumberFormat", (e, t) => {
	yn.init(e, t), fa.init(e, t);
});
function ha(e) {
	return /* @__PURE__ */ kr(ma, e);
}
var ga = /*@__PURE__*/ h("ZodBoolean", (e, t) => {
	bn.init(e, t), U.init(e, t), e._zod.processJSONSchema = (t, n, r) => ci(e, t, n, r);
});
function _a(e) {
	return /* @__PURE__ */ Ar(ga, e);
}
var va = /*@__PURE__*/ h("ZodUnknown", (e, t) => {
	xn.init(e, t), U.init(e, t), e._zod.processJSONSchema = (e, t, n) => void 0;
});
function ya() {
	return /* @__PURE__ */ jr(va);
}
var ba = /*@__PURE__*/ h("ZodNever", (e, t) => {
	Sn.init(e, t), U.init(e, t), e._zod.processJSONSchema = (t, n, r) => li(e, t, n, r);
});
function xa(e) {
	return /* @__PURE__ */ Mr(ba, e);
}
var Sa = /*@__PURE__*/ h("ZodArray", (e, t) => {
	wn.init(e, t), U.init(e, t), e._zod.processJSONSchema = (t, n, r) => pi(e, t, n, r), e.element = t.element, H(e, "ZodArray", {
		min(e, t) {
			return this.check(/* @__PURE__ */ I(e, t));
		},
		nonempty(e) {
			return this.check(/* @__PURE__ */ I(1, e));
		},
		max(e, t) {
			return this.check(/* @__PURE__ */ Rr(e, t));
		},
		length(e, t) {
			return this.check(/* @__PURE__ */ zr(e, t));
		},
		unwrap() {
			return this.element;
		}
	});
});
function Ca(e, t) {
	return /* @__PURE__ */ Zr(Sa, e, t);
}
var wa = /*@__PURE__*/ h("ZodObject", (e, t) => {
	On.init(e, t), U.init(e, t), e._zod.processJSONSchema = (t, n, r) => mi(e, t, n, r), v(e, "shape", () => t.shape), H(e, "ZodObject", {
		keyof() {
			return J(Object.keys(this._zod.def.shape));
		},
		catchall(e) {
			return this.clone({
				...this._zod.def,
				catchall: e
			});
		},
		passthrough() {
			return this.clone({
				...this._zod.def,
				catchall: ya()
			});
		},
		loose() {
			return this.clone({
				...this._zod.def,
				catchall: ya()
			});
		},
		strict() {
			return this.clone({
				...this._zod.def,
				catchall: xa()
			});
		},
		strip() {
			return this.clone({
				...this._zod.def,
				catchall: void 0
			});
		},
		extend(e) {
			return we(this, e);
		},
		safeExtend(e) {
			return Te(this, e);
		},
		merge(e) {
			return Ee(this, e);
		},
		pick(e) {
			return Se(this, e);
		},
		omit(e) {
			return Ce(this, e);
		},
		partial(...e) {
			return De(Ma, this, e[0]);
		},
		required(...e) {
			return Oe(Ha, this, e[0]);
		}
	});
});
function q(e, t) {
	return new wa({
		type: "object",
		shape: e ?? {},
		...w(t)
	});
}
var Ta = /*@__PURE__*/ h("ZodUnion", (e, t) => {
	An.init(e, t), U.init(e, t), e._zod.processJSONSchema = (t, n, r) => hi(e, t, n, r), e.options = t.options;
});
function Ea(e, t) {
	return new Ta({
		type: "union",
		options: e,
		...w(t)
	});
}
var Da = /*@__PURE__*/ h("ZodIntersection", (e, t) => {
	jn.init(e, t), U.init(e, t), e._zod.processJSONSchema = (t, n, r) => gi(e, t, n, r);
});
function Oa(e, t) {
	return new Da({
		type: "intersection",
		left: e,
		right: t
	});
}
var ka = /*@__PURE__*/ h("ZodEnum", (e, t) => {
	Pn.init(e, t), U.init(e, t), e._zod.processJSONSchema = (t, n, r) => ui(e, t, n, r), e.enum = t.entries, e.options = Object.values(t.entries);
	let n = new Set(Object.keys(t.entries));
	e.extract = (e, r) => {
		let i = {};
		for (let r of e) if (n.has(r)) i[r] = t.entries[r];
		else throw Error(`Key ${r} not found in enum`);
		return new ka({
			...t,
			checks: [],
			...w(r),
			entries: i
		});
	}, e.exclude = (e, r) => {
		let i = { ...t.entries };
		for (let t of e) if (n.has(t)) delete i[t];
		else throw Error(`Key ${t} not found in enum`);
		return new ka({
			...t,
			checks: [],
			...w(r),
			entries: i
		});
	};
});
function J(e, t) {
	return new ka({
		type: "enum",
		entries: Array.isArray(e) ? Object.fromEntries(e.map((e) => [e, e])) : e,
		...w(t)
	});
}
var Aa = /*@__PURE__*/ h("ZodTransform", (e, t) => {
	Fn.init(e, t), U.init(e, t), e._zod.processJSONSchema = (t, n, r) => fi(e, t, n, r), e._zod.parse = (n, r) => {
		if (r.direction === "backward") throw new ie(e.constructor.name);
		n.addIssue = (r) => {
			if (typeof r == "string") n.issues.push(O(r, n.value, t));
			else {
				let t = r;
				t.fatal && (t.continue = !1), t.code ??= "custom", t.input ??= n.value, t.inst ??= e, n.issues.push(O(t));
			}
		};
		let i = t.transform(n.value, n);
		return i instanceof Promise ? i.then((e) => (n.value = e, n.fallback = !0, n)) : (n.value = i, n.fallback = !0, n);
	};
});
function ja(e) {
	return new Aa({
		type: "transform",
		transform: e
	});
}
var Ma = /*@__PURE__*/ h("ZodOptional", (e, t) => {
	Ln.init(e, t), U.init(e, t), e._zod.processJSONSchema = (t, n, r) => wi(e, t, n, r), e.unwrap = () => e._zod.def.innerType;
});
function Na(e) {
	return new Ma({
		type: "optional",
		innerType: e
	});
}
var Pa = /*@__PURE__*/ h("ZodExactOptional", (e, t) => {
	Rn.init(e, t), U.init(e, t), e._zod.processJSONSchema = (t, n, r) => wi(e, t, n, r), e.unwrap = () => e._zod.def.innerType;
});
function Fa(e) {
	return new Pa({
		type: "optional",
		innerType: e
	});
}
var Ia = /*@__PURE__*/ h("ZodNullable", (e, t) => {
	zn.init(e, t), U.init(e, t), e._zod.processJSONSchema = (t, n, r) => _i(e, t, n, r), e.unwrap = () => e._zod.def.innerType;
});
function La(e) {
	return new Ia({
		type: "nullable",
		innerType: e
	});
}
var Ra = /*@__PURE__*/ h("ZodDefault", (e, t) => {
	Bn.init(e, t), U.init(e, t), e._zod.processJSONSchema = (t, n, r) => yi(e, t, n, r), e.unwrap = () => e._zod.def.innerType, e.removeDefault = e.unwrap;
});
function za(e, t) {
	return new Ra({
		type: "default",
		innerType: e,
		get defaultValue() {
			return typeof t == "function" ? t() : _e(t);
		}
	});
}
var Ba = /*@__PURE__*/ h("ZodPrefault", (e, t) => {
	Hn.init(e, t), U.init(e, t), e._zod.processJSONSchema = (t, n, r) => bi(e, t, n, r), e.unwrap = () => e._zod.def.innerType;
});
function Va(e, t) {
	return new Ba({
		type: "prefault",
		innerType: e,
		get defaultValue() {
			return typeof t == "function" ? t() : _e(t);
		}
	});
}
var Ha = /*@__PURE__*/ h("ZodNonOptional", (e, t) => {
	Un.init(e, t), U.init(e, t), e._zod.processJSONSchema = (t, n, r) => vi(e, t, n, r), e.unwrap = () => e._zod.def.innerType;
});
function Ua(e, t) {
	return new Ha({
		type: "nonoptional",
		innerType: e,
		...w(t)
	});
}
var Wa = /*@__PURE__*/ h("ZodCatch", (e, t) => {
	Gn.init(e, t), U.init(e, t), e._zod.processJSONSchema = (t, n, r) => xi(e, t, n, r), e.unwrap = () => e._zod.def.innerType, e.removeCatch = e.unwrap;
});
function Ga(e, t) {
	return new Wa({
		type: "catch",
		innerType: e,
		catchValue: typeof t == "function" ? t : () => t
	});
}
var Ka = /*@__PURE__*/ h("ZodPipe", (e, t) => {
	Kn.init(e, t), U.init(e, t), e._zod.processJSONSchema = (t, n, r) => Si(e, t, n, r), e.in = t.in, e.out = t.out;
});
function qa(e, t) {
	return new Ka({
		type: "pipe",
		in: e,
		out: t
	});
}
var Ja = /*@__PURE__*/ h("ZodReadonly", (e, t) => {
	Jn.init(e, t), U.init(e, t), e._zod.processJSONSchema = (t, n, r) => Ci(e, t, n, r), e.unwrap = () => e._zod.def.innerType;
});
function Ya(e) {
	return new Ja({
		type: "readonly",
		innerType: e
	});
}
var Xa = /*@__PURE__*/ h("ZodCustom", (e, t) => {
	Xn.init(e, t), U.init(e, t), e._zod.processJSONSchema = (t, n, r) => di(e, t, n, r);
});
function Za(e, t = {}) {
	return /* @__PURE__ */ Qr(Xa, e, t);
}
function Qa(e, t) {
	return /* @__PURE__ */ $r(e, t);
}
//#endregion
//#region shared/ipc.ts
var Y = {
	applicationHealth: "application:health",
	windowControl: "window:control",
	quickCapture: "window:quick-capture",
	stickyPreview: "window:sticky-preview",
	itemList: "items:list",
	itemGet: "items:get",
	itemCreate: "items:create",
	itemUpdate: "items:update",
	itemRemove: "items:remove",
	itemRestore: "items:restore",
	categoryList: "organization:categories:list",
	categoryCreate: "organization:categories:create",
	tagList: "organization:tags:list",
	tagCreate: "organization:tags:create",
	reminderAgenda: "reminders:agenda",
	reminderParse: "reminders:parse",
	reminderCreate: "reminders:create",
	reminderComplete: "reminders:complete",
	reminderDismiss: "reminders:dismiss",
	reminderSnooze: "reminders:snooze"
}, X = W().uuid(), $a = J([
	"minimize",
	"toggle-maximize",
	"close"
]), eo = J(["note", "todo"]), to = J(["active", "archived"]), no = J(["pending", "completed"]).nullable(), ro = J([
	"none",
	"low",
	"medium",
	"high"
]), io = q({
	status: to.optional(),
	type: eo.optional(),
	todoStatus: J(["pending", "completed"]).optional(),
	categoryId: X.nullable().optional(),
	tagId: X.optional(),
	favoriteOnly: _a().optional(),
	search: W().max(300).optional(),
	limit: pa().int().min(1).max(500).optional()
}).strict(), ao = q({
	type: eo.optional(),
	title: W().max(300).optional(),
	content: W().max(2e5).optional(),
	categoryId: X.nullable().optional(),
	tagIds: Ca(X).max(50).optional(),
	dueAt: W().datetime().nullable().optional()
}).strict(), oo = ao.partial().extend({
	priority: ro.optional(),
	isFavorite: _a().optional(),
	todoStatus: no.optional(),
	status: to.optional(),
	expectedRevision: pa().int().positive().optional()
}).strict(), so = q({
	name: W().trim().min(1).max(50),
	color: W().regex(/^#[0-9a-fA-F]{6}$/)
}).strict(), co = q({
	name: W().trim().min(1).max(50),
	color: W().regex(/^#[0-9a-fA-F]{6}$/).nullable().optional()
}).strict(), lo = q({
	startAt: W().datetime(),
	endAt: W().datetime()
}).strict(), uo = q({
	text: W().trim().min(1).max(500),
	timezone: W().trim().min(1).max(100)
}).strict(), fo = q({
	itemId: X,
	scheduledAt: W().datetime(),
	timezone: W().trim().min(1).max(100),
	sourceText: W().max(500).optional(),
	title: W().max(300).optional()
}).strict(), po = pa().int().min(1).max(1440);
function mo(e) {
	c.handle(Y.applicationHealth, () => {
		let t = e.database.getHealth();
		return {
			database: "ready",
			databasePath: t.path,
			schemaVersion: t.schemaVersion,
			shortcutRegistered: e.isShortcutRegistered()
		};
	}), c.handle(Y.windowControl, (t, n) => e.windowManager.controlMainWindow($a.parse(n))), c.handle(Y.quickCapture, () => e.windowManager.openQuickCapture()), c.handle(Y.stickyPreview, () => e.windowManager.openStickyPreview()), c.handle(Y.itemList, (t, n) => e.itemService.list(io.parse(n))), c.handle(Y.itemGet, (t, n) => e.itemService.get(X.parse(n))), c.handle(Y.itemCreate, (t, n) => e.itemService.create(ao.parse(n))), c.handle(Y.itemUpdate, (t, n, r) => e.itemService.update(X.parse(n), oo.parse(r))), c.handle(Y.itemRemove, (t, n) => e.itemService.remove(X.parse(n))), c.handle(Y.itemRestore, (t, n) => e.itemService.restore(X.parse(n))), c.handle(Y.categoryList, () => e.itemService.listCategories()), c.handle(Y.categoryCreate, (t, n) => e.itemService.createCategory(so.parse(n))), c.handle(Y.tagList, () => e.itemService.listTags()), c.handle(Y.tagCreate, (t, n) => e.itemService.createTag(co.parse(n))), c.handle(Y.reminderAgenda, (t, n) => e.reminderService.listAgenda(lo.parse(n))), c.handle(Y.reminderParse, (t, n) => e.reminderService.parse(uo.parse(n))), c.handle(Y.reminderCreate, (t, n) => {
		let r = e.reminderService.create(fo.parse(n));
		return e.reminderScheduler.rescan(), r;
	}), c.handle(Y.reminderComplete, (t, n) => e.reminderService.complete(X.parse(n))), c.handle(Y.reminderDismiss, (t, n) => e.reminderService.dismiss(X.parse(n))), c.handle(Y.reminderSnooze, (t, n, r) => {
		let i = e.reminderService.snooze(X.parse(n), po.parse(r));
		return e.reminderScheduler.rescan(), i;
	});
}
//#endregion
//#region electron/main/notifications/reminderNotifier.ts
function ho(e, t, n) {
	return (i, a) => {
		let o = new r({
			title: "桌面工作台提醒",
			body: i,
			actions: [
				{
					type: "button",
					text: "完成"
				},
				{
					type: "button",
					text: "稍后 10 分钟"
				},
				{
					type: "button",
					text: "忽略"
				}
			]
		});
		o.on("click", () => n.showMainWindow()), o.on("action", (n, r) => {
			r === 0 && e.complete(a), r === 1 && e.snooze(a, 10), r === 2 && e.dismiss(a), t()?.rescan();
		}), o.show();
	};
}
//#endregion
//#region electron/main/repositories/itemRepository.ts
var go = class {
	database;
	constructor(e) {
		this.database = e;
	}
	list(e = {}) {
		let t = ["i.status <> 'deleted'"], n = [];
		if (e.status ? (t.push("i.status = ?"), n.push(e.status)) : t.push("i.status = 'active'"), e.type && (t.push("i.type = ?"), n.push(e.type)), e.todoStatus && (t.push("i.todo_status = ?"), n.push(e.todoStatus)), e.categoryId === null && t.push("i.category_id IS NULL"), typeof e.categoryId == "string" && (t.push("i.category_id = ?"), n.push(e.categoryId)), e.favoriteOnly && t.push("i.is_favorite = 1"), e.tagId && (t.push("EXISTS (SELECT 1 FROM item_tags filter_item_tag WHERE filter_item_tag.item_id = i.id AND filter_item_tag.tag_id = ?)"), n.push(e.tagId)), e.search?.trim()) {
			t.push("(LOWER(i.title) LIKE LOWER(?) OR LOWER(i.content) LIKE LOWER(?))");
			let r = `%${e.search.trim()}%`;
			n.push(r, r);
		}
		let r = Math.min(Math.max(e.limit ?? 100, 1), 500);
		return this.database.prepare(`
      SELECT i.* FROM items i
      WHERE ${t.join(" AND ")}
      ORDER BY i.updated_at DESC
      LIMIT ?
    `).all(...n, r).map((e) => this.toSummary(e));
	}
	get(e) {
		let t = this.database.prepare("SELECT * FROM items WHERE id = ?").get(e);
		return t ? this.toDetail(t) : null;
	}
	create(e) {
		let t = (/* @__PURE__ */ new Date()).toISOString(), n = p(), r = e.type ?? "note", i = r === "todo" ? "pending" : null;
		return this.database.transaction(() => {
			this.database.prepare("\n        INSERT INTO items (id, type, title, content, content_format, status, todo_status, priority, category_id, is_favorite, due_at, completed_at, created_at, updated_at, revision)\n        VALUES (?, ?, ?, ?, 'markdown', 'active', ?, 'none', ?, 0, ?, NULL, ?, ?, 1)\n      ").run(n, r, e.title ?? "", e.content ?? "", i, e.categoryId ?? null, e.dueAt ?? null, t, t), this.replaceTags(n, e.tagIds ?? [], t);
		})(), this.requireItem(n);
	}
	update(e, t) {
		let n = this.requireItem(e);
		if (t.expectedRevision !== void 0 && t.expectedRevision !== n.revision) throw Error("条目已被其他窗口更新，请刷新后重试。");
		let r = (/* @__PURE__ */ new Date()).toISOString(), i = t.type ?? n.type, a = this.resolveTodoStatus(n, i, t.todoStatus), o = a === "completed" ? n.completedAt ?? r : null, s = t.status ?? n.status, c = s === "archived" ? n.archivedAt ?? r : null, l = t.priority ?? n.priority, u = t.isFavorite ?? n.isFavorite, d = t.categoryId === void 0 ? n.categoryId : t.categoryId, f = t.dueAt === void 0 ? n.dueAt : t.dueAt;
		return this.database.transaction(() => {
			this.database.prepare("\n        UPDATE items\n        SET type = ?, title = ?, content = ?, status = ?, todo_status = ?, priority = ?, category_id = ?, is_favorite = ?, due_at = ?, completed_at = ?, archived_at = ?, updated_at = ?, revision = revision + 1\n        WHERE id = ?\n      ").run(i, t.title ?? n.title, t.content ?? n.content, s, a, l, d, +!!u, f, o, s === "active" ? null : c, r, e), t.tagIds && this.replaceTags(e, t.tagIds, r);
		})(), this.requireItem(e);
	}
	softDelete(e) {
		let t = (/* @__PURE__ */ new Date()).toISOString();
		this.database.prepare("\n      UPDATE items SET status = 'deleted', deleted_at = ?, updated_at = ?, revision = revision + 1 WHERE id = ?\n    ").run(t, t, e);
	}
	restore(e) {
		let t = (/* @__PURE__ */ new Date()).toISOString();
		return this.database.prepare("\n      UPDATE items SET status = 'active', deleted_at = NULL, archived_at = NULL, updated_at = ?, revision = revision + 1 WHERE id = ?\n    ").run(t, e), this.requireItem(e);
	}
	listCategories() {
		return this.database.prepare("SELECT id, name, color, sort_order, created_at, updated_at FROM categories ORDER BY sort_order ASC, name ASC").all().map((e) => {
			let t = e;
			return {
				id: t.id,
				name: t.name,
				color: t.color,
				sortOrder: t.sort_order,
				createdAt: t.created_at,
				updatedAt: t.updated_at
			};
		});
	}
	createCategory(e) {
		let t = (/* @__PURE__ */ new Date()).toISOString(), n = p(), r = this.database.prepare("SELECT COALESCE(MAX(sort_order), 0) AS value FROM categories").get();
		return this.database.prepare("\n      INSERT INTO categories (id, name, color, sort_order, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)\n    ").run(n, e.name.trim(), e.color, r.value + 1, t, t), this.listCategories().find((e) => e.id === n);
	}
	listTags() {
		return this.database.prepare("SELECT id, name, color, created_at, updated_at FROM tags ORDER BY name COLLATE NOCASE ASC").all().map((e) => {
			let t = e;
			return {
				id: t.id,
				name: t.name,
				color: t.color,
				createdAt: t.created_at,
				updatedAt: t.updated_at
			};
		});
	}
	createTag(e) {
		let t = (/* @__PURE__ */ new Date()).toISOString(), n = e.name.trim(), r = p();
		return this.database.prepare("\n      INSERT INTO tags (id, name, normalized_name, color, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)\n    ").run(r, n, n.toLocaleLowerCase(), e.color ?? null, t, t), this.listTags().find((e) => e.id === r);
	}
	requireItem(e) {
		let t = this.get(e);
		if (!t) throw Error("条目不存在或已被删除。");
		return t;
	}
	replaceTags(e, t, n) {
		let r = [...new Set(t)];
		if (r.length) {
			let e = r.map(() => "?").join(", ");
			if (this.database.prepare(`SELECT COUNT(*) AS count FROM tags WHERE id IN (${e})`).get(...r).count !== r.length) throw Error("关联标签不存在。");
		}
		this.database.prepare("DELETE FROM item_tags WHERE item_id = ?").run(e);
		let i = this.database.prepare("INSERT INTO item_tags (item_id, tag_id, created_at) VALUES (?, ?, ?)");
		r.forEach((t) => i.run(e, t, n));
	}
	resolveTodoStatus(e, t, n) {
		return t === "note" ? null : n === void 0 ? e.type === "todo" ? e.todoStatus ?? "pending" : "pending" : n;
	}
	toDetail(e) {
		return {
			id: e.id,
			type: e.type,
			title: e.title,
			content: e.content,
			contentFormat: e.content_format,
			status: e.status,
			todoStatus: e.todo_status,
			priority: e.priority,
			categoryId: e.category_id,
			isFavorite: !!e.is_favorite,
			dueAt: e.due_at,
			completedAt: e.completed_at,
			createdAt: e.created_at,
			updatedAt: e.updated_at,
			archivedAt: e.archived_at,
			deletedAt: e.deleted_at,
			revision: e.revision,
			tags: this.getItemTags(e.id)
		};
	}
	toSummary(e) {
		let t = this.toDetail(e), n = t.content.replace(/\s+/g, " ").trim().slice(0, 120);
		return {
			...t,
			contentPreview: n
		};
	}
	getItemTags(e) {
		return this.database.prepare("\n      SELECT t.id, t.name, t.color, t.created_at, t.updated_at FROM tags t\n      INNER JOIN item_tags item_tag ON item_tag.tag_id = t.id WHERE item_tag.item_id = ? ORDER BY t.name COLLATE NOCASE\n    ").all(e).map((e) => {
			let t = e;
			return {
				id: t.id,
				name: t.name,
				color: t.color,
				createdAt: t.created_at,
				updatedAt: t.updated_at
			};
		});
	}
}, _o = class {
	database;
	constructor(e) {
		this.database = e;
	}
	createOnce(e) {
		let t = (/* @__PURE__ */ new Date()).toISOString(), n = p(), r = p(), i = p();
		return this.database.transaction(() => {
			this.database.prepare("INSERT INTO reminder_rules (id,item_id,kind,timezone,scheduled_at,status,source_text,next_trigger_at,created_at,updated_at) VALUES (?,?, 'once', ?, ?, 'active', ?, ?, ?, ?)").run(n, e.itemId, e.timezone, e.scheduledAt, e.sourceText ?? null, e.scheduledAt, t, t), this.database.prepare("INSERT INTO reminder_instances (id,rule_id,item_id,trigger_at,status,notification_key,created_at,updated_at) VALUES (?,?,?,?,'scheduled',?,?,?)").run(r, n, e.itemId, e.scheduledAt, i, t, t);
		})(), this.getRule(n);
	}
	listAgenda(e) {
		return this.database.prepare("\n      SELECT reminder_instances.id, reminder_instances.item_id, reminder_instances.trigger_at, reminder_instances.status,\n        items.title, items.content\n      FROM reminder_instances\n      INNER JOIN items ON items.id = reminder_instances.item_id\n      WHERE (reminder_instances.trigger_at >= ? AND reminder_instances.trigger_at < ?\n        AND reminder_instances.status IN ('scheduled', 'fired'))\n        OR reminder_instances.status = 'missed'\n      ORDER BY reminder_instances.trigger_at ASC\n      LIMIT 100\n    ").all(e.startAt, e.endAt).map((e) => ({
			id: String(e.id),
			itemId: String(e.item_id),
			title: String(e.title || e.content || "提醒事项"),
			triggerAt: String(e.trigger_at),
			status: e.status
		}));
	}
	getNextScheduled() {
		let e = this.database.prepare("SELECT * FROM reminder_instances WHERE status = 'scheduled' ORDER BY trigger_at ASC LIMIT 1").get();
		return e ? this.toInstance(e) : null;
	}
	claimDue(e) {
		let t = this.database.prepare("SELECT r.*, i.title, i.content FROM reminder_instances r INNER JOIN items i ON i.id = r.item_id WHERE r.status = 'scheduled' AND r.trigger_at <= ?").all(e), n = this.database.prepare("UPDATE reminder_instances SET status = 'fired', fired_at = ?, updated_at = ? WHERE id = ? AND status = 'scheduled'");
		return t.flatMap((t) => n.run(e, e, t.id).changes ? [{
			...this.toInstance(t),
			status: "fired",
			firedAt: e,
			title: String(t.title || t.content || "提醒事项")
		}] : []);
	}
	recoverMissed(e) {
		let t = this.database.prepare("SELECT * FROM reminder_instances WHERE status = 'scheduled' AND trigger_at < ?").all(e), n = this.database.prepare("UPDATE reminder_instances SET status = 'missed', updated_at = ? WHERE id = ? AND status = 'scheduled'");
		return t.flatMap((t) => n.run(e, t.id).changes ? [{
			...this.toInstance(t),
			status: "missed"
		}] : []);
	}
	handle(e, t) {
		let n = (/* @__PURE__ */ new Date()).toISOString();
		this.database.prepare("UPDATE reminder_instances SET status = ?, handled_at = ?, updated_at = ? WHERE id = ? AND status = 'fired'").run(t, n, n, e);
	}
	snooze(e, t) {
		let n = this.database.prepare("SELECT * FROM reminder_instances WHERE id = ? AND status = 'fired'").get(e);
		if (!n) return null;
		let r = (/* @__PURE__ */ new Date()).toISOString(), i = new Date(Date.now() + t * 60 * 1e3).toISOString(), a = p();
		return this.database.transaction(() => {
			this.database.prepare("UPDATE reminder_instances SET status = 'snoozed', handled_at = ?, updated_at = ? WHERE id = ? AND status = 'fired'").run(r, r, e), this.database.prepare("INSERT INTO reminder_instances (id,rule_id,item_id,trigger_at,status,snoozed_from_id,notification_key,created_at,updated_at) VALUES (?,?,?,?,'scheduled',?,?,?,?)").run(a, n.rule_id, n.item_id, i, e, p(), r, r);
		})(), this.getInstance(a);
	}
	getRule(e) {
		let t = this.database.prepare("SELECT * FROM reminder_rules WHERE id = ?").get(e);
		return t ? this.toRule(t) : null;
	}
	getInstance(e) {
		let t = this.database.prepare("SELECT * FROM reminder_instances WHERE id = ?").get(e);
		return t ? this.toInstance(t) : null;
	}
	toRule(e) {
		return {
			id: String(e.id),
			itemId: String(e.item_id),
			kind: e.kind,
			timezone: String(e.timezone),
			scheduledAt: e.scheduled_at,
			recurrence: null,
			status: e.status,
			sourceText: e.source_text,
			nextTriggerAt: e.next_trigger_at,
			createdAt: String(e.created_at),
			updatedAt: String(e.updated_at)
		};
	}
	toInstance(e) {
		return {
			id: String(e.id),
			ruleId: String(e.rule_id),
			itemId: String(e.item_id),
			triggerAt: String(e.trigger_at),
			status: e.status,
			notificationKey: String(e.notification_key),
			firedAt: e.fired_at,
			handledAt: e.handled_at,
			snoozedFromId: e.snoozed_from_id
		};
	}
}, vo = class {
	service;
	notify;
	timer;
	constructor(e, t) {
		this.service = e, this.notify = t;
	}
	start() {
		this.service.recoverMissed((/* @__PURE__ */ new Date()).toISOString()), this.scheduleNext();
	}
	stop() {
		this.timer && clearTimeout(this.timer), this.timer = void 0;
	}
	rescan() {
		this.stop(), this.scheduleNext();
	}
	scheduleNext() {
		let e = this.service.getNextScheduled(), t = e ? Math.min(Math.max(new Date(e.triggerAt).getTime() - Date.now(), 0), 3600 * 1e3) : 60 * 1e3;
		this.timer = setTimeout(() => this.fireDue(), t);
	}
	fireDue() {
		for (let e of this.service.claimDue((/* @__PURE__ */ new Date()).toISOString())) this.notify(e.title, e.id);
		this.scheduleNext();
	}
}, yo = class {
	repository;
	constructor(e) {
		this.repository = e;
	}
	list(e) {
		return this.repository.list(e);
	}
	get(e) {
		return this.repository.get(e);
	}
	create(e) {
		return this.repository.create(e);
	}
	update(e, t) {
		return this.repository.update(e, t);
	}
	remove(e) {
		this.repository.softDelete(e);
	}
	restore(e) {
		return this.repository.restore(e);
	}
	listCategories() {
		return this.repository.listCategories();
	}
	createCategory(e) {
		return this.repository.createCategory(e);
	}
	listTags() {
		return this.repository.listTags();
	}
	createTag(e) {
		return this.repository.createTag(e);
	}
}, bo = 365.2425, xo = 6e4, So = 3600 * 24;
So * 7, So * bo / 12 * 3;
var Co = Symbol.for("constructDateFrom");
//#endregion
//#region node_modules/.pnpm/date-fns@4.4.0/node_modules/date-fns/constructFrom.js
function wo(e, t) {
	return typeof e == "function" ? e(t) : e && typeof e == "object" && Co in e ? e[Co](t) : e instanceof Date ? new e.constructor(t) : new Date(t);
}
//#endregion
//#region node_modules/.pnpm/date-fns@4.4.0/node_modules/date-fns/toDate.js
function To(e, t) {
	return wo(t || e, e);
}
//#endregion
//#region node_modules/.pnpm/date-fns@4.4.0/node_modules/date-fns/addDays.js
function Eo(e, t, n) {
	let r = To(e, n?.in);
	return isNaN(t) ? wo(n?.in || e, NaN) : (t && r.setDate(r.getDate() + t), r);
}
//#endregion
//#region node_modules/.pnpm/date-fns@4.4.0/node_modules/date-fns/addMinutes.js
function Do(e, t, n) {
	let r = To(e, n?.in);
	return r.setTime(r.getTime() + t * xo), r;
}
//#endregion
//#region node_modules/.pnpm/date-fns@4.4.0/node_modules/date-fns/isDate.js
function Oo(e) {
	return e instanceof Date || typeof e == "object" && Object.prototype.toString.call(e) === "[object Date]";
}
//#endregion
//#region node_modules/.pnpm/date-fns@4.4.0/node_modules/date-fns/isValid.js
function ko(e) {
	return !(!Oo(e) && typeof e != "number" || isNaN(+To(e)));
}
//#endregion
//#region node_modules/.pnpm/date-fns-tz@3.2.0_date-fns@4.4.0/node_modules/date-fns-tz/dist/esm/_lib/tzTokenizeDate/index.js
function Ao(e, t) {
	let n = Lo(t);
	return "formatToParts" in n ? Mo(n, e) : No(n, e);
}
var jo = {
	year: 0,
	month: 1,
	day: 2,
	hour: 3,
	minute: 4,
	second: 5
};
function Mo(e, t) {
	try {
		let n = e.formatToParts(t), r = [];
		for (let e = 0; e < n.length; e++) {
			let t = jo[n[e].type];
			t !== void 0 && (r[t] = parseInt(n[e].value, 10));
		}
		return r;
	} catch (e) {
		if (e instanceof RangeError) return [NaN];
		throw e;
	}
}
function No(e, t) {
	let n = e.format(t), r = /(\d+)\/(\d+)\/(\d+),? (\d+):(\d+):(\d+)/.exec(n);
	return [
		parseInt(r[3], 10),
		parseInt(r[1], 10),
		parseInt(r[2], 10),
		parseInt(r[4], 10),
		parseInt(r[5], 10),
		parseInt(r[6], 10)
	];
}
var Po = {}, Fo = new Intl.DateTimeFormat("en-US", {
	hourCycle: "h23",
	timeZone: "America/New_York",
	year: "numeric",
	month: "2-digit",
	day: "2-digit",
	hour: "2-digit",
	minute: "2-digit",
	second: "2-digit"
}).format(/* @__PURE__ */ new Date("2014-06-25T04:00:00.123Z")), Io = Fo === "06/25/2014, 00:00:00" || Fo === "‎06‎/‎25‎/‎2014‎ ‎00‎:‎00‎:‎00";
function Lo(e) {
	return Po[e] || (Po[e] = Io ? new Intl.DateTimeFormat("en-US", {
		hourCycle: "h23",
		timeZone: e,
		year: "numeric",
		month: "numeric",
		day: "2-digit",
		hour: "2-digit",
		minute: "2-digit",
		second: "2-digit"
	}) : new Intl.DateTimeFormat("en-US", {
		hour12: !1,
		timeZone: e,
		year: "numeric",
		month: "numeric",
		day: "2-digit",
		hour: "2-digit",
		minute: "2-digit",
		second: "2-digit"
	})), Po[e];
}
//#endregion
//#region node_modules/.pnpm/date-fns-tz@3.2.0_date-fns@4.4.0/node_modules/date-fns-tz/dist/esm/_lib/newDateUTC/index.js
function Ro(e, t, n, r, i, a, o) {
	let s = /* @__PURE__ */ new Date(0);
	return s.setUTCFullYear(e, t, n), s.setUTCHours(r, i, a, o), s;
}
//#endregion
//#region node_modules/.pnpm/date-fns-tz@3.2.0_date-fns@4.4.0/node_modules/date-fns-tz/dist/esm/_lib/tzParseTimezone/index.js
var zo = 36e5, Bo = 6e4, Vo = {
	timezone: /([Z+-].*)$/,
	timezoneZ: /^(Z)$/,
	timezoneHH: /^([+-]\d{2})$/,
	timezoneHHMM: /^([+-])(\d{2}):?(\d{2})$/
};
function Ho(e, t, n) {
	if (!e) return 0;
	let r = Vo.timezoneZ.exec(e);
	if (r) return 0;
	let i, a;
	if (r = Vo.timezoneHH.exec(e), r) return i = parseInt(r[1], 10), Ko(i) ? -(i * zo) : NaN;
	if (r = Vo.timezoneHHMM.exec(e), r) {
		i = parseInt(r[2], 10);
		let e = parseInt(r[3], 10);
		return Ko(i, e) ? (a = Math.abs(i) * zo + e * Bo, r[1] === "+" ? -a : a) : NaN;
	}
	if (Jo(e)) {
		t = new Date(t || Date.now());
		let r = Wo(n ? t : Uo(t), e);
		return -(n ? r : Go(t, r, e));
	}
	return NaN;
}
function Uo(e) {
	return Ro(e.getFullYear(), e.getMonth(), e.getDate(), e.getHours(), e.getMinutes(), e.getSeconds(), e.getMilliseconds());
}
function Wo(e, t) {
	let n = Ao(e, t), r = Ro(n[0], n[1] - 1, n[2], n[3] % 24, n[4], n[5], 0).getTime(), i = e.getTime(), a = i % 1e3;
	return i -= a >= 0 ? a : 1e3 + a, r - i;
}
function Go(e, t, n) {
	let r = e.getTime() - t, i = Wo(new Date(r), n);
	if (t === i) return t;
	r -= i - t;
	let a = Wo(new Date(r), n);
	return i === a ? i : Math.max(i, a);
}
function Ko(e, t) {
	return -23 <= e && e <= 23 && (t == null || 0 <= t && t <= 59);
}
var qo = {};
function Jo(e) {
	if (qo[e]) return !0;
	try {
		return new Intl.DateTimeFormat(void 0, { timeZone: e }), qo[e] = !0, !0;
	} catch {
		return !1;
	}
}
//#endregion
//#region node_modules/.pnpm/date-fns-tz@3.2.0_date-fns@4.4.0/node_modules/date-fns-tz/dist/esm/_lib/getTimezoneOffsetInMilliseconds/index.js
function Yo(e) {
	let t = new Date(Date.UTC(e.getFullYear(), e.getMonth(), e.getDate(), e.getHours(), e.getMinutes(), e.getSeconds(), e.getMilliseconds()));
	return t.setUTCFullYear(e.getFullYear()), e - +t;
}
//#endregion
//#region node_modules/.pnpm/date-fns-tz@3.2.0_date-fns@4.4.0/node_modules/date-fns-tz/dist/esm/_lib/tzPattern/index.js
var Xo = /(Z|[+-]\d{2}(?::?\d{2})?| UTC| [a-zA-Z]+\/[a-zA-Z_]+(?:\/[a-zA-Z_]+)?)$/, Zo = 36e5, Qo = 6e4, $o = 2, Z = {
	dateTimePattern: /^([0-9W+-]+)(T| )(.*)/,
	datePattern: /^([0-9W+-]+)(.*)/,
	plainTime: /:/,
	YY: /^(\d{2})$/,
	YYY: [
		/^([+-]\d{2})$/,
		/^([+-]\d{3})$/,
		/^([+-]\d{4})$/
	],
	YYYY: /^(\d{4})/,
	YYYYY: [
		/^([+-]\d{4})/,
		/^([+-]\d{5})/,
		/^([+-]\d{6})/
	],
	MM: /^-(\d{2})$/,
	DDD: /^-?(\d{3})$/,
	MMDD: /^-?(\d{2})-?(\d{2})$/,
	Www: /^-?W(\d{2})$/,
	WwwD: /^-?W(\d{2})-?(\d{1})$/,
	HH: /^(\d{2}([.,]\d*)?)$/,
	HHMM: /^(\d{2}):?(\d{2}([.,]\d*)?)$/,
	HHMMSS: /^(\d{2}):?(\d{2}):?(\d{2}([.,]\d*)?)$/,
	timeZone: Xo
};
function es(e, t = {}) {
	if (arguments.length < 1) throw TypeError("1 argument required, but only " + arguments.length + " present");
	if (e === null) return /* @__PURE__ */ new Date(NaN);
	let n = t.additionalDigits == null ? $o : Number(t.additionalDigits);
	if (n !== 2 && n !== 1 && n !== 0) throw RangeError("additionalDigits must be 0, 1 or 2");
	if (e instanceof Date || typeof e == "object" && Object.prototype.toString.call(e) === "[object Date]") return new Date(e.getTime());
	if (typeof e == "number" || Object.prototype.toString.call(e) === "[object Number]") return new Date(e);
	if (Object.prototype.toString.call(e) !== "[object String]") return /* @__PURE__ */ new Date(NaN);
	let r = ts(e), { year: i, restDateString: a } = ns(r.date, n), o = rs(a, i);
	if (o === null || isNaN(o.getTime())) return /* @__PURE__ */ new Date(NaN);
	if (o) {
		let e = o.getTime(), n = 0, i;
		if (r.time && (n = is(r.time), n === null || isNaN(n))) return /* @__PURE__ */ new Date(NaN);
		if (r.timeZone || t.timeZone) {
			if (i = Ho(r.timeZone || t.timeZone, new Date(e + n)), isNaN(i)) return /* @__PURE__ */ new Date(NaN);
		} else i = Yo(new Date(e + n)), i = Yo(new Date(e + n + i));
		return new Date(e + n + i);
	} else return /* @__PURE__ */ new Date(NaN);
}
function ts(e) {
	let t = {}, n = Z.dateTimePattern.exec(e), r;
	if (n ? (t.date = n[1], r = n[3]) : (n = Z.datePattern.exec(e), n ? (t.date = n[1], r = n[2]) : (t.date = null, r = e)), r) {
		let e = Z.timeZone.exec(r);
		e ? (t.time = r.replace(e[1], ""), t.timeZone = e[1].trim()) : t.time = r;
	}
	return t;
}
function ns(e, t) {
	if (e) {
		let n = Z.YYY[t], r = Z.YYYYY[t], i = Z.YYYY.exec(e) || r.exec(e);
		if (i) {
			let t = i[1];
			return {
				year: parseInt(t, 10),
				restDateString: e.slice(t.length)
			};
		}
		if (i = Z.YY.exec(e) || n.exec(e), i) {
			let t = i[1];
			return {
				year: parseInt(t, 10) * 100,
				restDateString: e.slice(t.length)
			};
		}
	}
	return { year: null };
}
function rs(e, t) {
	if (t === null) return null;
	let n, r, i;
	if (!e || !e.length) return n = /* @__PURE__ */ new Date(0), n.setUTCFullYear(t), n;
	let a = Z.MM.exec(e);
	if (a) return n = /* @__PURE__ */ new Date(0), r = parseInt(a[1], 10) - 1, ls(t, r) ? (n.setUTCFullYear(t, r), n) : /* @__PURE__ */ new Date(NaN);
	if (a = Z.DDD.exec(e), a) {
		n = /* @__PURE__ */ new Date(0);
		let e = parseInt(a[1], 10);
		return us(t, e) ? (n.setUTCFullYear(t, 0, e), n) : /* @__PURE__ */ new Date(NaN);
	}
	if (a = Z.MMDD.exec(e), a) {
		n = /* @__PURE__ */ new Date(0), r = parseInt(a[1], 10) - 1;
		let e = parseInt(a[2], 10);
		return ls(t, r, e) ? (n.setUTCFullYear(t, r, e), n) : /* @__PURE__ */ new Date(NaN);
	}
	if (a = Z.Www.exec(e), a) return i = parseInt(a[1], 10) - 1, ds(i) ? as(t, i) : /* @__PURE__ */ new Date(NaN);
	if (a = Z.WwwD.exec(e), a) {
		i = parseInt(a[1], 10) - 1;
		let e = parseInt(a[2], 10) - 1;
		return ds(i, e) ? as(t, i, e) : /* @__PURE__ */ new Date(NaN);
	}
	return null;
}
function is(e) {
	let t, n, r = Z.HH.exec(e);
	if (r) return t = parseFloat(r[1].replace(",", ".")), fs(t) ? t % 24 * Zo : NaN;
	if (r = Z.HHMM.exec(e), r) return t = parseInt(r[1], 10), n = parseFloat(r[2].replace(",", ".")), fs(t, n) ? t % 24 * Zo + n * Qo : NaN;
	if (r = Z.HHMMSS.exec(e), r) {
		t = parseInt(r[1], 10), n = parseInt(r[2], 10);
		let e = parseFloat(r[3].replace(",", "."));
		return fs(t, n, e) ? t % 24 * Zo + n * Qo + e * 1e3 : NaN;
	}
	return null;
}
function as(e, t, n) {
	t ||= 0, n ||= 0;
	let r = /* @__PURE__ */ new Date(0);
	r.setUTCFullYear(e, 0, 4);
	let i = r.getUTCDay() || 7, a = t * 7 + n + 1 - i;
	return r.setUTCDate(r.getUTCDate() + a), r;
}
var os = [
	31,
	28,
	31,
	30,
	31,
	30,
	31,
	31,
	30,
	31,
	30,
	31
], ss = [
	31,
	29,
	31,
	30,
	31,
	30,
	31,
	31,
	30,
	31,
	30,
	31
];
function cs(e) {
	return e % 400 == 0 || e % 4 == 0 && e % 100 != 0;
}
function ls(e, t, n) {
	if (t < 0 || t > 11) return !1;
	if (n != null) {
		if (n < 1) return !1;
		let r = cs(e);
		if (r && n > ss[t] || !r && n > os[t]) return !1;
	}
	return !0;
}
function us(e, t) {
	if (t < 1) return !1;
	let n = cs(e);
	return !(n && t > 366 || !n && t > 365);
}
function ds(e, t) {
	return !(e < 0 || e > 52 || t != null && (t < 0 || t > 6));
}
function fs(e, t, n) {
	return !(e < 0 || e >= 25 || t != null && (t < 0 || t >= 60) || n != null && (n < 0 || n >= 60));
}
//#endregion
//#region node_modules/.pnpm/date-fns-tz@3.2.0_date-fns@4.4.0/node_modules/date-fns-tz/dist/esm/toZonedTime/index.js
function ps(e, t, n) {
	e = es(e, n);
	let r = Ho(t, e, !0), i = new Date(e.getTime() - r), a = /* @__PURE__ */ new Date(0);
	return a.setFullYear(i.getUTCFullYear(), i.getUTCMonth(), i.getUTCDate()), a.setHours(i.getUTCHours(), i.getUTCMinutes(), i.getUTCSeconds(), i.getUTCMilliseconds()), a;
}
//#endregion
//#region node_modules/.pnpm/date-fns-tz@3.2.0_date-fns@4.4.0/node_modules/date-fns-tz/dist/esm/fromZonedTime/index.js
function ms(e, t, n) {
	if (typeof e == "string" && !e.match(Xo)) return es(e, {
		...n,
		timeZone: t
	});
	e = es(e, n);
	let r = Ro(e.getFullYear(), e.getMonth(), e.getDate(), e.getHours(), e.getMinutes(), e.getSeconds(), e.getMilliseconds()).getTime(), i = Ho(t, new Date(r));
	return new Date(r + i);
}
//#endregion
//#region electron/main/reminders/chineseReminderParser.ts
var hs = {
	一: 1,
	二: 2,
	三: 3,
	四: 4,
	五: 5,
	六: 6,
	日: 0,
	天: 0
}, gs = {
	一: 1,
	二: 2,
	两: 2,
	三: 3,
	四: 4,
	五: 5,
	六: 6,
	七: 7,
	八: 8,
	九: 9,
	十: 10
};
function _s(e, t, n) {
	let r = e.replace(/[：]/g, ":").replace(/\s+/g, " ").trim(), i = [], a = [], o = [], s = ps(t, n), c = vs(r), l = /(提醒我|提醒一下|记得|别忘了|到时候叫我)/.test(r), u = xs(r, s, n), d = c ? void 0 : ys(r, s, n, a), f = c ? void 0 : bs(r, s, n, o);
	if (c) {
		i.push(c.matched);
		let e = Do(t, c.minutes).toISOString();
		return $(!0, Ss(r, [c.matched]), n, e, void 0, "high", i, a, o);
	}
	if (d?.matched && i.push(d.matched), f?.matched && i.push(f.matched), u?.matched && i.push(u.matched), l && i.push(r.match(/提醒我|提醒一下|记得|别忘了|到时候叫我/)?.[0] ?? ""), !(d || f || u)) return $(!1, r, n, void 0, void 0, "low", [], [], []);
	let p = Ss(r, i);
	!f && !u && a.push("未识别具体时间，请在确认面板中选择时间。"), d?.invalid && a.push("日期无效，请修改后再创建提醒。");
	let m;
	if (d?.date && f?.time && !d.invalid) m = Q(d.date, f.time.hour, f.time.minute, n), new Date(m).getTime() <= t.getTime() && a.push("解析结果已在过去，请确认日期和时间。");
	else if (!d?.date && f?.time && !f.ambiguous) {
		let e = new Date(s.getFullYear(), s.getMonth(), s.getDate(), f.time.hour, f.time.minute), t = e.getTime() <= s.getTime() ? Eo(e, 1) : e;
		t !== e && a.push("今天该时间已过，已选择明天。"), m = Q(t, t.getHours(), t.getMinutes(), n);
	}
	if (u?.rule) return m = u.rule.startAt, $(!0, p, n, m, u.rule, a.length ? "medium" : "high", i, a, o);
	f?.ambiguous && a.push("未指定上午或下午，请选择候选时间。");
	let ee = o.length || a.length ? "low" : m ? "high" : "medium";
	return $(!0, p, n, m, void 0, ee, i, a, o);
}
function vs(e) {
	if (/半小时后/.test(e)) return {
		minutes: 30,
		matched: "半小时后"
	};
	if (/一刻钟后/.test(e)) return {
		minutes: 15,
		matched: "一刻钟后"
	};
	let t = e.match(/(\d+|[一二两三四五六七八九十])\s*(分钟|小时|天)后/);
	if (t) return {
		minutes: (/^\d+$/.test(t[1]) ? Number(t[1]) : gs[t[1]]) * (t[2] === "分钟" ? 1 : t[2] === "小时" ? 60 : 1440),
		matched: t[0]
	};
}
function ys(e, t, n, r) {
	let i = t.getFullYear(), a = t.getMonth(), o = t.getDate(), s = e.match(/大后天|后天|明天|今天/);
	if (s) {
		let e = s[0] === "今天" ? 0 : s[0] === "明天" ? 1 : s[0] === "后天" ? 2 : 3;
		return {
			date: Eo(new Date(i, a, o), e),
			matched: s[0],
			invalid: !1
		};
	}
	let c = e.match(/(?:(\d{4})年)?(\d{1,2})月(\d{1,2})日/);
	if (c) {
		let e = new Date(Number(c[1] ?? i), Number(c[2]) - 1, Number(c[3])), t = !ko(e) || e.getMonth() !== Number(c[2]) - 1 || e.getDate() !== Number(c[3]);
		return !c[1] && e.getTime() < new Date(i, a, o).getTime() && (e.setFullYear(i + 1), r.push("日期已过，已选择下一年。")), {
			date: e,
			matched: c[0],
			invalid: t
		};
	}
	let l = e.match(/(下周|本周|这周|星期|周)([一二三四五六日天])/);
	if (l) {
		let e = (hs[l[2]] - t.getDay() + 7) % 7;
		return l[1] === "下周" && (e += 7), (l[1] === "本周" || l[1] === "这周") && e === 0 && r.push("该日期可能指今天，请结合时间确认。"), {
			date: Eo(new Date(i, a, o), e),
			matched: l[0],
			invalid: !1
		};
	}
}
function bs(e, t, n, r) {
	let i = e.match(/(早上|早晨|上午|中午|下午|晚上|凌晨)?\s*(\d{1,2})(?:点|:)(?:(半|一刻|三刻)|(\d{1,2}))?(?:分)?/);
	if (!i) return;
	let a = i[1], o = Number(i[2]), s = i[3] === "半" ? 30 : i[3] === "一刻" ? 15 : i[3] === "三刻" ? 45 : Number(i[4] ?? 0);
	if (o > 23 || s > 59) return {
		matched: i[0],
		time: {
			hour: o,
			minute: s
		},
		ambiguous: !1
	};
	if (!a && o <= 12) {
		let e = new Date(t.getFullYear(), t.getMonth(), t.getDate());
		return r.push({
			label: `上午 ${o}:${String(s).padStart(2, "0")}`,
			scheduledAt: Q(e, o % 12, s, n)
		}), r.push({
			label: `下午 ${o}:${String(s).padStart(2, "0")}`,
			scheduledAt: Q(e, o === 12 ? 12 : o + 12, s, n)
		}), {
			matched: i[0],
			time: {
				hour: o,
				minute: s
			},
			ambiguous: !0
		};
	}
	return (a === "下午" || a === "晚上") && (o = o === 12 ? 12 : o + 12), a === "中午" && o < 11 && (o += 12), {
		matched: i[0],
		time: {
			hour: o,
			minute: s
		},
		ambiguous: !1
	};
}
function xs(e, t, n) {
	let r = bs(e, t, n, [])?.time ?? {
		hour: 9,
		minute: 0
	}, i = Q(new Date(t.getFullYear(), t.getMonth(), t.getDate()), r.hour, r.minute, n);
	if (/每天/.test(e)) return {
		matched: "每天",
		rule: {
			frequency: "daily",
			interval: 1,
			hour: r.hour,
			minute: r.minute,
			startAt: i
		}
	};
	let a = e.match(/每周([一二三四五六日天、和]+)/);
	if (a) return {
		matched: a[0],
		rule: {
			frequency: "weekly",
			interval: 1,
			byWeekday: [...a[1]].filter((e) => hs[e] !== void 0).map((e) => hs[e]),
			hour: r.hour,
			minute: r.minute,
			startAt: i
		}
	};
	let o = e.match(/每月(\d{1,2})号/);
	if (o) return {
		matched: o[0],
		rule: {
			frequency: "monthly",
			interval: 1,
			byMonthDay: [Number(o[1])],
			hour: r.hour,
			minute: r.minute,
			startAt: i
		}
	};
}
function Ss(e, t) {
	return [
		...t,
		"提醒我",
		"提醒一下",
		"记得",
		"别忘了",
		"到时候叫我"
	].filter(Boolean).reduce((e, t) => e.replace(t, ""), e).replace(/[，。,.！!]/g, "").trim() || e;
}
function Q(e, t, n, r) {
	return ms(new Date(e.getFullYear(), e.getMonth(), e.getDate(), t, n), r).toISOString();
}
function $(e, t, n, r, i, a, o, s, c) {
	return {
		matched: e,
		title: t,
		scheduledAt: r,
		timezone: n,
		recurrence: i,
		confidence: a,
		matchedText: o.filter(Boolean),
		warnings: s,
		alternatives: c
	};
}
//#endregion
//#region electron/main/services/reminderService.ts
var Cs = class {
	repository;
	constructor(e) {
		this.repository = e;
	}
	parse(e) {
		return _s(e.text, /* @__PURE__ */ new Date(), e.timezone);
	}
	create(e) {
		return this.repository.createOnce(e);
	}
	listAgenda(e) {
		return this.repository.listAgenda(e);
	}
	claimDue(e) {
		return this.repository.claimDue(e);
	}
	recoverMissed(e) {
		return this.repository.recoverMissed(e);
	}
	getNextScheduled() {
		return this.repository.getNextScheduled();
	}
	complete(e) {
		this.repository.handle(e, "completed");
	}
	dismiss(e) {
		this.repository.handle(e, "dismissed");
	}
	snooze(e, t) {
		return this.repository.snooze(e, t);
	}
}, ws = m(import.meta.url), Ts = f.dirname(ws);
function Es() {
	let e = f.join(Ts, "../dist/tray-icon.ico");
	return u(e) ? e : f.join(Ts, "../public/tray-icon.ico");
}
//#endregion
//#region electron/main/app/tray.ts
function Ds(e, t) {
	let r = new i(l.createFromPath(Es()));
	return r.setToolTip("Desktop Workspace"), r.setContextMenu(n.buildFromTemplate([
		{
			label: "显示工作台",
			click: () => e.showMainWindow()
		},
		{
			label: "快速记录",
			click: () => e.openQuickCapture()
		},
		{
			label: "今日事项",
			click: () => e.showMainWindow()
		},
		{
			label: "便签技术样例",
			click: () => e.openStickyPreview()
		},
		{ type: "separator" },
		{
			label: "退出",
			click: t
		}
	])), r.on("click", () => e.showMainWindow()), r;
}
//#endregion
//#region electron/main/windows/windowManager.ts
var Os = m(import.meta.url), ks = f.dirname(Os), As = f.join(ks, "../dist/index.html"), js = class {
	mainWindow;
	quickCaptureWindow;
	stickyPreviewWindow;
	isQuitting = !1;
	createMainWindow() {
		return this.mainWindow = this.createWindow({
			width: 1200,
			height: 760,
			minWidth: 960,
			minHeight: 640
		}), this.loadRenderer(this.mainWindow), this.mainWindow.on("close", (e) => {
			this.isQuitting || (e.preventDefault(), this.mainWindow?.hide());
		}), this.mainWindow.on("closed", () => {
			this.mainWindow = void 0;
		}), this.mainWindow;
	}
	showMainWindow() {
		return this.mainWindow ? (this.mainWindow.isMinimized() && this.mainWindow.restore(), this.mainWindow.show(), this.mainWindow.focus(), this.mainWindow) : this.createMainWindow();
	}
	async controlMainWindow(e) {
		let t = this.mainWindow;
		if (t && (e === "minimize" && t.minimize(), e === "close" && t.close(), e === "toggle-maximize")) return t.isMaximized() ? t.unmaximize() : t.maximize(), t.isMaximized();
	}
	openQuickCapture() {
		if (this.quickCaptureWindow) {
			this.quickCaptureWindow.show(), this.quickCaptureWindow.focus();
			return;
		}
		this.quickCaptureWindow = this.createWindow({
			width: 600,
			height: 240,
			minWidth: 560,
			minHeight: 160,
			alwaysOnTop: !0
		}), this.loadRenderer(this.quickCaptureWindow, { window: "quick-capture" }), this.quickCaptureWindow.on("closed", () => {
			this.quickCaptureWindow = void 0;
		});
	}
	openStickyPreview() {
		if (this.stickyPreviewWindow) {
			this.stickyPreviewWindow.show(), this.stickyPreviewWindow.focus();
			return;
		}
		this.stickyPreviewWindow = this.createWindow({
			width: 320,
			height: 240,
			minWidth: 220,
			minHeight: 140,
			alwaysOnTop: !0
		}), this.loadRenderer(this.stickyPreviewWindow, { window: "sticky-preview" }), this.stickyPreviewWindow.on("closed", () => {
			this.stickyPreviewWindow = void 0;
		});
	}
	setQuitting() {
		this.isQuitting = !0;
	}
	createWindow(e) {
		let n = new t({
			...e,
			frame: !1,
			show: !1,
			backgroundColor: "#f7f9fd",
			icon: Es(),
			webPreferences: {
				preload: f.join(ks, "preload.cjs"),
				nodeIntegration: !1,
				contextIsolation: !0,
				sandbox: !0
			}
		});
		return n.once("ready-to-show", () => n.show()), n.webContents.setWindowOpenHandler(() => ({ action: "deny" })), n.webContents.on("will-navigate", (e, t) => {
			t !== n.webContents.getURL() && e.preventDefault();
		}), n;
	}
	loadRenderer(e, t = {}) {
		let n = process.env.VITE_DEV_SERVER_URL;
		if (n) {
			let r = new URL(n);
			return Object.entries(t).forEach(([e, t]) => r.searchParams.set(e, t)), e.loadURL(r.toString());
		}
		return e.loadFile(As, { query: t });
	}
}, Ms = process.platform === "darwin" ? "Command+Option+Space" : "Control+Alt+Space", Ns;
function Ps() {
	if (!a.requestSingleInstanceLock()) {
		a.quit();
		return;
	}
	let e = new ne(), t = new js(), n, r = !1, i = !1;
	a.on("second-instance", () => t.showMainWindow()), a.whenReady().then(() => {
		try {
			e.initialize(a.getPath("userData"));
		} catch (e) {
			let t = e instanceof Error ? e.message : String(e);
			console.error("[Desktop Workspace] 本地数据库初始化失败：", e), o.showErrorBox("本地数据库启动失败", `无法完成本地数据迁移，应用未进入读写模式。\n\n错误详情：${t}`);
			return;
		}
		let i = e.getConnection(), c = new yo(new go(i)), l = new Cs(new _o(i));
		n = new vo(l, ho(l, () => n, t)), r = s.register(Ms, () => t.openQuickCapture()), mo({
			database: e,
			itemService: c,
			reminderService: l,
			reminderScheduler: n,
			windowManager: t,
			isShortcutRegistered: () => r
		}), n.start(), Ns = Ds(t, () => a.quit()), t.createMainWindow();
	}), a.on("before-quit", () => {
		i = !0, t.setQuitting(), n?.stop(), Ns?.destroy(), Ns = void 0, s.unregisterAll(), e.close();
	}), a.on("window-all-closed", (e) => {
		i || e.preventDefault();
	}), a.on("activate", () => t.showMainWindow());
}
//#endregion
//#region electron/main.ts
Ps();
//#endregion
export {};
