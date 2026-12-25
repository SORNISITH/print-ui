const S = JSON.parse(document.getElementById("settings").textContent)
const $ = (id) => document.getElementById(id)
// Numbers stay: Texts {"The file has # pages": "..."} fits every number.
const t = (text) => {
  if (S.texts[text]) return S.texts[text]
  const numbers = text.match(/\d+/g) || [], found = S.texts[text.replace(/\d+/g, "#")]
  return found ? found.replace(/#/g, () => numbers.shift()) : text
}
for (const e of document.querySelectorAll("[data-t]")) e.textContent = t(e.textContent)
const make = (tag, text, name) => { const e = document.createElement(tag); if (text != null) e.textContent = text; if (name) e.className = name; return e }
const say = (message) => { const e = $("job_box")?.open ? $("job_error") : $("error"); e.textContent = message ? t(message) : ""; if (message) e.scrollIntoView({ block: "center" }) }

async function api(method, path, body) {
  const form = body instanceof FormData
  let r
  try {
    r = await fetch(S.api + path, { method, headers: form ? { Accept: "application/json" } : { "Content-Type": "application/json", Accept: "application/json" }, body: form ? body : body && JSON.stringify(body) })
  } catch { throw new Error("No connection, try again.") }
  if (r.ok && !(r.headers.get("Content-Type") || "").includes("json")) return r.blob()
  const data = await r.json().catch(() => ({}))
  if (r.status == 401) { location.href = S.login; throw new Error("Please sign in.") }
  if (!r.ok) throw Object.assign(new Error(data.error || "Something went wrong, try again."), { status: r.status })
  return data
}

// press: one click, one request; errors go to the page.
const press = (e, fn) => {
  const kind = e.tagName == "FORM" ? "submit" : e.tagName == "INPUT" ? "change" : "click"
  e.addEventListener(kind, async (event) => {
    event.preventDefault()
    const button = e.tagName == "FORM" ? e.querySelector(".main") : e
    if (button.disabled) return
    button.disabled = true
    say("")
    try { await fn() } catch (error) { say(error.message) }
    button.disabled = false
  })
}

// The menu of small screens closes after a click on a link.
const menu = document.querySelector(".menu"), openMenu = (open) => { $("nav").classList.toggle("open", open); menu.setAttribute("aria-expanded", $("nav").classList.contains("open")) }
menu.onclick = () => openMenu()
$("nav").onclick = (event) => { if (event.target.tagName == "A") openMenu(false) }
$("error").onclick = () => say("")
// reveal: the page comes when its data is here, so nothing jumps.
const reveal = () => { document.querySelector("main").hidden = false }
// strip: key numbers, a missing value is a dash.
const strip = (list) => $("cards").replaceChildren(...list.map(([name, value, look]) => { const c = make("div", null, "card"); c.append(make("div", t(name), "k"), make("div", value || "—", "v " + (look || ""))); return c }))
const cell = (name, ...inside) => { const e = make("td", null, name); e.append(...inside); return e }
for (const e of document.querySelectorAll("[data-p]")) e.placeholder = t(e.placeholder)

let currency = "USD"
const whole = () => ["KHR", "VND", "JPY", "KRW"].includes(currency) ? 1 : 100
const money = (n) => new Intl.NumberFormat(S.lang, { style: "currency", currency, minimumFractionDigits: whole() == 1 ? 0 : 2, maximumFractionDigits: whole() == 1 ? 0 : 2 }).format(n / whole())
const day = (text) => new Date(text + "T12:00").toLocaleDateString(S.lang, { weekday: "short", day: "numeric", month: "short" })
const steps = { new: "We check your file", proof: "You check the preview", approved: "In the queue", printing: "Printing", finishing: "Cutting and finishing", ready: "Ready", done: "Handed over", cancelled: "Cancelled" }
const remember = (o) => sessionStorage.setItem("print-order", JSON.stringify({ code: o.code, phone: o.phone }))

if (S.mode == "new") newOrder()
if (S.mode == "order") myOrder()
if (S.mode == "admin") shop()

async function newOrder() {
  let info
  try { info = await api("GET", "/products") } catch (error) { return say(error.message) }
  currency = info.currency
  let product, price, asked = 0, timer, image = ""
  const picks = (box, name, list, change) => {
    box.querySelectorAll("label").forEach((e) => e.remove())
    list.forEach((item, i) => {
      const label = make("label"), input = make("input")
      Object.assign(input, { type: "radio", name, value: item.value, checked: i == 0 })
      input.onchange = change
      label.append(input, make("span", item.text))
      box.append(label)
    })
  }
  const value = (name) => document.querySelector(`input[name="${name}"]:checked`)?.value
  const mm = () => value("size") == "own" ? [Math.round($("w").value * 10), Math.round($("h").value * 10)] : value("size").split("x").map(Number)
  const job = () => {
    const [w, h] = mm()
    return { product: product.id, w, h, quantity: Number($("quantity").value), pages: product.unit == "page" ? Number($("pages").value) : 0, rush: $("rush").checked,
      choices: product.options.map((o) => o.id + "=" + value("option-" + o.id)).join(" ") }
  }

  const choose = () => {
    product = info.products.find((p) => p.id == value("product"))
    const length = (n) => n >= 1000 ? n / 1000 + " m" : n / 10 + " cm"
    const sizes = product.sizes.map((s) => ({ value: s.w + "x" + s.h, text: (s.name ? t(s.name) + ", " : "") + length(s.w) + " × " + length(s.h) }))
    if (product.max[0]) sizes.push({ value: "own", text: t("Other size") })
    picks($("sizes"), "size", sizes, changed)
    $("w").value = product.sizes[0].w / 10; $("h").value = product.sizes[0].h / 10
    $("options").replaceChildren(...product.options.map((o) => {
      const box = make("fieldset", null, "picks")
      box.append(make("legend", t(o.name)))
      picks(box, "option-" + o.id, o.choices.map((c) => ({ value: c.id, text: t(c.name) })), changed)
      return box
    }))
    $("pages_box").hidden = product.unit != "page"
    $("amounts").replaceChildren(...(product.amounts || []).map((n) => {
      const button = make("button", n.toLocaleString(S.lang))
      button.type = "button"
      button.onclick = () => { $("quantity").value = n; changed() }
      return button
    }))
    $("quantity").value = product.amounts?.[0] || 1
    changed()
  }

  const changed = () => {
    $("own").hidden = value("size") != "own"
    draw()
    // The old price does not fit the new choice.
    price = null
    clearTimeout(timer)
    const id = ++asked
    timer = setTimeout(async () => {
      try {
        const answer = await api("POST", "/price", job())
        if (id != asked) return
        price = answer
        $("total").textContent = money(price.total)
        $("due").textContent = day(price.due)
        say("")
      } catch (error) { if (id == asked) { $("total").textContent = $("due").textContent = "—"; say(error.message) } }
    }, 200)
  }

  // draw: the paper in its real shape, with the part that is cut off.
  const draw = () => {
    const [w, h] = mm(), svg = $("sheet")
    if (!(w >= 10 && h >= 10)) return
    const long = Math.max(w, h), b = product.bleed, mark = long * 0.07, gap = b + long * 0.015, edge = gap + mark + long * 0.06, size = long * 0.045
    const add = (name, attributes, text) => {
      const e = document.createElementNS("http://www.w3.org/2000/svg", name)
      for (const key in attributes) e.setAttribute(key, attributes[key])
      if (text) e.textContent = text
      svg.append(e)
      return e
    }
    svg.replaceChildren()
    svg.setAttribute("viewBox", [-edge, -edge, w + 2 * edge, h + 2 * edge].join(" "))
    add("rect", { x: -b, y: -b, width: w + 2 * b, height: h + 2 * b, class: "sheet" })
    if (image) add("image", { x: -b, y: -b, width: w + 2 * b, height: h + 2 * b, href: image, preserveAspectRatio: "xMidYMid meet" })
    else {
      const name = $("file").files[0]?.name
      add("text", { x: w / 2, y: h / 2, "font-size": size * 1.2, class: "empty" }, name ? (name.length > 26 ? name.slice(0, 25) + "…" : name) : t("Your picture"))
    }
    for (const x of [0, w]) for (const [from, to] of [[-gap, -gap - mark], [h + gap, h + gap + mark]]) add("line", { x1: x, x2: x, y1: from, y2: to, class: "mark" })
    for (const y of [0, h]) for (const [from, to] of [[-gap, -gap - mark], [w + gap, w + gap + mark]]) add("line", { y1: y, y2: y, x1: from, x2: to, class: "mark" })
    if (b) add("rect", { x: 0, y: 0, width: w, height: h, class: "cut" })
    add("text", { x: w / 2, y: -gap - mark * 0.25, "font-size": size, class: "length" }, w / 10 + " cm")
    add("text", { x: 0, y: 0, "font-size": size, class: "length", transform: `translate(${-gap - mark * 0.25} ${h / 2}) rotate(-90)` }, h / 10 + " cm")
    $("legend").hidden = !b
  }

  $("file").addEventListener("change", () => {
    const file = $("file").files[0]
    if (image) URL.revokeObjectURL(image)
    image = file?.type.startsWith("image/") ? URL.createObjectURL(file) : ""
    $("file_name").textContent = file ? file.name : t("PDF, JPEG or PNG")
    if (file && file.size > info.max_size) say("The file is too big.")
    draw()
  })
  const drop = $("drop")
  drop.ondragover = (event) => { event.preventDefault(); drop.classList.add("over") }
  drop.ondragleave = () => drop.classList.remove("over")
  drop.ondrop = (event) => {
    event.preventDefault()
    drop.classList.remove("over")
    if (!event.dataTransfer.files.length) return
    $("file").files = event.dataTransfer.files
    $("file").dispatchEvent(new Event("change"))
  }
  for (const id of ["w", "h", "pages", "quantity", "rush"]) $(id).addEventListener("input", changed)
  $("rush_box").hidden = info.rush_percent < 0
  $("rush_text").textContent = t("Urgent, costs " + info.rush_percent + "% more")
  press($("job"), async () => {
    if (!price) throw new Error("Look at the price first, then order.")
    const form = new FormData()
    form.append("order", JSON.stringify({ ...job(), price: price.total, name: $("name").value, phone: $("phone").value, address: $("address").value, note: $("note").value }))
    if ($("file").files[0]) form.append("file", $("file").files[0])
    try { remember(await api("POST", "/orders", form)) } catch (error) {
      if (error.status == 409) changed()
      const pages = error.message.match(/^the file has (\d+) pages/)
      if (pages) { $("pages").value = pages[1]; changed(); throw new Error("Your file has " + pages[1] + " pages. We changed the price, look at it and order again.") }
      throw error
    }
    location.href = S.base + "/order"
  })
  picks($("products"), "product", info.products.map((p) => ({ value: p.id, text: t(p.name) })), choose)
  const wanted = new URLSearchParams(location.search).get("product")
  const start = [...document.querySelectorAll('input[name="product"]')].find((e) => e.value == wanted)
  if (start) start.checked = true
  choose()
  reveal()
}

function fill(list, rows) {
  list.replaceChildren(...rows.filter((r) => r[1]).flatMap(([name, text]) => [make("dt", t(name)), make("dd", text)]))
}

async function myOrder() {
  let who = JSON.parse(sessionStorage.getItem("print-order") || "null"), seen = null, picture = ""
  const load = async () => {
    const o = await api("POST", "/track", who)
    remember(who)
    await show(o)
  }
  const show = async (o) => {
    seen = o
    $("find").hidden = true
    $("order").hidden = false
    $("show_code").textContent = o.code
    const names = Object.keys(steps).filter((s) => s != "cancelled"), at = names.indexOf(o.status)
    strip([["Now", t(steps[o.status])], ["Ready on", ["done", "cancelled"].includes(o.status) ? "" : day(o.due)], ["Price", money(o.price)], ["Paid", o.paid ? money(o.paid) : ""]])
    $("steps").replaceChildren(...names.map((s, i) => {
      const tr = make("tr", null, i == at ? "now" : "")
      if (i == at) tr.setAttribute("aria-current", "step")
      tr.append(cell("num muted", String(i + 1)), cell("", t(steps[s])), cell("num", i < at || o.status == "done" ? make("span", t("Done"), "badge ok") : i == at ? make("span", t("Now"), "badge info") : "—"))
      return tr
    }))
    $("message").textContent = o.message
    $("message").hidden = !o.message
    $("links").replaceChildren(...(o.links || []).map((l) => { const a = make("a", t(l.text), "button"); a.href = l.url; return a }))
    fill($("facts"), [["What", o.summary], ["Delivery to", o.address], ["File", o.file_name], ["You want to change", o.answer]])
    const early = o.status == "new" || o.status == "proof"
    $("checks").replaceChildren(...(early && o.checks ? o.checks.split("\n") : []).map((text) => make("li", t(text))))
    $("again").hidden = !early
    $("again").querySelector("b").textContent = t(o.file_name ? "Send a better file" : "Send your file")
    $("proof").hidden = o.status != "proof"
    $("yes").querySelector("button").textContent = t("Yes, print it for") + " " + money(o.price)
    $("proof_image").hidden = $("proof_link").hidden = true
    if (o.status == "proof" && o.proof) {
      const blob = await api("POST", "/proof", who)
      if (picture) URL.revokeObjectURL(picture)
      picture = URL.createObjectURL(blob)
      const image = o.proof_type.startsWith("image/")
      $("proof_image").hidden = !image
      $("proof_link").hidden = image
      if (image) { $("proof_image").src = picture; await $("proof_image").decode().catch(() => {}) }
      else $("proof_link").href = picture
    }
  }
  const reply = async (yes) => {
    try { await show(await api("POST", "/answer", { ...who, proof: seen.proof, price: seen.price, yes, text: $("text").value })) } catch (error) {
      if (error.status == 409) await load()
      throw error
    }
    $("text").value = ""
  }
  currency = (await api("GET", "/products").catch(() => ({ currency }))).currency
  press($("find"), async () => { who = { code: $("code").value, phone: $("phone").value }; await load() })
  press($("yes"), () => reply(true))
  press($("no"), () => reply(false))
  press($("file"), async () => {
    if (!$("file").files[0]) return
    const form = new FormData()
    form.append("code", who.code); form.append("phone", who.phone); form.append("file", $("file").files[0])
    await show(await api("POST", "/file", form))
    $("file").value = ""
  })
  $("other").onclick = () => { sessionStorage.removeItem("print-order"); $("order").hidden = true; $("find").hidden = false; say("") }
  if (who) load().catch((error) => { sessionStorage.removeItem("print-order"); say(error.message) }).finally(reveal)
  else reveal()
}

async function shop() {
  let page = 1, open = null
  const names = { "": "All open", ...steps, new: "Check the file", proof: "Waiting for a yes", done: "Handed over" }
  const next = { new: ["approved", "The customer said yes here"], proof: ["approved", "The customer said yes here"], approved: ["printing", "Start printing"], printing: ["finishing", "Printed, now finish it"], finishing: ["ready", "It is ready"], ready: ["done", "Handed over"] }
  const look = { ready: "ok", new: "warn", proof: "warn", printing: "info", finishing: "info", cancelled: "bad" }
  let tab = new URLSearchParams(location.search).get("status")
  if (!Object.hasOwn(names, tab ?? "?")) tab = ""
  for (const s in names) {
    const b = make("button", t(names[s]), s == tab ? "on" : "")
    b.type = "button"
    b.setAttribute("aria-pressed", s == tab)
    b.onclick = () => {
      tab = s
      for (const other of $("status").children) { other.classList.toggle("on", other == b); other.setAttribute("aria-pressed", other == b) }
      history.replaceState(null, "", s ? "?status=" + s : location.pathname)
      $("q").value = ""; page = 1
      load().catch((error) => say(error.message))
    }
    $("status").append(b)
  }
  currency = (await api("GET", "/products").catch(() => ({ currency }))).currency

  let asked = 0
  const load = async () => {
    const id = ++asked, orders = await api("GET", "/admin/orders?" + new URLSearchParams({ status: tab, q: $("q").value, page }))
    if (id != asked) return
    const now = new Date(), today = new Date(now - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10)
    $("rows").replaceChildren(...orders.map((o) => {
      const tr = make("tr"), what = make("td", null, "wrap"), button = make("button", o.code, "link"), left = o.price - o.paid, who = make("td", o.name, "ph-hide")
      button.type = "button"
      button.onclick = () => show(o, true)
      what.append(button, make("small", o.summary))
      who.append(make("small", o.phone))
      const due = make("td", day(o.due), o.due <= today && !["ready", "done", "cancelled"].includes(o.status) ? "late" : "")
      const step = make("td"); step.append(make("span", t(names[o.status]), "badge " + (look[o.status] || "")))
      if (o.answer || o.checks && o.status == "new") step.append(make("small", t(o.answer ? "The customer wants a change" : "Look at the file")))
      tr.append(due, what, who, step, make("td", left > 0 && o.status != "cancelled" ? money(left) : "—", "num ph-hide"))
      return tr
    }))
    $("empty").hidden = orders.length > 0
    $("next_page").hidden = orders.length < 50
  }
  const show = (o, start) => {
    open = o
    $("job_error").textContent = ""
    $("job_code").textContent = o.code
    fill($("facts"), [["What", o.summary], ["Step", t(names[o.status])], ["Customer", o.name + ", " + o.phone], ["Delivery to", o.address], ["Note", o.note], ["The customer wants to change", o.answer], ["File", o.file_name], ["Ready on", day(o.due)]])
    $("checks").replaceChildren(...(o.checks ? o.checks.split("\n") : []).map((text) => make("li", t(text))))
    const path = S.api + "/admin/orders/" + encodeURIComponent(o.code)
    $("download").href = path + "/file"; $("download").hidden = !o.file_name
    $("see_proof").href = path + "/proof"; $("see_proof").hidden = !o.proof
    $("proof_box").hidden = !["new", "proof", "approved"].includes(o.status)
    $("price").value = o.price / whole(); $("paid").value = o.paid / whole(); $("due").value = o.due; $("message").value = o.message; $("shop_note").value = o.shop_note || ""
    $("next").hidden = !next[o.status]
    if (next[o.status]) $("next").textContent = t(next[o.status][1])
    $("next").classList.toggle("go", o.status != "new" && o.status != "proof")
    $("cancel").hidden = ["done", "cancelled"].includes(o.status)
    if (start) $("job_box").showModal()
  }
  const change = async (body) => { show(await api("PUT", "/admin/orders/" + encodeURIComponent(open.code), body)); await load() }
  press($("filter"), async () => { page = 1; await load() })
  press($("more"), async () => { page++; await load() })
  press($("save"), () => change({ price: Math.round($("price").value * whole()), paid: Math.round($("paid").value * whole()), due: $("due").value, message: $("message").value, shop_note: $("shop_note").value }))
  press($("next"), () => change(next[open.status][0] == "approved" ? { agreed: true } : { status: next[open.status][0] }))
  press($("cancel"), async () => { if (confirm(t("Cancel this order?"))) await change({ status: "cancelled" }) })
  press($("proof_file"), async () => {
    if (!$("proof_file").files[0]) return
    const form = new FormData()
    form.append("file", $("proof_file").files[0])
    show(await api("POST", "/admin/orders/" + encodeURIComponent(open.code) + "/proof", form))
    $("proof_file").value = ""
    await load()
  })
  $("close").onclick = () => $("job_box").close()
  $("paper").onclick = () => print()
  load().catch((error) => say(error.message))
}
