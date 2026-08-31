chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg?.type === "META") {
    sendResponse({
      title: document.title,
      url: location.href,
      description: document.querySelector('meta[name="description"]')?.content || "",
      canonical: document.querySelector('link[rel="canonical"]')?.href || "",
      selectedText: getSelection()?.toString().trim().slice(0, 2000) || ""
    });
  }
});

