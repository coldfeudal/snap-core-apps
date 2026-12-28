const status = document.getElementById("status");
if (status) {
  try {
    const previousLaunch = await window.snapApp.data.get("last-launch");
    await window.snapApp.data.set("last-launch", new Date().toISOString());
    status.textContent = previousLaunch ? `Last opened: ${previousLaunch}` : "First launch";
  } catch {
    status.textContent = "Could not read the app's private data.";
  }
}
