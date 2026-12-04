<template>
  <div class="flex h-full">
    <!-- 左侧边栏 -->
    <aside class="flex w-[208px] shrink-0 flex-col border-r border-border bg-background">
      <div class="flex h-14 items-center gap-2.5 px-4">
        <div class="mark">知</div>
        <div class="min-w-0">
          <p class="truncate text-sm font-semibold tracking-tight">FZHS Pro</p>
          <p class="truncate text-[11px] text-muted-foreground">v1.0.7</p>
        </div>
      </div>

      <nav class="flex flex-1 flex-col gap-0.5 px-2.5 py-2">
        <button
          v-for="tb in tabs"
          :key="tb.key"
          class="group flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-left text-sm transition-colors cursor-pointer"
          :class="
            tab === tb.key
              ? 'bg-accent font-medium text-foreground'
              : 'text-muted-foreground hover:bg-accent/60 hover:text-foreground'
          "
          @click="tab = tb.key"
        >
          <component
            :is="tb.icon"
            class="size-4 shrink-0 transition-colors"
            :class="tab === tb.key ? 'text-primary' : 'text-muted-foreground group-hover:text-foreground'"
          />
          <span class="truncate">{{ t(tb.labelKey) }}</span>
          <Badge
            v-if="tb.key === 'run' && runningCount > 0"
            variant="default"
            class="ml-auto h-5 min-w-5 justify-center rounded-full px-1.5 tabular-nums"
          >
            {{ runningCount }}
          </Badge>
        </button>
      </nav>

      <div class="border-t border-border p-2.5">
        <Button
          variant="ghost"
          size="sm"
          class="w-full justify-start text-muted-foreground hover:text-destructive"
          @click="doLogout"
        >
          <LogOut />
          {{ t("side.logout") }}
        </Button>
      </div>
    </aside>

    <!-- 右侧内容区 -->
    <main class="flex min-w-0 flex-1 flex-col">
      <!-- ============ 我的课程 ============ -->
      <section v-if="tab === 'courses'" class="page">
        <header class="flex items-center gap-3">
          <div class="min-w-0">
            <h2 class="text-base font-semibold tracking-tight">{{ t("nav.courses") }}</h2>
            <p class="truncate text-xs text-muted-foreground">{{ t("dragTip") }}</p>
          </div>
          <Button
            variant="outline"
            size="sm"
            class="ml-auto"
            :disabled="loadingCourses"
            @click="loadCourses"
          >
            <RefreshCw :class="{ 'animate-spin': loadingCourses }" />
            {{ loadingCourses ? t("btn.refreshing") : t("btn.refresh") }}
          </Button>
          <Button size="sm" :disabled="pickedIds.size === 0" @click="startPicked">
            <Play />
            {{ t("btn.start", pickedIds.size) }}
          </Button>
        </header>

        <Alert v-if="coursesError" variant="destructive" class="py-2.5">
          <CircleX class="mt-0.5 size-4 shrink-0 text-destructive" />
          <AlertDescription
            class="text-foreground"
            :title="coursesErrorDetail || undefined"
          >
            {{ coursesError }}
          </AlertDescription>
        </Alert>

        <!-- 加载骨架 -->
        <div v-if="loadingCourses && courseList.length === 0" class="space-y-2">
          <Skeleton v-for="i in 4" :key="i" class="h-12 w-full" />
        </div>

        <div
          v-else-if="courseList.length"
          ref="courseListBox"
          class="course-list overflow-hidden rounded-lg border border-border bg-card"
        >
          <template v-for="(c, i) in courseList" :key="c.id">
            <!-- 拖拽中：原位置显示占位框 -->
            <div
              v-if="dragId === c.id"
              class="drag-placeholder"
              :style="{ height: dragH + 'px' }"
            ></div>
            <div
              v-else
              class="course-item group flex items-center gap-3 px-3.5 transition-colors hover:bg-accent/40"
              :class="{
                'bg-primary/[0.04]': isCurrent(c.id),
                'opacity-70': isDone(c.id) && !isCurrent(c.id),
              }"
            >
              <span class="course-no">{{ i + 1 }}</span>
              <Checkbox
                :model-value="pickedIds.has(c.id)"
                @update:model-value="togglePick(c.id)"
              />
              <span class="dot" :class="'dot-' + c.type"></span>
              <span class="course-name" :title="c.name">{{ c.name }}</span>
              <Badge variant="outline" class="shrink-0 font-normal">
                {{ typeLabel(c.type) }}
              </Badge>
              <div class="ml-auto flex shrink-0 items-center gap-2">
                <Badge v-if="isCurrent(c.id)" variant="default">
                  <LoaderCircle class="animate-spin" />
                  {{ t("tag.running") }}
                </Badge>
                <Badge v-else-if="isDone(c.id)" variant="secondary">
                  <CircleCheck />
                  {{ t("tag.done") }}
                </Badge>
                <Badge v-else-if="isQueued(c.id)" variant="warning">
                  {{ t("tag.queued") }}
                </Badge>
                <button
                  class="drag-handle"
                  :title="t('dragTip')"
                  @mousedown.prevent="onHandleDown(c.id, $event)"
                >
                  <GripVertical class="size-4" />
                </button>
              </div>
            </div>
          </template>

          <!-- 全选：列表末尾一行，复选框与条目对齐 -->
          <label
            class="flex h-11 cursor-pointer items-center gap-3 border-t border-border bg-muted/30 px-3.5 transition-colors hover:bg-accent/40"
          >
            <span class="course-no"></span>
            <Checkbox :model-value="allPicked" @update:model-value="toggleAll" />
            <span class="text-xs text-muted-foreground">{{ t("pickAll") }}</span>
            <span class="ml-auto text-[11px] text-muted-foreground tabular-nums">
              {{ pickedIds.size }} / {{ courseList.length }}
            </span>
          </label>
        </div>

        <EmptyState
          v-else
          :icon="Inbox"
          :title="t('empty.courses.title')"
          :description="t('empty.courses.sub')"
        />

        <!-- 拖拽时跟随鼠标的"幽灵"行：拿起放大、松手缩回并吸附到落点 -->
        <div
          v-if="dragId && dragCourse"
          class="drag-ghost course-item flex items-center gap-3 rounded-lg border border-border bg-card px-3.5"
          :class="{ dropping: dragDropping }"
          :style="ghostStyle"
        >
          <span class="course-no">{{ dragIndex + 1 }}</span>
          <span class="dot" :class="'dot-' + dragCourse.type"></span>
          <span class="course-name">{{ dragCourse.name }}</span>
          <Badge variant="outline" class="shrink-0 font-normal">
            {{ typeLabel(dragCourse.type) }}
          </Badge>
          <span class="drag-handle ml-auto">
            <GripVertical class="size-4" />
          </span>
        </div>
      </section>

      <!-- ============ 刷课进度 ============ -->
      <section v-else-if="tab === 'run'" class="page">
        <header class="flex items-center gap-3">
          <div class="min-w-0">
            <h2 class="text-base font-semibold tracking-tight">{{ t("nav.run") }}</h2>
            <p class="truncate text-xs text-muted-foreground">
              {{
                queueState.paused
                  ? t("run.pausedTip")
                  : runningCount > 0
                    ? t("run.subtitle", runningCount)
                    : t("run.subtitleIdle")
              }}
            </p>
          </div>
          <div class="ml-auto flex items-center gap-2">
            <Button
              v-if="runningCount > 0"
              variant="outline"
              size="sm"
              @click="togglePause"
            >
              <Play v-if="queueState.paused" />
              <Pause v-else />
              {{ queueState.paused ? t("btn.resume") : t("btn.pause") }}
            </Button>
            <Button
              v-if="runRows.length > 0"
              variant="ghost"
              size="sm"
              class="text-destructive hover:bg-destructive/10 hover:text-destructive"
              @click="clearAll"
            >
              <Trash />
              {{ t("btn.clearAll") }}
            </Button>
          </div>
        </header>

        <Alert v-if="captchaNotice" variant="warning">
          <TriangleExclamationPoint class="mt-0.5 size-4 shrink-0 text-warning" />
          <AlertDescription class="text-foreground">
            {{ t("notice.captchaCleared") }}
          </AlertDescription>
        </Alert>

        <!-- 课程间缓冲：没有正在刷的、但还有排队的——显式告诉用户程序还活着 -->
        <Alert v-if="betweenCourses" variant="success" class="between-hint">
          <LoaderCircle class="mt-0.5 size-4 shrink-0 animate-spin text-primary" />
          <AlertDescription class="text-foreground">{{ t("run.between") }}</AlertDescription>
        </Alert>

        <EmptyState
          v-if="runRows.length === 0"
          :icon="MonitorPlay"
          :title="t('run.empty.title')"
          :description="t('run.empty.sub')"
        />

        <template v-for="(row, i) in runRows" :key="rowKey(row)">
          <h3 v-if="sectionTitle(row, i)" class="section-title">
            {{
              sectionTitle(row, i) === "run.section.queue"
                ? t("run.section.queue", queueState.pending.length)
                : t(sectionTitle(row, i)!)
            }}
          </h3>

          <!-- 排队中的课程 -->
          <div
            v-if="row.rowType === 'queued'"
            class="flex items-center gap-3 rounded-lg border border-border bg-card px-3.5 py-2.5"
          >
            <span
              class="flex size-5 shrink-0 items-center justify-center rounded-full bg-muted text-[11px] font-medium text-muted-foreground tabular-nums"
            >
              {{ row.pos }}
            </span>
            <span class="min-w-0 flex-1 truncate text-sm" :title="row.course.name">
              {{ row.course.name }}
            </span>
            <Button
              variant="ghost"
              size="sm"
              class="h-7 text-muted-foreground"
              @click="removeQueued(row.course.id)"
            >
              {{ t("btn.remove") }}
            </Button>
          </div>

          <!-- 正在刷 / 已结束共用卡片 -->
          <Card
            v-else
            class="gap-0 overflow-hidden transition-opacity"
            :class="row.run.done ? 'opacity-75' : 'ring-1 ring-primary/25'"
          >
            <div class="flex items-center gap-2 px-4 py-3">
              <span
                class="size-1.5 shrink-0 rounded-full"
                :class="row.run.done ? 'bg-muted-foreground/40' : 'bg-primary animate-pulse'"
              ></span>
              <b class="min-w-0 flex-1 truncate text-sm font-medium">{{ row.run.name }}</b>
              <Button
                v-if="!row.run.done"
                variant="ghost"
                size="sm"
                class="h-7"
                @click="skipCurrent(row.run.id)"
              >
                <SkipForward />
                {{ t("btn.skip") }}
              </Button>
              <Badge v-else-if="row.run.doneTag" :variant="doneBadgeVariant(row.run.doneTag)">
                {{ t(row.run.doneTag) }}
              </Badge>
            </div>

            <!-- 账号被限制：恢复引导 -->
            <div v-if="row.run.captcha" class="px-4 pb-3">
              <Alert variant="warning">
                <TriangleExclamationPoint class="mt-0.5 size-4 shrink-0 text-warning" />
                <div class="min-w-0 flex-1 space-y-1.5">
                  <AlertTitle class="text-warning">{{ t("captcha.title") }}</AlertTitle>
                  <AlertDescription class="text-foreground/90">
                    {{ t("captcha.intro") }}
                  </AlertDescription>
                  <ol class="space-y-1 text-xs leading-relaxed text-muted-foreground">
                    <li>{{ t("captcha.s1") }}</li>
                    <li>{{ t("captcha.s2") }}</li>
                    <li>{{ t("captcha.s3") }}</li>
                    <li>{{ t("captcha.s4") }}</li>
                  </ol>
                  <Button
                    variant="outline"
                    size="sm"
                    class="mt-1"
                    @click="restartRun(row.run)"
                  >
                    {{ t("captcha.retry") }}
                  </Button>
                </div>
              </Alert>
            </div>

            <div v-if="!row.run.done" class="px-4 pb-3">
              <template v-if="row.run.video">
                <div class="mb-1.5 flex items-center gap-2">
                  <span class="min-w-0 flex-1 truncate text-xs" :title="row.run.video.name">
                    <span v-if="row.run.chapter" class="text-muted-foreground">
                      {{ row.run.chapter }}
                      <ChevronRight class="inline size-3 -translate-y-px" />
                    </span>
                    <span v-if="row.run.lesson" class="text-muted-foreground">
                      {{ row.run.lesson }}
                      <ChevronRight class="inline size-3 -translate-y-px" />
                    </span>
                    <span class="font-medium">{{ row.run.video.name }}</span>
                  </span>
                  <Badge v-if="queueState.paused" variant="warning">{{ t("state.paused") }}</Badge>
                  <Badge v-else-if="row.run.video.quiz" variant="warning">{{ t("state.quiz") }}</Badge>
                  <Badge v-else-if="row.run.video.paused" variant="outline">
                    {{ t("state.simPause") }}
                  </Badge>
                </div>
                <Progress :model-value="progressPct(row.run.video)" />
                <div
                  class="mt-1.5 flex items-center justify-between text-[11px] text-muted-foreground tabular-nums"
                >
                  <span>{{ fmtTime(row.run.video.played) }}</span>
                  <span class="font-medium text-foreground">
                    {{ progressPct(row.run.video).toFixed(1) }}%
                  </span>
                  <span>{{ fmtTime(row.run.video.total) }}</span>
                </div>
              </template>
              <p v-else class="flex items-center gap-2 text-xs text-muted-foreground">
                <LoaderCircle class="size-3.5 animate-spin" />
                {{ row.run.chapter || t("run.preparing") }}
              </p>
            </div>

            <div
              v-if="row.run.logs.length"
              class="run-logs selectable max-h-40 overflow-y-auto border-t border-border bg-muted/30 px-4 py-2 font-mono text-[11px] leading-relaxed"
            >
              <p
                v-for="(l, li) in row.run.logs.slice(-80)"
                :key="li"
                :class="'log-' + l.level"
              >
                {{ l.msg }}
              </p>
            </div>
          </Card>
        </template>
      </section>

      <!-- ============ 设置 ============ -->
      <section v-else class="page">
        <header>
          <h2 class="text-base font-semibold tracking-tight">{{ t("set.title") }}</h2>
          <p class="text-xs text-muted-foreground">{{ t("set.subtitle") }}</p>
        </header>

        <div class="grid grid-cols-1 gap-3 md:grid-cols-2">
          <!-- 倍速 -->
          <Card class="gap-0">
            <CardHeader class="gap-1 pb-3">
              <CardTitle class="flex items-center gap-2">
                <Gauge class="size-4 text-muted-foreground" />
                {{ t("set.speed") }}
              </CardTitle>
              <CardDescription>{{ t("set.speedTip") }}</CardDescription>
            </CardHeader>
            <CardContent>
              <Select
                :model-value="cfg.speed"
                :options="speedOptions"
                @update:model-value="cfg.speed = Number($event)"
              />
            </CardContent>
          </Card>

          <!-- 完成阈值 -->
          <Card class="gap-0">
            <CardHeader class="gap-1 pb-3">
              <CardTitle class="flex items-center gap-2">
                <CircleCheck class="size-4 text-muted-foreground" />
                {{ t("set.thresholdLabel") }}
              </CardTitle>
              <CardDescription>{{ t("set.thresholdTip") }}</CardDescription>
            </CardHeader>
            <CardContent class="space-y-2">
              <div class="flex items-center justify-between">
                <span class="text-xs text-muted-foreground">85%</span>
                <span class="text-sm font-semibold tabular-nums">
                  {{ Math.round(cfg.end_threshold * 100) }}%
                </span>
                <span class="text-xs text-muted-foreground">100%</span>
              </div>
              <Slider
                :model-value="[cfg.end_threshold]"
                :min="0.85"
                :max="1"
                :step="0.01"
                @update:model-value="cfg.end_threshold = $event?.[0] ?? 1"
              />
            </CardContent>
          </Card>

          <!-- 单课时限 -->
          <Card class="gap-0">
            <CardHeader class="gap-1 pb-3">
              <CardTitle class="flex items-center gap-2">
                <Clock class="size-4 text-muted-foreground" />
                {{ t("set.limit") }}
              </CardTitle>
              <CardDescription>{{ t("set.limitTip") }}</CardDescription>
            </CardHeader>
            <CardContent>
              <Input
                v-model.number="cfg.limit_minutes"
                type="number"
                min="0"
                step="1"
                class="tabular-nums"
              />
            </CardContent>
          </Card>

          <!-- 语言 -->
          <Card class="gap-0">
            <CardHeader class="gap-1 pb-3">
              <CardTitle class="flex items-center gap-2">
                <Languages class="size-4 text-muted-foreground" />
                {{ t("set.lang") }}
              </CardTitle>
              <CardDescription>{{ t("set.langTip") }}</CardDescription>
            </CardHeader>
            <CardContent>
              <Select
                :model-value="lang"
                :options="langOptions"
                @update:model-value="setLang($event as Lang)"
              />
            </CardContent>
          </Card>

          <!-- 最小化到托盘 -->
          <Card class="gap-0">
            <CardHeader class="gap-1">
              <CardTitle class="flex items-center gap-2">
                <PanelLeft class="size-4 text-muted-foreground" />
                {{ t("set.tray") }}
              </CardTitle>
              <CardDescription>{{ t("set.trayTip") }}</CardDescription>
            </CardHeader>
            <CardContent class="flex items-center justify-between pt-1">
              <span class="text-xs text-muted-foreground">
                {{ cfg.minimize_to_tray ? t("set.on") : t("set.off") }}
              </span>
              <Switch
                :model-value="cfg.minimize_to_tray"
                @update:model-value="cfg.minimize_to_tray = $event"
              />
            </CardContent>
          </Card>

          <!-- 黑暗模式 -->
          <Card class="gap-0">
            <CardHeader class="gap-1">
              <CardTitle class="flex items-center gap-2">
                <Moon v-if="!darkMode" class="size-4 text-muted-foreground" />
                <Sun v-else class="size-4 text-muted-foreground" />
                {{ t("set.dark") }}
              </CardTitle>
              <CardDescription>{{ t("set.darkTip") }}</CardDescription>
            </CardHeader>
            <CardContent class="flex items-center justify-between pt-1">
              <span class="text-xs text-muted-foreground">
                {{ darkMode ? t("set.on") : t("set.off") }}
              </span>
              <Switch
                :model-value="darkMode"
                @update:model-value="
                  darkMode = $event;
                  applyDark()
                "
              />
            </CardContent>
          </Card>
        </div>
      </section>
    </main>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, reactive, watch } from "vue";
import {
  BookOpen,
  ChevronRight,
  CircleCheck,
  CircleX,
  Clock,
  Gauge,
  GripVertical,
  Inbox,
  Languages,
  LoaderCircle,
  LogOut,
  MonitorPlay,
  Moon,
  PanelLeft,
  Pause,
  Play,
  RefreshCw,
  Settings,
  SkipForward,
  Sun,
  Trash,
  TriangleExclamationPoint,
  Zap,
} from "@lucide/vue";
import {
  api,
  onCourseEvent,
  onQueueState,
  parseErr,
  type AppConfig,
  type CourseItem,
  type QueueState,
} from "../api";
import { uiAlert, uiConfirm } from "../dialog";
import { t, lang, setLang, langs, type Lang } from "../i18n";
import {
  Alert,
  AlertDescription,
  AlertTitle,
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Checkbox,
  EmptyState,
  Input,
  Progress,
  Select,
  Skeleton,
  Slider,
  Switch,
} from "./ui";

const tabs = [
  { key: "courses", labelKey: "nav.courses", icon: BookOpen },
  { key: "run", labelKey: "nav.run", icon: Zap },
  { key: "settings", labelKey: "nav.settings", icon: Settings },
] as const;

const tab = ref<"courses" | "run" | "settings">("courses");

/** Select 的选项：倍速 / 语言（值与原来 <select> 的 option 一一对应） */
const speedOptions = [
  { value: 0, label: t("set.speedAuto") },
  { value: 1, label: "1.0x" },
  { value: 1.25, label: "1.25x" },
  { value: 1.8, label: "1.8x" },
  { value: 2, label: "2.0x" },
  { value: 2.5, label: t("set.speed25") },
  { value: 3, label: t("set.speed30") },
];
const langOptions = langs.map((l) => ({ value: l.value, label: l.label }));

const emit = defineEmits<{ logout: []; expired: [] }>();

// ---------- 课程列表（合并为一个可拖拽排序的列表） ----------
interface CourseRow {
  name: string;
  id: string;
  kind?: string;
  class_id?: string;
  type: "zhidao" | "hike" | "ai";
}

const courseList = ref<CourseRow[]>([]);
const loadingCourses = ref(false);
const coursesError = ref("");
/** 错误的技术细节（悬停可见），界面只展示人话 */
const coursesErrorDetail = ref("");
const pickedIds = ref(new Set<string>());

const ORDER_KEY = "fzhs-course-order";

function typeLabel(type: "zhidao" | "hike" | "ai"): string {
  return type === "zhidao" ? t("type.share") : type === "ai" ? t("type.ai") : t("type.school");
}

/** 按保存的顺序排列课程（新课程追加在末尾） */
function applyOrder(rows: CourseRow[]): CourseRow[] {
  let saved: string[] = [];
  try {
    saved = JSON.parse(localStorage.getItem(ORDER_KEY) || "[]");
  } catch {
    /* ignore */
  }
  const idx = new Map(saved.map((id, i) => [id, i]));
  return [...rows].sort(
    (a, b) =>
      (idx.get(a.id) ?? Number.MAX_SAFE_INTEGER) -
      (idx.get(b.id) ?? Number.MAX_SAFE_INTEGER)
  );
}

function persistOrder() {
  try {
    localStorage.setItem(
      ORDER_KEY,
      JSON.stringify(courseList.value.map((c) => c.id))
    );
  } catch {
    /* 存储不可用（配额/策略）时静默，不影响拖拽操作 */
  }
}

async function loadCourses() {
  loadingCourses.value = true;
  coursesError.value = "";
  coursesErrorDetail.value = "";
  try {
    const r = await api.getCourses();
    const rows: CourseRow[] = [
      ...r.zhidao.map((c) => ({ ...c, type: "zhidao" as const })),
      ...r.hike.map((c) => ({ ...c, type: "hike" as const })),
      ...r.ai.map((c) => ({ ...c, type: "ai" as const })),
    ];
    courseList.value = applyOrder(rows);
    // 某一类查询失败不再静默（否则"拉取失败"和"没有这类课"看起来一样）
    const errs: string[] = [];
    if (r.zhidaoError) errs.push(t("err.zhidaoLoad") + r.zhidaoError);
    if (r.hikeError) errs.push(t("err.hikeLoad") + r.hikeError);
    if (r.aiError) errs.push(t("err.aiLoad") + r.aiError);
    coursesError.value = errs.length > 0 ? errs.join("；") : "";
  } catch (e) {
    const err = parseErr(e);
    // 后端已确认会话失效（服务器 401，登录态也已清掉）：回登录页说明原因，
    // 别让用户盯着"网络请求失败"猜是网络还是账号问题。
    if (err.kind === "not_logged_in") {
      emit("expired");
      return;
    }
    if (err.kind === "network") {
      coursesError.value = t("err.network");
      coursesErrorDetail.value = err.message;
    } else {
      coursesError.value = t("err.loadCourses", err.message);
    }
  } finally {
    loadingCourses.value = false;
  }
}

const allPicked = computed(
  () =>
    courseList.value.length > 0 &&
    courseList.value.every((c) => pickedIds.value.has(c.id))
);

// ---------- 拖拽排序（手柄 + 指针事件；HTML5 DnD 在 WebView2 里拖不动） ----------
// 拿起后卡片变"幽灵"跟随鼠标（放大动效），原位置显示占位框，松手缩回吸附到落点。
const courseListBox = ref<HTMLElement | null>(null);
const dragId = ref<string | null>(null);
const dragIndex = ref(0);
const dragH = ref(48);
const dragDropping = ref(false);
const ghostStyle = ref<Record<string, string>>({});
let dragStartY = 0;
let dragOrigTop = 0;
let dragListTop = 0;
let dragSlotH = 1;
let dragMoved = false;
let dropTimer: number | null = null;

const dragCourse = computed(
  () => courseList.value.find((c) => c.id === dragId.value) || null
);

/** 重新采样列表几何（拖拽中滚动时调用，避免落点错位）。
 *  只取真实课程行，排除末尾的全选行。 */
function sampleDragGeometry(from: number): { top: number; height: number; selfLeft: number; selfWidth: number; selfTop: number } | null {
  const box = courseListBox.value;
  if (!box) return null;
  const rows = Array.from(box.querySelectorAll(".course-list > .course-item")) as HTMLElement[];
  if (rows.length < 2) return null;
  const r0 = rows[0].getBoundingClientRect();
  const r1 = rows[1].getBoundingClientRect();
  const row = rows[Math.min(from, rows.length - 1)].getBoundingClientRect();
  return {
    top: r0.top,
    height: r1.top - r0.top,
    selfLeft: row.left,
    selfWidth: row.width,
    selfTop: row.top,
  };
}

function onHandleDown(id: string, e: MouseEvent) {
  if (dropTimer) {
    clearTimeout(dropTimer);
    dropTimer = null;
  }
  const list = courseList.value;
  const from = list.findIndex((c) => c.id === id);
  if (from < 0 || list.length < 2) return;
  const g = sampleDragGeometry(from);
  if (!g) return;
  dragListTop = g.top;
  dragSlotH = g.height;
  dragH.value = Math.round(g.height);
  dragStartY = e.clientY;
  dragOrigTop = g.selfTop;
  dragMoved = false;
  dragDropping.value = false;
  dragIndex.value = from;
  ghostStyle.value = {
    left: g.selfLeft + "px",
    top: g.selfTop + "px",
    width: g.selfWidth + "px",
  };
  dragId.value = id;
  window.addEventListener("mousemove", onDragMove);
  window.addEventListener("mouseup", onDragFinish);
  window.addEventListener("blur", onDragFinish);
  window.addEventListener("wheel", onDragScroll, { passive: true });
}

/** 拖拽中滚动：幽灵的绝对坐标要跟着内容一起移动，否则吸附位置错乱 */
function onDragScroll() {
  if (!dragId.value || dragDropping.value) return;
  const g = sampleDragGeometry(dragIndex.value);
  if (!g) return;
  const dy = g.top - dragListTop;
  dragListTop = g.top;
  dragOrigTop += dy;
  ghostStyle.value = { ...ghostStyle.value, top: parseFloat(ghostStyle.value.top || "0") + dy + "px" };
}

function onDragMove(e: MouseEvent) {
  if (!dragId.value || dragDropping.value) return;
  if (!(e.buttons & 1)) {
    onDragFinish();
    return;
  }
  // 幽灵卡片跟手（垂直方向）
  ghostStyle.value = {
    ...ghostStyle.value,
    top: dragOrigTop + (e.clientY - dragStartY) + "px",
  };
  // 光标进入哪个槽位就换到哪个位置
  const len = courseList.value.length;
  const idx = Math.min(
    len - 1,
    Math.max(0, Math.floor((e.clientY - dragListTop) / dragSlotH))
  );
  if (idx === dragIndex.value) return;
  const from = courseList.value.findIndex((c) => c.id === dragId.value);
  if (from < 0) return;
  const [moved] = courseList.value.splice(from, 1);
  courseList.value.splice(idx, 0, moved);
  dragIndex.value = idx;
  dragMoved = true;
}

function onDragFinish() {
  if (!dragId.value) return;
  window.removeEventListener("mousemove", onDragMove);
  window.removeEventListener("mouseup", onDragFinish);
  window.removeEventListener("blur", onDragFinish);
  window.removeEventListener("wheel", onDragScroll);
  if (dragMoved) persistOrder();
  // 缩回原大小并吸附到落点槽位，然后移除幽灵、显示真实卡片
  dragDropping.value = true;
  ghostStyle.value = {
    ...ghostStyle.value,
    top: dragListTop + dragIndex.value * dragSlotH + "px",
  };
  dropTimer = window.setTimeout(() => {
    dragId.value = null;
    dragDropping.value = false;
    dropTimer = null;
  }, 170);
}

function togglePick(id: string) {
  const s = new Set(pickedIds.value);
  if (s.has(id)) s.delete(id);
  else s.add(id);
  pickedIds.value = s;
}

function toggleAll() {
  const s = new Set<string>();
  if (!allPicked.value) {
    for (const c of courseList.value) s.add(c.id);
  }
  pickedIds.value = s;
}

/** 停止全部任务并把刷课界面还原为初始状态（开始刷课 / 清空全部共用） */
async function resetRunView() {
  for (const id of runs.keys()) clearedIds.value.add(id);
  for (const q of queueState.pending) clearedIds.value.add(q.id);
  await api.stopAll();
  runs.clear();
  skippedIds.value.clear();
  captchaNotice.value = false;
  // queue-state 事件会同步清空 pending/current/paused
}

async function startPicked() {
  const picked = courseList.value.filter((c) => pickedIds.value.has(c.id));
  if (picked.length === 0) return;
  try {
    // 每次开始刷课：清空上一轮的列表，从新选择重新开始
    await resetRunView();
    const failed = await api.startCourses(picked as CourseItem[]);
    for (const c of picked) {
      doneIds.value.delete(c.id); // 重新开刷，摘掉"已完成"直到再次刷完
      // 【防旧尾事件污染】延时解除屏蔽：旧任务的 done("stopped") 尾事件
      // 往往晚于 startCourses 的返回，过早删除会让旧尾事件把新卡片标成"已停止"。
      window.setTimeout(() => clearedIds.value.delete(c.id), 3000);
    }
    persistDone();
    tab.value = "run";
    pickedIds.value = new Set();
    if (failed.length > 0) {
      await uiAlert(t("err.startDup", failed.length));
    }
  } catch (e) {
    const err = parseErr(e);
    // 登录在这一刻已失效（服务器 401）：回登录页说明原因，而不是弹"启动失败"
    if (err.kind === "not_logged_in") {
      emit("expired");
      return;
    }
    await uiAlert(t("err.start", err.message));
  }
}

// ---------- 队列状态 ----------
const queueState = reactive<{
  current: { id: string; name: string } | null;
  pending: { id: string; name: string }[];
  paused: boolean;
}>({ current: null, pending: [], paused: false });

const captchaNotice = ref(false);

function applyQueueState(s: QueueState) {
  queueState.current = s.current;
  queueState.pending = s.pending;
  queueState.paused = s.paused;
  if (s.notice === "captcha_cleared") captchaNotice.value = true;
  // 【防僵尸卡片】清空/重新开始时，旧的 queue-state 快照可能仍带着旧 current，
  // 若此时重建 run 卡片，随后的 done 尾事件又被 clearedIds 屏蔽 → 卡片永久卡"准备中"。
  // 被清掉的 id 一律不再由队列快照复活。
  if (s.current && !clearedIds.value.has(s.current.id)) {
    ensureRun(s.current.id, s.current.name);
  }
}

function isCurrent(id: string) {
  // id 必须非空：undefined === undefined 会把空条目误标成"刷课中"
  return !!id && queueState.current?.id === id;
}

function isQueued(id: string) {
  return !!id && queueState.pending.some((c) => c.id === id);
}

/** 已刷完（课程列表页显示"已完成"标记，清空进度/重启后仍保留） */
function isDone(id: string) {
  return doneIds.value.has(id);
}

async function togglePause() {
  await api.setQueuePaused(!queueState.paused);
}

/** 清空全部：还在刷（进行中或排队）时先确认；已经停了就直接清 */
async function clearAll() {
  if (runningCount.value > 0 && !(await uiConfirm(t("confirm.clearAll"), { danger: true }))) {
    return;
  }
  await resetRunView();
}

function removeQueued(id: string) {
  api.stopCourse(id); // 排队中的课程：后端直接移出队列
}

// ---------- 运行状态 ----------
interface RunVideo {
  video_id: string;
  name: string;
  played: number;
  total: number;
  paused: boolean;
  quiz: boolean;
}
interface RunState {
  id: string;
  name: string;
  chapter: string;
  lesson: string;
  video: RunVideo | null;
  logs: { level: string; msg: string }[];
  done: boolean;
  /** 终态标签的 i18n key：tag.done / tag.stopped / tag.skipped / tag.captcha / tag.limit / tag.error */
  doneTag: string;
  /** 账号被智慧树临时限制（-12），卡片上展示恢复引导 */
  captcha: boolean;
}

const runs = reactive(new Map<string, RunState>());
const skippedIds = ref(new Set<string>());
/** 最近一次账号被限制（-12）的时间戳。【冷却保护】限制有账号级冷却期，
 *  短时间内反复重开几乎必然再次失败，且会加重限制。 */
let lastCaptchaAt = 0;
/** 「清空全部」时记录被清掉的课程：忽略旧任务随后发来的尾巴事件，避免卡片复活 */
const clearedIds = ref(new Set<string>());
/** 刷完的课程（持久化）：清空刷课进度/重启后，「我的课程」仍显示"已完成" */
const DONE_KEY = "fzhs-done-courses";
const doneIds = ref(new Set<string>(loadDoneIds()));

function loadDoneIds(): string[] {
  try {
    return JSON.parse(localStorage.getItem(DONE_KEY) || "[]");
  } catch {
    return [];
  }
}

function persistDone() {
  try {
    localStorage.setItem(DONE_KEY, JSON.stringify([...doneIds.value]));
  } catch {
    /* 存储不可用时静默 */
  }
}

const runningCount = computed(
  () => [...runs.values()].filter((r) => !r.done).length + queueState.pending.length
);

type RunRow =
  | { rowType: "active"; run: RunState }
  | { rowType: "queued"; course: { id: string; name: string }; pos: number }
  | { rowType: "done"; run: RunState };

/** 课程之间的缓冲窗口：没有正在刷的、但还有排队的课程。
 *  这段时间（课程间冷却 + 下一门的加载）界面上原本什么都没有，看着像卡死，
 *  所以显式给一条"正在准备下一门"的提示。 */
const betweenCourses = computed(
  () =>
    !queueState.paused &&
    queueState.current === null &&
    queueState.pending.length > 0
);

/** 排序：正在刷的置顶 -> 排队中 -> 已刷完的放最后 */
const runRows = computed<RunRow[]>(() => {
  const rows: RunRow[] = [];
  for (const r of runs.values()) {
    if (!r.done) rows.push({ rowType: "active", run: r });
  }
  queueState.pending.forEach((c, i) =>
    rows.push({ rowType: "queued", course: c, pos: i + 1 })
  );
  for (const r of runs.values()) {
    if (r.done) rows.push({ rowType: "done", run: r });
  }
  return rows;
});

function rowKey(row: RunRow): string {
  return row.rowType === "queued" ? "q:" + row.course.id : row.run.id;
}

function sectionTitle(row: RunRow, i: number): string | null {
  const prev = i > 0 ? runRows.value[i - 1] : null;
  if (row.rowType === "active") return i === 0 ? "run.section.active" : null;
  if (row.rowType === "queued")
    return prev?.rowType === "queued" ? null : "run.section.queue";
  return prev?.rowType === "done" ? null : "run.section.done";
}

function ensureRun(id: string, name: string): RunState {
  const existing = runs.get(id);
  if (existing) {
    // 重新启动同一门课：重置状态（上次运行可能已标记 done，且旧日志会误导）
    if (existing.done) {
      existing.chapter = "";
      existing.lesson = "";
      existing.video = null;
      existing.logs = [];
      existing.done = false;
      existing.doneTag = "";
      existing.captcha = false;
    }
    return existing;
  }
  runs.set(id, {
    id,
    name,
    chapter: "",
    lesson: "",
    video: null,
    logs: [],
    done: false,
    doneTag: "",
    captcha: false,
  });
  return runs.get(id)!;
}

function pushLog(r: RunState, level: string, msg: string) {
  const time = new Date().toLocaleTimeString([], { hour12: false });
  r.logs.push({ level, msg: `[${time}] ${msg}` });
  if (r.logs.length > 300) r.logs.splice(0, r.logs.length - 300);
}

function progressPct(v: RunVideo): number {
  if (!v.total) return 0;
  return Math.min(100, (v.played / v.total) * 100);
}

/** 终态标签对应的 Badge 变体（成功=主色，异常=红，其余=中性） */
function doneBadgeVariant(
  tag: string
): "default" | "secondary" | "destructive" | "warning" {
  if (tag === "tag.captcha" || tag === "tag.error") return "destructive";
  if (tag === "tag.limit") return "warning";
  if (tag === "tag.done") return "default";
  return "secondary";
}

function fmtTime(s: number): string {
  const sec = Math.max(0, Math.floor(s));
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const ss = sec % 60;
  return `${h}:${String(m).padStart(2, "0")}:${String(ss).padStart(2, "0")}`;
}

function skipReasonText(reason?: string): string {
  if (!reason) return "";
  if (["watched", "quiz", "resource"].includes(reason)) {
    return t("reason." + reason);
  }
  return reason;
}

let unlisten: (() => void) | null = null;
let unlistenQueue: (() => void) | null = null;
let homeUnmounted = false;

onMounted(async () => {
  const unEvent = await onCourseEvent(({ courseId, courseName, event }) => {
    // 「清空全部」后忽略旧任务的尾巴事件（它们到达时 runs 已被清空）
    if (clearedIds.value.has(courseId)) return;
    const r = ensureRun(courseId, courseName);
    switch (event.kind) {
      case "log": {
        const code = event.code || "";
        if (code === "task_start") pushLog(r, "info", t("log.taskStart"));
        else if (code === "loading_course")
          pushLog(r, "info", t("log.loading", event.arg || ""));
        else if (code === "start_course")
          pushLog(r, "info", t("log.startCourse", event.arg || ""));
        else pushLog(r, event.level || "info", event.msg || "");
        break;
      }
      case "chapter":
        r.chapter = event.name || "";
        pushLog(r, "info", t("log.chapter", r.chapter));
        break;
      case "lesson":
        r.lesson = event.name || "";
        break;
      case "video_start":
        r.video = {
          video_id: event.video_id || "",
          name: event.name || "",
          played: event.played || 0,
          total: event.total || 0,
          paused: false,
          quiz: false,
        };
        pushLog(r, "info", t("log.videoStart", event.name || ""));
        break;
      case "video_progress":
        // 后端 VideoProgress 事件只有 video_id 没有 name，必须按 video_id 匹配；
        // 应用重启后进度事件先到（video_start 已丢失），用事件数据重建，
        // 避免当前视频整段停在"准备中"
        if (r.video && r.video.video_id === event.video_id) {
          r.video.played = event.played || 0;
          r.video.total = event.total || 0;
          r.video.paused = !!event.paused;
          r.video.quiz = !!event.quiz;
        } else if (!r.video && event.video_id) {
          r.video = {
            video_id: event.video_id,
            name: event.name || event.video_id,
            played: event.played || 0,
            total: event.total || 0,
            paused: !!event.paused,
            quiz: !!event.quiz,
          };
        }
        break;
      case "video_done":
        pushLog(r, "info", t("log.videoDone", event.name || ""));
        r.video = null;
        break;
      case "quiz_answered":
        pushLog(r, "ok", t("log.quizAnswered", event.question || ""));
        break;
      case "skipped":
        pushLog(
          r,
          "info",
          t("log.skipped", event.name || "", skipReasonText(event.reason))
        );
        break;
      case "limit_reached":
        pushLog(r, "warn", t("log.limit"));
        r.done = true;
        r.doneTag = "tag.limit";
        break;
      case "captcha_required":
        r.done = true;
        r.captcha = true;
        r.doneTag = "tag.captcha";
        lastCaptchaAt = Date.now();
        pushLog(r, "warn", t("log.captchaHit"));
        break;
      case "done": {
        const code = event.code || "";
        let line: string;
        if (code === "course_finished") line = t("done.courseFinished");
        else if (code === "finished") line = t("done.finished");
        else if (code === "stopped") line = t("done.stopped");
        else if (code === "captcha") line = t("done.captcha");
        else line = event.msg || "";
        pushLog(r, code === "error" ? "error" : "ok", line);
        r.done = true;
        if (code === "captcha" || (!code && (event.msg || "").includes("限制"))) {
          // -12 在任务开头就被拦下时不会发 captcha_required，靠这里兜底展示引导
          r.captcha = true;
          r.doneTag = "tag.captcha";
          lastCaptchaAt = Date.now();
        } else if (code === "stopped") {
          r.doneTag = skippedIds.value.has(courseId) ? "tag.skipped" : "tag.stopped";
        } else if (code === "error") {
          r.doneTag = "tag.error";
        } else if (!r.doneTag) {
          // finished：limit_reached 等已先设好终态标签时保留（那种不算刷完）
          r.doneTag = "tag.done";
          doneIds.value.add(courseId);
          persistDone();
        }
        skippedIds.value.delete(courseId);
        break;
      }
      case "failed": {
        // 后端分级：warn=可自愈的小问题（黄），error=确实失败（红）
        pushLog(r, event.level === "warn" ? "warn" : "error", event.msg || "");
        // 关键失败（账号被限制）时任务实际已停止，显示终态避免进度条凝固。
        // 只有 error 级才判定——warn 是"不影响刷课"的小问题，不能误停任务。
        const msg = event.msg || "";
        if (event.level !== "warn" && (msg.includes("限制") || msg.includes("验证码"))) {
          r.done = true;
          r.captcha = true;
          r.doneTag = "tag.captcha";
          lastCaptchaAt = Date.now();
        }
        break;
      }
    }
  });
  if (homeUnmounted) unEvent();
  else unlisten = unEvent;

  const unQueue = await onQueueState(applyQueueState);
  if (homeUnmounted) unQueue();
  else unlistenQueue = unQueue;

  // 恢复队列与运行状态（页面刷新时）
  try {
    applyQueueState(await api.getQueueState());
  } catch {
    /* ignore */
  }
  await loadCourses();
  await loadCfg();
});

onBeforeUnmount(() => {
  homeUnmounted = true;
  if (unlisten) unlisten();
  if (unlistenQueue) unlistenQueue();
  onDragFinish();
  if (dropTimer) {
    clearTimeout(dropTimer);
    dropTimer = null;
  }
  // 未执行的设置保存不能丢（用户改完立刻退出登录/关窗）
  if (saveTimer) {
    clearTimeout(saveTimer);
    saveTimer = null;
    if (cfgLoaded) void doSaveCfg();
  }
});

async function skipCurrent(id: string) {
  skippedIds.value.add(id);
  try {
    await api.stopCourse(id); // 正在刷的课程：停止后队列自动开始下一门
  } catch {
    skippedIds.value.delete(id);
  }
}

/** 完成人工验证后，从卡片上直接重新开始这门课 */
async function restartRun(r: RunState) {
  // 【冷却保护】-12 是账号级风控，有 30-60 分钟冷却期。
  // 冷却期内反复重开几乎必然再次失败，且每次失败都会加重限制等级。
  const sinceCaptcha = Date.now() - lastCaptchaAt;
  if (sinceCaptcha < 30 * 60 * 1000) {
    const mins = Math.max(1, Math.round((30 * 60 * 1000 - sinceCaptcha) / 60000));
    const ok = await uiConfirm(
      t("confirm.cooldown", mins),
      { danger: true }
    );
    if (!ok) return;
  }
  r.captcha = false;
  captchaNotice.value = false;
  // 延时解除屏蔽，避免旧 captcha 尾事件覆盖重刷状态
  window.setTimeout(() => clearedIds.value.delete(r.id), 3000);
  doneIds.value.delete(r.id);
  persistDone();
  try {
    const failed = await api.startCourses([{ id: r.id, name: r.name }]);
    if (failed.length === 0) {
      ensureRun(r.id, r.name);
    } else {
      await uiAlert(t("err.startDup", 1));
    }
  } catch (e) {
    const err = parseErr(e);
    if (err.kind === "not_logged_in") {
      emit("expired");
      return;
    }
    await uiAlert(t("err.start", err.message));
  }
}

async function doLogout() {
  if (runningCount.value > 0 && !(await uiConfirm(t("confirm.logout")))) return;
  await api.logout();
  emit("logout");
}

// ---------- 设置 ----------
const cfg = ref<AppConfig>({
  speed: 0,
  end_threshold: 1.0,
  limit_minutes: 0,
  minimize_to_tray: true,
});

// 黑暗模式（UI 偏好存 localStorage，不走后端配置）
const darkMode = ref(localStorage.getItem("fzhs-dark") === "1");

function applyDark() {
  document.documentElement.classList.toggle("dark", darkMode.value);
  localStorage.setItem("fzhs-dark", darkMode.value ? "1" : "0");
}

async function loadCfg() {
  cfg.value = await api.getConfig();
  cfgLoaded = true;
}

// 设置即改即存（无保存按钮、无提示）：深度监听 + 300ms 防抖
let cfgLoaded = false;
let saveTimer: number | null = null;

/** 构造干净配置（非法输入不应让后端反序列化失败）：时限必须是非负整数。
 *  注意不写回 cfg ref，否则会再次触发 watch 造成循环。 */
function cleanCfg(): AppConfig {
  const n = Number(cfg.value.limit_minutes);
  const s = Number(cfg.value.speed);
  return {
    ...cfg.value,
    limit_minutes: Number.isFinite(n) && n >= 0 ? Math.floor(n) : 0,
    speed: Number.isFinite(s) && s >= 0 ? s : 0,
  };
}

async function doSaveCfg() {
  try {
    await api.saveConfig(cleanCfg());
  } catch {
    /* 保存失败静默，下次修改再试 */
  }
}

watch(
  cfg,
  () => {
    if (!cfgLoaded) return;
    if (saveTimer) clearTimeout(saveTimer);
    saveTimer = window.setTimeout(async () => {
      saveTimer = null;
      await doSaveCfg();
    }, 300);
  },
  { deep: true }
);
</script>

<style scoped>
/* 页面容器：内容区滚动 + 统一的 20/24 留白与 16 间距 */
.page {
  flex: 1;
  overflow-y: auto;
  padding: 20px 24px;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

/* 品牌角标：与应用图标同款（青绿渐变 + 白「知」+ 红底白边禁制斜杠） */
.mark {
  position: relative;
  overflow: hidden;
  width: 30px;
  height: 30px;
  flex-shrink: 0;
  background: linear-gradient(135deg, var(--primary), oklch(0.7 0.14 190));
  border-radius: 8px;
  color: #fff;
  font-size: 15px;
  font-weight: 700;
  display: flex;
  align-items: center;
  justify-content: center;
}

.mark::after {
  content: "";
  position: absolute;
  left: -25%;
  top: 50%;
  width: 150%;
  height: 4px;
  border-radius: 2px;
  background: #e0483c;
  box-shadow: 0 0 0 1px #fff;
  transform: translateY(-50%) rotate(45deg);
  pointer-events: none;
}

/* 分组小标题：12px 灰字，靠字号而非颜色区分层级 */
.section-title {
  margin: 4px 0 -6px;
  font-size: 12px;
  font-weight: 600;
  color: var(--muted-foreground);
}

/* ---------- 课程列表行（高度固定 48px：拖拽几何靠它算槽位） ---------- */
.course-item {
  height: 48px;
  border-bottom: 1px solid var(--border);
}

.course-list > .course-item:last-of-type {
  border-bottom: none;
}

.course-no {
  width: 20px;
  flex-shrink: 0;
  text-align: right;
  font-size: 11px;
  color: var(--muted-foreground);
  font-variant-numeric: tabular-nums;
}

/* 课程性质：彩色 dot + 小标签 */
.dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  flex-shrink: 0;
}

.dot-zhidao {
  background: var(--primary);
}

.dot-hike {
  background: #4a90d9;
}

.dot-ai {
  background: #9b59d0;
}

.course-name {
  min-width: 0;
  flex: 1;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 14px;
}

/* 拖拽占位：原位置留下的空槽（高度由内联 style 给） */
.drag-placeholder {
  border-bottom: 1px solid var(--border);
  background: color-mix(in oklch, var(--primary) 8%, transparent);
}

/* 拖拽幽灵行：跟随鼠标；top 不加过渡保证跟手 */
.drag-ghost {
  position: fixed;
  z-index: 100;
  pointer-events: none;
  user-select: none;
  border-bottom-color: transparent;
  box-shadow: 0 8px 24px rgb(0 0 0 / 0.18);
  transform: scale(1.02);
  transition: transform 0.15s ease, box-shadow 0.15s ease;
}

.drag-ghost.dropping {
  transform: scale(1);
  box-shadow: 0 2px 8px rgb(0 0 0 / 0.12);
  transition: transform 0.15s ease, top 0.16s ease, box-shadow 0.15s ease;
}

/* 只有手柄能发起拖拽 */
.drag-handle {
  display: inline-flex;
  padding: 4px;
  border-radius: 6px;
  color: var(--muted-foreground);
  opacity: 0.45;
  cursor: grab;
  user-select: none;
  transition: opacity 0.15s ease, background 0.15s ease, color 0.15s ease;
}

.course-item:hover .drag-handle,
.drag-ghost .drag-handle {
  opacity: 1;
}

.drag-handle:hover {
  background: var(--accent);
  color: var(--foreground);
}

.drag-handle:active {
  cursor: grabbing;
}

/* ---------- 日志 ---------- */
.log-info {
  color: var(--muted-foreground);
}

.log-ok {
  color: var(--primary);
}

.log-warn {
  color: var(--warning);
}

.log-error {
  color: var(--destructive);
}

/* 课程间缓冲提示：呼吸动画表明程序还活着（不是在卡） */
.between-hint {
  animation: between-pulse 1.4s ease-in-out infinite;
}

@keyframes between-pulse {
  50% {
    opacity: 0.6;
  }
}
</style>
