export type UserRole = 'CEO' | 'CTO' | 'COO' | 'ADMIN' | 'MEMBER';

export interface User {
  _id?: string;
  id?: string;
  name: string;
  email: string;
  role: UserRole;
  title: string;
  weeklyCapacityHours: number;
  status: 'ACTIVE' | 'AWAY' | 'OFFLINE';
  avatar?: string;
  mustChangePassword?: boolean;
}

export type TaskStatus = 'TODO' | 'IN_PROGRESS' | 'REVIEW' | 'DONE';
export type TaskPriority = 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT';

export interface TaskComment {
  _id?: string;
  author: {
    _id?: string;
    id?: string;
    name: string;
    email: string;
    avatar?: string;
  };
  text: string;
  createdAt: string;
}

export interface TaskSubtask {
  _id?: string;
  id?: string;
  title: string;
  completed: boolean;
}

export interface Task {
  _id: string;
  title: string;
  description: string;
  assignedTo?: User;
  project?: {
    _id: string;
    name: string;
    clientName: string;
    status: string;
    projectType?: ProjectType;
    developmentPhase?: DevelopmentPhase;
    hasDevelopmentPhase?: boolean;
  };
  priority?: TaskPriority;
  status: TaskStatus;
  dueDate?: string;
  subtasks?: TaskSubtask[];
  comments: TaskComment[];
  estimatedHours?: number;
  actualHours?: number;
  createdAt: string;
  updatedAt: string;
}

export type OperationCategory = 'MEETING' | 'RESEARCH' | 'OUTREACH' | 'HIRING' | 'OPERATIONS' | 'OTHER';
export type OperationCadence = 'ONGOING' | 'ACTIVE' | 'ARCHIVED';

export interface OperationTopic {
  _id: string;
  title: string;
  category: OperationCategory;
  cadence: OperationCadence;
  description?: string;
  links?: { title: string; url: string }[];
  totalHoursLogged?: number;
  totalMinutesLogged?: number;
  weekHoursLogged?: number;
  weekMinutesLogged?: number;
  totalEntriesCount?: number;
  createdBy?: User | string;
  createdAt?: string;
  updatedAt?: string;
}

export interface TimeEntry {
  _id: string;
  id?: string;
  user: User;
  project?: {
    _id: string;
    name: string;
    clientName?: string;
    projectType?: ProjectType;
    isBillable?: boolean;
    developmentPhase?: DevelopmentPhase;
    hasDevelopmentPhase?: boolean;
  };
  operationTopic?: OperationTopic;
  operationCategory?: OperationCategory;
  task?: {
    _id: string;
    title: string;
  };
  description: string;
  date: string;
  startTime?: string;
  endTime?: string;
  hours: number;
  minutes: number;
  billable?: boolean;
  tag?: string;
  createdAt: string;
  updatedAt: string;
}

export interface WeeklyTeamMemberSummary {
  user: {
    id: string;
    name: string;
    email?: string;
    title?: string;
    capacity?: number;
  };
  totalHours: number;
  projectBreakdown: {
    projectName: string;
    hours: number;
  }[];
  entries?: TimeEntry[];
}

export interface ResourceLink {
  _id?: string;
  id?: string;
  title: string;
  url: string;
  category?: 'CONTRACT' | 'DESIGN' | 'GITHUB' | 'DRIVE' | 'DOCS' | 'LIVE' | 'INVOICE' | 'OTHER' | string;
}

export interface ClientMeeting {
  _id?: string;
  id?: string;
  title: string;
  date: string;
  time?: string;
  linkOrLocation?: string;
  status: 'SCHEDULED' | 'COMPLETED' | 'CANCELLED';
  notes?: string;
}

export interface ClientPayment {
  _id?: string;
  id?: string;
  projectId?: string;
  projectName?: string;
  invoiceNumber?: string;
  title: string;
  amount: number;
  dueDate?: string;
  paidDate?: string;
  status: 'PAID' | 'PENDING' | 'OVERDUE';
  notes?: string;
}

export interface ProjectDeliverable {
  _id?: string;
  id?: string;
  title: string;
  completed: boolean;
}

export interface ProjectMilestone {
  _id?: string;
  id?: string;
  title: string;
  description?: string;
  dueDate?: string;
  status: 'PENDING' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED';
  deliverables?: ProjectDeliverable[];
  completedAt?: string;
}

export type ProjectType = 'CLIENT' | 'INTERNAL';
export type DevelopmentPhase = 'DEVELOPMENT' | 'NON_DEVELOPMENT';

export interface Project {
  _id: string;
  name: string;
  clientName: string;
  clientId?: string | Client;
  description: string;
  projectType?: ProjectType;
  isBillable?: boolean;
  developmentPhase?: DevelopmentPhase;
  hasDevelopmentPhase?: boolean;
  lead?: User;
  members: User[];
  techStack?: string[];
  priority?: 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT';
  status: 'PLANNING' | 'IN_PROGRESS' | 'REVIEW' | 'COMPLETED';
  progress: number;
  startDate?: string;
  deadline?: string;
  budget?: number;
  totalTasks?: number;
  completedTasks?: number;
  notes?: string;
  links?: ResourceLink[];
  milestones?: ProjectMilestone[];
  createdAt: string;
  updatedAt: string;
}

export type ClientStatus =
  | 'LEAD'
  | 'CONTACTED'
  | 'MEETING'
  | 'PROPOSAL'
  | 'ACTIVE'
  | 'COMPLETED';

export interface Client {
  _id: string;
  name: string;
  contactPerson: string;
  phone: string;
  email: string;
  status: ClientStatus;
  serviceInterested: string;
  assignedTo?: User;
  lastContactDate?: string;
  nextFollowUpDate?: string;
  notes: string;
  dealValue?: number;
  paidAmount?: number;
  currency?: string;
  projects?: Project[];
  meetings?: ClientMeeting[];
  payments?: ClientPayment[];
  links?: ResourceLink[];
  createdAt: string;
  updatedAt: string;
}

export interface Niche {
  _id: string;
  name: string;
  description?: string;
  color?: string;
  createdAt?: string;
  updatedAt?: string;
}

export type ApproachStatus =
  | 'PROSPECT'
  | 'CONTACTED'
  | 'PITCHED'
  | 'IN_DISCUSSION'
  | 'DEAL_WON'
  | 'NOT_INTERESTED';

export type ContactChannel = 'CALL' | 'WHATSAPP' | 'EMAIL' | 'MEETING' | 'OTHER';

export interface ContactInteraction {
  _id?: string;
  date: string;
  channel: ContactChannel;
  notes: string;
  nextFollowUpDate?: string;
  loggedBy?: {
    _id: string;
    name: string;
    avatar?: string;
    role?: string;
  };
  createdAt?: string;
}

export interface Approach {
  _id: string;
  businessName: string;
  niche: string;
  contactPerson?: string;
  phone?: string;
  email?: string;
  location?: string;
  status: ApproachStatus;
  notes?: string;
  assignedTo?: {
    _id: string;
    name: string;
    email?: string;
    avatar?: string;
    title?: string;
    role?: string;
  } | string | null;
  lastContactDate?: string;
  nextFollowUpDate?: string;
  contactHistory?: ContactInteraction[];
  convertedClientId?: any;
  createdAt: string;
  updatedAt: string;
}

export interface Activity {
  _id: string;
  user: string;
  userName: string;
  action: string;
  entityType: 'TASK' | 'PROJECT' | 'CLIENT' | 'TIME';
  entityTitle: string;
  createdAt: string;
}

export interface DashboardSummary {
  stats: {
    totalTasks: number;
    tasksDueToday: number;
    overdueTasks: number;
    activeProjectsCount: number;
    activeClientsCount: number;
    teamMembersCount: number;
    hoursThisWeek: number;
    myHoursToday?: number;
    teamHoursToday?: number;
    dailyTargetHours?: number;
  };
  todayTimeTracking?: {
    myHoursToday: number;
    myMinutesToday: number;
    myEntriesToday: TimeEntry[];
    teamHoursToday: number;
    dailyTargetHours: number;
    percentage: number;
  };
  teamWeeklyBreakdown?: Array<{
    id: string;
    name: string;
    role: string;
    hours: number;
    capacity: number;
    percentage: number;
  }>;
  activeProjects: Array<{
    id: string;
    name: string;
    clientName: string;
    progress: number;
    totalTasks: number;
    status: string;
    deadline?: string;
  }>;
  myTasks: Task[];
  recentActivities: Activity[];
  upcomingDeadlines: Task[];
}

export interface WeeklyReportData {
  weekRange: {
    start: string;
    end: string;
    label: string;
  };
  summary: {
    totalTeamHours: number;
    expectedCapacityTotal: number;
    capacityUtilization: number;
    billableHours: number;
    nonBillableHours: number;
    billablePercentage: number;
    tasksCompletedCount: number;
    activeProjectsCount: number;
    newApproachesCount: number;
    dealsWonCount: number;
    overdueCount: number;
  };
  teamPerformance: Array<{
    id: string;
    name: string;
    role: string;
    avatar?: string;
    hoursLogged: number;
    targetHours: number;
    utilizationPercent: number;
    billableHours: number;
    dailyHours: Array<{
      day: string;
      date: string;
      hours: number;
    }>;
    topProjects: Array<{
      name: string;
      hours: number;
    }>;
  }>;
  projectDeliverables: Array<{
    id: string;
    name: string;
    clientName: string;
    status: string;
    progress: number;
    weeklyHours: number;
    totalTasks: number;
    doneTasks: number;
    completedThisWeek: Array<{
      _id: string;
      title: string;
      priority: string;
      assignedTo?: any;
    }>;
    inProgressTasks: Array<{
      _id: string;
      title: string;
      priority: string;
      assignedTo?: any;
    }>;
    deadline?: string;
  }>;
  completedTasksThisWeek: Task[];
  plannedNextWeek: Task[];
  overdueTasks: Task[];
  businessDevelopment: {
    newApproachesCount: number;
    dealsWonCount: number;
    totalActiveApproaches: number;
    recentApproaches: Approach[];
  };
}

export interface Standup {
  _id: string;
  user: User;
  userName: string;
  userRole?: string;
  userAvatar?: string;
  date: string;
  completedToday: string;
  prioritiesTomorrow: string;
  blockers?: string;
  hoursWorked?: number;
  createdAt: string;
  updatedAt: string;
}

export type NotificationType =
  | 'OUTREACH_FOLLOWUP'
  | 'OUTREACH_ASSIGNED'
  | 'DEAL_WON'
  | 'TASK_ASSIGNED'
  | 'TASK_DUE'
  | 'TASK_REVIEW'
  | 'TASK_COMMENT'
  | 'WIP_LIMIT'
  | 'PROJECT_DEADLINE'
  | 'PROJECT_ASSIGNED'
  | 'MILESTONE_COMPLETED'
  | 'CLIENT_MEETING'
  | 'PAYMENT_DUE'
  | 'PAYMENT_RECEIVED'
  | 'STANDUP_REMINDER'
  | 'CAPACITY_ALERT'
  | 'SYSTEM';

export type NotificationPriority = 'low' | 'medium' | 'high' | 'urgent';

export interface AppNotification {
  _id: string;
  recipient: string;
  actor?: {
    id?: string;
    name?: string;
  };
  type: NotificationType;
  title: string;
  message: string;
  link: string;
  read: boolean;
  priority: NotificationPriority;
  metadata?: Record<string, any>;
  dedupKey?: string;
  createdAt: string;
  updatedAt: string;
}
