export type IdeaCategory = 'development' | 'monitoring' | 'technical'

/** מקור הרעיון — יחידה/גורם מייצר */
export type IdeaSource =
  | 'mitamim'
  | 'families_division'
  | 'headquarters'
  | 'services'
  | 'government_offices'

export const IDEA_SOURCES: IdeaSource[] = [
  'mitamim',
  'families_division',
  'headquarters',
  'services',
  'government_offices',
]

export const DEFAULT_IDEA_SOURCE: IdeaSource = 'mitamim'

export type IdeaPriority = 'low' | 'medium' | 'high'

export type IdeaWorkflowStatus =
  | 'in_progress'
  | 'completed'
  | 'pending'
  | 'cancelled'

export type IdeaPipeline = 'active' | 'inbox' | 'all'

/** תדירות בדיקה שוטפת — ללא תלות ביום ספציפי בטיימליין */
export type IdeaCheckCadence = 'daily' | 'every_3_days' | 'weekly'

export const IDEA_CHECK_CADENCES: IdeaCheckCadence[] = ['daily', 'every_3_days', 'weekly']

/** active — לא הושלמו/בוטלו | completed — הושלמו | cancelled — בוטלו | all — הכל */
export type IdeaWorkflowFilter = 'active' | 'completed' | 'cancelled' | 'all'

export type IdeaSortOption = 'date_desc' | 'priority_desc' | 'author_asc'

export interface IdeasViewPrefs {
  compact: boolean
  sort: IdeaSortOption
}

/** standard — בקשה/משימה; container — מארז קיים; project — פרויקט עם משימות */
export type IdeaKind = 'standard' | 'container' | 'project'

/** team — כולם | managers_only — מנהלים+מאסטר | master_private — מאסטר יוצר בלבד */
export type IdeaVisibility = 'team' | 'managers_only' | 'master_private'

export interface IdeaAttachment {
  id: string
  name: string
  type: 'pdf' | 'image'
  /** URL ב-Supabase Storage (אופציונלי) */
  url?: string
}

export interface Idea {
  id: string
  externalId: string
  title: string
  description: string
  category: IdeaCategory
  department: string
  ideaSource: IdeaSource
  priority: IdeaPriority
  workflowStatus: IdeaWorkflowStatus
  /** סיבת ביטול — נשמרת כשהסטטוס cancelled */
  cancelReason?: string
  /** מועד הביטול (ISO) */
  cancelledAt?: string | null
  createdAt: string
  targetStartDate: string
  /** תאריך תכנון בטיימליין מאסטר (גרירה ליום ביצוע) */
  plannedDate?: string | null
  sendToMaybeInbox: boolean
  /** מאסטר — נשלח לתור ביצוע */
  sentToExecution?: boolean
  sentToExecutionAt?: string | null
  /** מאסטר — בדיקה שוטפת ללא יום קבוע בלוח */
  checkCadence?: IdeaCheckCadence | null
  lastCheckedAt?: string | null
  createdByUserId: string
  guestSessionId?: string
  authorName: string
  authorRole: string
  authorInitials: string
  tags: string[]
  goals: string[]
  attachments: IdeaAttachment[]
  progress: number
  progressStep: string
  conceptImageUrl?: string
  ideaKind?: IdeaKind
  /** מזהה רעיון-אב (תת-רעיון בלבד) */
  parentId?: string
  /** משתמש מוקצה ראשי (תאימות לאחור — הראשון ברשימה) */
  assigneeUserId?: string
  /** משתמשים מוקצים לביצוע */
  assigneeUserIds?: string[]
  /** קבוצות מוקצות לביצוע */
  assigneeGroupIds?: string[]
  /** מי רואה את הרעיון — ברירת מחדל team */
  visibility?: IdeaVisibility
}

export interface IdeaFormInput {
  title: string
  description: string
  category: IdeaCategory
  priority: IdeaPriority
  ideaSource: IdeaSource
  targetStartDate: string
  sendToMaybeInbox: boolean
  ideaKind?: IdeaKind
  parentId?: string
  visibility?: IdeaVisibility
  /** מזהי לייבלים מהקטalog */
  labelIds?: string[]
  /** אופציונלי — יצירת משימת פרויקט inline */
  assigneeUserIds?: string[]
  workflowStatus?: IdeaWorkflowStatus
}

export interface IdeaFilters {
  search: string
  categories: IdeaCategory[]
  sources?: IdeaSource[]
  priority: IdeaPriority | null
  onlyMine?: boolean
  currentUserId?: string
  pipeline?: IdeaPipeline
  workflow?: IdeaWorkflowFilter
  /** מאסטר — הצג רק בקשות/רעיונות שסומנו לביצוע */
  onlySentToExecution?: boolean
}

export interface IdeasStats {
  total: number
  activeCount: number
  inboxCount: number
  developmentCount: number
  monitoringCount: number
  technicalCount: number
  developmentPercent: number
  monitoringPercent: number
  technicalPercent: number
  monthGrowthPercent: number
}
