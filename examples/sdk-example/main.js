const sdk = window.snapApp
const child = document.querySelector('#closeChild')

if (child) {
    child.onclick = () => sdk.windows.closeChild()
} else {
    const result = document.querySelector('#result')
    const closeDropdown = document.querySelector('#closeDropdown')
    const closeLocalServer = document.querySelector('#closeLocalServer')
    const serverBinding = document.querySelector('#serverBinding')
    const serverAddressLabel = document.querySelector('#serverAddressLabel')
    const serverAddress = document.querySelector('#serverAddress')
    const holdLocalServerReplies = document.querySelector('#holdLocalServerReplies')
    const localServerRequest = document.querySelector('#localServerRequest')
    let activeServer
    let listeningForLinks = false

    function updateServerAddressField() {
        const exact = serverBinding.value === 'interface'
        serverAddressLabel.hidden = !exact
        serverAddress.disabled = !exact
    }

    serverBinding.addEventListener('change', updateServerAddressField)
    updateServerAddressField()

    async function listenForLinks() {
        if (listeningForLinks) return
        listeningForLinks = true
        try {
            for (let uri; (uri = await sdk.protocols.next());) {
                document.querySelector('#receivedProtocol').textContent = uri
            }
        } finally { listeningForLinks = false }
    }
    void listenForLinks().catch(() => undefined)
    sdk.tray?.onAction((action) => { document.querySelector('#trayAction').textContent = action })
    document.querySelector('#closeTray').onclick = () => sdk.tray?.close()

    async function echo(lease) {
        try {
            for (let request; (request = await sdk.localServer.next(lease.id));) {
                localServerRequest.textContent = request.target
                if (holdLocalServerReplies.checked) continue
                const text = new TextDecoder().decode(request.body)
                await sdk.localServer.respond(lease.id, request.id, 200, text || request.target)
            }
        } finally {
            if (activeServer === lease) {
                activeServer = undefined
                closeLocalServer.disabled = true
                result.textContent = 'Локальный сервер остановлен.'
            }
        }
    }

    closeLocalServer.onclick = () => {
        if (activeServer) void sdk.localServer.close(activeServer.id).catch(() => undefined)
    }
    const examples = {
        requestPermission: () => sdk.requestPermission(document.querySelector('#capability').value),
        async notification() {
            const reply = await sdk.call({
                apiVersion: 1,
                method: 'notifications.send',
                payload: {
                    title: 'Пример уведомления',
                    actions: [{ id: 'ack', label: 'Подтвердить', variant: 'primary' }],
                },
            })
            if (reply.ok) return 'Уведомление отправлено.'
            if (reply.code === 'PERMISSION_DENIED') return 'Разрешите уведомления в настройках приложения.'
            // App API 1 returns a code here. Leave the next attempt to the user.
            if (reply.code === 'RATE_LIMITED' || reply.code === 'CAPACITY_REACHED') {
                return 'Ядро ограничило отправку. Попробуйте позже.'
            }
            return reply
        },
        async dialog() {
            const action = await sdk.dialog({
                html: '<p>Подтвердить действие?</p>',
                actions: [{ id: 'confirm', label: 'Подтвердить' }],
            })
            return action ?? 'Диалог закрыт или недоступен.'
        },
        async dropdown(button) {
            const { x, y, width, height } = button.getBoundingClientRect()
            return sdk.dropdown.open({
                anchor: { x, y, width, height },
                label: 'Выберите вариант',
                value: 'first',
                options: [{ value: 'first', label: 'Первый' }, { value: 'second', label: 'Второй' }],
            })
        },
        async enableBackgroundStress() {
            await sdk.data.set('background-load-enabled', 'true')
            return 'Следующий запуск службы выполнит нагрузочный сценарий.'
        },
        async disableBackgroundStress() {
            await sdk.data.remove('background-load-enabled')
            return 'Следующий запуск службы отправит одно уведомление.'
        },
        async backgroundResult() {
            const report = await sdk.data.get('background-stress')
            return report ? JSON.parse(report) : 'Фоновая служба запускается из настроек установленного приложения.'
        },
    }

    // Load tests deliberately saturate Core. In production, issue one request per user action
    // and bound concurrent work. Check every deadline, timeout and retry delay supplied by Core
    // and handle cancellation, denial and throttling before scheduling new work.
    const tests = {
        async clipboardReads() {
            const reads = await burst(10, () => sdk.desktop.readClipboardText())
            return { accepted: reads.filter((value) => value !== null).length }
        },
        async clipboardWrites() {
            const writes = await burst(10, (index) => sdk.desktop.writeClipboardText(`Snap SDK stress ${index}`))
            return { accepted: writes.filter(Boolean).length }
        },
        async desktopLinks() {
            const url = document.querySelector('#desktopUrl').value
            const opened = await burst(10, () => sdk.desktop.openWebLink(url))
            return { accepted: opened.filter(Boolean).length }
        },
        async desktopDocuments() {
            const opened = await burst(10, () => sdk.desktop.openDocument())
            return { accepted: opened.filter(Boolean).length }
        },
        async powerReads() {
            const results = await burst(10, () => sdk.power.readSource())
            return { sources: results.filter((source) => source !== null) }
        },
        async keepAwake() {
            const results = await burst(10, () => sdk.power.keepAwake())
            return { accepted: results.filter(Boolean).length }
        },
        releaseAwake: () => sdk.power.releaseAwake(),
        async trayIcons() {
            const opened = await burst(10, () => sdk.tray.open([{ id: 'stress-action', label: 'Действие SDK Stress' }]))
            return { accepted: opened.filter(Boolean).length }
        },
        async protocols() {
            const scheme = document.querySelector('#protocolScheme').value
            const grants = await burst(10, () => sdk.protocols.request(scheme))
            if (grants.includes(true)) void listenForLinks().catch(() => undefined)
            return { accepted: grants.filter(Boolean).length }
        },
        async fileAssociations() {
            const extension = document.querySelector('#fileExtension').value
            const grants = await burst(10, () => sdk.fileAssociations.request(extension))
            return { accepted: grants.filter(Boolean).length }
        },
        async associatedFile() {
            const file = await sdk.fileAssociations.next()
            if (!file) return null
            try {
                const bytes = await sdk.files.read(file.id, 0, 64 * 1024)
                return { name: file.name, contents: new TextDecoder().decode(bytes) }
            } finally { await sdk.files.close(file.id) }
        },
        async localServers() {
            if (activeServer) return { accepted: 0 }
            const [scope, family] = serverBinding.value.split(':')
            const address = serverAddress.value.trim()
            if (scope === 'interface' && !address) throw new Error('Укажите IP-адрес интерфейса.')
            const binding = scope === 'interface' ? { scope, address } : { scope, family: Number(family) }
            const leases = (await burst(10, () => sdk.localServer.open(binding))).filter(Boolean)
            const [lease] = leases
            if (lease) {
                activeServer = lease
                localServerRequest.textContent = ''
                closeLocalServer.disabled = false
                void echo(lease).catch(() => undefined)
            }
            return { accepted: leases.length, lease }
        },
        async notifications() {
            const payload = {
                title: 'Snap SDK stress',
                actions: [{ id: 'ack', label: 'Подтвердить', variant: 'primary' }],
            }
            const validation = await sdk.call({ apiVersion: 1, method: 'notifications.validate', payload })
            const start = performance.now()
            const requests = burst(120, () => sdk.call({ apiVersion: 1, method: 'notifications.send', payload }))
            const dispatchMs = performance.now() - start
            const replies = await requests
            const counts = {}
            for (const reply of replies) {
                const code = reply.ok ? 'sent' : reply.code
                counts[code] = (counts[code] ?? 0) + 1
            }
            return { validation, dispatchMs, counts }
        },
        dropdowns(button) {
            const { x, y, width, height } = button.getBoundingClientRect()
            closeDropdown.disabled = false
            return burst(10, (index) => sdk.dropdown.open({
                anchor: { x, y, width, height },
                label: `Список ${index + 1}`,
                value: 'first',
                options: [{ value: 'first', label: 'Первый' }, { value: 'second', label: 'Второй' }],
            })).finally(() => { closeDropdown.disabled = true })
        },
        alerts: () => burst(10, (index) => sdk.alert(`Диалог ${index + 1}`)),
        dialogs: () => burst(10, (index) => sdk.dialog({
            html: `<p><strong>Диалог ${index + 1}</strong></p><ul><li>Проверьте содержимое.</li></ul>`,
            actions: [
                { id: "cancel", label: "Отмена", variant: "secondary" },
                { id: "confirm", label: "Подтвердить" },
            ],
        })),
        permission: () => burst(10, () => sdk.requestPermission('notifications')),
        internetPermission: () => burst(10, () => sdk.requestPermission('internet')),
        async proxyProposals() {
            const origin = new URL(document.querySelector('#downloadUrl').value).origin
            const profile = document.querySelector('#proxyProfile').value.trim()
            const proposals = await Promise.allSettled(Array.from({ length: 10 }, () => sdk.internet.proposeProxy(profile, origin)))
            return { requested: proposals.length, statuses: proposals.flatMap((result) => result.status === 'fulfilled' ? [result.value] : []) }
        },
        children: () => burst(10, () => sdk.windows.openChild('child.html')),
        async downloads() {
            const url = document.querySelector('#downloadUrl').value
            const profile = document.querySelector('#proxyProfile').value.trim() || undefined
            const replies = await Promise.allSettled(Array.from({ length: 10 }, () => sdk.internet.open(url, profile)))
            const transfers = replies.flatMap((reply) => reply.status === 'fulfilled' ? [reply.value] : [])
            const rejected = replies.flatMap((reply) => reply.status === 'rejected' ? [reply.reason.message] : [])
            try {
                const results = await Promise.all(transfers.map(async ({ id, status }) => {
                    const bytes = await sdk.internet.read(id)
                    return { status, chunkBytes: bytes?.length ?? 0 }
                }))
                return { accepted: transfers.length, rejected, results }
            } finally { await Promise.all(transfers.map(({ id }) => sdk.internet.cancel(id))) }
        },
        async uploads() {
            const url = document.querySelector('#downloadUrl').value
            const chunks = [new Uint8Array(65536), new Uint8Array(65536), new Uint8Array(32768)]
            const profile = document.querySelector('#proxyProfile').value.trim() || undefined
            const opened = await Promise.allSettled(Array.from({ length: 10 }, () => sdk.internet.openUpload(url, 'POST', 163840, undefined, profile)))
            const transfers = opened.flatMap((reply) => reply.status === 'fulfilled' ? [reply.value] : [])
            const rejected = opened.flatMap((reply) => reply.status === 'rejected' ? [reply.reason.message] : [])
            const results = await Promise.all(transfers.map(async (id) => {
                try {
                    for (const chunk of chunks) if (!await sdk.internet.write(id, chunk)) break
                    const { status } = await sdk.internet.finishUpload(id)
                    return { status }
                } catch (error) {
                    return { error: error.message }
                } finally { await sdk.internet.cancel(id) }
            }))
            return { accepted: transfers.length, rejected, results }
        },
        async sockets() {
            const url = document.querySelector('#socketUrl').value
            const profile = document.querySelector('#proxyProfile').value.trim() || undefined
            const opened = await Promise.allSettled(Array.from({ length: 10 }, () => sdk.internet.openSocket(url, profile)))
            const ids = opened.flatMap((reply) => reply.status === 'fulfilled' ? [reply.value] : [])
            const rejected = opened.flatMap((reply) => reply.status === 'rejected' ? [reply.reason.message] : [])
            const results = await Promise.all(ids.map(async (id) => {
                const deadline = setTimeout(() => { void sdk.internet.cancel(id).catch(() => undefined) }, 3000)
                try {
                    await sdk.internet.writeSocket(id, 'Snap SDK Stress')
                    return { echo: await sdk.internet.readSocket(id) === 'Snap SDK Stress' }
                } catch (error) {
                    return { error: error.message }
                } finally {
                    clearTimeout(deadline)
                    await sdk.internet.cancel(id)
                }
            }))
            return { accepted: ids.length, rejected, results }
        },
        async data() {
            await sdk.data.remove('stress-value')
            const writes = await Promise.allSettled(Array.from({ length: 64 }, (_, index) => sdk.data.set('stress-value', String(index))))
            const last = await sdk.data.get('stress-value')
            await sdk.data.remove('stress-value')
            return { accepted: writes.filter((reply) => reply.status === 'fulfilled').length, last, removed: await sdk.data.get('stress-value') === null }
        },
        async database() {
            const db = sdk.database
            await db.ensureTable('stress_records', [
                { name: 'id', type: 'INTEGER', primaryKey: true },
                { name: 'value', type: 'TEXT', required: true },
            ])
            await db.execute('DELETE FROM stress_records')
            const results = await Promise.allSettled(Array.from({ length: 10 }, (_, index) =>
                db.execute('INSERT INTO stress_records (value) VALUES (?)', [`Запись ${index + 1}`])))
            const rows = await db.query('SELECT value FROM stress_records ORDER BY id')
            await db.execute('DELETE FROM stress_records')
            return { accepted: results.filter((result) => result.status === 'fulfilled').length, rows }
        },
        async postgres() {
            const profile = document.querySelector('#postgresProfile').value.trim()
            const replies = await Promise.allSettled(Array.from({ length: 10 }, (_, index) =>
                sdk.postgres.query(profile, 'SELECT $1::integer AS value', [index + 1])))
            const rows = replies.flatMap((reply) => reply.status === 'fulfilled' ? reply.value.rows : [])
            const rejected = replies.flatMap((reply) => reply.status === 'rejected' ? [reply.reason.message] : [])
            return { accepted: rows.length, rows, rejected }
        },
        async holdPostgres() {
            const profile = document.querySelector('#postgresProfile').value.trim()
            return sdk.postgres.query(profile, 'SELECT pg_sleep(27)')
        },
        async binaryData() {
            const key = 'stress-bytes'
            try {
                const writes = await Promise.allSettled(Array.from({ length: 64 }, (_, index) =>
                    sdk.data.setBytes(key, new Uint8Array([index, 0, 255]))))
                const keys = await sdk.data.keys()
                const bytes = await sdk.data.getBytes(key)
                return { accepted: writes.filter((reply) => reply.status === 'fulfilled').length, keys, bytes: bytes && [...bytes] }
            } finally { await sdk.data.remove(key) }
        },
        async files() {
            const selections = await burst(10, () => sdk.files.pick())
            const file = selections.find(Boolean)
            if (!file) return { accepted: 0 }

            try {
                const reads = await Promise.allSettled(Array.from({ length: 32 }, () => sdk.files.read(file.id, 0, 64 * 1024)))
                return {
                    accepted: selections.filter(Boolean).length,
                    reads: reads.filter((read) => read.status === 'fulfilled').length,
                    bytes: await sdk.files.read(file.id, 0, 1).then((bytes) => bytes.length),
                }
            } finally { await sdk.files.close(file.id) }
        },
        async exports() {
            const bytes = new TextEncoder().encode('Snap SDK stress export\n')
            const results = await burst(10, () => sdk.files.save(bytes))
            return { saved: results.filter(Boolean) }
        },
        async replacements() {
            const bytes = new TextEncoder().encode('Snap SDK stress replacement\n')
            const results = await burst(10, () => sdk.files.replace(bytes))
            return { saved: results.filter(Boolean) }
        },
        async folders() {
            const selections = await burst(10, () => sdk.files.pickFolder())
            const folder = selections.find(Boolean)
            if (!folder) return { accepted: 0 }

            try {
                const results = await Promise.allSettled(Array.from({ length: 32 }, () => sdk.files.listFolder(folder.id)))
                return {
                    accepted: selections.filter(Boolean).length,
                    lists: results.filter((result) => result.status === 'fulfilled').length,
                }
            } finally { await sdk.files.close(folder.id) }
        },
        async folderWrites() {
            const selections = await burst(10, () => sdk.files.pickWritableFolder())
            const folder = selections.find(Boolean)
            if (!folder) return { accepted: 0 }

            try {
                const prefix = `snap-sdk-stress-${Date.now()}`
                const bytes = new TextEncoder().encode('Snap SDK stress folder write\n')
                const requests = await Promise.allSettled(Array.from({ length: 32 }, (_, index) =>
                    sdk.files.writeInFolder(folder.id, `${prefix}-${index}.txt`, bytes)))
                const written = requests.flatMap((request) => request.status === 'fulfilled' && request.value ? [request.value] : [])
                const replaced = written.length === 1 ? await sdk.files.writeInFolder(folder.id, written[0].name, bytes, 'replace') : null
                return { accepted: selections.filter(Boolean).length, writes: written.length, replaced }
            } finally { await sdk.files.close(folder.id) }
        },
        async requestedFolder() {
            const directory = document.querySelector('#requestedPath').value
            const access = document.querySelector('#requestedAccess').value
            const folders = (await burst(10, () => sdk.files.requestFolder(directory, access))).filter(Boolean)
            for (const folder of folders) await sdk.files.close(folder.id)
            return { requested: 10, accepted: folders.length, access }
        },
        async filesystemRead() {
            const directory = document.querySelector('#requestedPath').value
            const grants = (await burst(10, () => sdk.files.requestFilesystemRead())).filter(Boolean)
            const grant = grants[0]
            if (!grant) return { accepted: 0, lists: 0 }

            try {
                const results = await Promise.allSettled(Array.from({ length: 32 }, () => sdk.files.listFilesystem(grant, directory)))
                return {
                    accepted: grants.length,
                    lists: results.filter((result) => result.status === 'fulfilled').length,
                }
            } finally { await Promise.all(grants.map((id) => sdk.files.close(id))) }
        },
    }

    function burst(count, invoke) {
        return Promise.all(Array.from({ length: count }, (_, index) => invoke(index)))
    }

    const actions = Object.entries({ ...examples, ...tests }).map(([id, run]) => [document.getElementById(id), run])
    const buttons = actions.map(([button]) => button)
    for (const [button, run] of actions) {
        button.onclick = async () => {
            for (const control of buttons) control.disabled = true
            result.textContent = ''
            window.stressRun = Promise.resolve().then(() => run(button))
            try { result.textContent = JSON.stringify(await window.stressRun, null, 2) }
            catch (error) { result.textContent = String(error) }
            finally { for (const control of buttons) control.disabled = false }
        }
    }
    closeDropdown.onclick = () => sdk.dropdown.close()
    sdk.onNotificationAction((action) => {
        result.dataset.action = action.actionId
        result.textContent += `\nДействие уведомления: ${action.actionId}`
    })
}
