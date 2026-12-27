import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import {
  DEFAULT_DROPDOWN_PRESETS,
  WORK_CATEGORIES,
  WORK_CATEGORY_FIELDS,
} from "../src/lib/constants";

const prisma = new PrismaClient();

async function main() {
  console.log("Seeding Jajaw Printers database...");

  // 1. Configurable App Settings (numbering can be changed anytime in Admin)
  const settings = [
    { key: "companyName", value: "Jajaw Printers" },
    { key: "currencyLabel", value: "Br." },
    { key: "defaultTaxPercent", value: "15" },
    { key: "nextJoSequence", value: "1181" },
    { key: "joNumberPadding", value: "5" },
    { key: "nextClientSequence", value: "1" },
    { key: "nextEstimateSequence", value: "1" },
    { key: "nextProformaSequence", value: "1" },
    { key: "nextDeliverySequence", value: "1" },
    { key: "proformaValidityDays", value: "15" },
    { key: "companyTin", value: "0000000000" },
    { key: "companyAddress", value: "Addis Ababa, Ethiopia" },
    { key: "companyPhone", value: "+251 9XX XXX XXX" },
    { key: "companyEmail", value: "info@jajawprinters.com" },
    { key: "companyBankDetails", value: "Commercial Bank of Ethiopia (CBE) — Account: (Set in Admin)" },
  ];

  for (const s of settings) {
    await prisma.appSetting.upsert({
      where: { key: s.key },
      update: {},
      create: s,
    });
  }

  // 2. Default Dropdown Presets per Work Category (from Jajaw's prototype)
  for (const category of WORK_CATEGORIES) {
    const fields = WORK_CATEGORY_FIELDS[category];
    for (const fieldKey of fields) {
      const options = DEFAULT_DROPDOWN_PRESETS[fieldKey] ?? [];
      for (let i = 0; i < options.length; i++) {
        const label = options[i];
        await prisma.dropdownOption.upsert({
          where: {
            workCategory_fieldKey_label: {
              workCategory: category,
              fieldKey,
              label,
            },
          },
          update: {},
          create: {
            workCategory: category,
            fieldKey,
            label,
            sortOrder: i,
            isActive: true,
          },
        });
      }
    }
  }

  // 2b. Default System Roles & Departments (Admin can add custom roles/departments)
  const systemRoles = [
    {
      code: "ADMIN_MANAGEMENT",
      label: "Management / Admin",
      description: "Full access to all modules, pricing, margins, staff, and presets.",
      isSystem: true,
      canViewPricing: true,
      canViewMargins: true,
      canManageCommercial: true,
      canScheduleProduction: true,
      canLogProduction: true,
      canManageDeliveries: true,
      canManageAdmin: true,
    },
    {
      code: "SALES_ESTIMATOR",
      label: "Sales / Estimator",
      description: "Manages clients, cost estimates, proformas, and job order submission.",
      isSystem: true,
      canViewPricing: true,
      canViewMargins: false,
      canManageCommercial: true,
      canScheduleProduction: false,
      canLogProduction: false,
      canManageDeliveries: false,
      canManageAdmin: false,
    },
    {
      code: "PRODUCTION_MANAGER",
      label: "Production Manager",
      description: "Schedules jobs, assigns machines, and monitors wastage. No pricing access.",
      isSystem: true,
      canViewPricing: false,
      canViewMargins: false,
      canManageCommercial: false,
      canScheduleProduction: true,
      canLogProduction: true,
      canManageDeliveries: false,
      canManageAdmin: false,
    },
    {
      code: "DEPARTMENT_OPERATOR",
      label: "Department Operator",
      description: "Works assigned shop-floor department queue and logs output/wastage.",
      isSystem: true,
      canViewPricing: false,
      canViewMargins: false,
      canManageCommercial: false,
      canScheduleProduction: false,
      canLogProduction: true,
      canManageDeliveries: false,
      canManageAdmin: false,
    },
    {
      code: "DISPATCH",
      label: "Dispatch",
      description: "Handles partial/full Delivery Notes and customer handoff.",
      isSystem: true,
      canViewPricing: false,
      canViewMargins: false,
      canManageCommercial: false,
      canScheduleProduction: false,
      canLogProduction: false,
      canManageDeliveries: true,
      canManageAdmin: false,
    },
  ];

  for (const r of systemRoles) {
    await prisma.roleDefinition.upsert({
      where: { code: r.code },
      update: {},
      create: r,
    });
  }

  const systemDepartments = [
    { code: "PREPRESS", label: "Pre-press", sortOrder: 10, isSystem: true },
    { code: "PLATE_MAKING", label: "Plate Making (CTP)", sortOrder: 20, isSystem: true },
    { code: "PRESS", label: "Press", sortOrder: 30, isSystem: true },
    { code: "FINISHING", label: "Finishing / Bindery", sortOrder: 40, isSystem: true },
    { code: "QC", label: "Quality Control", sortOrder: 50, isSystem: true },
  ];

  for (const d of systemDepartments) {
    await prisma.departmentDefinition.upsert({
      where: { code: d.code },
      update: {},
      create: d,
    });
  }

  // 2c. Default Placeholder Rate Card (editable by Management in Admin -> Rate Card & Margin)
  const defaultRates = [
    // Parent sheet sizes (dimensions in mm)
    { group: "SHEET_SIZE", code: "SHEET_64X90", label: "64 × 90 cm (Standard Offset)", unitType: "COUNT", rate: 0, metaJson: JSON.stringify({ widthMm: 640, heightMm: 900 }), sortOrder: 10 },
    { group: "SHEET_SIZE", code: "SHEET_70X100", label: "70 × 100 cm (Large Offset)", unitType: "COUNT", rate: 0, metaJson: JSON.stringify({ widthMm: 700, heightMm: 1000 }), sortOrder: 20 },
    { group: "SHEET_SIZE", code: "SHEET_61X86", label: "61 × 86 cm", unitType: "COUNT", rate: 0, metaJson: JSON.stringify({ widthMm: 610, heightMm: 860 }), sortOrder: 30 },
    { group: "SHEET_SIZE", code: "SHEET_SRA3", label: "SRA3 (32 × 45 cm — Digital)", unitType: "COUNT", rate: 0, metaJson: JSON.stringify({ widthMm: 320, heightMm: 450 }), sortOrder: 40 },
    { group: "SHEET_SIZE", code: "SHEET_A3", label: "A3 (29.7 × 42 cm — Digital)", unitType: "COUNT", rate: 0, metaJson: JSON.stringify({ widthMm: 297, heightMm: 420 }), sortOrder: 50 },

    // Press & Plate rates (Br.) — tuned to match Jajaw's paper Breakdown Analysis sheet
    { group: "PRESS", code: "CTP_PLATE_RATE", label: "CTP Plate (per plate)", unitType: "PER_PLATE", rate: 220, metaJson: "{}", sortOrder: 10 },
    { group: "PRESS", code: "MAKE_READY_PER_PLATE", label: "Make Ready (per plate)", unitType: "PER_PLATE", rate: 125, metaJson: "{}", sortOrder: 15 },
    { group: "PRESS", code: "OFFSET_RUN_PER_1000", label: "Offset Printing (per 1,000 plate-impressions)", unitType: "PER_1000", rate: 75, metaJson: "{}", sortOrder: 20 },
    { group: "PRESS", code: "OFFSET_MIN_RUN_FEE", label: "Offset Minimum Press Fee", unitType: "FLAT_FEE", rate: 1000, metaJson: "{}", sortOrder: 30 },
    { group: "PRESS", code: "DIGITAL_COLOR_1S", label: "Digital Color (1-Sided per sheet)", unitType: "PER_SHEET", rate: 25, metaJson: "{}", sortOrder: 40 },
    { group: "PRESS", code: "DIGITAL_COLOR_2S", label: "Digital Color (2-Sided per sheet)", unitType: "PER_SHEET", rate: 45, metaJson: "{}", sortOrder: 50 },
    { group: "PRESS", code: "DIGITAL_BW_1S", label: "Digital B&W (1-Sided per sheet)", unitType: "PER_SHEET", rate: 6, metaJson: "{}", sortOrder: 60 },
    { group: "PRESS", code: "DIGITAL_BW_2S", label: "Digital B&W (2-Sided per sheet)", unitType: "PER_SHEET", rate: 10, metaJson: "{}", sortOrder: 70 },

    // Finishing rate card (Br.)
    { group: "FINISHING", code: "FIN_CUTTING", label: "Guillotine Cutting / Trim", unitType: "FLAT_FEE", rate: 300, metaJson: "{}", sortOrder: 10 },
    { group: "FINISHING", code: "FIN_LAM_GLOSS", label: "Gloss Lamination", unitType: "PER_SHEET", rate: 14, metaJson: "{}", sortOrder: 20 },
    { group: "FINISHING", code: "FIN_LAM_MATTE", label: "Matte Lamination", unitType: "PER_SHEET", rate: 16, metaJson: "{}", sortOrder: 30 },
    { group: "FINISHING", code: "FIN_FOLDING", label: "Folding (Half / Tri / Z-Fold)", unitType: "PER_PIECE", rate: 1.5, metaJson: "{}", sortOrder: 40 },
    { group: "FINISHING", code: "FIN_STAPLE", label: "Saddle-Stitch / Stapled Binding", unitType: "PER_PIECE", rate: 8, metaJson: "{}", sortOrder: 50 },
    { group: "FINISHING", code: "FIN_PERFECT_BIND", label: "Perfect Binding", unitType: "PER_PIECE", rate: 25, metaJson: "{}", sortOrder: 60 },
    { group: "FINISHING", code: "FIN_SPIRAL_BIND", label: "Spiral / Wire-O Binding", unitType: "PER_PIECE", rate: 35, metaJson: "{}", sortOrder: 70 },
    { group: "FINISHING", code: "FIN_HARDCOVER", label: "Hardcover Binding", unitType: "PER_PIECE", rate: 120, metaJson: "{}", sortOrder: 80 },
    { group: "FINISHING", code: "FIN_NUMBERING", label: "Serial Numbering (Receipts)", unitType: "PER_PAD", rate: 15, metaJson: "{}", sortOrder: 90 },
    { group: "FINISHING", code: "FIN_PERFORATION", label: "Perforation (Receipts)", unitType: "PER_PAD", rate: 10, metaJson: "{}", sortOrder: 100 },
    { group: "FINISHING", code: "FIN_PAD_BIND", label: "Pad Binding & Cover Board", unitType: "PER_PAD", rate: 25, metaJson: "{}", sortOrder: 110 },
    { group: "FINISHING", code: "FIN_DIE_CUT", label: "Die-Cutting Run", unitType: "PER_SHEET", rate: 8, metaJson: "{}", sortOrder: 120 },
    { group: "FINISHING", code: "FIN_GLUING", label: "Box Gluing / Side-Seam", unitType: "PER_PIECE", rate: 4, metaJson: "{}", sortOrder: 130 },
    { group: "FINISHING", code: "FIN_SPOT_UV", label: "Spot UV / Foil Stamping", unitType: "PER_SHEET", rate: 18, metaJson: "{}", sortOrder: 140 },

    // General Estimator Defaults
    { group: "GENERAL", code: "STANDARD_MARKUP_PCT", label: "Standard Markup %", unitType: "PERCENT", rate: 30, metaJson: "{}", sortOrder: 10 },
    { group: "GENERAL", code: "OFFSET_WASTAGE_PCT", label: "Default Offset Wastage %", unitType: "PERCENT", rate: 5, metaJson: "{}", sortOrder: 20 },
    { group: "GENERAL", code: "OFFSET_SETUP_SHEETS", label: "Default Offset Setup Sheets", unitType: "COUNT", rate: 50, metaJson: "{}", sortOrder: 30 },
    { group: "GENERAL", code: "DIGITAL_WASTAGE_PCT", label: "Default Digital Wastage %", unitType: "PERCENT", rate: 2, metaJson: "{}", sortOrder: 40 },
    { group: "GENERAL", code: "DIGITAL_SETUP_SHEETS", label: "Default Digital Setup Sheets", unitType: "COUNT", rate: 5, metaJson: "{}", sortOrder: 50 },
    { group: "GENERAL", code: "GRIPPER_MARGIN_MM", label: "Press Gripper Margin (mm)", unitType: "COUNT", rate: 10, metaJson: "{}", sortOrder: 60 },
    { group: "GENERAL", code: "DEFAULT_BLEED_MM", label: "Default Bleed (mm)", unitType: "COUNT", rate: 3, metaJson: "{}", sortOrder: 70 },
  ];

  for (const rate of defaultRates) {
    await prisma.rateItem.upsert({
      where: { code: rate.code },
      update: {},
      create: rate,
    });
  }

  // 2d. Shared Paper Type Database (single source of truth for dropdowns, estimator & job orders)
  const defaultPapers = [
    { name: "Bond 80 GSM", gsm: 80, category: "PAPER", pricePerSheet: 3, sheetsPerReam: 500, defaultSheetSize: "SHEET_64X90", sortOrder: 10 },
    { name: "Art Glossy 130 GSM", gsm: 130, category: "PAPER", pricePerSheet: 6, sheetsPerReam: 500, defaultSheetSize: "SHEET_64X90", sortOrder: 20 },
    { name: "Art Glossy 150 GSM", gsm: 150, category: "PAPER", pricePerSheet: 7, sheetsPerReam: 500, defaultSheetSize: "SHEET_64X90", sortOrder: 30 },
    { name: "Art Matte 150 GSM", gsm: 150, category: "PAPER", pricePerSheet: 7.5, sheetsPerReam: 500, defaultSheetSize: "SHEET_64X90", sortOrder: 40 },
    { name: "Art Card / Cover 250 GSM", gsm: 250, category: "CARD", pricePerSheet: 11, sheetsPerReam: 250, defaultSheetSize: "SHEET_64X90", sortOrder: 50 },
    { name: "Ivory / Card 300 GSM", gsm: 300, category: "CARD", pricePerSheet: 14, sheetsPerReam: 250, defaultSheetSize: "SHEET_64X90", sortOrder: 60 },
    { name: "Packaging Board 350 GSM", gsm: 350, category: "BOARD", pricePerSheet: 18, sheetsPerReam: 100, defaultSheetSize: "SHEET_70X100", sortOrder: 70 },
    { name: "Sticker Sheet (Gloss/Matte)", gsm: 180, category: "STICKER", pricePerSheet: 12, sheetsPerReam: 100, defaultSheetSize: "SHEET_64X90", sortOrder: 80 },
    { name: "NCR / Carbonless 55 GSM", gsm: 55, category: "NCR", pricePerSheet: 4.5, sheetsPerReam: 500, defaultSheetSize: "SHEET_64X90", sortOrder: 90 },
  ];

  for (const p of defaultPapers) {
    await prisma.paperType.upsert({
      where: { name: p.name },
      update: {},
      create: p,
    });
  }

  // 3. Individual Demo Accounts for Every Role
  const demoUsers = [
    {
      username: "admin",
      name: "Jajaw Management",
      email: "admin@jajaw.local",
      password: "admin123",
      role: "ADMIN_MANAGEMENT",
      department: null,
    },
    {
      username: "sales",
      name: "Selamawit (Sales & Estimator)",
      email: "sales@jajaw.local",
      password: "sales123",
      role: "SALES_ESTIMATOR",
      department: null,
    },
    {
      username: "production",
      name: "Dawit (Production Manager)",
      email: "production@jajaw.local",
      password: "prod123",
      role: "PRODUCTION_MANAGER",
      department: null,
    },
    {
      username: "prepress",
      name: "Abel (Pre-press)",
      email: "prepress@jajaw.local",
      password: "op123",
      role: "DEPARTMENT_OPERATOR",
      department: "PREPRESS",
    },
    {
      username: "platemaking",
      name: "Biniam (Plate Making)",
      email: "platemaking@jajaw.local",
      password: "op123",
      role: "DEPARTMENT_OPERATOR",
      department: "PLATE_MAKING",
    },
    {
      username: "press",
      name: "Yonas (Press Operator)",
      email: "press@jajaw.local",
      password: "op123",
      role: "DEPARTMENT_OPERATOR",
      department: "PRESS",
    },
    {
      username: "finishing",
      name: "Hanna (Finishing)",
      email: "finishing@jajaw.local",
      password: "op123",
      role: "DEPARTMENT_OPERATOR",
      department: "FINISHING",
    },
    {
      username: "qc",
      name: "Mekdes (QC Inspector)",
      email: "qc@jajaw.local",
      password: "op123",
      role: "DEPARTMENT_OPERATOR",
      department: "QC",
    },
    {
      username: "dispatch",
      name: "Robel (Dispatch)",
      email: "dispatch@jajaw.local",
      password: "disp123",
      role: "DISPATCH",
      department: null,
    },
  ];

  for (const u of demoUsers) {
    const passwordHash = await bcrypt.hash(u.password, 10);
    await prisma.user.upsert({
      where: { username: u.username },
      update: {},
      create: {
        username: u.username,
        name: u.name,
        email: u.email,
        passwordHash,
        role: u.role,
        department: u.department,
        isActive: true,
      },
    });
  }

  console.log("Seed complete:");
  console.log("- Settings initialized (next J.O. sequence: 01181, configurable)");
  console.log("- Dropdown presets initialized for all 4 Jajaw work categories");
  console.log("- 9 individual demo role accounts ready");
}

main()
  .catch((err) => {
    console.error("Seed failed:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
