# PMS-104 — Item catalog FE (PMS-27 closure)

**Jira parent:** PMS-27 Item Master · EPIC PMS-4

| UI | API |
|----|-----|
| `/buyer/items` — tabs Items / Categories | `GET/POST /items`, `GET/POST /item-categories` |
| PR create — optional item per line | `itemMasterId` on `POST /purchase-requisitions` |

**AC:** Buyer sees catalog list, can create item + category; PR line can reference catalog item.