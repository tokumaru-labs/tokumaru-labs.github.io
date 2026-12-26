"use strict";

const busy = new Set();
const feedbackTimers = new Map();

// Keep the label (and the positions of adjacent buttons) fixed.
async function feedback(tabId, badge, message) {
  await Promise.allSettled([
    messenger.action.setBadgeText({ tabId, text: badge }),
    messenger.action.setTitle({ tabId, title: messenger.i18n.getMessage(message) }),
  ]);
}

async function showResult(tabId, badge, message) {
  await feedback(tabId, badge, message);
  feedbackTimers.set(tabId, setTimeout(() => {
    feedbackTimers.delete(tabId);
    void feedback(tabId, "", "buttonTitle");
  }, 2400));
}

// Read the complete selection before making any changes. Updating the first
// message can remove a row from an unread view and change its live selection.
async function selectedUnread(tabId) {
  let page = await messenger.mailTabs.getSelectedMessages(tabId);
  const ids = new Set();
  let hasSelection = false;
  while (true) {
    for (const { id, read } of page.messages) {
      if (!Number.isInteger(id) || typeof read !== "boolean") {
        throw new Error("Invalid selection");
      }
      hasSelection = true;
      if (!read) ids.add(id);
    }
    if (page.id === null) return { ids, hasSelection };
    if (!page.id || typeof page.id !== "string") throw new Error("Invalid page");
    page = await messenger.messages.continueList(page.id);
  }
}

async function markSelectedRead(tab, click) {
  if (!Number.isInteger(tab?.id) || (click?.button != null && click.button !== 0)) return;
  const tabId = tab.id;
  if (busy.has(tabId)) return;
  busy.add(tabId);
  clearTimeout(feedbackTimers.get(tabId));
  feedbackTimers.delete(tabId);
  try {
    if (tab.type !== "mail") {
      await showResult(tabId, "–", "noSelection");
      return;
    }
    const { ids, hasSelection } = await selectedUnread(tabId);
    if (!hasSelection) {
      await showResult(tabId, "–", "noSelection");
      return;
    }
    let failed = false;
    for (const id of ids) {
      try {
        await messenger.messages.update(id, { read: true });
      } catch {
        // A moved or unavailable message must not block the other selections.
        failed = true;
      }
    }
    await showResult(tabId, failed ? "!" : "✓", failed ? "failure" : "success");
  } catch {
    await showResult(tabId, "!", "failure");
  } finally {
    busy.delete(tabId);
  }
}

messenger.action.onClicked.addListener(markSelectedRead);
