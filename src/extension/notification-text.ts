import type { AppLanguage } from "../core/rto.js";

export function getNotificationText(language: AppLanguage) {
  return language === "en"
    ? {
        rtoReminderTitle: "RTO Reminder",
        rtoReminderBody: (scope: string, days: number) =>
          `${scope} flexible allowance is ${days} days. Please prioritize office days next.`,
        missingHolidayTitle: "Missing Holiday Data",
        missingHolidayBody: (year: number) =>
          `${year} holiday data has not been imported. The app will estimate by normal weekdays, so make-up workdays and holidays may be inaccurate.`,
        customReminderTitle: "Custom Reminder",
        customReminderBody: "You may be working remotely today. Remember to check your RTO plan.",
        testTitle: "RTO Planner Test Notification",
        testBody: "If you can see this notification, RTO and holiday data reminders are working.",
        month: "This month",
        quarter: "This quarter"
      }
    : {
        rtoReminderTitle: "RTO 提醒",
        rtoReminderBody: (scope: string, days: number) => `${scope}弹性余量 ${days} 天，后续请优先安排到岗。`,
        missingHolidayTitle: "缺少节假日数据",
        missingHolidayBody: (year: number) =>
          `未导入 ${year} 年节假日数据，当前会按普通周一到周五估算，调休和法定假日可能不准。`,
        customReminderTitle: "自定义提醒",
        customReminderBody: "今天可能需要远程办公，记得检查 RTO 安排。",
        testTitle: "RTO Planner 测试通知",
        testBody: "如果你看到这条通知，RTO 提醒和节假日数据提醒都可以正常弹出。",
        month: "本月",
        quarter: "本季度"
      };
}
