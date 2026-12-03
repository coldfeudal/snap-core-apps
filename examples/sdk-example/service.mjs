const sdk = window.snapBackground

try {
    const loadEnabled = await sdk.data.get("background-load-enabled") === "true"
    const start = performance.now()
    // A burst is an opt-in load test. In production, send a notification for a real event.
    // Check Core's deadlines and retry delays when supplied, and yield on quota rejection.
    const requests = Array.from({ length: loadEnabled ? 120 : 1 }, (_, index) => sdk.notify({
        title: `Фоновое уведомление ${index + 1}`,
        clickAction: "background-stress",
    }))
    const dispatchMs = performance.now() - start
    const counts = {}
    for (const reply of await Promise.all(requests)) {
        const code = reply.ok ? "sent" : reply.code
        counts[code] = (counts[code] ?? 0) + 1
    }
    await sdk.data.remove("background-stress")
    const bytes = await sdk.data.getBytes("stress-background-input")
    if (bytes && (await sdk.data.keys()).includes("stress-background-input")) {
        await sdk.data.setBytes("stress-background-output", bytes.reverse())
    }
    if (await sdk.data.get("stress-background-sqlite") === "ready") {
        await sdk.database.execute("UPDATE shared_records SET value = ?", ["background"])
    }
    await sdk.data.set("background-stress", JSON.stringify({ dispatchMs, counts, }))
} finally {
    sdk.finish()
}
