// TypeScript mirrors of the API's DTOs and enums (see Application/DTOs and Domain/Entities).
// The API serializes enums as strings and DateOnly as "yyyy-MM-dd".

export type Role = 'Admin' | 'User';

export const TASK_STATUSES = [
  'Pending',
  'InProgress',
  'Completed',
  'OnHold',
  'Cancelled',
  'Overdue',
] as const;
export type TaskStatus = (typeof TASK_STATUSES)[number];

export const PROJECT_STATUSES = [
  'NotStarted',
  'InProgress',
  'Completed',
  'OnHold',
  'Cancelled',
] as const;
export type ProjectStatus = (typeof PROJECT_STATUSES)[number];

export type NotificationStatus = 'Read' | 'Unread' | 'Archived';

/** Wrapper the API returns from most GET endpoints (Application/Common/Results/ServiceResult.cs). */
export interface ServiceResult<T> {
  isSuccess: boolean;
  message: string;
  data: T | null;
  errors: string[];
}

// --- Auth ---------------------------------------------------------------------------------

export interface LoginRequest {
  email: string;
  password: string;
}

export interface RegisterRequest {
  firstName: string;
  lastName: string;
  email: string;
  phoneNumber: string;
  password: string;
  // No role: public sign-up always creates a normal User. Admins are seeded or promoted.
}

export interface AuthResponse {
  message: string;
  userId: number;
  userRole: string | null;
  token: string | null;
  expiresIn: string;
  refreshToken: string | null;
}

// --- Projects -----------------------------------------------------------------------------

export interface Project {
  id: number;
  title: string;
  description: string | null;
  startDate: string;
  dueDate: string;
  status: ProjectStatus;
}

export interface CreateProjectRequest {
  title: string;
  description: string | null;
  startDate: string;
  dueDate: string;
  status: ProjectStatus;
}

export type UpdateProjectRequest = Partial<CreateProjectRequest> & { id: number };

export interface UserSummary {
  id: number;
  email: string;
  name: string;
  /** Only filled by GET /User (the admin user list). */
  role?: Role;
}

export interface ProjectUsers {
  id: number;
  title: string;
  description: string | null;
  users: UserSummary[] | null;
}

// --- Tasks --------------------------------------------------------------------------------

export interface TaskItem {
  id: number;
  title: string;
  description: string | null;
  startDate: string;
  dueDate: string;
  createdAt: string;
  updatedAt: string;
  status: TaskStatus;
}

export interface CreateTaskRequest {
  title: string;
  description: string | null;
  startDate: string | null;
  dueDate: string;
  projectId: number;
  status: TaskStatus;
}

export interface UpdateTaskRequest {
  id: number;
  title?: string;
  description?: string | null;
  startDate?: string | null;
  dueDate?: string;
  status?: TaskStatus;
}

// --- Notifications ------------------------------------------------------------------------

export interface AppNotification {
  id: number;
  title: string;
  message: string | null;
  createdAt: string;
  updatedAt: string;
  status: NotificationStatus;
  userId: number;
  entityType: string | null;
  entityId: number | null;
}
