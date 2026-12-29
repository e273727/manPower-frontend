import React, { useEffect, useState } from 'react';
import { AlertTriangle, ArrowLeft, X } from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { extractErrorMessage } from '../../api/client';
import { employeesApi } from '../../api/employees.api';
import { mastersApi } from '../../api/masters.api';
import { FormError } from '../../components/form/FormError';
import { FormField } from '../../components/form/FormField';
import { Button } from '../../components/ui/Button';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { DatePicker } from '../../components/ui/DatePicker';
import { Input } from '../../components/ui/Input';
import { Select } from '../../components/ui/Select';
import { EmployeeFormSkeleton } from '../../components/ui/Skeleton';
import { AppLayout } from '../../layouts/AppLayout';
import { EmployeeActivityStatus, MasterItem } from '../../types';
import { toDateInput } from '../../utils/formatDate';
import { goBack } from '../../utils/navigation';
import { isValidEmail, isValidIndianPhone } from '../../utils/validators';

interface SkillDraftRow {
  rowKey: string;
  skill_id: string;
  year_of_experience: string;
}

interface SkillRowError {
  skill_id?: string;
  year_of_experience?: string;
}

const GUARDIAN_RELATIONSHIPS = [
  'Father',
  'Mother',
  'Spouse',
  'Son',
  'Daughter',
  'Brother',
  'Sister',
  'Grandparent',
  'Legal guardian',
] as const;

function splitFullName(fullName: string): { first: string; middle: string; last: string } {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return { first: '', middle: '', last: '' };
  if (parts.length === 1) return { first: parts[0], middle: '', last: '' };
  if (parts.length === 2) return { first: parts[0], middle: '', last: parts[1] };

  const hasHonorific = /^(mr\.?|ms\.?|mrs\.?|dr\.?|shri|lt\.?)$/i.test(parts[0]);
  if (hasHonorific) {
    if (parts.length === 3) {
      return { first: `${parts[0]} ${parts[1]}`, middle: '', last: parts[2] };
    }
    return {
      first: `${parts[0]} ${parts[1]}`,
      middle: parts.slice(2, -1).join(' '),
      last: parts[parts.length - 1],
    };
  }

  return {
    first: parts[0],
    middle: parts.slice(1, -1).join(' '),
    last: parts[parts.length - 1],
  };
}

const EMPLOYEE_CREATE_DRAFT_KEY = 'pmms_new_employee_draft_v1';

interface EmployeeCreateDraft {
  employeeCode: string;
  firstName: string;
  middleName: string;
  lastName: string;
  employeeEmail: string;
  educationId: string;
  educationSpec: string;
  higherEd: string;
  additionalQuals: Array<{ education_id: string; specialization: string; custom_name: string }>;
  genderId: string;
  guardianName: string;
  guardianRelationship: string;
  guardianRelationshipOther: string;
  aadhaarNumber: string;
  panNumber: string;
  address: string;
  addressLine1: string;
  addressLine2: string;
  pincodeText: string;
  pincodeId: string;
  stateId: string;
  districtId: string;
  telephone: string;
  emergencyContactNumber: string;
  dob: string;
  jobPostingLocation: string;
  designationId: string;
  unitId: string;
  joiningDate: string;
  contractEndDate: string;
  skillRows: SkillDraftRow[];
}

function readEmployeeCreateDraft(): Partial<EmployeeCreateDraft> | null {
  try {
    const raw = sessionStorage.getItem(EMPLOYEE_CREATE_DRAFT_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as Partial<EmployeeCreateDraft>;
  } catch {
    return null;
  }
}

function stripIndianCountryCode(raw: string | null | undefined): string {
  if (!raw) return '';
  let digits = raw.replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) {
    digits = digits.slice(2);
  }
  return digits.slice(0, 10);
}

const CONTRACT_DURATION_OPTIONS = [
  { label: '3 months', months: 3 },
  { label: '6 months', months: 6 },
  { label: '12 months', months: 12 },
];

function addMonthsToIsoDate(isoDate: string, months: number): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate.slice(0, 10));
  if (!match) return '';
  const y = Number(match[1]);
  const m = Number(match[2]) - 1;
  const d = Number(match[3]);
  const target = new Date(Date.UTC(y, m + months, 1));
  const lastDay = new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0)).getUTCDate();
  target.setUTCDate(Math.min(d, lastDay));
  return target.toISOString().slice(0, 10);
}

function clearEmployeeCreateDraft(): void {
  try {
    sessionStorage.removeItem(EMPLOYEE_CREATE_DRAFT_KEY);
  } catch {
    // ignore storage errors
  }
}

export function EmployeeFormPage() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();

  const [initialDraft] = useState<Partial<EmployeeCreateDraft> | null>(() =>
    isEdit ? null : readEmployeeCreateDraft(),
  );

  const [units, setUnits] = useState<MasterItem[]>([]);
  const [designations, setDesignations] = useState<MasterItem[]>([]);
  const [educations, setEducations] = useState<MasterItem[]>([]);
  const [genders, setGenders] = useState<MasterItem[]>([]);
  const [states, setStates] = useState<MasterItem[]>([]);
  const [districts, setDistricts] = useState<MasterItem[]>([]);
  const [skillsMaster, setSkillsMaster] = useState<MasterItem[]>([]);
  const [loading, setLoading] = useState(isEdit);

  const [employeeCode, setEmployeeCode] = useState(initialDraft?.employeeCode ?? '');
  const [firstName, setFirstName] = useState(initialDraft?.firstName ?? '');
  const [middleName, setMiddleName] = useState(initialDraft?.middleName ?? '');
  const [lastName, setLastName] = useState(initialDraft?.lastName ?? '');
  const [employeeEmail, setEmployeeEmail] = useState(initialDraft?.employeeEmail ?? '');
  const [educationId, setEducationId] = useState(initialDraft?.educationId ?? '');
  const [educationSpec, setEducationSpec] = useState(initialDraft?.educationSpec ?? '');
  const [higherEd, setHigherEd] = useState(initialDraft?.higherEd ?? '');
  const [additionalQuals, setAdditionalQuals] = useState<
    Array<{ education_id: string; specialization: string; custom_name: string }>
  >(Array.isArray(initialDraft?.additionalQuals) ? initialDraft.additionalQuals : []);
  const [genderId, setGenderId] = useState(initialDraft?.genderId ?? '');
  const [guardianName, setGuardianName] = useState(initialDraft?.guardianName ?? '');
  const [guardianRelationship, setGuardianRelationship] = useState(
    initialDraft?.guardianRelationship ?? '',
  );
  const [guardianRelationshipOther, setGuardianRelationshipOther] = useState(
    initialDraft?.guardianRelationshipOther ?? '',
  );
  const [aadhaarNumber, setAadhaarNumber] = useState(
    (initialDraft?.aadhaarNumber ?? '').replace(/\D/g, '').slice(0, 12),
  );
  const [panNumber, setPanNumber] = useState(
    (initialDraft?.panNumber ?? '').toUpperCase().slice(0, 10),
  );
  const [address, setAddress] = useState(initialDraft?.address ?? '');
  const [addressLine1, setAddressLine1] = useState(initialDraft?.addressLine1 ?? '');
  const [addressLine2, setAddressLine2] = useState(initialDraft?.addressLine2 ?? '');
  const [pincodeText, setPincodeText] = useState(initialDraft?.pincodeText ?? '');
  const [pincodeId, setPincodeId] = useState(initialDraft?.pincodeId ?? '');
  const [stateId, setStateId] = useState(initialDraft?.stateId ?? '');
  const [districtId, setDistrictId] = useState(initialDraft?.districtId ?? '');
  const [pincodeStatus, setPincodeStatus] = useState<string | null>(null);
  const [pincodeLookingUp, setPincodeLookingUp] = useState(false);
  const [telephone, setTelephone] = useState(stripIndianCountryCode(initialDraft?.telephone));
  const [emergencyContactNumber, setEmergencyContactNumber] = useState(
    stripIndianCountryCode(initialDraft?.emergencyContactNumber),
  );
  const [dob, setDob] = useState(initialDraft?.dob ?? '');
  const [jobPostingLocation, setJobPostingLocation] = useState(
    isEdit ? '' : (initialDraft?.jobPostingLocation ?? 'SRHU'),
  );
  const [designationId, setDesignationId] = useState(initialDraft?.designationId ?? '');
  const [unitId, setUnitId] = useState(initialDraft?.unitId ?? '');
  const [joiningDate, setJoiningDate] = useState(initialDraft?.joiningDate ?? '');
  const [contractEndDate, setContractEndDate] = useState(initialDraft?.contractEndDate ?? '');
  const [activityStatus, setActivityStatus] = useState<EmployeeActivityStatus>('ACTIVE');
  const [exitDate, setExitDate] = useState<string | null>(null);

  const [skillRows, setSkillRows] = useState<SkillDraftRow[]>(
    Array.isArray(initialDraft?.skillRows) ? initialDraft.skillRows : [],
  );
  const [skillErrors, setSkillErrors] = useState<Record<string, SkillRowError>>({});
  const [addSkillOpen, setAddSkillOpen] = useState(false);
  const [addSkillName, setAddSkillName] = useState('');
  const [addSkillError, setAddSkillError] = useState<string | null>(null);
  const [addSkillSaving, setAddSkillSaving] = useState(false);

  const [activeTab, setActiveTab] = useState<'personal' | 'organizational'>('personal');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [warningToast, setWarningToast] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [addDesigOpen, setAddDesigOpen] = useState(false);
  const [addDesigName, setAddDesigName] = useState('');
  const [addDesigStep, setAddDesigStep] = useState<'input' | 'confirm'>('input');
  const [addDesigError, setAddDesigError] = useState<string | null>(null);
  const [addDesigSaving, setAddDesigSaving] = useState(false);

  useEffect(() => {
    if (!warningToast) return;
    const timer = window.setTimeout(() => setWarningToast(null), 5000);
    return () => window.clearTimeout(timer);
  }, [warningToast]);

  useEffect(() => {
    if (isEdit) return;
    try {
      const draft: EmployeeCreateDraft = {
        employeeCode,
        firstName,
        middleName,
        lastName,
        employeeEmail,
        educationId,
        educationSpec,
        higherEd,
        additionalQuals,
        genderId,
        guardianName,
        guardianRelationship,
        guardianRelationshipOther,
        aadhaarNumber,
        panNumber,
        address,
        addressLine1,
        addressLine2,
        pincodeText,
        pincodeId,
        stateId,
        districtId,
        telephone,
        emergencyContactNumber,
        dob,
        jobPostingLocation,
        designationId,
        unitId,
        joiningDate,
        contractEndDate,
        skillRows,
      };
      sessionStorage.setItem(EMPLOYEE_CREATE_DRAFT_KEY, JSON.stringify(draft));
    } catch {
      // ignore storage errors
    }
  }, [
    isEdit,
    employeeCode,
    firstName,
    middleName,
    lastName,
    employeeEmail,
    educationId,
    educationSpec,
    higherEd,
    additionalQuals,
    genderId,
    guardianName,
    guardianRelationship,
    guardianRelationshipOther,
    aadhaarNumber,
    panNumber,
    address,
    addressLine1,
    addressLine2,
    pincodeText,
    pincodeId,
    stateId,
    districtId,
    telephone,
    emergencyContactNumber,
    dob,
    jobPostingLocation,
    designationId,
    unitId,
    joiningDate,
    contractEndDate,
    skillRows,
  ]);

  useEffect(() => {
    Promise.allSettled([
      mastersApi.list('units', { is_active: 'true' }),
      mastersApi.list('designations', { is_active: 'true' }),
      mastersApi.list('educations', { is_active: 'true' }),
      mastersApi.list('genders', { is_active: 'true' }),
      mastersApi.list('states', { is_active: 'true' }),
      !isEdit ? mastersApi.list('skills', { is_active: 'true' }) : Promise.resolve([] as MasterItem[]),
    ]).then(([uRes, dRes, edRes, gRes, stRes, sRes]) => {
      if (uRes.status === 'fulfilled') setUnits(uRes.value);
      if (dRes.status === 'fulfilled') setDesignations(dRes.value);
      if (edRes.status === 'fulfilled') setEducations(edRes.value);
      if (gRes.status === 'fulfilled') setGenders(gRes.value);
      if (stRes.status === 'fulfilled') setStates(stRes.value);
      if (sRes.status === 'fulfilled') setSkillsMaster(sRes.value);
    });
  }, [isEdit]);

  useEffect(() => {
    if (!stateId) {
      setDistricts([]);
      return;
    }
    let cancelled = false;
    mastersApi
      .list('districts', { is_active: 'true', state_id: stateId })
      .then((rows) => {
        if (!cancelled) setDistricts(rows);
      })
      .catch(() => {
        if (!cancelled) setDistricts([]);
      });
    return () => {
      cancelled = true;
    };
  }, [stateId]);

  async function handlePincodeChange(raw: string) {
    const digits = raw.replace(/\D/g, '').slice(0, 6);
    setPincodeText(digits);
    setPincodeId('');
    setPincodeStatus(null);
    if (digits.length !== 6) return;

    setPincodeLookingUp(true);
    try {
      const match = await mastersApi.lookupPincode(digits);
      setPincodeId(String(match.pincode_id));
      setStateId(String(match.state_id));
      setDistrictId(String(match.district_id));
      setPincodeStatus(`Auto-filled: ${match.district_name}, ${match.state_name}`);
    } catch {
      setPincodeStatus('PIN code not found in master — select State and District manually.');
    } finally {
      setPincodeLookingUp(false);
    }
  }

  useEffect(() => {
    if (!id) return;
    setLoading(true);
    employeesApi
      .getById(Number(id))
      .then((emp) => {
        setEmployeeCode(emp.employee_code);
        const nameParts = splitFullName(emp.employee_name);
        setFirstName(nameParts.first);
        setMiddleName(nameParts.middle);
        setLastName(nameParts.last);
        setEmployeeEmail(emp.employee_email || '');
        setEducationId(emp.education_id ? String(emp.education_id) : '');
        setEducationSpec(emp.education_specialization || '');
        setHigherEd(emp.employee_higher_education || '');
        setAdditionalQuals(
          (emp.additionalEducations ?? []).slice(0, 2).map((q) => ({
            education_id: q.education_id ? String(q.education_id) : '',
            specialization: q.specialization || '',
            custom_name: q.custom_name || '',
          })),
        );
        if (emp.education) {
          setEducations((prev) =>
            prev.some((item) => item.id === emp.education!.education_id)
              ? prev
              : [
                ...prev,
                {
                  id: emp.education!.education_id,
                  name: `${emp.education!.education_name} (Archived)`,
                  is_active: false,
                  created_at: '',
                  updated_at: '',
                },
              ],
          );
        }
        setTelephone(stripIndianCountryCode(emp.employee_telephone));
        setEmergencyContactNumber(stripIndianCountryCode(emp.emergency_contact_number));
        setAddress(emp.employee_address ?? '');
        setAddressLine1(emp.address_line_1 ?? '');
        setAddressLine2(emp.address_line_2 ?? '');
        setPincodeText(emp.pincode?.pincode ?? '');
        setPincodeId(emp.pincode_id ? String(emp.pincode_id) : '');
        setStateId(emp.state_id ? String(emp.state_id) : '');
        setDistrictId(emp.district_id ? String(emp.district_id) : '');
        setGuardianName(emp.guardian_name ?? '');
        setAadhaarNumber((emp.aadhaar_number ?? '').replace(/\D/g, '').slice(0, 12));
        setPanNumber((emp.pan_number ?? '').toUpperCase().slice(0, 10));
        const existingGuardianRelationship = emp.guardian_relationship ?? '';
        if (GUARDIAN_RELATIONSHIPS.includes(existingGuardianRelationship as (typeof GUARDIAN_RELATIONSHIPS)[number])) {
          setGuardianRelationship(existingGuardianRelationship);
          setGuardianRelationshipOther('');
        } else if (existingGuardianRelationship) {
          setGuardianRelationship('OTHER');
          setGuardianRelationshipOther(existingGuardianRelationship);
        } else {
          setGuardianRelationship('');
          setGuardianRelationshipOther('');
        }
        setGenderId(emp.gender_id ? String(emp.gender_id) : '');
        if (emp.gender) {
          setGenders((prev) =>
            prev.some((item) => item.id === emp.gender!.gender_id)
              ? prev
              : [
                ...prev,
                {
                  id: emp.gender!.gender_id,
                  name: `${emp.gender!.gender_name} (Archived)`,
                  is_active: false,
                  created_at: '',
                  updated_at: '',
                },
              ],
          );
        }
        setDob(toDateInput(emp.employee_dob));
        setJobPostingLocation(emp.job_posting_location ?? '');
        setDesignationId(String(emp.designation_id));
        setUnitId(String(emp.unit_id));
        setJoiningDate(toDateInput(emp.employee_joining_date));
        setContractEndDate(toDateInput(emp.contract_end_date));
        setActivityStatus(emp.employee_activity_status);
        setExitDate(emp.exit_date ? toDateInput(emp.exit_date) : null);
      })
      .catch((err) => setFormError(extractErrorMessage(err)))
      .finally(() => setLoading(false));
  }, [id]);

  function toggleSkillSelection(skillIdNum: number) {
    const idStr = String(skillIdNum);
    setSkillRows((prev) => {
      if (prev.some((row) => row.skill_id === idStr)) {
        return prev.filter((row) => row.skill_id !== idStr);
      }
      return [
        ...prev,
        {
          rowKey: `skill-${skillIdNum}`,
          skill_id: idStr,
          year_of_experience: '0',
        },
      ];
    });
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);

    const combinedName = [firstName.trim(), middleName.trim(), lastName.trim()]
      .filter(Boolean)
      .join(' ');
    const guardianRelationshipValue =
      guardianRelationship === 'OTHER' ? guardianRelationshipOther.trim() : guardianRelationship.trim();

    const errs: Record<string, string> = {};
    if (!firstName.trim()) {
      errs.firstName = 'First name is required.';
    } else if (combinedName.length < 2) {
      errs.firstName = 'Name must be at least 2 characters.';
    }
    if (!isValidEmail(employeeEmail)) errs.employeeEmail = 'Valid email is required.';
    if (!isValidIndianPhone(telephone)) {
      errs.telephone = 'Enter a valid 10-digit Indian mobile number starting with 6–9.';
    }
    const selectedEducationObj = educations.find((ed) => String(ed.id) === educationId);
    const isOtherSelected = selectedEducationObj?.name.trim().toLowerCase() === 'other';
    if (isOtherSelected && !higherEd.trim()) {
      errs.higherEd = 'Please specify the qualification.';
    }
    if (!designationId) errs.designationId = 'Designation is required.';
    if (!unitId) errs.unitId = 'Unit is required.';
    if (!joiningDate) errs.joiningDate = 'Joining date is required.';
    if (dob && joiningDate && dob >= joiningDate) {
      errs.dob = 'Date of birth must be strictly before joining date.';
    }
    if (guardianName.trim() && !guardianRelationshipValue) {
      errs.guardianRelationship = 'Relationship to the employee is required when a guardian name is provided.';
    } else if (guardianRelationshipValue && !guardianName.trim()) {
      errs.guardianName = 'Guardian name is required when a relationship is provided.';
    }
    if (emergencyContactNumber && !/^[6-9]\d{9}$/.test(emergencyContactNumber)) {
      errs.emergencyContactNumber = 'Enter a valid 10-digit Indian mobile number (starts with 6–9).';
    }
    if (!aadhaarNumber) {
      errs.aadhaarNumber = 'Aadhaar number is required.';
    } else if (!/^\d{12}$/.test(aadhaarNumber)) {
      errs.aadhaarNumber = 'Enter a valid 12-digit Aadhaar number.';
    }
    if (!panNumber) {
      errs.panNumber = 'PAN number is required.';
    } else if (!/^[A-Z]{5}[0-9]{4}[A-Z]$/.test(panNumber)) {
      errs.panNumber = 'Enter a valid 10-character PAN (e.g. ABCDE1234F).';
    }
    if (contractEndDate && joiningDate) {
      if (contractEndDate < joiningDate) {
        errs.contractEndDate = 'Contract end date cannot be before joining date.';
      } else {
        const maxEndDate = addMonthsToIsoDate(joiningDate, 12);
        if (maxEndDate && contractEndDate > maxEndDate) {
          errs.contractEndDate = 'Employee contract cannot exceed 1 year (12 months).';
        }
      }
    }
    if (isEdit && activityStatus !== 'ACTIVE') {
      if (!exitDate) {
        errs.exitDate = 'Exit date is required when status is Resigned or Terminated.';
      } else if (joiningDate && exitDate < joiningDate) {
        errs.exitDate = 'Exit date cannot be before joining date.';
      }
    }

    const rowErrs: Record<string, SkillRowError> = {};
    if (!isEdit) {
      const seenSkills = new Set<string>();
      for (const row of skillRows) {
        const currentErr: SkillRowError = {};
        if (!row.skill_id) {
          currentErr.skill_id = 'Skill is required.';
        } else if (seenSkills.has(row.skill_id)) {
          currentErr.skill_id = 'Duplicate skill selected.';
        } else {
          seenSkills.add(row.skill_id);
        }

        const numYoe = Number(row.year_of_experience);
        if (row.year_of_experience === '' || Number.isNaN(numYoe) || numYoe < 0 || numYoe > 60) {
          currentErr.year_of_experience = 'Experience must be between 0 and 60.';
        }

        if (currentErr.skill_id || currentErr.year_of_experience) {
          rowErrs[row.rowKey] = currentErr;
        }
      }
    }

    setFieldErrors(errs);
    setSkillErrors(rowErrs);
    if (Object.keys(errs).length > 0 || Object.keys(rowErrs).length > 0) {
      const missingLabels: string[] = [];
      if (errs.firstName) missingLabels.push('First name');
      if (errs.employeeEmail) missingLabels.push('Email');
      if (errs.telephone) missingLabels.push('Telephone');
      if (errs.emergencyContactNumber) missingLabels.push('Emergency contact number');
      if (errs.aadhaarNumber) missingLabels.push('Aadhaar number');
      if (errs.panNumber) missingLabels.push('PAN number');
      if (errs.higherEd) missingLabels.push('Specify qualification');
      if (errs.dob) missingLabels.push('Date of birth');
      if (errs.designationId) missingLabels.push('Designation');
      if (errs.unitId) missingLabels.push('Organizational unit');
      if (errs.joiningDate) missingLabels.push('Joining date');
      if (errs.contractEndDate) missingLabels.push('Contract end date');
      if (errs.exitDate) missingLabels.push('Exit date');
      if (Object.keys(rowErrs).length > 0) missingLabels.push('Skills');

      setWarningToast(
        missingLabels.length > 0
          ? `Please complete the required fields before saving: ${missingLabels.join(', ')}.`
          : 'Please fix the highlighted fields before saving.',
      );

      const hasPersonalError = Boolean(
        errs.firstName ||
        errs.employeeEmail ||
        errs.telephone ||
        errs.dob ||
        errs.higherEd ||
        errs.guardianName ||
        errs.guardianRelationship,
      );
      if (hasPersonalError) {
        setActiveTab('personal');
      } else {
        setActiveTab('organizational');
      }
      return;
    }
    setWarningToast(null);

    setSaving(true);
    try {
      const payload = {
        ...(isEdit ? { employee_code: employeeCode.trim() } : {}),
        employee_name: combinedName,
        employee_email: employeeEmail.trim(),
        education_id: educationId ? Number(educationId) : null,
        education_specialization: educationId ? educationSpec.trim() || null : null,
        employee_higher_education:
          isOtherSelected || !educationId ? higherEd.trim() || null : null,
        additional_qualifications: additionalQuals
          .filter((q) => q.education_id || q.custom_name.trim())
          .map((q) => ({
            education_id: q.education_id ? Number(q.education_id) : null,
            specialization: q.specialization.trim() || null,
            custom_name: q.custom_name.trim() || null,
          })),
        gender_id: genderId ? Number(genderId) : null,
        employee_address: address.trim() || null,
        address_line_1: addressLine1.trim() || null,
        address_line_2: addressLine2.trim() || null,
        pincode_id: pincodeId ? Number(pincodeId) : null,
        district_id: districtId ? Number(districtId) : null,
        state_id: stateId ? Number(stateId) : null,
        guardian_name: guardianName.trim() || null,
        guardian_relationship: guardianRelationshipValue || null,
        aadhaar_number: aadhaarNumber || null,
        pan_number: panNumber || null,
        employee_telephone: telephone ? `+91 ${telephone}` : null,
        emergency_contact_number: emergencyContactNumber ? `+91 ${emergencyContactNumber}` : null,
        employee_dob: dob || null,
        job_posting_location: jobPostingLocation.trim() || null,
        designation_id: Number(designationId),
        unit_id: Number(unitId),
        employee_joining_date: joiningDate,
        contract_end_date: contractEndDate || null,
      };

      if (isEdit && id) {
        await employeesApi.update(Number(id), {
          ...payload,
          employee_activity_status: activityStatus,
          exit_date: activityStatus === 'ACTIVE' ? null : exitDate,
        });
        navigate(`/employees/${id}`);
      } else {
        const created = await employeesApi.create({
          ...payload,
          ...(skillRows.length > 0
            ? {
              skills: skillRows.map((row) => ({
                skill_id: Number(row.skill_id),
                year_of_experience: Number(row.year_of_experience),
              })),
            }
            : {}),
        });
        clearEmployeeCreateDraft();
        navigate(`/employees/${created.employee_id}`);
      }
    } catch (err) {
      setFormError(extractErrorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <AppLayout title={isEdit ? 'Edit employee' : 'Add employee'}>
      <div className="flex flex-col gap-gutter-lg w-full max-w-4xl mx-auto">
        <button
          type="button"
          onClick={() => goBack(navigate, isEdit && id ? `/employees/${id}` : '/employees')}
          className="inline-flex items-center gap-1.5 font-label text-label-md text-on-surface-variant hover:text-on-surface w-fit"
        >
          <ArrowLeft className="w-4 h-4" />
          Back
        </button>

        {loading ? (
          <EmployeeFormSkeleton />
        ) : (
          <form
            onSubmit={handleSubmit}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && e.target instanceof HTMLInputElement) {
                e.preventDefault();
              }
            }}
            noValidate
            className="bg-surface-container-lowest border border-outline-variant rounded p-gutter-lg flex flex-col gap-gutter-md"
          >
            <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
              <h2 className="font-headline text-headline-md text-on-surface">
                {isEdit ? 'Edit employee' : 'Add employee'}
              </h2>
              {isEdit && employeeCode ? (
                <span className="inline-flex items-center px-2.5 py-1 rounded bg-surface-container-low border border-outline-variant font-label text-label-sm text-on-surface tabular-nums">
                  {employeeCode}
                </span>
              ) : null}
            </div>

            <FormError message={formError} />

            <div className="border-b border-outline-variant flex items-center gap-gutter-lg" role="tablist">
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'personal'}
                onClick={() => setActiveTab('personal')}
                className={`pb-gutter-sm font-label text-label-md border-b-2 transition-colors inline-flex items-center gap-1.5 ${activeTab === 'personal'
                  ? 'border-primary text-primary'
                  : 'border-transparent text-on-surface-variant hover:text-on-surface'
                  }`}
              >
                Personal details
                {fieldErrors.firstName ||
                  fieldErrors.employeeEmail ||
                  fieldErrors.telephone ||
                  fieldErrors.dob ||
                  fieldErrors.guardianName ||
                  fieldErrors.guardianRelationship ||
                  fieldErrors.emergencyContactNumber ||
                  fieldErrors.aadhaarNumber ||
                  fieldErrors.panNumber ? (
                  <span className="w-2 h-2 rounded-full bg-error" aria-hidden="true" />
                ) : null}
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'organizational'}
                onClick={() => setActiveTab('organizational')}
                className={`pb-gutter-sm font-label text-label-md border-b-2 transition-colors inline-flex items-center gap-1.5 ${activeTab === 'organizational'
                  ? 'border-primary text-primary'
                  : 'border-transparent text-on-surface-variant hover:text-on-surface'
                  }`}
              >
                Project details
                {fieldErrors.employeeCode ||
                  fieldErrors.designationId ||
                  fieldErrors.unitId ||
                  fieldErrors.joiningDate ||
                  fieldErrors.contractEndDate ||
                  fieldErrors.exitDate ||
                  Object.keys(skillErrors).length > 0 ? (
                  <span className="w-2 h-2 rounded-full bg-error" aria-hidden="true" />
                ) : null}
              </button>
            </div>

            <div className="w-full flex flex-col gap-gutter-lg">
              {activeTab === 'personal' ? (
                <section aria-label="Personal details" className="flex flex-col gap-gutter-md">
                  <div>
                    <h3 className="font-headline text-headline-md text-on-surface">Personal details</h3>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-gutter-md">
                    <FormField label="First name" htmlFor="emp-first-name" required error={fieldErrors.firstName}>
                      <Input
                        id="emp-first-name"
                        type="text"
                        hasError={Boolean(fieldErrors.firstName)}
                        value={firstName}
                        onChange={(e) => setFirstName(e.target.value)}
                      />
                    </FormField>

                    <FormField label="Middle name" htmlFor="emp-middle-name">
                      <Input
                        id="emp-middle-name"
                        type="text"
                        value={middleName}
                        onChange={(e) => setMiddleName(e.target.value)}
                      />
                    </FormField>

                    <FormField label="Last name" htmlFor="emp-last-name">
                      <Input
                        id="emp-last-name"
                        type="text"
                        value={lastName}
                        onChange={(e) => setLastName(e.target.value)}
                      />
                    </FormField>
                  </div>

                  <FormField label="Email" htmlFor="emp-email" required error={fieldErrors.employeeEmail}>
                    <Input
                      id="emp-email"
                      type="email"
                      hasError={Boolean(fieldErrors.employeeEmail)}
                      value={employeeEmail}
                      onChange={(e) => setEmployeeEmail(e.target.value)}
                    />
                  </FormField>

                  <FormField
                    label="Telephone"
                    htmlFor="emp-phone"
                    hint="Enter 10-digit mobile number"
                    error={fieldErrors.telephone}
                  >
                    <div
                      className={`flex items-stretch rounded border overflow-hidden focus-within:ring-2 focus-within:ring-primary focus-within:border-primary ${fieldErrors.telephone ? 'border-error' : 'border-outline-variant'
                        }`}
                    >
                      <span className="inline-flex items-center px-gutter-sm bg-surface-container-low border-r border-outline-variant font-label text-label-md text-on-surface-variant select-none tabular-nums">
                        +91
                      </span>
                      <input
                        id="emp-phone"
                        type="tel"
                        inputMode="numeric"
                        maxLength={10}
                        placeholder="9876543210"
                        value={telephone}
                        onChange={(e) => {
                          const digits = e.target.value.replace(/\D/g, '').slice(0, 10);
                          setTelephone(digits);
                        }}
                        className="w-full px-gutter-sm py-2 text-body-md bg-surface-container-lowest text-on-surface placeholder:text-outline focus:outline-none tabular-nums"
                      />
                    </div>
                  </FormField>

                  <FormField label="Date of birth" htmlFor="emp-dob" error={fieldErrors.dob}>
                    <DatePicker
                      id="emp-dob"
                      hasError={Boolean(fieldErrors.dob)}
                      value={dob}
                      onChange={(e) => setDob(e.target.value)}
                    />
                  </FormField>

                  <FormField label="Gender" htmlFor="emp-gender">
                    <Select
                      id="emp-gender"
                      value={genderId}
                      onChange={(e) => setGenderId(e.target.value)}
                    >
                      <option value="">Select gender...</option>
                      {genders.map((g) => (
                        <option key={g.id} value={g.id}>
                          {g.name}
                        </option>
                      ))}
                    </Select>
                  </FormField>

                  <section aria-label="Guardian details" className="border border-outline-variant rounded p-gutter-md flex flex-col gap-gutter-md">
                    <div>
                      <h4 className="font-label text-label-md text-on-surface">Guardian details</h4>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
                      <FormField
                        label="Guardian name"
                        htmlFor="emp-guardian"
                        error={fieldErrors.guardianName}
                      >
                        <Input
                          id="emp-guardian"
                          type="text"
                          maxLength={150}
                          hasError={Boolean(fieldErrors.guardianName)}
                          placeholder="Enter guardian name"
                          value={guardianName}
                          onChange={(e) => setGuardianName(e.target.value)}
                        />
                      </FormField>
                      <FormField
                        label="Relationship to employee"
                        htmlFor="emp-guardian-relationship"
                        error={fieldErrors.guardianRelationship}
                      >
                        <Select
                          id="emp-guardian-relationship"
                          hasError={Boolean(fieldErrors.guardianRelationship)}
                          value={guardianRelationship}
                          onChange={(e) => setGuardianRelationship(e.target.value)}
                        >
                          <option value="">Select relationship...</option>
                          {GUARDIAN_RELATIONSHIPS.map((relationship) => (
                            <option key={relationship} value={relationship}>{relationship}</option>
                          ))}
                          <option value="OTHER">Other</option>
                        </Select>
                      </FormField>
                      {guardianRelationship === 'OTHER' ? (
                        <FormField
                          label="Other relationship"
                          htmlFor="emp-guardian-relationship-other"
                        >
                          <Input
                            id="emp-guardian-relationship-other"
                            type="text"
                            maxLength={100}
                            hasError={Boolean(fieldErrors.guardianRelationship)}
                            placeholder="e.g. Aunt, Uncle, or Cousin"
                            value={guardianRelationshipOther}
                            onChange={(e) => setGuardianRelationshipOther(e.target.value)}
                          />
                        </FormField>
                      ) : null}
                      <FormField
                        label="Emergency contact number"
                        htmlFor="emp-emergency-contact"
                        hint="Enter 10-digit mobile number"
                        error={fieldErrors.emergencyContactNumber}
                      >
                        <div className="flex">
                          <span className="inline-flex items-center px-3 rounded-l border border-r-0 border-outline-variant bg-surface-container-low font-label text-label-md text-on-surface-variant select-none">
                            +91
                          </span>
                          <Input
                            id="emp-emergency-contact"
                            type="tel"
                            inputMode="numeric"
                            maxLength={10}
                            hasError={Boolean(fieldErrors.emergencyContactNumber)}
                            placeholder="9876543210"
                            value={emergencyContactNumber}
                            onChange={(e) =>
                              setEmergencyContactNumber(e.target.value.replace(/\D/g, '').slice(0, 10))
                            }
                            className="rounded-l-none"
                          />
                        </div>
                      </FormField>
                    </div>
                  </section>

                  <section aria-label="Identity proof" className="border border-outline-variant rounded p-gutter-md flex flex-col gap-gutter-md">
                    <div>
                      <h4 className="font-label text-label-md text-on-surface">Identity proof</h4>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
                      <FormField
                        label="Aadhaar number"
                        htmlFor="emp-aadhaar"
                        required
                        hint="12-digit Aadhaar number"
                        error={fieldErrors.aadhaarNumber}
                      >
                        <Input
                          id="emp-aadhaar"
                          type="text"
                          inputMode="numeric"
                          maxLength={12}
                          autoComplete="off"
                          hasError={Boolean(fieldErrors.aadhaarNumber)}
                          placeholder="e.g. 123456789012"
                          value={aadhaarNumber}
                          onChange={(e) => setAadhaarNumber(e.target.value.replace(/\D/g, '').slice(0, 12))}
                        />
                      </FormField>
                      <FormField
                        label="PAN number"
                        htmlFor="emp-pan"
                        required
                        hint="Format: ABCDE1234F"
                        error={fieldErrors.panNumber}
                      >
                        <Input
                          id="emp-pan"
                          type="text"
                          maxLength={10}
                          autoComplete="off"
                          hasError={Boolean(fieldErrors.panNumber)}
                          placeholder="e.g. ABCDE1234F"
                          value={panNumber}
                          onChange={(e) =>
                            setPanNumber(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 10))
                          }
                        />
                      </FormField>
                    </div>
                  </section>

                  <div className="border border-outline-variant rounded p-gutter-md flex flex-col gap-gutter-md">
                    <p className="font-label text-label-md text-on-surface">Address</p>

                    <div className="grid grid-cols-1 gap-gutter-md">
                      <FormField label="Address line 1" htmlFor="emp-addr-1">
                        <Input
                          id="emp-addr-1"
                          type="text"
                          maxLength={255}
                          placeholder="House / flat no., street, locality"
                          value={addressLine1}
                          onChange={(e) => setAddressLine1(e.target.value)}
                        />
                      </FormField>

                      <FormField label="Address line 2" htmlFor="emp-addr-2">
                        <Input
                          id="emp-addr-2"
                          type="text"
                          maxLength={255}
                          placeholder="Landmark, village / town (optional)"
                          value={addressLine2}
                          onChange={(e) => setAddressLine2(e.target.value)}
                        />
                      </FormField>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-gutter-md">
                      <FormField
                        label="PIN code"
                        htmlFor="emp-pincode"
                        hint={
                          pincodeLookingUp
                            ? 'Looking up PIN code...'
                            : pincodeStatus || 'Enter 6-digit PIN to auto-fill'
                        }
                      >
                        <Input
                          id="emp-pincode"
                          type="text"
                          inputMode="numeric"
                          maxLength={6}
                          placeholder="e.g. 248140"
                          value={pincodeText}
                          onChange={(e) => void handlePincodeChange(e.target.value)}
                        />
                      </FormField>

                      <FormField label="State" htmlFor="emp-state">
                        <Select
                          id="emp-state"
                          value={stateId}
                          onChange={(e) => {
                            const nextState = e.target.value;
                            setStateId(nextState);
                            setDistrictId('');
                            setPincodeId('');
                            setPincodeStatus(null);
                          }}
                        >
                          <option value="">Select state...</option>
                          {states.map((s) => (
                            <option key={s.id} value={s.id}>
                              {s.name}
                            </option>
                          ))}
                        </Select>
                      </FormField>

                      <FormField label="District" htmlFor="emp-district">
                        <Select
                          id="emp-district"
                          disabled={!stateId}
                          value={districtId}
                          onChange={(e) => {
                            setDistrictId(e.target.value);
                            setPincodeId('');
                            setPincodeStatus(null);
                          }}
                        >
                          <option value="">
                            {stateId ? 'Select district...' : 'Select state first'}
                          </option>
                          {districts.map((d) => (
                            <option key={d.id} value={d.id}>
                              {d.name}
                            </option>
                          ))}
                        </Select>
                      </FormField>
                    </div>
                  </div>

                  <section
                    aria-label="Education"
                    className="border border-outline-variant rounded p-gutter-md flex flex-col gap-gutter-md"
                  >
                    <h4 className="font-label text-label-md text-on-surface">Education</h4>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
                      <FormField
                        label="Highest education"
                        htmlFor="emp-edu"
                        hint={
                          !educationId && higherEd
                            ? `Legacy value: "${higherEd}". Select a qualification to standardize.`
                            : undefined
                        }
                      >
                        <Select
                          id="emp-edu"
                          value={educationId}
                          onChange={(e) => {
                            const nextId = e.target.value;
                            setEducationId(nextId);
                            const nextEdu = educations.find((ed) => String(ed.id) === nextId);
                            const nextIsOther = nextEdu?.name.trim().toLowerCase() === 'other';
                            if (!nextId) {
                              setEducationSpec('');
                            }
                            if (nextIsOther && higherEd.trim().toLowerCase() === 'other') {
                              setHigherEd('');
                            }
                          }}
                        >
                          <option value="">Select qualification...</option>
                          {educations.map((ed) => (
                            <option key={ed.id} value={ed.id}>
                              {ed.name}
                            </option>
                          ))}
                        </Select>
                      </FormField>

                      <FormField
                        label="Specialization / branch"
                        htmlFor="emp-edu-spec"
                      >
                        <Input
                          id="emp-edu-spec"
                          type="text"
                          maxLength={100}
                          disabled={!educationId}
                          placeholder={educationId ? 'e.g. Computer Science' : 'Select a qualification first'}
                          value={educationSpec}
                          onChange={(e) => setEducationSpec(e.target.value)}
                        />
                      </FormField>
                    </div>

                    {educations.find((ed) => String(ed.id) === educationId)?.name.trim().toLowerCase() === 'other' ? (
                      <FormField
                        label="Specify qualification"
                        htmlFor="emp-edu-other"
                        required
                        error={fieldErrors.higherEd}
                      >
                        <Input
                          id="emp-edu-other"
                          type="text"
                          maxLength={150}
                          hasError={Boolean(fieldErrors.higherEd)}
                          placeholder="e.g. BCA, MCA, B.Pharm, LLB"
                          value={higherEd}
                          onChange={(e) => setHigherEd(e.target.value)}
                        />
                      </FormField>
                    ) : null}

                    {additionalQuals.map((row, idx) => {
                      const rowEdu = educations.find((ed) => String(ed.id) === row.education_id);
                      const rowIsOther = rowEdu?.name.trim().toLowerCase() === 'other';
                      return (
                        <div
                          key={idx}
                          className="border-t border-outline-variant pt-gutter-md flex flex-col gap-gutter-sm"
                        >
                          <div className="flex items-center justify-between gap-gutter-sm">
                            <p className="font-label text-label-sm text-on-surface-variant">
                              Additional qualification {idx + 1}
                            </p>
                            <button
                              type="button"
                              onClick={() =>
                                setAdditionalQuals((prev) => prev.filter((_, i) => i !== idx))
                              }
                              className="font-label text-label-sm text-error hover:underline"
                            >
                              Remove
                            </button>
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
                            <FormField label="Qualification" htmlFor={`emp-add-edu-${idx}`}>
                              <Select
                                id={`emp-add-edu-${idx}`}
                                value={row.education_id}
                                onChange={(e) => {
                                  const nextVal = e.target.value;
                                  setAdditionalQuals((prev) =>
                                    prev.map((item, i) =>
                                      i === idx ? { ...item, education_id: nextVal } : item,
                                    ),
                                  );
                                }}
                              >
                                <option value="">Select qualification...</option>
                                {educations.map((ed) => (
                                  <option key={ed.id} value={ed.id}>
                                    {ed.name}
                                  </option>
                                ))}
                              </Select>
                            </FormField>
                            <FormField label="Specialization / branch" htmlFor={`emp-add-edu-spec-${idx}`}>
                              <Input
                                id={`emp-add-edu-spec-${idx}`}
                                type="text"
                                maxLength={100}
                                disabled={!row.education_id}
                                placeholder={row.education_id ? 'e.g. Finance' : 'Select a qualification first'}
                                value={row.specialization}
                                onChange={(e) => {
                                  const nextSpec = e.target.value;
                                  setAdditionalQuals((prev) =>
                                    prev.map((item, i) =>
                                      i === idx ? { ...item, specialization: nextSpec } : item,
                                    ),
                                  );
                                }}
                              />
                            </FormField>
                          </div>
                          {rowIsOther ? (
                            <FormField label="Specify qualification" htmlFor={`emp-add-edu-other-${idx}`}>
                              <Input
                                id={`emp-add-edu-other-${idx}`}
                                type="text"
                                maxLength={150}
                                placeholder="e.g. Diploma, Certificate"
                                value={row.custom_name}
                                onChange={(e) => {
                                  const nextCustom = e.target.value;
                                  setAdditionalQuals((prev) =>
                                    prev.map((item, i) =>
                                      i === idx ? { ...item, custom_name: nextCustom } : item,
                                    ),
                                  );
                                }}
                              />
                            </FormField>
                          ) : null}
                        </div>
                      );
                    })}

                    {additionalQuals.length < 2 ? (
                      <div className="pt-1">
                        <Button
                          type="button"
                          variant="secondary"
                          onClick={() =>
                            setAdditionalQuals((prev) => [
                              ...prev,
                              { education_id: '', specialization: '', custom_name: '' },
                            ])
                          }
                        >
                          + Add qualification ({additionalQuals.length}/2)
                        </Button>
                      </div>
                    ) : null}
                  </section>
                </section>
              ) : (
                <section
                  aria-label="Project details"
                  className="flex flex-col gap-gutter-md"
                >
                  <div>
                    <h3 className="font-headline text-headline-md text-on-surface">
                      Project details
                    </h3>
                  </div>

                  {isEdit ? (
                    <FormField label="Employee code" htmlFor="emp-code">
                      <Input
                        id="emp-code"
                        type="text"
                        disabled
                        value={employeeCode}
                      />
                    </FormField>
                  ) : null}

                  <FormField label="Designation" htmlFor="emp-designation" required error={fieldErrors.designationId}>
                    <Select
                      id="emp-designation"
                      hasError={Boolean(fieldErrors.designationId)}
                      value={designationId}
                      onChange={(e) => setDesignationId(e.target.value)}
                      searchPlaceholder="Search or type new designation..."
                      onCreateOption={(text) => {
                        setAddDesigName(text);
                        setAddDesigStep('confirm');
                        setAddDesigError(null);
                        setAddDesigOpen(true);
                      }}
                      createOptionLabel={(text) => `Add "${text}"`}
                    >
                      <option value="">Select designation...</option>
                      {designations.map((d) => (
                        <option key={d.id} value={d.id}>
                          {d.name}
                        </option>
                      ))}
                    </Select>
                  </FormField>

                  <FormField label="Organizational unit" htmlFor="emp-unit" required error={fieldErrors.unitId}>
                    <Select
                      id="emp-unit"
                      hasError={Boolean(fieldErrors.unitId)}
                      value={unitId}
                      onChange={(e) => setUnitId(e.target.value)}
                    >
                      <option value="">Select unit...</option>
                      {units.map((u) => (
                        <option key={u.id} value={u.id}>
                          {u.name}
                        </option>
                      ))}
                    </Select>
                  </FormField>

                  <FormField
                    label="Job posting location"
                    htmlFor="emp-posting-loc"
                    hint="Enter current posting location (default SRHU)"
                  >
                    <Input
                      id="emp-posting-loc"
                      type="text"
                      maxLength={150}
                      placeholder="e.g. SRHU, HIMS - Department of Surgery"
                      value={jobPostingLocation}
                      onChange={(e) => setJobPostingLocation(e.target.value)}
                    />
                  </FormField>

                  <FormField label="Joining date" htmlFor="emp-joining" required error={fieldErrors.joiningDate}>
                    <DatePicker
                      id="emp-joining"
                      hasError={Boolean(fieldErrors.joiningDate)}
                      value={joiningDate}
                      onChange={(e) => setJoiningDate(e.target.value)}
                    />
                  </FormField>

                  <FormField
                    label="Contract end date"
                    htmlFor="emp-contract-end"
                    error={fieldErrors.contractEndDate}
                  >
                    <div className="flex flex-col gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        {CONTRACT_DURATION_OPTIONS.map((opt) => {
                          const targetIso = joiningDate ? addMonthsToIsoDate(joiningDate, opt.months) : '';
                          const isActive = Boolean(targetIso && contractEndDate === targetIso);
                          return (
                            <button
                              key={opt.months}
                              type="button"
                              disabled={!joiningDate}
                              onClick={() => {
                                if (!joiningDate) return;
                                setContractEndDate(addMonthsToIsoDate(joiningDate, opt.months));
                              }}
                              className={`px-2.5 py-1 rounded border font-label text-label-sm transition-colors disabled:opacity-50 disabled:cursor-not-allowed ${isActive
                                ? 'bg-primary text-on-primary border-primary'
                                : 'bg-surface-container-low text-on-surface border-outline-variant hover:border-primary hover:text-primary'
                                }`}
                            >
                              {opt.label}
                            </button>
                          );
                        })}
                        {contractEndDate ? (
                          <button
                            type="button"
                            onClick={() => setContractEndDate('')}
                            className="px-2 py-1 font-label text-label-sm text-on-surface-variant hover:text-on-surface hover:underline"
                          >
                            Clear
                          </button>
                        ) : null}
                      </div>
                      <DatePicker
                        id="emp-contract-end"
                        hasError={Boolean(fieldErrors.contractEndDate)}
                        value={contractEndDate}
                        onChange={(e) => setContractEndDate(e.target.value)}
                      />
                    </div>
                  </FormField>

                  {isEdit ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
                      <FormField label="Activity status" htmlFor="emp-activity-status" required>
                        <Select
                          id="emp-activity-status"
                          value={activityStatus}
                          onChange={(e) => {
                            const next = e.target.value as EmployeeActivityStatus;
                            setActivityStatus(next);
                            if (next === 'ACTIVE') {
                              setExitDate(null);
                            } else if (!exitDate) {
                              setExitDate(toDateInput(new Date().toISOString()));
                            }
                          }}
                        >
                          <option value="ACTIVE">Active</option>
                          <option value="RESIGNED">Resigned</option>
                          <option value="TERMINATED">Terminated</option>
                        </Select>
                      </FormField>

                      {activityStatus !== 'ACTIVE' ? (
                        <FormField
                          label="Exit date"
                          htmlFor="emp-exit-date"
                          required
                          error={fieldErrors.exitDate}
                        >
                          <DatePicker
                            id="emp-exit-date"
                            hasError={Boolean(fieldErrors.exitDate)}
                            value={exitDate ?? ''}
                            onChange={(e) => setExitDate(e.target.value || null)}
                          />
                        </FormField>
                      ) : null}
                    </div>
                  ) : null}
                </section>
              )}
            </div>

            {activeTab === 'organizational' ? (isEdit ? (
              <div className="border-t border-outline-variant pt-gutter-md flex items-center justify-between gap-gutter-md">
                <p className="font-body text-body-sm text-on-surface-variant">
                  Skills for existing employees are managed on the employee profile.
                </p>
                <Link
                  to={`/employees/${id}`}
                  className="font-label text-label-md text-primary hover:underline whitespace-nowrap"
                >
                  Manage skills on profile
                </Link>
              </div>
            ) : (
              <section
                aria-label="Employee skills"
                className="border border-outline-variant rounded p-gutter-md flex flex-col gap-gutter-sm"
              >
                <div>
                  <h4 className="font-label text-label-md text-on-surface">
                    Skills
                    {skillRows.length > 0 ? (
                      <span className="ml-2 font-body text-body-sm text-primary tabular-nums">
                        ({skillRows.length} selected)
                      </span>
                    ) : null}
                  </h4>
                  <p className="font-body text-body-sm text-on-surface-variant">
                    Optional. Search to select skills, or type a new one to add it.
                  </p>
                </div>

                <Select
                  id="emp-skills-select"
                  value=""
                  searchPlaceholder="Search or type new skill..."
                  onChange={(e) => {
                    const selectedId = Number(e.target.value);
                    if (selectedId > 0) {
                      toggleSkillSelection(selectedId);
                    }
                  }}
                  onCreateOption={(text) => {
                    const existing = skillsMaster.find(
                      (s) => s.name.trim().toLowerCase() === text.trim().toLowerCase(),
                    );
                    if (existing) {
                      if (!skillRows.some((r) => r.skill_id === String(existing.id))) {
                        toggleSkillSelection(existing.id);
                      }
                      return;
                    }
                    setAddSkillName(text);
                    setAddSkillError(null);
                    setAddSkillOpen(true);
                  }}
                  createOptionLabel={(text) => `Add "${text}"`}
                >
                  <option value="">Select skill...</option>
                  {skillsMaster
                    .filter((s) => !skillRows.some((r) => r.skill_id === String(s.id)))
                    .map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                </Select>

                {skillRows.length > 0 ? (
                  <div className="flex flex-wrap gap-2 pt-1">
                    {skillRows.map((row) => {
                      const skill = skillsMaster.find((s) => String(s.id) === row.skill_id);
                      if (!skill) return null;
                      return (
                        <span
                          key={row.skill_id}
                          className="inline-flex items-center gap-1.5 pl-3 pr-2 py-1 rounded border border-primary bg-primary/10 text-primary font-label text-label-sm"
                        >
                          {skill.name}
                          <button
                            type="button"
                            aria-label={`Remove ${skill.name}`}
                            onClick={() => toggleSkillSelection(skill.id)}
                            className="rounded hover:bg-primary/20 p-0.5 transition-colors"
                          >
                            <X className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                        </span>
                      );
                    })}
                  </div>
                ) : null}
              </section>
            )) : null}

            <div className="flex flex-wrap items-center justify-between gap-gutter-sm pt-gutter-xs border-t border-outline-variant">
              <div>
                {activeTab === 'organizational' ? (
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => setActiveTab('personal')}
                  >
                    Previous: Personal details
                  </Button>
                ) : null}
              </div>

              <div className="flex items-center gap-gutter-sm">
                <Button
                  variant="secondary"
                  onClick={() => {
                    if (!isEdit) clearEmployeeCreateDraft();
                    goBack(navigate, isEdit && id ? `/employees/${id}` : '/employees');
                  }}
                >
                  Cancel
                </Button>
                {activeTab === 'personal' ? (
                  <Button
                    key="next-tab-btn"
                    type="button"
                    onClick={(e) => {
                      e.preventDefault();
                      setActiveTab('organizational');
                    }}
                  >
                    Next
                  </Button>
                ) : (
                  <Button key="save-emp-btn" type="submit" loading={saving}>
                    Save employee
                  </Button>
                )}
              </div>
            </div>
          </form>
        )}
      </div>

      {warningToast ? (
        <div
          role="alert"
          aria-live="polite"
          className="fixed top-5 right-5 z-50 max-w-sm bg-status-warning border border-outline-variant text-on-status-warning rounded shadow-lg px-gutter-md py-gutter-sm flex items-start gap-2.5"
        >
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
          <p className="font-body text-body-sm flex-1">{warningToast}</p>
          <button
            type="button"
            onClick={() => setWarningToast(null)}
            aria-label="Dismiss warning"
            className="shrink-0 opacity-75 hover:opacity-100"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      ) : null}

      <ConfirmDialog
        open={addDesigOpen}
        title={addDesigStep === 'input' ? 'Add new designation' : 'Confirm new designation'}
        description={
          addDesigStep === 'confirm'
            ? `Are you sure you want to add "${addDesigName.trim()}" to the Designation master? It will be available immediately for all employees.`
            : 'Enter a new designation name to add it to the Designation master.'
        }
        confirmLabel={addDesigStep === 'input' ? 'Continue' : 'Confirm & add'}
        loading={addDesigSaving}
        error={addDesigError}
        onConfirm={async () => {
          setAddDesigError(null);
          const trimmed = addDesigName.trim();
          if (addDesigStep === 'input') {
            if (trimmed.length < 2) {
              setAddDesigError('Designation name must be at least 2 characters.');
              return;
            }
            setAddDesigStep('confirm');
            return;
          }
          setAddDesigSaving(true);
          try {
            const created = await mastersApi.create('designations', { name: trimmed });
            setDesignations((prev) =>
              [...prev, created].sort((a, b) => a.name.localeCompare(b.name)),
            );
            setDesignationId(String(created.id));
            setFieldErrors((prev) => {
              const next = { ...prev };
              delete next.designationId;
              return next;
            });
            setAddDesigOpen(false);
          } catch (err) {
            setAddDesigError(extractErrorMessage(err));
          } finally {
            setAddDesigSaving(false);
          }
        }}
        onCancel={() => {
          if (addDesigStep === 'confirm' && !addDesigSaving) {
            setAddDesigStep('input');
            setAddDesigError(null);
          } else {
            setAddDesigOpen(false);
          }
        }}
        cancelLabel={addDesigStep === 'confirm' ? 'Back' : 'Cancel'}
      >
        {addDesigStep === 'input' ? (
          <FormField label="Designation name" htmlFor="quick-desig-name" required>
            <Input
              id="quick-desig-name"
              type="text"
              maxLength={100}
              placeholder="e.g. Research Associate"
              value={addDesigName}
              onChange={(e) => setAddDesigName(e.target.value)}
            />
          </FormField>
        ) : null}
      </ConfirmDialog>

      <ConfirmDialog
        open={addSkillOpen}
        title="Confirm new skill"
        description={`Are you sure you want to add "${addSkillName.trim()}" to the Skill master? It will be available immediately for all employees.`}
        confirmLabel="Confirm & add"
        loading={addSkillSaving}
        error={addSkillError}
        onConfirm={async () => {
          const trimmed = addSkillName.trim();
          if (trimmed.length < 1) {
            setAddSkillError('Skill name is required.');
            return;
          }
          setAddSkillSaving(true);
          setAddSkillError(null);
          try {
            const created = await mastersApi.create('skills', { name: trimmed });
            setSkillsMaster((prev) =>
              [...prev, created].sort((a, b) => a.name.localeCompare(b.name)),
            );
            setSkillRows((prev) =>
              prev.some((r) => r.skill_id === String(created.id))
                ? prev
                : [
                    ...prev,
                    {
                      rowKey: `skill-${created.id}`,
                      skill_id: String(created.id),
                      year_of_experience: '0',
                    },
                  ],
            );
            setAddSkillOpen(false);
          } catch (err) {
            setAddSkillError(extractErrorMessage(err));
          } finally {
            setAddSkillSaving(false);
          }
        }}
        onCancel={() => {
          if (!addSkillSaving) {
            setAddSkillOpen(false);
            setAddSkillError(null);
          }
        }}
      />
    </AppLayout>
  );
}
