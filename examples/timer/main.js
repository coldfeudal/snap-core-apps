const start = document.querySelector("button");
const statusMessage = document.querySelector("[role=status]");
if (!start || !statusMessage) throw new Error("Missing timer controls");

start.addEventListener("click", () => {
  start.disabled = true;
  statusMessage.textContent = "Timer running";
  setTimeout(async () => {
    try {
      const result = await window.snapApp.call({
        apiVersion: 1,
        method: "notifications.send",
        payload: { title: "Timer complete" },
      });
      statusMessage.textContent = result.ok ? "Notification sent" : "Timer complete. Allow notifications in Snap Core to receive a card.";
    } catch (error) {
      statusMessage.textContent = error instanceof Error ? error.message : "The notification could not be sent.";
    } finally { start.disabled = false; }
  }, 5000);
});
