# Z.ai Usage Helper

[![Install on Firefox](https://img.shields.io/badge/Install_on-Firefox-FF7139?style=for-the-badge&logo=firefox&logoColor=white)](https://addons.mozilla.org/en-US/firefox/addon/z-ai-usage-helper/)
[![Download zip](https://img.shields.io/badge/Download-GitHub_Release-181717?style=for-the-badge&logo=github&logoColor=white)](../../releases/latest)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow?style=for-the-badge)](./LICENSE)
[![Firefox add-on version](https://img.shields.io/amo/v/z-ai-usage-helper?label=Firefox%20version)](https://addons.mozilla.org/en-US/firefox/addon/z-ai-usage-helper/)

A small browser extension that fills in data the **z.ai GLM Coding Plan usage
page** fetches but doesn't render — most notably the **reset time for the
5-hour quota** (and a live countdown), plus a subscription summary block.

Works on Chrome, Edge, and Firefox. No background script, no telemetry, no
popup. Runs entirely as a content script on the one page it's needed on.

## What it adds

| Where | What |
| --- | --- |
| `5 Hours Quota` card | `Reset Time: YYYY-MM-DD HH:MM (in Xh Ym)` — was missing entirely |
| Below the cards | Subscription block: plan, price, next renewal (with auto-renew badge), validity range |

The page already requests this data from `/api/monitor/usage/quota/limit` and
`/api/biz/subscription/list`; the extension just makes the same authenticated
calls (it reads the token from `localStorage`) and renders the parts the
frontend leaves on the floor.

## Install

### Chrome / Edge / Brave (any Chromium browser)

1. Download the latest release zip from the
   [Releases page](../../releases/latest) → pick `zai-usage-helper-<version>.zip`.
2. Unzip it somewhere permanent (the extension loads from this folder, so don't
   delete it after).
3. Open `chrome://extensions` (or `edge://extensions`), enable **Developer
   mode** (top-right toggle), click **Load unpacked**, select the unzipped
   folder.
4. Open <https://z.ai/manage-apikey/coding-plan/personal/usage>.

### Firefox

- **From the add-ons store (recommended, permanent):**
  [**Install from addons.mozilla.org →**](https://addons.mozilla.org/en-US/firefox/addon/z-ai-usage-helper/)
- **Sideloading (temporary, for testing):** Firefox requires all extensions to
  be signed, so an unsigned load only sticks for the current browser session.
  Open `about:debugging#/runtime/this-firefox` → **Load Temporary Add-on** →
  pick `manifest.json` from the unzipped folder. The extension disappears on
  browser restart.

### Verify it works

You should see `Reset Time: YYYY-MM-DD HH:MM (in Xh Ym)` under **5 Hours
Quota**, and a subscription block below the three cards. If not, see
[Limitations](#limitations) below.

## How it works

- Reads the HS512 token from `localStorage` (`z-ai-open-platform-token-production`)
  plus the org/project headers z.ai itself uses.
- Calls the same two endpoints the page calls, with `credentials: 'include'`,
  so cookies + bearer token authenticate identically to the page's own calls.
- Detects the page's display timezone by comparing the rendered Weekly/Monthly
  reset-time strings to the underlying UTC timestamps, then formats the 5h
  reset in the same offset. Falls back to browser-local time if the strings
  aren't found.
- A `MutationObserver` keeps the injection alive when the page re-renders
  (e.g. user clicks **Refresh**); a 60s ticker keeps the countdown fresh. Both
  filter out mutations caused by their own writes to avoid loops.

## Permissions

| Permission | Why |
| --- | --- |
| `https://z.ai/*` | Inject the content script on the usage page |
| `https://api.z.ai/*` | Make the authenticated quota / subscription calls (same calls the page makes; needed so the extension's `fetch` is not opaque) |

No `tabs`, no `cookies`, no `storage`, no background script. The extension
never sees your token beyond reading it from `localStorage` to relay it to the
same endpoints the page itself hits.

## Limitations

- Only the personal usage page (`/manage-apikey/coding-plan/personal/usage`)
  — org/team dashboards aren't handled.
- English-only UI (matches the page itself).
- If the page changes its DOM structure or renames the cards, the card
  detection (`5 Hours Quota` / `Weekly Quota` / `Total Monthly Web Search`)
  will break. Open an issue or PR if that happens.

## License

MIT — see [LICENSE](./LICENSE).

---

# Z.ai Usage Helper (RU)

Небольшое расширение, которое добавляет на страницу использования
**z.ai GLM Coding Plan** данные, что фронтенд и так запрашивает, но не
показывает — главное, **время сброса 5-часового лимита** (с живым отсчётом), а
также блок с информацией о подписке.

Работает в Chrome, Edge и Firefox. Без background-скрипта, без телеметрии, без
popup — только content script на одной странице.

## Что добавляет

| Где | Что |
| --- | --- |
| Карточка `5 Hours Quota` | `Reset Time: YYYY-MM-DD HH:MM (in Xh Ym)` — раньше не было вообще |
| Под карточками | Блок подписки: план, цена, дата продления (с бейджем auto-renew), срок действия |

Страница уже запрашивает эти данные через `/api/monitor/usage/quota/limit` и
`/api/biz/subscription/list`; расширение делает те же авторизованные вызовы
(читает токен из `localStorage`) и рендерит то, что фронтенд проигнорировал.

## Установка

### Chrome / Edge / Brave (любой Chromium-браузер)

1. Скачай zip последнего релиза со [страницы Releases](../../releases/latest) →
   выбери `zai-usage-helper-<version>.zip`.
2. Распакуй в постоянное место (расширение грузится из этой папки, не удаляй
   её после).
3. Открой `chrome://extensions` (или `edge://extensions`), включи **Developer
   mode** (правый верхний тумблер), нажми **Load unpacked**, выбери
   распакованную папку.
4. Открой <https://z.ai/manage-apikey/coding-plan/personal/usage>.

### Firefox

- **Из каталога дополнений (рекомендуется, перманентно):**
  [**Установить с addons.mozilla.org →**](https://addons.mozilla.org/en-US/firefox/addon/z-ai-usage-helper/)
- **Установка вручную (временно, для теста):** Firefox требует обязательной
  подписи для всех расширений, поэтому неподписанная установка работает только
  до перезапуска браузера. Открой `about:debugging#/runtime/this-firefox` →
  **Load Temporary Add-on** → выбери `manifest.json` из распакованной папки.
  После перезапуска браузера расширение пропадёт.

### Проверь что работает

Под **5 Hours Quota** должна появиться строка
`Reset Time: YYYY-MM-DD HH:MM (in Xh Ym)`, под тремя карточками — блок
подписки. Если нет — см. [Ограничения](#ограничения) ниже.

## Как работает

- Читает HS512-токен из `localStorage` (`z-ai-open-platform-token-production`)
  плюс org/project-заголовки, которые сама страница z.ai использует.
- Дёргает те же два endpoint'а, что и страница, с `credentials: 'include'` —
  куки + bearer-токен авторизуют запрос идентично самой странице.
- Определяет часовую зону страницы: сравнивает отрисованные строки Weekly/
  Monthly reset-time с настоящими UTC-таймстампами и форматирует 5h reset в
  той же зоне. Если строки не нашлись — fallback на браузерную local tz.
- `MutationObserver` переинжектит при ре-рендере страницы (например, по клику
  **Refresh**); тикер раз в 60с обновляет countdown. И наблюдатель, и тикер
  фильтруют собственные мутации, чтобы не уйти в петлю.

## Permissions

| Разрешение | Зачем |
| --- | --- |
| `https://z.ai/*` | Инжектить content script на странице usage |
| `https://api.z.ai/*` | Делать авторизованные запросы квоты / подписки (те же, что делает страница; нужно, чтобы ответ extension-fetch не был opaque) |

Без `tabs`, без `cookies`, без `storage`, без background. Расширение не видит
токен далее чтения из `localStorage`, чтобы передать его в те же endpoint'ы,
которые сама страница дёргает.

## Ограничения

- Только personal usage page (`/manage-apikey/coding-plan/personal/usage`) —
  org/team-дашборды не обрабатываются.
- UI только на английском (совпадает с языком самой страницы).
- Если страница поменяет DOM-структуру или переименует карточки, детекция
  (`5 Hours Quota` / `Weekly Quota` / `Total Monthly Web Search`) сломается.
  Заведи issue или PR, если это произойдёт.

## Лицензия

MIT — см. [LICENSE](./LICENSE).
