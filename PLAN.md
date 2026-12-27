# Jajaw Printers — Job Order Tracking System Architecture & Plan

> **Document Status:** `FINALIZED v4` — Updated with all Milestone 3 estimator & proforma rules from `/grill-me`. Milestone 1 & 2 complete; building **Milestone 3**.

---

## Findings from `jajaw-app-2` (Why We Rebuild Cleanly & What We Keep)

Your `jajaw-app-2` folder contains only the compiled build (`dist/`) — no original `src/` source folder — and stores everything in browser-local **IndexedDB (Dexie)** with `localStorage` login. That works on one computer for a quick demo, but it **cannot** share orders across multiple staff PCs or truly hide prices from Production Managers/Operators.

**What we are keeping and upgrading from `jajaw-app-2`:**
- **Branding & Logo:** "Jajaw Printers — Print Order Manager" (`D:\App & Website Projects\jajaw-app-2\300ppi\Asset 1.png` can be reused as our app & printable document logo).
- **Currency & Numbering:** Ethiopian Birr (`Br.`) and 5-digit sequential J.O. numbers (placeholder starting after `01180` during development) — **configured once at final launch and NOT editable in the UI afterwards** to protect sequence integrity.
- **Exact Fields You Already Use:** `Designer`, `Outsourced to`, `TIN No.`, `Payment Type` (`Cash` / `Bank` / `Credit` / `Other`), `Receipt No.` (advance payment receipt ref), and your exact Receipt fields (`Receipt Type`, `Starting No.`, `No. of Pads`, `No. of Leaves`, `No. of Copies`).
- **Admin-Editable Dropdowns:** Dynamic dropdown lists per work type (`Size`, `Paper Type`, `Color`, `Lamination`, `Paper Type Inner/Cover`, `Color Inner/Cover`, `Binding`, `Receipt Type`), seeded with your existing options.
- **Dashboard & Form UX:** Clean KPI cards, 14-day sales bar chart (Management only), job status chart, tabbed "Add Work" form, and sortable orders database table.
- **Bugs Fixed Automatically:** Fixes the stray `$` in `Br. $`, fixes Receipt quantity math (consistently counting **No. of Pads** instead of mixing up leaves/copies on save), adds proper partial `DeliveryNotes` per item instead of one flat number, and moves auth/price-hiding to the server.

---

## Confirmed Jajaw Workflow Decisions

| Area | Jajaw's Exact Rule | Architectural Impact |
| :--- | :--- | :--- |
| **1. Work Categories** | Four categories used at Jajaw: **Single Print** (posters, brochures, etc.), **Page Works** (books, annual reports, magazines, etc.), **Receipts** (receipt/voucher/NCR books), and **Other** (packaging boards, sticker labels, etc.) | Every `CostEstimate`, `ProformaLineItem`, and `JobOrderItem` carries a `workCategory` (`SINGLE_PRINT` \| `PAGE_WORKS` \| `RECEIPTS` \| `OTHER`) with tailored fields for each category. |
| **2. Estimate vs. Proforma vs. Job Order** | One **Cost Estimate** = **only one** type of work. One **Proforma Invoice** or **Job Order** can hold **multiple** types of work. | `CostEstimate` has a single `workCategory`. `ProformaLineItem` and `JobOrderItem` link individually back to their own `CostEstimate` so multiple estimates/categories can be combined into one Proforma or one Job Order. |
| **3. Opening a Job Order** | Proforma is **optional** (not every client receives one). The **two requirements** to open a Job Order are **Advance Payment** or a **Purchase Order (PO)**. | `JobOrder` links optionally to `ProformaInvoice` and strictly requires `clearanceType` (`ADVANCE_PAYMENT` \| `PURCHASE_ORDER` \| `BOTH`) with matching proof details (`poNumber` or `advancePaymentVerified`) before entering production. |
| **4. Deliveries & v1 Scope** | **Partial deliveries** supported with remaining balance tracking. **Stop at Proforma + Delivery Note for v1.** | Multiple `DeliveryNotes` per `JobOrder` tracking `quantityOrdered`, `quantityDelivered`, and `quantityRemaining` per item. Final Tax Invoices and Payment Receipts are **out of scope for v1**. |
| **5. Price Visibility** | Price and financial info is **not** needed by Production Manager or shop floor — visible **only at Management level** (plus Sales/Estimator for building quotes/proformas). | Individual logins with **server-side data stripping**: `PRODUCTION_MANAGER`, `DEPARTMENT_OPERATOR`, and `DISPATCH` API responses never contain prices, costs, advance amounts, totals, or profit margins. |

---

### Milestone 3: Confirmed Estimator & Proforma Rules
- **Hybrid Calculator:** Auto-calculates Paper, Plates, Printing, Finishing, Wastage & Markup from Management's **Rate Card**, with manual `Br.` override allowed on any line.
- **Paper & Imposition:** Priced per parent sheet (with optional **Ream ÷ 500** helper); auto-suggests **ups per sheet** from Parent Sheet Size & Job Size (checking rotation + bleed/gripper) with manual override.
- **Offset vs. Digital:** Offset = `plates × plate rate + impression charge/1,000` (with minimum run fee). Digital = `0 plates + per-sheet click rate` (B&W vs. Color, 1- vs. 2-sided).
- **Wastage:** `% + fixed makeready setup sheets` (with manual override), included in paper cost.
- **Finishing:** Rate-card checklist (`per sheet`, `per piece`, `per pad`, or `flat fee`) with manual `Br.` override.
- **Category Calculators:**
  - `PAGE_WORKS`: Separate Cover + Inside calculations inside one estimate + shared Binding cost.
  - `RECEIPTS`: Total NCR sheets = `No. of Pads × Leaves/Pad × Copies/Plies`, auto-calculated Ending Serial No., Numbering, Perforation & Pad Binding fees.
  - `OTHER`: Sheet/ups/wastage engine + optional one-time Die-Cutting Blade/Tooling fee + packaging/label specs.
- **Markup & Approval Gate:** `Price = Cost × (1 + Markup%)`. Sales operates on Management's set markup and submits to Management (`PENDING_APPROVAL`); Management **approves or adjusts markup/price** before sending to client or adding to a Proforma.
- **Tax:** **15% VAT always added on top of subtotal** (no toggle, no withholding tax).
- **Admin Rate Card:** Management-only tab with editable placeholder rates + company TIN/address/bank details for Proforma printouts.
- **Proforma Printout:** A4 printable layout with Jajaw logo, TIN/address/bank details, 15-day default validity, multi-work line items, Subtotal + 15% VAT + Grand Total (`Br.`), and Prepared By / Approved By signatures.

---

## 0. System Overview & Tech Stack (Plain-English Summary)

This application tracks every Jajaw print job from single-work-type quote (**Cost Estimate**) and optional client quote bundle (**Proforma Invoice**) through **Advance Payment / PO verification**, multi-item factory production (**Job Order** & **Department Logs**), to partial or full handoff (**Delivery Notes**).

### Chosen Tech Stack
| Layer | Technology | Why We Use It |
| :--- | :--- | :--- |
| **Framework** | **Next.js (App Router)** | Runs both the website screens (frontend) and secure server logic/API routes (backend) in one project. |
| **Language** | **TypeScript** | Prevents data-type mistakes early (e.g., mixing up paper GSM numbers, sheet counts, or quantities). |
| **Styling** | **Tailwind CSS** | Builds clean, responsive dashboards, operator screens, and print-ready Proforma / Job Ticket / Delivery Note layouts. |
| **Database ORM** | **Prisma** | Safely defines tables and links between Clients, Estimates, Proformas, Job Orders, Logs, and Delivery Notes. |
| **Database** | **SQLite** | A single local database file (`dev.db`) — simple to back up, fast, and requires zero separate database server setup. |

### SQLite + Prisma Reliability Rules
- **Validated Strings for Statuses/Roles/Categories:** SQLite stores enum-like fields (`workCategory`, `role`, `status`, `pressType`, `clearanceType`) as `String` columns, strictly validated in TypeScript using `Zod` schemas so invalid values cannot enter the database.
- **Currency Precision:** Default currency is **Ethiopian Birr (`Br.`)**, formatted cleanly with no stray `$`. Monetary fields use Prisma `Decimal` (or integer minor units) to avoid floating-point rounding errors.
- **Human-Readable Document Numbers:** Auto-generated sequential numbers matching Jajaw's prototype convention:
  - Clients: `CL-0001`
  - Cost Estimates: `EST-2026-0001`
  - Proforma Invoices: `PI-2026-0001`
  - Job Orders: **5-digit zero-padded sequence** (development seed starts after `01180` → `01181`, `01182`, …). **Not editable in the Admin UI** — the exact live starting number will be set once at final launch and locked thereafter.
  - Delivery Notes: `DN-2026-0001`

### Explicitly Out of Scope for v1
- Final Tax Invoices / VAT Invoices (deferred past v1).
- Standalone Payment Receipt module / full accounting ledger (only Advance Payment verification needed to open a Job Order).
- Automated customer SMS/email notifications or online client self-service portal.

---

## 1. Database Schema Design

### End-to-End Business Flow

```mermaid
flowchart LR
    C["Client"] --> E1["CostEstimate A (e.g. SINGLE_PRINT)"]
    C --> E2["CostEstimate B (e.g. PAGE_WORKS)"]
    C --> E3["CostEstimate C (e.g. RECEIPTS)"]

    E1 & E2 -.->|"Optional: combine into 1 Proforma"| PI["ProformaInvoice (+ ProformaLineItems)"]
    PI -->|"PO or Advance Payment"| JO["JobOrder (+ JobOrderItems)"]
    E3 -->|"Direct (No Proforma) + PO or Advance Payment"| JO

    JO -->|"Tracked per JobOrderItem / Stage"| DL["DepartmentLogs"]
    JO -->|"1 or More Partial Shipments"| DN["DeliveryNotes (+ DeliveryNoteItems)"]
```

### Core Tables & Relationships

#### 1.1 `User` (Individual Logins & Accountability)
Every estimate, clearance verification, department log, and delivery note records the exact staff member responsible.
- `id`: Unique ID (CUID)
- `name`: Full name
- `email`: Unique login email
- `passwordHash`: Encrypted password (`bcrypt`)
- `role`: `ADMIN_MANAGEMENT` | `SALES_ESTIMATOR` | `PRODUCTION_MANAGER` | `DEPARTMENT_OPERATOR` | `DISPATCH`
- `department`: Assigned station for operators (`PREPRESS` | `PLATE_MAKING` | `PRESS` | `FINISHING` | `QC`, nullable for non-operators)
- `isActive`: Boolean (deactivates departed staff without losing audit history)
- `createdAt`, `updatedAt`

#### 1.1b `RoleDefinition` & `DepartmentDefinition` (Admin-Manageable Roles & Departments)
Lets Management add custom roles (with explicit permission flags — pricing & margins default to **off**) and custom shop-floor departments (e.g., *Numbering*, *Die-Cutting*, *Lamination*, *Binding*) anytime in **Admin & Presets**. The 5 core roles and 5 core departments are marked `isSystem = true` so they cannot be accidentally deleted.

#### 1.1c `DropdownOption` (Admin-Editable Spec Presets — from `jajaw-app-2`)
Replaces Dexie `settings` so Admin can add/remove dropdown options per work category without touching code:
- `id`, `workCategory` (`SINGLE_PRINT` | `PAGE_WORKS` | `RECEIPTS` | `OTHER`), `fieldKey` (`size`, `paperType`, `color`, `lamination`, `paperTypeInner`, `colorInner`, `paperTypeCover`, `colorCover`, `binding`, `receiptType`), `label`, `sortOrder`, `isActive`
- **Seeded Defaults from `jajaw-app-2`:**
  - `size`: `A4`, `A5`, `A3`, `Letter`, `Legal`, `Custom`
  - `paperType` (incl. Inner/Cover): `Bond`, `Glossy`, `Matte`, `Cardboard`, `Sticker`, `Carbonless`
  - `color` (incl. Inner/Cover): `Black & White`, `Color`, `Mixed`
  - `lamination`: `None`, `Glossy`, `Matte`
  - `binding`: `None`, `Spiral`, `Stapled`, `Perfect`, `Hardcover`
  - `receiptType`: `Official Receipt`, `Sales Invoice`, `Delivery Receipt`, `Acknowledgement`

#### 1.2 `Clients` (`Client`)
Central customer directory.
- `id`: Unique ID
- `clientCode`: Unique code (`CL-XXXX`)
- `companyName`: Business or customer name
- `contactPerson`, `phone`, `email`
- `billingAddress`, `deliveryAddress`
- `taxId`: VAT / TIN number
- `paymentTerms`: e.g., `Advance Payment`, `PO / Credit`, `50% Advance / 50% On Delivery`
- `notes`: Internal customer preferences
- `createdAt`, `updatedAt`
- **Relations:** Has many `CostEstimates`, `ProformaInvoices`, `JobOrders`, `DeliveryNotes`.

#### 1.3 `CostEstimates` (`CostEstimate`)
**Rule:** Each `CostEstimate` represents **exactly ONE type of work** (`workCategory`). If a client asks for both brochures (`SINGLE_PRINT`) and receipt books (`RECEIPTS`), Sales creates two separate Cost Estimates — which can then be bundled onto a single Proforma Invoice and/or Job Order.

- `id`, `estimateNumber` (`EST-YYYY-XXXX`), `version` (integer, starts at `1`)
- `clientId` → `Client`, `createdById` → `User`
- `workCategory`: `SINGLE_PRINT` | `PAGE_WORKS` | `RECEIPTS` | `OTHER`
- `pressType`: `OFFSET` | `DIGITAL`
- `jobTitle`: Descriptive title (e.g., "A4 Tri-fold Brochure", "2026 Annual Report", "Cash Receipt Book", "Product Label Roll")
- `status`: `DRAFT` | `SENT_TO_CLIENT` | `APPROVED` | `REJECTED` | `EXPIRED`
- **Core Technical Print Specs** *(see Section 2)*:
  - `paperType`, `paperGsm`, `parentSheetSize`, `boardOrStockType`
  - `trimWidthMm`, `trimHeightMm`, `openWidthMm`, `openHeightMm`, `bleedMm`, `sides`
  - `colorSpecFront`, `colorSpecBack`, `pantoneColors`, `plateCount`
  - `quantityOrdered`, `upsPerSheet`, `netSheets`, `wastagePercent`, `wastageSheets`, `totalPrintRunSheets`
  - `finishingOptions` (JSON string validated by Zod)
- **Category-Specific Details (`categorySpecs` JSON, Zod-validated per `workCategory`):**
  - `SINGLE_PRINT`: `size`, `paperType`, `color`, `lamination`, `remarks` (plus optional GSM, press/print-run, wastage & finishing specs).
  - `PAGE_WORKS`: `numPages` (No. of Pages), `size`, `paperTypeInner` + `paperGsmInner`, `colorInner`, `paperTypeCover` + `paperGsmCover`, `colorCover`, `binding` (`None` / `Spiral` / `Stapled` / `Perfect` / `Hardcover`), `lamination`, `remarks`.
  - `RECEIPTS`: `receiptType` (`Official Receipt` / `Sales Invoice` / `Delivery Receipt` / `Acknowledgement`), `startingNo`, `endingNo` (auto-calculated), `numBooks` (**No. of Pads** — used consistently as the deliverable quantity!), `numCopies` (**No. of Leaves** per pad), `copiesPerSet` (**No. of Copies** / NCR plies), `copyColors`, `color`, `perforation`, `remarks`.
  - `OTHER`: `subType` (Packaging Box / Board / Sticker Label / Other), `size`, `paperType`, `color`, `lamination`, `fluteOrBoardType`, `dieLineRef`, `glueSeamSpec`, `labelAdhesiveType`, `labelFinish`, `remarks`.
- **Pricing & Margin (Management / Sales Only):**
  - `currency`
  - `paperCost`, `platePrepressCost`, `printingCost`, `finishingCost`, `dieToolingCost`, `designCost`, `otherCost`
  - `totalCost`, `markupPercent`, `unitPrice`, `subtotal`, `taxPercent`, `taxAmount`, `grandTotal`
- `validUntil`, `notes`, `createdAt`, `updatedAt`

#### 1.4 `ProformaInvoices` (`ProformaInvoice` + `ProformaLineItem`)
**Optional** commercial quote document sent to clients who request one. **CAN hold multiple types of work** by pulling in one or more `CostEstimates` (or manual lines).

**`ProformaInvoice` (Header):**
- `id`, `proformaNumber` (`PI-YYYY-XXXX`)
- `clientId` → `Client`, `issuedById` → `User`
- `issueDate`, `dueDate`
- `status`: `DRAFT` | `ISSUED` | `ACCEPTED` | `CANCELLED`
- `currency`, `subtotal`, `taxPercent`, `taxAmount`, `grandTotal`
- `termsAndConditions`, `notes`, `createdAt`, `updatedAt`

**`ProformaLineItem` (One Row per Work Item / Category):**
- `id`, `proformaId` → `ProformaInvoice`
- `estimateId` → `CostEstimate` (nullable, links back to the specific single-work-type estimate)
- `workCategory`: `SINGLE_PRINT` | `PAGE_WORKS` | `RECEIPTS` | `OTHER`
- `description`, `quantity`, `unitPrice`, `lineTotal`

#### 1.5 `JobOrders` (`JobOrder` + `JobOrderItem`)
The official factory Work Order. **CAN hold multiple types of work** in one order (each work type becomes a `JobOrderItem`). Technical specs are **snapshotted** from the linked `CostEstimate` so future quote edits never disturb active production.

**Opening Gate (Strict Business Rule):**
A Job Order **cannot** be moved out of `DRAFT` into `PENDING_PRODUCTION` / `SCHEDULED` unless it has **at least one** of:
1. **Advance Payment** verified (`advancePaymentVerified = true`, recorded by Management/Sales), OR
2. **Purchase Order (PO)** received (`poNumber` provided, optional `poDate` / `poDocumentRef`).

*(A Proforma Invoice is optional and NOT required to open a Job Order.)*

**`JobOrder` (Header):**
- `id`, `jobNumber` (5-digit zero-padded sequence starting after `01180`, e.g., `01181`, matching `jajaw-app-2`)
- `clientId` → `Client`
- `proformaId` → `ProformaInvoice` (nullable — optional since not all clients get a Proforma)
- `createdById` → `User` (Sales / Estimator), `designerId` → `User` (nullable — or `designerName` text, matching `Designer` in `jajaw-app-2`), `clearedById` → `User` (person who verified PO / Advance Payment), `approvedById` → `User` (Production Manager, nullable)
- `outsourcedTo`: String (nullable — tracks outsourced vendor/press, carried over from `jajaw-app-2`)
- **Clearance Gate Fields:**
  - `clearanceType`: `ADVANCE_PAYMENT` | `PURCHASE_ORDER` | `BOTH`
  - `poNumber`: String (nullable; required if `PURCHASE_ORDER` or `BOTH`)
  - `poDate`: DateTime (nullable)
  - `poDocumentRef`: String (nullable; file path or reference)
  - `paymentType`: `CASH` | `BANK` | `CREDIT` | `OTHER` (nullable — carried over from `jajaw-app-2`, **HIDDEN** from shop floor)
  - `advancePaymentVerified`: Boolean (must be `true` if `ADVANCE_PAYMENT` or `BOTH`)
  - `advancePaymentDate`: DateTime (nullable)
  - `advanceReceiptNo`: String *(**HIDDEN** from shop floor; matches `Receipt No.` in `jajaw-app-2`)*
  - `advanceAmount`: Decimal *(**HIDDEN** from Production Manager, Operators, and Dispatch — they only see `clearanceType` + `poNumber` / "Advance Verified" badge)*
  - `advancePaymentRef`: String *(**HIDDEN** from shop floor; visible to Management / Sales)*
- `jobTitle`: Overall order label (e.g., "XYZ Ltd Q4 Print Package")
- `priority`: `NORMAL` | `URGENT` | `RUSH`
- `status`:
  - `DRAFT` → `PENDING_PRODUCTION` → `SCHEDULED` → `IN_PROGRESS` → `READY_FOR_DISPATCH` → `PARTIALLY_DELIVERED` → `DELIVERED`
  - Exception states: `ON_HOLD` | `CANCELLED`
- `targetStartDate`, `dueDate`, `completedAt`, `productionNotes`
- `createdAt`, `updatedAt`

**`JobOrderItem` (Each Distinct Type of Work Inside the Job Order):**
- `id`, `jobOrderId` → `JobOrder`
- `estimateId` → `CostEstimate` (nullable)
- `proformaLineItemId` → `ProformaLineItem` (nullable)
- `workCategory`: `SINGLE_PRINT` | `PAGE_WORKS` | `RECEIPTS` | `OTHER`
- `pressType`: `OFFSET` | `DIGITAL`
- `itemTitle`: e.g., "Event Posters (A2)", "Annual Report (64pp)", "Duplicate Receipt Books"
- Complete snapshot of print specs + `categorySpecs` + `quantityOrdered`, `allowedWastageSheets`, `totalPrintRunSheets`, `finishingOptions`
- `artworkFileUrl`, `proofApproved` (Boolean)
- `assignedMachine`
- `currentStage`: `PREPRESS` | `PLATE_MAKING` *(auto-skipped for DIGITAL)* | `PRESS` | `FINISHING` | `QC` | `READY` | `DELIVERED`
- `actualGoodQuantity`: Updated as QC/finishing finishes
- `actualWastageSheets`: Summed from `DepartmentLogs`
- `quantityDelivered`: Cached sum of delivered units across `DeliveryNoteItems` (remaining balance = `quantityOrdered - quantityDelivered`)

> **Zero Pricing on `JobOrderItem`:** No cost, unit price, tax, total, or markup columns exist on `JobOrderItem` at all, keeping factory tickets completely clean.

#### 1.6 `DepartmentLogs` (`DepartmentLog`)
Records every operator action, run time, output quantity, and wastage per job item and production stage.
- `id`
- `jobOrderId` → `JobOrder`
- `jobOrderItemId` → `JobOrderItem` (tracks exact progress per work type — e.g., Posters can be in `FINISHING` while Receipt Books are still in `PRESS`)
- `operatorId` → `User`
- `department`: `PREPRESS` | `PLATE_MAKING` | `PRESS` | `FINISHING` | `QC`
- `action`: `STARTED` | `PAUSED` | `COMPLETED` | `REWORK_REQUIRED` | `ISSUE_REPORTED`
- `machineUsed`: Text (e.g., "Speedmaster XL75", "Konica C4080", "Numbering Machine", "Die-Cutter")
- `startedAt`, `endedAt`
- `goodOutputQty`: Integer
- `wastageQty`: Integer
- `wastageReason`: Text (e.g., "Ink calibration", "Numbering misprint", "Die-cut misregistration", "Paper jam")
- `notes`: Text
- `createdAt`

#### 1.7 `DeliveryNotes` (`DeliveryNote` + `DeliveryNoteItem`)
Supports **multiple partial deliveries** for any `JobOrder`, tracking exact delivered and remaining balances per item (e.g., deliver all Posters now and half the Receipt Books, with the rest delivered later).

**`DeliveryNote` (Header):**
- `id`, `deliveryNumber` (`DN-YYYY-XXXX`)
- `jobOrderId` → `JobOrder`, `clientId` → `Client`, `dispatchedById` → `User`
- `dispatchDate`, `deliveryAddress`
- `packagesCount` (cartons/bundles/boxes/pallets), `packagingType`
- `driverName`, `vehicleNumber`, `recipientName`, `recipientPhone`
- `status`: `PREPARED` | `IN_TRANSIT` | `DELIVERED` | `RETURNED_ISSUE`
- `signedAt`, `notes`, `createdAt`, `updatedAt`

**`DeliveryNoteItem` (Line Quantities in This Shipment):**
- `id`, `deliveryNoteId` → `DeliveryNote`, `jobOrderItemId` → `JobOrderItem`
- `quantityDelivered`: Integer (validated so cumulative delivered does not exceed `quantityOrdered` unless explicitly approved)

---

## 2. Printing Industry Specific Fields

Structured fields tailored to Jajaw's **4 work categories** (`SINGLE_PRINT`, `PAGE_WORKS`, `RECEIPTS`, `OTHER`) and **press types** (`OFFSET` / `DIGITAL`):

| Category | Fields | Jajaw Examples | Purpose |
| :--- | :--- | :--- | :--- |
| **Paper / Board & GSM** | `paperType`, `paperGsm`, `parentSheetSize`, `boardOrStockType`, `grainDirection` | Art Paper (Gloss/Matte), Bond, NCR (Carbonless), Ivory/FBB Board, Kraft, Corrugated, Sticker Vinyl/Paper.<br>GSM: `55`–`400+ GSM`. Parent sheet: `64×90 cm`, `70×100 cm`, `SRA3`. | Material calculations, board stiffness, and press compatibility. |
| **Dimensions** | `trimWidthMm`, `trimHeightMm`, `openWidthMm`, `openHeightMm`, `bleedMm`, `sides` | Trim: `210×297 mm`; Open/Flat: `420×297 mm` (brochure) or flat box dieline size.<br>Bleed: `3 mm`. Sides: `1-Sided` / `2-Sided`. | Prevents cutting and folding errors between flat press size and final trim size. |
| **Color Specs** | `colorSpecFront`, `colorSpecBack`, `pantoneColors`, `plateCount`, `pressType` | `4/0`, `4/4`, `1/0`, `4/1`, Spot Pantone (`PMS 485 C`), Metallic/White ink.<br>Offset requires `plateCount` (e.g., 4 or 8 CTP plates); Digital sets `plateCount = 0`. | Drives ink/click cost, CTP plate charges, and automatic department routing. |
| **Print Run Quantity** | `quantityOrdered`, `upsPerSheet`, `netSheets`, `totalPrintRunSheets` | `5,000` brochures at `4` ups/sheet = `1,250` net sheets. | Separates customer delivery quantity from press sheet/impression targets. |
| **Wastage** | `wastagePercent`, `wastageSheets`, `actualWastageSheets`, `wastageReason` | Makeready + run spoilage (e.g., `5%` + `50` setup sheets → `1,363` total print run sheets). | Ensures enough stock is issued upfront and flags shop-floor spoilage overruns. |
| **Finishing Options** | `finishingOptions` (structured checklist) | Gloss/Matte/Soft-Touch Lamination, Aqueous/UV, Spot UV, Guillotine Trim, Folding (Half/Tri/Z), Saddle-Stitch, Perfect Bind, Wire-O, Die-Cutting, Creasing, Embossing, Foil Stamping, Gluing, Perforation. | Captures every post-press step cleanly for estimators and operators. |
| **Category-Specific Extensions** | Stored in Zod-validated `categorySpecs` | **Page Works:** separate cover vs. inside paper/GSM/colors, `pageCount`, binding.<br>**Receipts:** `pagesPerBook`, `copiesPerSet` (1/2/3-ply NCR), copy colors, serial range (`0001–5000`), perforation.<br>**Other:** flute/board type, `dieLineRef`, glue seam, sticker roll/sheet & winding specs. | Keeps forms simple for Single Print while capturing every critical detail for Books, Receipts, Packaging, and Labels. |

---

## 3. User Roles & Strict Financial Privacy Rules

> **Strict Management-Level Price Privacy (Confirmed):** All monetary amounts — unit prices, cost breakdowns, markups, profit margins, proforma totals, and advance payment amounts — are **restricted to Management (`ADMIN_MANAGEMENT`)** (and `SALES_ESTIMATOR` where required to prepare quotes/proformas; profit margins can be further locked to `ADMIN_MANAGEMENT` only). Server APIs **strip all financial fields** before sending any response to `PRODUCTION_MANAGER`, `DEPARTMENT_OPERATOR`, or `DISPATCH` — even inspecting browser network traffic will reveal zero price data.

| Module / Action | Admin / Management | Sales / Estimator | Production Manager | Department Operator | Dispatch |
| :--- | :---: | :---: | :---: | :---: | :---: |
| **Clients** | Full Access | Create, View, Edit | View *(name/contact only)* | View *(company name only)* | View *(name & delivery address)* |
| **Cost Estimates** *(1 work type each)* | Full Access *(incl. profit margins)* | Create, Edit, Send, Revise | **No Access to Pricing** *(sees specs once in Job Order)* | No Access | No Access |
| **Proforma Invoices** *(multi-work-type, optional)* | Full Access | Create, Issue, Manage | **No Access** | No Access | **No Access** |
| **Job Order Clearance** *(PO / Advance)* | Verify & Edit All | Record PO or Request Advance Check | Sees **Badge Only** *("PO #1234" or "Advance Verified" — no amount)* | No Access | Sees Status Only |
| **Job Orders** *(multi-work-type)* | Full View | Create from Estimates/Proforma, View Status | Approve, Schedule, Assign Machines, Hold/Cancel | View Assigned Dept Queue & Specs | View Ready / Partially Delivered Jobs |
| **Department Logs** | Full View | View Live Timeline | View All, Request Rework, Monitor Wastage | Log Start / Pause / Complete / Wastage | View QC Pass Status |
| **Delivery Notes** *(partial & full)* | Full View | View Delivery Progress | View Delivery Progress | No Access | Create Partial/Full Notes, Record Signatures |
| **Pricing & Totals** | **Full Access** | **Quote/Proforma Prices** *(cost/margin restricted per policy)* | **Hidden** | **Hidden** | **Hidden** |
| **Profit Margins** | **Full Access** | **Hidden / View-Controlled** | **Hidden** | **Hidden** | **Hidden** |

---

## 4. Six-Step Milestone Plan (Build & Test One Module at a Time)

### Milestone 1: Foundation, Database Schema & Role-Based Authentication
- **Goal:** Set up the project foundation, SQLite database schema, and individual user logins with strict role-based data protection.
- **What We Build:**
  - Initialize Next.js (App Router), TypeScript, Tailwind CSS, and Prisma + SQLite.
  - Complete `prisma/schema.prisma` matching Section 1 (`User`, `Client`, `CostEstimate`, `ProformaInvoice`/`ProformaLineItem`, `JobOrder`/`JobOrderItem`, `DepartmentLog`, `DeliveryNote`/`DeliveryNoteItem`).
  - Seed script creating demo individual accounts for Admin/Management, Sales/Estimator, Production Manager, Operators (Pre-press, Plate Making, Press, Finishing, QC), and Dispatch.
  - Individual Login screen, session handling, role-aware sidebar, and server-side permission/price-stripping helpers.
- **Plain-English Explanation:** Building the secure office building, staff keycards, and locked filing cabinets before anyone enters orders.
- **How We Test It:** Log in as each role, confirm sidebar menus show only allowed sections, and verify database seeding completes cleanly.

### Milestone 2: Client Directory & Jajaw Work-Category Presets
- **Goal:** Manage customers and standardize dropdown presets for Jajaw's 4 work categories.
- **What We Build:**
  - `Clients` search/list page, Create/Edit Client form (with `TIN No.`, `Contact`, `Phone No.`), and Client detail view showing their estimates, proformas, and job orders.
  - **Admin-Editable Dropdown Presets (`DropdownOption`):** port the exact dropdown manager from `jajaw-app-2`'s Admin page, pre-seeded with Jajaw's real options for **Single Print**, **Page Works**, **Receipts**, and **Other** (sizes, papers/NCR/cardboard/sticker, colors, lamination, binding, receipt types).
  - **Staff Account Management:** create, activate/deactivate, and reset passwords for staff accounts. *(J.O. numbering is intentionally locked / non-editable in the UI — set once at launch.)*
  - Copy the Jajaw Printers logo (`Asset 1.png`) into the app shell and print headers.
- **Plain-English Explanation:** Setting up your customer address book and standardized dropdown lists so staff pick the right paper, board, or NCR stock in two clicks without inconsistent typing.
- **How We Test It:** Create, search, and edit clients; verify form validation catches missing required fields and presets load cleanly.

### Milestone 3: Single-Work-Type Cost Estimates & Multi-Work Proforma Invoices
- **Goal:** Build one-category Cost Estimates and combine one or more estimates into optional multi-work-type Proforma Invoices.
- **What We Build:**
  - `CostEstimate` builder that adapts fields automatically based on the selected **single** `workCategory` (`SINGLE_PRINT`, `PAGE_WORKS`, `RECEIPTS`, `OTHER`).
  - Live sheet/wastage calculator (`quantityOrdered`, `upsPerSheet`, `wastage%` → `totalPrintRunSheets`), cost breakdown, markup, and tax.
  - Estimate revisions (`v1` → `v2`) and status updates (`DRAFT` → `SENT_TO_CLIENT` → `APPROVED`).
  - **Proforma Invoice** builder allowing Sales to select **multiple approved Cost Estimates** (even across different categories) for the same client, with a clean printable Proforma view.
- **Plain-English Explanation:** Replaces manual spreadsheets with smart category-specific quote forms, and lets you merge several quotes (e.g., Brochures + Receipt Books) onto one optional Proforma Invoice.
- **How We Test It:** Create one `SINGLE_PRINT` estimate, one `PAGE_WORKS` estimate (cover + inside), and one `RECEIPTS` estimate (3-ply NCR with serial numbers). Combine two of them into a single Proforma Invoice and verify totals and print layout.

### Milestone 4: Multi-Work Job Orders, PO / Advance Gate & Production Scheduling
- **Goal:** Convert one or more estimates (with or without a Proforma) into a single Job Order gated strictly by **PO or Advance Payment**, with zero pricing shown to Production.
- **What We Build:**
  - **Create Job Order** flow: add one or multiple `CostEstimates` (or import directly from a `ProformaInvoice`).
  - Mandatory **Clearance Gate**: blocks submitting a Job Order to Production unless `PURCHASE_ORDER` (`poNumber`), `ADVANCE_PAYMENT` (verified by Management/Sales), or `BOTH` is recorded.
  - Production Manager **Approval & Scheduling Board**: verify artwork/proof readiness, assign machines per `JobOrderItem`, set priority & due dates.
  - Printable **Shop-Floor Job Ticket** displaying category-specific specs (e.g., cover/inside for Page Works, serial range for Receipts, die-line for Packaging) — **zero prices anywhere**.
- **Plain-English Explanation:** Turns approved sales into official factory Work Orders only after a PO or Advance Payment is confirmed, keeping all money details locked at the Management/Sales level.
- **How We Test It:** Try submitting a Job Order without PO or Advance Payment (verify it's blocked), then submit one with a PO (no Proforma) and one with Advance Payment (with Proforma). Log in as Production Manager and verify zero pricing appears on screen or in API responses.

### Milestone 5: Shop-Floor Department Tracking & Wastage Logs
- **Goal:** Track live production progress and wastage independently for each work item (`JobOrderItem`) across Pre-press, Plate Making, Press, Finishing, and QC.
- **What We Build:**
  - Operator station queue showing only items in that operator's department (auto-skipping `PLATE_MAKING` for `DIGITAL` items).
  - Simple Start / Pause / Complete actions logging `DepartmentLogs` (`goodOutputQty`, `wastageQty`, `wastageReason`, `machineUsed`).
  - Live **Production Timeline** per Job Order and per item for Sales, Production Managers, and Management, plus wastage-overrun alerts when `actualWastageSheets > allowedWastageSheets`.
- **Plain-English Explanation:** Lets every machine operator log their work in seconds, so Management, Production, and Sales know exactly where each item stands (e.g., Posters finished, Receipt Books in numbering/finishing) without walking the floor.
- **How We Test It:** Move an Offset `RECEIPTS` item (through Plate Making) and a Digital `SINGLE_PRINT` item (skipping Plate Making) through QC; log wastage over allowance and confirm the alert triggers.

### Milestone 6: Partial/Full Delivery Notes & Role Dashboards (v1 Complete)
- **Goal:** Track partial and full deliveries with accurate remaining balances and give each role a clean morning dashboard.
- **What We Build:**
  - Dispatch queue showing `READY_FOR_DISPATCH` and `PARTIALLY_DELIVERED` Job Orders with remaining balances per `JobOrderItem`.
  - **Create Delivery Note** form supporting partial quantities across any subset of items in the Job Order, carton/bundle counts, driver/vehicle info, printable Delivery Note, and recipient sign-off.
  - Automatic status updates (`PARTIALLY_DELIVERED` → `DELIVERED` once every `JobOrderItem` has `0` remaining balance).
  - Role-specific Home Dashboards + full end-to-end verification across all 6 modules. *(Final Tax Invoices and Payment Receipts remain outside v1.)*
- **Plain-English Explanation:** Manages partial dispatches so remaining quantities are never lost, produces printable Delivery Notes for drivers, and wraps up v1 with tailored dashboards for each team.
- **How We Test It:** Run a full end-to-end scenario: Client → 2 single-type Estimates (`PAGE_WORKS` + `RECEIPTS`) → 1 Proforma → 1 Job Order cleared by PO → Department Logs through QC → 2 partial Delivery Notes (e.g., 60% then 40%), confirming balance reaches `0` and status flips to `DELIVERED`.
