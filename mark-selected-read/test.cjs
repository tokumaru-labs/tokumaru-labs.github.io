const test = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const vm = require("node:vm");
const manifest = require("./extension/manifest.json");
const source = readFileSync(join(__dirname, "extension", "mark-read.js"), "utf8");
const mail = { id: 17, type: "mail" };
const msg = (id, read = false) => ({ id, read });

function app(pages, { update, more } = {}) {
  let click, clock = 0;
  const calls = [], changed = [], badges = [], titles = [], timers = new Map();
  const page = i => ({ messages: pages[i], id: i + 1 < pages.length ? "next" : null });
  let index = 0;
  vm.runInNewContext(source, {
    clearTimeout(key) { timers.delete(key); },
    setTimeout(fn) { timers.set(++clock, fn); return clock; },
    messenger: {
      i18n: { getMessage: name => name },
      action: {
        onClicked: { addListener(fn) { assert.equal(click, undefined); click = fn; } },
        setBadgeText({ tabId, text }) { badges.push([tabId, text]); },
        setTitle({ title }) { titles.push(title); },
      },
      mailTabs: {
        async getSelectedMessages(tabId) {
          calls.push(["selected", tabId]);
          return page(0);
        },
      },
      messages: {
        async continueList(token) {
          calls.push(["more", token]);
          if (more) await more();
          return page(++index);
        },
        async update(id, props) {
          calls.push(["update", id]);
          changed.push([id, { ...props }]);
          if (update) await update(id);
        },
      },
    },
  });
  assert.equal(typeof click, "function");
  assert.deepEqual(calls, []);
  return { click, calls, changed, badges, titles, expire() {
    for (const fn of timers.values()) fn();
    timers.clear();
  } };
}

test("localized mail-space action, only the two declared permissions, local code only", () => {
  assert.deepEqual(manifest.permissions, ["messagesRead", "messagesUpdate"]);
  assert.deepEqual(manifest.action.allowed_spaces, ["mail"]);
  assert.deepEqual(manifest.action.default_windows, ["normal"]);
  assert.deepEqual(manifest.background.scripts, ["mark-read.js"]);
  for (const key of ["host_permissions", "optional_permissions", "experiment_apis", "content_scripts"]) {
    assert.equal(manifest[key], undefined);
  }
  assert.match(manifest.content_security_policy.extension_pages, /connect-src 'none'/);
  assert.doesNotMatch(source, /\b(fetch|WebSocket|XMLHttpRequest|console|localStorage)\b/);
  assert.deepEqual([...new Set(source.match(/messenger\.\w+\.\w+/g))].sort(), [
    "messenger.action.onClicked", "messenger.action.setBadgeText", "messenger.action.setTitle",
    "messenger.i18n.getMessage", "messenger.mailTabs.getSelectedMessages",
    "messenger.messages.continueList", "messenger.messages.update",
  ]);
  for (const lang of ["en","ja"]) {
    const strings = require("./extension/_locales/" + lang + "/messages.json");
    for (const key of ["extensionName","extensionDescription","buttonLabel","buttonTitle","noSelection","success","failure"]) {
      assert.ok(strings[key].message.trim().length);
    }
    assert.equal(strings.buttonLabel.message, lang === "ja" ? "既読にする" : "Mark as Read");
  }
});

test("empty list, non-mail tab, and secondary clicks never change messages", async () => {
  const a = app([[]]);
  await a.click(mail, { button: 1 });
  await a.click(mail, { button: 2 });
  await a.click({ id: 1, type: "content" });
  await a.click({ id: 2, type: "messageDisplay" });
  await a.click(undefined);
  assert.deepEqual(a.calls, []);
  await a.click(mail);
  assert.deepEqual(a.calls, [["selected",17]]);
  assert.equal(a.titles.at(-1), "noSelection");
  assert.deepEqual(a.changed, []);
});

test("unread only, skip duplicates and leave tags, flags, and read messages alone", async () => {
  const item = msg(62);
  Object.defineProperty(item, "subject", { get() { throw new Error("do not read"); } });
  const a = app([[msg(11, true), item, item, msg(31)]]);
  await a.click(mail, {button:0});
  assert.deepEqual(a.changed, [[62,{read:true}],[31,{read:true}]]);
  assert.deepEqual(a.badges, [[17,"✓"]]);
  a.expire();
  assert.deepEqual(a.badges.at(-1), [17,""]);
  assert.equal(a.titles.at(-1), "buttonTitle");
});

test("a fully read selection stays read even after repeated clicks", async () => {
  const a = app([[msg(81, true)]]);
  await a.click(mail);
  await a.click(mail);
  assert.deepEqual(a.changed, []);
  assert.equal(a.titles.at(-1), "success");
});

test("snapshot all three pages before an unread filter changes the live selection", async () => {
  const pages = [100, 100, 5].map((n,i) => Array.from({length:n}, (_,j)=>msg(i*100+j+1)));
  const a = app(pages, { update() { pages.splice(0, pages.length, [msg(999)]); } });
  await a.click(mail);
  assert.deepEqual(a.calls.slice(0,4), [["selected",17],["more","next"],["more","next"],["update",1]]);
  assert.deepEqual(a.changed, Array.from({length:205}, (_,j)=>[j+1,{read:true}]));
});

test("no writes with an incomplete selection or rejected continuation", async () => {
  for (const a of [app([[msg(1)], [{ id: 2 }]]),
    app([[msg(1)],[msg(2)]], { more() { throw new Error("test"); } })]) {
    await a.click(mail);
    assert.deepEqual(a.changed, []);
    assert.equal(a.titles.at(-1), "failure");
  }
});

test("one failure does not block later selected messages or report success", async () => {
  const a = app([[msg(1), msg(2), msg(3)]],{update(id){if(id===2)throw new Error("moved");}});
  await a.click(mail);
  assert.deepEqual(a.changed.map(x=>x[0]), [1,2,3]);
  assert.deepEqual(a.badges.at(-1), [17,"!"]);
  assert.equal(a.titles.at(-1), "failure");
});

test("a second click while busy cannot pick up a different row", async () => {
  const a = app([[msg(77)]]);
  await Promise.all([a.click(mail), a.click(mail)]);
  assert.deepEqual(a.calls, [["selected",17],["update",77]]);
});
