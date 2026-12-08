export type RoleName = 'Super Admin' | 'HR Manager' | 'Project Manager';

export interface AuthUser {
  user_id: number;
  employee_id: number;
  role_id: number;
  role_name: RoleName;
  username: string;
  employee_name: string;
  employee_email: string;
}

export type MasterType = 'departments' | 'units' | 'designations' | 'skills' | 'roles';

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
    employee_email: string;
    employee_activity_status: string;
    is_active: boolean;
  };
}

export interface UnlinkedEmployeeOption {
  employee_id: number;
  employee_code: string;
  employee_name: string;
  employee_email: string;
}

export type EmployeeActivityStatus = 'ACTIVE' | 'RESIGNED' | 'TERMINATED';

export interface EmployeeRecord {
  employee_id: number;
  employee_code: string;
  employee_name: string;
  employee_email: string;
  employee_higher_education: string | null;
  employee_telephone: string | null;
  employee_dob: string | null;
  designation_id: number;
  unit_id: number;
  employee_joining_date: string;
  employee_activity_status: EmployeeActivityStatus;
  exit_date: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
  designation: {
    designation_id: number;
    designation_name: string;
  };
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
  } | null;
  active_projects_count?: number;
  active_projects?: Array<{
    project_id: number;
    project_code: string;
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

export interface TransferRecord {
  transfer_id: number;
  employee_id: number;
  from_unit_id: number | null;
  to_unit_id: number;
  from_designation_id: number | null;
  to_designation_id: number;
  effective_date: string;
  transfer_reason: string | null;
  approved_by: number;
  created_at: string;
  fromUnit: { unit_id: number; unit_name: string } | null;
  toUnit: { unit_id: number; unit_name: string };
  fromDesignation: { designation_id: number; designation_name: string } | null;
  toDesignation: { designation_id: number; designation_name: string };
  approvedByUser: {
    user_id: number;
    username: string;
    employee: { employee_name: string };
  };
}

export interface EmployeeDetail extends EmployeeRecord {
  skills: EmployeeSkillRecord[];
  transferHistory: TransferRecord[];
  managedProjects: Array<{
    project_id: number;
    project_code: string;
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
      project_code: string;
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

export interface ApproverUserOption {
  user_id: number;
  username: string;
  employee: { employee_name: string; employee_code: string };
  role: { role_name: string };
}

export type ProjectStatus = 'PLANNED' | 'ACTIVE' | 'ON_HOLD' | 'COMPLETED' | 'CANCELLED';

export interface ProjectRecord {
  project_id: number;
  project_code: string;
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
    employee_email: string;
    designation: { designation_name: string };
  };
}

export type RequisitionType = 'NEW_HIRE' | 'RESHUFFLE';

export type RequisitionStatus =
  | 'PENDING_APPROVAL'
  | 'APPROVED'
  | 'REJECTED'
  | 'PARTIALLY_FULFILLED'
  | 'FULFILLED'
  | 'CANCELLED';

export type ApprovalDecision = 'PENDING' | 'APPROVED' | 'REJECTED';

export interface RequisitionApprovalRecord {
  approval_id: number;
  requisition_id: number;
  approval_level: number;
  approver_id: number | null;
  decision: ApprovalDecision;
  comments: string | null;
  decided_at: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
  approver: {
    user_id: number;
    username: string;
    employee: {
      employee_id: number;
      employee_code: string;
      employee_name: string;
    };
  } | null;
}

export interface RequisitionRecord {
  requisition_id: number;
  project_id: number;
  requested_by: number;
  requisition_type: RequisitionType;
  designation_id: number;
  skill_id: number;
  headcount: number;
  filled_count: number;
  required_from: string;
  required_to: string | null;
  requisition_status: RequisitionStatus;
  is_active: boolean;
  created_at: string;
  updated_at: string;
  project: {
    project_id: number;
    project_code: string;
    project_name: string;
    project_manager_id: number;
    project_starting_date: string;
    project_ending_date: string | null;
    activity_status: ProjectStatus;
    is_active: boolean;
  };
  requestedByUser: {
    user_id: number;
    username: string;
    employee: {
      employee_id: number;
      employee_code: string;
      employee_name: string;
    };
  };
  designation: {
    designation_id: number;
    designation_name: string;
  };
  skill: {
    skill_id: number;
    skill_name: string;
  };
  approvals: RequisitionApprovalRecord[];
}

export interface RequisitionFieldsPayload {
  requisition_type: RequisitionType;
  designation_id: number;
  skill_id: number;
  headcount: number;
  required_from: string;
  required_to: string | null;
}

export type AllocationStatus = 'ALLOCATED' | 'RELEASED';

export interface AllocationRecord {
  allocation_id: number;
  employee_id: number;
  project_id: number;
  requisition_id: number | null;
  project_role: string;
  remuneration: string | number | null;
  allocation_status: AllocationStatus;
  allocation_start_date: string;
  allocation_end_date: string | null;
  allocated_by: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
  employee: {
    employee_id: number;
    employee_code: string;
    employee_name: string;
    employee_email: string;
    designation: {
      designation_id: number;
      designation_name: string;
    };
  };
  project: {
    project_id: number;
    project_code: string;
    project_name: string;
    project_manager_id: number;
    project_starting_date: string;
    project_ending_date: string | null;
    activity_status: ProjectStatus;
    is_active: boolean;
  };
  requisition: {
    requisition_id: number;
    requisition_type: RequisitionType;
    requisition_status: RequisitionStatus;
    headcount: number;
    designation: { designation_id: number; designation_name: string };
    skill: { skill_id: number; skill_name: string };
  } | null;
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
  designation: {
    designation_id: number;
    designation_name: string;
  };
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
    project_code: string;
    project_name: string;
    activity_status: ProjectStatus;
    project_role: string;
    allocation_start_date: string;
    allocation_end_date: string | null;
  }>;
}

export interface DashboardCounts {
  projects: { total: number; active: number };
  employees: { total: number; active: number };
  open_requisitions: number;
  pending_approvals: number;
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
