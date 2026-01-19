chrome.commands.onCommand.addListener(async (command) => {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab?.id || !tab?.url) return;

  if (!tab.url.includes("grammarly.com")) return;

  let selectors;

  if (command === "accept-grammarly") {
    selectors = [
      'button[data-name="button:accept"]',
      'button[data-name="button:dismiss"]'
    ];
  } else if (command === "dismiss-grammarly") {
    selectors = [
      'button[data-name="button:dismiss"]'
    ];
  } else {
    return;
  }

  // Attach debugger
  await chrome.debugger.attach({ tabId: tab.id }, "1.3");

  try {
    // Find first available button (accept → dismiss fallback)
    const [{ result }] = await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      function: (selectors) => {
        for (const selector of selectors) {
          const btn = document.querySelector(selector);
          if (btn) {
            const r = btn.getBoundingClientRect();
            return {
              x: r.left + r.width / 2,
              y: r.top + r.height / 2
            };
          }
        }
        return null;
      },
      args: [selectors]
    });

    if (!result) return;

    const { x, y } = result;

    // Trusted mouse press
    await chrome.debugger.sendCommand(
      { tabId: tab.id },
      "Input.dispatchMouseEvent",
      {
        type: "mousePressed",
        x,
        y,
        button: "left",
        clickCount: 1
      }
    );

    // Trusted mouse release
    await chrome.debugger.sendCommand(
      { tabId: tab.id },
      "Input.dispatchMouseEvent",
      {
        type: "mouseReleased",
        x,
        y,
        button: "left",
        clickCount: 1
      }
    );
  } finally {
    // Always detach debugger
    await chrome.debugger.detach({ tabId: tab.id });
  }
});
