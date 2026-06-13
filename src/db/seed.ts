import { pathToFileURL } from "node:url";

import { eq, sql } from "drizzle-orm";

import { auth } from "../lib/auth";
import { db, pool } from "./client";
import {
  account as authAccounts,
  catItemPreferences,
  cats,
  customFieldDefinitions,
  healthEvents,
  householdMembers,
  households,
  invitations,
  itemBarcodes,
  itemCategories,
  items,
  notifications,
  session as authSessions,
  shoppingListItems,
  stockLots,
  stockMovements,
  storageLocations,
  user as users,
  verification,
} from "./schema";

const demoOwner = {
  email: process.env.SEED_DEMO_EMAIL ?? "owner@pawstock.local",
  password: process.env.SEED_DEMO_PASSWORD ?? "PawStockDemo123!",
  name: process.env.SEED_DEMO_NAME ?? "Paw Stock Demo Owner",
};

async function main() {
  await clearAllSeededData();

  const signUp = await auth.api.signUpEmail({
    body: {
      email: demoOwner.email,
      password: demoOwner.password,
      name: demoOwner.name,
    },
  });

  const ownerId = signUp.user.id;
  const household = await ensureDemoHousehold(ownerId);
  const summary = await seedHouseholdData(household.id, ownerId);

  console.log("Paw Stock seed completed.");
  console.log(`Demo owner: ${demoOwner.email}`);
  console.log("Demo password: see README or SEED_DEMO_PASSWORD in your local environment");
  console.log(JSON.stringify({ household: household.name, ...summary }, null, 2));
}

async function clearAllSeededData() {
  await db.transaction(async (tx) => {
    await tx.execute(sql`select set_config('paw_stock.allow_history_delete', 'on', true)`);
    await tx.delete(notifications);
    await tx.delete(healthEvents);
    await tx.delete(shoppingListItems);
    await tx.delete(catItemPreferences);
    await tx.delete(stockMovements);
    await tx.delete(stockLots);
    await tx.delete(itemBarcodes);
    await tx.delete(items);
    await tx.delete(storageLocations);
    await tx.delete(itemCategories);
    await tx.delete(customFieldDefinitions);
    await tx.delete(cats);
    await tx.delete(invitations);
    await tx.delete(householdMembers);
    await tx.delete(households);
    await tx.delete(verification);
    await tx.delete(authSessions);
    await tx.delete(authAccounts);
    await tx.delete(users);
  });
}

async function ensureDemoHousehold(ownerId: string) {
  const [membership] = await db
    .select({ householdId: householdMembers.householdId })
    .from(householdMembers)
    .where(eq(householdMembers.userId, ownerId))
    .limit(1);

  if (!membership) {
    return db.transaction(async (tx) => {
      const [household] = await tx
        .insert(households)
        .values({
          name: "Paw Stock 示例家庭",
          timezone: "Asia/Shanghai",
          expirationWarningDays: 30,
        })
        .returning();

      await tx.insert(householdMembers).values({
        householdId: household.id,
        userId: ownerId,
        role: "owner",
      });

      return household;
    });
  }

  const [household] = await db
    .update(households)
    .set({
      name: "Paw Stock 示例家庭",
      timezone: "Asia/Shanghai",
      expirationWarningDays: 30,
      lowStockNotificationEnabled: true,
      expirationNotificationEnabled: true,
      updatedAt: new Date(),
    })
    .where(eq(households.id, membership.householdId))
    .returning();

  return household;
}

async function seedHouseholdData(householdId: string, ownerId: string) {
  return db.transaction(async (tx) => {
    const categoryRows = await tx
      .insert(itemCategories)
      .values(
        [
          category("主食罐", "can", "#fb923c", 10),
          category("干粮", "bowl", "#facc15", 20),
          category("冻干零食", "snowflake", "#38bdf8", 30),
          category("猫砂", "box", "#a3a3a3", 40),
          category("药品保健", "pill", "#34d399", 50),
          category("清洁护理", "spray", "#60a5fa", 60),
          category("生活消耗", "package", "#c084fc", 70),
          category("玩具", "sparkles", "#f472b6", 80),
        ].map((entry) => ({ householdId, ...entry })),
      )
      .returning({ id: itemCategories.id, name: itemCategories.name });
    const categoryIds = mapByName(categoryRows);

    const locationRows = await tx
      .insert(storageLocations)
      .values(
        [
          location("玄关储物柜", "囤货和日用品主存放区", 10),
          location("厨房高柜", "干粮、罐头和冻干", 20),
          location("猫房货架", "每日使用的猫用品", 30),
          location("阳台猫砂区", "猫砂和清洁耗材", 40),
          location("药箱", "药品、保健品和护理用品", 50),
          location("冰箱冷藏", "开封罐头和需冷藏用品", 60),
        ].map((entry) => ({ householdId, ...entry })),
      )
      .returning({ id: storageLocations.id, name: storageLocations.name });
    const locationIds = mapByName(locationRows);

    const catRows = await tx
      .insert(cats)
      .values([
        {
          householdId,
          name: "栗子",
          birthDate: "2021-04-12",
          sex: "female",
          neutered: true,
          weightKg: "4.250",
          currentStatus: "normal",
          medicalSummary: "鸡肉疑似轻微过敏，换粮需观察 3 天。",
          notes: "胆子小，喜欢固定餐具。",
          customFields: { allergy: "鸡肉", coatColor: "玳瑁" },
        },
        {
          householdId,
          name: "年糕",
          birthDate: "2020-11-03",
          sex: "male",
          neutered: true,
          weightKg: "5.100",
          currentStatus: "watch",
          medicalSummary: "肠胃敏感，软便时优先记录食物变化。",
          notes: "爱冻干，吃太快会吐。",
          customFields: { allergy: "无明确过敏", coatColor: "橘白" },
        },
        {
          householdId,
          name: "豆包",
          birthDate: "2018-08-20",
          sex: "female",
          neutered: true,
          weightKg: "3.900",
          currentStatus: "sick",
          medicalSummary: "慢性肾脏指标需复查，处方粮优先。",
          notes: "食欲波动明显，需记录每日摄入。",
          customFields: { allergy: "海鲜待确认", coatColor: "三花" },
        },
        {
          householdId,
          name: "乌龙",
          birthDate: "2022-02-14",
          sex: "male",
          neutered: true,
          weightKg: "4.800",
          currentStatus: "recovering",
          medicalSummary: "皮肤抓挠恢复中，外用护理后观察。",
          notes: "喜欢玩具和猫草片。",
          customFields: { allergy: "无", coatColor: "黑猫" },
        },
      ])
      .returning({ id: cats.id, name: cats.name });
    const catIds = mapByName(catRows);

    await tx.insert(customFieldDefinitions).values([
      {
        householdId,
        entityType: "cat",
        key: "allergy",
        label: "过敏源",
        fieldType: "text",
        required: false,
        sortOrder: 10,
      },
      {
        householdId,
        entityType: "item",
        key: "protein",
        label: "主要蛋白",
        fieldType: "select",
        options: { choices: ["鸡", "鱼", "牛", "鸭", "混合", "不适用"] },
        required: false,
        sortOrder: 20,
      },
      {
        householdId,
        entityType: "stock_lot",
        key: "purchase_channel",
        label: "购买渠道",
        fieldType: "select",
        options: { choices: ["电商", "线下宠物店", "医院", "代购"] },
        required: false,
        sortOrder: 30,
      },
      {
        householdId,
        entityType: "health_event",
        key: "duration_hours",
        label: "持续小时数",
        fieldType: "number",
        required: false,
        sortOrder: 40,
      },
    ]);

    const itemSeeds = [
      item("can-chicken", "鸡肉主食罐", "主食罐", "喵鲜厨房", "85g x 24", "罐", "厨房高柜", "6", true, "鸡"),
      item("can-fish", "鲭鱼主食罐", "主食罐", "海港猫食", "80g x 24", "罐", "厨房高柜", "6", true, "鱼"),
      item("dry-food", "室内猫低敏干粮", "干粮", "Orijen", "5.4kg", "kg", "厨房高柜", "1.5", true, "混合"),
      item("freeze-dried", "鸡肉冻干", "冻干零食", "K9 Natural", "320g", "袋", "猫房货架", "1", true, "鸡"),
      item("tofu-litter", "豆腐混合猫砂", "猫砂", "Pidan", "6L", "袋", "阳台猫砂区", "2", false, "不适用"),
      item("hairball", "化毛膏", "药品保健", "VetPlus", "100g", "支", "药箱", "1", true, "不适用"),
      item("probiotic", "肠胃益生菌粉", "药品保健", "FortiFlora", "30 包", "盒", "药箱", "1", true, "不适用"),
      item("ear-cleaner", "温和洗耳液", "清洁护理", "Virbac", "125ml", "瓶", "药箱", "1", true, "不适用"),
      item("deodorizer", "猫砂除臭喷雾", "清洁护理", "Nature", "500ml", "瓶", "阳台猫砂区", "1", false, "不适用"),
      item("feather-refill", "逗猫棒替换羽毛", "玩具", "Neko", "5 个装", "个", "猫房货架", "3", false, "不适用"),
      item("gloves", "一次性清洁手套", "生活消耗", "家用", "100 只", "盒", "玄关储物柜", "1", false, "不适用"),
      item("hills-can", "消化护理处方罐", "主食罐", "Hill's", "82g x 24", "罐", "厨房高柜", "4", true, "鸡"),
      item("cat-grass", "猫草片", "药品保健", "GimCat", "40g", "瓶", "药箱", "1", true, "不适用"),
      item("lactulose", "乳果糖", "药品保健", "医院处方", "60ml", "瓶", "药箱", "1", true, "不适用"),
    ];

    const itemIds: Record<string, string> = {};
    for (const seed of itemSeeds) {
      const [createdItem] = await tx
        .insert(items)
        .values({
          householdId,
          name: seed.name,
          categoryId: categoryIds[seed.category],
          brand: seed.brand,
          spec: seed.spec,
          defaultUnit: seed.unit,
          defaultLocationId: locationIds[seed.location],
          lowStockThreshold: seed.lowStockThreshold,
          trackExpiration: seed.trackExpiration,
          notes: `示例物品：${seed.name}`,
          customFields: { protein: seed.protein },
        })
        .returning({ id: items.id });
      itemIds[seed.key] = createdItem.id;
    }

    await tx.insert(itemBarcodes).values([
      barcode(householdId, itemIds["can-chicken"], "6900000000011", "EAN_13"),
      barcode(householdId, itemIds["can-fish"], "6900000000028", "EAN_13"),
      barcode(householdId, itemIds["dry-food"], "6900000000035", "EAN_13"),
      barcode(householdId, itemIds["probiotic"], "6900000000042", "EAN_13"),
      barcode(householdId, itemIds["hills-can"], "6900000000059", "EAN_13"),
    ]);

    const lotSeeds = [
      lot("can-chicken-normal", "can-chicken", "厨房高柜", "24", "18", "罐", 180),
      lot("can-chicken-expiring", "can-chicken", "猫房货架", "12", "4", "罐", 12),
      lot("can-chicken-expired", "can-chicken", "猫房货架", "6", "3", "罐", -4),
      lot("can-fish-normal", "can-fish", "厨房高柜", "24", "22", "罐", 210),
      lot("can-fish-open", "can-fish", "冰箱冷藏", "6", "1", "罐", 7, true),
      lot("freeze-dried-normal", "freeze-dried", "猫房货架", "3", "2", "袋", 240),
      lot("freeze-dried-empty", "freeze-dried", "猫房货架", "1", "0", "袋", 60),
      lot("dry-food-open", "dry-food", "厨房高柜", "2.5", "1.2", "kg", 120, true),
      lot("dry-food-backup", "dry-food", "玄关储物柜", "2.5", "2.5", "kg", 260),
      lot("litter-balcony", "tofu-litter", "阳台猫砂区", "6", "4", "袋", null),
      lot("litter-entry", "tofu-litter", "玄关储物柜", "2", "1", "袋", null),
      lot("hairball-expiring", "hairball", "药箱", "2", "1", "支", 6),
      lot("probiotic-expired", "probiotic", "药箱", "3", "1", "盒", -20),
      lot("ear-cleaner-normal", "ear-cleaner", "药箱", "1", "1", "瓶", 300),
      lot("deodorizer-open", "deodorizer", "阳台猫砂区", "2", "1", "瓶", null, true),
      lot("feather-low", "feather-refill", "猫房货架", "5", "2", "个", null),
      lot("gloves-empty", "gloves", "玄关储物柜", "1", "0", "盒", null),
      lot("hills-expiring", "hills-can", "厨房高柜", "12", "5", "罐", 20),
      lot("hills-normal", "hills-can", "厨房高柜", "12", "10", "罐", 150),
      lot("cat-grass-expired", "cat-grass", "药箱", "2", "1", "瓶", -1),
      lot("lactulose-normal", "lactulose", "药箱", "1", "1", "瓶", 90),
      lot("lactulose-expired", "lactulose", "药箱", "1", "1", "瓶", -30),
    ];

    const lotIds: Record<string, string> = {};
    for (const seed of lotSeeds) {
      const currentIsZero = seed.currentQuantity === "0";
      const [createdLot] = await tx
        .insert(stockLots)
        .values({
          householdId,
          itemId: itemIds[seed.itemKey],
          locationId: locationIds[seed.location],
          initialQuantity: seed.initialQuantity,
          currentQuantity: seed.currentQuantity,
          unit: seed.unit,
          purchaseDate: offsetDate(-45),
          receivedDate: offsetDate(-40),
          expirationDate: seed.expirationOffset === null ? null : offsetDate(seed.expirationOffset),
          openedAt: seed.opened ? offsetDate(-3) : null,
          lotNote: seed.expirationOffset === null ? "无固定过期日" : "示例批次",
          customFields: { purchase_channel: "电商" },
          status: currentIsZero ? "depleted" : "active",
        })
        .returning({ id: stockLots.id });
      lotIds[seed.key] = createdLot.id;

      await tx.insert(stockMovements).values({
        householdId,
        itemId: itemIds[seed.itemKey],
        stockLotId: createdLot.id,
        type: "inbound",
        quantity: seed.initialQuantity,
        unit: seed.unit,
        actorUserId: ownerId,
        note: "seed 入库",
        metadata: { seedKey: seed.key },
        occurredAt: offsetDateTime(-40),
      });
    }

    const movementSeeds = [
      movement("consume-can-chicken-normal", "can-chicken", "can-chicken-normal", "consume", "6", "罐", "栗子", -20),
      movement("consume-can-chicken-expiring", "can-chicken", "can-chicken-expiring", "consume", "8", "罐", "年糕", -12),
      movement("consume-can-chicken-expired", "can-chicken", "can-chicken-expired", "consume", "3", "罐", "豆包", -6),
      movement("consume-can-fish-open", "can-fish", "can-fish-open", "consume", "5", "罐", "年糕", -3),
      movement("consume-freeze-empty", "freeze-dried", "freeze-dried-empty", "consume", "1", "袋", "年糕", -8),
      movement("consume-dry-food", "dry-food", "dry-food-open", "consume", "1.3", "kg", "栗子", -16),
      movement("consume-litter-balcony", "tofu-litter", "litter-balcony", "consume", "2", "袋", null, -14),
      movement("consume-litter-entry", "tofu-litter", "litter-entry", "consume", "1", "袋", null, -7),
      movement("consume-hairball", "hairball", "hairball-expiring", "consume", "1", "支", "乌龙", -5),
      movement("consume-probiotic", "probiotic", "probiotic-expired", "consume", "2", "盒", "年糕", -9),
      movement("consume-deodorizer", "deodorizer", "deodorizer-open", "consume", "1", "瓶", null, -10),
      movement("consume-feather", "feather-refill", "feather-low", "consume", "3", "个", "乌龙", -11),
      movement("consume-gloves", "gloves", "gloves-empty", "consume", "1", "盒", null, -4),
      movement("consume-hills-expiring", "hills-can", "hills-expiring", "consume", "7", "罐", "豆包", -13),
      movement("consume-hills-normal", "hills-can", "hills-normal", "consume", "2", "罐", "豆包", -2),
      movement("consume-cat-grass", "cat-grass", "cat-grass-expired", "consume", "1", "瓶", "乌龙", -18),
      movement("open-dry-food", "dry-food", "dry-food-open", "open", "1", "kg", null, -19),
    ];

    const movementIds: Record<string, string> = {};
    for (const seed of movementSeeds) {
      const [createdMovement] = await tx
        .insert(stockMovements)
        .values({
          householdId,
          itemId: itemIds[seed.itemKey],
          stockLotId: lotIds[seed.lotKey],
          type: seed.type,
          quantity: seed.quantity,
          unit: seed.unit,
          actorUserId: ownerId,
          catId: seed.catName ? catIds[seed.catName] : null,
          note: seed.type === "open" ? "seed 标记开封" : "seed 消耗",
          metadata: { seedKey: seed.key },
          occurredAt: offsetDateTime(seed.occurredOffset),
        })
        .returning({ id: stockMovements.id });
      movementIds[seed.key] = createdMovement.id;
    }

    await tx.insert(catItemPreferences).values([
      preference(householdId, catIds["栗子"], itemIds["can-chicken"], 5, "love", ["愿意复购"], false, "很爱吃，但鸡肉过敏期要观察。"),
      preference(householdId, catIds["栗子"], itemIds["can-fish"], 2, "dislike", ["剩饭"], true, "吃完偶尔舔嘴，暂不作为主力。"),
      preference(householdId, catIds["年糕"], itemIds["freeze-dried"], 5, "love", ["抢食"], false, "奖励效果很好。"),
      preference(householdId, catIds["年糕"], itemIds["probiotic"], 4, "like", ["拌粮可接受"], false, "软便时愿意吃。"),
      preference(householdId, catIds["豆包"], itemIds["hills-can"], 4, "like", ["处方友好"], false, "食欲差时也能接受。"),
      preference(householdId, catIds["豆包"], itemIds["can-chicken"], 1, "refuse", ["闻了就走"], false, "不适合豆包。"),
      preference(householdId, catIds["乌龙"], itemIds["feather-refill"], 5, "love", ["高互动"], false, "每天需要消耗体力。"),
      preference(householdId, catIds["乌龙"], itemIds["cat-grass"], 4, "like", ["主动吃"], false, "换毛季可补充。"),
      preference(householdId, catIds["年糕"], itemIds["dry-food"], 3, "neutral", ["正常"], false, "可作为常备干粮。"),
    ]);

    const healthRows = await tx
      .insert(healthEvents)
      .values([
        health(householdId, catIds["年糕"], "vomit", "medium", -3, "饭后呕吐", "吃鲭鱼罐后 30 分钟吐出少量未消化食物。", ownerId, itemIds["can-fish"], movementIds["consume-can-fish-open"], "观察，少量多餐。", false, { duration_hours: 1 }),
        health(householdId, catIds["豆包"], "appetite_loss", "high", -2, "食欲下降", "处方罐摄入减少，需要观察饮水和精神。", ownerId, itemIds["hills-can"], movementIds["consume-hills-normal"], "预约复查。", true, { duration_hours: 18 }),
        health(householdId, catIds["栗子"], "weight", "low", -7, "体重记录", "本周体重 4.25kg，稳定。", ownerId, null, null, "继续每周称重。", false, { duration_hours: 0 }),
        health(householdId, catIds["乌龙"], "medicine", "medium", -5, "化毛膏使用", "换毛期按说明给化毛膏。", ownerId, itemIds["hairball"], movementIds["consume-hairball"], "观察便便和呕吐频率。", false, { duration_hours: 0 }),
        health(householdId, catIds["年糕"], "soft_stool", "medium", -9, "软便", "换粮后软便一次，添加益生菌。", ownerId, itemIds["probiotic"], movementIds["consume-probiotic"], "若持续 24 小时则就医。", false, { duration_hours: 6 }),
        health(householdId, catIds["豆包"], "vet_visit", "high", -12, "肾脏复查", "医院复查血检和尿检，等待报告。", ownerId, null, null, "遵医嘱继续处方饮食。", true, { duration_hours: 2 }),
        health(householdId, catIds["栗子"], "vaccine", "low", -30, "年度疫苗", "完成年度疫苗接种。", ownerId, null, null, "记录下次接种提醒。", true, { duration_hours: 1 }),
        health(householdId, catIds["乌龙"], "skin", "low", -4, "耳朵抓挠", "右耳抓挠增加，使用洗耳液后观察。", ownerId, itemIds["ear-cleaner"], null, "若红肿加重则就医。", false, { duration_hours: 8 }),
      ])
      .returning({ id: healthEvents.id, title: healthEvents.title });
    const healthIds = mapByTitle(healthRows);

    await tx.insert(shoppingListItems).values([
      shopping(householdId, itemIds["can-chicken"], "24", "罐", "expiring", "临期批次较多，补充远期罐头。", ownerId),
      shopping(householdId, itemIds["hairball"], "2", "支", "low_stock", "化毛膏只剩 1 支。", ownerId),
      shopping(householdId, itemIds["gloves"], "2", "盒", "out_of_stock", "清洁手套已用完。", ownerId),
      shopping(householdId, itemIds["feather-refill"], "5", "个", "low_stock", "乌龙玩具消耗快。", ownerId),
      shopping(householdId, itemIds["probiotic"], "2", "盒", "replacement", "旧批次已过期，需要替换。", ownerId),
      shopping(householdId, itemIds["tofu-litter"], "4", "袋", "manual", "月度补货。", ownerId),
    ]);

    await tx.insert(notifications).values([
      notification(householdId, ownerId, "low_stock", "低库存：替换羽毛", "逗猫棒替换羽毛剩余 2 个，低于阈值 3。", "item", itemIds["feather-refill"]),
      notification(householdId, ownerId, "expiring", "临期：鲭鱼主食罐", "冰箱冷藏批次将在 7 天内过期，请优先消耗。", "stock_lot", lotIds["can-fish-open"]),
      notification(householdId, ownerId, "expired", "已过期：益生菌粉", "药箱中的益生菌粉已有过期批次，请检查是否丢弃。", "stock_lot", lotIds["probiotic-expired"]),
      notification(householdId, ownerId, "health", "健康提醒：豆包食欲下降", "豆包最近一次健康事件为高严重度，请持续观察。", "health_event", healthIds["食欲下降"]),
      notification(householdId, ownerId, "system", "欢迎使用 Paw Stock", "示例家庭已准备好猫、物品、库存、偏好和健康记录。", "household", householdId),
    ]);

    return {
      cats: catRows.length,
      categories: categoryRows.length,
      locations: locationRows.length,
      items: itemSeeds.length,
      stockLots: lotSeeds.length,
      stockMovements: lotSeeds.length + movementSeeds.length,
      preferences: 9,
      healthEvents: healthRows.length,
      shoppingListItems: 6,
      notifications: 5,
      customFieldDefinitions: 4,
    };
  });
}

function category(name: string, icon: string, color: string, sortOrder: number) {
  return { name, icon, color, sortOrder, active: true };
}

function location(name: string, description: string, sortOrder: number) {
  return { name, description, sortOrder, active: true };
}

function item(
  key: string,
  name: string,
  category: string,
  brand: string,
  spec: string,
  unit: string,
  location: string,
  lowStockThreshold: string,
  trackExpiration: boolean,
  protein: string,
) {
  return {
    key,
    name,
    category,
    brand,
    spec,
    unit,
    location,
    lowStockThreshold,
    trackExpiration,
    protein,
  };
}

function barcode(householdId: string, itemId: string, code: string, format: string) {
  return { householdId, itemId, code, format };
}

function lot(
  key: string,
  itemKey: string,
  location: string,
  initialQuantity: string,
  currentQuantity: string,
  unit: string,
  expirationOffset: number | null,
  opened = false,
) {
  return {
    key,
    itemKey,
    location,
    initialQuantity,
    currentQuantity,
    unit,
    expirationOffset,
    opened,
  };
}

function movement(
  key: string,
  itemKey: string,
  lotKey: string,
  type: "consume" | "open",
  quantity: string,
  unit: string,
  catName: string | null,
  occurredOffset: number,
) {
  return { key, itemKey, lotKey, type, quantity, unit, catName, occurredOffset };
}

function preference(
  householdId: string,
  catId: string,
  itemId: string,
  rating: number,
  preferenceLabel: "love" | "like" | "neutral" | "dislike" | "refuse",
  reactionTags: string[],
  suspectedProblem: boolean,
  notes: string,
) {
  return {
    householdId,
    catId,
    itemId,
    rating,
    preferenceLabel,
    reactionTags,
    suspectedProblem,
    notes,
    lastObservedAt: offsetDate(-1),
  };
}

function health(
  householdId: string,
  catId: string,
  eventType:
    | "vomit"
    | "soft_stool"
    | "appetite_loss"
    | "medicine"
    | "vet_visit"
    | "vaccine"
    | "weight"
    | "skin",
  severity: "low" | "medium" | "high",
  occurredOffset: number,
  title: string,
  description: string,
  createdByUserId: string,
  relatedItemId: string | null,
  relatedStockMovementId: string | null,
  treatment: string,
  vetVisited: boolean,
  customFields: Record<string, unknown>,
) {
  return {
    householdId,
    catId,
    eventType,
    severity,
    occurredAt: offsetDateTime(occurredOffset),
    relatedItemId,
    relatedStockMovementId,
    title,
    description,
    treatment,
    vetVisited,
    metadata: { source: "seed" },
    customFields,
    createdByUserId,
  };
}

function shopping(
  householdId: string,
  itemId: string,
  desiredQuantity: string,
  unit: string,
  reason: "low_stock" | "out_of_stock" | "manual" | "expiring" | "replacement",
  note: string,
  createdByUserId: string,
) {
  return {
    householdId,
    itemId,
    desiredQuantity,
    unit,
    reason,
    status: "needed" as const,
    note,
    createdByUserId,
  };
}

function notification(
  householdId: string,
  userId: string,
  type: "low_stock" | "expiring" | "expired" | "health" | "system",
  title: string,
  body: string,
  relatedEntityType: string,
  relatedEntityId: string,
) {
  return {
    householdId,
    userId,
    type,
    title,
    body,
    relatedEntityType,
    relatedEntityId,
  };
}

function mapByName(rows: Array<{ id: string; name: string }>) {
  return Object.fromEntries(rows.map((row) => [row.name, row.id]));
}

function mapByTitle(rows: Array<{ id: string; title: string }>) {
  return Object.fromEntries(rows.map((row) => [row.title, row.id]));
}

function offsetDate(offsetDays: number) {
  const date = new Date();
  date.setDate(date.getDate() + offsetDays);
  return date.toISOString().slice(0, 10);
}

function offsetDateTime(offsetDays: number) {
  const date = new Date();
  date.setDate(date.getDate() + offsetDays);
  return date;
}

if (isMainModule()) {
  main()
    .catch((error) => {
      console.error("Paw Stock seed failed.");
      console.error(error);
      process.exitCode = 1;
    })
    .finally(async () => {
      await pool.end();
    });
}

function isMainModule() {
  const entryPoint = process.argv[1];
  return entryPoint ? import.meta.url === pathToFileURL(entryPoint).href : false;
}
