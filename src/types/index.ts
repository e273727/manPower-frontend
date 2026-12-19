export type RoleName = 'Super Admin' | 'HR Manager' | 'Project Manager';

export interface AuthUser {
  user_id: number;
  employee_id: number;
  role_id: number;
  role_name: RoleName;
  username: string;
  employee_name: string;
  employee_email: string | null;
}

export type MasterType = 'departments' | 'units' | 'designations' | 'skills' | 'educations' | 'roles';

export interface MasterItem {
  id: number;
  name: string;
  department_id?: number;
  department_name?: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface UserRecord {
  user_id: number;
  role_id: number;
  employee_id: number;
  username: string;
  is_active: boolean;
  last_login_at: string | null;
  created_at: string;
  updated_at: string;
  role: {
    role_id: number;
    role_name: string;
    is_active: boolean;
  };
  employee: {
    employee_id: number;
    employee_code: string;
    employee_name: string;
    employee_email: string | null;
    employee_activity_status: string;
    is_active: boolean;
  };
}

export interface UnlinkedEmployeeOption {
  employee_id: number;
  employee_code: string;
  employee_name: string;
  employee_email: string | null;
}

export type EmployeeActivityStatus = 'ACTIVE' | 'RESIGNED' | 'TERMINATED';

export interface EmployeeRecord {
  employee_id: number;
  employee_code: string;
  employee_name: string;
  employee_email: string | null;
  education_id: number | null;
  education_specialization: string | null;
  employee_higher_education: string | null;
  employee_telephone: string | null;
  employee_dob: string | null;
  guardian_name?: string | null;
  job_posting_location: string | null;
  employment_type?: string;
  designation_id: number;
  unit_id: number;
  employee_joining_date: string;
  contract_end_date: string | null;
  employee_activity_status: EmployeeActivityStatus;
  exit_date: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
  designation: {
    designation_id: number;
    designation_name: string;
  };
  education?: {
    education_id: number;
    education_name: string;
  } | null;
  unit: {
    unit_id: number;
    unit_name: string;
    department: {
      department_id: number;
      department_name: string;
    };
  };
  userAccount: {
    user_id: number;
    username: string;
    is_active: boolean;
    role: {
      role_id: number;
      role_name: string;
    };
  } | null;
  active_projects_count?: number;
  active_projects?: Array<{
    project_id: number;
    project_code?: string;
    project_name: string;
  }>;
}

export interface EmployeeSkillRecord {
  employee_id: number;
  skill_id: number;
  year_of_experience: string | number;
  is_active: boolean;
  skill: {
    skill_id: number;
    skill_name: string;
    is_active: boolean;
  };
}

export interface ContractExtensionRecord {
  extension_id: number;
  employee_id: number;
  previous_end_date: string | null;
  new_end_date: string;
  extension_months: number | null;
  extension_reason: string | null;
  created_at: string;
  createdByUser: {
    user_id: number;
    username: string;
    employee: { employee_name: string };
  };
}

export interface EmployeeDetail extends EmployeeRecord {
  skills: EmployeeSkillRecord[];
  contractHistory: ContractExtensionRecord[];
  managedProjects: Array<{
    project_id: number;
    project_code?: string;
    project_name: string;
    activity_status: ProjectStatus;
  }>;
  allocations: Array<{
    allocation_id: number;
    project_id: number;
    project_role: string;
    allocation_start_date: string;
    allocation_end_date: string | null;
    project: {
      project_id: number;
      project_code?: string;
      project_name: string;
      activity_status: ProjectStatus;
    };
  }>;
}

export interface EmployeeOption {
  employee_id: number;
  employee_code: string;
  employee_name: string;
  designation: { designation_name: string };
}

export type ProjectStatus = 'PLANNED' | 'ACTIVE' | 'ON_HOLD' | 'COMPLETED' | 'CANCELLED';

export interface ProjectRecord {
  project_id: number;
  project_code?: string;
  project_name: string;
  project_description: string | null;
  project_funded_by: string | null;
  project_fund_allocated: string | number | null;
  project_starting_date: string;
  project_ending_date: string | null;
  activity_status: ProjectStatus;
  project_manager_id: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
  projectManager: {
    employee_id: number;
    employee_code: string;
    employee_name: string;
    employee_email: string | null;
    designation: { designation_name: string };
  };
  ownerUnit?: {
    unit_id: number;
    unit_name: string;
    department: { department_id: number; department_name: string };
  } | null;
  _count?: {
    documents: number;
  };
}

export interface ProjectDocumentRecord {
  document_id: number;
  project_id: number;
  file_name: string;
  mime_type: string;
  file_size: number;
  description: string | null;
  is_active: boolean;
  uploaded_by: number;
  created_at: string;
  updated_at: string;
  uploadedByUser: {
    user_id: number;
    username: string;
    employee: {
      employee_id: number;
      employee_code: string;
      employee_name: string;
    };
  };
}

export type AllocationStatus = 'ALLOCATED' | 'RELEASED';

export interface AllocationRecord {
  allocation_id: number;
  employee_id: number;
  project_id: number;
  project_role: string;
  remuneration: string | number | null;
  allocation_status: AllocationStatus;
  allocation_start_date: string;
  allocation_end_date: string | null;
  posting_location?: string | null;
  remarks?: string | null;
  allocated_by: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
  employee: {
    employee_id: number;
    employee_code: string;
    employee_name: string;
    employee_email: string | null;
    designation: {
      designation_id: number;
      designation_name: string;
    };
  };
  project: {
    project_id: number;
    project_code?: string;
    project_name: string;
    project_manager_id: number;
    project_starting_date: string;
    project_ending_date: string | null;
    activity_status: ProjectStatus;
    is_active: boolean;
  };
  allocatedByUser: {
    user_id: number;
    username: string;
    employee: { employee_name: string; employee_code: string };
  };
}

export interface EligibleEmployeeOption {
  employee_id: number;
  employee_code: string;
  employee_name: string;
  employee_joining_date: string;
  contract_end_date: string | null;
  designation: {
    designation_id: number;
    designation_name: string;
  };
  education?: {
    education_id: number;
    education_name: string;
  } | null;
  matched_skill: {
    skill_id: number;
    skill_name: string;
    year_of_experience: number;
  } | null;
  skills: Array<{
    skill_id: number;
    skill_name: string;
    year_of_experience: number;
  }>;
  current_projects: Array<{
    allocation_id: number;
    project_id: number;
    project_code?: string;
    project_name: string;
    activity_status: ProjectStatus;
    project_role: string;
    allocation_start_date: string;
    allocation_end_date: string | null;
  }>;
}

export type AttendanceSubmissionStatus = 'DRAFT' | 'SUBMITTED' | 'HR_VERIFIED' | 'EXPORTED';

export interface AttendanceUserSummary {
  user_id: number;
  username: string;
  employee: {
    employee_id: number;
    employee_code: string;
    employee_name: string;
  };
}

export interface AttendanceSubmissionSummary {
  submission_id: number;
  project_id: number;
  attendance_month: string;
  submission_status: AttendanceSubmissionStatus;
  submitted_by: number | null;
  submitted_at: string | null;
  verified_by: number | null;
  verified_at: string | null;
  exported_by: number | null;
  exported_at: string | null;
  is_active: boolean;
  entries_count: number;
  project: {
    project_id: number;
    project_code?: string;
    project_name: string;
    project_manager_id: number;
    activity_status: ProjectStatus;
    is_active: boolean;
  };
  submittedByUser: AttendanceUserSummary | null;
  verifiedByUser: AttendanceUserSummary | null;
  exportedByUser: AttendanceUserSummary | null;
}

export interface AttendanceEntryRecord {
  entry_id: number;
  submission_id: number;
  allocation_id: number;
  days_present: number;
  days_absent: number;
  project_role: string;
  allocation_status: AllocationStatus;
  allocation_start_date: string;
  allocation_end_date: string | null;
  employee: {
    employee_id: number;
    employee_code: string;
    employee_name: string;
    employee_joining_date: string;
    designation: { designation_name: string };
  };
}

export interface AttendanceSubmissionDetail extends AttendanceSubmissionSummary {
  total_days_in_month: number;
  entries: AttendanceEntryRecord[];
}

export interface DashboardCounts {
  projects: { total: number; active: number };
  employees: { total: number; active: number };
  active_allocations: number;
}

export interface AuditLogRecord {
  audit_id: string;
  table_name: string;
  record_id: number;
  action_type: 'INSERT' | 'UPDATE' | 'DELETE' | 'SOFT_DELETE';
  old_values: Record<string, unknown> | null;
  new_values: Record<string, unknown> | null;
  changed_by: number | null;
  changed_by_user: {
    user_id: number;
    username: string;
    employee: { employee_name: string };
  } | null;
  changed_at: string;
  ip_address: string | null;
}

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}
