# print-ui: Pages for print-api

**[Example](https://sornisith.github.io/example/print-ui)**

Three pages for `print-api`: order with a live drawing of the paper and its cut line, follow the order and check the preview, and the job list of the shop.

![Order page](screenshot.png)

## Configuration

```go
printapi.Config{UI: printui.New(printui.Config{Prefix: "/print", Title: "Sok Print"})}
```

### Config

| Field | Type | Default |
| --- | --- | --- |
| `Prefix` | `string` | `"/print"` |
| `Title` | `string` | `"Print shop"` |
| `Theme` | `string` | `"auto"`, `"light"`, `"dark"` |
| `Scale` | `float64` | `1` |
| `CSS` | `string` | none |
| `Lang` | `string` | `"en"` |
| `Texts` | `map[string]string` | English |
| `LoginURL` | `string` | `"/login"`, for the shop |

## Custom

```go
printui.Config{
	CSS: ":root{--primary:#a30;--on:#fff}",
	Texts: map[string]string{ // all texts: web/page.html, web/print.js; # is any number
		"Quantity": "ចំនួន",
		"Urgent, costs #% more": "បន្ទាន់ បន្ថែម #%",
	},
}
```

## Theme

Colors, font, gap, corners, borders and shadows come from [theme-ui](https://github.com/SORNISITH/theme-ui). Without it: the default look, light or dark.

```go
themeui.New(themeui.Config{Router: router, Theme: themeui.Nord}).Init() // all UI modules
printui.Config{CSS: themeui.Dracula.CSS()}   // only this one
```

## API

- `printui.New(config Config) *Module`
- `(m *Module) Mount(router gin.IRouter, api string) error`: called by `print-api`

## Endpoints

| Method | Path | Returns |
| --- | --- | --- |
| `GET` | `/print?product=cards` | new order |
| `GET` | `/print/order` | order of the customer, with code and phone |
| `GET` | `/print/admin?status=printing` | job list, needs `printapi.Config{Admin}` |
| `GET` | `/print/web/print.css` `/print/web/print.js` | style and script |

## Limits

- Colors: `--primary` `--on` buttons and links, `--bg` `--panel` `--head` areas. `.top{display:none}` hides the title line.
- The drawing shows JPEG and PNG, a PDF shows only its name.
- The summary of an order is in the language of `Products`.
