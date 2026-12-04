// 后端命令封装 —— 与 src-tauri/src/commands.rs 一一对应
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";

export interface AppConfig {
  speed: number;
  end_threshold: number;
  limit_minutes: number;
  minimize_to_tray: boolean;
}

export interface CourseItem {
  name: string;
  id: string;
  /** 课程系统：zhidao（共享课）/ hike（校内课）/ ai（AI 智慧课程） */
  kind?: string;
  /** AI 课的教学班 ID */
  class_id?: string;
}

export interface CourseEvent {
  kind: string;
  level?: string;
  msg?: string;
  /** 结构化事件代码（log/done 事件带），前端据此做多语言 */
  code?: string;
  /** 代码参数（通常是课程名） */
  arg?: string;
  name?: string;
  reason?: string;
  video_id?: string;
  played?: number;
  total?: number;
  paused?: boolean;
  quiz?: boolean;
  question?: string;
}

export interface CourseEventPayload {
  courseId: string;
  courseName: string;
  event: CourseEvent;
}

export interface QueuedCourse {
  id: string;
  name: string;
}

export interface QueueState {
  current: QueuedCourse | null;
  pending: QueuedCourse[];
  paused: boolean;
  /** 一次性通知码（captcha_cleared），通常为 null */
  notice: string | null;
}

export type RestoreStatus = "ok" | "expired" | "unreachable" | "none";

export const api = {
  getLoginState: () =>
    invoke<{ logged_in: boolean; uuid: string | null }>("get_login_state"),
  loginWithPassword: (username: string, password: string) =>
    invoke<void>("login_with_password", { username, password }),
  qrLoginStart: () =>
    invoke<{ qrToken: string; img: string }>("qr_login_start"),
  qrLoginPoll: (qrToken: string) =>
    invoke<{ status: "waiting" | "scanned" | "success" | "expired"; msg?: string }>(
      "qr_login_poll",
      { qrToken }
    ),
  logout: () => invoke<void>("logout"),
  restoreLogin: () => invoke<{ status: RestoreStatus }>("restore_login"),
  openBrowserLogin: () => invoke<void>("open_browser_login"),
  getCourses: () =>
    invoke<{
      zhidao: CourseItem[];
      hike: CourseItem[];
      ai: CourseItem[];
      zhidaoError?: string | null;
      hikeError?: string | null;
      aiError?: string | null;
    }>("get_courses"),
  startCourses: (courses: CourseItem[]) =>
    invoke<string[]>("start_courses", { courses }),
  stopCourse: (courseId: string) => invoke<boolean>("stop_course", { courseId }),
  stopAll: () => invoke<void>("stop_all_courses"),
  getRunning: () => invoke<string[]>("get_running"),
  getQueueState: () => invoke<QueueState>("get_queue_state"),
  setQueuePaused: (paused: boolean) =>
    invoke<void>("set_queue_paused", { paused }),
  clearQueue: () => invoke<void>("clear_queue"),
  getConfig: () => invoke<AppConfig>("get_config"),
  saveConfig: (config: AppConfig) => invoke<void>("save_config", { config }),
  getDataDir: () => invoke<string>("get_data_dir"),
  selfTest: () => invoke<boolean>("self_test"),
};

/** 监听刷课进度事件，返回取消监听函数。 */
export function onCourseEvent(
  handler: (payload: CourseEventPayload) => void
): Promise<() => void> {
  return listen<CourseEventPayload>("course-event", (e) => handler(e.payload));
}

/** 监听刷课队列状态（当前课程/排队/暂停），返回取消监听函数。 */
export function onQueueState(
  handler: (state: QueueState) => void
): Promise<() => void> {
  return listen<QueueState>("queue-state", (e) => handler(e.payload));
}

/** 监听"登录已失效"事件（后端确认服务器 401 / cookies 死亡时广播）。 */
export function onSessionExpired(handler: () => void): Promise<() => void> {
  return listen("session-expired", () => handler());
}

/** 把错误 JSON 字符串还原为对象。 */
export function parseErr(err: unknown): { kind?: string; message: string } {
  if (typeof err === "string") {
    try {
      return JSON.parse(err);
    } catch {
      return { message: err };
    }
  }
  return { message: String(err) };
}
