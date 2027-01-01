# App dialogs

Declare `"capabilities": ["alerts"]`. Call from the focused main or child
window. That window owns the dialog and regains focus on dismissal.
Unfocused callers also need `alerts-unfocused`. Windows share an app's
rate limits. Handle refusal without retrying automatically.

- `await snapApp.alert(message)` shows up to 500 characters of plain text
  and returns a boolean.
- `await snapApp.dialog({ html, actions, colors })` displays basic formatted
  text and returns the chosen ID or `null`. Supply 1–3 actions with distinct
  IDs (1–32 ASCII letters, digits, underscores or hyphens), labels (40 maximum) and optional
  `primary`, `secondary` or `ghost` variants.
- `await snapApp.dialogForm({ content })` returns ordered `[name, value]`
  pairs. Preserve repeated names. Unchecked boxes are omitted, checked
  Vibrant checkboxes return `"on"`. An empty submission returns `[]`.
  Dismissal, denial, revocation or invalid input returns `null`.

## Compose a form

Include `styles/dialog.css` in the package or omit `cssFile`.

```js
const entries = await snapApp.dialogForm({
    content: [
        { type: "text", text: "Profile settings" },
        { type: "fields", shape: "round", compact: true, fields: [
            { type: "input", name: "profile", label: "Profile", required: true },
            { type: "checkbox", name: "sync", label: "Enable sync", checked: true },
        ] },
        { type: "divider", size: "md" },
        { type: "text", text: "Storage" },
        { type: "space", size: "sm" },
        { type: "fields", fields: [
            { type: "select", name: "mode", label: "Mode", value: "local",
              options: [{ label: "Local", value: "local" }, { label: "Cloud", value: "cloud" }] },
            { type: "textarea", name: "notes", label: "Notes", maxLength: 300 },
        ] },
        { type: "iframe", html: "<p>Settings apply to this profile.</p>",
          cssFile: "styles/dialog.css", height: 80 },
    ],
    colors: { primary: "#86c900", fieldBackground: "#222225", fieldBorder: "#594979" },
})
```

Use up to 16 blocks. Text preserves line breaks and escapes markup.
`space` adds 4, 8 or 16 px (`sm`, default `md`, `lg`). A `divider` adds
a thin line in that space. Core renders up to 24 fields across groups.
Use `compact` for closer rows and `round` or `square` for shape. Labels
allow 160 characters. Inputs and textareas take `placeholder`, `value` and
`maxLength` (1–2048). Selects take 1–64 options with distinct nonempty
values. Core validates required fields on Apply.

Use opaque `#RRGGBB` colors for `background`, `border`, `primary`,
`error`, `fieldBackground` and `fieldBorder`. Actions can override
background and border. Core chooses contrasting text.

## Static markup

A single optional iframe follows the other blocks. Supply a fragment with
zero or one top-level form. For a standalone form use
`snapApp.dialogForm({ html: '<form><input name="name"></form>' })`.
Use lowercase tags, double-quoted attributes and bare boolean flags.
Supported controls include text, email, search, tel and URL inputs,
checkboxes, radios, textareas and selects. Core collects frame values last.

HTML and inline `css` each allow 4,096 UTF-16 units. HTML allows up to 96
tags and eight nesting levels. Frame height is 80–320 px (default 190).
Resolve `cssFile` relative to the package root (UTF-8, up to 64 KiB).
It applies before inline CSS inside the frame. Scripts, remote resources,
links, file inputs and form destinations are blocked. Use field blocks
for interactive Vibrant components. See [`AppDialogRequest`](sdk/v1.md#appdialogrequest).
