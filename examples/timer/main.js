const start = document.querySelector("button");
const status = document.querySelector("[role=status]");

start.addEventListener("click", () => {
  start.disabled = true;
  status.textContent = "Timer running";
  setTimeout(async () => {
    try {
      const result = await window.snapApp.call({
        apiVersion: 1,
        method: "notifications.send",
        payload: { title: "Timer complete" },
      });
      status.textContent = result.ok ? "Notification sent" : "Timer complete. Allow notifications in Snap Core to receive a card.";
    } finally { start.disabled = false; }
  }, 5000);
});
